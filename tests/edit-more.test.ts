// Settings, the mark, the words for a post, the .zip, Ghost Media's messages: the sums without a browser.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { heard, isHome } from "../src/app/ghost-media.ts";
import { fileName, FRESH, howOf, revive, startOf } from "../src/app/settings.ts";
import { postOf } from "../src/app/share.ts";
import { isThing, movesIn, pick, timeline, TURN } from "../src/edit/moves.ts";
import { makePlan } from "../src/edit/plan.ts";
import { crc, zip } from "../src/edit/zip.ts";
import { box } from "./thing.ts";

test("every new setting is checked before it is used", () => {
  const good = { fps: 60, captions: true, mark: "@ana", logo: "data:image/png;base64,AA==", markAt: "bottom left", post: "#cake", file: "ana", ring: true } as const;
  assert.deepEqual(revive(good), { ...FRESH, ...good });
  assert.deepEqual(revive({ fps: 25, captions: 1, mark: 4, logo: "https://x.y/a.png", markAt: "middle", post: [], file: {}, ring: "yes" }), FRESH);
  assert.equal(startOf({ ...FRESH, captions: true }).captions, true); assert.equal(startOf(FRESH).captions, false);
});
test("the saved file is called as the person wants, without signs a computer can't keep", () => {
  assert.equal(fileName(FRESH, 3), "auto-edit-3.mp4"); assert.equal(fileName({ ...FRESH, file: " Ana/bakes: no? " }, 1), "Anabakes no-1.mp4"); assert.equal(fileName({ ...FRESH, file: "///" }, 1), "auto-edit-1.mp4");
});
test("only what changes the film itself asks for making it again", () => {
  assert.equal(howOf(FRESH), howOf({ ...FRESH, post: "#a", file: "b", ring: true, fps: 60, markAt: "top left" })); // a corner without a mark is nothing
  for (const k of [{ quick: true }, { mark: "a" }, { logo: "x" }]) assert.notEqual(howOf(FRESH), howOf({ ...FRESH, ...k }));
});
test("the words under a post: the film's own first, nothing twice", () => {
  assert.equal(postOf({ words: "Big sale", end: "ana-bakes.com" }, "#cake"), "Big sale\nana-bakes.com\n#cake"); assert.equal(postOf({ words: " ", end: "Ana-bakes.com" }, "ana-bakes.com"), "Ana-bakes.com"); assert.equal(postOf({ words: "", end: "" }, ""), "");
});
test("a thing without moves turns once around; a hero keeps its own moves", () => {
  const b = box(), have = movesIn(b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer)!;
  assert.deepEqual(have, []); assert.ok(isThing(have)); assert.ok(isThing([{ name: "stand", seconds: 0, loop: true }])); assert.ok(!isThing([{ name: "walk", seconds: 1, loop: true }]));
  assert.equal(timeline([TURN], pick([TURN]).names).seconds, TURN.seconds); assert.equal(movesIn(new ArrayBuffer(4)), null);
});
test("60 pictures a second: the same cut in time, twice the pictures", () => {
  const items = [1, 2, 3].map((id) => ({ id, kind: "video" as const, seconds: 20, looks: Array.from({ length: 20 }, (_, at) => ({ at, sharp: 0.5, light: 0.5, contrast: 0.5, colour: 0.5, move: 0.3, across: 0.5, down: 0.5 })) })) as unknown as Parameters<typeof makePlan>[0];
  const a = makePlan(items, { style: "promo", fps: 30 })!, b = makePlan(items, { style: "promo", fps: 60 })!;
  assert.equal(b.fps, 60); assert.ok(Math.abs(a.seconds - b.seconds) < 0.05); assert.ok(Math.abs(b.frames - a.frames * 2) <= 2); assert.equal(a.shots.length, b.shots.length);
});
test("the .zip opens with a real program, with letters of any kind in the names", async () => {
  assert.equal(await crc(new Blob(["123456789"])), 0xcbf43926);
  const dir = mkdtempSync(join(tmpdir(), "zip-")), big = new Uint8Array(5 << 20).map((_, i) => i * 7);
  try {
    writeFileSync(join(dir, "a.zip"), Buffer.from(await (await zip([{ name: "index.html", data: new Blob(["<p>"]) }, { name: "assets/é.bin", data: new Blob([big]) }, { name: "empty", data: new Blob([]) }])).arrayBuffer()));
    const said = execFileSync("python3", ["-c", "import zipfile,sys;z=zipfile.ZipFile(sys.argv[1]);print(z.testzip(),[(i.filename,i.file_size) for i in z.infolist()],z.read('index.html'))", join(dir, "a.zip")], { encoding: "utf8" });
    assert.match(said, /^None \[\('index.html', 3\), \('assets\/é.bin', 5242880\), \('empty', 0\)\] b'<p>'/);
  } finally { rmSync(dir, { recursive: true }); }
});
test("only Ghost Chat's own address is listened to, and only files come through", () => {
  const live = "https://auto.example";
  assert.ok(isHome("https://ghostchat.tech", live)); assert.ok(!isHome("https://ghostchat.tech.evil.com", live)); assert.ok(!isHome("http://ghostchat.tech", live)); assert.ok(!isHome("http://localhost:3000", live)); assert.ok(isHome("http://localhost:3000", "http://localhost:5173"));
  const f = new File(["x"], "a.jpg");
  assert.deepEqual(heard({ type: "ghostchat:clips", files: [f, "no", new File([], "empty.jpg"), null] }), { kind: "clips", files: [f] });
  for (const x of [null, 3, "ghostchat:clips", {}, { type: "ghostchat:clips" }, { type: "ghostchat:clips", files: [] }, { type: "other", files: [f] }]) assert.equal(heard(x), null);
  assert.deepEqual(heard({ type: "ghostchat:kept", ok: 1 }), { kind: "kept", ok: false });
});
