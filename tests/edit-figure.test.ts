// A 3D hero of Comet Kit through the studio, as Ghost Code uses it: looked at, filmed, changed, handed on.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { execFile, execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const ROOT = join(import.meta.dirname, ".."), HERO = join(ROOT, "tests/clips/hero.glb");
type Answer = { ok: boolean; text: string };
let dir = "", home = "";
const studio = (tool: string, args: object) => new Promise<Answer>((done) => execFile(process.execPath, [join(home, "studio.mjs"), tool, JSON.stringify(args)], { cwd: dir, env: { ...process.env, AUTO_EDIT_WAIT: "170" }, timeout: 180_000 }, (_, out) => done(JSON.parse(out))));
const shots = [{ clip: 1, from: 0.2, seconds: 1 }, { clip: 1, from: 2.5, seconds: 1 }, { clip: 1, from: 1.2, seconds: 1 }];

// dist/studio belongs to edit-studio.test.ts, which may build it at the same time: this one has a copy of its own.
before(() => { dir = mkdtempSync(join(tmpdir(), "auto-edit-")); home = join(dir, "studio"); execFileSync(process.execPath, ["--experimental-strip-types", "--no-warnings", join(ROOT, "scripts/studio.ts"), "--to", home], { cwd: ROOT, stdio: "pipe" }); });
after(() => rmSync(dir, { recursive: true, force: true }));

test("looking says which moves a hero has and when; a wrong name and a file without moves are said in words", { timeout: 200_000 }, async () => {
  const still = join(dir, "still.glb"), json = Buffer.from(JSON.stringify({ asset: { version: "2.0" }, scene: 0, scenes: [{ nodes: [] }] }).padEnd(80)), head = Buffer.alloc(20);
  head.write("glTF"); [2, 20 + json.length, json.length, 0x4e4f534a].forEach((n, i) => head.writeUInt32LE(n, 4 + i * 4)); writeFileSync(still, Buffer.concat([head, json])); writeFileSync(join(dir, "bad.glb"), "no model");
  const [seen, wrong, none, bad] = await Promise.all([studio("look_at_clips", { files: [HERO], moves: ["walk", "fly"] }), studio("look_at_clips", { files: [HERO], moves: ["fly"], sheet: "b.jpg" }), studio("look_at_clips", { files: [still], sheet: "c.jpg" }), studio("look_at_clips", { files: [join(dir, "bad.glb")], sheet: "d.jpg" })]);
  assert.ok(seen.ok, seen.text); assert.match(seen.text, /Moves in this clip: walk 0-2\.4 s/); assert.match(seen.text, /All it has: .*dance/); assert.match(seen.text, /doesn't have the move fly/);
  assert.equal(wrong.ok, false); assert.match(wrong.text, /none of the moves.*fly.*It has: .*walk/); assert.match(none.text, /no moves/); assert.match(bad.text, /can't be read/);
});

test("a hero is filmed move by move, changed in another shape, and goes to HyperFrames as a clip", { timeout: 300_000 }, async () => {
  const film = join(dir, "a.mp4"), was = readFileSync(HERO), json = (f: string) => JSON.parse(readFileSync(f.replace(".mp4", ".film.json"), "utf8"));
  const made = await studio("make_film", { files: [HERO], moves: ["walk", "strike"], out: film, wants: { shape: "square" }, shots });
  assert.ok(made.ok, made.text); assert.match(made.text, /shot 1: .*\(walk\)/); assert.match(made.text, /shot 2: .*\(strike\)/); assert.deepEqual(json(film).moves, ["walk", "strike"]); assert.equal(json(film).width, 1080);
  const [wide, hyper] = await Promise.all([studio("change_film", { film, out: join(dir, "b.mp4"), wants: { shape: "wide" } }), studio("to_hyperframes", { film, folder: join(dir, "hyper") })]);
  assert.ok(wide.ok, wide.text); assert.equal(json(join(dir, "b.mp4")).width, 1920); assert.deepEqual(json(join(dir, "b.mp4")).moves, ["walk", "strike"]); assert.match(wide.text, /shot 2: .*\(strike\)/);
  assert.ok(hyper.ok, hyper.text); assert.equal(readFileSync(join(dir, "hyper/assets/clip-1.mp4")).subarray(4, 8).toString(), "ftyp"); assert.match(readFileSync(join(dir, "hyper/index.html"), "utf8"), /clip-1\.mp4/);
  assert.ok(readFileSync(HERO).equals(was), "the hero's file is only read");
});
