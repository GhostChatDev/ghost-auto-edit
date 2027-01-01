// make_3d_film: what is wrong is said in words, a story's shots last as long as its lines, and a real film comes out.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { execFile, execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const ROOT = join(import.meta.dirname, ".."), HERO = join(ROOT, "tests/clips/hero.glb");
let dir = "", HOME = "", film: any;
const make = (args: object) => new Promise<any>((done) => execFile(process.execPath, [join(HOME, "studio.mjs"), "make_3d_film", JSON.stringify(args)], { cwd: dir, env: { ...process.env, AUTO_EDIT_WAIT: "170" }, timeout: 180_000 }, (_, out) => done(JSON.parse(out))));
before(async () => { dir = mkdtempSync(join(tmpdir(), "film3d-")); HOME = join(dir, "studio"); execFileSync(process.execPath, ["--experimental-strip-types", "--no-warnings", join(ROOT, "scripts/studio.ts"), "--to", HOME], { cwd: ROOT, stdio: "pipe" }); film = await import(pathToFileURL(join(HOME, "film3d.mjs")).href); });
after(() => rmSync(dir, { recursive: true, force: true }));
const no = (t: string) => { throw new Error(t); }, one = (s: object, more = {}) => film.planned({ shots: [{ who: [{ person: 1, move: "walk" }], seconds: 2, ...s }], ...more }, [HERO], no);

test("a plan that can't work is refused, and the answer says what to do", () => {
  assert.throws(() => one({ who: [{ person: 2, move: "walk" }] }), /there is no person 2/);
  assert.throws(() => one({ who: [{ person: 1, move: "fly" }] }), /doesn't have the move fly; it has .*walk/);
  assert.throws(() => one({ facing: "each other" }), /needs two people/);
  assert.throws(() => one({ hits: [2.5] }), /after the shot is over/);
  assert.throws(() => one({ say: [{ text: "🎉" }] }), /nothing that can be said/);
  assert.throws(() => film.planned({ shots: [] }, [join(ROOT, "package.json")], no), /not a .glb/);
});

test("a shot lasts as long as what is said in it, and the next one waits", () => {
  const p = film.planned({ shots: [{ who: [{ person: 1, move: "walk" }], seconds: 1, say: [{ text: "Once upon a time, there was a fox." }, { text: "Hello!", voice: "child", feeling: "happy" }] }, { who: [{ person: 1, move: "idle" }], seconds: 2, place: "night" }] }, [HERO], no), [a, b] = p.shots, [x, y] = a.lines;
  assert.ok(y.at >= x.at + x.seconds && a.seconds > y.at + y.seconds); assert.equal(b.at, a.seconds); assert.equal(b.place, "night"); assert.equal(p.letters, "round");
  const html = film.pageOf(p, [HERO], null, []);
  assert.equal((html.match(/<audio id="v0-/g) ?? []).length, 2); assert.match(html, /<b data-at="[\d.]+" data-to="[\d.]+">Once<\/b>/);
  assert.doesNotMatch(html, /https?:\/\//, "nothing comes from the internet"); assert.match(film.ducked(p), /^1-0\.7\*min/);
});

test("words of the person can't become code in the page", () => {
  const html = film.pageOf(one({ words: "</script><b>", say: [{ text: "<img src=x> & you" }] }), [HERO], null, []);
  assert.doesNotMatch(html, /<img|<\/script><b>/); assert.equal((html.match(/<\/script>/g) ?? []).length, 2);
});

test("a real preview and a real short film, with the voice in it", { skip: process.env.NO_HYPERFRAMES ? "HyperFrames can't be fetched here" : false }, async () => {
  const args = { people: [HERO], place: "meadow", shape: "square", out: "s.mp4", shots: [{ who: [{ person: 1, move: "walk" }], seconds: 1, say: [{ text: "Hello!", feeling: "happy" }] }] };
  const look = await make({ ...args, preview: true }); assert.ok(look.ok, look.text); assert.ok(!existsSync(join(dir, "s.mp4"))); assert.ok(readFileSync(look.pictures[0]).length > 5000);
  const a = await make(args); assert.ok(a.ok, a.text);
  const { streams } = JSON.parse(execFileSync("ffprobe", ["-v", "error", "-show_streams", "-of", "json", join(dir, "s.mp4")], { encoding: "utf8" }));
  assert.deepEqual(streams.map((s: any) => s.codec_type).sort(), ["audio", "video"]); assert.equal(streams.find((s: any) => s.width).width, 1080);
});
