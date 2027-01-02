// The studio for an AI, as it is given away: built, then used through the command and through MCP, with real films.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { execFile, execFileSync, spawn } from "node:child_process";
import { copyFileSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { start } from "./edit-site.ts";

const ROOT = join(import.meta.dirname, ".."), HOME = join(ROOT, "dist/studio"), CLIPS = ["fast60.mov", "square.webm", "turned.jpg"].map((f) => join(ROOT, "tests/clips", f));
type Answer = { ok: boolean; text: string; pictures?: string[]; code: number };
let dir = "";
const studio = (tool: string, args: object) => new Promise<Answer>((done) => execFile(process.execPath, [join(HOME, "studio.mjs"), tool, JSON.stringify(args)], { cwd: dir, env: { ...process.env, AUTO_EDIT_WAIT: "170" }, timeout: 180_000 }, (e, out) => done({ ...JSON.parse(out), code: e ? Number(e.code) : 0 })));

before(() => { dir = mkdtempSync(join(tmpdir(), "auto-edit-")); execFileSync(process.execPath, ["--experimental-strip-types", "--no-warnings", join(ROOT, "scripts/studio.ts"), "--pack"], { cwd: ROOT, stdio: "pipe" }); });
after(() => rmSync(dir, { recursive: true, force: true }));

test("the packed studio holds one folder, with whose work is in it", () => {
  const names = execFileSync("tar", ["-tzf", join(ROOT, "dist/ghost-auto-edit.tgz")], { encoding: "utf8" }).trim().split("\n");
  for (const n of names) assert.match(n, /^ghost-auto-edit\//, n);
  for (const f of ["studio.mjs", "mcp.mjs", "SKILL.md", "NOTICE.md", "engine/index.html", "engine/brain.mjs"]) assert.ok(names.includes(`ghost-auto-edit/${f}`), f);
  for (const f of ["INDEX.md", "SOURCES.md", "licences/hyperframes.txt", "licences/emil-kowalski.txt", "motion-basics/SKILL.md", "parts.json"]) assert.ok(names.includes(`ghost-auto-edit/handbook/${f}`), f);
  assert.match(readFileSync(join(HOME, "NOTICE.md"), "utf8"), /Redistributions in binary form must reproduce/, "the word list's licence goes along");
});

test("when Chrome can't start, the reason is said and not the list of where it happened", async () => {
  const { openPage } = await import(pathToFileURL(join(HOME, "chrome.mjs")).href), fake = join(dir, "chrome"), was = process.env.CHROME_PATH;
  try {
    for (const [line, say] of [["No usable sandbox! If you are running on Ubuntu", /its own protection/], ["Out of luck", /It said: Out of luck/]] as const) {
      writeFileSync(fake, `#!/bin/sh\necho '[1:1:0101/1.1:FATAL:content/x.cc:145] ${line}' >&2\nfor i in 1 2 3; do echo '#0 0x55 trp: 00 [end of stack trace]' >&2; done\nexit 1\n`, { mode: 0o755 });
      process.env.CHROME_PATH = fake; await assert.rejects(openPage("x.html"), say);
    }
  } finally { if (was === undefined) delete process.env.CHROME_PATH; else process.env.CHROME_PATH = was; }
});

test("started from the project's own folder: the built copy does the work, and with none there it is said how to build it", async () => {
  const run = (home: string, file: string, args: string[], input = "") => new Promise<{ code: number | null; out: string }>((done) => { const c = spawn(process.execPath, [join(home, file), ...args], { cwd: dir, stdio: ["pipe", "pipe", "ignore"] }); let out = ""; c.stdout.on("data", (d) => { out += d; }); c.on("close", (code) => done({ code, out })); c.stdin.on("error", () => {}); c.stdin.end(input); });
  const ask = `${JSON.stringify({ jsonrpc: "2.0", id: 7, method: "initialize", params: {} })}\n`, understand = ["understand", '{"prompt":"Promo, 15 seconds"}'];
  const there = await run(join(ROOT, "studio"), "studio.mjs", understand); assert.equal(there.code, 0, there.out); assert.match(JSON.parse(there.out).text, /Promo/);
  assert.equal(JSON.parse((await run(join(ROOT, "studio"), "mcp.mjs", [], ask)).out).result.serverInfo.name, "ghost-auto-edit");
  const bare = join(dir, "bare/studio"); mkdirSync(bare, { recursive: true }); for (const f of ["studio.mjs", "mcp.mjs", "ready.mjs", "tools.mjs"]) copyFileSync(join(ROOT, "studio", f), join(bare, f));
  const not = await run(bare, "studio.mjs", understand); assert.equal(not.code, 2); assert.match(JSON.parse(not.out).text, /npm install && npm run studio/);
  const mcp = JSON.parse((await run(bare, "mcp.mjs", [], ask)).out); assert.equal(mcp.id, 7); assert.match(mcp.error.message, /isn't built yet[^]*npm run studio/);
});

test("what is wrong in the arguments is said in words, and nothing is made", async () => {
  const out = join(dir, "no.mp4");
  for (const [tool, args, say, code] of [
    ["make_film", { out }, /files is missing/, 2], ["make_film", { files: CLIPS, out, wants: { style: "opera" } }, /one of: promo/, 2], ["make_film", { files: CLIPS, out, colour: 1 }, /colour is not known here/, 2],
    ["make_film", { files: ["nowhere.mp4"], out }, /File 1 is not there/, 1], ["make_film", { files: CLIPS, out: "x.mov" }, /must end in \.mp4/, 1], ["change_film", { film: CLIPS[0], prompt: "Take out shot 1" }, /Only films made by this studio|no .*beside it/, 1], ["edit_everything", {}, /no tool/, 2],
  ] as const) { const a = await studio(tool, args); assert.equal(a.ok, false); assert.match(a.text, say); assert.equal(a.code, code, tool); }
  assert.ok(!existsSync(out));
});

test("the person's own files are never written over, nor anything that was not made here", async () => {
  const own = join(dir, "own"); mkdirSync(own);
  const a = join(own, "a.mp4"), b = join(own, "b.jpg"); copyFileSync(CLIPS[0], a); copyFileSync(CLIPS[2], b); writeFileSync(join(own, "other.mp4"), "mine"); writeFileSync(join(own, "notes.txt"), "mine");
  writeFileSync(join(own, "film.mp4"), "film"); writeFileSync(join(own, "film.film.json"), JSON.stringify({ made: "ghost-auto-edit", files: [a, b], wants: {}, plan: { shots: [] }, said: [] }));
  const was = () => ["a.mp4", "b.jpg", "other.mp4", "notes.txt", "film.mp4"].map((f) => readFileSync(join(own, f)).toString("base64")), before = was();
  for (const [tool, args] of [["make_film", { files: [a, b], out: a }], ["make_film", { files: [a, b], out: join(own, "other.mp4") }], ["change_film", { film: join(own, "film.mp4"), out: a, prompt: "Brighter" }], ["change_film", { film: join(own, "film.mp4"), out: join(own, "other.mp4"), prompt: "Brighter" }],
    ["look_at_clips", { files: [a, b], sheet: b }], ["to_hyperframes", { film: join(own, "film.mp4"), folder: own }]] as const) { const r = await studio(tool, args); assert.equal(r.ok, false, tool); assert.match(r.text, /person's files|there already|not empty/, tool); }
  assert.deepEqual(was(), before); assert.ok(!existsSync(join(own, "assets")));
});

test("the handbook: every guide in its list can be read, a part is found by word, and no path leads out of it", async () => {
  const index = (await studio("handbook", {})).text, names = [...index.matchAll(/^- `([a-z-]+)`/gm)].map((m) => m[1]); assert.ok(names.length >= 23);
  const { use } = await import(pathToFileURL(join(HOME, "tools.mjs")).href);
  for (const n of names) { const a = await use("handbook", { read: n }); assert.ok(a.ok && a.text.length > 800, n); }
  assert.match((await use("handbook", { parts: "whip transitions" })).text, /^whip-pan/); assert.match((await use("handbook", { read: "edit-phone-footage", file: "scripts/join_clips.py" })).text, /import/);
  for (const a of [{ read: "../engine" }, { read: "motion-basics", file: "../../tools.mjs" }, { read: "licences" }, { parts: " " }]) assert.equal((await use("handbook", a)).ok, false, JSON.stringify(a));
});

test("every sentence and shape the skill teaches is understood", async () => {
  const skill = readFileSync(join(HOME, "SKILL.md"), "utf8"), { ask, WANTS } = await import(pathToFileURL(join(HOME, "engine/brain.mjs")).href);
  const said = skill.split("\n").filter((l) => /^`Use clip 3|^Two clips in|^Cards, looks and/.test(l)).flatMap((l) => [...l.matchAll(/`([^`]+)`/g)].map((m) => m[1]));
  assert.ok(said.length >= 17);
  for (const s of said) { const a = ask(s); assert.deepEqual(a.unsure, [], s); assert.ok(a.did.length, s); }
  for (const [, shape] of skill.split("where is it shown.")[1].split("3. ")[0].matchAll(/`(\w+)`/g)) assert.ok(["upright", "square", "wide"].includes(shape), shape);
  assert.equal(WANTS.shape, "upright");
});

test("a prompt is read back before anything is made; what it can't do is said", async () => {
  const a = await studio("understand", { prompt: 'Promo, square. Start with "Big sale". Swap shots 1 and 2. Paint a dragon.' });
  assert.match(a.text, /Square/); assert.match(a.text, /Big sale/); assert.match(a.text, /NOT understood.*dragon/); assert.match(a.text, /"do":"swap","shot":1,"with":2/);
});

test("a film is made, one thing in it is changed exactly, and it goes to HyperFrames", { timeout: 300_000 }, async () => {
  const film = join(dir, "a.mp4"), made = await studio("make_film", { files: CLIPS, out: film, prompt: 'Product video, square. Title "New cups".', said: [{ at: 1, to: 1.5, text: "Hello" }, { at: 1.5, to: 2, text: "there" }] });
  assert.ok(made.ok, made.text);
  const was = JSON.parse(readFileSync(film.replace(".mp4", ".film.json"), "utf8"));
  assert.equal(was.width, 1080); assert.equal(was.height, 1080); assert.equal(was.wants.words, "New cups");
  const mended = await studio("change_film", { film, out: join(dir, "b.mp4"), prompt: "Shot 2 shows clip 1 from 0:01. Black and white." });
  assert.ok(mended.ok, mended.text);
  const now = JSON.parse(readFileSync(join(dir, "b.film.json"), "utf8"));
  assert.equal(now.plan.shots[1].item, 1); assert.equal(now.plan.shots[1].from, 1); assert.equal(now.wants.colour, -1);
  assert.deepEqual(was.said.map((w: { text: string }) => w.text), ["Hello", "there"]); assert.equal(now.said[0]?.text, "Hello", "given captions stay with their shot"); assert.equal(now.wants.captions, true);
  was.plan.shots.forEach((s: object, i: number) => { if (i !== 1) assert.deepEqual(now.plan.shots[i], s, `shot ${i + 1} stays`); });
  const project = join(dir, "hyper"), hf = await studio("to_hyperframes", { film, folder: project });
  assert.ok(hf.ok, hf.text);
  const page = readFileSync(join(project, "index.html"), "utf8");
  assert.match(page, /data-composition-id/); assert.match(page, /New cups|New<\/span>/); assert.ok(existsSync(join(project, "assets/sound.wav")));
});

test("two clips in one picture: behind a person, side by side, and one again", { timeout: 300_000 }, async () => {
  const film = join(dir, "two.mp4"), green = join(ROOT, "tests/clips/green.mp4"), json = () => JSON.parse(readFileSync(film.replace(".mp4", ".film.json"), "utf8"));
  // Read by the browser, as a person would see it: this must work where ffmpeg isn't.
  const dots = async (all: number[][]): Promise<number[][]> => {
    const b = await start(); assert.ok(b, "a browser");
    try { return await (await b.newPage()).evaluate(async ([src, all]) => {
      const v = Object.assign(document.createElement("video"), { muted: true, src }), c = document.createElement("canvas"), pen = c.getContext("2d")!, out: number[][] = [];
      await new Promise((ok, no) => { v.onloadeddata = ok; v.onerror = () => no(new Error("the film doesn't play")); });
      c.width = v.videoWidth; c.height = v.videoHeight;
      for (const [at, x, y] of all) { await new Promise((ok) => { v.onseeked = ok; v.currentTime = at; }); pen.drawImage(v, 0, 0); out.push([...pen.getImageData(x, y, 1, 1).data].slice(0, 3)); }
      return out;
    }, [`data:video/mp4;base64,${readFileSync(film).toString("base64")}`, all] as const); } finally { await b.close(); }
  };
  const isGreen = ([r, g, b]: number[]) => g > 90 && g > 1.6 * Math.max(r, b);
  assert.match((await studio("look_at_clips", { files: [green, CLIPS[2]] })).text, /clip 1:.*green or blue screen[^]*clip 2:(?!.*green or blue)/);
  const made = await studio("make_film", { files: [green, CLIPS[1]], out: film, wants: { effects: false, shape: "upright" }, shots: [{ clip: 1, seconds: 1, two: { clip: 2, how: "behind" } }, { clip: 1, from: 1, seconds: 1, two: { clip: 2, how: "side" } }, { clip: 1, from: 1, seconds: 1 }] }); assert.ok(made.ok, made.text);
  const [gone, side, plain, [r, g, b], under, without] = await dots([[0.6, 60, 60], [1.6, 60, 60], [2.6, 60, 60], [0.6, 540, 1700], [1.6, 540, 1500], [2.6, 540, 1500]]);
  assert.ok(!isGreen(gone), `the screen is gone: ${gone}`); assert.ok(isGreen(side) && isGreen(plain), "and is there where nothing was asked");
  assert.ok(r > 1.5 * g && r > 1.5 * b, `the person's red tie: ${r} ${g} ${b}`); assert.notDeepEqual(under, without, "the other clip is under it");
  const one = await studio("change_film", { film, prompt: "Only one clip in shot 1. Clip 2 in the top left corner of shot 3." }); assert.ok(one.ok, one.text);
  assert.deepEqual(json().plan.shots.map((s: { two?: { how: string; place?: string } }) => [s.two?.how, s.two?.place]), [[undefined, undefined], ["side", undefined], ["corner", "top left"]]); assert.ok(isGreen((await dots([[0.6, 60, 60]]))[0]));
  const no = await studio("change_film", { film, prompt: "Use clip 2 in shot 3. Clip 1 behind shot 3." }); assert.match(no.text, /no green or blue screen/);
  const wrong = await studio("make_film", { files: [green], out: join(dir, "x.mp4"), wants: { pair: { how: "over", with: 2 } } }); assert.match(wrong.text, /one of: side, corner, behind/);
  const whole = await studio("make_film", { files: [green, CLIPS[1]], out: join(dir, "w.mp4"), prompt: "Promo, square. Clip 2 behind me.", wants: { effects: false } }); assert.ok(whole.ok, whole.text);
  assert.ok(JSON.parse(readFileSync(join(dir, "w.film.json"), "utf8")).plan.shots.every((s: { item: number; two: { item: number } }) => s.item === 1 && s.two.item === 2));
});

test("cards and a look go through a change; a film cut anew says what it did not do, and a sheet that isn't ours stays", { timeout: 300_000 }, async () => {
  const film = join(dir, "c.mp4"), json = () => JSON.parse(readFileSync(film.replace(".mp4", ".film.json"), "utf8")), part = join(dir, "c.part.mp4"), sheet = join(dir, "holiday.sheet.jpg");
  writeFileSync(part, "mine"); writeFileSync(sheet, "mine");
  const made = await studio("make_film", { files: CLIPS, out: film, prompt: 'Promo, square, 15 seconds, paper look. Price "$12" in shot 2. Name "Ana, baker" in shot 3.', wants: { effects: false } }); assert.ok(made.ok, made.text);
  assert.equal(readFileSync(part, "utf8"), "mine", "a file of theirs beside the film is left alone"); assert.equal(json().wants.look, "paper"); assert.deepEqual(json().wants.cards.map((c: { kind: string; shot: number }) => [c.kind, c.shot]).sort(), [["name", 3], ["price", 2]]);
  const item = json().plan.shots[2].item, cut = await studio("change_film", { film, prompt: "Take out shot 2." }); assert.ok(cut.ok, cut.text);
  assert.deepEqual(json().wants.cards.map((c: { kind: string; shot: number }) => [c.kind, c.shot]), [["name", 2]]); assert.equal(json().plan.shots[1].item, item);
  const anew = await studio("change_film", { film, prompt: "Music style. Take out shot 1." }); assert.ok(anew.ok, anew.text);
  assert.match(anew.text, /cut anew.*"do":"out","shot":1/); assert.match(anew.text, /changes made to single shots before are not in it/); assert.equal(json().wants.cards.length, 1);
  const more = await studio("change_film", { film, prompt: 'Quote "So good" by "Ben". Change the name to "Ana Cruz".' }); assert.ok(more.ok, more.text);
  assert.deepEqual(json().wants.cards.map((c: { kind: string; text: string; shot: number }) => [c.kind, c.text, c.shot > 0]), [["name", "Ana Cruz", true], ["quote", "So good", true]], "a card without a shot finds its place in a finished film");
  const look = await studio("look_at_clips", { files: [CLIPS[2]], sheet }); assert.equal(look.ok, false); assert.equal(readFileSync(sheet, "utf8"), "mine");
  for (const _ of [1, 2]) assert.ok((await studio("look_at_clips", { files: [CLIPS[2]] })).ok, "its own picture may be made again");
  const hyper = join(dir, "hyper2"), hf = await studio("to_hyperframes", { film, folder: hyper }); assert.ok(hf.ok, hf.text);
  const page = readFileSync(join(hyper, "index.html"), "utf8"); assert.match(page, /<canvas id="cards"/); assert.match(page, /Ana/); assert.ok(existsSync(join(hyper, "assets/cards.js")));
});

test("the HyperFrames page is written for every style, look and shape, and its letters get smaller for long words", async () => {
  const { page, fontOf } = await import(pathToFileURL(join(HOME, "hyperframes.mjs")).href), { LOOK_IDS, lookOf, STYLE_IDS, WANTS } = await import(pathToFileURL(join(HOME, "engine/brain.mjs")).href);
  const plan = { fps: 30, bpm: 120, frames: 120, seconds: 4, shots: [0, 60].map((start) => ({ item: 1, from: 0, start, frames: 60, across: 0.5, down: 0.5, drift: "in" })) }, place = { width: 100, height: 100, kind: "photo", at: [0, 0.3, 1.9].map((t) => ({ t, x: 0, y: 0, scale: 1 })) };
  for (const style of STYLE_IDS) for (const look of LOOK_IDS) for (const [width, height] of [[1080, 1920], [1080, 1080], [1920, 1080]]) {
    assert.ok(existsSync(join(HOME, "engine/fonts", `${fontOf(lookOf(style, look))[1]}.woff2`)), `${style} ${look}: its letters`);
    const size = (words: string) => Number(/\.title, \.end, \.caption \{[^}]*font-size: (\d+)px/.exec(page({ plan, width, height, wants: { ...WANTS, style, look, words, end: "Bye" } }, ["a.jpg"], [place, place]))![1]);
    const short = size("Sale"), long = size("Donaudampfschifffahrtsgesellschaft"); assert.ok(short > long && long >= 18, `${style} ${look} ${width}: ${short}, ${long}`);
  }
});

test("the MCP server speaks the protocol and says no in words", { timeout: 60_000 }, async () => {
  const p = spawn(process.execPath, [join(HOME, "mcp.mjs")], { cwd: dir }), got: Record<number, any> = {};
  let rest = ""; const all = new Promise<void>((done) => p.stdout.on("data", (d) => { const l = (rest + d).split("\n"); rest = l.pop()!; for (const x of l) { const m = JSON.parse(x); got[m.id] = m; } if (got[4]) done(); }));
  const say = (id: number | undefined, method: string, params = {}) => p.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", id, method, params })}\n`);
  say(1, "initialize", { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "t", version: "1" } }); say(undefined, "notifications/initialized"); say(2, "tools/list"); say(3, "tools/call", { name: "prompts", arguments: {} }); say(4, "tools/call", { name: "make_film", arguments: { files: [], out: "x.mp4" } });
  await all; p.kill();
  assert.equal(got[1].result.protocolVersion, "2025-06-18");
  const names = got[2].result.tools.map((t: { name: string }) => t.name);
  const { TOOLS } = await import(pathToFileURL(join(HOME, "tools.mjs")).href);
  assert.deepEqual(names, TOOLS.map((t: { name: string }) => t.name)); assert.ok(names.includes("make_film") && names.includes("change_film"));
  assert.match(got[3].result.content[0].text, /An exact change/); assert.equal(got[4].result.isError, true);
});

test("an own song and a single sound go into the film, stay when it is changed, and can go again", { timeout: 300_000 }, async () => {
  const { wav } = await import("../src/edit/music/sound.mjs"), n = 44_100 * 20, L = Float64Array.from({ length: n }, (_, i) => { const b = (i % Math.round((60 / 104) * 44_100)) / 44_100; return 0.6 * Math.exp(-b * 18) * Math.sin(2 * Math.PI * 70 * b); });
  const song = join(dir, "song.wav"), ping = join(dir, "ping.wav"), out = join(dir, "sung.mp4"), said = () => JSON.parse(readFileSync(out.replace(".mp4", ".film.json"), "utf8"));
  writeFileSync(song, wav({ L, R: L })); writeFileSync(ping, wav({ L: L.slice(0, 20_000), R: L.slice(0, 20_000) }));
  const made = await studio("make_film", { files: CLIPS, music: song, sounds: [{ file: ping, at: 1.5 }], out, wants: { shape: "square" } }); assert.ok(made.ok, made.text); assert.ok(Math.abs(said().plan.bpm - 104) < 0.2); assert.equal(said().sounds[0].loud, 1);
  const shots = JSON.stringify(said().plan.shots), more = await studio("change_film", { film: out, prompt: "Brighter", sounds: [] }); assert.ok(more.ok, more.text); assert.equal(said().music, song); assert.equal(said().sounds, undefined); assert.equal(JSON.stringify(said().plan.shots), shots);
  const ours = await studio("change_film", { film: out, music: "" }); assert.ok(ours.ok, ours.text); assert.equal(said().plan.bpm, 128); assert.equal(said().music, undefined);
  // A cut made by hand stays under another song; the same name with other music in it is another song; what can't be heard is said.
  const byHand = await studio("make_film", { files: CLIPS, out, music: song, sounds: [{ file: ping, at: 30 }], shots: [{ clip: 1, from: 0.2, seconds: 0.9 }, { clip: 2, from: 0.1, seconds: 0.9 }, { clip: 3, seconds: 0.9 }], wants: { shape: "square", sound: "clips" } }); assert.ok(byHand.ok, byHand.text); assert.match(byHand.text, /Sound 1 is at 0:30, after the end/); assert.match(byHand.text, /so it has both/); assert.equal(said().wants.sound, "both");
  const hand = JSON.stringify(said().plan.shots); writeFileSync(song, wav({ L: L.slice(0, 44_100 * 15), R: L.slice(0, 44_100 * 15) }));
  const again = await studio("change_film", { film: out, music: song }); assert.ok(again.ok, again.text); assert.equal(JSON.stringify(said().plan.shots), hand); assert.match(again.text, /The cut stays as it was made by hand/);
  const same = await studio("change_film", { film: out, music: song }); assert.match(same.text, /Nothing to change/);
  const none = await studio("make_film", { files: CLIPS, music: join(dir, "nowhere.wav"), out: join(dir, "x.mp4") }); assert.match(none.text, /The song is not there/);
  const own = await studio("make_film", { files: CLIPS, sounds: [{ file: CLIPS[2], at: 0 }], out: join(dir, "x.mp4") }); assert.match(own.text, /can't be read as sound/); assert.ok(!existsSync(join(dir, "x.mp4")));
});

test("somebody talks: the studio listens by itself and makes the whole edit; without its listener it says so", { timeout: 300_000 }, async (t) => {
  const models = join(import.meta.dirname, "../public/models"), talk = join(import.meta.dirname, "ai-clips/talking.mp4");
  if (!existsSync(join(models, "list.json"))) return t.skip("npm run models first");
  const ear = join(dir, "listener"), was = process.env.AUTO_EDIT_LISTENER; cpSync(models, ear, { recursive: true }); renameSync(join(ear, "ort.js"), join(ear, "ort.mjs"));
  t.after(() => { if (was === undefined) delete process.env.AUTO_EDIT_LISTENER; else process.env.AUTO_EDIT_LISTENER = was; });
  process.env.AUTO_EDIT_LISTENER = ear;
  const heard = await studio("listen", { file: talk, out: join(dir, "talk.json") });
  assert.match(heard.text, /do you know this mistake/i); assert.match(heard.text, /\$?12/); assert.match((await studio("listen", { file: CLIPS[0] })).text, /Nobody speaks/);
  assert.ok(JSON.parse(readFileSync(join(dir, "talk.json"), "utf8")).every((w: { start: number; end: number; text: string }) => w.end >= w.start && w.text));
  const film = join(dir, "talk.mp4"), made = await studio("make_film", { files: [talk], out: film, prompt: "Edit it for me." }), told = () => JSON.parse(readFileSync(join(dir, "talk.film.json"), "utf8"));
  assert.ok(made.ok, made.text); assert.doesNotMatch(made.text, /listened to/);
  const words = told().said.map((w: { text: string }) => w.text).join(" ").toLowerCase();
  assert.match(words, /do you know this mistake/); assert.doesNotMatch(words, /\bu+m\b/); assert.equal(words.split("people").length, 2, words);
  const anew = await studio("change_film", { film, prompt: "Another version." });
  assert.ok(anew.ok, anew.text); assert.match(told().said.map((w: { text: string }) => w.text).join(" "), /mistake/, "a new cut still knows the words");
  process.env.AUTO_EDIT_LISTENER = join(dir, "nowhere"); const real = globalThis.fetch; globalThis.fetch = async () => new Response("", { status: 403 });
  try { const { use } = await import(`${pathToFileURL(join(HOME, "tools.mjs")).href}?deaf`), deaf = await use("make_film", { files: [talk], out: join(dir, "deaf.mp4"), prompt: "Edit it for me." }); assert.ok(deaf.ok, deaf.text); assert.match(deaf.text, /could be listened to.*403.*only the pauses/s); } finally { globalThis.fetch = real; }
});
