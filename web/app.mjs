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
const copyStatus = document.querySelector("#copy-status");
const results = document.querySelector("#results");
const heading = document.querySelector("#result-word");
const list = document.querySelector("#result-names");
let generator;
let lastRoll;
let techbroCues;
let foodCues;
let cryptidCues;
let pendingFallback;
let pendingCopy;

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
  showRoll({ theme: theme.value, word: cue });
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
  clearCopyStatus();
  list.replaceChildren();
}

function loadError() {
  clearPicker();
  clearResults();
  generator = undefined;
  controls.disabled = true;
  status.textContent = "The name generator could not start. Reload the page to try again.";
}

function clearCopyStatus() {
  pendingCopy = undefined;
  copyStatus.textContent = "";
}

async function copyName(label, button) {
  const name = label.textContent;
  const request = {};
  pendingCopy = request;
  copyStatus.textContent = "";
  try {
    await navigator.clipboard.writeText(name);
    if (pendingCopy === request) copyStatus.textContent = `Copied ${name}.`;
  } catch {
    if (pendingCopy !== request) return;
    copyStatus.textContent = "Couldn’t copy. Select the name to copy it.";
    if (document.activeElement !== button) return;
    label.focus();
    const range = document.createRange();
    range.selectNodeContents(label);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
  }
}

function nameRow(name) {
  const entry = document.createElement("li");
  const label = document.createElement("span");
  label.className = "result-name";
  label.tabIndex = -1;
  label.textContent = name;
  const copy = document.createElement("button");
  copy.type = "button";
  copy.textContent = "Copy";
  copy.setAttribute("aria-label", `Copy ${name}`);
  copy.addEventListener("click", () => copyName(label, copy));
  entry.append(label, copy);
  return entry;
}

function drawNames({ theme: selectedTheme, word, seed, roll, style }) {
  switch (selectedTheme) {
    case "resource": return generator.resource(seed, roll);
    case "robotics": return generator.robotics(word, seed, roll);
    case "food": return generator.food(word, seed, roll, style);
    case "cryptids": return generator.cryptids(seed, roll, word);
    default: return generator.names(word, seed, roll);
  }
}

function describeRoll({ theme: selectedTheme, word, style }) {
  const ready = "Five names ready.";
  switch (selectedTheme) {
    case "resource":
      return { title: "Resource names", notice: ready };
    case "robotics": {
      const selection = [...trait.options].find(option => option.value === word).textContent;
      return { title: `Robotics names for ${selection}`, notice: ready };
    }
    case "food":
    case "cryptids": {
      const food = selectedTheme === "food";
      const pool = food ? "food" : "Cryptids";
      const title = food ? "Food & Beverage names" : "Polite Monsters & Cryptids names";
      const cue = generator.normalizeJob(word);
      if (cue && Object.hasOwn(indexFor(selectedTheme), cue)) {
        return { title: `${title} for ${cue}`, notice: ready };
      }
      return {
        title: food ? `${title} · ${styleLabels[style]}` : title,
        notice: cue ? `No ${pool} names for that job. Using the general ${pool} pool${food ? " (Mixed)" : ""}. ${ready}` : ready,
      };
    }
    default:
      return { title: `Names for ${word.trim()}`, notice: ready };
  }
}

function showRoll({ theme: selectedTheme, word = "", seed, roll = 0, style = 0 }, { scroll = true } = {}) {
  clearPicker();
  try {
    const request = { theme: selectedTheme, word, seed: seed ?? crypto.getRandomValues(new Uint32Array(1))[0], roll, style };
    const names = drawNames(request);
    const robotics = selectedTheme === "robotics";
    const resource = selectedTheme === "resource";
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

    lastRoll = request;
    reroll.disabled = false;
    if (!resource) field.removeAttribute("aria-invalid");
    const { title, notice } = describeRoll(request);
    heading.textContent = title;
    clearCopyStatus();
    list.replaceChildren(...names.map(nameRow));
    results.hidden = false;
    const announcement = document.createElement("span");
    announcement.className = "visually-hidden";
    const context = selectedTheme === "techbro" ? `TechBro Rap. ${title}` : title;
    announcement.textContent = ` ${context}. ${names.join(". ")}.`;
    status.replaceChildren(notice, announcement);
    const firstName = list.firstElementChild;
    if (scroll && (firstName.getBoundingClientRect().top < 0 || firstName.getBoundingClientRect().bottom > window.innerHeight)) {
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
    showRoll({ theme: "resource" });
    return;
  }
  if (theme.value === "robotics") {
    showRoll({ theme: "robotics", word: trait.value });
    return;
  }

  const word = input.value;
  if (theme.value === "food" || theme.value === "cryptids") {
    const style = theme.value === "food" && !word.trim() ? styleIds[foodStyle.value] : 0;
    showRoll({ theme: theme.value, word, style });
    return;
  }

  const cue = generator.normalizeJob(word);
  if (cue && Object.hasOwn(techbroCues, cue)) {
    showRoll({ theme: "techbro", word });
  } else if (cue) {
    clearResults();
    const matches = renderPicker(word, word);
    input.removeAttribute("aria-invalid");
    const guidance = "No exact cue. Choose a suggestion or roll anyway.";
    status.textContent = matches.length ? `${guidance} Suggestions: ${matches.join(", ")}.` : guidance;
    input.focus();
  } else {
    showRoll({ theme: "techbro", word });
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
  showRoll({ theme: "techbro", word });
});

reroll.addEventListener("click", () => {
  if (!lastRoll) return;
  showRoll({ ...lastRoll, roll: (lastRoll.roll + 1) >>> 0 });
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
  status.textContent = "";
}

theme.addEventListener("change", updateTheme);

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
  theme.value = "robotics";
  trait.value = "surprise";
  updateTheme();
  controls.disabled = false;
  showRoll({ theme: "robotics", word: "surprise" }, { scroll: false });
} catch {
  loadError();
}
