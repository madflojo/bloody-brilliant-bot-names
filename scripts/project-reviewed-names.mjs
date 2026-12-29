import { existsSync, readFileSync, writeFileSync } from "node:fs";

const output = "reviewed_names.blood";
// Leave room for four LF separators in the 1,024-byte, five-name result.
const maxNameBytes = 204;
const [mode] = process.argv.slice(2);
if (process.argv.length !== 3 || !["--check", "--write"].includes(mode)) {
  console.error("Usage: node scripts/project-reviewed-names.mjs --check|--write");
  process.exit(2);
}

function literal(value) {
  return JSON.stringify(value).replaceAll("$", () => "$$");
}

const { pools } = JSON.parse(readFileSync("docs/techbro-name-shortlist.json", "utf8"));
const branches = [];
const keys = new Set();
for (const cue of Object.keys(pools).sort()) {
  const names = pools[cue];
  if (!/^[a-z]+$/.test(cue) || !Array.isArray(names) || !names.length) {
    throw new Error(`Invalid reviewed pool for ${cue}.`);
  }
  for (const name of names) {
    if (typeof name !== "string" || !name || name.trim() !== name ||
        /[\p{Cc}\p{Cs}\p{Zl}\p{Zp}]/u.test(name) || Buffer.byteLength(name) > maxNameBytes) {
      throw new Error(`Invalid reviewed name for ${cue}.`);
    }
    const key = name.toLowerCase().replace(/\s+/gu, " ");
    if (keys.has(key)) throw new Error(`Duplicate reviewed name for ${cue}: ${name}`);
    keys.add(key);
  }
  branches.push(`        ${literal(cue)} => [${names.map(literal).join(", ")}]`);
}

const code = `// Generated from docs/techbro-name-shortlist.json by scripts/project-reviewed-names.mjs.
namespace botnames

priv fn reviewed_names(word: str) -> Vec<str> {
    match word {
${branches.join("\n")}
        _ => []
    }
}
`;

if (mode === "--write") {
  writeFileSync(output, code);
} else if (!existsSync(output) || readFileSync(output, "utf8") !== code) {
  console.error("Reviewed name projection is stale. Run make update-reviewed-names.");
  process.exitCode = 1;
}
