// Prints the share image, public/preview.jpg, from a page already built and served at SITE.
import { openBrowser } from "./browser.mjs";
const browser = await openBrowser();
const page = await browser.newPage({ viewport: { width: 1280, height: 640 } });
await page.goto(process.env.SITE ?? "http://localhost:4630");
await page.waitForLoadState("networkidle");
await page.screenshot({ path: "public/preview.jpg", type: "jpeg", quality: 88 });
await browser.close();
