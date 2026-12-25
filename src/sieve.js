// The heap of Tamis: its orders piled by amount, each grain standing for the
// same number of rows. A word goes to the engine of the project, which reads the
// whole ledger again, and the rows left out fall through the mesh.
const TONES = ["#4d5b67", "#667581", "#82909b"];
const [BRASS, FALLEN] = ["#9a6a0c", "#93a0aa"];
const GRAVITY = 2400;

const still = matchMedia("(prefers-reduced-motion: reduce)");
const section = document.querySelector(".sieve");
const canvas = section.querySelector("canvas");
const heap = section.querySelector(".heap");
const form = section.querySelector("form");
const readout = section.querySelector("output");
const body = section.querySelector("tbody");
const { counts, column, rows, bytes, shown } = JSON.parse(document.querySelector("#ledger").textContent);
const says = JSON.parse(readout.dataset.says);
const { lang } = document.documentElement;
const number = (value, digits = 0) => value.toLocaleString(lang, { maximumFractionDigits: digits, minimumFractionDigits: digits }).replace(/\s/g, "\u00a0");
const most = Math.max(...counts);
const context = canvas.getContext("2d");

let area;
let grains = [];
let kept = counts;

/** Grains of each pile. A bar that holds anything has one at least. */
const piles = () => kept.map((count) => count && Math.max(1, Math.round((count / most) * area.across * area.up)));

/** Where a grain lies: a pile fills by layers, the last one in its middle. */
function place(bar, index, size) {
  const { step, across, floor, pitch } = area;
  const level = Math.floor(index / across);
  const missing = level === Math.floor((size - 1) / across) ? across - 1 - ((size - 1) % across) : 0;
  return { across: (bar + 0.5) * step + ((index % across) - (across - 1 - missing) / 2) * pitch, rest: floor - (level + 0.5) * pitch };
}

const fresh = (bar, y) => ({ bar, x: 0, y, speed: 0, tone: Math.floor(Math.random() * TONES.length) });

/** Fits the drawing to the section, with every grain where it belongs. */
function measure() {
  const { width, height } = section.getBoundingClientRect();
  const ratio = devicePixelRatio || 1;
  [canvas.width, canvas.height] = [Math.round(width * ratio), Math.round(height * ratio)];
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  const pitch = width < 800 ? 3.4 : 5;
  const step = width / counts.length;
  area = { width, height, floor: heap.offsetTop + heap.offsetHeight, top: heap.offsetTop, step, pitch, across: Math.max(1, Math.floor((step - 2) / pitch)), up: Math.floor(heap.offsetHeight / pitch) };
  readout.nextElementSibling.textContent = says.grain.replace("{n}", number(Math.round(most / (area.across * area.up))));
  grains = [];
  settle();
}

/** Gives every grain its place: what is left out has none and falls. */
function settle() {
  const own = counts.map(() => []);
  for (const grain of grains) if (grain.rest < Infinity) own[grain.bar].push(grain);
  piles().forEach((size, bar) => {
    while (own[bar].length > size) own[bar].splice(Math.floor(Math.random() * own[bar].length), 1)[0].rest = Infinity;
    while (own[bar].length < size) {
      const grain = fresh(bar, area.top - Math.random() * 120);
      own[bar].push(grain);
      grains.push(grain);
    }
    own[bar].sort((a, b) => b.y - a.y).forEach((grain, index) => {
      Object.assign(grain, place(bar, index, size));
      grain.x ||= grain.across;
    });
  });
}

function sift(values) {
  kept = values;
  settle();
  if (still.matches) rest();
  else move();
}

/** The sieve is shaken as long as the engine reads. */
function shake(on) {
  shaken = on && !still.matches;
  if (shaken) move();
}

function move() {
  if (moving) return;
  [moving, last] = [true, performance.now()];
  requestAnimationFrame(fall);
}

function rest() {
  grains = grains.filter((grain) => grain.rest < Infinity);
  for (const grain of grains) [grain.x, grain.y] = [grain.across, grain.rest];
  draw();
}

let moving = false;
let shaken = false;
let last = 0;
function fall(now) {
  const time = Math.min(0.03, Math.max(0, now - last) / 1000);
  last = now;
  moving = shaken;
  for (const grain of grains) {
    const aside = grain.across - grain.x;
    if (Math.abs(aside) > 0.2) [grain.x, moving] = [grain.x + aside * Math.min(1, time * 14), true];
    if (grain.y === grain.rest) continue;
    moving = true;
    grain.speed += GRAVITY * time * (0.8 + 0.2 * grain.tone);
    grain.y = Math.min(grain.rest, grain.y + grain.speed * time);
    if (grain.y === grain.rest) grain.speed = 0;
  }
  grains = grains.filter(({ y }) => y < area.height);
  draw(shaken ? 3 * Math.sin(now / 38) : 0);
  if (moving) requestAnimationFrame(fall);
}

function draw(aside = 0) {
  const { width, height, floor, pitch } = area;
  const radius = pitch * 0.44;
  context.clearRect(0, 0, width, height);
  const paint = (colour, some) => {
    context.fillStyle = colour;
    context.beginPath();
    for (const { x, y } of some) {
      context.moveTo(x + aside + radius, y);
      context.arc(x + aside, y, radius, 0, 2 * Math.PI);
    }
    context.fill();
  };
  const staying = grains.filter((grain) => grain.rest < Infinity);
  paint(FALLEN, grains.filter((grain) => grain.rest === Infinity));
  if (kept !== counts) paint(BRASS, staying);
  else TONES.forEach((colour, tone) => paint(colour, staying.filter((grain) => grain.tone === tone)));
  paint(BRASS, Array.from({ length: Math.ceil(width / 6) + 2 }, (_, i) => ({ x: i * 6 - 3, y: floor + 4 })));
}

// The engine is the one of the pages of Tamis. It comes at the first word.
let engine;
let known = {};
let read = 0;
let wanted = "";

async function start() {
  const { startEngine } = await import("/tamis/engine/client.js");
  const started = await startEngine((event) => {
    if (event.type === "progress") return;
    known = event;
    if (event.name === "filter") read = event.ms;
  });
  await started.open({ ledger: bytes });
  return started;
}

async function search(text) {
  const asked = text.trim();
  if (asked === wanted) return;
  wanted = asked;
  readout.textContent = engine ? says.reading : says.starting;
  shake(true);
  try {
    const running = await (engine ??= start());
    await running.want({ conditions: asked ? [{ column: null, test: "contains", operands: [asked] }] : [] });
    // Another word came meanwhile: its own answer will follow.
    if (asked !== wanted) return;
    const first = await running.window(0, shown.length);
    if (asked !== wanted) return;
    const found = known.selection?.[column]?.histogram;
    shake(false);
    sift(!asked || known.rows === rows ? counts : known.rows ? [...found.counts] : counts.map(() => 0));
    readout.textContent = asked ? says.found.replace("{n}", number(known.rows)).replace("{s}", number(read / 1000, 1)) : says.all;
    list(first.map(({ cells }) => shown.columns.map((at) => cells[at]?.text ?? cells[at])));
  } catch (error) {
    console.error(error);
    [engine, wanted] = [undefined, ""];
    shake(false);
    readout.textContent = says.failed;
  }
}

/** The first rows that are left, among as many lines as there were. */
function list(some) {
  [...body.rows].forEach((row, line) => [...row.cells].forEach((cell, at) => { cell.textContent = some[line]?.[at] ?? ""; }));
}

let waiting;
const ask = (text, delay) => { clearTimeout(waiting); waiting = setTimeout(search, delay, text); };
form.word.addEventListener("input", () => ask(form.word.value, 250));
form.addEventListener("submit", (event) => { event.preventDefault(); ask(form.word.value, 0); });
for (const word of form.querySelectorAll("[data-word]")) word.addEventListener("click", () => { form.word.value = word.dataset.word; ask(word.dataset.word, 0); });

new ResizeObserver(() => {
  if (area?.width === section.clientWidth && area.height === section.clientHeight && area.top === heap.offsetTop) return;
  measure();
  rest();
}).observe(section);
