// The small AI on a bare built page, with the rule of the real page (scripts/only-here.ts), in a real browser.
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { TestContext } from "node:test";
import { chromium, type Browser, type Page } from "playwright";
import { RULE } from "../scripts/only-here.ts";

export const NEEDS = "'wasm-unsafe-eval'"; // lets the page start WebAssembly, and nothing else
export const rule = RULE.includes(NEEDS) ? RULE : RULE.replace("script-src 'self'", `script-src 'self' ${NEEDS}`);
const root = join(import.meta.dirname, "ai-page"), pub = join(import.meta.dirname, "..", "public");

// True when the test can't run here. The check machine must always run it.
export function missing(t: TestContext): boolean {
  if (existsSync(join(pub, "models/list.json"))) return false;
  assert.ok(!process.env.CI, "the check machine needs the models first: npm run models");
  t.skip("the models aren't here: npm run models");
  return true;
}
export async function aiPage(t: TestContext, job: (p: Page, url: string, browser: Browser) => Promise<void>, o: { rule?: string; publicDir?: string | false } = {}): Promise<void> {
  const browser = await chromium.launch().catch(() => null);
  if (!browser) { assert.ok(!process.env.CI, "the check machine needs a browser for this test"); return t.skip("no browser here: npx playwright install chromium"); }
  const out = mkdtempSync(join(tmpdir(), "ai-")), { build, preview } = await import("vite");
  const shared = { configFile: false, root, logLevel: "error", publicDir: o.publicDir ?? pub } as const;
  const plugins = [{ name: "rule", transformIndexHtml: () => [{ tag: "meta", attrs: { "http-equiv": "Content-Security-Policy", content: o.rule ?? rule }, injectTo: "head-prepend" as const }] }];
  await build({ ...shared, plugins, build: { outDir: out, emptyOutDir: true } });
  const server = await preview({ ...shared, build: { outDir: out }, preview: { port: 0 } }), url = server.resolvedUrls!.local[0];
  try {
    const c = await browser.newContext(), asked: string[] = [], p = await c.newPage();
    c.on("request", (r) => { if (!r.url().startsWith(url) && !/^(blob|data):/.test(r.url())) asked.push(r.url()); });
    await p.goto(url);
    await p.waitForFunction(() => "ai" in window);
    await job(p, url, browser);
    assert.deepEqual(asked, [], "it asked another address");
  } finally {
    await browser.close();
    await new Promise((r) => server.httpServer.close(r));
    rmSync(out, { recursive: true, force: true });
  }
}
