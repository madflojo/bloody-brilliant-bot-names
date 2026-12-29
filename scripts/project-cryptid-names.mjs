import { existsSync, readFileSync, writeFileSync } from "node:fs";

const [mode] = process.argv.slice(2);
if (process.argv.length !== 3 || !["--check", "--write"].includes(mode)) {
  console.error("Usage: node scripts/project-cryptid-names.mjs --check|--write");
  process.exit(2);
}

const source = "data/cryptid-names.json";
const data = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(readFileSync(source)));
if (!data || typeof data !== "object" || Object.keys(data).length !== 1 || !Object.hasOwn(data, "general")) {
  throw new Error("The Cryptids catalog must contain only a general pool.");
}
const { general } = data;
if (!Array.isArray(general) || general.length < 100) {
  throw new Error("The Cryptids general pool needs at least 100 reviewed names.");
}

const seen = new Set();
for (const name of general) {
  // Five names and four LF separators must fit the 1,024-byte Wasm result.
  if (typeof name !== "string" || !name || name.trim() !== name ||
      /[\p{Cc}\p{Cs}\p{Zl}\p{Zp}]/u.test(name) || Buffer.byteLength(name) > 204) {
    throw new Error(`Invalid name in the Cryptids catalog: ${name}`);
  }
  const key = name.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
  if (!key) throw new Error(`Invalid name in the Cryptids catalog: ${name}`);
  if (seen.has(key)) throw new Error(`Duplicate name in the Cryptids catalog: ${name}`);
  seen.add(key);
}

const literals = general.map(name => `        ${JSON.stringify(name).replaceAll("$", () => "$$")}`);
const code = `// Generated from ${source} by scripts/project-cryptid-names.mjs.
namespace botnames

priv fn cryptids_general_names() -> Vec<str> {
    [
${literals.join(",\n")}
    ]
}
`;
const path = "src/themes/cryptids_catalog.blood";
if (mode === "--write") {
  writeFileSync(path, code);
} else if (!existsSync(path) || readFileSync(path, "utf8") !== code) {
  console.error(`Cryptids name projection is stale: ${path}. Run make update-cryptid-names.`);
  process.exitCode = 1;
}
