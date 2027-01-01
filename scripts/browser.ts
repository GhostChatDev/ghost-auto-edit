// Shared by `npm run check` and `npm run shots`: opens the built app in a real browser.
import { existsSync } from "node:fs";
import type { Browser, Page } from "playwright";

export async function open(): Promise<{ url: string; browser: Browser; close: () => Promise<void> }> {
  if (!existsSync("dist/index.html")) throw new Error("Nothing is built yet. Run: npm run build");
  const { preview } = await import("vite");
  const { chromium } = await import("playwright");
  const server = await preview({ preview: { port: 4317, strictPort: false }, logLevel: "error" });
  try {
    const browser = await chromium.launch();
    return { url: server.resolvedUrls!.local[0].replace(/\/$/, ""), browser, close: async () => { await browser.close(); await new Promise((r) => server.httpServer.close(r)); } };
  } catch (e) {
    server.httpServer.close();
    throw new Error(`The browser couldn't start. Install it once with: npx playwright install chromium\n${String(e).split("\n")[0]}`);
  }
}
// The page is drawn, with its fonts.
export async function ready(page: Page) {
  await page.locator("#root main").first().waitFor({ state: "attached" });
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
}
// Fills an app with its example content, so there is something to look at.
export async function fill(page: Page) {
  const skip = page.getByRole("button", { name: "Skip", exact: true });
  if (await skip.isVisible().catch(() => false)) await skip.click(); // past the welcome steps
  const b = page.getByRole("button", { name: "Try with examples" }).first();
  if (await b.isVisible().catch(() => false)) await b.click();
  await page.waitForTimeout(80);
}
// Runs jobs a few at a time.
export async function pool<T>(jobs: (() => Promise<T>)[], many = 4): Promise<T[]> {
  const out: T[] = [];
  let next = 0;
  await Promise.all(Array.from({ length: many }, async () => { while (next < jobs.length) { const n = next++; out[n] = await jobs[n](); } }));
  return out;
}
