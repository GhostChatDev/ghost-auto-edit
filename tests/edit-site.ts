// The finished app in a real browser, for the edit-browser tests. Every request to another address is written down.
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { TestContext } from "node:test";
import { chromium, type Browser, type Page } from "playwright";

export const start = async (): Promise<Browser | null> => {
  for (const way of [{}, { channel: "chrome" }]) try { return await chromium.launch(way); } catch { /* try the next one */ }
  return null;
};
export const clip = (n: string) => join(import.meta.dirname, "clips", n);

export async function site(t: TestContext, job: (p: Page, url: string, out: string) => Promise<void>, config?: string): Promise<void> {
  const browser = await start();
  if (!browser) { assert.ok(!process.env.CI, "the check machine needs a browser for this test"); return t.skip("no browser here: npx playwright install chromium"); }
  const out = mkdtempSync(join(tmpdir(), "edit-")), { build, preview } = await import("vite");
  await build({ logLevel: "error", ...(config ? { configFile: config } : {}), build: { outDir: out, emptyOutDir: true } }).catch(async (e: unknown) => { await browser.close(); throw e; }); // else the open browser keeps the run from ending
  const server = await preview({ logLevel: "error", ...(config ? { configFile: config } : {}), build: { outDir: out }, preview: { port: 0 } }), url = server.resolvedUrls!.local[0];
  const c = await browser.newContext({ viewport: { width: 390, height: 800 }, serviceWorkers: "block", acceptDownloads: true }), asked: string[] = [], errors: string[] = [];
  c.on("request", (r) => { if (!r.url().startsWith(url) && !/^(blob|data):/.test(r.url())) asked.push(r.url()); if (r.method() !== "GET") asked.push(`${r.method()} ${r.url()}`); });
  const p = await c.newPage();
  p.on("pageerror", (e) => errors.push(e.message));
  try {
    await p.goto(url);
    await job(p, url, out);
    assert.deepEqual(asked, [], "it asked another address, or sent something");
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
    await new Promise((r) => server.httpServer.close(r));
    rmSync(out, { recursive: true, force: true });
  }
}
