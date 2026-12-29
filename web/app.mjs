const form = document.querySelector("#naming");
const controls = document.querySelector("#controls");
const input = document.querySelector("#description");
const status = document.querySelector("#status");
const results = document.querySelector("#results");
const labels = [...results.querySelectorAll("dd")];
let generator;

function loadError() {
  controls.disabled = true;
  status.textContent = "The name generator could not start. Reload the page to try again.";
}

form.addEventListener("submit", event => {
  event.preventDefault();
  if (!generator) return;
  results.hidden = true;
  try {
    const names = generator.names(input.value);
    if (!names) {
      input.setAttribute("aria-invalid", "true");
      status.textContent = `Enter a description with a task word and at most ${generator.limit} UTF-8 bytes.`;
      input.focus();
      return;
    }

    input.removeAttribute("aria-invalid");
    names.forEach((name, index) => { labels[index].textContent = name; });
    results.hidden = false;
    const announcement = document.createElement("span");
    announcement.className = "visually-hidden";
    announcement.textContent = ` ${names.join(". ")}.`;
    status.replaceChildren("Three names ready.", announcement);
  } catch {
    loadError();
  }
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
