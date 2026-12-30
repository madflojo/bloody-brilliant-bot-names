import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync, statSync, appendFileSync } from "node:fs";
import { cpus, release } from "node:os";
import { join } from "node:path";

const cli = "build/botnames";
const site = "build/site";
const wasmPath = join(site, "botnames.wasm");
const cliRuns = 30;
const warmupRolls = 1_000;
const batches = 7;
const rollsPerBatch = 5_000;
const decoder = new TextDecoder("utf-8", { fatal: true });
const nameKey = name => name.toLowerCase().replace(/\s+/gu, " ").trim();
const readJson = file => JSON.parse(readFileSync(file, "utf8"));

function measure(operation) {
  const start = performance.now();
  const result = operation();
  return { result, milliseconds: performance.now() - start };
}

function requireNames(names, label, belongs) {
  if (!Array.isArray(names) || names.length !== 5 ||
      names.some(name => typeof name !== "string" || !name.trim() || name !== name.trim()) ||
      new Set(names.map(nameKey)).size !== 5 || !belongs(names)) {
    throw new Error(`Incorrect output for ${label}: expected five distinct names in the intended pool.`);
  }
}

function cliSamples(cue, belongs) {
  const times = Array.from({ length: cliRuns }, () => {
    const { result, milliseconds } = measure(() => execFileSync(cli, [cue], {
      timeout: 10_000, maxBuffer: 16_384, stdio: ["ignore", "pipe", "pipe"],
    }));
    const text = decoder.decode(result);
    if (!text.endsWith("\n")) throw new Error(`CLI output for ${cue} is missing its final newline.`);
    requireNames(text.slice(0, -1).split("\n"), `CLI ${cue}`, belongs);
    return milliseconds;
  }).sort((a, b) => a - b);
  return { p50: times[Math.ceil(times.length * 0.5) - 1], p95: times[Math.ceil(times.length * 0.95) - 1] };
}

function wasmSamples(label, roll, belongs) {
  for (let index = 0; index < warmupRolls; index++) requireNames(roll(index), label, belongs);
  const means = Array.from({ length: batches }, () => {
    const output = new Array(rollsPerBatch);
    const { milliseconds } = measure(() => {
      for (let index = 0; index < rollsPerBatch; index++) output[index] = roll(index);
    });
    for (const names of output) requireNames(names, label, belongs);
    return milliseconds * 1_000 / rollsPerBatch;
  }).sort((a, b) => a - b);
  return { min: means[0], median: means[Math.floor(means.length / 2)], max: means.at(-1) };
}

function byteSize(file) {
  const metadata = statSync(file);
  if (!metadata.isFile() || !metadata.size) throw new Error(`Missing or empty build artifact: ${file}`);
  return metadata.size;
}

function siteBytes(directory) {
  return readdirSync(directory, { withFileTypes: true }).reduce((bytes, entry) => {
    const location = join(directory, entry.name);
    return bytes + (entry.isDirectory() ? siteBytes(location) : byteSize(location));
  }, 0);
}

async function report() {
  const artifactBytes = { cli: byteSize(cli), wasm: byteSize(wasmPath), site: siteBytes(site) };
  byteSize(join(site, "index.html"));
  const bytes = readFileSync(wasmPath);
  const { loadGenerator } = await import("../build/site/generator.mjs");
  const deploy = readJson("data/techbro-names.json").cues.deploy;
  const curated = new Set(deploy.curated.map(({ name }) => name));
  const sound = new Set(deploy.sound?.map(({ name }) => name));
  const isDeploy = names => names.slice(0, 3).every(name => curated.has(name)) &&
    names[3].includes("Deploy") && !curated.has(names[3]) &&
    (sound.size ? sound.has(names[4]) : names[4].includes("Deploy") && !curated.has(names[4]));
  const isQuasar = names => names.every(name => name.includes("Quasar"));
  const food = new Set(readJson("data/food-names.json").general);
  const cryptids = new Set(readJson("data/cryptid-names.json").general);
  const { adjectives, surnames, excluded_pairs } = readJson("data/resource-names.json");
  const resources = new Set(adjectives.flatMap(adjective => surnames.map(surname => `${adjective}_${surname}`)));
  for (const excluded of excluded_pairs) resources.delete(excluded);
  const { roboticsTraits, roboticsSurnames } = await import("../tests/robotics-fixtures.mjs");
  const isRobotics = names => {
    const pairs = names.map(name => name.split(" "));
    return pairs.every(([trait, surname, ...extra]) => !extra.length &&
      roboticsTraits.includes(trait) && roboticsSurnames.includes(surname)) &&
      new Set(pairs.map(([trait]) => trait)).size === 5 &&
      new Set(pairs.map(([, surname]) => surname)).size === 5;
  };

  const cliSpawnToExitMs = { deploy: cliSamples("deploy", isDeploy), quasar: cliSamples("quasar", isQuasar) };
  const setupStart = performance.now();
  const wasm = await loadGenerator(bytes);
  const wasmSetupMs = performance.now() - setupStart;
  const workloads = [
    ["TechBro deploy", index => wasm.names("deploy", index, index % 16), isDeploy],
    ["TechBro quasar", index => wasm.names("quasar", index, index % 16), isQuasar],
    ["Robotics surprise", index => wasm.robotics("surprise", index, index % 16), isRobotics],
    ["Food general", index => wasm.food("", index, index % 16), names => names.every(name => food.has(name))],
    ["Cryptids general", index => wasm.cryptids(index, index % 16), names => names.every(name => cryptids.has(name))],
    ["Resource", index => wasm.resource(index, index % 16), names => names.every(name => resources.has(name))],
  ];
  const warmedWasmBatchMeanUs = Object.fromEntries(workloads.map(([label, roll, belongs]) =>
    [label, wasmSamples(label, roll, belongs)]));

  return {
    revision: execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim(),
    prBase: process.env.PERFORMANCE_PR_BASE || null,
    prHead: process.env.PERFORMANCE_PR_HEAD || null,
    platform: process.platform, architecture: process.arch, osRelease: release(),
    cpu: cpus()[0]?.model || "unknown",
    blood: execFileSync(process.argv[2] || "blood", ["--version"], { encoding: "utf8" }).trim(),
    node: process.version,
    samples: { cliRuns, warmupRolls, batches, rollsPerBatch },
    artifactBytes, cliSpawnToExitMs, wasmSetupMs, warmedWasmBatchMeanUs,
  };
}

function summary(result) {
  const value = number => number.toFixed(3);
  return [
    "## Bot Names performance",
    "",
    `Checked \`${result.revision}\` on ${result.platform}/${result.architecture} (${result.cpu}), ${result.blood}, Node ${result.node}.`,
    `Artifact bytes: CLI ${result.artifactBytes.cli}, Wasm ${result.artifactBytes.wasm}, full site ${result.artifactBytes.site}.`,
    "",
    `CLI spawn to exit (${cliRuns} fresh processes per cue):`,
    ...Object.entries(result.cliSpawnToExitMs).map(([cue, { p50, p95 }]) =>
      `- ${cue}: p50 ${value(p50)} ms, p95 ${value(p95)} ms`),
    "",
    `Wasm setup: ${value(result.wasmSetupMs)} ms. Warm means per roll after ${warmupRolls} warmups and ${batches} × ${rollsPerBatch} measured rolls per workload:`,
    ...Object.entries(result.warmedWasmBatchMeanUs).map(([label, { min, median, max }]) =>
      `- ${label}: median ${value(median)} µs, range ${value(min)}–${value(max)} µs`),
    "",
    "Timings are informational. Each workload checks its generated names.",
    "",
  ].join("\n");
}

try {
  const result = await report();
  console.log(JSON.stringify(result, null, 2));
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary(result));
} catch (error) {
  console.error(`Performance check failed: ${error.message}`);
  process.exitCode = 1;
}
