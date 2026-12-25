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
