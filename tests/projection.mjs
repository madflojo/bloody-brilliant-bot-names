import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { access, cp, mkdir, mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const project = fileURLToPath(new URL("../scripts/project-techbro-names.mjs", import.meta.url));

test("the projection check detects a missing or stale compiled pool", async () => {
  const cwd = await mkdtemp(join(tmpdir(), "botnames-projection-"));
  const run = mode => {
    const result = spawnSync(process.execPath, [project, mode], { cwd, encoding: "utf8" });
    if (result.error) throw result.error;
    return result;
  };
  const data = join(cwd, "data", "techbro-names.json");
  const projectedCatalog = join(cwd, "src", "themes", "techbro_catalog.blood");
  const fixture = names => JSON.stringify({
    sources: { reviewed: "Test data" },
    aliases: { log: "cache" },
    keywords: { cache: ["cache doctor"] },
    cues: { cache: {
      curated: names.map(name => ({ name, source: "reviewed" })),
      sound: [{ name: "Master Cache", source: "reviewed" }],
    } },
  });
  try {
    await mkdir(join(cwd, "data"));
    await mkdir(join(cwd, "web"));
    await mkdir(join(cwd, "src", "themes"), { recursive: true });
    await writeFile(data, fixture(["Ca$he Out"]));
    const missing = run("--check");
    assert.equal(missing.status, 1, missing.stderr);
    assert.match(missing.stderr, /projection is stale/i);
    await assert.rejects(access(projectedCatalog), { code: "ENOENT" });
    const write = run("--write");
    assert.equal(write.status, 0, write.stderr);
    await assert.rejects(access(join(cwd, "catalog.blood")), { code: "ENOENT" });
    const projection = await readFile(projectedCatalog, "utf8");
    assert.match(projection, /"cache" \| "log" => \["Ca\$\$he Out"\]/);
    assert.match(projection, /"cache" \| "log" => \["Master Cache"\]/);
    const index = join(cwd, "web", "techbro-cues.json");
    assert.deepEqual(JSON.parse(await readFile(index, "utf8")), { cache: ["cache doctor"], log: [] });
    await writeFile(index, "{}");
    const staleIndex = run("--check");
    assert.equal(staleIndex.status, 1, staleIndex.stderr);
    assert.match(staleIndex.stderr, /techbro-cues\.json/i);
    assert.equal(run("--write").status, 0);
    const current = run("--check");
    assert.equal(current.status, 0, current.stderr);
    await writeFile(data, fixture(["Ca$he Out", "Cache Flow Flo"]));
    const stale = run("--check");
    assert.equal(stale.status, 1, stale.stderr);
    assert.match(stale.stderr, /projection is stale/i);
    await writeFile(data, fixture(["é".repeat(102)]));
    const atLimit = run("--write");
    assert.equal(atLimit.status, 0, atLimit.stderr);
    for (const name of ["Cache\nFlow", "Cache\rFlow", "Cache\u2028Flow", "é".repeat(103)]) {
      await writeFile(data, fixture([name]));
      const invalid = run("--write");
      assert.equal(invalid.status, 1, invalid.stderr);
      assert.match(invalid.stderr, /invalid name/i);
    }
  } finally {
    await rm(cwd, { recursive: true, force: true });
  }
});

test("Food projection enforces Mixed, styled, and cue pool depths and checks the browser cue list", async () => {
  const projectFood = fileURLToPath(new URL("../scripts/project-food-names.mjs", import.meta.url));
  const cwd = await mkdtemp(join(tmpdir(), "botnames-food-projection-"));
  const run = mode => {
    const result = spawnSync(process.execPath, [projectFood, mode], { cwd, encoding: "utf8" });
    if (result.error) throw result.error;
    return result;
  };
  const catalog = join(cwd, "data", "food-names.json");
  const cueList = join(cwd, "web", "food-cues.json");
  const general = Array.from({ length: 100 }, (_, index) => `General dish ${index}`);
  const triage = Array.from({ length: 10 }, (_, index) => `Triage dish ${index}`);
  const styles = {
    simple: Array.from({ length: 25 }, (_, index) => `Ingredient${String.fromCharCode(97 + index)}`),
    puns: general.slice(0, 25),
  };
  const write = (names, pool, selectedStyles = styles) => writeFile(catalog,
    JSON.stringify({ general: names, cues: { triage: pool }, styles: selectedStyles }));
  try {
    await mkdir(join(cwd, "data"));
    await mkdir(join(cwd, "web"));
    await mkdir(join(cwd, "src", "themes"), { recursive: true });
    for (const [names, pool, message] of [
      [general.slice(1), triage, /general pool needs at least 100/],
      [general, triage.slice(1), /triage needs at least 10/],
      [general, [...triage.slice(0, 9), "ＴＲＩＡＧＥ-dish 0"], /Duplicate Food name for triage/],
    ]) {
      await write(names, pool);
      const invalid = run("--write");
      assert.equal(invalid.status, 1, invalid.stderr);
      assert.match(invalid.stderr, message);
    }
    for (const [selectedStyles, error] of [
      [{ ...styles, simple: styles.simple.slice(1) }, /Simple.*at least 25/],
      [{ ...styles, puns: styles.puns.slice(1) }, /Puns.*at least 25/],
      [{ ...styles, simple: [...styles.simple.slice(0, -1), "Ｉｎｇｒｅｄｉｅｎｔａ"] }, /Duplicate.*Simple/],
      [{ ...styles, simple: [...styles.simple.slice(0, -1), "Two Words"] }, /Simple.*one word/],
      [{ ...styles, puns: [...styles.puns.slice(0, -1), "Unknown pun"] }, /Puns.*Mixed/],
    ]) {
      await write(general, triage, selectedStyles);
      const invalid = run("--write");
      assert.equal(invalid.status, 1, invalid.stderr);
      assert.match(invalid.stderr, error);
    }
    await write(general, triage);
    assert.equal(run("--write").status, 0);
    assert.equal(run("--check").status, 0);
    assert.deepEqual(JSON.parse(await readFile(cueList, "utf8")), ["triage"]);
    await write(general, triage, { ...styles, simple: [...styles.simple.slice(0, -1), "Mochi"] });
    const staleStyle = run("--check");
    assert.equal(staleStyle.status, 1, staleStyle.stderr);
    assert.match(staleStyle.stderr, /Food name projection is stale: src\/themes\/food_catalog\.blood/);
    await write(general, triage);
    await writeFile(cueList, "[]\n");
    const stale = run("--check");
    assert.equal(stale.status, 1, stale.stderr);
    assert.match(stale.stderr, /Food name projection is stale: web\/food-cues\.json/);
  } finally {
    await rm(cwd, { recursive: true, force: true });
  }
});

test("Cryptids projection enforces both catalog floors and a deterministic browser cue index", async () => {
  const projectCryptids = fileURLToPath(new URL("../scripts/project-cryptid-names.mjs", import.meta.url));
  const cwd = await mkdtemp(join(tmpdir(), "botnames-cryptids-projection-"));
  const run = mode => {
    const result = spawnSync(process.execPath, [projectCryptids, mode], { cwd, encoding: "utf8" });
    if (result.error) throw result.error;
    return result;
  };
  const data = join(cwd, "data", "cryptid-names.json");
  const catalog = join(cwd, "src", "themes", "cryptids_catalog.blood");
  const index = join(cwd, "web", "cryptid-cues.json");
  const general = ["Ca$h Cryptid", ...Array.from({ length: 99 }, (_, index) => `Desk Cryptid ${index}`)];
  const triage = Array.from({ length: 10 }, (_, index) => `Triage Cryptid ${index}`);
  const accessNames = Array.from({ length: 10 }, (_, index) => `Access Cryptid ${index}`);
  const write = (names, cuePools = { triage, access: accessNames }) =>
    writeFile(data, JSON.stringify({ general: names, cues: cuePools }));
  try {
    await mkdir(join(cwd, "data"));
    await mkdir(join(cwd, "web"));
    await mkdir(join(cwd, "src", "themes"), { recursive: true });
    for (const [names, cuePools, message] of [
      [general.slice(1), { triage }, /at least 100/i],
      [general, { triage: triage.slice(1) }, /triage needs at least 10/i],
      [general, { triage: [...triage.slice(0, 9), "Ｔｒｉａｇｅ-Ｃｒｙｐｔｉｄ 0"] }, /duplicate/i],
      [[...general.slice(0, 99), "Ｄｅｓｋ-Ｃｒｙｐｔｉｄ 0"], { triage }, /duplicate/i],
      [[...general.slice(0, 99), "Cryptid\u2028On Call"], { triage }, /invalid name/i],
      [[...general.slice(0, 99), "é".repeat(103)], { triage }, /invalid name/i],
      [general, { TRIAGE: triage }, /invalid cryptids cue/i],
      [general, { ["a".repeat(65)]: triage }, /invalid cryptids cue/i],
    ]) {
      await write(names, cuePools);
      const invalid = run("--write");
      assert.equal(invalid.status, 1, invalid.stderr);
      assert.match(invalid.stderr, message);
      await assert.rejects(access(catalog), { code: "ENOENT" });
      await assert.rejects(access(index), { code: "ENOENT" });
    }
    await write(general);
    const missing = run("--check");
    assert.equal(missing.status, 1, missing.stderr);
    assert.match(missing.stderr, /projection is stale/i);
    const projected = run("--write");
    assert.equal(projected.status, 0, projected.stderr);
    assert.match(await readFile(catalog, "utf8"), /Ca\$\$h Cryptid/);
    assert.deepEqual(JSON.parse(await readFile(index, "utf8")), ["access", "triage"]);
    assert.equal(run("--check").status, 0);
    await writeFile(index, "[]\n");
    const staleIndex = run("--check");
    assert.equal(staleIndex.status, 1, staleIndex.stderr);
    assert.match(staleIndex.stderr, /projection is stale: web\/cryptid-cues\.json/i);
    assert.equal(run("--write").status, 0);
    await write([...general, "Extra Cryptid"]);
    const stale = run("--check");
    assert.equal(stale.status, 1, stale.stderr);
    assert.match(stale.stderr, /projection is stale: src\/themes\/cryptids_catalog\.blood/i);
  } finally {
    await rm(cwd, { recursive: true, force: true });
  }
});

test("Resource projection detects missing or stale files and rejects invalid vocabulary", async () => {
  const script = fileURLToPath(new URL("../scripts/project-resource-names.mjs", import.meta.url));
  const cwd = await mkdtemp(join(tmpdir(), "botnames-resource-projection-"));
  const input = join(cwd, "data", "resource-names.json");
  const projection = join(cwd, "src", "themes", "resource_catalog.blood");
  const run = mode => {
    const result = spawnSync(process.execPath, [script, mode], { cwd, encoding: "utf8" });
    if (result.error) throw result.error;
    return result;
  };
  try {
    await mkdir(join(cwd, "data"));
    await mkdir(join(cwd, "src", "themes"), { recursive: true });
    const missingInput = run("--check");
    assert.equal(missingInput.status, 1, missingInput.stderr);
    assert.match(missingInput.stderr, /resource-names\.json/);
    const catalog = JSON.parse(await readFile(new URL("../data/resource-names.json", import.meta.url), "utf8"));
    await writeFile(input, JSON.stringify(catalog));
    const missingProjection = run("--check");
    assert.equal(missingProjection.status, 1, missingProjection.stderr);
    assert.match(missingProjection.stderr, /Resource name projection is stale/);
    const write = run("--write");
    assert.equal(write.status, 0, write.stderr);
    assert.equal(run("--check").status, 0);
    await writeFile(projection, "// stale\n");
    assert.match(run("--check").stderr, /Resource name projection is stale/);
    for (const [invalid, message] of [
      [{ ...catalog, adjectives: ["NotAscii", ...catalog.adjectives.slice(1)] }, /Invalid Resource adjectives/],
      [{ ...catalog, surnames: [catalog.surnames[1], ...catalog.surnames.slice(1)] }, /Duplicate Resource surnames/],
      [{ ...catalog, excluded_pairs: ["missing_taylor"] }, /Invalid Resource exclusion/],
    ]) {
      await writeFile(input, JSON.stringify(invalid));
      const result = run("--write");
      assert.equal(result.status, 1, result.stderr);
      assert.match(result.stderr, message);
    }
  } finally {
    await rm(cwd, { recursive: true, force: true });
  }
});

test("cached CLI and Wasm builds reject a missing Resource catalog", async () => {
  const source = fileURLToPath(new URL("../", import.meta.url));
  const fixture = await mkdtemp(join(tmpdir(), "botnames-resource-build-input-"));
  const catalog = "src/themes/resource_catalog.blood";
  const inputs = new Set(["LICENSE", "Makefile", "app", "licenses", "package.blood", "package-lock.json", "src", "web", "workspace.blood"]);
  const make = (...args) => {
    const result = spawnSync("make", args, { cwd: fixture, encoding: "utf8" });
    if (result.error) throw result.error;
    return result;
  };
  try {
    for (const path of (await readdir(source)).filter(name => inputs.has(name))) {
      await cp(join(source, path), join(fixture, path), { recursive: true });
    }
    await mkdir(join(fixture, "build", "licenses", "blood"), { recursive: true });
    await mkdir(join(fixture, "build", "site", "licenses", "blood"), { recursive: true });
    await mkdir(join(fixture, "docs"));
    await cp(join(source, "docs", "SDK.md"), join(fixture, "docs", "SDK.md"));
    await cp(join(source, "docs", "ARCHITECTURE.md"), join(fixture, "docs", "ARCHITECTURE.md"));
    await mkdir(join(fixture, "scripts"));
    for (const path of ["render-doc.mjs", "install-cli.sh"]) {
      await cp(join(source, "scripts", path), join(fixture, "scripts", path));
    }
    await mkdir(join(fixture, "build", "site", "docs"));
    const cached = make("-t", "cli", "web");
    assert.equal(cached.status, 0, cached.stderr);
    await access(join(fixture, "build", "botnames"));
    await access(join(fixture, "build", "site", "botnames.wasm"));
    const targets = ["cli", "web"];
    assert.deepEqual(targets.map(target => make("-q", target).status), [0, 0]);

    await rm(join(fixture, catalog));
    const missing = targets.map(target => make("-q", target));
    assert.deepEqual(missing.map(result => result.status), [2, 2]);
    for (const result of missing) assert.ok(result.stderr.includes(catalog), result.stderr);
  } finally {
    await rm(fixture, { recursive: true, force: true });
  }
});
