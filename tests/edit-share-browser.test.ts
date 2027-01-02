// Out of the app and into it: sharing, a project, Ghost Media, and a clip only ffmpeg can open.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import type { FrameLocator, Page } from "playwright";
import { clip, site } from "./edit-site.ts";

const root = join(import.meta.dirname, "..");
if (!existsSync(join(root, "public/ffmpeg/list.json"))) execFileSync(process.execPath, ["--experimental-strip-types", "--no-warnings", join(root, "scripts/ffmpeg.ts")], { cwd: root });
const quick = async (p: Page | FrameLocator) => { await p.getByRole("button", { name: "Settings" }).click(); await p.locator("summary", { hasText: /^Picture/ }).click(); await p.getByRole("button", { name: "Quick", exact: true }).click(); await p.getByRole("button", { name: "Done", exact: true }).click(); };
const film = async (p: Page | FrameLocator) => { await p.getByRole("button", { name: "Make my film", exact: true }).click(); await p.getByRole("heading", { name: "Your film is ready" }).waitFor({ timeout: 150_000 }); };

test("a mark in the corner, 60 pictures a second, sharing and a project", { timeout: 280_000 }, async (t) => {
  await site(t, async (p) => {
    const btn = (name: string) => p.getByRole("button", { name, exact: true }), sheet = p.getByRole("dialog");
    await p.evaluate(() => { const w = window as unknown as { shared: unknown[]; may: boolean }; w.shared = []; w.may = true; Object.assign(navigator, { canShare: () => w.may, share: async (x: { files: File[]; text?: string }) => { w.shared.push([x.files[0].name, x.files[0].type, x.files[0].size > 10_000, x.text ?? null]); } }); });
    await btn("Settings").click(); await p.getByLabel("Name in the corner").fill("@anabakes"); await sheet.locator("input[type=file]").setInputFiles(clip("turned.jpg")); await sheet.getByAltText("Your logo").waitFor(); await p.getByLabel("Which corner").selectOption("top left");
    for (const s of [/^Picture/, /^Saving and sharing/]) await p.locator("summary", { hasText: s }).click();
    await btn("60").click(); await btn("Quick").click(); await p.getByLabel("Words for every post").fill("#cake"); await p.getByLabel("Name of the saved file").fill("ana"); await btn("Done").click();
    await p.locator("input[type=file]").setInputFiles(["sideways.mp4", "square.webm", "turned.jpg"].map(clip)); await p.getByText("3 clips ready").waitFor(); await film(p);
    assert.match((await p.locator(".ae-result dl").textContent())!, /All passed/);
    await btn("Share").click(); assert.equal(await p.getByLabel("Words for the post").inputValue(), "#cake"); await btn("Share the film").click(); await sheet.getByText(/^Shared/).waitFor();
    assert.deepEqual(await p.evaluate(() => (window as unknown as { shared: unknown[] }).shared), [["ana-1.mp4", "video/mp4", true, null]]);
    await t.test("the project is a .zip with every clip, the sound and the words, and it says what it is", async () => {
      const dir = mkdtempSync(join(tmpdir(), "project-"));
      try {
        await p.getByText("Go on with it on a computer").click(); const [d] = await Promise.all([p.waitForEvent("download"), btn("Save as a project").click()]); assert.equal(d.suggestedFilename(), "ana-1-hyperframes.zip"); await d.saveAs(join(dir, "a.zip"));
        execFileSync("python3", ["-c", "import zipfile,sys;zipfile.ZipFile(sys.argv[1]).extractall(sys.argv[2])", join(dir, "a.zip"), dir]);
        const page = readFileSync(join(dir, "index.html"), "utf8"), asks = [...new Set([...page.matchAll(/assets\/[\w.-]+/g)].map((m) => m[0]))]; assert.ok(asks.length >= 5, asks.join(" ")); for (const f of asks) assert.ok(existsSync(join(dir, f)), f);
        assert.match(readFileSync(join(dir, "READ-ME.txt"), "utf8"), /Ghost Code/); assert.match(readFileSync(join(dir, "assets/cards.js"), "utf8"), /overlay/);
      } finally { rmSync(dir, { recursive: true }); }
    });
    await t.test("shared is as good as saved; where sharing isn't possible the ways to post are shown", async () => {
      await btn("Close").click(); await btn("New film").click(); await p.getByRole("heading", { name: "Your clips in. A film out." }).waitFor();
      await p.evaluate(() => { (window as unknown as { may: boolean }).may = false; }); await p.locator("input[type=file]").setInputFiles(["turned.jpg", "square.webm"].map(clip)); await p.getByText("2 clips ready").waitFor(); await film(p);
      await btn("Share").click(); assert.equal(await sheet.getByRole("link").count(), 4); await Promise.all([p.waitForEvent("download"), btn("Save the film").click()]);
    });
  });
});

test("Ghost Media hands over clips and takes the film back; a stranger's page gets nothing", { timeout: 200_000 }, async (t) => {
  await site(t, async (p, url) => {
    await p.route("**/host", (r) => r.fulfill({ contentType: "text/html", body: `<body style="margin:0"><iframe src="${url}" style="border:0;width:390px;height:800px"></iframe>` }));
    await p.goto(`${url}host`); const app = p.frameLocator("iframe");
    await app.getByRole("button", { name: "Pick photos and videos" }).or(app.getByText("Pick photos and videos")).first().waitFor(); assert.equal(await app.getByRole("button", { name: "From Ghost Media" }).count(), 0, "nobody said hello yet");
    await p.evaluate(() => { const w = window as unknown as { got: { type: string; name?: string; size?: number }[] }, f = document.querySelector("iframe")!; w.got = []; addEventListener("message", (e) => { w.got.push({ type: e.data.type, name: e.data.name, size: e.data.film?.size }); if (e.data.type === "autoedit:film") f.contentWindow!.postMessage({ type: "ghostchat:kept", ok: true }, "*"); }); f.contentWindow!.postMessage({ type: "ghostchat:media", v: 1, library: true }, "*"); });
    await app.getByRole("button", { name: "From Ghost Media" }).click(); await p.waitForFunction(() => (window as unknown as { got: { type: string }[] }).got.some((x) => x.type === "autoedit:library"));
    const files = ["square.webm", "turned.jpg"].map((n) => ({ n, b: readFileSync(clip(n)).toString("base64") }));
    await p.evaluate((all) => { const files = all.map(({ n, b }) => new File([Uint8Array.from(atob(b), (c) => c.charCodeAt(0))], n)); document.querySelector("iframe")!.contentWindow!.postMessage({ type: "ghostchat:clips", files }, "*"); }, files);
    await app.getByText("2 clips ready").waitFor(); await quick(app); await film(app);
    await app.getByRole("button", { name: "Share", exact: true }).click(); await app.getByRole("button", { name: "Put it in my library" }).click(); await app.getByText("It is in your Ghost Media library").waitFor();
    const got = await p.evaluate(() => (window as unknown as { got: { type: string; name?: string; size?: number }[] }).got.at(-1)!); assert.equal(got.type, "autoedit:film"); assert.equal(got.name, "auto-edit-1.mp4"); assert.ok(got.size! > 10_000);
  });
});

test("an old kind of video is turned into one that opens, and a file that is none is said so", { timeout: 200_000 }, async (t) => {
  await site(t, async (p) => {
    await p.locator("input[type=file]").setInputFiles([clip("old.wmv"), clip("broken.mp4")]); await p.getByText(/Converting old.wmv/).waitFor({ timeout: 30_000 }); await p.getByText("1 clip ready").waitFor({ timeout: 120_000 }); await p.locator(".ae-wrong", { hasText: "broken.mp4" }).waitFor({ timeout: 60_000 });
    assert.match((await p.locator(".ae-long").first().textContent())!, /1, 3 s/); await quick(p); await film(p); assert.match((await p.locator(".ae-result dl").textContent())!, /All passed/);
  });
});
