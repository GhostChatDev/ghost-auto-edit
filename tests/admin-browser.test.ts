// The admin page in a real browser, against a stand-in for the service: draft, Save, what visitors see, messages.
// The shop template stands in for the project. Nothing in src/app is changed.
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { test } from "node:test";
import { chromium, type Browser, type Route } from "playwright";

const start = async (): Promise<Browser | null> => {
  for (const way of [{}, { channel: "chrome" }]) {
    try { return await chromium.launch(way); } catch { /* try the next one */ }
  }
  return null;
};

test("admin page in a browser, against a stand-in service", { timeout: 120_000 }, async (t) => {
  const browser = await start();
  if (!browser) {
    assert.ok(!process.env.CI, "the check machine needs a browser for this test");
    return t.skip("no browser here: npx playwright install chromium");
  }
  const out = mkdtempSync(join(tmpdir(), "admin-"));
  process.env.VITE_SUPABASE_URL = "http://stand.test";
  process.env.VITE_SUPABASE_KEY = "sb_publishable_sample";
  const { build, preview } = await import("vite");
  const shop = resolve("src/templates/shop/index.tsx");
  await build({
    logLevel: "error",
    build: { outDir: out, emptyOutDir: true },
    plugins: [{ name: "shop-as-project", enforce: "pre", resolveId: (id: string) => (id.endsWith("app/index.tsx") ? shop : null) }],
  });
  const server = await preview({ logLevel: "error", build: { outDir: out }, preview: { port: 4319, strictPort: false } });
  const url = server.resolvedUrls!.local[0];

  let saved: unknown = null;
  const letters = Array.from({ length: 201 }, (_, i) => ({ id: 201 - i, sent_at: "2020-01-01T00:00:00Z", about: "contact", name: `Sample ${201 - i}`, email: "alex@example.com", message: "Sample message.", done: false }));
  const user = { id: "u1", email: "admin@example.com", user_metadata: { name: "Sample Admin" }, aud: "authenticated" };
  const stand = (route: Route) => {
    const q = route.request(), u = new URL(q.url()), p = u.pathname;
    const send = (body: unknown) => route.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" }, body: JSON.stringify(body) });
    if (q.method() === "OPTIONS") return send({});
    if (p.endsWith("/rpc/is_admin")) return send(true);
    if (p.endsWith("/rpc/publish")) { saved = (q.postDataJSON() as { d: unknown }).d; return send(1); }
    if (p.endsWith("/content")) return send(saved ? [{ data: saved, version: 1 }] : []);
    if (p.endsWith("/letters")) { const lt = u.searchParams.get("id"); return send(letters.filter((l) => !lt || l.id < Number(lt.slice(3))).slice(0, 200)); }
    if (p.includes("/auth/")) return send(p.endsWith("/user") ? user : {});
    return send([]);
  };
  const open = async (signedIn: boolean) => {
    const c = await browser.newContext({ viewport: { width: 390, height: 800 }, serviceWorkers: "block" });
    await c.route("http://stand.test/**", stand);
    const session = JSON.stringify({ access_token: "a.b.c", refresh_token: "r", token_type: "bearer", expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user });
    if (signedIn) await c.addInitScript(`localStorage.setItem("account", ${JSON.stringify(session)})`);
    return c.newPage();
  };
  try {
    const admin = await open(true);
    await admin.goto(`${url}#/admin`);
    await admin.getByLabel(/price/i).first().fill("99");
    assert.equal(saved, null, "a draft is not saved");
    await admin.getByText("Messages", { exact: true }).click();
    await admin.getByRole("button", { name: "Show older messages" }).click();
    await admin.getByText("Sample 1 ·").waitFor();
    await admin.getByText("Website", { exact: true }).click();
    await admin.getByRole("button", { name: "Save", exact: true }).click();
    await admin.getByText("Saved. Visitors see it now.").waitFor();
    const visitor = await open(false);
    await visitor.goto(url);
    await visitor.locator(".goods strong", { hasText: "99" }).first().waitFor();
  } finally {
    await browser.close();
    await new Promise((done) => server.httpServer.close(done));
    rmSync(out, { recursive: true, force: true });
  }
});
