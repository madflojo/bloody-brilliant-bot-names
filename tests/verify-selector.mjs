import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { namePools } from "./catalog.mjs";
import { loadGenerator } from "../build/site/generator.mjs";

const strides = [1, 3, 5, 7, 9, 11, 13, 15];
const patternCount = 16;
const maxU32 = 0xffffffff;
const cases = [
  ["cache", "Cache"], ["deploy", "Deploy"], ["access", "Access"], ["slice", "Slice"],
  ["network", "Network"], ["cache2", "Cache2"], ["é".repeat(32), "É" + "é".repeat(31)],
].map(([word, title]) => ({ word, title, ...namePools(word) }));

function lcm(left, right) {
  let a = left;
  let b = right;
  while (b) [a, b] = [b, a % b];
  return left / a * right;
}

function visit(start, stride) {
  return new Set(Array.from({ length: patternCount }, (_, offset) =>
    (start + offset * stride) % patternCount
  ));
}

function assertTraversal(start, stride) {
  assert.equal(visit(start, stride).size, patternCount, `start=${start}, stride=${stride}`);
}

function checkNames(names, { title, curated = [], sound = [] }, context, start) {
  assert.equal(names.length, 5, context);
  assert.equal(new Set(names.map(name => name.trim().toLowerCase().replace(/\s+/gu, " "))).size, 5, context);
  assert.ok(Buffer.byteLength(names.join("\n")) <= 1024, context);
  const count = Math.min(curated.length, 3);
  const curatedSlots = names.slice(0, count);
  assert.ok(curatedSlots.every(name => curated.includes(name)), context);
  if (start !== undefined) {
    assert.deepEqual(curatedSlots, Array.from({ length: count }, (_, index) =>
      curated[(start + index) % curated.length]
    ), context);
  }
  const generated = names.slice(count, sound.length ? 4 : 5);
  assert.ok(generated.every(name => name.includes(title) && !curated.includes(name) && !sound.includes(name)),
    `${context}: expected generated names before the optional fifth-slot sound-alike`);
  if (sound.length) {
    assert.ok(sound.includes(names[4]), context);
    if (start !== undefined) assert.equal(names[4], sound[start % sound.length], context);
  }
}

test("model traverses all 16 offsets from every start with every odd stride", () => {
  for (let start = 0; start < patternCount; start++) {
    for (const stride of strides) assertTraversal(start, stride);
  }
  assert.throws(() => assertTraversal(0, 0), /start=0, stride=0/);
  assert.throws(() => assertTraversal(0, 2), /start=0, stride=2/);
});

test("compiled Wasm satisfies the named cue policies for every entropy class", async () => {
  const wasm = await readFile("build/site/botnames.wasm");
  const generator = await loadGenerator(wasm);
  function check(fixture, seed, roll) {
    const { word } = fixture;
    const context = `${word}; seed=${seed}, roll=${roll}`;
    let names;
    assert.doesNotThrow(() => { names = generator.names(word, seed, roll); }, context);
    checkNames(names, fixture, context, seed + roll);
  }
  for (const fixture of cases) {
    const period = lcm(lcm(patternCount, fixture.curated.length || 1), fixture.sound.length || 1);
    // One seed per stride bucket, then consecutive start residues per seed.
    for (let bucket = 0; bucket < strides.length; bucket++) {
      for (let roll = 0; roll < period; roll++) check(fixture, bucket * patternCount, roll);
    }
    check(fixture, maxU32, maxU32);
    check(fixture, maxU32, 0);
  }
});

test("native CLI returns five unique, LF-terminated UTF-8 names for the same cues", () => {
  for (const fixture of cases) {
    const output = execFileSync("./build/botnames", [fixture.word]);
    const decoded = new TextDecoder("utf-8", { fatal: true }).decode(output);
    assert.ok(decoded.endsWith("\n"), fixture.word);
    checkNames(decoded.slice(0, -1).split("\n"), fixture, fixture.word);
  }
});
