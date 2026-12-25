/** Opens the installed Chrome, or the browser whose path is in CHROME, or another engine by name. */
import * as playwright from "playwright-core";
export function openBrowser(engine = "chromium") {
  const options = engine !== "chromium" ? {} : process.env.CHROME ? { executablePath: process.env.CHROME } : { channel: "chrome" };
  return playwright[engine].launch({ headless: true, ...options });
}
