// The whole way in a real browser: pick files, make the film, look at the file it gives. Clips: tests/clips (made by
// ffmpeg, see tests/clips/README.md). Nothing may be asked from any other address while it works.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { ALL_FORMATS, BlobSource, Input } from "mediabunny";
import { clip, site } from "./edit-site.ts";

test("files in, film out, in a browser", { timeout: 240_000 }, async (t) => {
  await site(t, async (p, _url, out) => {
    await t.test("mixed clips become a film of 15 seconds; files it can't open are named, and don't stop it", async () => {
      await p.locator("input[type=file]").setInputFiles(["sideways.mp4", "fast60.mov", "square.webm", "darkstart.mp4", "turned.jpg", "broken.mp4"].map(clip));
      await p.getByText("5 clips ready").waitFor();
      assert.match(await p.getByRole("alert").innerText(), /broken\.mp4/);
      await p.getByRole("button", { name: "Choose style" }).click();
      await p.getByLabel("Words at the start").fill("A day by the sea");
      await p.getByRole("button", { name: "Make my film" }).click();
      await p.getByRole("heading", { name: "Your film is ready" }).waitFor({ timeout: 180_000 });
      const said = (await p.locator(".ae-result dl").textContent())!;
      t.diagnostic(said);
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
      // Loud enough to hear, measured on the file itself.
      const peak = await p.evaluate(async (b64) => { const b = await new OfflineAudioContext(1, 1, 48000).decodeAudioData(Uint8Array.from(atob(b64), (x) => x.charCodeAt(0)).buffer); return b.getChannelData(0).reduce((a, x) => Math.max(a, Math.abs(x)), 0); }, readFileSync(file).toString("base64"));
      assert.ok(peak > 0.3, `peak ${peak}`);
    });
    await t.test("another version is another film; stopping goes back to the one that was there", async () => {
      await p.getByRole("button", { name: "Another version" }).click();
      await p.getByRole("button", { name: "Stop", exact: true }).click();
      await p.getByRole("heading", { name: "Your film is ready" }).waitFor();
      assert.equal(await p.evaluate(() => document.activeElement?.tagName), "H1", "the focus isn't lost");
      await p.getByRole("navigation", { name: "Steps" }).getByRole("button", { name: "Clips" }).click();
      await p.getByText("5 clips ready").waitFor();
    });
  });
});

test("what can't become a film is said, and nothing can be sent", { timeout: 120_000 }, async (t) => {
  await site(t, async (p) => {
    await t.test("one clip too short to fill a film", async () => {
      await p.locator("input[type=file]").setInputFiles(clip("short.mp4"));
      await p.getByText("1 clip ready").waitFor();
      await p.getByRole("button", { name: "Make my film" }).click();
      await p.getByRole("alert").getByText("There isn't enough").waitFor();
      await p.getByRole("button", { name: /^Take out/ }).click();
      await p.getByRole("heading", { name: "Your clips in. A film out." }).waitFor();
    });
    await t.test("a clip as iPhones film it opens, or is named", async () => {
      await p.locator("input[type=file]").setInputFiles(clip("hevc10.mov"));
      await p.getByText(/1 clip ready|can't open this kind of video/).first().waitFor();
      if (await p.getByRole("button", { name: /^Take out/ }).count()) await p.getByRole("button", { name: /^Take out/ }).click();
    });
    await t.test("two quick taps on the examples bring them once", async () => {
      await p.getByRole("button", { name: "Try with examples" }).dblclick();
      await p.getByText("5 clips ready").waitFor();
      await p.waitForTimeout(500);
      assert.equal(await p.getByText("5 clips ready").count(), 1);
    });
    await t.test("the browser itself refuses every other address", async () => {
      const went = await p.evaluate(async () => { try { await fetch("https://example.com/", { method: "POST", body: "x", mode: "no-cors" }); return "sent"; } catch { return "refused"; } });
      assert.equal(went, "refused");
      assert.match((await p.locator("meta[http-equiv='Content-Security-Policy']").getAttribute("content"))!, /connect-src 'self' blob: data:;/);
    });
  });
});
