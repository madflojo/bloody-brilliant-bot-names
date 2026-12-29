import { existsSync, readFileSync, writeFileSync } from "node:fs";

// Leave room for four LF separators in the 1,024-byte, five-name result.
const maxNameBytes = 204;
const [mode] = process.argv.slice(2);
if (process.argv.length !== 3 || !["--check", "--write"].includes(mode)) {
  console.error("Usage: node scripts/project-techbro-names.mjs --check|--write");
  process.exit(2);
}

function literal(value) {
  return JSON.stringify(value).replaceAll("$", () => "$$");
}

const { sources, aliases, cues, keywords = {} } = JSON.parse(readFileSync("data/techbro-names.json", "utf8"));
const cueKey = /^[a-z][a-z0-9]*$/;
const namesSeen = new Set();
const branches = { curated: [], sound: [] };
const aliasesByCue = new Map();
for (const [alias, cue] of Object.entries(aliases).sort()) {
  if (!cueKey.test(alias) || Object.hasOwn(cues, alias) || !Object.hasOwn(cues, cue)) {
    throw new Error(`Invalid alias: ${alias} -> ${cue}.`);
  }
  const list = aliasesByCue.get(cue) ?? [];
  list.push(alias);
  aliasesByCue.set(cue, list);
}

for (const cue of Object.keys(cues).sort()) {
  const roles = Object.entries(cues[cue]);
  if (!cueKey.test(cue) || !roles.length) throw new Error(`Invalid cue: ${cue}.`);
  const pattern = [cue, ...(aliasesByCue.get(cue) ?? [])].map(literal).join(" | ");
  for (const [role, pool] of roles) {
    if (!Object.hasOwn(branches, role) || !Array.isArray(pool) || !pool.length) {
      throw new Error(`Invalid ${role} pool for ${cue}.`);
    }
    const names = pool.map(({ name, source }) => {
      if (typeof name !== "string" || !name || name.trim() !== name ||
          /[\p{Cc}\p{Cs}\p{Zl}\p{Zp}]/u.test(name) || Buffer.byteLength(name) > maxNameBytes) {
        throw new Error(`Invalid name for ${cue}.`);
      }
      if (typeof source !== "string" || !Object.hasOwn(sources, source)) {
        throw new Error(`Unknown source for ${cue}: ${source}.`);
      }
      const key = name.toLowerCase().replace(/\s+/gu, " ");
      if (namesSeen.has(key)) throw new Error(`Duplicate name for ${cue}: ${name}`);
      namesSeen.add(key);
      return literal(name);
    });
    branches[role].push(`        ${pattern} => [${names.join(", ")}]`);
  }
}

const functions = Object.entries(branches).map(([role, rows]) => `priv fn ${role}_names(word: str) -> Vec<str> {
    match word {
${rows.join("\n")}
        _ => []
    }
}
`);
const code = `// Generated from data/techbro-names.json by scripts/project-techbro-names.mjs.
namespace botnames

${functions.join("\n")}`;

for (const [cue, terms] of Object.entries(keywords)) {
  if (!Object.hasOwn(cues, cue) || !Array.isArray(terms) || terms.length === 0 ||
      terms.some(term => typeof term !== "string" || !term || term.trim() !== term ||
        /[\p{Cc}\p{Cs}\p{Zl}\p{Zp}]/u.test(term) || Buffer.byteLength(term) > 64)) {
    throw new Error(`Invalid search keywords for ${cue}.`);
  }
}
const index = Object.fromEntries([...Object.keys(cues), ...Object.keys(aliases)].sort().map(cue =>
  [cue, keywords[cue] ?? []],
));

for (const [output, contents] of [
  ["src/themes/techbro_catalog.blood", code],
  ["web/techbro-cues.json", JSON.stringify(index, null, 2) + "\n"],
]) {
  if (mode === "--write") {
    writeFileSync(output, contents);
  } else if (!existsSync(output) || readFileSync(output, "utf8") !== contents) {
    console.error(`TechBro name projection is stale: ${output}. Run make update-techbro-names.`);
    process.exitCode = 1;
  }
}
