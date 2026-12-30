import { existsSync, readFileSync, writeFileSync } from "node:fs";

const [mode] = process.argv.slice(2);
if (process.argv.length !== 3 || !["--check", "--write"].includes(mode)) {
  console.error("Usage: node scripts/project-resource-names.mjs --check|--write");
  process.exit(2);
}

const { adjectives, surnames, excluded_pairs: excluded } =
  JSON.parse(readFileSync("data/resource-names.json", "utf8"));

function validateWords(words, label) {
  if (!Array.isArray(words) || words.length !== 40 ||
      words.some(word => typeof word !== "string" || !/^[a-z]+$/.test(word))) {
    throw new Error(`Invalid Resource ${label}: expected 40 lowercase ASCII words.`);
  }
  if (new Set(words).size !== words.length) throw new Error(`Duplicate Resource ${label}.`);
}

validateWords(adjectives, "adjectives");
validateWords(surnames, "surnames");
if (!Array.isArray(excluded) || excluded.length !== 5 || new Set(excluded).size !== excluded.length) {
  throw new Error("Invalid Resource exclusions: expected five unique pairs.");
}
for (const pair of excluded) {
  const match = typeof pair === "string" && /^([a-z]+)_([a-z]+)$/.exec(pair);
  if (!match || !adjectives.includes(match[1]) || !surnames.includes(match[2])) {
    throw new Error(`Invalid Resource exclusion: ${pair}`);
  }
}

const longest = words => Math.max(...words.map(word => word.length));
if (5 * (longest(adjectives) + 1 + longest(surnames)) + 4 > 1024) {
  throw new Error("Resource names exceed the Wasm result capacity.");
}

const pools = { adjectives, surnames, exclusions: excluded };
const functions = Object.entries(pools).map(([label, words]) =>
  `priv fn resource_${label}() -> Vec<str> {
    [${words.map(word => JSON.stringify(word)).join(", ")}]
}`);
const code = "// Generated from data/resource-names.json by scripts/project-resource-names.mjs.\n" +
  `namespace botnames\n\n${functions.join("\n\n")}\n`;
const path = "src/themes/resource_catalog.blood";
if (mode === "--write") {
  writeFileSync(path, code);
} else if (!existsSync(path) || readFileSync(path, "utf8") !== code) {
  console.error(`Resource name projection is stale: ${path}. Run make update-resource-names.`);
  process.exitCode = 1;
}
