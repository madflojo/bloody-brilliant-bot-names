const form = document.querySelector("#naming");
const controls = document.querySelector("#controls");
const theme = document.querySelector("#theme");
const trait = document.querySelector("#bot-trait");
const jobs = document.querySelector("#job-controls");
const traits = document.querySelector("#trait-controls");
const input = document.querySelector("#job-word");
const jobLabel = document.querySelector("#job-label");
const example = document.querySelector("#example");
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
let techbroCues;
let foodCues;
let pendingFallback;

function clearPicker() {
  pendingFallback = undefined;
  rollAnyway.hidden = true;
  picker.hidden = true;
  choices.replaceChildren();
}

function indexFor(selectedTheme) {
  return selectedTheme === "food" ? foodCues : techbroCues;
}

function showAvailableCues() {
  const index = indexFor(theme.value);
  available.replaceChildren(...Object.keys(index).map(cue => new Option(cue, cue)));
}

function suggestions(query) {
  const cueIndex = indexFor(theme.value);
  const text = query.slice(0, generator.limit).trim().toLowerCase();
  const tokens = text.split(/\s+/u);
  const matches = Object.entries(cueIndex).filter(([cue, terms]) => {
    const searchable = [cue, ...terms].join(" ").toLowerCase();
    return tokens.every(token => searchable.includes(token));
  });
  matches.sort(([left], [right]) => Number(right.startsWith(text)) - Number(left.startsWith(text)));
  if (matches.length) return matches.slice(0, 5).map(([cue]) => cue);
  if (theme.value === "food") return [];
  return ["diagnose", "cache", "deploy"].filter(cue => Object.hasOwn(cueIndex, cue));
}

function chooseCue(cue) {
  input.value = cue;
  input.focus();
  browse.open = false;
  showRoll(theme.value, cue, undefined, 0);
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
    const food = selectedTheme === "food";
    const cryptids = selectedTheme === "cryptids";
    const draw = robotics ? generator.robotics : food ? generator.food : generator.names;
    const names = cryptids ? generator.cryptids(entropy, roll) : draw(word, entropy, roll);
    const field = cryptids ? null : robotics ? trait : input;
    if (!names) {
      if (!field) throw new Error("Cryptids generator returned no names");
      clearResults();
      field.setAttribute("aria-invalid", "true");
      status.textContent = robotics ? "Choose a bot trait or Surprise me." :
        `Enter one job word with letters and optional digits 0–9, up to ${generator.limit} UTF-8 bytes.`;
      field.focus();
      return;
    }

    lastRoll = { theme: selectedTheme, word, seed: entropy, roll };
    reroll.disabled = false;
    field?.removeAttribute("aria-invalid");
    const selection = robotics && [...trait.options].find(option => option.value === word).textContent;
    const foodCue = food ? generator.normalizeJob(word) : null;
    const matchedFoodCue = foodCue && Object.hasOwn(foodCues, foodCue);
    heading.textContent = cryptids ? "Polite Monsters & Cryptids names" :
      robotics ? `Robotics names for ${selection}` :
      food ? (matchedFoodCue ? `Food & Beverage names for ${foodCue}` : "Food & Beverage names") :
      `Names for ${word.trim()}`;
    list.replaceChildren(...names.map(name => {
      const entry = document.createElement("li");
      entry.textContent = name;
      return entry;
    }));
    results.hidden = false;
    const announcement = document.createElement("span");
    announcement.className = "visually-hidden";
    const context = selectedTheme === "techbro" ? `TechBro Rap. ${heading.textContent}` : heading.textContent;
    announcement.textContent = ` ${context}. ${names.join(". ")}.`;
    const notice = foodCue && !matchedFoodCue ?
      "No food names for that job. Using the general food pool. Five names ready." : "Five names ready.";
    status.replaceChildren(notice, announcement);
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

  if (theme.value === "cryptids") {
    showRoll("cryptids", "", undefined, 0);
    return;
  }

  const word = input.value;
  if (theme.value === "food") {
    showRoll("food", word, undefined, 0);
    return;
  }

  const cue = generator.normalizeJob(word);
  if (cue && Object.hasOwn(techbroCues, cue)) {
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
  if (word.trim() && !(cue && Object.hasOwn(indexFor(theme.value), cue))) {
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
  const food = theme.value === "food";
  const cryptids = theme.value === "cryptids";
  jobs.hidden = robotics || cryptids;
  browse.hidden = jobs.hidden;
  browse.open = false;
  traits.hidden = !robotics;
  input.removeAttribute("aria-invalid");
  trait.removeAttribute("aria-invalid");
  jobLabel.textContent = food ? "Job word (optional)" : "Job word";
  example.textContent = food ? "Try triage or leave it blank for a mixed roll." :
    "Try diff or cache, or search for a cue such as CI doctor.";
  if (!jobs.hidden) showAvailableCues();
  status.textContent = `${theme.selectedOptions[0].textContent} ready.`;
});

status.textContent = "Loading the name generator…";
try {
  const { loadGenerator } = await import("./generator.mjs");
  const [response, techbroIndex, foodIndex] = await Promise.all([
    fetch("./botnames.wasm"), fetch("./techbro-cues.json"), fetch("./food-cues.json"),
  ]);
  if (!response.ok || !techbroIndex.ok || !foodIndex.ok) throw new Error("Generator asset is unavailable");
  techbroCues = await techbroIndex.json();
  foodCues = Object.fromEntries((await foodIndex.json()).map(cue => [cue, []]));
  showAvailableCues();
  generator = await loadGenerator(await response.arrayBuffer());
  controls.disabled = false;
  status.textContent = "Generator ready.";
} catch {
  loadError();
}
