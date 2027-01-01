// On a website, the link in a "forgot password" email comes back to the front page. It must still ask for a new password.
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

test("a password email link on a website opens 'Choose a new password'", { timeout: 120_000 }, async (t) => {
  const browser = await start();
  if (!browser) {
    assert.ok(!process.env.CI, "the check machine needs a browser for this test");
    return t.skip("no browser here: npx playwright install chromium");
  }
  const out = mkdtempSync(join(tmpdir(), "email-link-"));
  process.env.VITE_SUPABASE_URL = "http://stand.test";
  process.env.VITE_SUPABASE_KEY = "sb_publishable_sample";
  const { build, preview } = await import("vite");
  const shop = resolve("src/templates/shop/index.tsx");
  await build({
    logLevel: "error",
    build: { outDir: out, emptyOutDir: true },
    plugins: [{ name: "shop-as-project", enforce: "pre", resolveId: (id: string) => (id.endsWith("app/index.tsx") ? shop : null) }],
  });
  const server = await preview({ logLevel: "error", build: { outDir: out }, preview: { port: 0 } });
  try {
    const page = await (await browser.newContext({ serviceWorkers: "block" })).newPage();
    const user = { id: "00000000-0000-0000-0000-000000000001", email: "alex@example.com", aud: "authenticated", user_metadata: {} };
    await page.route("http://stand.test/**", (r) => r.fulfill({
      contentType: "application/json",
      headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*" },
      body: r.request().url().includes("/auth/v1/user") ? JSON.stringify(user) : "[]",
    }));
    await page.goto(`${server.resolvedUrls!.local[0]}#access_token=sample&refresh_token=sample&expires_in=3600&token_type=bearer&type=recovery`);
    await page.getByRole("heading", { name: "Choose a new password" }).waitFor({ timeout: 15_000 });
    assert.ok((await page.getByLabel("New password").count()) >= 1, "there is a box for the new password");
  } finally {
    await browser.close();
    await new Promise((done) => server.httpServer.close(done));
    rmSync(out, { recursive: true, force: true });
  }
});
