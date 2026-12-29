import assert from "node:assert/strict";
import { once } from "node:events";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { resolve } from "node:path";
import { after, before, test } from "node:test";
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
    assert(await page.getByRole("button").isDisabled());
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
    assert(await page.getByRole("button").isDisabled());
  } finally {
    releaseWasm();
  }
  const button = await ready(page);
  assert(requests.every(request => request.startsWith(url)));
  const initial = requests.length;
  await page.context().setOffline(true);

  const input = page.getByRole("textbox", { name: "What does your bot do, and how?" });
  await page.keyboard.press("Tab");
  assert(await input.evaluate(element => element === document.activeElement));
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  assert.match(await status.ariaSnapshot(), /task word/);
  assert(await input.evaluate(element => element === document.activeElement));

  await page.keyboard.type("restores backups and takes its time");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  assert.match(await status.ariaSnapshot(), /Three names ready/);
  assert.deepEqual(await page.locator("dd").allTextContents(), [
    "Restorey McFly", "Sleepy Phoenix", "Restore Stork",
  ]);
  const firstAnnouncement = await status.ariaSnapshot();
  await input.fill("caches API responses");
  await button.press("Enter");
  assert.deepEqual(await page.locator("dd").allTextContents(), [
    "Cache Me If You Can", "Steady Hoard Dragon", "Cache Cow",
  ]);
  const secondAnnouncement = await status.ariaSnapshot();
  assert.notEqual(secondAnnouncement, firstAnnouncement);
  assert.match(secondAnnouncement, /Cache Me If You Can.*Cache Cow/s);

  await input.fill("<img src=x onerror=alert(1)>");
  await button.press("Enter");
  assert.equal(await page.locator("#results img").count(), 0);
  assert.equal(await page.locator("#results dd:visible").count(), 3);
  assert.equal(requests.length, initial);
  assert.deepEqual(await page.evaluate(() => [localStorage.length, sessionStorage.length]), [0, 0]);
}));
