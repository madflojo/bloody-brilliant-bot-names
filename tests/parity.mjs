import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { canonicalCatalogWords, catalogWords, namePools } from "./catalog.mjs";
import { roboticsTraits, roboticsSurnames } from "./robotics-fixtures.mjs";
import { loadGenerator } from "../build/site/generator.mjs";
import { blood, readSdkSurprise, surpriseSeed, withLibraryConsumer } from "./library-fixture.mjs";

const cliPath = process.env.BOTNAMES_CLI || "build/botnames";
const wasm = await readFile(process.env.BOTNAMES_WASM || "build/site/botnames.wasm");
const generator = await loadGenerator(wasm);
const diffNames = ["Diff Daddy", "Diff Jam", "Hunk Hogan", "Big Diff Energy", "Diff Leopard"];
const { pools: reviewed } = JSON.parse(
  await readFile(new URL("../docs/techbro-name-shortlist.json", import.meta.url), "utf8"),
);
const newSounds = {
  diff: "Diff Leopard",
  backup: "The Backupstreet Boys",
  patch: "Patch Benatar",
  clip: "Trim Shady",
  network: "LAN Morrison",
  write: "Write Said Fred",
  slides: "Slide and the Family Stone",
};
const encoder = new TextEncoder();

function cli(...args) {
  const result = spawnSync(cliPath, args, { encoding: "utf8" });
  if (result.error) throw result.error;
  return result;
}

async function wasmWordFixture(exportName, outputCapacity) {
  const { instance: { exports: runtime } } = await WebAssembly.instantiate(wasm);
  runtime.__wasm_call_ctors?.();
  const input = runtime.blood_alloc(65, 16) >>> 0;
  const capacity = outputCapacity ?? runtime.bot_output_limit();
  const output = runtime.blood_alloc(capacity, 16) >>> 0;
  const bytesOut = () => new Uint8Array(runtime.memory.buffer, output, capacity);
  const draw = (bytes, space = capacity) => {
    new Uint8Array(runtime.memory.buffer, input, bytes.length).set(bytes);
    return runtime[exportName](input, bytes.length, output, space, 0, 0);
  };
  return { runtime, input, output, capacity, bytesOut, draw };
}

function nameKey(name) {
  return name.trim().toLowerCase().replace(/\s+/gu, " ");
}

function nameSet(names) {
  assert.equal(names.length, 5);
  assert.ok(names.every(name => name.trim().length));
  const keys = names.map(nameKey);
  assert.equal(new Set(keys).size, 5);
  return keys.sort();
}

function assertCatalogRoles(cue, names, { curated, sound }) {
  nameSet(names);
  const count = Math.min(curated.length, 3);
  assert.ok(names.slice(0, count).every(name => curated.includes(name)), `${cue}: curated slots`);
  const catalogKeys = new Set([...curated, ...sound].map(nameKey));
  const generated = names.slice(count, sound.length ? 4 : 5);
  assert.ok(generated.length > 0, `${cue}: at least one generated slot`);
  assert.ok(generated.every(name => !catalogKeys.has(nameKey(name))), `${cue}: generated slots`);
  if (sound.length) assert.ok(sound.includes(names[4]), `${cue}: fifth slot`);
}

test("WebAssembly has no host imports", async () => {
  assert.deepEqual(WebAssembly.Module.imports(await WebAssembly.compile(wasm)), []);
});

test("each canonical TechBro cue has ten distinct reviewed names", () => {
  for (const cue of canonicalCatalogWords) {
    const { curated, sound } = namePools(cue);
    const count = new Set([...curated, ...sound].map(nameKey)).size;
    assert.ok(count >= 10, `${cue}: expected ten distinct names, got ${count}`);
  }
});

test("the browser index contains active cues plus aliases and only approved search keywords", async () => {
  const index = JSON.parse(await readFile("build/site/techbro-cues.json", "utf8"));
  assert.deepEqual(Object.keys(index).sort(), [...catalogWords].sort());
  assert.deepEqual(Object.fromEntries(Object.entries(index).filter(([, terms]) => terms.length)), {
    diagnose: ["CI doctor"],
    schedule: ["bookings", "calendar"],
  });
});

test("new job cues can roll the approved curated picks", () => {
  for (const [cue, picks] of Object.entries({
    migrate: ["Migrate Expectations", "Schema Chameleon", "Cutoverdrive", "Formerly Known as v1"],
    repro: ["Repro Man", "Déjà Bug", "Repeat Offender", "Replay-Z"],
    flake: ["Flake Gyllenhaal", "Fickleback", "Fifty-Fifty Cent", "Greenish Day"],
    handoff: ["Next of Git", "Shift Happens"],
  })) {
    const seen = new Set();
    for (let roll = 0; roll < 16; roll++) {
      for (const name of generator.names(cue, 0, roll).slice(0, 3)) seen.add(name);
    }
    for (const name of picks) assert.ok(seen.has(name), `${cue}: ${name}`);
  }
});

test("browser cue lookup uses the exact Blood word normalization", () => {
  assert.equal(generator.normalizeJob("  TASK "), "task");
  assert.equal(generator.normalizeJob(" Étage "), "étage");
  assert.equal(generator.normalizeJob(" ſlice "), "slice");
  assert.equal(generator.normalizeJob(" ".repeat(60) + "task"), "task");
  for (const value of [" ", "CI doctor", "1", " ".repeat(61) + "task"]) {
    assert.equal(generator.normalizeJob(value), null, value);
  }
});

test("seeded known and unknown words use the shared ordered selector", () => {
  assert.deepEqual(generator.names(" Diff ", 0, 0), diffNames);
  assert.deepEqual(generator.names("orbit", 0, 0), [
    "Big Orbit Energy", "Orbit on Wax", "Ctrl Alt Orbit", "Orbit No Chill", "Drop the Orbit",
  ]);
  assert.deepEqual(generator.names("queue", 0, 0).slice(0, 3), ["Queue-Tip", "Queue Latifah", "Queue-Tang Clan"]);
  assert.ok(generator.names("hydrate", 0, 13).includes("Hydrate Hype"));
});

test("TechBro fallback uses the B-side pattern in the same stride position", () => {
  const names = generator.names("orbit", 0, 7);
  nameSet(names);
  assert.equal(names[0], "Orbit on the B-Side");
  assert.ok(names.every(name => name.includes("Orbit")));
});

test("a vetted sound name takes the fifth slot in both CLI and WebAssembly", () => {
  const result = cli(" Slice ");
  assert.equal(result.status, 0, result.stderr);
  const names = result.stdout.trimEnd().split("\n");
  nameSet(names);
  assert.equal(names[4], "Slice-T");

  const seeded = generator.names(" Slice ", 0, 0);
  const pools = namePools("slice");
  assertCatalogRoles("slice", seeded, pools);
  assert.deepEqual(seeded.slice(0, Math.min(pools.curated.length, 3)), pools.curated.slice(0, 3));
  assert.equal(seeded[4], "Slice-T");
});

test("rerolls rotate vetted sound names while keeping the usual curated mix", () => {
  const before = generator.names("network", 0, 0);
  const after = generator.names("network", 0, 1);
  const pools = namePools("network");
  assert.deepEqual(before.slice(0, 2), ["Ping Crosby", "Route Awakening"]);
  for (const names of [before, after]) assertCatalogRoles("network", names, pools);
  assert.deepEqual([before[4], after[4]], ["Grandmaster Flap", "LAN Morrison"]);
});

test("vetted sound additions are reachable only in slot five on exact cues", () => {
  for (const [cue, sound] of Object.entries(newSounds)) {
    const fifth = new Set();
    for (let roll = 0; roll < 16; roll++) {
      const names = generator.names(` ${cue.toUpperCase()} `, 0, roll);
      nameSet(names);
      assert.ok(!names.slice(0, 4).includes(sound), cue);
      fifth.add(names[4]);
    }
    assert.ok(fifth.has(sound), `${cue}: missing ${sound}`);
    assert.ok(generator.names(`${cue}2`, 0, 0).every(name => !Object.values(newSounds).includes(name)));
  }
});

test("every retained name from the earlier shortlist appears on initial seeded rolls and across rerolls", () => {
  for (const [cue, original] of Object.entries(reviewed)) {
    const choices = original.filter(name => namePools(cue).curated.includes(name));
    if (!choices.length) continue;
    const initial = new Set();
    const rerolls = new Set();
    let previous = nameSet(generator.names(cue, 0, 0));
    for (let step = 0; step < namePools(cue).curated.length; step++) {
      const fresh = generator.names(` ${cue.toUpperCase()} `, step, 0);
      const reroll = generator.names(cue, 0, step + 1);
      nameSet(fresh);
      const current = nameSet(reroll);
      assert.notDeepEqual(previous, current, cue);
      previous = current;
      for (const name of fresh.slice(0, 3)) initial.add(name);
      for (const name of reroll.slice(0, 3)) rerolls.add(name);
    }
    for (const name of choices) {
      assert.ok(initial.has(name), `${cue}: initial seeded rolls missing ${name}`);
      assert.ok(rerolls.has(name), `${cue}: rerolls missing ${name}`);
    }
    assert.notDeepEqual(
      nameSet(generator.names(cue, 0, 0xffffffff)), nameSet(generator.names(cue, 0, 0)), cue,
    );
  }
});

test("curated library entries are appended without displacing fifth-slot sound names", () => {
  assert.equal(generator.names(" EVALUATE ", 0, 0)[0], "Eval Knievel");
  const diff = generator.names("diff", 0, 2);
  assert.equal(diff[0], "Hunk Hogan");
  assert.equal(diff[4], "Diff Leopard");
});

test("reviewed winners reach curated slots on their exact cues", () => {
  assert.deepEqual(generator.names(" ART ", 0, 0).slice(0, 3), [
    "Art Garfixel", "Sprite Lee", "Sprite and Let Live",
  ]);
  const build = Array.from({ length: 16 }, (_, roll) => generator.names("build", 0, roll));
  assert.ok(build.some(names => names.slice(0, 3).includes("GCC and the Sunshine Band")));
  assert.ok(build.every(names => names[4].includes("Build")));
  const lockfile = Array.from({ length: 16 }, (_, roll) => generator.names("lockfile", 0, roll));
  assert.ok(lockfile.some(names => names.slice(0, 3).includes("No Version Roulette")));
  assert.ok(lockfile.every(names => names[4].includes("Lockfile")));
  assert.ok(generator.names("art2", 0, 0).every(name => name.includes("Art2")));
});

test("reviewed user-supplied names reach curated slots and preserve sound eligibility", () => {
  const access = generator.names(" ACCESS ", 0, 0);
  assert.equal(access[0], "Tabatha Key");
  const parallelize = Array.from({ length: 16 }, (_, roll) => generator.names("parallelize", 0, roll));
  assert.ok(parallelize.some(names => names.slice(0, 3).includes("Async-A$AP")));
  assert.ok(parallelize.every(names => names[4] === "Shardi B"));
});

test("cues emptied by the editorial cut use the generated fallback", () => {
  for (const cue of ["comply", "configure", "credit", "hash", "loop", "register",
    "restore", "stash", "testimonial", "visual"]) {
    const title = cue[0].toUpperCase() + cue.slice(1);
    const names = generator.names(cue, 0, 0);
    nameSet(names);
    assert.ok(names.every(name => name.includes(title)), `${cue}: ${names.join(", ")}`);
  }
});

test("the editorial library is reference material with explicit curated promotions", async () => {
  const text = await readFile(new URL("../docs/editorial/techbro-name-library.tsv", import.meta.url), "utf8");
  const rows = text.trimEnd().split("\n").map(row => row.split("\t"));
  assert.equal(rows.length, 120);
  assert.equal(new Set(rows.map(([cue]) => cue)).size, 120);
  const activeNames = new Set(catalogWords.flatMap(cue => {
    const { curated, sound } = namePools(cue);
    return [...curated, ...sound].map(nameKey);
  }));
  const { cues } = JSON.parse(await readFile(new URL("../data/techbro-names.json", import.meta.url), "utf8"));
  const seen = new Set();
  for (const [cue, ...names] of rows) {
    assert.equal(names.length, 40, cue);
    for (const name of names) {
      const key = nameKey(name);
      assert.ok(name && !seen.has(key), `${cue}: ${name}`);
      if (activeNames.has(key)) {
        const promotion = cues[cue]?.curated?.find(entry => nameKey(entry.name) === key);
        assert.ok(["expanded-pool-review", "ten-name-pool-review", "principles-catalog-review"].includes(promotion?.source),
          `${cue}: ${name}`);
      }
      seen.add(key);
    }
  }
  assert.ok(seen.has("pin diesel"));
  assert.ok(!activeNames.has("pin diesel"), "an unselected editorial name stays out of the catalog");
});

test("known cues keep the expected curated order after editorial review", () => {
  assert.deepEqual(generator.names("cache", 0, 6).slice(0, 3), [
    "Prefill Phil", "Stampede in Stilettos", "Fetch It If You Must",
  ]);
  assert.deepEqual(generator.names("slice", 0, 0), [
    "Dice Cube", "Chunk Norris", "Section 80/20", "Big Slice Energy", "Slice-T",
  ]);
  assert.equal(generator.names("log", 0, 3)[0], "Greps of Wrath");
  assert.equal(generator.names("logs", 0, 3)[0], "Greps of Wrath");
});

test("all catalog entries are reachable in their assigned roles", () => {
  for (const cue of catalogWords) {
    const { curated, sound } = namePools(cue);
    const missingCurated = new Set(curated);
    const missingSound = new Set(sound);
    const limit = Math.max(curated.length, sound.length);
    for (let roll = 0; roll < limit; roll++) {
      const names = generator.names(` ${cue.toUpperCase()} `, 0, roll);
      assertCatalogRoles(cue, names, { curated, sound });
      const count = Math.min(curated.length, 3);
      for (const name of names.slice(0, count)) missingCurated.delete(name);
      missingSound.delete(names[4]);
    }
    assert.deepEqual([...missingCurated, ...missingSound], [], cue);
  }
});

test("log and logs share curated names and generate with the caller's word", () => {
  assert.equal(generator.names("log", 0, 0)[0], "Snoop Logg");
  for (let roll = 0; roll < namePools("log").curated.length; roll++) {
    const singular = generator.names("log", 0, roll);
    const plural = generator.names("logs", 0, roll);
    assert.deepEqual(singular.slice(0, 3), plural.slice(0, 3));
    assert.ok(singular.slice(3).every(name => /\bLog\b/.test(name)));
    assert.ok(plural.slice(3).every(name => /\bLogs\b/.test(name)));
  }
});

test("ordinary native CLI emits reviewed names on exact normalized cues", () => {
  for (const cue of ["access", "evaluate"]) {
    const result = cli(` ${cue.toUpperCase()} `);
    assert.equal(result.status, 0, result.stderr);
    assert.ok(result.stdout.endsWith("\n"), cue);
    assertCatalogRoles(cue, result.stdout.slice(0, -1).split("\n"), namePools(cue));
  }
  const result = cli("access2");
  assert.equal(result.status, 0, result.stderr);
  assert.ok(result.stdout.trimEnd().split("\n").every(name => name.includes("Access2")));
});

test("known jobs mix curated and generated names on every tested roll", () => {
  for (const word of ["backup", "build", "cache", "cron", "deploy", "diff", "draft", "lint",
    "logs", "patch", "query", "queue", "rollback", "task", "test", "trace"]) {
    const { curated } = namePools(word);
    assert.ok(curated.length, word);
    const seen = new Set();
    for (let roll = 0; roll < curated.length; roll++) {
      const names = generator.names(word, 33, roll);
      nameSet(names);
      const hits = names.filter(name => curated.includes(name));
      assert.equal(hits.length, Math.min(curated.length, 3), `unexpected curated share for ${word}`);
      for (const name of hits) seen.add(name);
      assert.notDeepEqual(nameSet(names), nameSet(generator.names(word, 33, roll + 1)), word);
    }
    assert.deepEqual([...seen].sort(), curated.sort(), word);
  }
});

test("seeds and rerolls change the set while keeping exactly five unique names", () => {
  for (const word of ["diff", "build", "orbit", "répète", "s3", "a".repeat(64), "é".repeat(32)]) {
    for (const seed of [0, 33, 0xffffffff]) {
      const before = nameSet(generator.names(word, seed, 0));
      assert.notDeepEqual(nameSet(generator.names(word, seed, 1)), before);
      assert.notDeepEqual(nameSet(generator.names(word, seed, 0xffffffff)), before);
    }
  }
  assert.notDeepEqual(nameSet(generator.names("orbit", 0, 0)), nameSet(generator.names("orbit", 33, 0)));
});

test("broad reviewed cues still use a generated fifth name", () => {
  for (const [cue, title] of [["produce", "Produce"], ["visibility", "Visibility"]]) {
    for (let roll = 0; roll < 16; roll++) {
      const names = generator.names(cue, 0, roll);
      assert.ok(names[4].includes(title), `${cue}: ${names[4]}`);
      assert.ok(!reviewed[cue].includes(names[4]), cue);
    }
  }
});

test("nearby unmatched words keep job-based names", () => {
  for (const word of ["produce2", "visibility2", "access2"]) {
    const names = generator.names(word, 0, 0);
    nameSet(names);
    assert.ok(names.every(name => name.toLowerCase().includes(word)), word);
  }
});

test("unfamiliar words get both leading and trailing job-word shapes", () => {
  for (const seed of [0, 16, 32, 48, 64, 80, 96, 112]) {
    for (let roll = 0; roll < 16; roll++) {
      const names = generator.names("orbit", seed, roll);
      assert.ok(names.every(name => name.includes("Orbit")));
      assert.ok(names.some(name => name.startsWith("Orbit ")), "at least one starts with the job");
      assert.ok(names.some(name => name.endsWith(" Orbit")), "at least one ends with the job");
    }
  }
});

test("CLI prints five lines and mixes known curated and generated names", () => {
  for (const word of ["diff", "cache", "orbit", "répète", "s3", "é".repeat(32)]) {
    const result = cli(word);
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stderr, "");
    assert.ok(result.stdout.endsWith("\n"));
    const names = result.stdout.slice(0, -1).split("\n");
    nameSet(names);
    if (word === "diff") {
      assert.ok(names.slice(0, 3).every(name => namePools(word).curated.includes(name)));
      assert.ok(names.slice(3).every(name => name.includes("Diff")));
    }
    if (word === "cache") {
      assert.ok(names[3].includes("Cache"));
      assert.ok(names[4].includes("Cache"));
    }
  }
  assert.equal(cli("two", "words").status, 2);
  assert.match(cli("--help").stdout, /botnames <job-word>/);
});

test("both surfaces reject invalid words and enforce a UTF-8 byte limit", () => {
  assert.equal(generator.limit, 64);
  for (const word of ["", "  ", "two words", "two\nwords", "!!!", "808", "cache¼", "cache２", "diff/log", "<img>", "é".repeat(33), "a".repeat(65)]) {
    const result = cli(word);
    assert.equal(result.status, 2, JSON.stringify(word));
    assert.equal(result.stdout, "");
    assert.match(result.stderr, /one job word.*64 UTF-8 bytes/);
    assert.equal(generator.names(word, 0, 0), null, JSON.stringify(word));
  }
  assert.equal(cli("diff").status, 0);
  assert.deepEqual(generator.names("diff", 0, 0), diffNames);
});

test("WebAssembly errors leave the output intact and a later call succeeds", async () => {
  const { runtime, input, output, capacity, bytesOut } = await wasmWordFixture("bot_generate");
  new Uint8Array(runtime.memory.buffer, input, 1).set([255]);
  bytesOut().fill(0x2a);
  assert.equal(runtime.bot_generate(input, 1, output, capacity, 0, 0), -1);
  new Uint8Array(runtime.memory.buffer, input, 4).set(encoder.encode("diff"));
  assert.equal(runtime.bot_generate(input, 4, output, 8, 0, 0), -2);
  assert.ok(bytesOut().every(byte => byte === 0x2a));
  const length = runtime.bot_generate(input, 4, output, capacity, 0, 0);
  assert.equal(new TextDecoder().decode(new Uint8Array(runtime.memory.buffer, output, length)), diffNames.join("\n"));

  const normalizationOutput = () => new Uint8Array(runtime.memory.buffer, output, 4);
  const untouched = encoder.encode("****");
  const job = encoder.encode(" ÉA ");
  const cases = [
    ["malformed UTF-8", Uint8Array.of(0xc3, 0x28), 4, -1, untouched],
    ["65 bytes before trimming", encoder.encode(" ".repeat(64) + "A"), 4, -1, untouched],
    ["UTF-8 output one byte over capacity", job, 2, -2, untouched],
    ["successful normalization after errors", job, 3, 3, encoder.encode("éa*")],
  ];
  normalizationOutput().set(untouched);
  for (const [label, bytes, space, status, expected] of cases) {
    new Uint8Array(runtime.memory.buffer, input, bytes.length).set(bytes);
    assert.equal(runtime.bot_normalize_job(input, bytes.length, output, space), status, label);
    assert.deepEqual(normalizationOutput(), expected, label);
  }
});

test("native CLI rejects malformed UTF-8 at the OS argument boundary", () => {
  const result = spawnSync("python3", [
    "-c",
    "import os, sys; os.execv(sys.argv[1], [os.fsencode(sys.argv[1]), b'\\xffdiff'])",
    cliPath,
  ], { encoding: "utf8" });
  if (result.error) throw result.error;
  assert.equal(result.status, 2);
  assert.equal(result.stdout, "");
  assert.match(result.stderr, /one job word/);
});

test("Robotics CLI accepts a preset or surprise and keeps five UTF-8 lines", () => {
  for (const args of [[], ["surprise"], [" sLeEpY "], [" ".repeat(58) + "sleepy"]]) {
    const result = cli("--theme", "robotics", ...args);
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stderr, "");
    assert.ok(result.stdout.endsWith("\n"));
    const names = result.stdout.trimEnd().split("\n");
    nameSet(names);
    assert.equal(new Set(names.map(name => name.split(" ")[1])).size, 5);
    if (args[0]?.trim().toLowerCase() === "sleepy") assert.ok(names.every(name => name.startsWith("Sleepy ")));
    else assert.ok(new Set(names.map(name => name.split(" ")[0])).size > 1);
  }
  for (const args of [["unknown"], [""], ["sleepy", "extra"], [" ".repeat(59) + "sleepy"]]) {
    const result = cli("--theme", "robotics", ...args);
    assert.equal(result.status, 2);
    assert.equal(result.stdout, "");
    assert.match(result.stderr, /trait|usage/i);
  }
  assert.equal(cli("--theme", "unknown").status, 2);
  const help = cli("--help").stdout;
  assert.match(help, /--theme robotics/);
  const rejection = cli("--theme", "robotics", "unknown").stderr;
  const seen = new Set();
  function checkPreset(trait) {
    const result = cli("--theme", "robotics", ` ${trait.toUpperCase()} `);
    assert.equal(result.status, 0, result.stderr);
    assert.ok(result.stdout.endsWith("\n"));
    const names = result.stdout.trimEnd().split("\n");
    nameSet(names);
    for (const name of names) {
      const [actualTrait, surname] = name.split(" ");
      assert.equal(actualTrait, trait);
      assert.ok(roboticsSurnames.includes(surname), name);
      seen.add(surname);
    }
  }
  for (const trait of roboticsTraits) {
    checkPreset(trait);
    assert.ok(help.includes(trait.toLowerCase()), trait);
    assert.ok(rejection.includes(trait.toLowerCase()), trait);
  }
  for (let attempt = 0; attempt < 128 && seen.size < roboticsSurnames.length; attempt++) {
    checkPreset("Sleepy");
  }
  assert.deepEqual([...seen].sort(), [...roboticsSurnames].sort());
  const malformed = spawnSync("python3", [
    "-c",
    "import os, sys; os.execv(sys.argv[1], [os.fsencode(sys.argv[1]), b'--theme', b'robotics', bytes([255])])",
    cliPath,
  ], { encoding: "utf8" });
  if (malformed.error) throw malformed.error;
  assert.equal(malformed.status, 2);
  assert.equal(malformed.stdout, "");
  assert.match(malformed.stderr, /choose a bot trait/i);
});

test("Robotics Wasm preserves output on error and recovers on the same instance", async () => {
  const { runtime, bytesOut: out, draw: run } = await wasmWordFixture("bot_generate_robotics", 1024);
  assert.equal(typeof runtime.bot_generate_robotics, "function");
  out().fill(0x2a);
  for (const invalid of [encoder.encode(""), encoder.encode("fast"), Uint8Array.of(255),
    encoder.encode(" ".repeat(59) + "sleepy")]) {
    assert.equal(run(invalid), -1);
    assert.ok(out().every(byte => byte === 0x2a));
  }
  assert.equal(run(encoder.encode("sleepy"), 1), -2);
  assert.ok(out().every(byte => byte === 0x2a));
  const length = run(encoder.encode(" ".repeat(58) + "sleepy"));
  const decoded = new TextDecoder("utf-8", { fatal: true }).decode(out().slice(0, length));
  assert.equal(decoded, "Sleepy Asimov\nSleepy Breazeal\nSleepy Brooks\nSleepy Čapek\nSleepy Devol");
  assert.deepEqual(generator.names("diff", 0, 0), diffNames);
});

test("Robotics seeded rolls cover every surname and change membership through wrap", () => {
  const seen = new Set();
  const surpriseTraits = new Set();
  for (const trait of roboticsTraits) {
    const names = generator.robotics(` ${trait.toUpperCase()} `, 0, 0);
    nameSet(names);
    assert.ok(names.every(name => name.startsWith(`${trait} `)), trait);
  }
  assert.ok(generator.robotics("surprise", 0, 0).includes("Sleepy Asimov"));
  assert.deepEqual(generator.robotics("sleepy", 8, 0), [
    "Sleepy Greiner", "Sleepy Khatib", "Sleepy Whittaker", "Sleepy Breazeal", "Sleepy Devol",
  ]);
  for (const seed of [0, 8, 0xffffffff]) {
    for (const roll of [...Array(48).keys(), 0xffffffff]) {
      const names = generator.robotics("surprise", seed, roll);
      nameSet(names);
      const surnames = names.map(name => {
        const [trait, surname] = name.split(" ");
        assert.ok(roboticsTraits.includes(trait));
        surpriseTraits.add(trait);
        assert.ok(roboticsSurnames.includes(surname));
        seen.add(surname);
        return surname;
      });
      assert.equal(new Set(surnames).size, 5);
      assert.equal(new Set(names.map(name => name.split(" ")[0])).size, 5);
      const next = generator.robotics("surprise", seed, (roll + 1) >>> 0);
      assert.notDeepEqual(surnames.sort(), next.map(name => name.split(" ")[1]).sort());
    }
  }
  assert.deepEqual([...seen].sort(), [...roboticsSurnames].sort());
  assert.deepEqual([...surpriseTraits].sort(), [...roboticsTraits].sort());
});

test("each Robotics reroll yields at least three names absent from its predecessor", () => {
  for (const trait of ["surprise", ...roboticsTraits]) {
    for (const seed of [...Array(48).keys(), 0xfffffff7, 0xffffffff]) {
      for (const roll of [...Array(48).keys(), 0xfffffffe, 0xffffffff]) {
        const previous = new Set(generator.robotics(trait, seed, roll));
        const next = generator.robotics(trait, seed, (roll + 1) >>> 0);
        nameSet(next);
        const fresh = next.filter(name => !previous.has(name));
        assert.ok(fresh.length >= 3, `${trait}, seed ${seed}, roll ${roll}: ${fresh.length} fresh names`);
      }
    }
  }
});

test("Food CLI prints five names for general, known, and unsupported jobs", () => {
  for (const [args, expectedNote] of [
    [[], null],
    [["   "], null],
    [[" ".repeat(64)], null],
    [[" TRIAGE "], null],
    [["orbit"], /No food names for that job.*general/i],
  ]) {
    const result = cli("--theme", "food", ...args);
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /\n$/);
    nameSet(result.stdout.trimEnd().split("\n"));
    if (expectedNote) assert.match(result.stderr, expectedNote);
    else assert.equal(result.stderr, "");
  }
  assert.match(cli("--help").stdout, /--theme food/);
});

test("Food CLI rejects malformed or over-limit job input", () => {
  for (const word of ["bad cue", "1", "é".repeat(33), " ".repeat(65)]) {
    const result = cli("--theme", "food", word);
    assert.equal(result.status, 2, word);
    assert.equal(result.stdout, "");
    assert.match(result.stderr, /Enter one job word/i);
  }
  const malformed = spawnSync("python3", [
    "-c", "import os, sys; os.execv(sys.argv[1], [os.fsencode(sys.argv[1]), b'--theme', b'food', bytes([255])])",
    cliPath,
  ], { encoding: "utf8" });
  assert.equal(malformed.status, 2, malformed.stderr);
  assert.equal(malformed.stdout, "");
  assert.match(malformed.stderr, /Enter one job word/i);
});

test("Food Wasm draws curated names with a general fallback and varied rerolls", () => {
  assert.equal(typeof generator.food, "function");
  assert.equal(generator.food("bad cue", 0), null);
  assert.equal(generator.food(" ".repeat(65), 0), null);
  assert.deepEqual(generator.food("", 0), generator.food("orbit", 0));
  assert.deepEqual(generator.food("", 0), generator.food(" ".repeat(64), 0));
  const triage = generator.food(" TRIAGE ", 0);
  nameSet(triage);
  assert.ok(triage.includes("Sort and Pepper"));
  const general = generator.food("", 0);
  nameSet(general);
  assert.ok(general.includes("Big Dill"));
  const next = generator.food("triage", 0, 1);
  nameSet(next);
  assert.equal(next.filter(name => !triage.includes(name)).length, 4);
});

test("Food rolls reach every reviewed name and change membership through wrap", async () => {
  const { general, cues } = JSON.parse(
    await readFile(new URL("../data/food-names.json", import.meta.url), "utf8"),
  );
  const index = JSON.parse(await readFile("build/site/food-cues.json", "utf8"));
  assert.deepEqual(index, Object.keys(cues).sort());
  for (const [cue, pool] of [["", general], ...Object.entries(cues)]) {
    const seen = new Set();
    for (let roll = 0; roll < pool.length; roll++) {
      const names = generator.food(cue, 13, roll);
      nameSet(names);
      for (const name of names) seen.add(name);
    }
    assert.deepEqual([...seen].sort(), [...pool].sort(), cue);
    const wrapped = generator.food(cue, 13, 0);
    assert.notDeepEqual(nameSet(generator.food(cue, 13, 0xffff_ffff)), nameSet(wrapped), cue);
    const result = cli("--theme", "food", cue);
    assert.equal(result.status, 0, result.stderr);
    const cliNames = result.stdout.trimEnd().split("\n");
    nameSet(cliNames);
    assert.ok(cliNames.every(name => pool.includes(name)), cue);
  }
});

test("Food Wasm leaves the output untouched on errors and recovers", async () => {
  const { bytesOut, draw: run } = await wasmWordFixture("bot_generate_food");

  bytesOut().fill(0x2a);
  for (const invalid of [Uint8Array.of(255), encoder.encode("bad cue"), encoder.encode(" ".repeat(65))]) {
    assert.equal(run(invalid), -1);
    assert.ok(bytesOut().every(byte => byte === 0x2a));
  }
  assert.equal(run(encoder.encode("triage"), 1), -2);
  assert.ok(bytesOut().every(byte => byte === 0x2a));
  const valid = run(encoder.encode("triage"));
  const names = new TextDecoder().decode(bytesOut().subarray(0, valid));
  assert.equal(names, generator.food("triage", 0).join("\n"));
});

test("Food legacy Wasm rolls match the pre-style build byte for byte", () => {
  const cues = ["", " ".repeat(64), "orbit", "access", "brief", "cache", "forecast", "schedule",
    "test", "triage", " TRIAGE ", " ".repeat(65), "bad cue"];
  // Snapshot from main 4c69d81 over the ordered UTF-8 output and invalid results.
  const draws = cues.flatMap(cue => [0, 13, 127, 0xffff_ffff].flatMap(seed =>
    [0, 1, 24, 0xffff_ffff].map(roll => generator.food(cue, seed, roll))));
  assert.equal(createHash("sha256").update(JSON.stringify(draws)).digest("hex"),
    "02f989ad3274ec4f62f8273b1ac58aadc0fe3e31a07eee9ad3150e3bb510f173");
});

test("Food CLI selects each explicit style and advertises the existing and new invocations", async () => {
  const results = Object.fromEntries(["simple", "puns"].map(style =>
    [style, cli("--theme", "food", "--style", style)]));
  for (const result of Object.values(results)) assert.equal(result.status, 0, result.stderr);
  const { styles } = JSON.parse(await readFile(new URL("../data/food-names.json", import.meta.url), "utf8"));
  for (const [style, result] of Object.entries(results)) {
    assert.equal(result.stderr, "");
    const lines = result.stdout.split("\n");
    assert.equal(lines.pop(), "");
    nameSet(lines);
    assert.ok(lines.every(name => styles[style].includes(name)), `${style} returned ${lines.join(", ")}`);
  }
  const help = cli("--help").stdout;
  assert.match(help, /--theme food \[job-word\]/);
  assert.match(help, /--theme food --style simple\|puns/);
});

test("Food CLI rejects invalid style combinations with no output", () => {
  for (const args of [
    ["food", "--style"], ["food", "--style", "mixed"], ["food", "--style", "salty"],
    ["food", "--style", "simple", "triage"], ["food", "triage", "--style", "puns"],
    ["robotics", "--style", "simple"], ["cryptids", "--style", "puns"],
  ]) {
    const result = cli("--theme", ...args);
    assert.equal(result.status, 2, args.join(" "));
    assert.equal(result.stdout, "");
    assert.match(result.stderr, /--style simple\|puns/, args.join(" "));
  }
});

test("Food style Wasm export reaches both pools and keeps the output buffer contract", async () => {
  const { instance: { exports: runtime } } = await WebAssembly.instantiate(wasm);
  runtime.__wasm_call_ctors?.();
  assert.equal(typeof runtime.bot_generate_food_style, "function");
  const capacity = runtime.bot_output_limit();
  assert.equal(capacity, 1024);
  const output = runtime.blood_alloc(capacity, 16) >>> 0;
  const buffer = () => new Uint8Array(runtime.memory.buffer, output, capacity);
  const run = (style, room = capacity, roll = 0) => runtime.bot_generate_food_style(style, output, room, 0, roll);
  const { styles } = JSON.parse(await readFile(new URL("../data/food-names.json", import.meta.url), "utf8"));
  const decoder = new TextDecoder("utf-8", { fatal: true });
  const namesFor = length => {
    assert.ok(length > 0 && length <= capacity, `invalid result length ${length}`);
    const names = decoder.decode(buffer().subarray(0, length)).split("\n");
    nameSet(names);
    return names;
  };
  for (const [id, style] of [[1, "simple"], [2, "puns"]]) {
    const pool = styles[style];
    const length = run(id);
    const first = namesFor(length);
    assert.ok(first.every(name => pool.includes(name)), `${style} returned ${first.join(", ")}`);
    buffer().fill(0x2a);
    for (const invalid of [0, 3, 0xffff_ffff]) {
      assert.equal(run(invalid), -1);
      assert.ok(buffer().every(byte => byte === 0x2a));
    }
    assert.equal(run(id, length - 1), -2);
    assert.ok(buffer().every(byte => byte === 0x2a));
    assert.equal(run(id, length), length);
    assert.deepEqual(namesFor(length), first);
    assert.ok(buffer().subarray(length).every(byte => byte === 0x2a));
    assert.equal(namesFor(run(id, capacity, 1)).filter(name => !first.includes(name)).length, 4);
    assert.notDeepEqual(nameSet(namesFor(run(id, capacity, 0xffff_ffff))), nameSet(first));
    const seen = new Set();
    for (let roll = 0; roll < pool.length; roll++) {
      for (const name of namesFor(run(id, capacity, roll))) seen.add(name);
    }
    assert.deepEqual([...seen].sort(), [...pool].sort());
  }
});

test("Cryptids CLI accepts optional jobs and reports unsupported cue fallback", async () => {
  const recognized = cli("--theme", "cryptids", " TRIAGE ");
  assert.equal(recognized.status, 0, recognized.stderr);
  const { general, cues } = JSON.parse(await readFile(new URL("../data/cryptid-names.json", import.meta.url), "utf8"));
  for (const [args, pool, note] of [
    [[], general, ""], [[""], general, ""], [[" ".repeat(64)], general, ""],
    [[" TRIAGE "], cues.triage, ""],
    [["orbit"], general, /No Cryptids names for that job.*general/i],
  ]) {
    const { status, stdout, stderr } = cli("--theme", "cryptids", ...args);
    assert.equal(status, 0, stderr);
    assert.match(stdout, /\n$/);
    const names = stdout.slice(0, -1).split("\n");
    nameSet(names);
    assert.ok(names.every(name => pool.includes(name)));
    if (note) assert.match(stderr, note);
    else assert.equal(stderr, "");
  }
  assert.match(cli("--help").stdout, /--theme cryptids \[job-word\]/);
  for (const invalid of ["bad cue", "1", "é".repeat(33), " ".repeat(65)]) {
    const rejected = cli("--theme", "cryptids", invalid);
    assert.equal(rejected.status, 2, invalid);
    assert.equal(rejected.stdout, "");
    assert.match(rejected.stderr, /Enter one job word.*64 UTF-8 bytes/i);
  }
  assert.equal(cli("--theme", "cryptids", "triage", "extra").status, 2);
});

test("Cryptids seeded Wasm rolls reach every approved name and vary across roll wrap", async () => {
  assert.equal(typeof generator.cryptids, "function");
  const { general } = JSON.parse(await readFile(new URL("../data/cryptid-names.json", import.meta.url), "utf8"));
  assert.ok(general.length >= 100);
  assert.deepEqual(generator.cryptids(0), general.slice(0, 5));
  for (const seed of [0, 13, 0xffff_ffff]) {
    const seen = new Set();
    for (let roll = 0; roll < general.length; roll++) {
      const current = generator.cryptids(seed, roll);
      const next = generator.cryptids(seed, roll + 1);
      nameSet(current);
      assert.equal(next.filter(name => !current.includes(name)).length, 4);
      for (const name of current) seen.add(name);
    }
    assert.deepEqual([...seen].sort(), [...general].sort());
    assert.notDeepEqual(nameSet(generator.cryptids(seed, 0xffff_ffff)), nameSet(generator.cryptids(seed, 0)));
  }
});

test("Cryptids seeded job pools match, reroll and fall back without changing the general draw", async () => {
  assert.equal(generator.cryptids(0, 0, "bad cue"), null);
  assert.equal(generator.cryptids(0, 0, " ".repeat(65)), null);
  const { general, cues } = JSON.parse(await readFile(new URL("../data/cryptid-names.json", import.meta.url), "utf8"));
  const index = JSON.parse(await readFile("build/site/cryptid-cues.json", "utf8"));
  assert.deepEqual(index, Object.keys(cues).sort());
  for (const seed of [0, 13, 0xffff_ffff]) {
    for (const roll of [0, 1, 27, 0xffff_ffff]) {
      const expected = generator.cryptids(seed, roll);
      assert.ok(expected.every(name => general.includes(name)));
      for (const job of ["", " ".repeat(64), "orbit"]) assert.deepEqual(generator.cryptids(seed, roll, job), expected);
    }
  }
  for (const [cue, pool] of Object.entries(cues)) {
    assert.ok(pool.length >= 10, cue);
    assert.deepEqual(generator.cryptids(0, 0, ` ${cue.toUpperCase()} `), pool.slice(0, 5));
    const seen = new Set();
    for (let roll = 0; roll < pool.length; roll++) {
      const names = generator.cryptids(13, roll, cue);
      nameSet(names);
      for (const name of names) seen.add(name);
    }
    assert.deepEqual([...seen].sort(), [...pool].sort(), cue);
    assert.notDeepEqual(nameSet(generator.cryptids(13, 0xffff_ffff, cue)), nameSet(generator.cryptids(13, 0, cue)), cue);
  }
});

test("Cryptids Wasm rejects invalid input and undersized output without writing, then recovers", async () => {
  const { capacity, bytesOut: out, draw } = await wasmWordFixture("bot_generate_cryptids");
  out().fill(0x2a);
  for (const malformed of [Uint8Array.of(0xff), encoder.encode("bad cue"), encoder.encode(" ".repeat(65))]) {
    assert.equal(draw(malformed), -1);
    assert.ok(out().every(byte => byte === 0x2a));
  }
  const triage = encoder.encode("triage");
  assert.equal(draw(triage, 1), -2);
  assert.ok(out().every(byte => byte === 0x2a));
  const length = draw(triage);
  assert.ok(length > 0 && length <= capacity);
  const decoded = new TextDecoder("utf-8", { fatal: true }).decode(out().slice(0, length));
  assert.equal(decoded, generator.cryptids(0, 0, "triage").join("\n"));
  assert.ok(out().slice(length).every(byte => byte === 0x2a));
});

test("Resource CLI prints five reviewed identifiers and rejects all positional input", async () => {
  const result = cli("--theme", "resource");
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stderr, "");
  const names = result.stdout.split("\n");
  assert.equal(names.pop(), "");
  nameSet(names);
  const { adjectives, surnames, excluded_pairs } =
    JSON.parse(await readFile(new URL("../data/resource-names.json", import.meta.url), "utf8"));
  for (const name of names) {
    assert.match(name, /^[a-z]+_[a-z]+$/);
    const [adjective, surname] = name.split("_");
    assert.ok(adjectives.includes(adjective) && surnames.includes(surname), name);
    assert.ok(!excluded_pairs.includes(name), name);
  }
  assert.match(cli("--help").stdout, /--theme resource\n/);
  for (const args of [[""], ["triage"], ["--style", "simple"]]) {
    const rejected = cli("--theme", "resource", ...args);
    assert.equal(rejected.status, 2);
    assert.equal(rejected.stdout, "");
    assert.match(rejected.stderr, /--theme resource/);
  }
});

test("Resource Wasm reaches every eligible pair without repeats", async () => {
  const { module, instance: { exports: runtime } } = await WebAssembly.instantiate(wasm);
  runtime.__wasm_call_ctors?.();
  assert.equal(typeof runtime.bot_generate_resource, "function");
  assert.deepEqual(WebAssembly.Module.imports(module), []);
  assert.deepEqual(Object.fromEntries(Object.entries(runtime)
    .filter(([name]) => name.startsWith("bot_")).map(([name, fn]) => [name, fn.length])), {
    bot_cue_catalog_revision: 0, bot_surprise_job: 3, bot_format_suffixes: 4,
    bot_generate: 6, bot_generate_cryptids: 6, bot_generate_food: 6, bot_generate_food_style: 5,
    bot_generate_resource: 4,
    bot_generate_robotics: 6, bot_input_limit: 0, bot_normalize_job: 4, bot_output_limit: 0,
  });

  const { adjectives, surnames, excluded_pairs } =
    JSON.parse(await readFile(new URL("../data/resource-names.json", import.meta.url), "utf8"));
  const excluded = new Set(excluded_pairs);
  const raw = adjectives.flatMap(adjective => surnames.map(surname => `${adjective}_${surname}`));
  const eligible = new Set(raw.filter(name => !excluded.has(name)));
  assert.equal(raw.length, 1600);
  assert.equal(eligible.size, 1595);

  const capacity = runtime.bot_output_limit();
  assert.equal(capacity, 1024);
  const output = runtime.blood_alloc(capacity, 16) >>> 0;
  const bytes = () => new Uint8Array(runtime.memory.buffer, output, capacity);
  const run = (seed, roll, space = capacity) => runtime.bot_generate_resource(output, space, seed, roll);
  const decoder = new TextDecoder("utf-8", { fatal: true });
  const draw = (seed, roll) => {
    const length = run(seed, roll);
    assert.ok(length > 0 && length <= 104, `bad length ${length}`);
    const names = decoder.decode(bytes().subarray(0, length)).split("\n");
    for (const name of names) assert.ok(eligible.has(name), `ineligible Resource name: ${name}`);
    nameSet(names);
    return names;
  };

  const seen = new Set();
  for (let seed = 0; seed < raw.length; seed++) {
    const first = draw(seed, 0);
    if (eligible.has(raw[seed])) assert.equal(first[0], raw[seed], `start for seed ${seed}`);
    for (const name of first) seen.add(name);
    assert.notDeepEqual(nameSet(first), nameSet(draw(seed, 1)), `reroll for seed ${seed}`);
    assert.notDeepEqual(nameSet(first), nameSet(draw(seed, 0xffff_ffff)), `wrap for seed ${seed}`);
  }
  assert.deepEqual(seen, eligible);

  const expected = draw(0xffff_ffff, 0xffff_ffff).join("\n");
  const length = Buffer.byteLength(expected);
  bytes().fill(0x2a);
  assert.equal(run(0xffff_ffff, 0xffff_ffff, length - 1), -2);
  assert.ok(bytes().every(byte => byte === 0x2a));
  assert.equal(run(0xffff_ffff, 0xffff_ffff, length), length);
  assert.equal(decoder.decode(bytes().subarray(0, length)), expected);
  assert.ok(bytes().subarray(length).every(byte => byte === 0x2a));
});

test("shared catalog is identical in the offline asset and CLI and names explicit theme support", async () => {
  const result = cli("--list-jobs");
  assert.equal(result.status, 0, result.stderr);
  const catalog = JSON.parse(result.stdout);
  assert.deepEqual(catalog, JSON.parse(await readFile("build/site/job-cues.json", "utf8")));
  assert.deepEqual(Object.keys(catalog.themes), ["techbro", "robotics", "food", "cryptids", "resource"]);
  for (const [theme, file] of [
    ["techbro", "techbro"], ["food", "food"], ["cryptids", "cryptid"],
  ]) {
    const { cues } = JSON.parse(await readFile(`data/${file}-names.json`, "utf8"));
    assert.deepEqual(catalog.themes[theme], Object.keys(cues).sort());
  }
  assert.deepEqual(catalog.themes.robotics, []);
  assert.deepEqual(catalog.themes.resource, []);
  assert.equal(new Set(catalog.jobs.map(job => job.cue)).size, catalog.jobs.length);
  assert.ok(catalog.themes.food.includes("triage") && catalog.themes.techbro.includes("triage"));
  const log = catalog.jobs.find(job => job.aliases.some(alias => alias.cue === "log"));
  assert.ok(catalog.themes.techbro.includes(log.cue));
  assert.deepEqual(log.aliases, [{ cue: "log", themes: ["techbro"] }]);
  assert.deepEqual(catalog.jobs.find(job => job.cue === "diagnose").hints, ["CI doctor"]);
});

test("CLI Surprise preserves five-name stdout and discloses only the effective TechBro cue", async () => {
  for (const theme of ["techbro", "robotics", "food", "cryptids", "resource"]) {
    const result = cli("--theme", theme, "--surprise");
    assert.equal(result.status, 0, result.stderr);
    const names = result.stdout.trim().split("\n");
    nameSet(names);
    if (theme === "techbro") {
      const match = result.stderr.match(/^Job: ([a-z0-9]+)\n$/);
      assert.ok(match);
      assert.ok(canonicalCatalogWords.includes(match[1]));
      assertCatalogRoles(match[1], names, namePools(match[1]));
    } else {
      assert.equal(result.stderr, "");
    }
  }
  assert.equal(cli("surprise").status, 0);
  assert.equal(cli("--theme", "robotics", "surprise").status, 0);
  for (const args of [
    ["--theme", "robotics", "--surprise", "sleepy"],
    ["--theme", "food", "--style", "simple", "--surprise"],
    ["--theme", "resource", "--job", "lint"],
    ["--theme", "food", "--job", "lint"],
    ["--theme", "techbro", "--job", "CI doctor"],
  ]) {
    const result = cli(...args);
    assert.equal(result.status, 2);
    assert.equal(result.stdout, "");
  }
  const aliased = cli("--theme", "techbro", "--job", "log");
  assert.equal(aliased.status, 0, aliased.stderr);
  assertCatalogRoles("logs", aliased.stdout.trim().split("\n"), namePools("logs"));
  assert.equal(cli("--theme", "food", "lint").status, 0, "legacy fallback still rolls");
});

test("seeded Wasm Surprise chooses the sorted canonical TechBro cue and uses existing draws", async () => {
  const catalog = JSON.parse(await readFile("build/site/job-cues.json", "utf8"));
  assert.equal(generator.catalogRevision, catalog.revision);
  for (const seed of [0, 1, 0x39a820e2, 0xffffffff]) {
    const cue = catalog.themes.techbro[seed % catalog.themes.techbro.length];
    assert.equal(generator.surpriseJob(seed), cue);
    for (const roll of [0, 1, 0xffffffff]) {
      assert.deepEqual(generator.names(generator.surpriseJob(seed), seed, roll), generator.names(cue, seed, roll));
    }
  }
});


test("a Git SDK consumer and the built Wasm produce identical seeded Surprise results", async () => {
  const { catalog, rolls } = withLibraryConsumer(fixture => {
    const { run, manifest, consumer } = fixture;
    manifest(".Random, .Stdio");
    run(blood, ["pkg", "lock"], consumer, { fetch: true });
    run(blood, ["pkg", "lock", "--offline"], consumer);
    return readSdkSurprise(fixture);
  });
  assert.deepEqual(catalog, JSON.parse(await readFile("build/site/job-cues.json", "utf8")));
  const cue = generator.surpriseJob(surpriseSeed);
  assert.deepEqual(rolls, {
    techbro: { cue, names: generator.names(cue, surpriseSeed) },
    robotics: { cue: "", names: generator.robotics("surprise", surpriseSeed) },
    food: { cue: "", names: generator.food("", surpriseSeed) },
    cryptids: { cue: "", names: generator.cryptids(surpriseSeed) },
    resource: { cue: "", names: generator.resource(surpriseSeed) },
  });
});

test("CLI bare rolls and --suffix compose with ordinary and Surprise paths for all themes", () => {
  const suffix = /-[0-9a-hjkmnp-tv-z]{12}$/;
  for (const args of [
    [], ["lint"], ["--theme", "robotics", "sleepy"], ["--theme", "food", "--style", "simple"],
    ["--theme", "cryptids", "triage"], ["--theme", "resource"],
    ...["techbro", "robotics", "food", "cryptids", "resource"].map(theme => ["--theme", theme, "--surprise"]),
  ]) {
    const normal = cli(...args);
    assert.equal(normal.status, 0, normal.stderr);
    const bases = normal.stdout.trimEnd().split("\n");
    nameSet(bases);
    assert.ok(bases.every(name => !suffix.test(name)));
    const decorated = cli(...args, "--suffix");
    assert.equal(decorated.status, 0, decorated.stderr);
    const names = decorated.stdout.trimEnd().split("\n");
    nameSet(names);
    assert.ok(names.every(name => suffix.test(name)));
    if (!args.length) for (const name of names) {
      const [trait, surname] = name.slice(0, -13).split(" ");
      assert.ok(roboticsTraits.includes(trait) && roboticsSurnames.includes(surname), name);
    }
  }
  for (const args of [["--list-jobs"], ["--help"], ["two words"], ["--suffix"], ["--theme", "food", "--job", "lint"]]) {
    const result = cli(...args, "--suffix");
    assert.equal(result.status, 2);
    assert.equal(result.stdout, "");
  }
});

test("Wasm suffix bytes preserve Unicode bases and match the fixed per-name vectors", () => {
  const names = ["Déjà Bug", "Étage9", "Ivy", "Plain", "Søren"];
  const bytes = Uint8Array.from({ length: 40 }, (_, index) => index < 8 ? 0 : index < 16 ? 255 : index);
  assert.deepEqual(generator.withSuffixes(names, bytes), [
    "Déjà Bug-000000000000", "Étage9-zzzzzzzzzzzz", "Ivy-208h44rm2mb1", "Plain-30chm6rw3mf1", "Søren-40gj48s44mk2",
  ]);
  assert.throws(() => generator.withSuffixes(names, bytes.slice(1)));
});

test("the suffix Wasm export accepts an exact buffer and leaves short buffers untouched", async () => {
  const fixture = await wasmWordFixture("bot_format_suffixes", 64);
  const bytes = new Uint8Array(40).fill(255);
  fixture.bytesOut().fill(123);
  assert.equal(fixture.draw(bytes, 63), -2);
  assert.ok(fixture.bytesOut().every(byte => byte === 123));
  assert.equal(fixture.draw(bytes.slice(1)), -1);
  assert.ok(fixture.bytesOut().every(byte => byte === 123));
  assert.equal(fixture.draw(bytes), 64);
  assert.equal(new TextDecoder().decode(fixture.bytesOut()), Array(5).fill("zzzzzzzzzzzz").join("\n"));
});
