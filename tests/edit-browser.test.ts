// The whole way in a real browser: pick files, make the film, look at the file it gives. Clips: tests/clips (made by
// ffmpeg, see tests/clips/README.md). Nothing may be asked from any other address while it works.
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { chromium, type Browser } from "playwright";
import { ALL_FORMATS, BlobSource, Input } from "mediabunny";

const start = async (): Promise<Browser | null> => {
  for (const way of [{}, { channel: "chrome" }]) try { return await chromium.launch(way); } catch { /* try the next one */ }
  return null;
};
const clip = (n: string) => join(import.meta.dirname, "clips", n);

test("files in, film out, in a browser", { timeout: 240_000 }, async (t) => {
  const browser = await start();
  if (!browser) { assert.ok(!process.env.CI, "the check machine needs a browser for this test"); return t.skip("no browser here: npx playwright install chromium"); }
  const out = mkdtempSync(join(tmpdir(), "edit-"));
  const { build, preview } = await import("vite");
  await build({ logLevel: "error", build: { outDir: out, emptyOutDir: true } });
  const server = await preview({ logLevel: "error", build: { outDir: out }, preview: { port: 4331, strictPort: false } });
  const url = server.resolvedUrls!.local[0];
  const c = await browser.newContext({ viewport: { width: 390, height: 800 }, serviceWorkers: "block", acceptDownloads: true }), asked: string[] = [], errors: string[] = [];
  c.on("request", (r) => { if (!r.url().startsWith(url) && !/^(blob|data):/.test(r.url())) asked.push(r.url()); if (r.method() !== "GET") asked.push(`${r.method()} ${r.url()}`); });
  const p = await c.newPage();
  p.on("pageerror", (e) => errors.push(e.message));
  try {
    await t.test("mixed clips become a film of 15 seconds; files it can't open are named, and don't stop it", async () => {
      await p.goto(url);
      await p.locator("input[type=file]").setInputFiles(["sideways.mp4", "fast60.mov", "square.webm", "darkstart.mp4", "turned.jpg", "broken.mp4"].map(clip));
      await p.getByText("5 clips ready").waitFor();
      assert.match(await p.getByRole("alert").innerText(), /broken\.mp4/);
      await p.getByLabel("Words at the start").fill("A day by the sea");
      await p.getByRole("button", { name: "Make my film" }).click();
      await p.getByRole("heading", { name: "Your film is ready" }).waitFor({ timeout: 180_000 });
      const said = await p.locator(".ae-result dl").innerText();
      t.diagnostic(said.replace(/\n/g, " "));
      assert.match(said, /All passed/);
      const [d] = await Promise.all([p.waitForEvent("download"), p.getByRole("button", { name: "Save" }).click()]);
      const file = process.env.KEEP_FILM ?? join(out, "film.mp4");
      await d.saveAs(file);
      const input = new Input({ source: new BlobSource(new Blob([readFileSync(file)])), formats: ALL_FORMATS }), v = (await input.getPrimaryVideoTrack())!;
      assert.deepEqual([await v.getDisplayWidth(), await v.getDisplayHeight()], [1080, 1920]);
      assert.ok(Math.abs((await v.computeDuration()) - 15) < 0.04);
      assert.equal((await v.computePacketStats()).packetCount, 450);
      assert.ok(Math.abs((await (await input.getPrimaryAudioTrack())!.computeDuration()) - 15) < 0.1);
      input.dispose();
    });
    await t.test("another version is another film; stopping goes back with the clips still there", async () => {
      await p.getByRole("button", { name: "Another version" }).click();
      await p.getByRole("button", { name: "Stop" }).click();
      await p.getByText("5 clips ready").waitFor();
    });
    await t.test("too little says so", async () => {
      while (await p.getByRole("button", { name: /^Take out/ }).count()) await p.getByRole("button", { name: /^Take out/ }).first().click();
      await p.getByRole("heading", { name: "Your clips in. A film out." }).waitFor();
    });
    assert.deepEqual(asked, [], "it asked another address, or sent something");
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
    await new Promise((r) => server.httpServer.close(r));
    rmSync(out, { recursive: true, force: true });
  }
});
