import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const reporter = fileURLToPath(new URL("../scripts/report-blood-unit-tests.mjs", import.meta.url));

const compilerFixture = `#!/usr/bin/env node
const params = process.argv.slice(2);
const scenario = process.env.UNIT_REPORT_FIXTURE;
const result = (data, status = 0) => {
  console.log(JSON.stringify(data));
  process.exitCode = status;
};
const missed = (why) => result({
  scope: "Reaching", listing: true, choices: [], listed: 0, executed: 0,
  refusals: [{ name: "", why }], refused: 1, omitted: 0,
}, 2);

if (params[0] !== "--json") throw Error("Expected Blood's JSON output.");
if (params[1] === "map") {
  if (scenario === "invalid-map") result({ broken: [] });
  else result([
    { name: "botnames.generate", file: "src/generator.blood", kind: "fn" },
    { name: "botnames.undrawn", file: "src/themes/food.blood", kind: "fn" },
    { name: "botnames_app.write_text", file: "app/src/wasm.blood", kind: "fn" },
    { name: "botnames_app.fixture", file: "app/src/wasm_tests.blood", kind: "fn" },
    { name: "botnames.generated", file: "src/themes/food_catalog.blood", kind: "fn" },
  ].filter(({ file }) => file.startsWith(params.at(-1) + "/")));
} else if (params.includes("--list")) {
  const symbol = params.at(-1);
  if (symbol === "botnames.generate") {
    result({
      scope: "Reaching", listing: true, listed: 1, executed: 0,
      choices: [{ name: "botnames.draws names", reason: "TransitiveDef" }],
      refusals: [], refused: 0, omitted: 0,
    });
  } else {
    missed(scenario === "lookup-error" ? "bad target" : "no matching tests");
  }
} else if (params[1] === "test") {
  if (process.env.BLOOD_NO_VERDICT_CACHE !== "1") throw Error("Report needs fresh verdicts.");
  const failing = scenario === "failed-suite";
  result({
    scope: "Workspace", listing: false, picked: 1, cached: 0, executed: 1, passed: failing ? 0 : 1,
    failed: failing ? 1 : 0, skipped: 0, refused: 0, omitted: 0, refusals: [],
    choices: [{ name: "botnames.draws names", observation: failing ? { detail: "wrong output" } : {} }],
  }, failing ? 1 : 0);
} else throw Error("Unrecognized compiler command");
`;

async function reportWith(scenario) {
  const dir = await mkdtemp(join(tmpdir(), "botnames-unit-report-"));
  const compiler = join(dir, "blood");
  const summaryFile = join(dir, "summary.md");
  try {
    await writeFile(compiler, compilerFixture, { mode: 0o755 });
    await writeFile(summaryFile, "");
    const result = spawnSync(process.execPath, [reporter, compiler], {
      encoding: "utf8",
      env: { ...process.env, UNIT_REPORT_FIXTURE: scenario, GITHUB_STEP_SUMMARY: summaryFile },
    });
    if (result.error) throw result.error;
    return { ...result, summary: await readFile(summaryFile, "utf8") };
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

test("the unit report separates fresh runner results from static function reachability", async () => {
  const { status, stdout, stderr, summary } = await reportWith("normal");
  assert.equal(status, 0, stderr);
  assert.match(summary, /Executed \| Passed \| Failed/);
  assert.match(summary, /\| 1 \| 1 \| 0 \| 0 \| 0 \|/);
  assert.match(summary, /Unit-test reachability \(static\)/);
  assert.match(summary, /Core and themes \| 1 \| 2 \|/);
  assert.match(summary, /CLI and Wasm adapters \| 0 \| 1 \|/);
  assert.match(summary, /botnames\.undrawn/);
  assert.match(summary, /botnames_app\.write_text/);
  assert.doesNotMatch(summary, /botnames_app\.fixture|botnames\.generated|%/);
  assert.equal(stdout.trim(), summary.trim());
});

for (const [scenario, diagnostic] of [
  ["lookup-error", /bad target/],
  ["invalid-map", /function inventory/i],
]) {
  test(`the report rejects ${scenario} instead of lowering the counts`, async () => {
    const { status, stderr, summary } = await reportWith(scenario);
    assert.notEqual(status, 0);
    assert.match(stderr, diagnostic);
    assert.doesNotMatch(summary, /Unit-test reachability/);
  });
}

test("a failing runner remains blocking and its summary keeps the failed count", async () => {
  const { status, stderr, summary } = await reportWith("failed-suite");
  assert.notEqual(status, 0);
  assert.match(stderr, /wrong output/);
  assert.match(summary, /\| 1 \| 0 \| 1 \| 0 \| 0 \|/);
  assert.doesNotMatch(summary, /Unit-test reachability/);
});
