import { existsSync, readFileSync, writeFileSync } from "node:fs";

const [mode] = process.argv.slice(2);
if (process.argv.length !== 3 || !["--check", "--write"].includes(mode)) {
  console.error("Usage: node scripts/project-food-names.mjs --check|--write");
  process.exit(2);
}

const { general, cues, styles } = JSON.parse(readFileSync("data/food-names.json", "utf8"));

function validatePool(names, minimum, label) {
  if (!Array.isArray(names) || names.length < minimum) {
    throw new Error(`Food ${label} needs at least ${minimum} reviewed names.`);
  }
  const seen = new Set();
  for (const name of names) {
    // Five names and four LF separators must fit the 1,024-byte Wasm result.
    if (typeof name !== "string" || !name || name.trim() !== name ||
        /[\p{Cc}\p{Cs}\p{Zl}\p{Zp}]/u.test(name) || Buffer.byteLength(name) > 204) {
      throw new Error(`Invalid Food name for ${label}: ${name}`);
    }
    const key = name.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "");
    if (!key || seen.has(key)) throw new Error(`Duplicate Food name for ${label}: ${name}`);
    seen.add(key);
  }
}

function bloodLiteral(value) {
  return JSON.stringify(value).replaceAll("$", () => "$$");
}

validatePool(general, 100, "general pool");
validatePool(styles?.simple, 25, "Simple pool");
validatePool(styles?.puns, 25, "Puns pool");
for (const name of styles.simple) {
  if (!/^\p{L}+$/u.test(name)) throw new Error(`Food Simple pool name must be one word: ${name}`);
}
for (const name of styles.puns) {
  if (!general.includes(name)) throw new Error(`Food Puns pool name must also be in Mixed: ${name}`);
}
const cueNames = Object.keys(cues).sort();
const branches = cueNames.map(cue => {
  if (!/^[a-z][a-z0-9]*$/.test(cue) || cue.length > 64) throw new Error(`Invalid Food cue: ${cue}`);
  const pool = cues[cue];
  validatePool(pool, 10, cue);
  return `        ${bloodLiteral(cue)} => [${pool.map(bloodLiteral).join(", ")}]`;
});
const renderPool = names => names.map(name => `        ${bloodLiteral(name)}`).join(",\n");
const code = `// Generated from data/food-names.json by scripts/project-food-names.mjs.
namespace botnames

priv fn food_general_names() -> Vec<str> {
    [
${renderPool(general)}
    ]
}

priv fn food_simple_names() -> Vec<str> {
    [
${renderPool(styles.simple)}
    ]
}

priv fn food_pun_names() -> Vec<str> {
    [
${renderPool(styles.puns)}
    ]
}

priv fn food_cue_names(word: str) -> Vec<str> {
    match word {
${branches.join("\n")}
        _ => []
    }
}
`;

for (const [path, contents] of [
  ["src/themes/food_catalog.blood", code],
  ["web/food-cues.json", JSON.stringify(cueNames, null, 2) + "\n"],
]) {
  if (mode === "--write") {
    writeFileSync(path, contents);
  } else if (!existsSync(path) || readFileSync(path, "utf8") !== contents) {
    console.error(`Food name projection is stale: ${path}. Run make update-food-names.`);
    process.exitCode = 1;
  }
}
