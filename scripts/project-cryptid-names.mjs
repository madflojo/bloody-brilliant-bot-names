import { existsSync, readFileSync, writeFileSync } from "node:fs";

const [mode] = process.argv.slice(2);
if (process.argv.length !== 3 || !["--check", "--write"].includes(mode)) {
  console.error("Usage: node scripts/project-cryptid-names.mjs --check|--write");
  process.exit(2);
}

const source = "data/cryptid-names.json";
const data = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(readFileSync(source)));
if (!data || typeof data !== "object" || Object.keys(data).length !== 2 ||
    !Object.hasOwn(data, "general") || !Object.hasOwn(data, "cues") ||
    !data.cues || typeof data.cues !== "object" || Array.isArray(data.cues)) {
  throw new Error("The Cryptids catalog must contain a general pool and a cue object.");
}
const { general, cues } = data;

function validatePool(names, minimum, label) {
  if (!Array.isArray(names) || names.length < minimum) {
    throw new Error(`Cryptids ${label} needs at least ${minimum} reviewed names.`);
  }
  const seen = new Set();
  for (const name of names) {
    // Five names and four LF separators must fit the 1,024-byte Wasm result.
    if (typeof name !== "string" || !name || name.trim() !== name ||
        /[\p{Cc}\p{Cs}\p{Zl}\p{Zp}]/u.test(name) || Buffer.byteLength(name) > 204) {
      throw new Error(`Invalid name in Cryptids ${label}: ${name}`);
    }
    const key = name.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
    if (!key) throw new Error(`Invalid name in Cryptids ${label}: ${name}`);
    if (seen.has(key)) throw new Error(`Duplicate name in Cryptids ${label}: ${name}`);
    seen.add(key);
  }
}

function bloodLiteral(name) {
  return JSON.stringify(name).replaceAll("$", () => "$$");
}

validatePool(general, 100, "general pool");
const cueKeys = Object.keys(cues).sort();
const branches = cueKeys.map(cue => {
  if (!/^[a-z][a-z0-9]*$/.test(cue) || cue.length > 64) throw new Error(`Invalid Cryptids cue: ${cue}`);
  validatePool(cues[cue], 10, cue);
  return `        ${bloodLiteral(cue)} => [${cues[cue].map(bloodLiteral).join(", ")}]`;
});
const code = `// Generated from ${source} by scripts/project-cryptid-names.mjs.
namespace botnames

priv fn cryptids_general_names() -> Vec<str> {
    [
${general.map(name => `        ${bloodLiteral(name)}`).join(",\n")}
    ]
}

priv fn cryptids_cue_names(word: str) -> Vec<str> {
    match word {
${branches.join("\n")}
        _ => []
    }
}
`;
for (const [path, contents] of [
  ["src/themes/cryptids_catalog.blood", code],
  ["web/cryptid-cues.json", JSON.stringify(cueKeys, null, 2) + "\n"],
]) {
  if (mode === "--write") {
    writeFileSync(path, contents);
  } else if (!existsSync(path) || readFileSync(path, "utf8") !== contents) {
    console.error(`Cryptids name projection is stale: ${path}. Run make update-cryptid-names.`);
    process.exitCode = 1;
  }
}
