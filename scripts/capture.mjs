// Takes from the projects' own pages what the home page shows of them: the
// recording of a start-up of Rembobine, the articles and one diagram of
// Contre-exemple, one answer of Repère, one power cut of Relais, the ledger of
// Tamis, one merge of Reprise. Run it again when one of them changes, with their names to take only
// those. The merge is made by the engine of a checkout of Reprise, beside this
// one or at REPRISE.
import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { openBrowser } from "./browser.mjs";

const site = process.env.SITE ?? "https://imtoocompedidiv.github.io";
const rembobine = process.env.REMBOBINE ?? `${site}/rembobine/`;
const contre = process.env.CONTRE ?? `${site}/contre-exemple/`;
const repere = process.env.REPERE ?? `${site}/repere/`;
const relais = process.env.RELAIS ?? `${site}/relais/`;
const tamis = process.env.TAMIS ?? `${site}/tamis/`;
const asked = process.argv.slice(2);
const wanted = (name) => !asked.length || asked.includes(name);
const browser = await openBrowser();

if (wanted("rembobine")) {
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

}

if (wanted("contre-exemple")) {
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
}

if (wanted("repere")) {
  const query = "légitime défense de soi-même ou d'autrui";
  const view = await browser.newPage({ locale: "fr-FR" });
  // The page talks to its engine in a worker: listen to what comes back.
  await view.addInitScript(() => {
    const Real = Worker;
    window.heard = [];
    window.Worker = class extends Real {
      constructor(...given) { super(...given); this.addEventListener("message", ({ data }) => heard.push(data)); }
    };
  });
  await view.goto(`${repere}#q=${encodeURIComponent(query)}`);
  await view.waitForSelector("#results ol a");
  const law = await view.evaluate((query) => {
    const { opened: about } = heard.find((m) => m.opened);
    const { done, cost } = heard.findLast((m) => m.done?.windows);
    const [first] = done.hits;
    const code = about.codes[first.code];
    return {
      query, day: about.day, docs: about.docs, codes: about.codes.map((c) => [c.title, c.first]), windows: done.windows, read: done.read, held: done.held, doc: first.doc,
      requests: cost.rounds.reduce((sum, r) => sum + r.requests, 0), bytes: cost.rounds.reduce((sum, r) => sum + r.bytes, 0),
      article: { num: first.num, code: code.title, link: `a=${encodeURIComponent(`${code.id}/${first.num}`)}` },
    };
  }, query);
  await view.click("#results ol a");
  await view.waitForSelector("#reading h2:has-text('Article')");
  law.article.text = await view.evaluate(() => [...document.querySelectorAll("#reading p")].map((p) => p.textContent.trim()).find((t) => t.length > 60 && !t.startsWith("En vigueur")));
  writeFileSync("src/law.json", JSON.stringify(law));
  console.log(`law: ${law.requests} requests, ${law.bytes} bytes, ${law.article.num} ${law.article.code}`);
}
if (wanted("relais")) {
  const before = "life=7&do=s1~q0.1~d";
  const after = `${before}~x0.26793180fcd62a3e.8d.0`;
  const cut = { link: `#${after}` };
  for (const lang of ["fr", "en"]) {
    const view = await browser.newPage({ locale: lang, viewport: { width: 1440, height: 1000 } });
    const at = async (life) => {
      await view.goto("about:blank");
      await view.goto(`${relais}#${life}`);
      await view.waitForSelector("html[data-ready]");
      return view.evaluate(() => {
        // Bytes of the same kind that follow each other make one run.
        const lines = (side) => [...document.querySelectorAll(`${side} .line`)].map((line) => {
          const runs = [];
          for (const byte of line.querySelectorAll("i")) {
            const sector = byte.parentElement;
            const kind = [byte.classList[0], ...["dirty", "missing"].filter((name) => sector.classList.contains(name))].join(" ");
            const tag = byte.querySelector("b")?.textContent;
            const glyph = [...byte.childNodes].find((n) => n.nodeType === 3)?.data ?? "\u00a0";
            if (runs.at(-1)?.kind === kind && !byte.classList.contains("first")) runs.at(-1).text += glyph;
            else runs.push({ kind, text: glyph, ...(byte.classList.contains("first") && { first: true }) });
            if (tag) runs.at(-1).tag = tag;
          }
          return runs;
        });
        const texts = (selector) => [...document.querySelectorAll(selector)].map((p) => p.textContent);
        return { story: texts("#story p"), cache: lines("#cache"), platter: lines("#platter") };
      });
    };
    cut[lang] = { before: await at(before), after: await at(after) };
  }
  writeFileSync("src/cut.json", JSON.stringify(cut));
  console.log("cut:", cut.fr.after.story.join(" "));
}

if (wanted("tamis")) {
  const view = await browser.newPage();
  await view.goto(tamis);
  const sieve = await view.evaluate(async () => {
    const { startEngine } = await import(new URL("engine/client.js", location.href).href);
    let known;
    const engine = await startEngine((event) => { if (event.type !== "progress") known = event; });
    const bytes = await engine.ledgerSize(200e6);
    const { names } = await engine.open({ ledger: bytes });
    await engine.want({});
    const column = names.indexOf("amount");
    const columns = ["date", "customer", "product", "city", "amount"].map((name) => names.indexOf(name));
    const { counts, bounds } = known.columns[column].histogram;
    const first = (await engine.window(0, 6)).map(({ cells }) => columns.map((at) => cells[at]));
    return { bytes, rows: known.rows, column, counts: [...counts], bounds: [...bounds], columns, first };
  });
  writeFileSync("src/sieve.json", JSON.stringify(sieve));
  console.log(`sieve: ${sieve.rows} rows of ${sieve.bytes} bytes in ${sieve.counts.length} piles`);
}

if (wanted("reprise")) {
  const home = process.env.REPRISE ? pathToFileURL(`${process.env.REPRISE}/`) : new URL("../../reprise/", import.meta.url);
  const { View } = await import(new URL("src/page/view.ts", home).href);
  const { ADDED_A, ADDED_B, CONTESTED, MOVED_A, MOVED_B, REMOVED_A, REMOVED_B } = await import(new URL("src/page/protocol.ts", home).href);
  const COLUMNS = [0, 2, 3, 4];
  const merges = {};
  for (const [lang, names] of [["fr", ["budget-fete", "budget-fete-lise", "budget-fete-omar"]], ["en", ["fair-budget", "fair-budget-lise", "fair-budget-omar"]]]) {
    const [base, a, b] = names.map((name) => ({ name: `${name}.xlsx`, bytes: new Uint8Array(readFileSync(new URL(`public/examples/${name}.xlsx`, home))) }));
    const known = new Map();
    const states = {};
    // The rows of the sheet as the grid of Reprise shows them, down to the end
    // of the third block, then the total.
    const take = (view) => {
      const { rows } = view.sheet(0);
      const cells = view.cells(0, [0, rows.item.length], [0, 5], lang, false);
      const all = [...rows.item.keys()].filter((line) => rows.item[line]).map((line) => {
        const [o, inA, inB] = view.inspect(0, line, 0, lang).row.places;
        const state = rows.state[line];
        const at = (column) => cells.find((cell) => cell.line === line && cell.column === column);
        const look = at(0)?.look ?? "";
        const kind = !rows.place[line] ? "gone" : look.includes("large") ? "title" : look.includes("italic") ? "subtotal" : look.includes("filled") ? (at(2)?.text ? "heads" : "block") : look.includes("bold") ? "total" : "";
        return {
          key: o ? `${o}` : inA ? `a${inA}` : `b${inB}`,
          place: rows.place[line],
          kind,
          by: (state & (ADDED_A | MOVED_A | REMOVED_A) ? 1 : 0) | (state & (ADDED_B | MOVED_B | REMOVED_B) ? 2 : 0),
          ...(state & CONTESTED && { asked: true }),
          cells: COLUMNS.map(at).map((cell) => (cell?.rivals ? { rivals: cell.rivals } : { text: cell?.text ?? "", ...(cell?.choice ? { by: cell.choice === "a" ? 1 : 2 } : cell?.who && cell.who < 4 && { by: cell.who }) })),
        };
      });
      const third = all.flatMap((row, i) => (row.kind === "subtotal" ? [i] : []))[2];
      return [...all.slice(0, third + 1).filter((row) => row.kind || row.cells[0].text), all.find((row) => row.kind === "total")].map((row) => {
        const text = JSON.stringify(row);
        if (!known.has(text)) known.set(text, known.size);
        return known.get(text);
      });
    };
    const view = new View();
    for (const [name, trio] of [["", [base, base, base]], ["a", [base, a, base]], ["b", [base, base, b]]]) {
      await view.open(trio);
      states[name] = take(view);
    }
    const { conflicts } = await view.open([base, a, b]);
    if (conflicts.map((c) => c.kind).join() !== "cell,rows") throw new Error("the example of Reprise has changed");
    // Every way to settle its two questions: "-" while nobody has chosen.
    for (const price of ["-", "a", "b"]) for (const row of ["-", "a", "b"]) {
      for (const [i, side] of [price, row].entries()) view.choose(conflicts[i].id, side === "-" ? undefined : side);
      states[`ab${price}${row}`] = take(view);
    }
    merges[lang] = { rows: [...known.keys()].map((text) => JSON.parse(text)), states };
  }
  writeFileSync("src/merge.json", JSON.stringify(merges));
  console.log(`merge: ${merges.fr.rows.length} rows for ${Object.keys(merges.fr.states).length} states`);
}
await browser.close();
