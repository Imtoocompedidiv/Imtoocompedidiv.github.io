// Opens both versions at three widths and fails on anything a visitor would
// trip over: an error, a missing file, a page wider than the screen, a dead
// anchor, a tape that does not move. The sieve asks for the engine of Tamis,
// which comes from its site, or from the address in TAMIS.
import http from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { openBrowser } from "./browser.mjs";

const root = new URL("../dist/", import.meta.url).pathname.replace(/^\/([A-Z]:)/, "$1");
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".json": "application/json", ".png": "image/png", ".jpg": "image/jpeg" };
const tamis = process.env.TAMIS ?? "https://imtoocompedidiv.github.io/tamis/";
const server = http.createServer(async (request, response) => {
  const path = decodeURIComponent(new URL(request.url, "http://local").pathname);
  try {
    if (path.startsWith("/tamis/")) {
      const answer = await fetch(new URL(path.slice(7), tamis));
      response.writeHead(answer.status, { "content-type": answer.headers.get("content-type") }).end(new Uint8Array(await answer.arrayBuffer()));
      return;
    }
    const file = join(root, path.endsWith("/") ? `${path}index.html` : path);
    const body = await readFile(file);
    response.writeHead(200, { "content-type": types[extname(file)] ?? "application/octet-stream" }).end(body);
  } catch { response.writeHead(404).end(); }
}).listen(0);
await new Promise((done) => server.once("listening", done));
const base = `http://localhost:${server.address().port}`;
const browser = await openBrowser();
const faults = [];
for (const path of ["/", "/en/"]) for (const width of [360, 820, 1440]) {
  const page = await browser.newPage({ viewport: { width, height: 900 } });
  const say = (text) => faults.push(`${path} at ${width}: ${text}`);
  page.on("pageerror", (error) => say(error.message));
  page.on("response", (answer) => answer.status() >= 400 && say(`${answer.status()} ${answer.url()}`));
  await page.goto(base + path);
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  if (wide > 0) say(`${wide} px wider than the screen`);
  const dead = await page.evaluate(() => [...document.querySelectorAll('a[href^="#"]')].filter((a) => !document.querySelector(a.hash)).map((a) => a.hash));
  if (dead.length) say(`dead anchors ${dead}`);
  await page.focus("#position");
  await page.keyboard.press("Home");
  await page.waitForFunction(() => document.querySelector("#counter").textContent.trim() === "0" && !document.querySelector("#terminal").textContent);
  await page.keyboard.press("End");
  await page.waitForFunction(() => document.querySelector("#terminal").textContent.endsWith("~ # "));
  await page.fill("#seed", "Zoé & co");
  await page.route("**/nulle-part/**", (route) => route.fulfill({ body: "ok" }));
  await Promise.all([page.waitForURL(/nulle-part\/#Zo%C3%A9%20%26%20co$/), page.click(".map button")]);
  await page.goto(base + path);
  await page.click("#plug");
  if (!(await page.isVisible('.cut a[href*="#life="]')) || (await page.isVisible(".cache .bytes"))) say("the machine is still on");
  await page.click("#plug");
  if (!(await page.isVisible(".cache .bytes"))) say("the machine is still off");
  const total = () => page.locator(".sheet .total td").last().innerText().then((text) => text.replace(/\D/g, ""));
  if ((await total()) !== "479300") say("the merge does not start with both sides");
  await page.click('.sides [name="b"]');
  if ((await total()) !== "436400" || (await page.isVisible("#questions"))) say("one side alone leaves nothing to settle");
  await page.click('.sides [name="b"]');
  await page.click('[data-question="0"] [value="b"]');
  await page.click('[data-question="1"] [value="b"]');
  if ((await total()) !== "417300" || (await page.locator(".torn, .asked").count())) say("the answers do not settle the merge");
  const cropped = await page.evaluate(() => [...document.querySelectorAll(".sheet td, .torn span")].filter((cell) => cell.scrollWidth > cell.clientWidth + 1).map((cell) => cell.textContent));
  if (cropped.length) say(`cropped cells: ${cropped}`);
  if (width !== 820) {
    const says = (text) => page.waitForFunction((text) => document.querySelector(".sieve output").textContent.replace(/\D/g, "").startsWith(text), text, { timeout: 90000 });
    await page.click('[data-word="geneve"]');
    await says("60826");
    if (!(await page.locator(".sieve tbody").innerText()).includes("Agathe Robert")) say("the sieve does not show what it kept");
    await page.fill("#word", "");
    await says("1648405");
  }
  await page.fill("#query", "bail d'habitation & congé");
  await page.route("**/repere/**", (route) => route.fulfill({ body: "ok" }));
  await Promise.all([page.waitForURL(/repere\/#q=bail%20d'habitation%20%26%20cong%C3%A9$/), page.click(".law button")]);
  await page.close();
}
await browser.close();
server.close();
console.log(faults.length ? faults.join("\n") : "both versions ok at 360, 820 and 1440 px");
process.exit(faults.length ? 1 : 0);
