// What Comet Kit makes, in the app: a ready hero, a thing and a song, and a film of them in another shape.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { clip, site } from "./edit-site.ts";
import { box } from "./thing.ts";

const ready = JSON.parse(readFileSync(new URL("../public/heroes/list.json", import.meta.url), "utf8")) as { id: string; name: string; moves: [string, number][] }[];
test("every ready hero is there with its picture, and the list tells its moves", () => {
  assert.ok(ready.length >= 8);
  for (const r of ready) { assert.equal(readFileSync(new URL(`../public/heroes/${r.id}.glb`, import.meta.url)).toString("latin1", 0, 4), "glTF"); assert.ok(readFileSync(new URL(`../public/heroes/${r.id}.webp`, import.meta.url)).length > 2_000); assert.ok(r.moves.filter(([, s]) => s > 0).length >= 3, r.id); }
});
test("a hero, a thing and a song of Comet Kit become a film", { timeout: 280_000 }, async (t) => {
  await site(t, async (p) => {
    const btn = (name: string) => p.getByRole("button", { name, exact: true }), sheet = p.getByRole("dialog");
    await t.test("a ready hero does what was tapped", async () => {
      await btn("Add a 3D hero").click(); await sheet.getByRole("button", { name: "Robot" }).click();
      for (const b of await sheet.locator(".ae-moves button[aria-pressed=true]").all().then((all) => all.reverse())) await b.click();
      assert.equal(await btn("Add to my film").isDisabled(), true); await sheet.getByRole("button", { name: "Walk" }).click(); await btn("Add to my film").click();
      await p.getByText("1 clip ready").waitFor({ timeout: 90_000 }); assert.match((await p.locator(".ae-long").first().textContent())!, /^1, [23] s$/);
    });
    await t.test("a file that is broken is said so; a thing and a song come in with one pick", async () => {
      await btn("3D hero").click(); const own = sheet.locator("input[type=file]");
      await own.setInputFiles({ name: "bad.glb", mimeType: "", buffer: Buffer.from("no model") }); await sheet.getByText("bad.glb can't be read").waitFor();
      const song = execFileSync(process.execPath, ["-e", "const r=22050,n=r*12,b=Buffer.alloc(44+n*2);b.write('RIFF');b.writeUInt32LE(36+n*2,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(r,24);b.writeUInt32LE(r*2,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(n*2,40);for(let i=0;i<n;i++)b.writeInt16LE(Math.round(Math.sin(i/9)*12000*Math.exp(-(i%11025)/2500)),44+i*2);process.stdout.write(b)"], { maxBuffer: 1 << 22 });
      await own.setInputFiles([{ name: "crate.glb", mimeType: "", buffer: box() }, { name: "theme.wav", mimeType: "audio/wav", buffer: song }]);
      await p.getByText("theme.wav is the song of your film now").waitFor({ timeout: 90_000 }); await p.getByText("2 clips ready").waitFor();
      await p.locator("main input[type=file]").setInputFiles(clip("square.webm")); await p.getByText("3 clips ready").waitFor();
    });
    await t.test("another shape: the heroes are drawn anew for it, and the film is whole", async () => {
      await btn("Settings").click(); await p.locator("summary", { hasText: /^Picture/ }).click(); await btn("Quick").click(); await btn("Done").click();
      await btn("Choose style").click(); await btn("Square").click(); await btn("Make my film").click(); await p.getByRole("heading", { name: "Drawing your 3D heroes for this shape" }).waitFor();
      await p.getByRole("heading", { name: "Your film is ready" }).waitFor({ timeout: 150_000 }); assert.match((await p.locator(".ae-result dl").textContent())!, /720 x 720.*All passed/);
    });
  });
});
