import assert, { AssertionError } from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { loadGenerator } from "../build/site/generator.mjs";

const cliPath = process.env.BOTNAMES_CLI || "build/botnames";
const wasmPath = process.env.BOTNAMES_WASM || "build/site/botnames.wasm";
const wasm = await readFile(wasmPath);
const generator = await loadGenerator(wasm);

function cli(...args) {
  const result = spawnSync(cliPath, args, { encoding: "utf8" });
  if (result.error) throw result.error;
  return result;
}

test("WebAssembly has no host imports", async () => {
  assert.deepEqual(WebAssembly.Module.imports(await WebAssembly.compile(wasm)), []);
});

test("built surfaces agree on ordered, distinct names", () => {
  const examples = [
    "restores backups overnight and takes its time",
    "restores backups urgently",
    "sorts expenses and receipts",
    "runs SQL queries",
    "schedules reminders with cron",
    "lints code strictly",
    "patches dependencies on a schedule",
    "caches API responses",
    "guards a door while hangry",
    "quietly reconciles rehearsal bookings",
    "répétition locale",
    "é".repeat(256),
    "<img src=x onerror=alert(1)>",
  ];

  for (const description of examples) {
    const names = generator.names(description);
    const result = cli(description);
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stderr, "");
    assert.equal(names.length, 3);
    assert.ok(Buffer.byteLength(names.join("\n")) <= 256);
    assert.equal(result.stdout, `${names.join("\n")}\n`);
    const keys = names.map(name => name.toLowerCase().trim().replace(/\s+/gu, " "));
    assert.equal(new Set(keys).size, 3, description);
  }

  assert.deepEqual(generator.names(examples[0]), [
    "Restorey McFly", "Sleepy Phoenix", "Restore Stork",
  ]);
  assert.equal(generator.names(examples[1])[1], "Hasty Phoenix");
  assert.ok(generator.names(examples[9]).every(name => name.includes("Rehearsal")));
});

test("invalid descriptions use the same byte limit and allow retry", () => {
  for (const description of ["", "\t ", "and the", "???", "sleepy", "hangry and quietly", "takes its time", "é".repeat(257), "x".repeat(513)]) {
    assert.equal(generator.names(description), null);
    const result = cli(description);
    assert.equal(result.status, 2);
    assert.equal(result.stdout, "");
    assert.match(result.stderr, /description.*512 UTF-8 bytes/);
  }
  assert.equal(generator.names("linting code").length, 3);
  assert.equal(cli("linting code").status, 0);
  assert.equal(cli().status, 2);
  assert.equal(cli("--help").status, 0);
});

test("WebAssembly rejects malformed input and an undersized output span", async () => {
  const { instance } = await WebAssembly.instantiate(wasm);
  const runtime = instance.exports;
  runtime.__wasm_call_ctors?.();
  const input = runtime.blood_alloc(8, 16) >>> 0;
  const output = runtime.blood_alloc(256, 16) >>> 0;
  new Uint8Array(runtime.memory.buffer, input, 4).set([255, 0, 0, 0]);
  assert.equal(runtime.bot_generate(input, 4, output, 8), -1);
  new Uint8Array(runtime.memory.buffer, input, 4).set(new TextEncoder().encode("lint"));
  new Uint8Array(runtime.memory.buffer, output, 256).fill(0x2a);
  assert.equal(runtime.bot_generate(input, 4, output, 8), -2);
  assert.ok(new Uint8Array(runtime.memory.buffer, output, 256).every(byte => byte === 0x2a));
  const length = runtime.bot_generate(input, 4, output, 256);
  assert.equal(new TextDecoder().decode(new Uint8Array(runtime.memory.buffer, output, length)),
    "Lint Eastwood\nSteady Brownie\nLint Lynx");
});

// Change a case to regression once the same assertion passes on both targets.
const namingCases = [
  {
    phase: "regression",
    description: "For volunteers, the bot quietly reconciles overlapping rehearsal bookings",
    want: ["Rehearsal Almighty", "Steady Rehearsal Wyvern", "Rehearsal Otter"],
  },
  {
    phase: "regression",
    description: "Quietly helps volunteers reconcile overlapping rehearsal bookings",
    want: ["Rehearsal Almighty", "Steady Rehearsal Wyvern", "Rehearsal Otter"],
  },
  {
    phase: "regression",
    description: "Reconciles overlapping rehearsal bookings for volunteers who manage databases",
    want: ["Rehearsal Almighty", "Steady Rehearsal Wyvern", "Rehearsal Otter"],
  },
  {
    phase: "regression",
    description: "Quietly helps database volunteers reconcile overlapping rehearsal bookings",
    want: ["Rehearsal Almighty", "Steady Rehearsal Wyvern", "Rehearsal Otter"],
  },
  {
    phase: "regression",
    description: "patches dependencies and manages schedules",
    want: ["Updatimus Prime", "Steady Hippogriff", "Cron Crane"],
  },
  {
    phase: "regression",
    description: "Checks for backups",
    want: ["Restorey McFly", "Steady Phoenix", "Restore Stork"],
  },
  {
    phase: "regression",
    description: "For database volunteers, the bot caches images",
    want: ["Cache Me If You Can", "Steady Hoard Dragon", "Cache Cow"],
  },
  {
    phase: "regression",
    description: "Tracks time",
    want: ["Time Almighty", "Steady Time Wyvern", "Time Otter"],
  },
  {
    phase: "regression",
    description: "restores backups and takes its time",
    want: ["Restorey McFly", "Sleepy Phoenix", "Restore Stork"],
  },
];

for (const description of [
  "For upgrade staff, the bot caches images",
  "For the bot database team, caches images",
  "For staff the bot caches images, thumbnails and logs",
]) {
  namingCases.push({
    phase: "regression",
    description,
    want: ["Cache Me If You Can", "Steady Hoard Dragon", "Cache Cow"],
  });
}

const actionCases = [
  { actions: ["cache", "caches", "caching"], want: ["Cache Me If You Can", "Steady Hoard Dragon", "Cache Cow"] },
  { actions: ["lint", "lints", "linting"], want: ["Lint Eastwood", "Steady Brownie", "Lint Lynx"] },
  { actions: ["patch", "patches", "patching"], want: ["Updatimus Prime", "Steady Salamander", "Patch Panther"] },
  { actions: ["restore", "restores", "restoring"], want: ["Restorey McFly", "Steady Phoenix", "Restore Stork"] },
  { actions: ["schedule", "schedules", "scheduling"], want: ["Cron Swanson", "Steady Hippogriff", "Cron Crane"] },
  {
    actions: ["upgrade", "upgrades", "upgrading"],
    audience: "dependency compatibility",
    want: ["Updatimus Prime", "Steady Hydra", "Deptuna"],
  },
];

for (const { actions, audience = "database volunteers", want } of actionCases) {
  for (const action of actions) {
    namingCases.push({ phase: "regression", description: `${action} for ${audience}`, want });
    const task = actions[0] === "cache" ? "lints code" : "caches images";
    const taskNames = actions[0] === "cache" ?
      ["Lint Eastwood", "Steady Brownie", "Lint Lynx"] :
      ["Cache Me If You Can", "Steady Hoard Dragon", "Cache Cow"];
    for (const delimiter of [", ", " the bot "]) {
      namingCases.push({
        phase: "regression",
        description: `For ${action} staff${delimiter}${task}`,
        want: taskNames,
      });
    }
  }
}

for (const { phase, description, want } of namingCases) {
  test(`[${phase}] ${description}`, context => {
    const result = cli(description);
    assert.equal(result.status, 0, result.stderr);
    const actual = [result.stdout.trimEnd().split("\n"), generator.names(description)];
    try {
      assert.deepEqual(actual, [want, want]);
    } catch (error) {
      // Only a pending naming assertion is informational. A build or runtime
      // error still fails the run. Promotion is an explicit source change.
      if (phase === "progression" && error instanceof AssertionError) {
        context.todo("pending behavior");
      }
      throw error;
    }
  });
}

test("the native executable rejects malformed UTF-8 without emitting names", () => {
  const result = spawnSync("python3", [
    "-c",
    "import os, sys; os.execv(sys.argv[1], [os.fsencode(sys.argv[1]), b'\\xffreport'])",
    cliPath,
  ], { encoding: "utf8" });
  if (result.error) throw result.error;
  assert.equal(result.status, 2);
  assert.equal(result.stdout, "");
  assert.match(result.stderr, /description.*UTF-8/);
});
