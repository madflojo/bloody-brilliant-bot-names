import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";

const project = fileURLToPath(new URL("../", import.meta.url));

for (const [target, entry] of [
  ["cli", "app/src/main.blood"],
  ["preview", "preview/src/main.blood"],
  ["web", "app/src/wasm.blood"],
  ["cli", "src/job_catalog.blood"],
  ["web", "web/job-cues.json"],
  ["web", "scripts/install-cli.sh"],
  ["web", "docs/SDK.md"],
  ["web", "docs/ARCHITECTURE.md"],
  ["web", "web/style.css"],
  ["web", "scripts/render-doc.mjs"],
  ["web", "web/index.md"],
]) {
  test(`make ${target} rejects a missing ${entry} even with a cached build`, () => {
    const fixture = mkdtempSync(join(tmpdir(), "botnames-build-dependencies-"));
    try {
      for (const path of ["Makefile", "LICENSE", "licenses", "package.blood", "package-lock.json", "workspace.blood", "app", "preview", "src", "web"]) {
        cpSync(join(project, path), join(fixture, path), { recursive: true });
      }
      mkdirSync(join(fixture, "docs"));
      cpSync(join(project, "docs/SDK.md"), join(fixture, "docs/SDK.md"));
      cpSync(join(project, "docs/ARCHITECTURE.md"), join(fixture, "docs/ARCHITECTURE.md"));
      mkdirSync(join(fixture, "scripts"));
      for (const path of ["scripts/render-doc.mjs", "scripts/install-cli.sh"]) {
        cpSync(join(project, path), join(fixture, path));
      }
      mkdirSync(join(fixture, "build", "licenses", "blood"), { recursive: true });
      mkdirSync(join(fixture, "build", "site", "licenses", "blood"), { recursive: true });
      mkdirSync(join(fixture, "build", "site", "docs"));
      const make = (...args) => spawnSync("make", args, { cwd: fixture, encoding: "utf8" });
      const cached = make("-t", target);
      assert.equal(cached.status, 0, cached.stderr);
      assert.equal(make("-q", target).status, 0, "the cached target should be up to date");

      rmSync(join(fixture, entry));
      const missing = make("-q", target);
      assert.equal(missing.status, 2, missing.stderr);
      assert.ok(missing.stderr.includes(entry), missing.stderr);
    } finally {
      rmSync(fixture, { recursive: true, force: true });
    }
  });
}
