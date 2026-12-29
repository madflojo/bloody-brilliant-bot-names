import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { catalogWords, namePools } from "./catalog.mjs";
import { loadGenerator } from "../build/site/generator.mjs";

const cliPath = process.env.BOTNAMES_CLI || "build/botnames";
const wasm = await readFile(process.env.BOTNAMES_WASM || "build/site/botnames.wasm");
const generator = await loadGenerator(wasm);
const diffNames = ["Diff Daddy", "Diff Jam", "Review-Tang", "Big Diff Energy", "Diff Leopard"];
const { pools: reviewed } = JSON.parse(
  await readFile(new URL("../docs/techbro-name-shortlist.json", import.meta.url), "utf8"),
);
const newSounds = {
  diff: "Diff Leopard",
  backup: "The Backupstreet Boys",
  build: "Linkin’ Parts",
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

function nameSet(names) {
  assert.equal(names.length, 5);
  assert.ok(names.every(name => name.trim().length));
  const keys = names.map(name => name.trim().toLowerCase().replace(/\s+/gu, " "));
  assert.equal(new Set(keys).size, 5);
  return keys.sort();
}

test("WebAssembly has no host imports", async () => {
  assert.deepEqual(WebAssembly.Module.imports(await WebAssembly.compile(wasm)), []);
});

test("seeded known and unknown words use the shared ordered selector", () => {
  assert.deepEqual(generator.names(" Diff ", 0, 0), diffNames);
  assert.deepEqual(generator.names("orbit", 0, 0), [
    "Big Orbit Energy", "Orbit on Wax", "Ctrl Alt Orbit", "Orbit No Chill", "Drop the Orbit",
  ]);
  assert.deepEqual(generator.names("queue", 0, 0).slice(0, 3), ["Queue-Tip", "Queue Latifah", "Queue-Tang Clan"]);
  assert.ok(generator.names("hydrate", 0, 13).includes("Hydrate Hype"));
});

test("a vetted sound name takes the fifth slot in both CLI and WebAssembly", () => {
  const result = cli(" Slice ");
  assert.equal(result.status, 0, result.stderr);
  const names = result.stdout.trimEnd().split("\n");
  nameSet(names);
  assert.equal(names[4], "Slice-T");

  assert.deepEqual(generator.names(" Slice ", 0, 0), [
    "Big Slice Energy", "Slice on Wax", "Ctrl Alt Slice", "Slice No Chill", "Slice-T",
  ]);
});

test("rerolls rotate vetted sound names while keeping the usual curated mix", () => {
  const before = generator.names("cache", 0, 0);
  const after = generator.names("cache", 0, 1);
  assert.deepEqual(before.slice(0, 3), ["Cache Money", "Cache Me Outside", "The Notorious H.I.T."]);
  assert.ok(after.slice(0, 3).includes("Ca$he Out"));
  for (const names of [before, after]) {
    nameSet(names);
    assert.ok(names[3].includes("Cache"));
  }
  assert.deepEqual([before[4], after[4]].sort(), ["Grandmaster Cache", "J. Cold"]);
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

test("every reviewed name appears on initial seeded rolls and across rerolls", () => {
  for (const [cue, choices] of Object.entries(reviewed)) {
    const initial = new Set();
    const rerolls = new Set();
    let previous = nameSet(generator.names(cue, 0, 0));
    for (let step = 0; step < 16; step++) {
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
  const mixed = generator.names("cache", 0, 6);
  assert.deepEqual(mixed.slice(0, 2), ["Missy Cache Miss", "Invalidation Nation"]);
  assert.equal(mixed[4], "J. Cold");
  const diff = generator.names("diff", 0, 3);
  assert.equal(diff[0], "Hunk Hogan");
  assert.equal(diff[4], "Diff Leopard");
});

test("full-review winners reach curated slots on their exact cues", () => {
  assert.deepEqual(generator.names(" ART ", 0, 0).slice(0, 3), [
    "Art Garfixel", "Sprite Lee", "Sprite and Let Live",
  ]);
  const build = Array.from({ length: 16 }, (_, roll) => generator.names("build", 0, roll));
  assert.ok(build.some(names => names.slice(0, 3).includes("Just One More Compile")));
  assert.ok(build.every(names => names[4] === "Linkin’ Parts"));
  const lockfile = Array.from({ length: 16 }, (_, roll) => generator.names("lockfile", 0, roll));
  assert.ok(lockfile.some(names => names.slice(0, 3).includes("Tree Rex")));
  assert.ok(lockfile.every(names => names[4] === "Grandmaster Hash"));
  assert.ok(generator.names("art2", 0, 0).every(name => name.includes("Art2")));
});

test("reviewed user-supplied names reach curated slots and preserve sound eligibility", () => {
  const access = generator.names(" ACCESS ", 0, 0);
  assert.deepEqual(access.slice(0, 3), ["Ring Rubin", "Tabatha Key", "RBACstreet Boys"]);
  assert.equal(generator.names("cache", 0, 6)[2], "Flush Money");
  const parallelize = Array.from({ length: 16 }, (_, roll) => generator.names("parallelize", 0, roll));
  assert.ok(parallelize.some(names => names.slice(0, 3).includes("Async-A$AP")));
  assert.ok(parallelize.every(names => names[4] === "Shardi B"));
});

test("all catalog entries are reachable in their assigned roles", () => {
  for (const cue of catalogWords) {
    const { curated, sound } = namePools(cue);
    const missingCurated = new Set(curated);
    const missingSound = new Set(sound);
    const limit = 16 * Math.max(curated.length, sound.length);
    for (let roll = 0; roll < limit && (missingCurated.size || missingSound.size); roll++) {
      const names = generator.names(` ${cue.toUpperCase()} `, 0, roll);
      nameSet(names);
      for (const name of names.slice(0, 3)) missingCurated.delete(name);
      missingSound.delete(names[4]);
    }
    assert.deepEqual([...missingCurated, ...missingSound], [], cue);
  }
});

test("log and logs share curated names and generate with the caller's word", () => {
  for (let roll = 0; roll < 16; roll++) {
    const singular = generator.names("log", 0, roll);
    const plural = generator.names("logs", 0, roll);
    assert.deepEqual(singular.slice(0, 3), plural.slice(0, 3));
    assert.ok(singular.slice(3).every(name => /\bLog\b/.test(name)));
    assert.ok(plural.slice(3).every(name => /\bLogs\b/.test(name)));
  }
});

test("ordinary native CLI emits reviewed names on exact normalized cues", () => {
  for (const [input, expected] of [
    [" ACCESS ", ["RBACstreet Boys", "Ring Rubin", "Tabatha Key"]],
    [" EVALUATE ", ["Eval Knievel"]],
  ]) {
    const result = cli(input);
    assert.equal(result.status, 0, result.stderr);
    const names = result.stdout.trimEnd().split("\n");
    nameSet(names);
    assert.deepEqual(names.slice(0, expected.length).sort(), expected);
  }
  const result = cli("access2");
  assert.equal(result.status, 0, result.stderr);
  assert.ok(result.stdout.trimEnd().split("\n").every(name => name.includes("Access2")));
});

test("known jobs mix curated and generated names on every tested roll", () => {
  const choices = {
    backup: ["Big Snapshot", "Back That App Up", "Backup Dancer"],
    build: ["Build Boi", "Busta Builds", "Compile E. Coyote", "Makefile Mike"],
    cache: ["Cache Money", "Cache Me Outside", "The Notorious H.I.T."],
    cron: ["Cron Boi", "Cron the Don", "Cron Job Marley"],
    deploy: ["Dr. Deploy", "Ship Hop", "Prod by Dre"],
    diff: ["Diff Daddy", "Diff Jam", "Review-Tang"],
    draft: ["Draft Punk"],
    lint: ["Lint Bizkit", "LL Cool Lint", "Linty Cent", "The Fresh Prints of CI"],
    logs: ["Snoop Logg", "Notorious L.O.G.", "Ghostface Grepper"],
    patch: ["Patch Lamar", "2Patch", "Patch the Ripper"],
    query: ["A Tribe Called Query", "Join Legend", "SQL Seagal"],
    queue: ["Queue-Tip", "Queue Latifah", "Queue-Tang Clan"],
    restore: ["Restore the Score"],
    rollback: ["Rollback Rocky"],
    task: ["Task Malone", "Taskmaster Flash", "T-Pending", "Backlog Boyz"],
    test: ["Run the Tests", "A Test Called Quest", "The Test Coast", "Assert ’Em All"],
    trace: ["Trace Khalifa", "Traceface Killah", "Busta Spans", "MC Hop Count"],
  };
  for (const [word, builtIn] of Object.entries(choices)) {
    const previous = [...builtIn, ...(reviewed[word] ?? [])];
    const { curated } = namePools(word);
    assert.deepEqual(curated.slice(0, previous.length), previous, word);
    const seen = new Set();
    for (let roll = 0; roll < 16; roll++) {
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
      assert.ok(["Grandmaster Cache", "J. Cold"].includes(names[4]));
    }
  }
  assert.equal(cli().status, 2);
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
  const { instance } = await WebAssembly.instantiate(wasm);
  const runtime = instance.exports;
  runtime.__wasm_call_ctors?.();
  const input = runtime.blood_alloc(64, 16) >>> 0;
  const capacity = runtime.bot_output_limit();
  const output = runtime.blood_alloc(capacity, 16) >>> 0;
  new Uint8Array(runtime.memory.buffer, input, 1).set([255]);
  new Uint8Array(runtime.memory.buffer, output, capacity).fill(0x2a);
  assert.equal(runtime.bot_generate(input, 1, output, capacity, 0, 0), -1);
  new Uint8Array(runtime.memory.buffer, input, 4).set(encoder.encode("diff"));
  assert.equal(runtime.bot_generate(input, 4, output, 8, 0, 0), -2);
  assert.ok(new Uint8Array(runtime.memory.buffer, output, capacity).every(byte => byte === 0x2a));
  const length = runtime.bot_generate(input, 4, output, capacity, 0, 0);
  assert.equal(new TextDecoder().decode(new Uint8Array(runtime.memory.buffer, output, length)), diffNames.join("\n"));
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
  assert.match(cli("--help").stdout, /--theme robotics/);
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
  const { instance } = await WebAssembly.instantiate(wasm);
  const runtime = instance.exports;
  runtime.__wasm_call_ctors?.();
  assert.equal(typeof runtime.bot_generate_robotics, "function");
  const input = runtime.blood_alloc(65, 16) >>> 0;
  const output = runtime.blood_alloc(1024, 16) >>> 0;
  const out = () => new Uint8Array(runtime.memory.buffer, output, 1024);
  const run = (bytes, capacity = 1024) => {
    new Uint8Array(runtime.memory.buffer, input, bytes.length).set(bytes);
    return runtime.bot_generate_robotics(input, bytes.length, output, capacity, 0, 0);
  };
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
  const expected = ["Asimov", "Breazeal", "Brooks", "Devol", "Engelberger", "Raibert", "Rus", "Čapek"];
  const traits = ["Sleepy", "Nimble", "Curious", "Steady", "Zippy"];
  const seen = new Set();
  assert.ok(generator.robotics("surprise", 0, 0).includes("Sleepy Asimov"));
  for (const seed of [0, 8, 0xffffffff]) {
    for (const roll of [...Array(8).keys(), 0xffffffff]) {
      const names = generator.robotics("surprise", seed, roll);
      nameSet(names);
      const surnames = names.map(name => {
        const [trait, surname] = name.split(" ");
        assert.ok(traits.includes(trait));
        assert.ok(expected.includes(surname));
        seen.add(surname);
        return surname;
      });
      assert.equal(new Set(surnames).size, 5);
      assert.ok(new Set(names.map(name => name.split(" ")[0])).size >= 2);
      const next = generator.robotics("surprise", seed, (roll + 1) >>> 0);
      assert.notDeepEqual(surnames.sort(), next.map(name => name.split(" ")[1]).sort());
    }
  }
  assert.deepEqual([...seen].sort(), expected);
});
