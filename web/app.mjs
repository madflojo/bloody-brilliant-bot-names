const form = document.querySelector("#naming");
const controls = document.querySelector("#controls");
const theme = document.querySelector("#theme");
const trait = document.querySelector("#bot-trait");
const jobs = document.querySelector("#job-controls");
const traits = document.querySelector("#trait-controls");
const input = document.querySelector("#job-word");
const jobLabel = document.querySelector("#job-label");
const example = document.querySelector("#example");
const foodStyles = document.querySelector("#food-style-controls");
const foodStyle = document.querySelector("#food-style");
const styleIds = { mixed: 0, simple: 1, puns: 2 };
const styleLabels = ["Mixed", "Simple", "Puns"];
const browse = document.querySelector("#browse-cues");
const available = document.querySelector("#available-cues");
const useCue = document.querySelector("#use-cue");
const picker = document.querySelector("#cue-picker");
const choices = document.querySelector("#cue-choices");
const rollAnyway = document.querySelector("#roll-anyway");
const reroll = document.querySelector("#reroll");
const status = document.querySelector("#status");
const starter = document.querySelector("#starter");
const rollExample = document.querySelector("#roll-example");
const results = document.querySelector("#results");
const heading = document.querySelector("#result-word");
const list = document.querySelector("#result-names");
let generator;
let lastRoll;
let techbroCues;
let foodCues;
let cryptidCues;
let pendingFallback;

function clearPicker() {
  pendingFallback = undefined;
  rollAnyway.hidden = true;
  picker.hidden = true;
  choices.replaceChildren();
}

function indexFor(selectedTheme) {
  if (selectedTheme === "cryptids") return cryptidCues;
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
  if (theme.value !== "techbro") return [];
  return ["diagnose", "cache", "deploy"].filter(cue => Object.hasOwn(cueIndex, cue));
}

function updateFoodStyle() {
  const food = theme.value === "food";
  foodStyles.hidden = !food;
  foodStyle.disabled = !food || Boolean(input.value.trim());
  if (food) example.textContent = "Try triage or leave the job blank to choose a style.";
}

function chooseCue(cue) {
  input.value = cue;
  updateFoodStyle();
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
  starter.hidden = false;
  list.replaceChildren();
}

function loadError() {
  clearPicker();
  clearResults();
  generator = undefined;
  controls.disabled = true;
  rollExample.hidden = true;
  status.textContent = "The name generator could not start. Reload the page to try again.";
}

function showRoll(selectedTheme, word, seed, roll, style = 0) {
  clearPicker();
  try {
    const entropy = seed ?? crypto.getRandomValues(new Uint32Array(1))[0];
    const robotics = selectedTheme === "robotics";
    const food = selectedTheme === "food";
    const cryptids = selectedTheme === "cryptids";
    const resource = selectedTheme === "resource";
    const draw = robotics ? generator.robotics : food ? generator.food : generator.names;
    const names = resource ? generator.resource(entropy, roll) :
      cryptids ? generator.cryptids(entropy, roll, word) : draw(word, entropy, roll, style);
    const field = robotics ? trait : input;
    if (!names) {
      if (resource) throw new Error("Resource generator returned no names");
      clearResults();
      field.setAttribute("aria-invalid", "true");
      status.textContent = robotics ? "Choose a bot trait or Surprise me." :
        `Enter one job word with letters and optional digits 0–9, up to ${generator.limit} UTF-8 bytes.`;
      field.focus();
      return;
    }

    lastRoll = { theme: selectedTheme, word, seed: entropy, roll, style };
    reroll.disabled = false;
    if (!resource) field.removeAttribute("aria-invalid");
    const selection = robotics && [...trait.options].find(option => option.value === word).textContent;
    const cue = food || cryptids ? generator.normalizeJob(word) : null;
    const matchedCue = cue && Object.hasOwn(indexFor(selectedTheme), cue);
    const themeHeading = cryptids ? "Polite Monsters & Cryptids names" : "Food & Beverage names";
    heading.textContent = resource ? "Resource names" : robotics ? `Robotics names for ${selection}` :
      matchedCue ? `${themeHeading} for ${cue}` :
      food ? `${themeHeading} · ${styleLabels[style]}` : cryptids ? themeHeading :
      `Names for ${word.trim()}`;
    list.replaceChildren(...names.map(name => {
      const entry = document.createElement("li");
      entry.textContent = name;
      return entry;
    }));
    starter.hidden = true;
    results.hidden = false;
    const announcement = document.createElement("span");
    announcement.className = "visually-hidden";
    const context = selectedTheme === "techbro" ? `TechBro Rap. ${heading.textContent}` : heading.textContent;
    announcement.textContent = ` ${context}. ${names.join(". ")}.`;
    const poolKind = cryptids ? "Cryptids" : "food";
    const notice = cue && !matchedCue ?
      `No ${poolKind} names for that job. Using the general ${poolKind} pool${food ? " (Mixed)" : ""}. Five names ready.` :
      "Five names ready.";
    status.replaceChildren(notice, announcement);
    const firstName = list.firstElementChild;
    if (firstName.getBoundingClientRect().bottom > window.innerHeight) {
      firstName.scrollIntoView({ block: "nearest", inline: "nearest" });
    }
  } catch {
    loadError();
  }
}

form.addEventListener("submit", event => {
  event.preventDefault();
  if (!generator) return;
  if (theme.value === "resource") {
    showRoll("resource", "", undefined, 0);
    return;
  }
  if (theme.value === "robotics") {
    showRoll("robotics", trait.value, undefined, 0);
    return;
  }

  const word = input.value;
  if (theme.value === "food" || theme.value === "cryptids") {
    const style = theme.value === "food" && !word.trim() ? styleIds[foodStyle.value] : 0;
    showRoll(theme.value, word, undefined, 0, style);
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
  updateFoodStyle();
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
  const { theme: committedTheme, word, seed, roll, style } = lastRoll;
  showRoll(committedTheme, word, seed, (roll + 1) >>> 0, style);
});

function updateTheme() {
  clearPicker();
  clearResults();
  const robotics = theme.value === "robotics";
  const optionalJob = theme.value === "food" || theme.value === "cryptids";
  jobs.hidden = robotics || theme.value === "resource";
  browse.hidden = jobs.hidden;
  browse.open = false;
  traits.hidden = !robotics;
  input.removeAttribute("aria-invalid");
  trait.removeAttribute("aria-invalid");
  jobLabel.textContent = optionalJob ? "Job word (optional)" : "Job word";
  example.textContent = optionalJob ? "Try triage or leave it blank for a mixed roll." :
    "Try diff or cache, or search for a cue such as CI doctor.";
  updateFoodStyle();
  if (!jobs.hidden) showAvailableCues();
  status.textContent = `${theme.selectedOptions[0].textContent} ready.`;
}

theme.addEventListener("change", updateTheme);

rollExample.addEventListener("click", () => {
  if (!generator) return;
  theme.value = "robotics";
  trait.value = "sleepy";
  updateTheme();
  showRoll(theme.value, trait.value, undefined, 0);
  if (!results.hidden) heading.focus();
});

status.textContent = "Loading the name generator…";
try {
  const { loadGenerator } = await import("./generator.mjs");
  const [response, techbroIndex, foodIndex, cryptidIndex] = await Promise.all([
    fetch("./botnames.wasm"), fetch("./techbro-cues.json"), fetch("./food-cues.json"), fetch("./cryptid-cues.json"),
  ]);
  if ([response, techbroIndex, foodIndex, cryptidIndex].some(asset => !asset.ok)) {
    throw new Error("Generator asset is unavailable");
  }
  techbroCues = await techbroIndex.json();
  foodCues = Object.fromEntries((await foodIndex.json()).map(cue => [cue, []]));
  cryptidCues = Object.fromEntries((await cryptidIndex.json()).map(cue => [cue, []]));
  generator = await loadGenerator(await response.arrayBuffer());
  updateTheme();
  controls.disabled = false;
  rollExample.hidden = false;
  status.textContent = "Generator ready.";
} catch {
  loadError();
}
