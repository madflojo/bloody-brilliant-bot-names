import assert from "node:assert/strict";
import { once } from "node:events";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { resolve } from "node:path";
import { chromium, test } from "@playwright/test";
import { roboticsSurnames, roboticsTraits } from "./robotics-fixtures.mjs";
import { namePools } from "./catalog.mjs";
import { loadGenerator } from "../build/site/generator.mjs";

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
  "job-cues.json": ["job-cues.json", "application/json"],
  "install-cli.sh": ["install-cli.sh", "application/octet-stream"],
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
  await page.waitForFunction(() => !document.querySelector("#naming button[type=submit]").matches(":disabled"));
  return button;
}

function quickstart(page) {
  return page.getByRole("region", { name: "Documentation" });
}

test("the first roll generates five Robotics names offline without input", () => withPage(async page => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto(process.env.BOTNAMES_PREVIEW_URL || url);
  await ready(page);
  assert.equal(await page.getByRole("combobox", { name: "Theme" }).inputValue(), "robotics");
  assert.equal(await page.getByRole("combobox", { name: "Bot trait" }).inputValue(), "surprise");
  assert.equal(await page.locator("#job-controls").isVisible(), false);
  assert.equal(await page.locator("#browse-cues").isVisible(), false);
  assert.equal(await page.locator("#results").isVisible(), true, "show the first roll on readiness");
  assert(await page.evaluate(() => document.querySelector("#results")
    .compareDocumentPosition(document.querySelector("#naming")) & Node.DOCUMENT_POSITION_FOLLOWING));
  await page.context().setOffline(true);

  assert(await page.getByRole("heading", { name: "Robotics names for Surprise me" }).isVisible());
  const names = await page.locator(".result-name").allTextContents();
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
  assert(await page.locator("#reroll").isEnabled());
}));

test("keyboard Copy pastes an exact Unicode name while offline", () => withPage(async page => {
  await page.addInitScript(() => { crypto.getRandomValues = array => array.fill(0); });
  await page.goto(url);
  const generate = await ready(page);
  await page.context().setOffline(true);
  await generate.press("Enter");
  const copy = page.getByRole("button", { name: "Copy Steady Čapek", exact: true });
  assert.equal(await copy.count(), 1, "offer a keyboard copy action beside the Unicode name");
  await page.getByRole("button", { name: "Copy Curious Brooks", exact: true }).focus();
  await page.keyboard.press("Tab");
  assert(await copy.evaluate(button => document.activeElement === button));
  await page.keyboard.press("Enter");
  await page.locator("#copy-status").filter({ hasText: "Copied Steady Čapek." }).waitFor();
  assert(await copy.evaluate(button => document.activeElement === button));

  await page.evaluate(() => {
    const paste = document.createElement("textarea");
    paste.id = "paste-target";
    document.body.append(paste);
    paste.focus();
  });
  await page.keyboard.press(process.platform === "darwin" ? "Meta+v" : "Control+v");
  assert.equal(await page.locator("#paste-target").inputValue(), "Steady Čapek");
}));

test("clipboard denial selects the exact name and announces manual recovery", () => withPage(async page => {
  await page.addInitScript(() => {
    crypto.getRandomValues = array => array.fill(0);
    navigator.clipboard.writeText = async () => { throw new DOMException("Denied", "NotAllowedError"); };
  });
  await page.goto(url);
  await ready(page);
  await page.context().setOffline(true);
  const copy = page.getByRole("button", { name: "Copy Steady Čapek", exact: true });
  await copy.press("Enter");
  assert.deepEqual(await page.evaluate(() => [
    document.activeElement.textContent, window.getSelection().toString(),
  ]), ["Steady Čapek", "Steady Čapek"]);
  assert.equal(await page.locator("#copy-status").textContent(), "Name selected. Use your copy shortcut or Copy menu.");
  const modifier = process.platform === "darwin" ? "Meta" : "Control";
  await page.keyboard.press(`${modifier}+c`);
  await page.keyboard.press("Tab");
  assert(await copy.evaluate(button => document.activeElement === button));

  await page.evaluate(() => {
    const paste = document.createElement("textarea");
    paste.id = "manual-paste";
    document.body.append(paste);
    paste.focus();
  });
  await page.keyboard.press(`${modifier}+v`);
  assert.equal(await page.locator("#manual-paste").inputValue(), "Steady Čapek");
}));

for (const moveFocus of [false, true]) {
  test(`clipboard denial offers manual instructions ${moveFocus ? "after focus moves" : "when text cannot be selected"}`, () => withPage(async page => {
    await page.addInitScript(moved => {
      crypto.getRandomValues = array => array.fill(0);
      navigator.clipboard.writeText = () => new Promise((_, reject) => {
        window.denyCopy = () => reject(new DOMException("Denied", "NotAllowedError"));
      });
      if (!moved) Selection.prototype.addRange = () => {};
    }, moveFocus);
    await page.goto(url);
    const generate = await ready(page);
    await page.getByRole("button", { name: "Copy Steady Čapek", exact: true }).press("Enter");
    if (moveFocus) await generate.focus();
    await page.evaluate(() => { window.denyCopy(); });
    assert.equal(await page.locator("#copy-status").textContent(), "Couldn’t copy. Select the name and copy it manually.");
    assert.equal(await page.evaluate(() => window.getSelection().toString()), "");
    if (moveFocus) assert(await generate.evaluate(button => document.activeElement === button));
  }));
}

test("copy completion cannot announce a name from a replaced or cleared roll", () => withPage(async page => {
  await page.addInitScript(() => {
    crypto.getRandomValues = array => array.fill(0);
    navigator.clipboard.writeText = () => new Promise((resolve, reject) => {
      window.finishCopy = fail => fail ? reject(new DOMException("Denied", "NotAllowedError")) : resolve();
    });
  });
  await page.goto(url);
  const generate = await ready(page);
  const copyStatus = page.locator("#copy-status");
  const firstCopy = () => page.getByRole("button", { name: /^Copy / }).first();
  await firstCopy().press("Enter");
  await page.locator("#reroll").press("Enter");
  await page.evaluate(() => { window.finishCopy(false); });
  assert.equal(await copyStatus.textContent(), "");
  assert(await page.locator("#reroll").evaluate(button => document.activeElement === button));

  await firstCopy().press("Enter");
  await page.locator("#theme").selectOption("resource");
  await page.evaluate(() => { window.finishCopy(true); });
  await generate.press("Enter");
  assert.equal(await copyStatus.textContent(), "");
  assert(await generate.evaluate(button => document.activeElement === button));
}));

test("the first generated name enters the viewport on a short phone without moving focus", () => withPage(async page => {
  await page.setViewportSize({ width: 320, height: 620 });
  await page.goto(url);
  const generate = await ready(page);
  await page.locator("#theme").selectOption("cryptids");
  await page.context().setOffline(true);
  await generate.press("Enter");
  const firstName = page.locator("#result-names li").first();
  assert(await firstName.evaluate(name => {
    const box = name.getBoundingClientRect();
    return box.top >= 0 && box.bottom <= innerHeight;
  }), "the first generated name is fully visible after the roll");
  assert.equal(await generate.evaluate(button => button === document.activeElement), true);
  assert.equal(await page.locator("#result-names li").count(), 5);
}));

test("all theme labels fit the native picker at 280px", () => withPage(async page => {
  await page.setViewportSize({ width: 280, height: 740 });
  await page.goto(url);
  await ready(page);
  assert(await page.locator("#theme").evaluate(select => {
    const context = document.createElement("canvas").getContext("2d");
    const style = getComputedStyle(select);
    context.font = style.font;
    const arrow = 20;
    const labelSpace = select.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight) - arrow;
    return [...select.options].every(option => context.measureText(option.textContent).width <= labelSpace);
  }), "theme labels fit after allowing for the native arrow and control padding");
}));

test("tablet results stay anchored when cue controls grow", () => withPage(async page => {
  await page.setViewportSize({ width: 721, height: 900 });
  await page.goto(url);
  const generate = await ready(page);

  await page.locator("#theme").selectOption("cryptids");
  await generate.click();
  const heading = page.locator("#result-word");
  const documentTop = () => heading.evaluate(element => element.getBoundingClientRect().top + scrollY);
  const before = await documentTop();
  await page.locator("#browse-cues summary").click();
  assert(Math.abs(await documentTop() - before) <= 1);
}));

test("long guides provide touch-sized navigation and stable section links without JavaScript", () => withPage(async page => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto(url);
  const setup = page.getByRole("link", { name: "Available as a CLI & a Blood package", exact: true });
  await setup.focus();
  await setup.press("Enter");
  assert.equal(new URL(page.url()).hash, "#quickstart-title");
  await page.keyboard.press("Tab");
  assert(await quickstart(page).getByRole("link", { name: "CLI command reference", exact: true })
    .evaluate(link => link === document.activeElement && link.matches(":focus-visible")));

  await page.goto(new URL("guide.html", url).href);
  const nav = page.getByRole("navigation", { name: "Documentation", exact: true });
  const active = nav.getByRole("link", { name: "Quickstart", exact: true });
  assert.equal(await active.getAttribute("aria-current"), "page");
  assert((await active.boundingBox()).height >= 44);
  const toc = page.getByRole("navigation", { name: "On this page" });
  const install = toc.getByRole("link", { name: "Get the CLI" });
  assert((await install.boundingBox()).height >= 44);
  await install.focus();
  await install.press("Enter");
  assert.equal(new URL(page.url()).hash, "#get-the-cli");
  assert.equal(await page.locator("#get-the-cli").innerText(), "Get the CLI");
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 320);
}, { javaScriptEnabled: false }));

async function verifyGeneratorLayout(page, width) {
  assert(await quickstart(page).evaluate((docs, viewportWidth) => {
    const controls = document.querySelector(".control-panel");
    const nameCard = document.querySelector(".name-card");
    if (!controls || !nameCard) return false;
    const formBox = controls.getBoundingClientRect();
    const nameBox = nameCard.getBoundingClientRect();
    const docsBox = docs.getBoundingClientRect();
    const same = (first, second) => Math.abs(first - second) <= 1;
    const wide = matchMedia("(min-width: 56rem)").matches;
    const panelsFit = wide
      ? same(nameBox.top, formBox.top) && nameBox.right < formBox.left
      : nameBox.bottom < formBox.top && same(nameBox.left, formBox.left)
        && same(nameBox.right, formBox.right);
    return Boolean(nameCard.compareDocumentPosition(controls) & Node.DOCUMENT_POSITION_FOLLOWING)
      && Boolean(controls.compareDocumentPosition(docs) & Node.DOCUMENT_POSITION_FOLLOWING)
      && panelsFit && Math.max(nameBox.bottom, formBox.bottom) < docsBox.top
      && same(docsBox.left, nameBox.left) && same(docsBox.right, formBox.right)
      && document.documentElement.scrollWidth === viewportWidth;
  }, width), "generator, name card, and full-width quickstart follow the viewport layout without overflow");
}

for (const width of [320, 390, 880, 920, 1042, 1280]) {
  test(`the local quickstart stays accessible before and after an offline roll at ${width}px`, () => withPage(async page => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto(url);
    const generate = await ready(page);
    const panel = quickstart(page);
    assert(await panel.isVisible());
    assert(await panel.getByRole("heading", { name: "CLI quickstart" }).isVisible());
    assert.deepEqual(await panel.locator(".cli-example h4 code").allTextContents(), [
      "botnames", "botnames lint", "botnames --list-jobs",
    ]);
    const outputs = await panel.locator(".cli-example pre").allTextContents();
    assert.equal(outputs.length, 3);
    for (const output of outputs.slice(0, 2)) assert.equal(new Set(output.trim().split("\n")).size, 5);
    const catalog = JSON.parse(await (await fetch(new URL("job-cues.json", url))).text());
    assert.deepEqual(JSON.parse(outputs[2]), catalog.jobs.find(job => job.cue === "lint"));
    const docsBox = await panel.locator(".quickstart").boundingBox();
    const accessBox = await panel.locator(".cli-access").boundingBox();
    if (width >= 896) {
      assert(docsBox.x + docsBox.width < accessBox.x);
      assert(Math.abs(docsBox.width / accessBox.width - 3) < 0.02);
    } else {
      assert(docsBox.y + docsBox.height < accessBox.y);
    }
    assert.equal(await page.locator("#results").isVisible(), true);
    await verifyGeneratorLayout(page, width);

    const form = page.locator(".control-panel");
    const formPosition = await form.boundingBox();
    await page.locator("#theme").selectOption("techbro");
    assert.equal(await page.locator("#results").isVisible(), false);
    assert.equal((await form.boundingBox()).x, formPosition.x);
    await generate.focus();
    await page.keyboard.press("Tab");
    assert(await page.locator("#surprise").evaluate(element => element === document.activeElement));
    await page.keyboard.press("Tab");
    assert(await page.locator("#browse-cues summary").evaluate(element => element === document.activeElement));
    for (const label of ["CLI command reference", "Blood SDK reference", "Find job cues", "Run it locally", "Architecture guide", "Markdown for agents", "Install the CLI", "Download installer"]) {
      await page.keyboard.press("Tab");
      const link = panel.getByRole("link", { name: label, exact: true });
      assert(await link.evaluate(element => element === document.activeElement && element.matches(":focus-visible")), label);
    }
    assert.equal(await page.getByRole("link", { name: "Privacy", exact: true }).count(), 1);

    await page.context().setOffline(true);
    await page.getByRole("textbox", { name: "Job word", exact: true }).fill("diff");
    await generate.click();
    assert.equal(await page.locator("#result-names li").count(), 5);
    assert(await panel.isVisible());
    await verifyGeneratorLayout(page, width);
  }));
}

test("agents can find and fetch the Markdown quickstarts without JavaScript", () => withPage(async page => {
  await page.goto(url);
  const link = await page.getByRole("link", { name: "Markdown for agents" }).getAttribute("href");
  assert.equal(link, await page.locator('link[rel="alternate"][type="text/markdown"]').getAttribute("href"));
  const quickstart = await fetch(new URL(link, url));
  assert.equal(quickstart.status, 200);
  const markdown = await quickstart.text();
  assert.match(markdown, /\nbotnames lint\n/);
  assert.match(markdown, /sh "\$installer"/);
  assert.match(markdown, /install -m 755 build\/botnames "\$HOME\/\.local\/bin\/"/);

  const sdk = await fetch(new URL("docs/SDK.md", url));
  assert.equal(sdk.status, 200);
  const sdkMarkdown = await sdk.text();
  assert.match(sdkMarkdown, /\nblood pkg lock\n[\s\S]*\nBLOOD_OFFLINE=1 blood build/);
  assert(sdkMarkdown.includes("https://madflojo.github.io/bloody-brilliant-bot-names/index.md#find-job-cues"));
  assert(sdkMarkdown.includes("https://madflojo.github.io/bloody-brilliant-bot-names/index.md#recipes-by-job"));
  assert.match(sdkMarkdown, /rev: "[a-f0-9]{40}"[\s\S]+?v0\.4\.0 revision in the quickstart[\s\S]+?botnames\.cue_catalog\(\)/);
  const index = await fetch(new URL("llms.txt", url));
  assert.equal(index.status, 200);
  assert.match(await index.text(), /bloody-brilliant-bot-names\/index\.md[\s\S]*bloody-brilliant-bot-names\/docs\/SDK\.md/);
}, { javaScriptEnabled: false }));

test("the architecture guide renders both request paths without JavaScript", () => withPage(async page => {
  const source = await fetch(new URL("docs/ARCHITECTURE.md", url));
  assert.equal(source.status, 200);
  const markdown = await source.text();
  for (const label of ["Native CLI", "WebAssembly adapter", "Blood generator"]) assert(markdown.includes(label));

  for (const width of [320, 390, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto(new URL("docs/ARCHITECTURE.html", url).href);
    assert.equal(await page.locator("pre code.language-mermaid").count(), 0, "readers should see a diagram instead of Mermaid source");
    const flows = page.locator(".request-paths");
    assert(await flows.isVisible());
    assert.deepEqual(await flows.locator(":scope > li > strong").allTextContents(),
      ["Browser", "Native", "Shared"]);
    const paths = await flows.locator(":scope > li > ol").evaluateAll(lists =>
      lists.map(list => [...list.children].map(item => item.textContent.trim())));
    assert.deepEqual(paths, [
      ["Static HTML form", "JavaScript adapter", "WebAssembly adapter"],
      ["Native CLI"],
      ["Blood generator", "Bundled theme catalogs"],
    ]);
    assert.match(await page.locator(".request-paths + p").innerText(),
      /WebAssembly adapter and the native CLI both call the Blood generator/);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
    assert.equal(await page.getByRole("link", { name: "Raw Markdown", exact: true }).getAttribute("href"), "ARCHITECTURE.md");
  }
}, { javaScriptEnabled: false }));

test("first-party docs have HTML and paired Markdown without JavaScript", () => withPage(async page => {
  await page.setViewportSize({ width: 320, height: 800 });
  const publicSite = "https://madflojo.github.io/bloody-brilliant-bot-names/";
  const docs = [
    ["Install the CLI", "guide.html", "index.md", "Bloody Brilliant Bot Names", "botnames lint"],
    ["Blood SDK reference", "docs/SDK.html", "docs/SDK.md", "Blood SDK", "blood pkg lock"],
    ["Architecture guide", "docs/ARCHITECTURE.html", "docs/ARCHITECTURE.md", "Offline generator architecture", "botnames"],
  ];
  const discovery = await (await fetch(new URL("llms.txt", url))).text();
  const sitemap = await (await fetch(new URL("sitemap.xml", url))).text();
  for (const [label, html, markdown, title, example] of docs) {
    await page.goto(url);
    await page.getByRole("link", { name: label, exact: true }).click();
    assert.equal(new URL(page.url()).pathname, new URL(html, url).pathname);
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
  for (const [anchor, heading] of [
    ["macos-cli", "h3"],
    ["linux-cli-and-local-web-bundle", "h3"],
    ["recipes-by-job", "h3"],
    ["troubleshoot-the-cli", "h2"],
    ["build-and-run-with-docker", "h3"],
  ]) {
    await page.goto(new URL(`guide.html#${anchor}`, url).href);
    assert(await page.locator(`${heading}#${anchor}:target`).isVisible());
  }
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto(new URL("guide.html", url).href);
    assert.equal(await page.locator("article table").count(), 0);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
    await page.goto(new URL("docs/SDK.html", url).href);
    const code = page.locator("article pre").first();
    assert(await code.evaluate(block => getComputedStyle(block).whiteSpace === "pre"
      && block.scrollWidth > block.clientWidth && block.tabIndex === 0));
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
    await code.focus();
    assert(await code.evaluate(block => block === document.activeElement
      && block.matches(":focus-visible")));
    assert(await code.evaluate(block => {
      block.scrollLeft = block.scrollWidth;
      return block.scrollLeft > 0 && document.documentElement.scrollLeft === 0;
    }));
  }
}, { javaScriptEnabled: false }));

test("offline roll results clear on rejected input without extra requests", () => withPage(async page => {
  const requests = [];
  page.on("request", request => requests.push(request.url()));
  await page.goto(url);
  const generate = await ready(page);
  await page.locator("#theme").selectOption("techbro");
  const input = page.getByRole("textbox", { name: "Job word", exact: true });
  const reroll = page.locator("#reroll");
  const results = page.locator("#results");
  const rows = results.locator(".result-name");
  const status = page.getByRole("status");
  assert.equal(await input.inputValue(), "");
  assert(await reroll.isDisabled());
  assert.equal(await results.isVisible(), false);
  assert.equal(await page.locator("#status").textContent(), "");
  const knownAssets = new Set(Object.keys(files).map(path => `${url}${path}`));
  assert(requests.every(request => knownAssets.has(request)), requests.join("\n"));
  assert.equal(new Set(requests).size, requests.length, "each startup asset should be requested only once");

  await page.context().setOffline(true);
  await page.waitForFunction(() => !navigator.onLine);
  const initialRequests = requests.length;
  await input.fill("diff");
  await generate.press("Enter");
  const rolled = await rows.allTextContents();
  assert.equal(rolled.length, 5);
  assert.equal(new Set(rolled).size, 5);
  assert.match(await status.ariaSnapshot(), /Five names ready/);
  await reroll.press("Enter");
  const rerolled = await rows.allTextContents();
  assert.equal(rerolled.length, 5);
  assert.equal(new Set(rerolled).size, 5);
  assert.notDeepEqual(new Set(rerolled), new Set(rolled));

  await input.fill("");
  await generate.press("Enter");
  assert.equal(await results.isVisible(), false);
  assert(await reroll.isDisabled());
  assert.equal(requests.length, initialRequests);
}));

test("the local quickstart works with JavaScript disabled", () => withPage(async page => {
  await page.goto(url);
  assert(await page.getByRole("button", { name: "Generate names" }).isDisabled());
  const panel = quickstart(page);
  assert(await panel.isVisible());
  assert.equal(await panel.locator(".cli-example pre").count(), 3);
  for (const [label, fragment, href] of [
    ["Install the CLI", "#cli-title", "guide.html#get-the-cli"],
    ["Blood SDK reference", "#sdk-title", "docs/SDK.html"],
    ["Run it locally", "#self-host-title", "guide.html#run-the-web-bundle-locally"],
  ]) {
    await page.goto(new URL(fragment, url).href);
    const target = panel.locator(`${fragment}:target`);
    assert(await target.isVisible());
    assert.equal(await panel.getByRole("link", { name: label, exact: true }).getAttribute("href"), href);
  }

  const download = panel.getByRole("link", { name: "Download installer", exact: true });
  assert.equal(await download.getAttribute("href"), "install-cli.sh");
  assert.equal(await download.getAttribute("download"), "");
  const response = await fetch(new URL("install-cli.sh", url));
  assert.equal(response.status, 200);
  assert.deepEqual(Buffer.from(await response.arrayBuffer()), await readFile(new URL("../scripts/install-cli.sh", import.meta.url)));

  await panel.getByRole("link", { name: "Install the CLI", exact: true }).click();
  const guide = await page.getByRole("main").innerText();
  const majorSections = await page.locator(".doc-page h2").allTextContents();
  assert.equal(majorSections[0], "Get the CLI");
  assert.deepEqual(majorSections.slice(-2), ["Use the Blood SDK", "Run the web bundle locally"]);
  assert(!majorSections.includes("Roll in a browser"));
  for (const recipe of [
    "./build/botnames lint",
    "botnames diagnose",
    "botnames --theme food --style puns",
    "botnames --theme robotics sleepy",
    "botnames --theme cryptids --job triage",
    "botnames --theme resource",
  ]) {
    assert(guide.includes(recipe), recipe);
  }
  assert.match(guide, /Gatekeeper because it is unnotarized/);
  assert.match(guide, /git clone --depth 1 --branch v0\.4\.0[\s\S]+?\.git &&\s+cd bloody-brilliant-bot-names &&\s+make cli &&\s+\.\/build\/botnames lint/);
  const installer = await page.getByRole("link", { name: "v0.4.0 installer", exact: true }).getAttribute("href");
  assert.match(installer, /^https:\/\/raw\.githubusercontent\.com\/madflojo\/bloody-brilliant-bot-names\/[a-f0-9]{40}\/scripts\/install-cli\.sh$/);
  assert.match(guide, /set -eu\s+installer=\$\(mktemp\)\s+trap 'rm -f "\$installer"' EXIT/);
  assert(guide.includes(`'${installer}'\n  sh "$installer"`));
  assert(!guide.includes("tar -xzf \"$archive\""));
  assert.match(guide, /Use --job to require a reviewed match/);
  assert(guide.includes("botnames --theme techbro --surprise"));
  assert.match(guide, /install -m 755 build\/botnames "\$HOME\/\.local\/bin\/"/);
  assert.match(guide, /export PATH="\$HOME\/\.local\/bin:\$PATH"/);
  const catalog = page.getByRole("link", { name: "shared job catalog", exact: true });
  assert.equal(await catalog.getAttribute("href"), "job-cues.json");
  assert.equal((await fetch(new URL("job-cues.json", page.url()))).status, 200);
}, { javaScriptEnabled: false }));

test("the current module starts with the previous homepage markup and stylesheet", () => withPage(async page => {
  const homepage = await readFile(resolve(site, "index.html"), "utf8");
  const cachedHomepage = homepage
    .replace(/<p id="status" role="status">.*?<\/p>/s,
      '<p id="status" role="status">If the generator is unavailable, reload the page to try again.</p>')
    .replace(/<p id="startup-recovery">.*?<\/p>/s, "")
    .replace(/<p id="cue-label">.*?<\/p>/s, "")
    .replace('aria-labelledby="cue-label"', 'aria-label="Suggested job cues"');
  assert.doesNotMatch(cachedHomepage, /id="(?:startup-recovery|startup-hint|cue-label)"/);
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.route(url, route => route.fulfill({ contentType: "text/html", body: cachedHomepage }));
  await page.route(`${url}style.css`, route => route.fulfill({ contentType: "text/css", body: "" }));
  await page.goto(url);
  assert(await (await ready(page)).isEnabled());
  const names = page.locator(".result-name");
  assert.equal(new Set(await names.allTextContents()).size, 5);
  await page.context().setOffline(true);
  await page.locator("#theme").selectOption("techbro");
  const input = page.getByRole("textbox", { name: "Job word", exact: true });
  await input.fill("CI doctor");
  await page.getByRole("button", { name: "diagnose", exact: true }).press("Enter");
  assert.equal(await page.locator("#result-word").textContent(), "Names for diagnose");
  assert.equal(new Set(await names.allTextContents()).size, 5);
  assert.deepEqual(errors, []);
}));

test("the current homepage clears recovery when the previous module starts", () => withPage(async page => {
  // The previous module replaces #status while starting and enables #controls
  // after loading Wasm. Use that existing DOM contract with a real generator.
  const cachedModule = `
    const status = document.querySelector("#status");
    const controls = document.querySelector("#controls");
    status.textContent = "Loading the name generator…";
    const { loadGenerator } = await import("./generator.mjs");
    const response = await fetch("./botnames.wasm");
    const generator = await loadGenerator(await response.arrayBuffer());
    status.textContent = "";
    controls.disabled = false;
    const list = document.querySelector("#result-names");
    for (const name of generator.robotics("surprise", 0, 0)) {
      const row = document.createElement("li");
      row.className = "result-name";
      row.textContent = name;
      list.append(row);
    }
    document.querySelector("#result-word").textContent = "Robotics names for Surprise me";
    document.querySelector("#results").hidden = false;
    status.textContent = "Five names ready.";
  `;
  await page.route(`${url}app.mjs`, route => route.fulfill({ contentType: "text/javascript", body: cachedModule }));
  await page.route(`${url}style.css`, route => route.fulfill({ contentType: "text/css", body: "" }));
  await page.goto(url);
  await ready(page);
  assert.equal(new Set(await page.locator(".result-name").allTextContents()).size, 5);
  assert.equal(await page.getByRole("link", { name: "Reload the page", exact: true }).count(), 0,
    "a successful roll clears startup recovery even with the previous module and stylesheet");
}));

for (const asset of ["app.mjs", "generator.mjs", "botnames.wasm", "techbro-cues.json", "food-cues.json", "cryptid-cues.json"]) {
  const widths = ["app.mjs", "botnames.wasm"].includes(asset) ? [320, 390] : [1280];
  for (const width of widths) {
    test(`failed ${asset} gives reload guidance and recovers at ${width}px`, () => withPage(async page => {
      await page.setViewportSize({ width, height: 740 });
      const requests = [];
      page.on("request", request => requests.push(request.url()));
      const path = `${url}${asset}`;
      await page.route(path, route => route.fulfill({ status: 404 }));
      await page.goto(url);
      const status = page.getByRole("status");
      if (asset !== "app.mjs") await status.filter({ hasText: "could not start" }).waitFor();
      if (asset === "app.mjs") assert.match(await page.locator("#startup-recovery").allTextContents().then(words => words.join("")), /trouble loading names/i);
      assert.equal(await page.locator("#results").isVisible(), false);
      assert(await quickstart(page).isVisible());
      assert(await page.getByRole("button", { name: "Generate names" }).isDisabled());

      const retry = page.getByRole("link", { name: "Reload the page", exact: true });
      assert.equal(await retry.count(), 1, "show a real reload link while the generator is unavailable");
      const cli = page.locator("#startup-recovery").getByRole("link", { name: "install the CLI", exact: true });
      assert.equal(await cli.getAttribute("href"), "guide.html#get-the-cli");
      assert.equal((await fetch(new URL(await cli.getAttribute("href"), url))).status, 200);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);

      await page.getByRole("link", { name: "Available as a CLI & a Blood package", exact: true }).focus();
      await page.keyboard.press("Tab");
      assert(await retry.evaluate(link => document.activeElement === link && link.matches(":focus-visible")));
      await page.unroute(path);
      await page.keyboard.press("Enter");
      assert(await (await ready(page)).isEnabled());
      assert.equal(await page.locator("#theme").inputValue(), "robotics");
      assert.equal(await page.locator("#bot-trait").inputValue(), "surprise");
      const names = page.locator(".result-name");
      const initial = await names.allTextContents();
      assert.equal(initial.length, 5);
      assert.equal(new Set(initial).size, 5);
      assert.equal(await retry.count(), 0);
      assert.doesNotMatch(await status.ariaSnapshot(), /could not start|trouble loading names/i);
      assert(await page.evaluate(() => document.activeElement === document.body));

      const initialRequests = requests.length;
      await page.context().setOffline(true);
      const reroll = page.locator("#reroll");
      await reroll.press("Enter");
      const next = await names.allTextContents();
      assert.equal(new Set(next).size, 5);
      assert.notDeepEqual(next, initial);
      await page.getByRole("button", { name: `Copy ${next[0]}`, exact: true }).press("Enter");
      await page.locator("#copy-status").filter({ hasText: `Copied ${next[0]}.` }).waitFor();
      assert.equal(requests.length, initialRequests);
    }));
  }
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
  const reroll = page.locator("#reroll");
  const entries = page.locator(".result-name");
  assert.equal(await input.count(), 1, "the form has a labeled single-word input");
  assert(await reroll.isDisabled());

  await page.keyboard.press("Tab");
  assert(await page.getByRole("link", { name: "Available as a CLI & a Blood package", exact: true })
    .evaluate(link => link === document.activeElement && link.matches(":focus-visible")));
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
  await page.getByRole("button", { name: "Generate from my word", exact: true }).press("Enter");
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
  const reroll = page.locator("#reroll");
  const entries = page.locator(".result-name");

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
  const reroll = page.locator("#reroll");
  const entries = page.locator(".result-name");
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
  assert.ok(next.filter(name => !first.includes(name)).length >= 3);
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

async function verifyTechBroSearch(page, width) {
  const requests = [];
  page.on("request", request => requests.push(request.url()));
  await page.setViewportSize({ width, height: 740 });
  await page.goto(url);
  const generate = await ready(page);
  const initialRequests = requests.length;
  const initialURL = page.url();
  await page.context().setOffline(true);
  await page.locator("#theme").selectOption("techbro");

  const input = page.getByRole("textbox", { name: "Job word", exact: true });
  const reroll = page.locator("#reroll");
  const results = page.locator(".result-name");
  const status = page.getByRole("status");
  const rollAnyway = page.getByRole("button", { name: "Generate from my word" });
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

  assert.match(await page.locator("#example").innerText(), /CI doctor.*diagnose.*generate/i);
  await input.fill("CI doctor");
  assert.match(await status.ariaSnapshot(), /suggested jobs: diagnose/i);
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
  assert.match(await status.ariaSnapshot(), /example jobs: diagnose, cache, deploy/i);
  await reroll.press("Enter");
  assert.equal(await page.getByRole("heading", { name: "Names for diagnose" }).count(), 1);
  assert.notDeepEqual((await results.allTextContents()).sort(), first.sort());

  await generate.press("Enter");
  assert.equal(await results.count(), 0);
  assert.ok(await reroll.isDisabled());
  assert.match(await status.ariaSnapshot(), /no reviewed match/i);
  assert.ok(await input.evaluate(element => element === document.activeElement));
  await input.fill("calendar");
  assert.equal(await rollAnyway.count(), 0);
  await page.getByRole("button", { name: "schedule", exact: true }).waitFor();
  await input.fill("constructor");
  await generate.press("Enter");
  assert.equal(await results.count(), 0);
  assert.match(await status.ariaSnapshot(), /no reviewed match/i);
  await input.fill("orbit");
  await generate.press("Enter");
  const suggestionCount = await page.locator("#cue-choices button").count();
  for (let step = 0; step <= suggestionCount; step++) await page.keyboard.press("Tab");
  assert.ok(await rollAnyway.evaluate(element => element === document.activeElement));
  await page.keyboard.press("Enter");
  assert.ok(await input.evaluate(element => element === document.activeElement));
  assert.equal(await results.count(), 5);
  assert.ok((await results.allTextContents()).every(name => name.includes("Orbit")));
  assert(await page.getByRole("heading", { name: "Generated names for orbit", exact: true }).isVisible());
  assert.match(await status.ariaSnapshot(), /generated from your word without a reviewed match/i);
  await input.fill("calendar");
  assert.ok(await page.getByRole("button", { name: "schedule", exact: true }).isVisible());
  const theme = page.getByRole("combobox", { name: "Theme" });
  await theme.selectOption("robotics");
  await theme.selectOption("techbro");
  assert.equal(await results.count(), 0);
  assert.ok(await reroll.isDisabled());
  assert.equal(await page.locator("#cue-picker").isVisible(), false);
  assert.equal(requests.length, initialRequests);
  assert.equal(page.url(), initialURL);
  assert.deepEqual(await page.evaluate(() => [localStorage.length, sessionStorage.length]), [0, 0]);
}

async function verifySupportedJobs(page, width) {
  await page.setViewportSize({ width, height: 740 });
  await page.goto(url);
  const generate = await ready(page);
  await page.locator("#theme").selectOption("techbro");
  await page.context().setOffline(true);
  const browse = page.getByText("Browse supported jobs", { exact: true });
  await browse.press("Enter");
  const catalog = page.getByRole("combobox", { name: "Supported job" });
  const { themes } = JSON.parse(await readFile(resolve(site, "job-cues.json"), "utf8"));
  assert.deepEqual(await catalog.locator("option").evaluateAll(nodes => nodes.map(node => node.value)), themes.techbro);
  await page.keyboard.press("Tab");
  const filter = page.getByRole("searchbox", { name: "Filter supported jobs" });
  assert(await filter.evaluate(input => document.activeElement === input));
  await filter.fill("CI doctor");
  assert.equal(await catalog.inputValue(), "diagnose");
  await filter.fill("no such job");
  assert(await catalog.isDisabled());
  assert(await page.getByRole("button", { name: "Generate for this job" }).isDisabled());
  await filter.fill("handoff");
  await page.keyboard.press("Tab");
  assert(await catalog.evaluate(select => document.activeElement === select));
  await catalog.selectOption("handoff");
  await page.keyboard.press("Tab");
  const useJob = page.getByRole("button", { name: "Generate for this job", exact: true });
  assert(await useJob.evaluate(button => document.activeElement === button));
  await page.keyboard.press("Enter");
  assert.equal(await page.getByRole("heading", { name: "Names for handoff" }).count(), 1);

  const input = page.getByRole("textbox", { name: "Job word", exact: true });
  const status = page.getByRole("status");
  for (const invalid of ["CI doctor", " ".repeat(61) + "task"]) {
    await input.fill(invalid);
    await generate.press("Enter");
    assert.match(await status.ariaSnapshot(), /one job word.*64 UTF-8 bytes/);
    assert.equal(await page.locator("#result-names li").count(), 0);
    assert.equal(await page.getByRole("button", { name: "Generate from my word" }).count(), 0);
    assert.ok(await page.locator("#reroll").isDisabled());
  }
}

for (const width of [320, 390]) {
  test(`TechBro job search and explicit fallback work offline at ${width}px`, () =>
    withPage(page => verifyTechBroSearch(page, width)));
  test(`Browse supported jobs and invalid submissions work by keyboard at ${width}px`, () =>
    withPage(page => verifySupportedJobs(page, width)));
}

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
    const button = await page.locator("#reroll").boundingBox();
    assert.ok(button && button.y + button.height <= 740, `Reroll fits above the fold at ${width}px`);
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
  assert.match(await page.locator(".brand").innerText(), /Find a name for your next bot, script, or service/);
  assert.match(await page.locator(".privacy-note").innerText(), /Names are generated on this device/);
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
    assert.equal(await footer.getByRole("link").count(), 4);
    assert.ok(await footer.getByRole("link", { name: "Privacy", exact: true }).isVisible());
    assert.match(await footer.innerText(), /Made by Benjamin Cane\s+Made in\s+🩸/);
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
const publicOrigin = new URL(publicSite).origin;
const tagScript = `
  const originalPush = window.dataLayer.push.bind(window.dataLayer);
  window.dataLayer.push = function (command) {
    originalPush(command);
    if (window["ga-disable-G-FDXTSW0M43"]) return;
    if (command[0] === "config") {
      for (const name of ["botnames_analytics_ga", "botnames_analytics_ga_FDXTSW0M43"]) {
        const defaults = window.dataLayer.find(entry => entry[0] === "set")[1];
        document.cookie = name + "=test; Path=" + defaults.cookie_path + "; Secure; SameSite=Lax";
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

test("analytics starts automatically on the hosted homepage without a switch", () => withPage(async page => {
  const google = await interceptAnalytics(page);
  await page.goto(`${publicOrigin}/private-referrer?referrer-marker=private`);
  const view = page.waitForRequest("https://www.google-analytics.com/g/collect?**");
  await page.getByRole("link", { name: "Open generator" }).click();
  const request = await view;
  assert.deepEqual(Object.fromEntries(new URL(request.url()).searchParams), {
    en: "page_view", tid: tagId, dl: publicSite, dr: publicOrigin,
  });
  assert.equal((await request.allHeaders()).referer, undefined);
  assert.equal((await google[0].allHeaders()).referer, undefined);
  assert.equal(await page.locator("#analytics-toggle").count(), 0);
  const cookies = await page.context().cookies(publicSite);
  assert.deepEqual(cookies.map(({ name }) => name).sort(), [
    "botnames_analytics_ga", "botnames_analytics_ga_FDXTSW0M43",
  ]);
  assert(cookies.every(cookie => cookie.path === basePath));
  const config = await page.evaluate(() => Array.from(window.dataLayer.find(command => command[0] === "config")));
  assert.deepEqual(config, ["config", tagId, { send_page_view: false }]);
  const consent = await page.evaluate(() => Array.from(window.dataLayer[0]));
  assert.deepEqual(consent, ["consent", "default", {
    ad_storage: "denied",
    ad_user_data: "denied", ad_personalization: "denied",
  }]);

  const generate = await ready(page);
  await page.locator("#theme").selectOption("techbro");
  await page.getByRole("textbox", { name: "Job word" }).fill("diff");
  await generate.click();
  assert.equal(await page.locator(".result-name").count(), 5);
  await page.locator("#reroll").click();
  assert.equal(google.length, 2);
}));

test("analytics stays off locally, on adjacent project paths, and with browser opt-outs", () => withPage(async page => {
  const google = await interceptAnalytics(page);
  await page.goto(url);
  await ready(page);
  await page.goto(`${publicSite}index.html`);
  await ready(page);
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "globalPrivacyControl", { value: true });
  });
  await page.goto(publicSite);
  await ready(page);
  assert.deepEqual(google, []);
}));

test("analytics respects Do Not Track", () => withPage(async page => {
  const google = await interceptAnalytics(page);
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "doNotTrack", { value: "1" });
  });
  await page.goto(publicSite);
  await ready(page);
  assert.deepEqual(google, []);
}));

test("a blocked analytics tag leaves offline generation usable", () => withPage(async page => {
  await interceptAnalytics(page, route => route.abort());
  await page.goto(publicSite);
  const generate = await ready(page);
  await page.context().setOffline(true);
  await generate.click();
  assert.equal(await page.locator(".result-name").count(), 5);
}));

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
  const rows = page.locator(".result-name");
  const names = () => rows.allTextContents();

  await generate.click();
  await heading.filter({ hasText: /^Food & Beverage names · Mixed$/ }).waitFor();
  assert.equal(new Set(await names()).size, 5);

  await page.locator("#browse-cues summary").click();
  const cues = page.getByRole("combobox", { name: "Supported job" });
  assert.deepEqual(await cues.getByRole("option").allTextContents(), [
    "access", "brief", "cache", "forecast", "schedule", "test", "triage",
  ]);
  await cues.selectOption("triage");
  await page.getByRole("button", { name: "Generate for this job" }).click();
  await heading.filter({ hasText: "Food & Beverage names for triage" }).waitFor();
  const prior = await names();
  assert.equal(new Set(prior).size, 5);

  await input.fill("orbit");
  await page.locator("#reroll").click();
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
  const reroll = page.locator("#reroll");
  const heading = page.locator("#result-word");
  const status = page.getByRole("status");
  const rows = page.locator(".result-name");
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
  await page.getByRole("combobox", { name: "Supported job" }).selectOption("test");
  await page.getByRole("button", { name: "Generate for this job" }).press("Enter");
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
  const reroll = page.locator("#reroll");
  const rows = page.locator(".result-name");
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
  const index = page.getByRole("combobox", { name: "Supported job" });
  assert.deepEqual(await index.getByRole("option").allTextContents(), Object.keys(cues).sort());
  await index.selectOption("triage");
  await page.getByRole("button", { name: "Generate for this job" }).press("Enter");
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
  const reroll = page.locator("#reroll");
  const heading = page.locator("#result-word");
  const results = page.locator(".result-name");
  const status = page.getByRole("status");
  const catalog = async () => JSON.parse(await readFile(new URL("../data/resource-names.json", import.meta.url), "utf8"));

  await theme.selectOption("techbro");
  await job.fill("diff");
  await generate.press("Enter");
  await heading.filter({ hasText: "Names for diff" }).waitFor();
  await theme.selectOption("resource");
  assert.equal(await theme.inputValue(), "resource");
  assert.equal(await theme.getByRole("option", { name: "Resource names" }).count(), 1);
  assert.equal(await page.locator("#status").textContent(), "");
  assert.equal(await job.isVisible(), false);
  assert.equal(await trait.isVisible(), false);
  assert.equal(await browse.isVisible(), false);
  assert.equal(await results.count(), 0);
  assert.equal(await reroll.isDisabled(), true);

  await theme.focus();
  await page.keyboard.press("Tab");
  assert(await page.getByRole("checkbox", { name: "Add a random suffix" })
    .evaluate(checkbox => document.activeElement === checkbox));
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

test("Surprise rolls each theme offline and TechBro Reroll keeps its selected cue", () => withPage(async page => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.addInitScript(() => {
    let seed = 0;
    Object.defineProperty(crypto, "getRandomValues", { value: values => {
      values[0] = seed++;
      return values;
    } });
  });
  await page.goto(url);
  await ready(page);
  await page.context().setOffline(true);
  const theme = page.getByRole("combobox", { name: "Theme" });
  const surprise = page.getByRole("button", { name: "Surprise me", exact: true });
  const generator = await loadGenerator(await readFile(resolve(site, "botnames.wasm")));
  const expected = {
    robotics: generator.robotics("surprise", 1),
    food: generator.food("", 2),
    cryptids: generator.cryptids(3),
    resource: generator.resource(4),
    techbro: generator.names(generator.surpriseJob(5), 5),
  };
  for (const [value, names] of Object.entries(expected)) {
    await theme.selectOption(value);
    assert(await surprise.evaluate(element => element.getBoundingClientRect().right <= innerWidth));
    await surprise.press("Enter");
    assert.deepEqual(await page.locator(".result-name").allTextContents(), names);
    assert.equal(new Set(names).size, 5);
  }
  const heading = page.locator("#result-word");
  const first = await heading.textContent();
  assert.match(first, /^Names for [a-z0-9]+$/);
  await page.getByRole("textbox", { name: "Job word", exact: true }).fill("orbit");
  await page.getByRole("button", { name: "Generate again" }).press("Enter");
  assert.equal(await heading.textContent(), first);
  assert.deepEqual(await page.locator(".result-name").allTextContents(), generator.names(generator.surpriseJob(5), 5, 1));
  await surprise.press("Enter");
  assert.notEqual(await heading.textContent(), first);
  assert.deepEqual(await page.locator(".result-name").allTextContents(), generator.names(generator.surpriseJob(6), 6));
}));

for (const confirmFallback of [false, true]) {
  const pending = confirmFallback ? "pending fallback" : "unsubmitted draft";
  test(`a stalled shared catalog leaves generation available and refreshes the ${pending}`, () => withPage(async page => {
    const request = Promise.withResolvers();
    const release = Promise.withResolvers();
    await page.route("**/job-cues.json", async route => {
      request.resolve();
      await release.promise;
      await route.fulfill({ json: JSON.parse(await readFile(resolve(site, "job-cues.json"), "utf8")) });
    });
    try {
      await page.goto(url, { waitUntil: "commit" });
      await request.promise;
      const generate = await ready(page);
      assert.equal(await page.locator(".result-name").count(), 5);
      await page.locator("#theme").selectOption("techbro");
      assert.equal(await page.getByRole("button", { name: "Surprise me" }).count(), 0);
      const input = page.getByRole("textbox", { name: "Job word", exact: true });
      const fallback = page.getByRole("button", { name: "Generate from my word" });
      await input.fill("lint");
      await generate.press("Enter");
      const names = await page.locator(".result-name").allTextContents();
      assert.equal(names.length, 5);
      await input.fill(confirmFallback ? "diagnos" : "CI doctor");
      if (confirmFallback) {
        await generate.press("Enter");
        assert(await fallback.isVisible());
        await fallback.focus();
      }
      const suggestion = page.getByRole("button", { name: "diagnose", exact: true });
      assert.equal(await suggestion.count(), 0);

      release.resolve();
      await page.getByRole("button", { name: "Surprise me" }).waitFor();
      assert(await suggestion.isVisible());
      assert(await page.locator("#browse-cues").isVisible());
      if (confirmFallback) {
        assert(await fallback.evaluate(button => document.activeElement === button));
        await page.keyboard.press("Enter");
        assert.equal(await page.locator("#result-word").textContent(), "Generated names for diagnos");
      } else {
        assert.deepEqual(await page.locator(".result-name").allTextContents(), names);
        assert.equal(await page.locator("#result-word").textContent(), "Names for lint");
      }
    } finally {
      release.resolve();
    }
  }));
}

for (const replacement of ["missing", "stale"]) {
  test(`a ${replacement} shared catalog keeps the existing first roll and avoids unsupported Surprise`, () => withPage(async page => {
    await page.route("**/job-cues.json", async route => {
      if (replacement === "missing") return route.fulfill({ status: 404, body: "" });
      const catalog = JSON.parse(await readFile(resolve(site, "job-cues.json"), "utf8"));
      catalog.revision = (catalog.revision + 1) >>> 0;
      catalog.themes.techbro = ["fakejob"];
      return route.fulfill({ json: catalog });
    });
    await page.goto(url);
    const generate = await ready(page);
    assert.equal(await page.locator(".result-name").count(), 5);
    await page.locator("#theme").selectOption("techbro");
    assert.equal(await page.getByRole("button", { name: "Surprise me", exact: true }).count(), 0);
    assert.equal(await page.getByRole("searchbox", { name: "Filter supported jobs" }).count(), 0);
    assert.equal(await page.locator("#browse-cues").isVisible(), false);
    await page.getByRole("textbox", { name: "Job word", exact: true }).fill("lint");
    await generate.press("Enter");
    assert.equal(await page.getByRole("heading", { name: "Names for lint" }).count(), 1);
  }));
}

test("an injected job outside the selected catalog cannot generate from the general pool", () => withPage(async page => {
  await page.goto(url);
  await ready(page);
  await page.locator("#theme").selectOption("food");
  await page.getByText("Browse supported jobs", { exact: true }).press("Enter");
  await page.locator("#available-cues").evaluate(select => select.add(new Option("lint", "lint", true, true)));
  await page.getByRole("button", { name: "Generate for this job" }).press("Enter");
  assert.match(await page.getByRole("status").textContent(), /Choose a supported job/);
  assert.equal(await page.locator(".result-name").count(), 0);
}));

const previousSite = process.env.BOTNAMES_PREVIOUS_WEB_DIR;
if (previousSite) {
  const previousSurprise = (await readFile(resolve(previousSite, "index.html"), "utf8")).includes('id="surprise"');
  for (const cached of [["", "style.css"], ["app.mjs", "style.css"], ["generator.mjs", "botnames.wasm"], ["botnames.wasm"], ["style.css"]]) {
    test(`the actual previous ${cached.map(asset => asset || "homepage").join(" and ")} can be mixed with new site assets`, () => withPage(async page => {
      for (const asset of cached) {
        const body = await readFile(resolve(previousSite, files[asset][0]));
        await page.route(path => path.href === `${url}${asset}`, route => route.fulfill({ contentType: files[asset][1], body }));
      }
      await page.setViewportSize({ width: 320, height: 740 });
      await page.goto(url);
      const generate = await ready(page);
      assert.equal(await page.locator(".result-name").count(), 5);
      assert.equal(await page.locator("#startup-recovery").count(), 0);
      const suffix = page.getByRole("checkbox", { name: "Add a random suffix" });
      const cssOnly = cached.length === 1 && cached[0] === "style.css";
      if (cssOnly) await suffix.check();
      else assert.equal(await suffix.count(), 0);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 320);
      await page.locator("#theme").selectOption("techbro");
      const surprise = page.getByRole("button", { name: "Surprise me", exact: true });
      if (previousSurprise || cssOnly) {
        await surprise.press("Enter");
        assert.equal(await page.locator(".result-name").count(), 5);
        assert.ok((await page.locator(".result-name").allTextContents())
          .every(name => /-[0-9a-hjkmnp-tv-z]{12}$/.test(name) === cssOnly));
      } else {
        assert.equal(await surprise.count(), 0);
      }
      await page.getByRole("textbox", { name: "Job word", exact: true }).fill("lint");
      await generate.press("Enter");
      assert.equal(await page.getByRole("heading", { name: "Names for lint" }).count(), 1);
    }));
  }
}

test("offline suffix opt-in follows the accepted roll and copies the entire name", () => withPage(async page => {
  await page.addInitScript(() => {
    let draw = 0;
    Object.defineProperty(crypto, "getRandomValues", { value: values => {
      if (values instanceof Uint32Array) values.fill(0x39a820e2);
      else values.fill(draw++ ? 255 : 0);
      return values;
    } });
  });
  await page.goto(url);
  const generate = await ready(page);
  const suffix = page.getByRole("checkbox", { name: "Add a random suffix" });
  assert.equal(await suffix.isChecked(), false);
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.context().setOffline(true);
  await page.locator("#theme").selectOption("techbro");
  await page.getByRole("textbox", { name: "Job word", exact: true }).fill("Étage9");
  await suffix.check();
  await generate.press("Enter");
  await page.getByRole("button", { name: "Generate from my word" }).press("Enter");
  const rows = page.locator(".result-name");
  const names = await rows.allTextContents();
  assert.equal(names.length, 5);
  assert.ok(names.every(name => name.endsWith("-000000000000")));
  assert.ok(names.some(name => /Étage9/iu.test(name)));
  await page.locator("#result-names button").first().press("Enter");
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), names[0]);

  await suffix.uncheck();
  await page.getByRole("button", { name: "Generate again" }).press("Enter");
  assert.ok((await rows.allTextContents()).every(name => name.endsWith("-zzzzzzzzzzzz")));
  await page.locator("#theme").selectOption("resource");
  await generate.press("Enter");
  assert.ok((await rows.allTextContents()).every(name => !/-[0-9a-hjkmnp-tv-z]{12}$/.test(name)));
}));

test("every browser theme decorates ordinary and Surprise draws, and failure clears pending Copy", () => withPage(async page => {
  await page.addInitScript(() => {
    window.suffixEntropy = { calls: 0, fail: false };
    Object.defineProperty(crypto, "getRandomValues", { value: values => {
      if (values instanceof Uint32Array) return values.fill(1);
      window.suffixEntropy.calls++;
      if (window.suffixEntropy.fail) throw new Error("entropy unavailable");
      for (let i = 0; i < values.length; i++) values[i] = i;
      return values;
    } });
    Object.defineProperty(navigator, "clipboard", { value: {
      writeText: () => new Promise(resolve => { window.resolveCopy = resolve; }),
    } });
  });
  await page.goto(url);
  const generate = await ready(page);
  const theme = page.getByRole("combobox", { name: "Theme" });
  await theme.selectOption("techbro");
  const surprise = page.getByRole("button", { name: "Surprise me", exact: true });
  await surprise.waitFor();
  assert.equal(await page.evaluate(() => window.suffixEntropy.calls), 0);
  await page.getByRole("checkbox", { name: "Add a random suffix" }).check();
  const generator = await loadGenerator(await readFile(resolve(site, "botnames.wasm")));
  const ordinary = {
    techbro: generator.names("lint", 1), robotics: generator.robotics("sleepy", 1),
    food: generator.food("", 1, 0, 1), cryptids: generator.cryptids(1), resource: generator.resource(1),
  };
  const random = {
    ...ordinary, techbro: generator.names(generator.surpriseJob(1), 1),
    robotics: generator.robotics("surprise", 1), food: generator.food("", 1),
  };
  const suffixes = ["000g40r40m30", "104gm2rc1m70", "208h44rm2mb1", "30chm6rw3mf1", "40gj48s44mk2"];
  const decorate = names => names.map((name, index) => `${name}-${suffixes[index]}`);
  const rows = page.locator(".result-name");

  for (const value of Object.keys(ordinary)) {
    await theme.selectOption(value);
    if (value === "techbro") await page.locator("#job-word").fill("lint");
    if (value === "robotics") await page.locator("#bot-trait").selectOption("sleepy");
    if (value === "food" || value === "cryptids") await page.locator("#job-word").fill("");
    if (value === "food") await page.locator("#food-style").selectOption("simple");
    await generate.press("Enter");
    assert.deepEqual(await rows.allTextContents(), decorate(ordinary[value]), value);
    await surprise.press("Enter");
    assert.deepEqual(await rows.allTextContents(), decorate(random[value]), value);
  }
  assert.equal(await page.evaluate(() => window.suffixEntropy.calls), 10);

  await page.locator("#result-names button").first().press("Enter");
  await page.waitForFunction(() => typeof window.resolveCopy === "function");
  await page.evaluate(() => { window.suffixEntropy.fail = true; });
  await page.locator("#reroll").press("Enter");
  await page.evaluate(() => window.resolveCopy());
  assert.equal(await rows.count(), 0);
  assert.equal(await page.locator("#copy-status").textContent(), "");
  assert.match(await page.getByRole("status").textContent(), /Could not add random suffixes/);
  await page.evaluate(() => { window.suffixEntropy.fail = false; });
  await generate.press("Enter");
  assert.deepEqual(await rows.allTextContents(), decorate(ordinary.resource));
}));


test("the native suffix checkbox fits narrow screens and supports visible keyboard focus", () => withPage(async page => {
  for (const width of [320, 390, 1280]) {
    await page.setViewportSize({ width, height: 740 });
    await page.goto(url);
    await ready(page);
    await page.locator("#bot-trait").focus();
    await page.keyboard.press("Tab");
    const checkbox = page.getByRole("checkbox", { name: "Add a random suffix" });
    assert(await checkbox.evaluate(input => input === document.activeElement && getComputedStyle(input).outlineStyle !== "none"));
    const box = await checkbox.boundingBox();
    const target = await page.locator('label[for="random-suffix"]').boundingBox();
    assert(box && box.width >= 16 && box.width <= 24);
    assert(target && target.height >= 44);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
    await page.keyboard.press("Space");
    assert(await checkbox.isChecked());
  }
}));
