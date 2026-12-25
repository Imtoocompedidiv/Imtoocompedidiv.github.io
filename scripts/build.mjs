// Writes the two language versions of the page and copies what they need.
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { sheetRows } from "../src/sheet.js";
import { words } from "../src/words.mjs";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const escape = (text) => String(text).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const paragraphs = (list) => [list].flat().map((text) => `<p>${escape(text)}</p>`).join("\n");
const boot = JSON.parse(read("src/boot.json"));
const articles = JSON.parse(read("src/articles.json"));
const cut = JSON.parse(read("src/cut.json"));
const merge = JSON.parse(read("src/merge.json"));
const law = JSON.parse(read("src/law.json"));
const sieve = JSON.parse(read("src/sieve.json"));
const profile = "https://github.com/Imtoocompedidiv";
const daily = "https://raw.githubusercontent.com/Imtoocompedidiv/Imtoocompedidiv/feuille/";
const total = boot.gaps.reduce((sum, gap) => sum + gap, 0);

// How many characters came out in each slice of the tape, for its drawing.
const SLICES = 240;
const slices = new Array(SLICES).fill(0);
let at = 0;
for (const gap of boot.gaps) {
  at += gap;
  slices[Math.min(SLICES - 1, Math.floor((at / total) * SLICES))] += 1;
}
const highest = Math.log1p(Math.max(...slices));
const wave = slices.map((n, i) => {
  const half = 2 + (Math.log1p(n) / highest) * 18;
  return `M${i * 5 + 2.5} ${(24 - half).toFixed(1)}v${(2 * half).toFixed(1)}`;
}).join("");

// The band of Repère: one bar for 128 articles, upper case for those that were read.
const TALL = 60;
const bars = (kind) => [...law.windows].map((letter, i) => {
  const read = letter < "a";
  const best = (letter.charCodeAt(0) - (read ? 65 : 97)) / 25;
  return best && read === (kind === "read") ? `M${i + 0.5} ${TALL}v${(-Math.max(1.5, best * (TALL - 2))).toFixed(1)}` : "";
}).join("");
const edges = law.codes.slice(1).map(([, first]) => `M${(first / 128).toFixed(1)} 0v${TALL}`).join("");
const named = law.codes.map(([title, first], i) => ({ title, first, wide: (law.codes[i + 1]?.[1] ?? law.docs) - first }))
  .filter(({ first, wide }) => wide / law.docs > 0.05 && first / law.docs < 0.85)
  .map(({ title, first }) => `<span style="left:${((first / law.docs) * 100).toFixed(2)}%">${escape(title.replace(/^Code (général )?(de l'|de la |des |du |de )?/, ""))}</span>`).join("");
const band = `<div class="names" lang="fr" aria-hidden="true">${named}</div>
<svg viewBox="0 0 ${law.windows.length} ${TALL}" preserveAspectRatio="none" aria-hidden="true"><path class="edge" d="${edges}"/><path class="passed" d="${bars("passed")}"/><path class="read" d="${bars("read")}"/></svg>`;

// The stitches of the name of Reprise: those of A lean one way, those of B the other.
const stitched = read("src/reprise.svg").replace(/<title>.*?<\/title>\s*/, "").replace("<svg ", '<svg aria-hidden="true" ')
  .replace('stroke="#27457f"', 'class="b"').replace('stroke="#a3243b"', 'class="a"');

// The mesh of Tamis: marks at the round amounts among the bounds of its piles.
const marks = [10, 100, 1000, 10000].map((amount) => [amount, (sieve.bounds.indexOf(amount) + 1) / sieve.counts.length]);

// The bytes of Relais, as its own page draws them.
const bytes = (lines) => lines.map((runs) => `<div>${runs.map(({ kind, text, first, tag }) =>
  `<span class="${kind}${first ? " first" : ""}">${tag ? `<b>${escape(tag)}</b>` : ""}${escape(text)}</span>`).join("")}</div>`).join("");

function page(t) {
  const request = `${profile}/Imtoocompedidiv/issues/new?title=${encodeURIComponent(t.work.subject)}&body=${encodeURIComponent(t.work.body)}`;
  const head = `<!doctype html>
<html lang="${t.lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${t.title}</title>
<meta name="description" content="${escape(t.description)}">
<meta property="og:title" content="${t.title}">
<meta property="og:description" content="${escape(t.description)}">
<meta property="og:image" content="https://imtoocompedidiv.github.io/preview.jpg">
<meta property="og:url" content="https://imtoocompedidiv.github.io${t.path}">
<meta name="twitter:card" content="summary_large_image">
<link rel="canonical" href="https://imtoocompedidiv.github.io${t.path}">
<link rel="alternate" hreflang="fr" href="https://imtoocompedidiv.github.io/">
<link rel="alternate" hreflang="en" href="https://imtoocompedidiv.github.io/en/">
<link rel="icon" href="/icon.svg" type="image/svg+xml">
<link rel="preload" href="/fonts/archivo.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/style.css">
</head>`;
  const links = (item) => `<p class="links"><a class="main" href="${item.url}">${escape(item.go)}</a> <a href="${item.repo}">${escape(t.code)}</a></p>`;
  const rules = articles[t.lang].map((text, i) => `<li${i === 1 ? ' class="struck"' : ""}><a href="${t.rules.url}#art=${i + 1}&amp;lang=${t.lang}"><span><s>${escape(text)}</s></span></a></li>`).join("\n");
  const count = (n) => n.toLocaleString(t.lang === "fr" ? "fr-FR" : "en-US").replace(/\s/g, "\u00a0");
  const facts = { query: law.query, docs: count(law.docs), bytes: count(Math.round(law.bytes / 1000)), read: count(law.read), held: count(law.held) };
  const others = t.list.map(([name, text, repo, site]) => `<li><h3>${escape(name)}</h3><p>${escape(text)}</p><p class="links">${site ? `<a href="${site}">${escape(t.open)}<span class="hidden"> ${escape(name)}</span></a> ` : ""}<a href="${repo}">${escape(t.see)}<span class="hidden"> ${escape(name)}</span></a></p></li>`).join("\n");
  return `${head}
<body>
<a class="skip" href="#content">${escape(t.skip)}</a>
<header class="top">
<div class="wide">
<p class="account"><a href="${t.path}">Imtoocompedidiv</a></p>
<nav><a href="${profile}">GitHub</a> <a href="#contact">${escape(t.contact)}</a> <a href="${t.other.path}" hreflang="${t.other.lang}" lang="${t.other.lang}">${t.other.name}</a></nav>
</div>
</header>
<main id="content">
<div class="lead wide"><h1>${escape(t.lead)}</h1><p>${escape(t.under)}</p></div>

<section class="map" aria-labelledby="map">
<a class="strip" href="${t.map.url}"><img src="${daily}${t.map.image}" width="1692" height="640" alt="${escape(t.map.alt)}"></a>
<div class="wide">
<h2 id="map">${t.map.name}</h2>
<div class="text">${paragraphs(t.map.text)}</div>
<form action="${t.map.url}">
<label for="seed">${escape(t.map.ask)}</label>
<div><input id="seed" name="seed" autocomplete="off" spellcheck="false" maxlength="60" required><button>${escape(t.map.go)}</button></div>
<p class="links"><a href="${t.map.repo}">${escape(t.code)}</a></p>
</form>
</div>
</section>

<section class="tape" aria-labelledby="tape">
<div class="wide">
<div class="text"><h2 id="tape">${t.tape.name}</h2>${paragraphs(t.tape.text)}${links(t.tape)}</div>
<pre id="terminal" tabindex="0" aria-label="${escape(t.tape.terminal)}">${escape(boot.text.replace(/\r/g, ""))}</pre>
</div>
<div class="deck"><div class="wide">
<p><output id="counter" for="position">${total.toLocaleString("fr-FR").replace(/\s/g, " ")}</output> ${escape(t.tape.counter)}</p>
<div class="reel"><svg viewBox="0 0 ${SLICES * 5} 48" preserveAspectRatio="none" aria-hidden="true"><path d="${wave}"/></svg><input id="position" type="range" min="0" max="1000" value="1000" aria-label="${escape(t.tape.slider)}"></div>
</div></div>
</section>

<section class="rules" aria-labelledby="rules">
<div class="wide">
<div class="text"><h2 id="rules">${t.rules.name}</h2>${paragraphs(t.rules.text)}</div>
<div class="book"><h3>${escape(t.rules.ask)}</h3><ol>
${rules}
</ol></div>
<div class="drawing"><a href="${t.rules.url}#art=2&amp;lang=${t.lang}"><img src="/diagram-${t.lang}.png" alt="${escape(t.rules.alt)}" width="${SIZE[t.lang][0]}" height="${SIZE[t.lang][1]}" loading="lazy"></a>${links(t.rules)}</div>
</div>
</section>

<section class="cut" aria-labelledby="cut">
<div class="wide">
<div class="text"><h2 id="cut">${t.cut.name}</h2>${paragraphs(t.cut.text)}
<div class="power"><button type="button" id="plug" data-off="${escape(t.cut.off)}" data-on="${escape(t.cut.on)}">${escape(t.cut.on)}</button>
<svg viewBox="0 0 180 72" width="180" height="72" aria-hidden="true"><path class="cord in" d="M60 36C100 42 120 36 180 36"/><path class="cord out" d="M104 52C124 56 140 44 180 36"/><rect class="wall" x="1" y="6" width="12" height="60" rx="2"/><rect class="wall" x="11" y="16" width="8" height="40" rx="2"/><g><path class="pins" d="M6 29h16M6 43h16"/><path d="M20 18h16q12 0 16 10h8v16h-8q-4 10-16 10H20z"/></g></svg></div>
</div>
<div class="machine">
<div id="happens" aria-live="polite">${["before", "after"].map((when) => `<div data-when="${when}"${when === "after" ? " hidden" : ""}>${paragraphs(cut[t.lang][when].story)}</div>`).join("")}</div>
<div class="cache"><h3>${escape(t.cut.cache)}</h3><div class="bytes" data-when="before" aria-hidden="true">${bytes(cut[t.lang].before.cache)}</div><p data-when="after" hidden>${escape(t.cut.gone)}</p></div>
<div class="disk"><h3>${escape(t.cut.platter)}</h3>${["before", "after"].map((when) => `<div class="bytes" data-when="${when}"${when === "after" ? " hidden" : ""} aria-hidden="true">${bytes(cut[t.lang][when].platter)}</div>`).join("")}</div>
<p class="links"><a class="main" data-when="before" href="${t.cut.url}">${escape(t.cut.open)}</a><a class="main" data-when="after" hidden href="${t.cut.url}${escape(cut.link)}">${escape(t.cut.go)}</a> <a href="${t.cut.repo}">${escape(t.code)}</a></p>
</div>
</div>
</section>

<section class="sieve" aria-labelledby="sieve">
<canvas aria-hidden="true"></canvas>
<div class="wide">
<div class="text"><h2 id="sieve">${t.sieve.name}</h2>${paragraphs(t.sieve.text(count(sieve.rows)))}</div>
<form>
<label for="word">${escape(t.sieve.ask)}</label>
<div><input id="word" name="word" type="search" autocomplete="off" spellcheck="false"><button>${escape(t.sieve.go)}</button></div>
<p>${t.sieve.words.map((word) => `<button type="button" data-word="${word}">${word}</button>`).join(" ")}</p>
<output for="word" data-says="${escape(JSON.stringify({ ...t.sieve.says, all: t.sieve.says.all.replace("{n}", count(sieve.rows)) }))}">${escape(t.sieve.says.all.replace("{n}", count(sieve.rows)))}</output><small></small>
</form>
</div>
<div class="heap" role="img" aria-label="${escape(t.sieve.heap)}"></div>
<div class="under">
<p class="marks" aria-hidden="true">${marks.map(([amount, at]) => `<span style="left:${(at * 100).toFixed(2)}%">${count(amount)} €</span>`).join("")}</p>
<div class="wide"><table aria-label="${escape(t.sieve.first)}"><tbody>${sieve.first.map((cells) => `<tr>${cells.map((text) => `<td>${escape(text)}</td>`).join("")}</tr>`).join("")}</tbody></table>
<p class="links"><a class="main" href="${t.sieve.url}">${escape(t.sieve.open)}</a> <a href="${t.sieve.repo}">${escape(t.code)}</a></p></div>
</div>
<script type="application/json" id="ledger">${JSON.stringify({ counts: sieve.counts, column: sieve.column, rows: sieve.rows, bytes: sieve.bytes, shown: { length: sieve.first.length, columns: sieve.columns } })}</script>
</section>

<section class="law" aria-labelledby="law">
<div class="wide">
<div class="text"><h2 id="law">${t.law.name}</h2>${paragraphs(t.law.text)}<p class="links"><a href="${t.law.repo}">${escape(t.code)}</a></p></div>
<div>
<form action="${t.law.url}">
<label for="query">${escape(t.law.ask)}</label>
<div><input id="query" name="q" type="search" lang="fr" autocomplete="off" spellcheck="false" value="${escape(law.query)}" required><button>${escape(t.law.go)}</button></div>
</form>
<blockquote lang="fr"><p>${escape(law.article.text)}</p><p class="source"><a href="${t.law.url}#q=${encodeURIComponent(law.query)}&amp;${law.article.link}">${escape(t.law.article(law.article))}</a></p></blockquote>
</div>
</div>
<figure>${band}<figcaption class="wide">${escape(t.law.band(facts))}</figcaption></figure>
</section>

<section class="merge" aria-labelledby="merge">
<div class="cloth"><h2 id="merge" class="wide"><span class="hidden">${t.merge.name}</span><span class="name">${stitched}</span></h2></div>
<div class="wide">
<div class="text">${paragraphs(t.merge.text)}
<fieldset class="sides"><legend>${escape(t.merge.ask)}</legend>
${["a", "b"].map((side) => `<label class="${side}"><input type="checkbox" name="${side}" checked><span><b>${escape(t.merge.sides[side][0])}</b> ${escape(t.merge.sides[side][1])}</span></label>`).join("\n")}
</fieldset></div>
<div class="sheet"><table aria-label="${escape(t.merge.caption)}"><tbody lang="${t.lang}">${sheetRows(merge[t.lang], "ab--")}</tbody></table></div>
<div class="asks"><p id="left" aria-live="polite" data-says="${escape(JSON.stringify(t.merge.left))}">${escape(t.merge.left.two)}</p>
<div id="questions">${t.merge.questions.map(({ about, a, b }, i) => `<div role="group" aria-label="${escape(about)}" data-question="${i}"><span>${escape(about)}</span><button type="button" value="a" aria-pressed="false">${escape(a)}</button><button type="button" value="b" aria-pressed="false">${escape(b)}</button></div>`).join("\n")}</div>
<p class="links"><a class="main" href="${t.merge.url}">${escape(t.merge.go)}</a> <a href="${t.merge.repo}">${escape(t.code)}</a></p></div>
</div>
<script type="application/json" id="states">${JSON.stringify(merge[t.lang]).replace(/</g, "\\u003c")}</script>
</section>

<section class="more wide" aria-labelledby="more">
<h2 id="more">${escape(t.more)}</h2>
<ul>
${others}
</ul>
</section>

<section class="work wide" id="contact" aria-labelledby="work">
<h2 id="work">${escape(t.work.title)}</h2>
<div>${paragraphs(t.work.text)}<p class="links"><a class="main" href="${escape(request)}">${escape(t.work.go)}</a> <a href="/portfolio/fiche-profil.html">${escape(t.work.sheet)}</a></p></div>
</section>
</main>
<footer class="wide"><p>${escape(t.credits)}</p><p><a href="${profile}/Imtoocompedidiv.github.io">${escape(t.source)}</a> <a href="${profile}?tab=repositories">${escape(t.all)}</a></p></footer>
<script type="module" src="/app.js"></script>
<script type="module" src="/sieve.js"></script>
</body>
</html>
`;
}

/** Width and height written in the header of a PNG file. */
const size = (path) => { const b = readFileSync(new URL(`../${path}`, import.meta.url)); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };
const SIZE = { fr: size("public/diagram-fr.png"), en: size("public/diagram-en.png") };

const out = new URL("../dist/", import.meta.url);
rmSync(out, { recursive: true, force: true });
mkdirSync(new URL("en/", out), { recursive: true });
cpSync(new URL("../public/", import.meta.url), out, { recursive: true });
for (const file of ["style.css", "app.js", "sheet.js", "sieve.js", "boot.json"]) cpSync(new URL(`../src/${file}`, import.meta.url), new URL(file, out));
writeFileSync(new URL("index.html", out), page(words.fr));
writeFileSync(new URL("en/index.html", out), page(words.en));
