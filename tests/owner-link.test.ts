// A website connected to the service shows its owner the way to the admin page. Without the service there is no link.
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { test } from "node:test";
import { chromium, type Browser } from "playwright";

const start = async (): Promise<Browser | null> => {
  for (const way of [{}, { channel: "chrome" }]) {
    try { return await chromium.launch(way); } catch { /* try the next one */ }
  }
  return null;
};

for (const [connected, ownerLink] of [[true, true], [false, true], [true, false]]) {
  test(`the owner's link on a website, ${connected ? "connected" : "not connected"}, ${ownerLink ? "link on" : "link off"}`, { timeout: 120_000 }, async (t) => {
    const browser = await start();
    if (!browser) {
      assert.ok(!process.env.CI, "the check machine needs a browser for this test");
      return t.skip("no browser here: npx playwright install chromium");
    }
    const out = mkdtempSync(join(tmpdir(), "owner-"));
    process.env.VITE_SUPABASE_URL = connected ? "http://stand.test" : "";
    process.env.VITE_SUPABASE_KEY = connected ? "sb_publishable_sample" : "";
    const { build, preview } = await import("vite");
    const shop = resolve("src/templates/shop/index.tsx");
    await build({
      logLevel: "error",
      build: { outDir: out, emptyOutDir: true },
      plugins: [{
        name: "shop-as-project",
        enforce: "pre",
        resolveId: (id: string) => (id.endsWith("app/index.tsx") ? shop : null),
        transform: (code: string, id: string) => (!ownerLink && id.endsWith("src/app.config.ts") ? code.replace("ownerLink: true,", "ownerLink: false,") : null),
      }],
    });
    const server = await preview({ logLevel: "error", build: { outDir: out }, preview: { port: 0 } });
    try {
      const page = await (await browser.newContext({ serviceWorkers: "block" })).newPage();
      await page.route("http://stand.test/**", (r) => r.fulfill({ contentType: "application/json", headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*" }, body: "[]" }));
      await page.goto(server.resolvedUrls!.local[0]);
      await page.locator("footer.site-foot").waitFor();
      const link = page.getByRole("link", { name: "Owner sign in" });
      assert.equal(await link.count(), connected && ownerLink ? 1 : 0);
      if (connected && ownerLink) {
        await link.click();
        await page.getByText("Sign in first").waitFor({ timeout: 15_000 });
      }
    } finally {
      await browser.close();
      await new Promise((done) => server.httpServer.close(done));
      rmSync(out, { recursive: true, force: true });
    }
  });
}
