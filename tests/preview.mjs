import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { once } from "node:events";
import { copyFile, mkdir, mkdtemp, readFile, readdir, rm, symlink, writeFile } from "node:fs/promises";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { relative, resolve } from "node:path";
import test from "node:test";
import { setTimeout as delay } from "node:timers/promises";

const executable = resolve(process.env.BOTNAMES_PREVIEW_BIN || "build/botnames-preview");
const site = resolve(process.env.BOTNAMES_WEB_DIR || "build/site");
const deployed = process.env.BOTNAMES_PREVIEW_URL;

async function withPreview(root, run) {
  const probe = createServer().listen(0, "127.0.0.1");
  await once(probe, "listening");
  const { port } = probe.address();
  await new Promise((resolve, reject) => probe.close(error => error ? reject(error) : resolve()));
  const preview = spawn(executable, [root, String(port)], { stdio: ["ignore", "ignore", "inherit"] });
  const exit = once(preview, "exit");
  const url = `http://127.0.0.1:${port}/`;
  try {
    await Promise.race([once(preview, "spawn"), exit]);
    await waitForPreview(url);
    await run(url);
  } finally {
    preview.kill("SIGTERM");
    await exit;
  }
}

async function waitForPreview(url) {
  for (let attempt = 0; attempt < 40; attempt++) {
    const response = await fetch(url, { signal: AbortSignal.timeout(500) }).catch(() => null);
    if (response?.ok) {
      await response.arrayBuffer();
      return;
    }
    await delay(100);
  }
  assert.fail(`Preview did not serve ${url}`);
}

test("the preview command rejects missing or invalid arguments", { skip: Boolean(deployed) }, () => {
  const help = spawnSync(executable, ["--help"], { encoding: "utf8" });
  assert.ifError(help.error);
  assert.equal(help.status, 0);
  assert.match(help.stdout, /botnames-preview.*SITE/);
  for (const args of [[], [site, "65536"], [site, "8000", "--unknown"], [site + "-missing"]]) {
    const invocation = spawnSync(executable, args, { encoding: "utf8" });
    assert.ifError(invocation.error);
    assert.equal(invocation.status, 2, args.join(" "));
    assert.notEqual(invocation.stderr, "");
  }
});

test("the preview serves bundle bytes with explicit MIME, and hides unrelated paths", async () => {
  async function check(url) {
    const types = new Map([
      ["", "text/html"],
      ["app.mjs", "text/javascript"],
      ["style.css", "text/css"],
      ["botnames.wasm", "application/wasm"],
      ["job-cues.json", "application/json"],
      ["index.md", "text/markdown"],
      ["docs/SDK.html", "text/html"],
      ["docs/SDK.md", "text/markdown"],
    ]);
    const files = await readdir(site, { recursive: true, withFileTypes: true });
    for (const path of ["", ...files.filter(file => file.isFile()).map(file => relative(site, resolve(file.parentPath, file.name)))]) {
      const response = await fetch(url + path);
      assert.equal(response.status, 200, path);
      if (types.has(path)) {
        assert.equal(response.headers.get("content-type").split(";")[0], types.get(path), path);
        types.delete(path);
      }
      assert.equal(response.headers.get("x-content-type-options"), "nosniff", path);
      assert.deepEqual(Buffer.from(await response.arrayBuffer()), await readFile(resolve(site, path || "index.html")), path);
    }
    assert.deepEqual([...types.keys()], [], "files with required MIME types are in the bundle");

    const installer = await fetch(url + "install-cli.sh");
    assert.equal(installer.status, 200);
    assert.deepEqual(Buffer.from(await installer.arrayBuffer()), await readFile(new URL("../scripts/install-cli.sh", import.meta.url)));

    const head = await fetch(url + "botnames.wasm", { method: "HEAD" });
    assert.equal(head.status, 200);
    assert.equal(head.headers.get("content-type"), "application/wasm");
    assert.equal((await head.arrayBuffer()).byteLength, 0);
    for (const path of ["missing", "docs/"]) {
      assert.equal((await fetch(url + path)).status, 404, path);
    }
    assert.equal((await fetch(url + "index.md", { method: "POST", body: "ignored" })).status, 405);
  }
  if (deployed) {
    await waitForPreview(deployed);
    await check(deployed);
  } else {
    await withPreview(site, check);
    const scratch = await mkdtemp(resolve(tmpdir(), "botnames-preview-test-"));
    try {
      const fixture = resolve(scratch, "site");
      await mkdir(fixture);
      await copyFile(resolve(site, "index.html"), resolve(fixture, "index.html"));
      await writeFile(resolve(fixture, "unlisted.txt"), "Unlisted file in the bundle");
      const outside = resolve(scratch, "local.txt");
      await writeFile(outside, "Local file outside the bundle");
      await symlink(outside, resolve(fixture, "mascot.webp"));
      await withPreview(fixture, async url => {
        assert.equal((await fetch(url + "unlisted.txt")).status, 404);
        const symlinkResponse = await fetch(url + "mascot.webp");
        assert([403, 404].includes(symlinkResponse.status));
        assert.doesNotMatch(await symlinkResponse.text(), /outside the bundle/);
      });
    } finally {
      await rm(scratch, { recursive: true, force: true });
    }
  }
});
