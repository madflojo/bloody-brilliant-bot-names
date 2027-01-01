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
const cueFilter = document.querySelector("#cue-filter");
const cueFilterControls = document.querySelector("#cue-filter-controls");
const surprise = document.querySelector("#surprise");
const suffixControls = document.querySelector("#suffix-controls");
const suffixOption = document.querySelector("#random-suffix");
const picker = document.querySelector("#cue-picker");
const choices = document.querySelector("#cue-choices");
const cueLabel = document.querySelector("#cue-label");
const rollAnyway = document.querySelector("#roll-anyway");
const reroll = document.querySelector("#reroll");
const status = document.querySelector("#status");
const recovery = document.querySelector("#startup-recovery");
const startupHint = document.querySelector("#startup-hint");
const copyStatus = document.querySelector("#copy-status");
const results = document.querySelector("#results");
const heading = document.querySelector("#result-word");
const list = document.querySelector("#result-names");
let generator;
let lastRoll;
let techbroCues;
let foodCues;
let cryptidCues;
let catalogIndexes;
let pendingFallback;
let pendingCopy;

function clearPicker() {
  pendingFallback = undefined;
  rollAnyway.hidden = true;
  picker.hidden = true;
  choices.replaceChildren();
}

function legacyJobs(selectedTheme) {
  switch (selectedTheme) {
    case "cryptids": return cryptidCues;
    case "food": return foodCues;
    case "techbro": return techbroCues;
    default: return {};
  }
}

function supportsJob(selectedTheme, cue) {
  const exact = catalogIndexes?.[selectedTheme]?.exact;
  return exact ? exact.has(cue) : Object.hasOwn(legacyJobs(selectedTheme), cue);
}

function searchableJobs() {
  if (catalogIndexes) return catalogIndexes[theme.value]?.search ?? {};
  // New engines only expose explicit choices when the matching catalog is present.
  return generator.surpriseJob ? {} : legacyJobs(theme.value);
}

function matchingJobs(index, query) {
  const tokens = query.toLowerCase().trim().split(/\s+/u);
  return Object.entries(index).filter(([cue, terms]) => {
    const searchable = [cue, ...terms].join(" ").toLowerCase();
    return tokens.every(token => searchable.includes(token));
  });
}

function showAvailableCues() {
  const matches = matchingJobs(searchableJobs(), cueFilter?.value ?? "");
  available.replaceChildren(...matches.map(([cue]) => new Option(cue, cue)));
  if (!matches.length) available.add(new Option("No matching jobs", ""));
  available.disabled = !matches.length;
  useCue.disabled = !matches.length;
}

function suggestions(query) {
  const cueIndex = searchableJobs();
  const text = query.slice(0, generator.limit).trim().toLowerCase();
  const matches = matchingJobs(cueIndex, text);
  matches.sort(([left], [right]) => Number(right.startsWith(text)) - Number(left.startsWith(text)));
  if (matches.length) {
    return { cues: matches.slice(0, 5).map(([cue]) => cue), label: "Suggested jobs" };
  }
  const cues = theme.value === "techbro"
    ? ["diagnose", "cache", "deploy"].filter(cue => Object.hasOwn(cueIndex, cue))
    : [];
  return { cues, label: "Example jobs" };
}

function updateFoodStyle() {
  const food = theme.value === "food";
  foodStyles.hidden = !food;
  foodStyle.disabled = !food || Boolean(input.value.trim());
  if (food) example.textContent = "Try triage or leave the job blank to choose a style.";
}

function chooseCue(cue) {
  if (!Object.hasOwn(searchableJobs(), cue)) {
    status.textContent = "Choose a supported job for this theme.";
    return;
  }
  input.value = cue;
  updateFoodStyle();
  input.focus();
  browse.open = false;
  showRoll({ theme: theme.value, word: cue });
}

function renderPicker(query, fallback) {
  choices.replaceChildren();
  const { cues, label } = suggestions(query);
  if (cueLabel) cueLabel.textContent = label;
  for (const cue of cues) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = cue;
    button.addEventListener("click", () => chooseCue(cue));
    choices.append(button);
  }
  pendingFallback = fallback;
  rollAnyway.hidden = !fallback;
  picker.hidden = !cues.length && !fallback;
  return cues.length ? `${label}: ${cues.join(", ")}.` : "";
}

function clearResults() {
  lastRoll = undefined;
  reroll.disabled = true;
  results.hidden = true;
  clearCopyStatus();
  list.replaceChildren();
}

function loadError(message = "The name generator could not start.") {
  clearPicker();
  clearResults();
  generator = undefined;
  controls.disabled = true;
  if (recovery) {
    status.replaceChildren(`${message} `, recovery);
  } else {
    status.textContent = `${message} Reload the page to try again.`;
  }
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
    copyStatus.textContent = "Couldn’t copy. Select the name and copy it manually.";
    if (document.activeElement !== button) return;
    const selection = window.getSelection();
    if (!selection) return;
    label.focus();
    const range = document.createRange();
    range.selectNodeContents(label);
    selection.removeAllRanges();
    selection.addRange(range);
    if (selection.toString() === name) {
      copyStatus.textContent = "Name selected. Use your copy shortcut or Copy menu.";
    }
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

function describeRoll({ theme: selectedTheme, word, style, unmatchedJob }) {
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
      if (cue && supportsJob(selectedTheme, cue)) {
        return { title: `${title} for ${cue}`, notice: ready };
      }
      return {
        title: food ? `${title} · ${styleLabels[style]}` : title,
        notice: cue ? `No ${pool} names for that job. Using the general ${pool} pool${food ? " (Mixed)" : ""}. ${ready}` : ready,
      };
    }
    default:
      return unmatchedJob
        ? { title: `Generated names for ${word.trim()}`, notice: `${ready} Generated from your word without a reviewed match.` }
        : { title: `Names for ${word.trim()}`, notice: ready };
  }
}

function showRoll({ theme: selectedTheme, word = "", seed, roll = 0, style = 0, unmatchedJob = false,
  suffix = Boolean(suffixOption?.checked && generator?.withSuffixes), surpriseRoll = false
}, { scroll = true } = {}) {
  clearPicker();
  try {
    const rollSeed = seed ?? crypto.getRandomValues(new Uint32Array(1))[0];
    let effectiveWord = word;
    if (surpriseRoll && selectedTheme === "techbro") {
      effectiveWord = generator.surpriseJob(rollSeed);
      if (!Object.hasOwn(searchableJobs(), effectiveWord)) {
        status.textContent = "Surprise could not find a supported job. Reload the page to try again.";
        return;
      }
    }
    const request = { theme: selectedTheme, word: effectiveWord, seed: rollSeed, roll, style, unmatchedJob, suffix };
    let names = drawNames(request);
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

    if (suffix) {
      try {
        names = generator.withSuffixes(names);
      } catch {
        clearResults();
        status.textContent = "Could not add random suffixes. Try generating again.";
        return;
      }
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
    loadError("The name generator could not finish this roll.");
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
  if (cue && supportsJob("techbro", cue)) {
    showRoll({ theme: "techbro", word });
  } else if (cue) {
    clearResults();
    const suggestions = renderPicker(word, word);
    input.removeAttribute("aria-invalid");
    status.textContent = `No reviewed match. Choose a job or generate names from your word. ${suggestions}`.trim();
    input.focus();
  } else {
    showRoll({ theme: "techbro", word });
    if (word.trim()) {
      const suggestions = renderPicker(word);
      if (suggestions) status.textContent += ` ${suggestions}`;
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
  if (word.trim() && !(cue && supportsJob(theme.value, cue))) {
    status.textContent = renderPicker(word);
  } else {
    clearPicker();
    if (hadPicker) status.textContent = "";
  }
});

useCue.addEventListener("click", () => chooseCue(available.value));
cueFilter?.addEventListener("input", showAvailableCues);

surprise?.addEventListener("click", () => {
  const word = theme.value === "robotics" ? "surprise" : "";
  showRoll({ theme: theme.value, word, surpriseRoll: true });
});

rollAnyway.addEventListener("click", () => {
  if (!pendingFallback) return;
  const word = pendingFallback;
  input.focus();
  showRoll({ theme: "techbro", word, unmatchedJob: true });
});

reroll.addEventListener("click", () => {
  if (!lastRoll) return;
  showRoll({ ...lastRoll, roll: (lastRoll.roll + 1) >>> 0 });
});

function updateCatalogControls() {
  browse.hidden = jobs.hidden || Object.keys(searchableJobs()).length === 0;
  if (!browse.hidden) showAvailableCues();
  if (surprise) surprise.hidden = theme.value === "techbro" && !catalogIndexes;
}

function updateTheme() {
  clearPicker();
  clearResults();
  const robotics = theme.value === "robotics";
  const optionalJob = theme.value === "food" || theme.value === "cryptids";
  jobs.hidden = robotics || theme.value === "resource";
  browse.open = false;
  if (cueFilter) cueFilter.value = "";
  traits.hidden = !robotics;
  input.removeAttribute("aria-invalid");
  trait.removeAttribute("aria-invalid");
  jobLabel.textContent = optionalJob ? "Job word (optional)" : "Job word";
  example.textContent = optionalJob ? "Try triage or leave it blank for a mixed roll." :
    "Try CI doctor, then choose diagnose to generate names for that job.";
  updateFoodStyle();
  updateCatalogControls();
  status.textContent = "";
}

theme.addEventListener("change", updateTheme);

async function sharedJobIndexes() {
  try {
    const response = await fetch("./job-cues.json");
    if (!response.ok) return undefined;
    const catalog = await response.json();
    if (catalog.version !== 1 || catalog.revision !== generator.catalogRevision) return undefined;
    const jobsByCue = new Map(catalog.jobs.map(job => [job.cue, job]));
    return Object.fromEntries([...theme.options].map(({ value: themeName }) => {
      const exact = new Set();
      const search = Object.fromEntries(catalog.themes[themeName].map(cue => {
        const { aliases, hints } = jobsByCue.get(cue);
        const themeAliases = aliases.filter(alias => alias.themes.includes(themeName)).map(alias => alias.cue);
        exact.add(cue);
        for (const alias of themeAliases) exact.add(alias);
        return [cue, [...themeAliases, ...hints]];
      }));
      return [themeName, { exact, search }];
    }));
  } catch {
    // A missing or separately cached catalog must leave the existing generator usable.
    return undefined;
  }
}

async function enableSharedCatalog() {
  if (!generator.surpriseJob) return;
  catalogIndexes = await sharedJobIndexes();
  if (!catalogIndexes) return;
  if (cueFilterControls) cueFilterControls.hidden = false;
  updateCatalogControls();

  const word = input.value;
  if (jobs.hidden || !word.trim()) return;
  const cue = generator.normalizeJob(word);
  if (!pendingFallback && cue && supportsJob(theme.value, cue)) return;
  const feedback = renderPicker(word, pendingFallback);
  if (feedback) status.append(status.textContent ? ` ${feedback}` : feedback);
}

startupHint?.remove();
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
  if (suffixControls && suffixOption && generator.withSuffixes) {
    suffixOption.checked = false;
    suffixOption.disabled = false;
    suffixControls.hidden = false;
  }
  theme.value = "robotics";
  trait.value = "surprise";
  updateTheme();
  controls.disabled = false;
  showRoll({ theme: "robotics", word: "surprise" }, { scroll: false });
  void enableSharedCatalog();
} catch {
  loadError();
}
