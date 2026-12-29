const encoder = new TextEncoder();
const decoder = new TextDecoder("utf-8", { fatal: true });

export async function loadGenerator(source) {
  const { instance } = await WebAssembly.instantiate(source);
  const {
    memory, blood_alloc: allocate, __wasm_call_ctors: initialize,
    bot_input_limit: inputLimit, bot_output_limit: outputLimit, bot_generate: generate,
    bot_generate_robotics: generateRobotics,
  } = instance.exports;

  initialize?.();
  const limit = inputLimit();
  const outputCapacity = outputLimit();
  const input = allocate(limit, 16) >>> 0;
  const output = allocate(outputCapacity, 16) >>> 0;
  if (!input || !output) throw new Error("Generator buffers could not be allocated");

  function namesWith(generateNames, word, seed, roll) {
    const bytes = encoder.encode(word);
    if (bytes.length > limit) return null;
    new Uint8Array(memory.buffer, input, bytes.length).set(bytes);

    const length = generateNames(input, bytes.length, output, outputCapacity, seed, roll);
    if (length === -1) return null;
    if (length <= 0 || length > outputCapacity) throw new Error("Invalid generator output length");
    const names = decoder.decode(new Uint8Array(memory.buffer, output, length)).split("\n");
    if (names.length !== 5 || names.some(name => !name)) throw new Error("Invalid generator output");
    return names;
  }

  return {
    limit,
    names: (word, seed, roll = 0) => namesWith(generate, word, seed, roll),
    robotics: (trait, seed, roll = 0) => namesWith(generateRobotics, trait, seed, roll),
  };
}
