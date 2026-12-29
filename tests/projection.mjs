import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { access, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const project = fileURLToPath(new URL("../scripts/project-reviewed-names.mjs", import.meta.url));

test("the projection check detects a missing or stale compiled pool", async () => {
  const cwd = await mkdtemp(join(tmpdir(), "botnames-projection-"));
  const run = mode => {
    const result = spawnSync(process.execPath, [project, mode], { cwd, encoding: "utf8" });
    if (result.error) throw result.error;
    return result;
  };
  const data = join(cwd, "docs", "techbro-name-shortlist.json");
  try {
    await mkdir(join(cwd, "docs"));
    await writeFile(data, JSON.stringify({ pools: { cache: ["Ca$he Out"] } }));
    const missing = run("--check");
    assert.equal(missing.status, 1, missing.stderr);
    assert.match(missing.stderr, /projection is stale/i);
    await assert.rejects(access(join(cwd, "reviewed_names.blood")), { code: "ENOENT" });
    const write = run("--write");
    assert.equal(write.status, 0, write.stderr);
    const current = run("--check");
    assert.equal(current.status, 0, current.stderr);
    await writeFile(data, JSON.stringify({ pools: { cache: ["Ca$he Out", "Cache Flow Flo"] } }));
    const stale = run("--check");
    assert.equal(stale.status, 1, stale.stderr);
    assert.match(stale.stderr, /projection is stale/i);
    await writeFile(data, JSON.stringify({ pools: { cache: ["é".repeat(102)] } }));
    const atLimit = run("--write");
    assert.equal(atLimit.status, 0, atLimit.stderr);
    for (const name of ["Cache\nFlow", "Cache\rFlow", "Cache\u2028Flow", "é".repeat(103)]) {
      await writeFile(data, JSON.stringify({ pools: { cache: [name] } }));
      const invalid = run("--write");
      assert.equal(invalid.status, 1, invalid.stderr);
      assert.match(invalid.stderr, /invalid reviewed name/i);
    }
  } finally {
    await rm(cwd, { recursive: true, force: true });
  }
});
