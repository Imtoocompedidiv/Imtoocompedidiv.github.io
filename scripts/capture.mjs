// Takes from the projects' own pages what the home page shows of them: the
// recording of a start-up of Rembobine, and the articles and one diagram of
// Contre-exemple. Run it again when one of them changes.
import { writeFileSync } from "node:fs";
import { openBrowser } from "./browser.mjs";

const site = process.env.SITE ?? "https://imtoocompedidiv.github.io";
const rembobine = process.env.REMBOBINE ?? `${site}/rembobine/`;
const contre = process.env.CONTRE ?? `${site}/contre-exemple/`;
const browser = await openBrowser();

const page = await browser.newPage();
await page.goto(rembobine);
const boot = await page.evaluate(async () => {
  const at = (path) => new URL(path, location.href).href;
  const { Machine } = await import(at("machine.js"));
  const unpack = async (path) => new Uint8Array(await new Response((await fetch(at(path))).body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
  const machine = await Machine.load(fetch(at("rembobine.wasm")));
  const [image, initramfs, symbols] = await Promise.all(["guest/linux.gz", "guest/initramfs.gz", "guest/symbols.gz"].map(unpack));
  machine.start({ image, initramfs, symbols, budget: 64 << 20 });
  const text = () => new TextDecoder().decode(machine.sent().bytes);
  while (!text().endsWith("~ # ")) machine.run(machine.step + 1e6, true);
  const { steps, bytes } = machine.sent();
  let last = 0;
  return { text: new TextDecoder().decode(bytes), gaps: [...steps].map((s) => { const gap = s - last; last = s; return gap; }) };
});
writeFileSync("src/boot.json", JSON.stringify(boot));
console.log(`start-up: ${boot.text.length} characters, ${boot.gaps.reduce((a, b) => a + b, 0)} instructions`);

const articles = {};
for (const lang of ["fr", "en"]) {
  const view = await browser.newPage({ viewport: { width: 1500, height: 1000 }, deviceScaleFactor: 2 });
  await view.goto(`${contre}#art=2&lang=${lang}`);
  await view.waitForSelector("svg text");
  await view.waitForTimeout(2500);
  articles[lang] = await view.evaluate(async (lang) => {
    const strings = await import(new URL("strings.js", location.href).href);
    const names = strings.TITLES.flatMap((title) => title.rules);
    return names.map((name) => strings.STRINGS[lang].rules[name]);
  }, lang);
  const drawing = view.locator("svg").filter({ has: view.locator("text") }).first();
  await drawing.screenshot({ path: `public/diagram-${lang}.png` });
}
writeFileSync("src/articles.json", JSON.stringify(articles, null, 1));
console.log("articles:", articles.fr.length, articles.en.length);
await browser.close();
