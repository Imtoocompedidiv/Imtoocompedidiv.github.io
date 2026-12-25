import { sheetRows } from "/sheet.js";

// A word leads to its country.
const form = document.querySelector(".map form");
form.addEventListener("submit", (event) => {
  event.preventDefault();
  location.href = `${form.getAttribute("action")}#${encodeURIComponent(form.seed.value.trim())}`;
});

// The whole band is the machine: without current, only the disk is left.
const plug = document.querySelector("#plug");
plug.addEventListener("click", () => {
  const off = document.querySelector(".cut").classList.toggle("off");
  plug.textContent = off ? plug.dataset.off : plug.dataset.on;
  for (const part of document.querySelectorAll(".cut [data-when]")) part.hidden = (part.dataset.when === "after") !== off;
});

// The two copies of the workbook, taken up or left out. Every state comes from
// the engine of Reprise; the rows slide to where it put them.
const sheet = document.querySelector(".merge tbody");
const left = document.querySelector("#left");
const says = JSON.parse(left.dataset.says);
const recorded = JSON.parse(document.querySelector("#states").textContent);
const sides = [...document.querySelectorAll(".sides input")];
const questions = [...document.querySelectorAll("[data-question]")];
const still = matchMedia("(prefers-reduced-motion: reduce)");
const answers = ["-", "-"];
function drawSheet() {
  const taken = sides.filter((side) => side.checked).map((side) => side.name).join("");
  const both = taken === "ab";
  const places = new Map([...sheet.rows].map((row) => [row.dataset.key, row.offsetTop]));
  sheet.innerHTML = sheetRows(recorded, both ? taken + answers.join("") : taken);
  document.querySelector(".merge").dataset.taken = taken;
  document.querySelector("#questions").hidden = !both;
  for (const [i, question] of questions.entries()) for (const button of question.querySelectorAll("button")) button.setAttribute("aria-pressed", button.value === answers[i]);
  const open = answers.filter((answer) => answer === "-").length;
  left.textContent = both ? says[["none", "one", "two"][open]] : taken ? says.alone : says.base;
  if (still.matches) return;
  for (const row of sheet.rows) {
    const from = places.get(row.dataset.key);
    const shift = from - row.offsetTop;
    if (from === undefined) row.animate([{ opacity: 0 }, { opacity: 1 }], 500);
    else if (shift) row.animate([{ transform: `translateY(${shift}px)` }, { transform: "none" }], { duration: 500, easing: "cubic-bezier(0.3, 0.9, 0.3, 1)" });
  }
}
for (const side of sides) side.addEventListener("change", drawSheet);
for (const [i, question] of questions.entries()) question.addEventListener("click", ({ target }) => {
  if (!target.value) return;
  // The same answer twice takes it back.
  answers[i] = answers[i] === target.value ? "-" : target.value;
  drawSheet();
});
if (sides.some((side) => !side.checked)) drawSheet();

// A question goes on in the codes.
const law = document.querySelector(".law form");
law.addEventListener("submit", (event) => {
  event.preventDefault();
  location.href = `${law.getAttribute("action")}#q=${encodeURIComponent(law.q.value.trim())}`;
});

// The recorded start-up, played once when it comes into view, then left to the
// visitor's hand.
const terminal = document.querySelector("#terminal");
const slider = document.querySelector("#position");
const counter = document.querySelector("#counter");
const { text, gaps } = await (await fetch("/boot.json")).json();
const steps = [];
for (const gap of gaps) steps.push((steps.at(-1) ?? 0) + gap);
const total = steps.at(-1);
const format = new Intl.NumberFormat("fr-FR");

function show(ratio) {
  const now = Math.round(total * ratio);
  let low = 0;
  let high = steps.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (steps[middle] <= now) low = middle + 1;
    else high = middle;
  }
  terminal.textContent = text.slice(0, low).replaceAll("\r", "");
  terminal.scrollTop = terminal.scrollHeight;
  counter.textContent = format.format(now).replace(/\s/g, " ").padStart(10, " ");
  slider.style.setProperty("--at", ratio);
}
show(1);

// Once the visitor has touched the tape, it no longer moves by itself.
let playing = 0;
const LASTS = 7000;
const seen = new IntersectionObserver(([entry]) => {
  if (!entry.isIntersecting) return;
  seen.disconnect();
  const from = performance.now();
  const frame = (time) => {
    const ratio = Math.min(1, Math.max(0, (time - from) / LASTS));
    slider.value = ratio * slider.max;
    show(ratio);
    if (ratio < 1) playing = requestAnimationFrame(frame);
  };
  playing = requestAnimationFrame(frame);
}, { threshold: 0.35 });
if (!matchMedia("(prefers-reduced-motion: reduce)").matches) seen.observe(document.querySelector(".tape"));

const stop = () => { seen.disconnect(); cancelAnimationFrame(playing); };
for (const kind of ["pointerdown", "keydown"]) slider.addEventListener(kind, stop);
slider.addEventListener("input", () => { stop(); show(slider.value / slider.max); });
