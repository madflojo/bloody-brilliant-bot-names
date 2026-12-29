const form = document.querySelector("#naming");
const controls = document.querySelector("#controls");
const theme = document.querySelector("#theme");
const trait = document.querySelector("#bot-trait");
const jobs = document.querySelector("#job-controls");
const traits = document.querySelector("#trait-controls");
const input = document.querySelector("#job-word");
const browse = document.querySelector("#browse-cues");
const available = document.querySelector("#available-cues");
const useCue = document.querySelector("#use-cue");
const picker = document.querySelector("#cue-picker");
const choices = document.querySelector("#cue-choices");
const rollAnyway = document.querySelector("#roll-anyway");
const reroll = document.querySelector("#reroll");
const status = document.querySelector("#status");
const results = document.querySelector("#results");
const heading = document.querySelector("#result-word");
const list = document.querySelector("#result-names");
let generator;
let lastRoll;
let cueIndex;
let pendingFallback;

function clearPicker() {
  pendingFallback = undefined;
  rollAnyway.hidden = true;
  picker.hidden = true;
  choices.replaceChildren();
}

function suggestions(query) {
  const text = query.slice(0, generator.limit).trim().toLowerCase();
  const tokens = text.split(/\s+/u);
  const matches = Object.entries(cueIndex).filter(([cue, terms]) => {
    const searchable = [cue, ...terms].join(" ").toLowerCase();
    return tokens.every(token => searchable.includes(token));
  });
  matches.sort(([left], [right]) => Number(right.startsWith(text)) - Number(left.startsWith(text)));
  return (matches.length ? matches.map(([cue]) => cue) :
    ["diagnose", "cache", "deploy"].filter(cue => Object.hasOwn(cueIndex, cue))).slice(0, 5);
}

function chooseCue(cue) {
  input.value = cue;
  input.focus();
  browse.open = false;
  showRoll("techbro", cue, undefined, 0);
}

function renderPicker(query, fallback) {
  clearPicker();
  const matches = suggestions(query);
  for (const cue of matches) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = cue;
    button.addEventListener("click", () => chooseCue(cue));
    choices.append(button);
  }
  pendingFallback = fallback;
  rollAnyway.hidden = !fallback;
  picker.hidden = !matches.length && !fallback;
  return matches;
}

function clearResults() {
  lastRoll = undefined;
  reroll.disabled = true;
  results.hidden = true;
  list.replaceChildren();
}

function loadError() {
  clearPicker();
  clearResults();
  generator = undefined;
  controls.disabled = true;
  status.textContent = "The name generator could not start. Reload the page to try again.";
}

function showRoll(selectedTheme, word, seed, roll) {
  clearPicker();
  try {
    const entropy = seed ?? crypto.getRandomValues(new Uint32Array(1))[0];
    const robotics = selectedTheme === "robotics";
    const names = robotics ? generator.robotics(word, entropy, roll) : generator.names(word, entropy, roll);
    const field = robotics ? trait : input;
    if (!names) {
      clearResults();
      field.setAttribute("aria-invalid", "true");
      status.textContent = robotics ? "Choose a bot trait or Surprise me." :
        `Enter one job word with letters and optional digits 0–9, up to ${generator.limit} UTF-8 bytes.`;
      field.focus();
      return;
    }

    lastRoll = { theme: selectedTheme, word, seed: entropy, roll };
    reroll.disabled = false;
    field.removeAttribute("aria-invalid");
    const selection = robotics && [...trait.options].find(option => option.value === word).textContent;
    heading.textContent = robotics ? `Robotics names for ${selection}` : `Names for ${word.trim()}`;
    list.replaceChildren(...names.map(name => {
      const entry = document.createElement("li");
      entry.textContent = name;
      return entry;
    }));
    results.hidden = false;
    const announcement = document.createElement("span");
    announcement.className = "visually-hidden";
    const context = robotics ? heading.textContent : `TechBro Rap. ${heading.textContent}`;
    announcement.textContent = ` ${context}. ${names.join(". ")}.`;
    status.replaceChildren("Five names ready.", announcement);
  } catch {
    loadError();
  }
}

form.addEventListener("submit", event => {
  event.preventDefault();
  if (!generator) return;
  if (theme.value === "robotics") {
    showRoll("robotics", trait.value, undefined, 0);
    return;
  }

  const word = input.value;
  const cue = generator.normalizeJob(word);
  if (cue && Object.hasOwn(cueIndex, cue)) {
    showRoll("techbro", word, undefined, 0);
  } else if (cue) {
    clearResults();
    const matches = renderPicker(word, word);
    input.removeAttribute("aria-invalid");
    const guidance = "No exact cue. Choose a suggestion or roll anyway.";
    status.textContent = matches.length ? `${guidance} Suggestions: ${matches.join(", ")}.` : guidance;
    input.focus();
  } else {
    showRoll("techbro", word, undefined, 0);
    if (word.trim()) {
      const matches = renderPicker(word);
      if (matches.length) status.textContent += ` Suggestions: ${matches.join(", ")}.`;
    }
  }
});

input.addEventListener("input", () => {
  if (!generator) return;
  const hadPicker = !picker.hidden;
  const word = input.value;
  const cue = generator.normalizeJob(word);
  input.removeAttribute("aria-invalid");
  if (word.trim() && !(cue && Object.hasOwn(cueIndex, cue))) {
    const matches = renderPicker(word);
    status.textContent = matches.length ? `Suggested job cues: ${matches.join(", ")}.` : "";
  } else {
    clearPicker();
    if (hadPicker) status.textContent = "";
  }
});

useCue.addEventListener("click", () => chooseCue(available.value));

rollAnyway.addEventListener("click", () => {
  if (!pendingFallback) return;
  const word = pendingFallback;
  input.focus();
  showRoll("techbro", word, undefined, 0);
});

reroll.addEventListener("click", () => {
  if (!lastRoll) return;
  const { theme: committedTheme, word, seed, roll } = lastRoll;
  showRoll(committedTheme, word, seed, (roll + 1) >>> 0);
});

theme.addEventListener("change", () => {
  clearPicker();
  clearResults();
  const robotics = theme.value === "robotics";
  jobs.hidden = robotics;
  browse.hidden = robotics;
  browse.open = false;
  traits.hidden = !robotics;
  input.removeAttribute("aria-invalid");
  trait.removeAttribute("aria-invalid");
  status.textContent = robotics ? "Robotics ready." : "TechBro Rap ready.";
});

status.textContent = "Loading the name generator…";
try {
  const { loadGenerator } = await import("./generator.mjs");
  const [response, indexResponse] = await Promise.all([
    fetch("./botnames.wasm"), fetch("./techbro-cues.json"),
  ]);
  if (!response.ok || !indexResponse.ok) throw new Error("Generator asset is unavailable");
  cueIndex = await indexResponse.json();
  available.replaceChildren(...Object.keys(cueIndex).map(cue => new Option(cue, cue)));
  generator = await loadGenerator(await response.arrayBuffer());
  controls.disabled = false;
  status.textContent = "Generator ready.";
} catch {
  loadError();
}
