const form = document.querySelector("#naming");
const controls = document.querySelector("#controls");
const theme = document.querySelector("#theme");
const trait = document.querySelector("#bot-trait");
const jobs = document.querySelector("#job-controls");
const traits = document.querySelector("#trait-controls");
const input = document.querySelector("#job-word");
const reroll = document.querySelector("#reroll");
const status = document.querySelector("#status");
const results = document.querySelector("#results");
const heading = document.querySelector("#result-word");
const list = document.querySelector("#result-names");
let generator;
let lastRoll;

function clearResults() {
  lastRoll = undefined;
  reroll.disabled = true;
  results.hidden = true;
  list.replaceChildren();
}

function loadError() {
  clearResults();
  generator = undefined;
  controls.disabled = true;
  status.textContent = "The name generator could not start. Reload the page to try again.";
}

function showRoll(selectedTheme, word, seed, roll) {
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
  if (generator) showRoll(theme.value, theme.value === "robotics" ? trait.value : input.value, undefined, 0);
});

reroll.addEventListener("click", () => {
  if (!lastRoll) return;
  const { theme: committedTheme, word, seed, roll } = lastRoll;
  showRoll(committedTheme, word, seed, (roll + 1) >>> 0);
});

theme.addEventListener("change", () => {
  clearResults();
  const robotics = theme.value === "robotics";
  jobs.hidden = robotics;
  traits.hidden = !robotics;
  input.removeAttribute("aria-invalid");
  trait.removeAttribute("aria-invalid");
  status.textContent = robotics ? "Robotics ready." : "TechBro Rap ready.";
});

status.textContent = "Loading the name generator…";
try {
  const { loadGenerator } = await import("./generator.mjs");
  const response = await fetch("./botnames.wasm");
  if (!response.ok) throw new Error("Generator asset is unavailable");
  generator = await loadGenerator(await response.arrayBuffer());
  controls.disabled = false;
  status.textContent = "Generator ready.";
} catch {
  loadError();
}
