import { spawnSync } from "node:child_process";
import { appendFileSync } from "node:fs";

const blood = process.argv[2] || "blood";

function runBlood(args, env = process.env) {
  const { status, stdout, stderr, error, signal } = spawnSync(blood, ["--json", ...args], {
    encoding: "utf8",
    env,
  });
  if (error) throw error;
  if (signal) throw new Error(`Blood ${args.join(" ")} stopped on signal ${signal}.`);
  try {
    return { status, data: JSON.parse(stdout) };
  } catch {
    throw new Error(`Expected JSON from Blood ${args.join(" ")} (exit ${status}).\n${stderr || stdout}`);
  }
}

function testSummary(report) {
  const fields = ["executed", "passed", "failed", "skipped", "refused"];
  if (report?.scope !== "Workspace" || report.listing !== false ||
      !fields.every(field => Number.isInteger(report[field]) && report[field] >= 0) || report.cached !== 0) {
    throw new Error("Expected fresh Blood workspace test results.");
  }

  return [
    "## Blood unit tests",
    "",
    "| Executed | Passed | Failed | Skipped | Refused |",
    "| --- | --- | --- | --- | --- |",
    `| ${fields.map(field => report[field]).join(" | ")} |`,
  ].join("\n");
}

function handwrittenFunctions() {
  const symbols = ["src", "app/src"].flatMap(directory => {
    const { status, data } = runBlood(["map", "--outline", "--kind", "fn", "--all", directory]);
    if (status !== 0 || !Array.isArray(data) || data.some(symbol =>
      symbol?.kind !== "fn" || typeof symbol.name !== "string" || typeof symbol.file !== "string")) {
      throw new Error("Blood did not return a valid function inventory.");
    }
    return data.filter(({ file }) =>
      file.startsWith(`${directory}/`) && !file.endsWith("_tests.blood") && !file.endsWith("_catalog.blood"));
  });
  if (!symbols.length || new Set(symbols.map(({ name }) => name)).size !== symbols.length) {
    throw new Error("Blood returned an empty or ambiguous handwritten function inventory.");
  }
  return symbols;
}

function hasListedTest(name) {
  const { status, data } = runBlood(["test", "--list", "--all-reaching", name]);
  const listing = data?.scope === "Reaching" && data.listing === true && data.executed === 0 &&
    data.omitted === 0 && Array.isArray(data.choices) && Array.isArray(data.refusals);
  if (listing && status === 0 && data.listed > 0 &&
      data.listed === data.choices.length && data.refused === 0 && data.refusals.length === 0) {
    return true;
  }
  if (listing && status === 2 && data.listed === 0 && data.choices.length === 0 &&
      data.refused === 1 && data.refusals.length === 1 && data.refusals[0].why === "no matching tests") {
    return false;
  }
  const details = data?.refusals?.map(refusal => refusal.why).join("; ");
  throw new Error(`Blood could not list related tests for ${name} (exit ${status}). ${details || ""}`);
}

function reachabilitySummary() {
  const functions = handwrittenFunctions().map(symbol => ({ ...symbol, listed: hasListedTest(symbol.name) }));
  const isAdapter = ({ file }) => file.startsWith("app/src/");
  const groups = [
    ["Core and themes", functions.filter(symbol => !isAdapter(symbol))],
    ["CLI and Wasm adapters", functions.filter(isAdapter)],
  ];
  const gaps = functions.filter(symbol => !symbol.listed);
  return [
    "## Unit-test reachability (static)",
    "",
    "Counts handwritten functions with related tests in Blood’s dependency graph. " +
      "Blood 0.0.25 supplies no source line, branch, or function-execution coverage for this run.",
    "Generated catalog and test functions are excluded. CLI and Wasm also have separate integration checks.",
    "",
    "| Area | Functions with listed unit tests | Handwritten functions |",
    "| --- | --- | --- |",
    ...groups.map(([label, symbols]) =>
      `| ${label} | ${symbols.filter(symbol => symbol.listed).length} | ${symbols.length} |`),
    "",
    "Functions without a listed unit test:",
    "",
    ...(gaps.length ? gaps.map(({ name, file }) => `- \`${name}\` (\`${file}\`)`) : ["- None"]),
  ].join("\n");
}

const sections = [];
try {
  const { status, data } = runBlood(["test"], { ...process.env, BLOOD_NO_VERDICT_CACHE: "1" });
  sections.push(testSummary(data));
  if (status !== 0 || data.failed || data.refused || !data.executed) {
    const diagnostics = (data.choices ?? []).filter(choice => choice.observation?.detail)
      .map(choice => `${choice.name}: ${choice.observation.detail}`);
    for (const refusal of data.refusals ?? []) diagnostics.push(`${refusal.name}: ${refusal.why}`);
    throw new Error([`Blood unit tests did not pass (exit ${status}).`, ...diagnostics].join("\n"));
  }
  sections.push(reachabilitySummary());
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
if (sections.length) {
  const report = sections.join("\n\n") + "\n";
  process.stdout.write(report);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, report);
}
