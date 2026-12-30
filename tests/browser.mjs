import assert from "node:assert/strict";
import { once } from "node:events";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { resolve } from "node:path";
import { chromium, test } from "@playwright/test";
import { roboticsSurnames, roboticsTraits } from "./robotics-fixtures.mjs";
import { namePools } from "./catalog.mjs";

const site = resolve(process.env.BOTNAMES_WEB_DIR || "build/site");
const basePath = "/bloody-brilliant-bot-names/";
const files = {
  "": ["index.html", "text/html"],
  "analytics.mjs": ["analytics.mjs", "text/javascript"],
  "app.mjs": ["app.mjs", "text/javascript"],
  "generator.mjs": ["generator.mjs", "text/javascript"],
  "techbro-cues.json": ["techbro-cues.json", "application/json"],
  "food-cues.json": ["food-cues.json", "application/json"],
  "cryptid-cues.json": ["cryptid-cues.json", "application/json"],
  "style.css": ["style.css", "text/css"],
  "mascot.webp": ["mascot.webp", "image/webp"],
  "social-card.png": ["social-card.png", "image/png"],
  "sitemap.xml": ["sitemap.xml", "application/xml"],
  "llms.txt": ["llms.txt", "text/plain"],
  "index.md": ["index.md", "text/markdown"],
  "guide.html": ["guide.html", "text/html"],
  "docs/SDK.html": ["docs/SDK.html", "text/html"],
  "docs/SDK.md": ["docs/SDK.md", "text/markdown"],
  "docs/ARCHITECTURE.html": ["docs/ARCHITECTURE.html", "text/html"],
  "docs/ARCHITECTURE.md": ["docs/ARCHITECTURE.md", "text/markdown"],
  "favicon.png": ["favicon.png", "image/png"],
  "botnames.wasm": ["botnames.wasm", "application/wasm"],
};
let browser;
let server;
let url;

test.beforeAll(async () => {
  const assets = new Map();
  for (const [path, [file, type]] of Object.entries(files)) {
    assets.set(`${basePath}${path}`, { body: await readFile(resolve(site, file)), type });
  }
  server = createServer((request, response) => {
    const asset = assets.get(request.url);
    if (!asset) return response.writeHead(404).end();
    response.writeHead(200, { "Content-Type": asset.type, "Cache-Control": "no-store" }).end(asset.body);
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  url = `http://127.0.0.1:${server.address().port}${basePath}`;
  browser = await chromium.launch({ channel: "chrome" });
});

test.afterAll(async () => {
  await browser?.close();
  server?.close();
});

async function withPage(run, options) {
  const context = await browser.newContext(options);
  try {
    const page = await context.newPage();
    page.setDefaultTimeout(3500);
    await run(page);
  } finally {
    await context.close();
  }
}

async function ready(page) {
  const button = page.getByRole("button", { name: "Generate names" });
  await page.waitForFunction(() => !document.querySelector("button").matches(":disabled"));
  const status = page.getByRole("status");
  assert.match(await status.ariaSnapshot(), /Generator ready/);
  return button;
}

function quickstart(page) {
  return page.getByRole("region", { name: "Documentation" });
}

test("the first roll generates five Robotics names offline without input", () => withPage(async page => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto(process.env.BOTNAMES_PREVIEW_URL || url);
  const generate = await ready(page);
  assert.equal(await page.getByRole("combobox", { name: "Theme" }).inputValue(), "robotics");
  assert.equal(await page.getByRole("combobox", { name: "Bot trait" }).inputValue(), "surprise");
  assert.equal(await page.locator("#job-controls").isVisible(), false);
  assert.equal(await page.locator("#browse-cues").isVisible(), false);
  assert.equal(await page.locator("#results").isVisible(), false);
  await page.context().setOffline(true);
  await generate.press("Enter");

  assert(await page.getByRole("heading", { name: "Robotics names for Surprise me" }).isVisible());
  const names = await page.locator("#result-names li").allTextContents();
  assert.equal(names.length, 5);
  assert.equal(new Set(names).size, 5);
  const traits = new Set();
  for (const name of names) {
    const [trait, surname] = name.split(" ");
    assert(roboticsTraits.includes(trait), name);
    assert(roboticsSurnames.includes(surname), name);
    traits.add(trait);
  }
  assert.equal(traits.size, 5);
  assert.match(await page.getByRole("status").ariaSnapshot(), /Five names ready/);
  assert(await page.getByRole("button", { name: "Reroll names" }).isEnabled());
}));

async function verifyGeneratorLayout(page, width) {
  assert(await quickstart(page).evaluate((docs, viewportWidth) => {
    const controls = document.querySelector(".control-panel");
    const nameCard = document.querySelector(".name-card");
    if (!controls || !nameCard) return false;
    const formBox = controls.getBoundingClientRect();
    const nameBox = nameCard.getBoundingClientRect();
    const docsBox = docs.getBoundingClientRect();
    const docsHeader = docs.querySelector(".docs-header").getBoundingClientRect();
    const sections = [...docs.querySelectorAll(".doc-section")].map(section => section.getBoundingClientRect());
    const same = (first, second) => Math.abs(first - second) <= 1;
    const placement = viewportWidth === 320 ? formBox.bottom < nameBox.top :
      formBox.right < nameBox.left && same(formBox.top, nameBox.top) &&
      same(formBox.height, nameBox.height) && same(docsBox.left, formBox.left) &&
      same(docsBox.right, nameBox.right);

    return Boolean(controls.compareDocumentPosition(nameCard) & Node.DOCUMENT_POSITION_FOLLOWING)
      && Boolean(nameCard.compareDocumentPosition(docs) & Node.DOCUMENT_POSITION_FOLLOWING)
      && placement && Math.max(formBox.bottom, nameBox.bottom) < docsBox.top
      && sections.length === 3 && sections.every((section, index) =>
        same(section.left, docsHeader.left) && same(section.right, docsHeader.right)
        && (index === 0 || sections[index - 1].bottom < section.top))
      && document.documentElement.scrollWidth === window.innerWidth;
  }, width), "generator, name card, and full-width quickstart follow the viewport layout without overflow");
}

for (const width of [1280, 320]) {
  test(`the local quickstart stays accessible before and after an offline roll at ${width}px`, () => withPage(async page => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto(url);
    const generate = await ready(page);
    const panel = quickstart(page);
    assert(await panel.isVisible());
    assert.equal(await panel.locator("pre code").first().innerText(), "botnames diff");
    assert.equal(await page.locator("#results").isVisible(), false);
    await verifyGeneratorLayout(page, width);

    const mac = panel.getByRole("link", { name: "macOS CLI" });
    const linux = panel.getByRole("link", { name: "Linux CLI and local web bundle" });
    assert.equal(await mac.getAttribute("href"), "guide.html#macos-cli");
    assert.equal(await linux.getAttribute("href"), "guide.html#linux-cli-and-local-web-bundle");

    await page.locator("#theme").selectOption("techbro");
    await generate.focus();
    await page.keyboard.press("Tab");
    assert(await page.locator("#browse-cues summary").evaluate(element => element === document.activeElement));
    await page.keyboard.press("Tab");
    assert(await page.getByRole("button", { name: "Roll this example" }).evaluate(element => element === document.activeElement));
    for (const label of ["Browser", "CLI", "SDK", "Quickstart", "Markdown for agents", "Browser guide"]) {
      await page.keyboard.press("Tab");
      const link = panel.getByRole("link", { name: label, exact: true });
      assert(await link.evaluate(element => element === document.activeElement && element.matches(":focus-visible")), label);
    }

    await page.context().setOffline(true);
    await page.getByRole("textbox", { name: "Job word", exact: true }).fill("diff");
    await generate.click();
    assert.equal(await page.locator("#result-names li").count(), 5);
    assert(await panel.isVisible());
    await verifyGeneratorLayout(page, width);
  }));
}

test("the static Suggested name fits on a narrow screen without JavaScript", () => withPage(async page => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto(url);
  const starter = page.getByRole("region", { name: "Suggested name", exact: true });
  assert(await starter.isVisible(), "the shipped suggestion should be visible without JavaScript");
  assert.equal(await starter.getAttribute("id"), "starter");
  assert.equal(await page.locator("#roll-example").isVisible(), false);
  const name = starter.locator("#starter-name");
  assert(await name.isVisible());
  const suggestedName = await name.innerText();
  assert.equal(suggestedName, "Sleepy Asimov");
  assert(roboticsTraits.includes("Sleepy"));
  assert(roboticsSurnames.includes("Asimov"));
  assert.match(await starter.innerText(), /Robotics.*Sleepy trait/);
  assert.equal(await page.locator("#theme").inputValue(), "robotics");
  assert.equal(await page.locator("#bot-trait").inputValue(), "surprise");
  assert.equal(await page.locator("#job-controls").isVisible(), false);
  assert.equal(await page.locator("#browse-cues").isVisible(), false);
  assert(await name.evaluate(element => {
    const card = element.closest(".name-card").getBoundingClientRect();
    const text = document.createRange();
    text.selectNodeContents(element);
    return [...text.getClientRects()].every(rect => rect.left >= card.left && rect.right <= card.right);
  }), "the entire visible suggestion fits within the narrow name card");
  assert.equal(await page.locator("#results").isVisible(), false);
}, { javaScriptEnabled: false }));

test("the starter runs a real offline Sleepy Robotics roll with one keyboard action", () => withPage(async page => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto(url);
  await ready(page);
  await page.locator("#theme").selectOption("resource");
  await page.context().setOffline(true);
  const starter = page.getByRole("button", { name: "Roll this example" });
  await starter.press("Enter", { timeout: 3500 });
  assert.equal(await page.locator("#theme").inputValue(), "robotics");
  assert.equal(await page.locator("#bot-trait").inputValue(), "sleepy");
  const names = await page.locator("#result-names li").allTextContents();
  assert.equal(names.length, 5);
  assert.equal(new Set(names).size, 5);
  assert(names.every(name => roboticsSurnames.some(surname => name === `Sleepy ${surname}`)));
  const result = page.getByRole("heading", { name: "Robotics names for Sleepy" });
  assert(await result.evaluate(element => element === document.activeElement));
}));

test("agents can find and fetch the Markdown quickstarts without JavaScript", () => withPage(async page => {
  await page.goto(url);
  const link = await page.getByRole("link", { name: "Markdown for agents" }).getAttribute("href");
  assert.equal(link, await page.locator('link[rel="alternate"][type="text/markdown"]').getAttribute("href"));
  const quickstart = await fetch(new URL(link, url));
  assert.equal(quickstart.status, 200);
  const markdown = await quickstart.text();
  assert.match(markdown, /\nbotnames diff\n/);
  assert.match(markdown, /install -m 755 botnames "\$HOME\/\.local\/bin\/botnames"/);

  const sdk = await fetch(new URL("docs/SDK.md", url));
  assert.equal(sdk.status, 200);
  assert.match(await sdk.text(), /\nblood pkg lock\n[\s\S]*\nBLOOD_OFFLINE=1 blood build/);
  const index = await fetch(new URL("llms.txt", url));
  assert.equal(index.status, 200);
  assert.match(await index.text(), /bloody-brilliant-bot-names\/index\.md[\s\S]*bloody-brilliant-bot-names\/docs\/SDK\.md/);
}, { javaScriptEnabled: false }));

test("first-party docs have HTML and paired Markdown without JavaScript", () => withPage(async page => {
  await page.setViewportSize({ width: 320, height: 800 });
  const publicSite = "https://madflojo.github.io/bloody-brilliant-bot-names/";
  const docs = [
    ["Quickstart", "guide.html", "index.md", "Bloody Brilliant Bot Names", "botnames diff"],
    ["SDK quickstart", "docs/SDK.html", "docs/SDK.md", "Blood SDK", "blood pkg lock"],
    ["Architecture guide", "docs/ARCHITECTURE.html", "docs/ARCHITECTURE.md", "Offline generator architecture", "botnames"],
  ];
  const discovery = await (await fetch(new URL("llms.txt", url))).text();
  const sitemap = await (await fetch(new URL("sitemap.xml", url))).text();
  for (const [label, html, markdown, title, example] of docs) {
    await page.goto(url);
    await page.getByRole("link", { name: label, exact: true }).click();
    assert.equal(page.url(), new URL(html, url).href);
    await page.waitForLoadState("load");
    assert(await page.getByRole("heading", { level: 1, name: title, exact: true }).isVisible());
    assert(await page.evaluate(() => document.documentElement.scrollWidth === window.innerWidth), html);
    assert((await page.getByRole("main").innerText()).includes(example), example);
    assert.equal(await page.locator('link[rel="canonical"]').getAttribute("href"), new URL(html, publicSite).href);
    const alternate = await page.locator('link[rel="alternate"][type="text/markdown"]').getAttribute("href");
    assert.equal(new URL(alternate, page.url()).href, new URL(markdown, url).href);
    assert(discovery.includes(new URL(markdown, publicSite).href));
    assert(discovery.includes(new URL(html, publicSite).href));
    assert(sitemap.includes(`<loc>${new URL(html, publicSite).href}</loc>`));
    const visible = await page.getByRole("link", { name: "Raw Markdown", exact: true }).getAttribute("href");
    assert.equal(visible, alternate);
    const raw = await fetch(new URL(visible, page.url()));
    assert.equal(raw.status, 200);
    assert.match(raw.headers.get("content-type"), /^text\/markdown\b/);
    assert((await raw.text()).startsWith(`# ${title}\n`));
  }
  for (const [label, anchor, heading] of [
    ["Browser guide", "roll-in-a-browser", "h2"],
    ["macOS CLI", "macos-cli", "h3"],
    ["Linux CLI and local web bundle", "linux-cli-and-local-web-bundle", "h3"],
    ["CLI recipes by job", "recipes-by-job", "h3"],
    ["Troubleshoot the CLI", "troubleshoot-the-cli", "h2"],
    ["Serve the web bundle locally", "run-the-web-bundle-locally", "h2"],
  ]) {
    await page.goto(url);
    await page.getByRole("link", { name: label, exact: true }).click();
    assert.equal(page.url(), new URL(`guide.html#${anchor}`, url).href);
    assert(await page.locator(`${heading}#${anchor}`).isVisible());
  }
}, { javaScriptEnabled: false }));

test("the suggestion stays separate from an offline roll and returns when results clear", () => withPage(async page => {
  const requests = [];
  page.on("request", request => requests.push(request.url()));
  await page.goto(url);
  const generate = await ready(page);
  const starter = page.getByRole("region", { name: "Suggested name", exact: true });
  await page.locator("#theme").selectOption("techbro");
  const input = page.getByRole("textbox", { name: "Job word", exact: true });
  const reroll = page.getByRole("button", { name: "Reroll names", exact: true });
  const results = page.locator("#results");
  const rows = results.getByRole("listitem");
  const status = page.getByRole("status");
  assert(await starter.isVisible());
  assert.equal(await input.inputValue(), "");
  assert(await reroll.isDisabled());
  assert.equal(await results.isVisible(), false);
  assert.doesNotMatch(await status.ariaSnapshot(), /Five names ready/);
  const knownAssets = new Set(Object.keys(files).map(path => `${url}${path}`));
  assert(requests.every(request => knownAssets.has(request)), requests.join("\n"));
  assert.equal(new Set(requests).size, requests.length, "each startup asset should be requested only once");

  await page.context().setOffline(true);
  await page.waitForFunction(() => !navigator.onLine);
  const initialRequests = requests.length;
  await input.fill("diff");
  await generate.press("Enter");
  assert.equal(await starter.isVisible(), false);
  const rolled = await rows.allTextContents();
  assert.equal(rolled.length, 5);
  assert.equal(new Set(rolled).size, 5);
  assert.match(await status.ariaSnapshot(), /Five names ready/);
  await reroll.press("Enter");
  const rerolled = await rows.allTextContents();
  assert.equal(rerolled.length, 5);
  assert.equal(new Set(rerolled).size, 5);
  assert.notDeepEqual(new Set(rerolled), new Set(rolled));
  assert.equal(await starter.isVisible(), false);

  await input.fill("");
  await generate.press("Enter");
  assert(await starter.isVisible());
  assert.equal(await results.isVisible(), false);
  assert(await reroll.isDisabled());
  assert.equal(requests.length, initialRequests);
}));

test("the local quickstart works with JavaScript disabled", () => withPage(async page => {
  await page.goto(url);
  assert(await page.getByRole("button", { name: "Generate names" }).isDisabled());
  const panel = quickstart(page);
  assert(await panel.isVisible());
  for (const section of ["Browser generator", "Command line", "Blood SDK"]) {
    assert(await panel.getByRole("heading", { name: section, exact: true }).isVisible(), section);
  }
  const instructions = await panel.innerText();
  assert.match(instructions, /Browse cues[\s\S]*Resource names/);
  assert.equal(await panel.locator("pre code").first().innerText(), "botnames diff");
  assert.match(instructions, /let names = botnames\.default_names\(\)\?/);
  const sdk = panel.getByRole("link", { name: "SDK quickstart", exact: true });
  assert(await sdk.isVisible());
  assert.equal(await sdk.getAttribute("href"), "docs/SDK.html");
  assert.match(instructions, /Apple Silicon/);
  assert.match(instructions, /Linux x86-64/);
  for (const linkName of ["macOS CLI", "Linux CLI and local web bundle", "CLI recipes by job"]) {
    assert(await panel.getByRole("link", { name: linkName, exact: true }).isVisible(), linkName);
  }
  const architecture = panel.getByRole("link", { name: "Architecture guide", exact: true });
  assert(await architecture.isVisible());
  assert.equal(await architecture.getAttribute("href"), "docs/ARCHITECTURE.html");

  const shortcuts = panel.getByRole("navigation", { name: "Documentation sections" });
  for (const [label, fragment] of [["Browser", "#browser-title"], ["CLI", "#cli-title"], ["SDK", "#sdk-title"]]) {
    await shortcuts.getByRole("link", { name: label, exact: true }).press("Enter");
    await page.waitForURL(`${url}${fragment}`);
    assert(await panel.locator(`${fragment}:target`).isVisible());
  }

  await panel.getByRole("link", { name: "CLI recipes by job", exact: true }).click();
  const guide = await page.getByRole("main").innerText();
  for (const recipe of [
    "botnames diff",
    "botnames --theme food --style puns",
    "botnames --theme robotics sleepy",
    "botnames --theme cryptids triage",
    "botnames --theme resource",
  ]) {
    assert(guide.includes(recipe), recipe);
  }
  assert.match(guide, /shasum -a 256 -c botnames-macos-arm64\.tar\.gz\.sha256\s*&&\s*tar -xzf botnames-macos-arm64\.tar\.gz/);
  assert.match(guide, /sha256sum -c botnames-linux-x86_64\.tar\.gz\.sha256\s*&&\s*tar -xzf botnames-linux-x86_64\.tar\.gz/);
  assert.match(guide, /install -m 755 botnames "\$HOME\/\.local\/bin\/botnames"\s*&&\s*export PATH="\$HOME\/\.local\/bin:\$PATH"/);
}, { javaScriptEnabled: false }));

for (const asset of ["app.mjs", "generator.mjs", "botnames.wasm", "techbro-cues.json", "food-cues.json", "cryptid-cues.json"]) {
  test(`failed ${asset} gives reload guidance and recovers`, () => withPage(async page => {
    const path = `${url}${asset}`;
    await page.route(path, route => route.fulfill({ status: 404 }));
    await page.goto(url);
    const status = page.getByRole("status");
    if (asset !== "app.mjs") await status.filter({ hasText: "could not start" }).waitFor();
    assert.match(await status.ariaSnapshot(), /reload/i);
    assert.equal(await page.locator("#roll-example").isVisible(), false);
    assert(await quickstart(page).isVisible());
    assert(await page.getByRole("button", { name: "Generate names" }).isDisabled());
    await page.unroute(path);
    await page.reload();
    assert(await (await ready(page)).isEnabled());
    assert.equal(await page.locator("#theme").inputValue(), "robotics");
    assert.equal(await page.locator("#bot-trait").inputValue(), "surprise");
  }));
}

test("keyboard-only offline use announces validation and results through the status role", () => withPage(async page => {
  const requests = [];
  page.on("request", request => requests.push(request.url()));
  let releaseWasm;
  const gate = new Promise(release => { releaseWasm = release; });
  await page.route(`${url}botnames.wasm`, async route => {
    await gate;
    await route.continue();
  });
  await page.goto(url, { waitUntil: "commit" });
  const status = page.getByRole("status");
  try {
    await status.getByText(/Loading/).waitFor();
    assert(await page.getByRole("button", { name: "Generate names" }).isDisabled());
  } finally {
    releaseWasm();
  }
  const button = await ready(page);
  await page.locator("#theme").selectOption("techbro");
  assert(requests.every(request => request.startsWith(url)));
  const initial = requests.length;
  await page.context().setOffline(true);

  const input = page.getByRole("textbox", { name: "Job word", exact: true });
  const reroll = page.getByRole("button", { name: "Reroll names", exact: true });
  const entries = page.getByRole("listitem");
  assert.equal(await input.count(), 1, "the form has a labeled single-word input");
  assert(await reroll.isDisabled());

  await page.keyboard.press("Tab");
  assert(await page.getByRole("combobox", { name: "Theme" }).evaluate(element => element === document.activeElement));
  await page.keyboard.press("Tab");
  assert(await input.evaluate(element => element === document.activeElement));
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  assert.match(await status.ariaSnapshot(), /one job word/);
  assert(await input.evaluate(element => element === document.activeElement));

  await page.keyboard.type("diff");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  const first = await entries.allTextContents();
  assert.equal(new Set(first).size, 5);
  assert.ok(first.slice(0, 3).every(name => namePools("diff").curated.includes(name)));
  assert.equal(first[4], "Diff Leopard");
  const firstAnnouncement = await status.ariaSnapshot();
  assert.match(firstAnnouncement, /Five names ready/);
  assert.equal(await page.getByRole("heading", { name: "Names for diff" }).count(), 1);

  await input.fill("queue");
  await reroll.press("Enter");
  const second = await entries.allTextContents();
  assert.equal(new Set(second).size, 5);
  assert.notDeepEqual([...second].sort(), [...first].sort());
  assert.ok(second.slice(0, 3).every(name => namePools("diff").curated.includes(name)));
  assert.ok(second.slice(3).every(name => name.includes("Diff")));
  assert.equal(await input.inputValue(), "queue");
  const secondAnnouncement = await status.ariaSnapshot();
  assert.match(secondAnnouncement, /Five names ready/);
  assert.notEqual(secondAnnouncement, firstAnnouncement);
  assert.equal(await page.getByRole("heading", { name: "Names for diff" }).count(), 1);

  await input.fill("two words");
  await button.press("Enter");
  assert(await reroll.isDisabled());
  assert.equal(await entries.count(), 0);
  assert.match(await status.ariaSnapshot(), /one job word/);

  await input.fill("hydrate");
  await button.press("Enter");
  await page.getByRole("button", { name: "Roll anyway", exact: true }).press("Enter");
  const recovered = await entries.allTextContents();
  assert.equal(new Set(recovered).size, 5);
  assert.ok(recovered.every(name => name.includes("Hydrate")));
  assert(await reroll.isEnabled());
  assert.equal(requests.length, initial);
  assert.deepEqual(await page.evaluate(() => [localStorage.length, sessionStorage.length]), [0, 0]);
}));

test("the offline browser reaches retained shortlist names through real rerolls", () => withPage(async page => {
  const { pools } = JSON.parse(
    await readFile(new URL("../docs/techbro-name-shortlist.json", import.meta.url), "utf8"),
  );
  await page.goto(url);
  const generate = await ready(page);
  await page.locator("#theme").selectOption("techbro");
  await page.context().setOffline(true);
  const input = page.getByRole("textbox", { name: "Job word", exact: true });
  const reroll = page.getByRole("button", { name: "Reroll names", exact: true });
  const entries = page.getByRole("listitem");

  for (const [cue, original] of Object.entries({ ...pools, cache: namePools("cache").curated })) {
    const { curated } = namePools(cue);
    const expected = original.filter(name => curated.includes(name));
    if (!expected.length) continue;
    await input.fill(` ${cue.toUpperCase()} `);
    await generate.press("Enter");
    const missing = new Set(expected);
    let previous;
    for (let roll = 0; roll < curated.length && missing.size; roll++) {
      if (roll) await reroll.press("Enter");
      const names = await entries.allTextContents();
      const keys = names.map(name => name.trim().toLowerCase().replace(/\s+/gu, " "));
      assert.equal(names.length, 5, cue);
      assert.equal(new Set(keys).size, 5, cue);
      const set = keys.sort();
      if (previous) assert.notDeepEqual(set, previous, cue);
      previous = set;
      for (const name of names.slice(0, 3)) missing.delete(name);
    }
    assert.deepEqual([...missing], [], cue);
  }
}));

test("Robotics works offline, retains the submitted trait, and clears stale state", () => withPage(async page => {
  const requests = [];
  page.on("request", request => requests.push(request.url()));
  await page.goto(url);
  const generate = await ready(page);
  const requestCount = requests.length;
  const originalURL = page.url();
  await page.context().setOffline(true);
  const theme = page.getByRole("combobox", { name: "Theme" });
  const trait = page.getByRole("combobox", { name: "Bot trait" });
  const reroll = page.getByRole("button", { name: "Reroll names" });
  const entries = page.getByRole("listitem");
  const status = page.getByRole("status");
  assert.equal(await theme.inputValue(), "robotics");
  assert.equal(await trait.inputValue(), "surprise");
  const menu = await trait.locator("option").evaluateAll(options => options.map(option => option.value));
  assert.deepEqual(menu, ["surprise", ...roboticsTraits.map(preset => preset.toLowerCase())]);
  for (const preset of roboticsTraits) {
    await trait.selectOption(preset.toLowerCase());
    await generate.press("Enter");
    const names = await entries.allTextContents();
    assert.equal(names.length, 5, preset);
    assert.ok(names.every(name => name.startsWith(`${preset} `)), preset);
  }
  await trait.selectOption("surprise");
  await generate.press("Enter");
  assert.ok(new Set((await entries.allTextContents()).map(name => name.split(" ")[0])).size > 1);
  await trait.selectOption("sleepy");
  await generate.press("Enter");
  const first = await entries.allTextContents();
  assert.equal(first.length, 5);
  assert.ok(first.every(name => name.startsWith("Sleepy ")));
  const announcement = await status.ariaSnapshot();
  await trait.selectOption("nimble");
  await reroll.press("Enter");
  const next = await entries.allTextContents();
  assert.ok(next.every(name => name.startsWith("Sleepy ")));
  assert.notDeepEqual([...first].sort(), [...next].sort());
  assert.match(await status.ariaSnapshot(), /Robotics.*Sleepy/s);
  assert.notEqual(await status.ariaSnapshot(), announcement);
  await theme.selectOption("techbro");
  assert.equal(await entries.count(), 0);
  assert.ok(await reroll.isDisabled());
  await theme.selectOption("robotics");
  assert.equal(await entries.count(), 0);
  assert.ok(await reroll.isDisabled());
  await generate.press("Enter");
  await trait.evaluate(control => { control.selectedIndex = -1; });
  await generate.press("Enter");
  assert.equal(await entries.count(), 0);
  assert.ok(await reroll.isDisabled());
  assert.match(await status.ariaSnapshot(), /choose a bot trait/i);
  await trait.selectOption("surprise");
  await generate.press("Enter");
  assert.equal(await entries.count(), 5);
  assert.equal(requests.length, requestCount);
  assert.equal(page.url(), originalURL);
  assert.deepEqual(await page.evaluate(() => [localStorage.length, sessionStorage.length]), [0, 0]);
}));

test("TechBro cue search and explicit fallback work offline with keyboard", () => withPage(async page => {
  const requests = [];
  page.on("request", request => requests.push(request.url()));
  await page.goto(url);
  const generate = await ready(page);
  const initialRequests = requests.length;
  const initialURL = page.url();
  await page.context().setOffline(true);
  await page.locator("#theme").selectOption("techbro");

  const input = page.getByRole("textbox", { name: "Job word", exact: true });
  const reroll = page.getByRole("button", { name: "Reroll names" });
  const results = page.locator("#result-names li");
  const status = page.getByRole("status");
  const rollAnyway = page.getByRole("button", { name: "Roll anyway" });
  await input.fill(" DIFF ");
  await generate.press("Enter");
  assert.equal(await results.count(), 5);

  await input.fill(" ſlice ");
  await generate.press("Enter");
  assert.equal((await results.allTextContents())[4], "Slice-T");
  await input.fill("log");
  await generate.press("Enter");
  const logNames = await results.allTextContents();
  const logPool = namePools("logs").curated;
  assert.ok(logNames.slice(0, 3).every(name => logPool.includes(name)));
  assert.ok(logNames.slice(3).every(name => /\bLog\b/.test(name)));

  await input.fill("CI doctor");
  assert.match(await status.ariaSnapshot(), /suggested job cues: diagnose/i);
  const diagnose = page.getByRole("button", { name: "diagnose", exact: true });
  await diagnose.waitFor();
  assert.equal(await rollAnyway.count(), 0);
  await input.press("Tab");
  assert.ok(await diagnose.evaluate(element => element === document.activeElement));
  await page.keyboard.press("Enter");
  assert.equal(await results.count(), 5);
  assert.equal(await page.getByRole("heading", { name: "Names for diagnose" }).count(), 1);
  assert.ok(await input.evaluate(element => element === document.activeElement));
  const first = await results.allTextContents();

  await input.fill("orbit");
  await reroll.press("Enter");
  assert.equal(await page.getByRole("heading", { name: "Names for diagnose" }).count(), 1);
  assert.notDeepEqual((await results.allTextContents()).sort(), first.sort());

  await generate.press("Enter");
  assert.equal(await results.count(), 0);
  assert.ok(await reroll.isDisabled());
  assert.match(await status.ariaSnapshot(), /no exact cue/i);
  assert.ok(await input.evaluate(element => element === document.activeElement));
  await input.fill("calendar");
  assert.equal(await rollAnyway.count(), 0);
  await page.getByRole("button", { name: "schedule", exact: true }).waitFor();
  await input.fill("constructor");
  await generate.press("Enter");
  assert.equal(await results.count(), 0);
  assert.match(await status.ariaSnapshot(), /no exact cue/i);
  await input.fill("orbit");
  await generate.press("Enter");
  const suggestionCount = await page.locator("#cue-choices button").count();
  for (let step = 0; step <= suggestionCount; step++) await page.keyboard.press("Tab");
  assert.ok(await rollAnyway.evaluate(element => element === document.activeElement));
  await page.keyboard.press("Enter");
  assert.ok(await input.evaluate(element => element === document.activeElement));
  assert.equal(await results.count(), 5);
  assert.ok((await results.allTextContents()).every(name => name.includes("Orbit")));
  await input.fill("calendar");
  assert.ok(await page.getByRole("button", { name: "schedule", exact: true }).isVisible());
  const theme = page.getByRole("combobox", { name: "Theme" });
  await theme.selectOption("robotics");
  await theme.selectOption("techbro");
  assert.equal(await results.count(), 0);
  assert.ok(await reroll.isDisabled());
  assert.equal(await page.getByRole("group", { name: "Suggested job cues" }).count(), 0);
  assert.equal(requests.length, initialRequests);
  assert.equal(page.url(), initialURL);
  assert.deepEqual(await page.evaluate(() => [localStorage.length, sessionStorage.length]), [0, 0]);
}));

test("Browse cues lists every active cue and invalid submissions keep the word correction", () => withPage(async page => {
  await page.goto(url);
  const generate = await ready(page);
  await page.locator("#theme").selectOption("techbro");
  await page.context().setOffline(true);
  const browse = page.locator("#browse-cues summary");
  await browse.press("Enter");
  const catalog = page.getByRole("combobox", { name: "Available job cues" });
  const expected = JSON.parse(await readFile(resolve(site, "techbro-cues.json"), "utf8"));
  assert.deepEqual(await catalog.locator("option").evaluateAll(nodes => nodes.map(node => node.value)),
    Object.keys(expected));
  await catalog.selectOption("handoff");
  await page.getByRole("button", { name: "Use cue", exact: true }).press("Enter");
  assert.equal(await page.getByRole("heading", { name: "Names for handoff" }).count(), 1);

  const input = page.getByRole("textbox", { name: "Job word", exact: true });
  const status = page.getByRole("status");
  for (const invalid of ["CI doctor", " ".repeat(61) + "task"]) {
    await input.fill(invalid);
    await generate.press("Enter");
    assert.match(await status.ariaSnapshot(), /one job word.*64 UTF-8 bytes/);
    assert.equal(await page.locator("#result-names li").count(), 0);
    assert.equal(await page.getByRole("button", { name: "Roll anyway" }).count(), 0);
    assert.ok(await page.getByRole("button", { name: "Reroll names" }).isDisabled());
  }
}));

test("the local mascot and generator fit narrow screens", () => withPage(async page => {
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 740 });
    await page.goto(url);
    const generate = await ready(page);
    assert.equal(await page.getByRole("heading", { name: "Bloody Brilliant Bot Names", exact: true }).count(), 1);
    const logo = page.locator(".brand-mark");
    assert.equal(await logo.count(), 1);
    assert.ok(await logo.evaluate(image => image.complete && image.naturalWidth > 0));
    const icon = await page.request.get(`${url}favicon.png`);
    assert.equal(icon.status(), 200);
    const button = await generate.boundingBox();
    assert.ok(button && button.y + button.height <= 740, `Generate fits above the fold at ${width}px`);
    await page.context().setOffline(true);
    await generate.press("Enter");
    assert.equal(await page.locator("#result-names li").count(), 5);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
    await page.context().setOffline(false);
  }
}));

const publicSite = "https://madflojo.github.io/bloody-brilliant-bot-names/";
const repository = "https://github.com/madflojo/bloody-brilliant-bot-names";
const authorWebsite = "https://bencane.com";
const authorProfiles = ["https://github.com/madflojo", "https://www.linkedin.com/in/bencane/"];

test("the page explains the generator without JavaScript", () => withPage(async page => {
  await page.goto(url);
  assert.match(await page.title(), /Bot Name Generator/);
  assert.match(await page.locator(".brand").innerText(), /Roll five bot names\. Works offline after loading\./);
}, { javaScriptEnabled: false }));

test("footer icon links retain accessible names and keyboard focus without JavaScript", async () => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  try {
    const page = await context.newPage();
    await page.setViewportSize({ width: 320, height: 740 });
    await page.goto(url);
    const footer = page.getByRole("contentinfo");
    const project = footer.getByRole("link", { name: "Project on GitHub", exact: true });
    const author = footer.getByRole("link", { name: "Benjamin Cane", exact: true });
    assert.ok(await project.isVisible());
    assert.equal(await project.locator("svg").count(), 1, "the project link uses an icon");
    assert.equal((await project.innerText()).trim(), "", "the project icon uses a non-visual accessible name");
    assert.ok(await author.isVisible());
    assert.equal(await project.getAttribute("href"), repository);
    assert.equal(await author.getAttribute("href"), authorProfiles[0]);
    const blood = footer.getByRole("link", { name: "Blood", exact: true });
    assert.ok(await blood.isVisible());
    assert.equal(await blood.getAttribute("href"), "https://blood-lang.org/");
    assert.equal(await footer.getByRole("link").count(), 3);
    assert.match(await footer.innerText(), /Made by Benjamin Cane · Made in\s+🩸$/);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 320);
    for (const icon of [project, blood]) {
      assert.equal(await icon.evaluate(element => getComputedStyle(element).textDecorationLine), "none");
    }
    await project.focus();
    await page.keyboard.press("Shift+Tab");
    await page.keyboard.press("Tab");
    assert.ok(await project.evaluate(element => element === document.activeElement && element.matches(":focus-visible")));
    assert.notEqual(await project.evaluate(element => getComputedStyle(element).outlineStyle), "none");
    await page.keyboard.press("Tab");
    assert.ok(await author.evaluate(element => element === document.activeElement));
    await page.keyboard.press("Tab");
    assert.ok(await blood.evaluate(element => element === document.activeElement && element.matches(":focus-visible")));
    assert.notEqual(await blood.evaluate(element => getComputedStyle(element).outlineStyle), "none");
  } finally {
    await context.close();
  }
});

test("the static page publishes consistent social metadata and creator identity", () => withPage(async page => {
  await page.goto(url);
  const value = (attribute, name) => page.locator(`meta[${attribute}="${name}"]`).getAttribute("content", { timeout: 500 });
  const og = name => value("property", `og:${name}`);
  const twitter = name => value("name", `twitter:${name}`);
  assert.equal(await page.locator('link[rel="canonical"]').getAttribute("href", { timeout: 500 }), publicSite);
  assert.equal(await og("url"), publicSite);
  assert.equal(await og("type"), "website");
  assert.equal(await og("site_name"), "Bloody Brilliant Bot Names");
  assert.equal(await og("title"), await twitter("title"));
  assert.equal(await og("description"), await value("name", "description"));
  assert.equal(await og("description"), await twitter("description"));
  assert.equal(await twitter("card"), "summary_large_image");
  assert.equal(await og("image"), `${publicSite}social-card.png`);
  assert.equal(await og("image"), await twitter("image"));
  assert.deepEqual([await og("image:width"), await og("image:height")], ["1200", "630"]);
  assert.match(await og("image:alt"), /robot/i);
  assert.equal(await og("image:alt"), await twitter("image:alt"));

  const { "@graph": entities } = JSON.parse(await page.locator('script[type="application/ld+json"]').textContent());
  const application = entities.find(entity => entity["@type"] === "WebApplication");
  const creator = entities.find(entity => entity["@type"] === "Person");
  assert.equal(application.url, publicSite);
  assert.equal(application.creator["@id"], creator["@id"]);
  assert.equal(creator.name, "Benjamin Cane");
  assert.equal(creator.url, authorWebsite);
  assert.deepEqual(creator.sameAs, authorProfiles);
}));

test("the packaged Pages subpath serves the share image and discovery files", () => withPage(async page => {
  const card = await page.request.get(`${url}social-card.png`);
  assert.equal(card.status(), 200, "the share image is packaged");
  assert.equal(card.headers()["content-type"], "image/png");
  await page.goto(url);
  const dimensions = await page.evaluate(async () => {
    const image = new Image();
    image.src = "social-card.png";
    await image.decode();
    return [image.naturalWidth, image.naturalHeight];
  });
  assert.deepEqual(dimensions, [1200, 630]);

  const sitemap = await page.request.get(`${url}sitemap.xml`);
  assert.equal(sitemap.status(), 200);
  const locations = await page.evaluate(xml => {
    const doc = new DOMParser().parseFromString(xml, "text/xml");
    return [...doc.getElementsByTagNameNS("http://www.sitemaps.org/schemas/sitemap/0.9", "loc")]
      .map(node => node.textContent);
  }, await sitemap.text());
  assert.deepEqual(locations, ["", "guide.html", "docs/SDK.html", "docs/ARCHITECTURE.html"]
    .map(path => new URL(path, publicSite).href));
  const summary = await page.request.get(`${url}llms.txt`);
  assert.equal(summary.status(), 200);
  const text = await summary.text();
  assert.match(text, /^# Bloody Brilliant Bot Names\n/);
  for (const term of [publicSite, repository, "TechBro Rap", "Robotics"]) assert.ok(text.includes(term), term);
}));

const tagId = "G-FDXTSW0M43";
const cookieName = "botnames_analytics_ga";
const sessionCookieName = `${cookieName}_FDXTSW0M43`;
const publicOrigin = new URL(publicSite).origin;
const tagScript = `
  const originalPush = window.dataLayer.push.bind(window.dataLayer);
  window.dataLayer.push = function (command) {
    originalPush(command);
    if (window["ga-disable-G-FDXTSW0M43"]) return;
    if (command[0] === "config") {
      for (const name of ["botnames_analytics_ga", "botnames_analytics_ga_FDXTSW0M43"]) {
        document.cookie = name + "=test; Path=/bloody-brilliant-bot-names/; Secure; SameSite=Lax";
      }
    }
    if (command[0] !== "event" || command[1] !== "page_view") return;
    const defaults = window.dataLayer.find(entry => entry[0] === "set")[1];
    const data = new URLSearchParams({
      en: command[1], tid: command[2].send_to, dl: defaults.page_location, dr: defaults.page_referrer,
    });
    navigator.sendBeacon("https://www.google-analytics.com/g/collect?" + data);
    command[2].event_callback();
  };
`;

async function interceptAnalytics(page, provideTag = route => route.fulfill({
  contentType: "text/javascript", body: tagScript,
})) {
  const google = [];
  await page.route("**/*", async route => {
    const request = route.request();
    const target = new URL(request.url());
    if (target.hostname === "www.googletagmanager.com" || target.hostname === "www.google-analytics.com") {
      google.push(request);
      if (target.pathname === "/gtag/js") return provideTag(route);
      return route.fulfill({ status: 204 });
    }
    if (target.origin === publicOrigin && target.pathname === "/private-referrer") {
      return route.fulfill({ contentType: "text/html", body: `
        <meta name="referrer" content="unsafe-url">
        <a href="${publicSite}?utm_source=query-marker&gclid=ad-marker#fragment-marker">Open generator</a>`,
      });
    }
    const relativePath = target.pathname.replace(basePath, "");
    const asset = files[relativePath === "index.html" ? "" : relativePath];
    if (target.origin === publicOrigin && target.pathname.startsWith(basePath) && asset) {
      const [file, contentType] = asset;
      return route.fulfill({ contentType, body: await readFile(resolve(site, file)) });
    }
    if (request.url().startsWith(url)) return route.continue();
    return route.abort();
  });
  return google;
}

function privacySettings(page) {
  return page.locator("#analytics-preference > summary").filter({ hasText: /^Privacy settings$/ });
}

async function openPrivacySettings(page) {
  await privacySettings(page).click();
  return page.getByRole("button", { name: "Analytics", exact: true });
}

test("analytics stays unavailable locally and on adjacent project paths", () => withPage(async page => {
  const google = await interceptAnalytics(page);
  const toggle = page.getByRole("button", { name: "Analytics", exact: true });
  await page.goto(url);
  assert.equal(await privacySettings(page).isVisible(), false);
  assert.equal(await toggle.isVisible(), false);
  await page.goto(`${publicSite}index.html`);
  assert(await (await ready(page)).isEnabled());
  assert.equal(await privacySettings(page).isVisible(), false);
  assert.equal(await toggle.isVisible(), false);
  assert.deepEqual(google, []);
}));

test("hosted Privacy settings starts closed and opens by keyboard without changing consent", () => withPage(async page => {
  const google = await interceptAnalytics(page);
  await page.goto(publicSite);
  await ready(page);
  const summary = privacySettings(page);
  const toggle = page.getByRole("button", { name: "Analytics", exact: true });
  assert(await summary.isVisible(), "Privacy settings should be available on the hosted path");
  assert.equal(await toggle.isVisible(), false);
  await summary.press("Enter");
  assert(await toggle.isVisible());
  assert.equal(await toggle.getAttribute("aria-pressed"), "false");
  assert.equal(await toggle.getAttribute("aria-describedby"), "analytics-disclosure");
  const policy = page.locator("#analytics-disclosure").getByRole("link", { name: /Google/ });
  assert(await policy.isVisible());
  await page.keyboard.press("Tab");
  assert(await policy.evaluate(element => element === document.activeElement));
  await page.keyboard.press("Tab");
  assert(await toggle.evaluate(element => element === document.activeElement));
  await summary.press("Enter");
  assert.equal(await toggle.isVisible(), false);
  assert.deepEqual(google, []);
}));

test("analytics waits for consent, sends one scrubbed page view and clears its cookies on revocation", () => withPage(async page => {
  const google = await interceptAnalytics(page);
  await page.goto(`${publicOrigin}/private-referrer?referrer-marker=private`);
  await page.getByRole("link", { name: "Open generator" }).click();
  await ready(page);
  await page.locator("#theme").selectOption("techbro");
  const preference = await openPrivacySettings(page);
  assert.equal(await preference.getAttribute("aria-pressed", { timeout: 500 }), "false");
  assert.match(await page.evaluate(() => document.referrer), /referrer-marker/);

  const roll = async () => {
    await page.getByRole("textbox", { name: "Job word" }).fill("diff");
    await page.getByRole("button", { name: "Generate names" }).click();
    assert.equal(await page.getByRole("listitem").count(), 5);
  };
  await roll();
  assert.deepEqual(google, []);
  const view = page.waitForRequest("https://www.google-analytics.com/g/collect?**");
  await preference.click();
  const request = await view;
  const params = new URL(request.url()).searchParams;
  assert.deepEqual(Object.fromEntries(params), {
    en: "page_view", tid: tagId, dl: publicSite, dr: publicOrigin,
  });
  assert.equal((await request.allHeaders()).referer, undefined);
  assert.equal((await google[0].allHeaders()).referer, undefined);
  assert.equal(await preference.getAttribute("aria-pressed"), "true");
  const cookieNames = async () => (await page.context().cookies(publicSite)).map(cookie => cookie.name);
  assert.ok((await cookieNames()).includes(cookieName));
  assert.ok((await cookieNames()).includes(sessionCookieName));

  await page.context().addCookies([{ name: "_ga", value: "another-project", url: publicOrigin }]);
  await page.context().setOffline(true);
  await roll();
  await page.getByRole("button", { name: "Reroll names" }).click();
  assert.equal(google.length, 2, "rolling sends neither a page view nor an interaction request");
  await preference.click();
  assert.equal(await preference.getAttribute("aria-pressed"), "false");
  assert.deepEqual(await cookieNames(), ["_ga"]);

  await page.context().setOffline(false);
  await page.reload();
  await ready(page);
  await openPrivacySettings(page);
  assert.equal(await preference.getAttribute("aria-pressed"), "false");
  assert.equal(google.length, 2);
}));

test("withdrawing while the analytics script is loading prevents collection", () => withPage(async page => {
  await page.addInitScript(() => {
    document.addEventListener("load", event => {
      if (event.target.src?.startsWith("https://www.googletagmanager.com/gtag/js?")) {
        window.tagLoadCompleted = true;
      }
    }, true);
  });
  const started = Promise.withResolvers();
  const release = Promise.withResolvers();
  const served = Promise.withResolvers();
  const google = await interceptAnalytics(page, async route => {
    started.resolve();
    await release.promise;
    await route.fulfill({ contentType: "text/javascript", body: tagScript }).catch(() => {});
    served.resolve();
  });
  try {
    await page.goto(publicSite);
    const preference = await openPrivacySettings(page);
    assert.equal(await preference.getAttribute("aria-pressed", { timeout: 500 }), "false");
    await preference.click();
    await started.promise;
    await preference.click();
    release.resolve();
    await served.promise;
    await page.waitForFunction(() => window.tagLoadCompleted);
    assert.deepEqual(await page.evaluate(() => window.dataLayer), [], "the withdrawn tag issued no commands");
    assert.equal(google.length, 1, "the loaded tag made no measurement request before reload");
    await page.reload();
    assert(await (await ready(page)).isEnabled());
    await openPrivacySettings(page);
    assert.equal(await preference.getAttribute("aria-pressed"), "false");
    assert.equal(google.length, 1, "only the interrupted tag request");
  } finally {
    release.resolve();
  }
}));

test("blocked preference storage keeps analytics off without breaking the generator", () => withPage(async page => {
  await page.addInitScript(() => {
    Object.defineProperty(document, "cookie", {
      get() { throw new DOMException("Cookies are blocked", "SecurityError"); },
      set() { throw new DOMException("Cookies are blocked", "SecurityError"); },
    });
  });
  const google = await interceptAnalytics(page);
  await page.goto(publicSite);
  assert(await (await ready(page)).isEnabled());
  const preference = await openPrivacySettings(page);
  assert.equal(await preference.getAttribute("aria-pressed", { timeout: 500 }), "false");
  assert(await preference.isDisabled());
  assert.deepEqual(google, []);
}));

test("re-enabling during a previously withdrawn load can send the first page view", () => withPage(async page => {
  const release = Promise.withResolvers();
  const google = await interceptAnalytics(page, async route => {
    await release.promise;
    await route.fulfill({ contentType: "text/javascript", body: tagScript });
  });
  try {
    await page.goto(publicSite);
    const preference = await openPrivacySettings(page);
    const tagRequest = page.waitForRequest("https://www.googletagmanager.com/gtag/js?**");
    await preference.click();
    await tagRequest;
    await preference.click();
    assert.equal(await preference.getAttribute("aria-pressed"), "false");

    const view = page.waitForRequest("https://www.google-analytics.com/g/collect?**", { timeout: 1500 });
    await preference.click();
    release.resolve();
    await view;
    assert.equal(await preference.getAttribute("aria-pressed"), "true");
    assert.equal(google.length, 2);
  } finally {
    release.resolve();
  }
}));

test("a revocation in another page is honored by new and resumed tabs", () => withPage(async page => {
  const google = await interceptAnalytics(page);
  await page.goto(publicSite);
  const preference = await openPrivacySettings(page);
  const firstView = page.waitForRequest("https://www.google-analytics.com/g/collect?**");
  await preference.click();
  await firstView;

  const secondPage = await page.context().newPage();
  const secondGoogle = await interceptAnalytics(secondPage);
  const secondView = secondPage.waitForRequest("https://www.google-analytics.com/g/collect?**");
  await secondPage.goto(publicSite);
  await secondView;
  await (await openPrivacySettings(secondPage)).click();

  await page.evaluate(() => dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true })));
  assert.equal(await preference.getAttribute("aria-pressed"), "false");
  assert.equal(google.length, 2);
  await secondPage.reload();
  const reloadedPreference = await openPrivacySettings(secondPage);
  assert.equal(await reloadedPreference.getAttribute("aria-pressed"), "false");
  assert.equal(secondGoogle.length, 2);
}));

for (const savedConsent of [true, false]) {
  test(`analytics waits for a connection after ${savedConsent ? "an offline startup" : "an offline opt-in"}`, () => withPage(async page => {
    const google = await interceptAnalytics(page);
    if (savedConsent) {
      await page.context().addCookies([{
        name: "botnames_analytics_preference", value: "on",
        domain: new URL(publicSite).hostname, path: basePath, secure: true,
      }]);
      await page.context().setOffline(true);
    }
    await page.goto(publicSite);
    const preference = await openPrivacySettings(page);
    if (!savedConsent) {
      await page.context().setOffline(true);
      await page.waitForFunction(() => !navigator.onLine);
      await preference.click();
    }
    assert.equal(await preference.getAttribute("aria-pressed"), "true");
    assert.equal(await page.locator('script[src*="googletagmanager.com"]').count(), 0);
    assert.deepEqual(google, []);

    const pageView = page.waitForRequest("https://www.google-analytics.com/g/collect?**");
    await page.context().setOffline(false);
    await (await pageView).response();
    assert.equal(google.length, 2);
  }));
}

for (const interrupted of [false, true]) {
  const outcome = interrupted ? "retries an interrupted tag once after reconnecting" :
    "defers a pending tag's page view until connectivity returns";
  test(`analytics ${outcome}`, () => withPage(async page => {
    await page.addInitScript(() => {
      window.simulatedOnline = true;
      Object.defineProperty(navigator, "onLine", { get: () => window.simulatedOnline });
      document.addEventListener("load", event => {
        if (event.target.src?.startsWith("https://www.googletagmanager.com/gtag/js?")) {
          window.tagLoadCompleted = true;
        }
      }, true);
    });
    const release = Promise.withResolvers();
    let firstTag = true;
    const google = await interceptAnalytics(page, async route => {
      if (firstTag) {
        firstTag = false;
        await release.promise;
        if (interrupted) return route.abort("internetdisconnected");
      }
      return route.fulfill({ contentType: "text/javascript", body: tagScript });
    });
    try {
      await page.goto(publicSite);
      const tagRequest = page.waitForRequest("https://www.googletagmanager.com/gtag/js?**");
      await (await openPrivacySettings(page)).click();
      await tagRequest;
      await page.evaluate(() => {
        window.simulatedOnline = false;
        dispatchEvent(new Event("offline"));
      });
      if (!interrupted) {
        release.resolve();
        await page.waitForFunction(() => window.tagLoadCompleted);
        assert.deepEqual(await page.evaluate(() => window.dataLayer), []);
        assert.equal(google.length, 1);
      }

      const pageView = page.waitForRequest("https://www.google-analytics.com/g/collect?**", { timeout: 2000 });
      await page.evaluate(() => {
        window.simulatedOnline = true;
        dispatchEvent(new Event("online"));
      });
      release.resolve();
      await (await pageView).response();
      assert.equal(google.length, interrupted ? 3 : 2, "one page view after reconnecting");
    } finally {
      release.resolve();
    }
  }));
}

test("Food rolls cue-free and supported names offline and rerolls the last selection", () => withPage(async page => {
  const requests = [];
  page.on("request", request => requests.push(request.url()));
  await page.goto(url);
  const generate = await ready(page);
  const theme = page.getByRole("combobox", { name: "Theme" });
  assert.equal(await theme.getByRole("option", { name: "Food & Beverage" }).count(), 1);
  const requestCount = requests.length;
  await page.context().setOffline(true);
  await theme.selectOption("food");
  const input = page.getByRole("textbox", { name: "Job word (optional)", exact: true });
  const status = page.getByRole("status");
  const heading = page.locator("#result-word");
  const rows = page.getByRole("listitem");
  const names = () => rows.allTextContents();

  await generate.click();
  await heading.filter({ hasText: /^Food & Beverage names · Mixed$/ }).waitFor();
  assert.equal(new Set(await names()).size, 5);

  await page.locator("#browse-cues summary").click();
  const cues = page.getByRole("combobox", { name: "Available job cues" });
  assert.deepEqual(await cues.getByRole("option").allTextContents(), [
    "access", "brief", "cache", "forecast", "schedule", "test", "triage",
  ]);
  await cues.selectOption("triage");
  await page.getByRole("button", { name: "Use cue" }).click();
  await heading.filter({ hasText: "Food & Beverage names for triage" }).waitFor();
  const prior = await names();
  assert.equal(new Set(prior).size, 5);

  await input.fill("orbit");
  await page.getByRole("button", { name: "Reroll names" }).click();
  assert.match(await heading.textContent(), /for triage$/);
  assert.equal((await names()).filter(name => !prior.includes(name)).length, 4);

  await generate.click();
  await heading.filter({ hasText: /^Food & Beverage names · Mixed$/ }).waitFor();
  assert.match(await status.ariaSnapshot(), /No food names for that job.*general/i);
  assert.equal(new Set(await names()).size, 5);

  await input.fill("bad cue");
  await generate.click();
  assert.equal(await input.getAttribute("aria-invalid"), "true");
  assert.equal(await rows.count(), 0);
  assert.match(await status.ariaSnapshot(), /Enter one job word/);
  assert.equal(requests.length, requestCount);
}));

test("Food style works offline and keyboard rerolls use the committed draft", () => withPage(async page => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.addInitScript(() => { crypto.getRandomValues = array => array.fill(0); });
  const requests = [];
  page.on("request", request => requests.push(request.url()));
  await page.goto(url);
  const generate = await ready(page);
  const requestCount = requests.length;
  await page.context().setOffline(true);
  await page.getByRole("combobox", { name: "Theme" }).selectOption("food");
  const style = page.getByRole("combobox", { name: "General name style" });
  const word = page.getByRole("textbox", { name: "Job word (optional)" });
  const reroll = page.getByRole("button", { name: "Reroll names" });
  const heading = page.locator("#result-word");
  const status = page.getByRole("status");
  const rows = page.getByRole("listitem");
  const catalog = async () => JSON.parse(await readFile(new URL("../data/food-names.json", import.meta.url), "utf8"));
  const verifyPool = async pool => {
    const names = await rows.allTextContents();
    assert.equal(new Set(names).size, 5);
    assert.ok(names.every(name => pool.includes(name)), names.join(", "));
    return names;
  };

  await style.waitFor();
  assert.deepEqual(await style.getByRole("option").allTextContents(), ["Mixed", "Simple", "Puns"]);
  assert.equal(await style.inputValue(), "mixed");
  await style.selectOption("puns");
  await generate.press("Enter");
  await heading.filter({ hasText: /· Puns$/ }).waitFor();
  const { styles, general, cues } = await catalog();
  const first = await verifyPool(styles.puns);
  assert.match(await status.ariaSnapshot(), /Puns/);
  await style.selectOption("simple");
  await reroll.press("Enter");
  assert.match(await heading.textContent(), /· Puns$/);
  assert.match(await status.ariaSnapshot(), /Puns/);
  assert.notDeepEqual(new Set(await verifyPool(styles.puns)), new Set(first));

  await word.fill(" ".repeat(64));
  await generate.press("Enter");
  assert.match(await heading.textContent(), /· Simple$/);
  const simple = await verifyPool(styles.simple);
  await word.fill("triage");
  assert.equal(await style.isDisabled(), true);
  await reroll.press("Enter");
  assert.match(await heading.textContent(), /· Simple$/);
  assert.notDeepEqual(new Set(await verifyPool(styles.simple)), new Set(simple));
  await word.fill(" ".repeat(65));
  await generate.press("Enter");
  assert.equal(await word.getAttribute("aria-invalid"), "true");
  assert.equal(await rows.count(), 0);
  assert.equal(await reroll.isDisabled(), true);
  for (const invalid of ["\u00a0", "bad cue"]) {
    await word.fill(invalid);
    await generate.press("Enter");
    assert.equal(await word.getAttribute("aria-invalid"), "true");
    assert.equal(await rows.count(), 0);
  }

  await word.fill("orbit");
  assert.equal(await style.isDisabled(), true);
  assert.ok((await word.getAttribute("aria-describedby")).split(" ").includes("example"));
  assert.match(await page.locator("#example").textContent(), /blank.*choose a style/i);
  await generate.press("Enter");
  assert.match(await heading.textContent(), /· Mixed$/);
  assert.match(await status.ariaSnapshot(), /general food pool.*Mixed/i);
  await verifyPool(general);
  await word.fill("tri");
  await page.getByRole("button", { name: "triage", exact: true }).press("Enter");
  assert.match(await heading.textContent(), /for triage$/);
  await verifyPool(cues.triage);
  await word.fill("");
  assert.equal(await style.isDisabled(), false);
  assert.equal(await style.inputValue(), "simple");
  await generate.press("Enter");
  await verifyPool(styles.simple);
  await page.locator("#browse-cues summary").press("Enter");
  await page.getByRole("combobox", { name: "Available job cues" }).selectOption("test");
  await page.getByRole("button", { name: "Use cue" }).press("Enter");
  assert.match(await heading.textContent(), /for test$/);
  assert.equal(await style.isDisabled(), true);
  await verifyPool(cues.test);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  assert.equal(requests.length, requestCount);
}));

test("Cryptids uses optional job cues, keyboard browse and committed rerolls offline", () => withPage(async page => {
  const requests = [];
  page.on("request", request => requests.push(request.url()));
  await page.goto(url);
  const generate = await ready(page);
  const theme = page.getByRole("combobox", { name: "Theme" });
  const browse = page.locator("#browse-cues summary");
  const reroll = page.getByRole("button", { name: "Reroll names" });
  const rows = page.getByRole("listitem");
  const names = () => rows.allTextContents();
  const status = page.getByRole("status");
  const requestCount = requests.length;
  await page.context().setOffline(true);
  await theme.selectOption("cryptids");
  const input = page.getByRole("textbox", { name: "Job word (optional)", exact: true });
  assert.ok(await input.isVisible());
  assert.ok(await browse.isVisible());
  assert.equal(await page.getByRole("combobox", { name: "Bot trait" }).isVisible(), false);
  assert.ok(await reroll.isDisabled());
  const { general, cues } = JSON.parse(await readFile(new URL("../data/cryptid-names.json", import.meta.url), "utf8"));
  const heading = page.locator("#result-word");
  const assertNames = async pool => {
    const picks = await names();
    assert.equal(picks.length, 5);
    assert.equal(new Set(picks).size, 5);
    assert.ok(picks.every(name => pool.includes(name)));
    return picks;
  };

  await generate.press("Enter");
  await heading.filter({ hasText: /^Polite Monsters & Cryptids names$/ }).waitFor();
  await assertNames(general);
  await browse.press("Enter");
  const index = page.getByRole("combobox", { name: "Available job cues" });
  assert.deepEqual(await index.getByRole("option").allTextContents(), Object.keys(cues).sort());
  await index.selectOption("triage");
  await page.getByRole("button", { name: "Use cue" }).press("Enter");
  await heading.filter({ hasText: "Polite Monsters & Cryptids names for triage" }).waitFor();
  const prior = await assertNames(cues.triage);

  await input.fill("orbit");
  await reroll.press("Enter");
  assert.match(await heading.textContent(), /for triage$/);
  const next = await assertNames(cues.triage);
  assert.equal(next.filter(name => !prior.includes(name)).length, 4);
  await generate.press("Enter");
  await heading.filter({ hasText: /^Polite Monsters & Cryptids names$/ }).waitFor();
  await assertNames(general);
  assert.match(await status.ariaSnapshot(), /No Cryptids names for that job.*general/i);

  await input.fill("bad cue");
  await generate.press("Enter");
  assert.equal(await input.getAttribute("aria-invalid"), "true");
  assert.equal(await rows.count(), 0);
  assert.match(await status.ariaSnapshot(), /Enter one job word/);
  await theme.selectOption("techbro");
  assert.ok(await page.getByRole("textbox", { name: "Job word", exact: true }).isVisible());
  assert.ok(await reroll.isDisabled());
  assert.equal(requests.length, requestCount);
}));

test("Resource names work offline by keyboard and theme switches reset reroll", () => withPage(async page => {
  await page.setViewportSize({ width: 320, height: 740 });
  const requests = [];
  page.on("request", request => requests.push(request.url()));
  await page.goto(url);
  const generate = await ready(page);
  await page.context().setOffline(true);
  const initialRequests = requests.length;
  const theme = page.getByRole("combobox", { name: "Theme" });
  const job = page.getByRole("textbox", { name: "Job word", exact: true });
  const trait = page.getByRole("combobox", { name: "Bot trait" });
  const browse = page.locator("#browse-cues summary");
  const reroll = page.getByRole("button", { name: "Reroll names" });
  const heading = page.locator("#result-word");
  const results = page.getByRole("listitem");
  const status = page.getByRole("status");
  const catalog = async () => JSON.parse(await readFile(new URL("../data/resource-names.json", import.meta.url), "utf8"));

  await theme.selectOption("techbro");
  await job.fill("diff");
  await generate.press("Enter");
  await heading.filter({ hasText: "Names for diff" }).waitFor();
  await theme.selectOption("resource");
  assert.equal(await theme.inputValue(), "resource");
  assert.equal(await theme.getByRole("option", { name: "Resource names" }).count(), 1);
  assert.match(await status.ariaSnapshot(), /Resource names ready/);
  assert.equal(await job.isVisible(), false);
  assert.equal(await trait.isVisible(), false);
  assert.equal(await browse.isVisible(), false);
  assert.equal(await results.count(), 0);
  assert.equal(await reroll.isDisabled(), true);

  await theme.focus();
  await page.keyboard.press("Tab");
  assert.equal(await page.evaluate(() => document.activeElement.textContent.trim()), "Generate names");
  await page.keyboard.press("Enter");
  await heading.filter({ hasText: /^Resource names$/ }).waitFor();
  const { adjectives, surnames, excluded_pairs } = await catalog();
  const names = async () => {
    const roll = await results.allTextContents();
    assert.equal(new Set(roll).size, 5);
    for (const name of roll) {
      assert.match(name, /^[a-z]+_[a-z]+$/);
      const [adjective, surname] = name.split("_");
      assert.ok(adjectives.includes(adjective) && surnames.includes(surname), name);
      assert.ok(!excluded_pairs.includes(name), name);
    }
    return new Set(roll);
  };
  const first = await names();
  const announcement = await status.ariaSnapshot();
  assert.match(announcement, /Five names ready.*Resource names/s);
  await reroll.press("Enter");
  assert.notDeepEqual(await names(), first);
  assert.notEqual(await status.ariaSnapshot(), announcement);

  await theme.selectOption("techbro");
  assert.equal(await theme.inputValue(), "techbro");
  assert.equal(await reroll.isDisabled(), true);
  assert.equal(await results.count(), 0);
  assert.equal(await job.isVisible(), true);
  assert.equal(await browse.isVisible(), true);
  await generate.press("Enter");
  await heading.filter({ hasText: "Names for diff" }).waitFor();
  await theme.selectOption("resource");
  assert.equal(await reroll.isDisabled(), true);
  assert.equal(await results.count(), 0);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  assert.equal(requests.length, initialRequests);
}));
