import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { loadGenerator } from "../build/site/generator.mjs";

const cliPath = process.env.BOTNAMES_CLI || "build/botnames";
const wasm = await readFile(process.env.BOTNAMES_WASM || "build/site/botnames.wasm");
const generator = await loadGenerator(wasm);
const diffNames = ["Diff Daddy", "Diff Jam", "Big Diff", "Diff on Wax", "MC Diff"];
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
    "Big Orbit", "Orbit on Wax", "MC Orbit", "Orbit Breaks", "Young Orbit",
  ]);
  assert.deepEqual(generator.names("queue", 0, 0).slice(0, 2), ["Queue-Tip", "Queue Latifah"]);
});

test("known jobs mix curated and generated names on every tested roll", () => {
  const choices = {
    backup: ["Big Snapshot"],
    build: ["Build Boi", "Busta Builds"],
    cache: ["Cache Money", "Lil Cache"],
    cron: ["Cron Boi", "Cron the Don"],
    deploy: ["Dr. Deploy"],
    diff: ["Diff Daddy", "Diff Jam"],
    draft: ["Draft Punk"],
    lint: ["Lint Bizkit", "LL Cool Lint"],
    logs: ["Snoop Logg", "Notorious L.O.G."],
    patch: ["Patch Lamar"],
    query: ["A Tribe Called Query"],
    queue: ["Queue-Tip", "Queue Latifah"],
    restore: ["Restore the Score"],
    rollback: ["Rollback Rocky"],
    task: ["Task Malone"],
    test: ["Run the Tests", "A Test Called Quest"],
    trace: ["Trace Khalifa"],
  };
  for (const [word, curated] of Object.entries(choices)) {
    for (let roll = 0; roll < 16; roll++) {
      const names = generator.names(word, 33, roll);
      nameSet(names);
      const hits = names.filter(name => curated.includes(name)).length;
      assert.ok(hits > 0 && hits < 5, `expected a mixed roll for ${word}`);
      assert.notDeepEqual(nameSet(names), nameSet(generator.names(word, 33, roll + 1)), word);
    }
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
      assert.deepEqual(names.slice(0, 2).sort(), ["Diff Daddy", "Diff Jam"]);
      assert.ok(names.slice(2).every(name => name.includes("Diff")));
    }
    if (word === "cache") assert.ok(names.includes("Cache Money"));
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
