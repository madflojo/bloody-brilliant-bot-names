import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";

const [mode] = process.argv.slice(2);
if (process.argv.length !== 3 || !["--check", "--write"].includes(mode)) {
  console.error("Usage: node scripts/project-job-cues.mjs --check|--write");
  process.exit(2);
}

function reviewed(file) {
  return JSON.parse(readFileSync(`data/${file}-names.json`, "utf8"));
}

const techbro = reviewed("techbro");
const themes = {
  techbro: Object.keys(techbro.cues).sort(),
  robotics: [],
  food: Object.keys(reviewed("food").cues).sort(),
  cryptids: Object.keys(reviewed("cryptid").cues).sort(),
  resource: [],
};
const jobs = [...new Set(Object.values(themes).flat())].sort().map(cue => ({
  cue,
  aliases: Object.keys(techbro.aliases).filter(alias => techbro.aliases[alias] === cue).sort()
    .map(alias => ({ cue: alias, themes: ["techbro"] })),
  hints: techbro.keywords[cue] ?? [],
}));
const vocabulary = { themes, jobs };
const revision = createHash("sha256").update(JSON.stringify(vocabulary)).digest().readUInt32BE();
const catalog = { version: 1, revision, ...vocabulary };
const json = `{
  "version": ${catalog.version},
  "revision": ${revision},
  "themes": ${JSON.stringify(themes)},
  "jobs": [
    ${jobs.map(job => JSON.stringify(job)).join(",\n    ")}
  ]
}
`;
const quoted = value => JSON.stringify(value).replaceAll("$", () => "$$");
const aliases = Object.entries(techbro.aliases).sort().map(([alias, cue]) =>
  `            ${quoted(alias)} => ${quoted(cue)}`,
);

const source = `// Generated from the reviewed theme catalogs by scripts/project-job-cues.mjs.
namespace botnames

pub const CUE_CATALOG_REVISION: u32 = ${revision}

/// The same versioned job catalog emitted by the CLI and published with the site.
pub fn cue_catalog() -> str {
    ${quoted(JSON.stringify(catalog))}
}

priv fn theme_jobs(theme: str) -> Vec<str> {
    match theme {
${Object.entries(themes).map(([theme, cues]) =>
  `        ${quoted(theme)} => [${cues.map(quoted).join(", ")}]`).join("\n")}
        _ => []
    }
}

priv fn resolve_job_alias(theme: str, job: str) -> str {
    if theme != "techbro" { return job.clone() }
    match job {
${aliases.join("\n")}
        _ => job.clone()
    }
}
`;

for (const [file, contents] of [
  ["src/job_catalog.blood", source],
  ["web/job-cues.json", json],
]) {
  if (mode === "--write") {
    writeFileSync(file, contents);
  } else if (!existsSync(file) || readFileSync(file, "utf8") !== contents) {
    console.error(`Stale job cue catalog: ${file}. Run make update-job-cues.`);
    process.exitCode = 1;
  }
}
