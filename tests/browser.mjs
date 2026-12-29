import assert from "node:assert/strict";
import { once } from "node:events";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { resolve } from "node:path";
import { after, before, test } from "node:test";
import { namePools } from "./catalog.mjs";
import { chromium } from "playwright";

const site = resolve(process.env.BOTNAMES_WEB_DIR || "build/site");
const basePath = "/bloody-brilliant-bot-names/";
const files = {
  "": ["index.html", "text/html"],
  "app.mjs": ["app.mjs", "text/javascript"],
  "generator.mjs": ["generator.mjs", "text/javascript"],
  "style.css": ["style.css", "text/css"],
  "botnames.wasm": ["botnames.wasm", "application/wasm"],
};
let browser;
let server;
let url;

before(async () => {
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

after(async () => {
  await browser?.close();
  server?.close();
});

async function withPage(run) {
  const context = await browser.newContext();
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

for (const asset of ["app.mjs", "generator.mjs", "botnames.wasm"]) {
  test(`failed ${asset} gives reload guidance and recovers`, () => withPage(async page => {
    const path = `${url}${asset}`;
    await page.route(path, route => route.fulfill({ status: 404 }));
    await page.goto(url);
    const status = page.getByRole("status");
    if (asset !== "app.mjs") await status.filter({ hasText: "could not start" }).waitFor();
    assert.match(await status.ariaSnapshot(), /reload/i);
    assert(await page.getByRole("button", { name: "Generate names" }).isDisabled());
    await page.unroute(path);
    await page.reload();
    assert(await (await ready(page)).isEnabled());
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
  await page.context().setOffline(true);
  const input = page.getByRole("textbox", { name: "Job word", exact: true });
  const reroll = page.getByRole("button", { name: "Reroll names", exact: true });
  const entries = page.getByRole("listitem");

  for (const [cue, original] of Object.entries(pools)) {
    const choices = original.filter(name => namePools(cue).curated.includes(name));
    if (!choices.length) continue;
    await input.fill(` ${cue.toUpperCase()} `);
    await generate.press("Enter");
    const missing = new Set(choices);
    let previous;
    for (let roll = 0; roll < 16 && missing.size; roll++) {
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
  assert.equal(await theme.inputValue(), "techbro");
  await theme.selectOption("robotics");
  assert.equal(await trait.inputValue(), "surprise");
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
