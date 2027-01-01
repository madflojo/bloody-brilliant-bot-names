const encoder = new TextEncoder();
const decoder = new TextDecoder("utf-8", { fatal: true });
const suffixEntropyLength = 40;

export async function loadGenerator(source) {
  const { instance } = await WebAssembly.instantiate(source);
  const {
    memory, blood_alloc: allocate, __wasm_call_ctors: initialize,
    bot_input_limit: inputLimit, bot_output_limit: outputLimit, bot_generate: generate,
    bot_generate_robotics: generateRobotics, bot_generate_food: generateFood,
    bot_generate_food_style: generateFoodStyle,
    bot_generate_cryptids: generateCryptids, bot_normalize_job: normalizeJob,
    bot_generate_resource: generateResource,
    bot_cue_catalog_revision: cueCatalogRevision, bot_surprise_job: surpriseJob,
    bot_format_suffixes: formatSuffixes,
  } = instance.exports;

  initialize?.();
  const limit = inputLimit();
  const outputCapacity = outputLimit();
  const input = allocate(limit, 16) >>> 0;
  const output = allocate(outputCapacity, 16) >>> 0;
  if (!input || !output) throw new Error("Generator buffers could not be allocated");

  function readWith(operation, word, ...args) {
    const bytes = encoder.encode(word);
    if (bytes.length > limit) return null;
    new Uint8Array(memory.buffer, input, bytes.length).set(bytes);

    return readOutput(operation(input, bytes.length, output, outputCapacity, ...args));
  }

  function readOutput(length) {
    if (length === -1) return null;
    if (length <= 0 || length > outputCapacity) throw new Error("Invalid generator output length");
    return decoder.decode(new Uint8Array(memory.buffer, output, length));
  }

  function splitNames(text) {
    if (text === null) return null;
    const names = text.split("\n");
    if (names.length !== 5 || names.some(name => !name)) throw new Error("Invalid generator output");
    return names;
  }

  function namesWith(generateNames, word, seed, roll) {
    return splitNames(readWith(generateNames, word, seed, roll));
  }

  function food(word, seed, roll = 0, style = 0) {
    if (!style || word.trim()) return namesWith(generateFood, word, seed, roll);
    // The legacy export validates byte limits and Blood whitespace for a nonempty blank draft.
    if (word && readWith(generateFood, word, seed, roll) === null) return null;
    return splitNames(readOutput(generateFoodStyle(style, output, outputCapacity, seed, roll)));
  }

  function withSuffixes(names, entropy = crypto.getRandomValues(new Uint8Array(suffixEntropyLength))) {
    if (entropy.length !== suffixEntropyLength || names.length !== 5) {
      throw new Error("Invalid suffix input");
    }
    new Uint8Array(memory.buffer, input, entropy.length).set(entropy);
    const suffixes = splitNames(readOutput(formatSuffixes(input, entropy.length, output, outputCapacity)));
    if (!suffixes) throw new Error("Invalid suffix output");
    return names.map((name, index) => `${name}-${suffixes[index]}`);
  }

  return {
    limit,
    withSuffixes: formatSuffixes && withSuffixes,
    catalogRevision: cueCatalogRevision && (cueCatalogRevision() >>> 0),
    surpriseJob: surpriseJob && (seed => readOutput(surpriseJob(output, outputCapacity, seed))),
    normalizeJob: word => readWith(normalizeJob, word),
    names: (word, seed, roll = 0) => namesWith(generate, word, seed, roll),
    robotics: (trait, seed, roll = 0) => namesWith(generateRobotics, trait, seed, roll),
    food,
    cryptids: (seed, roll = 0, cue = "") => namesWith(generateCryptids, cue, seed, roll),
    resource: (seed, roll = 0) => splitNames(readOutput(generateResource(output, outputCapacity, seed, roll))),
  };
}
