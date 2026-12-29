import { readFile } from "node:fs/promises";

const { aliases, cues } = JSON.parse(
  await readFile(new URL("../data/techbro-names.json", import.meta.url), "utf8"),
);

export const canonicalCatalogWords = Object.keys(cues);
export const catalogWords = [...canonicalCatalogWords, ...Object.keys(aliases)];

export function namePools(word) {
  const { curated = [], sound = [] } = cues[aliases[word] ?? word] ?? {};
  return { curated: curated.map(entry => entry.name), sound: sound.map(entry => entry.name) };
}
