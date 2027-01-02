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
const make = (args: object, wait = "170") => new Promise<any>((done) => execFile(process.execPath, [join(HOME, "studio.mjs"), "make_3d_film", JSON.stringify(args)], { cwd: dir, env: { ...process.env, AUTO_EDIT_WAIT: wait }, timeout: 180_000 }, (_, out) => done(JSON.parse(out))));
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

test("as a post: a weak start and a promise that is not kept are said, a hook with its payoff is praised, a story is left alone", () => {
  const two = (shots: object[], more = {}) => film.asPost(film.planned({ shots, ...more }, [HERO, HERO], no)).join(" "), who = (move: string, from?: number) => [{ person: 1, move, ...(from ? { from } : {}) }];
  const held = { who: who("strike"), seconds: 1.6, freeze: 0.5, camera: "low", words: "One swing left" }, lands = { who: who("strike"), seconds: 1.6, hits: [0.6] }, end = { who: who("win"), seconds: 2.5, camera: "low", button: "Play now" }, walk = { who: who("walk"), seconds: 1.5 };
  assert.match(two([held, walk, lands, end]), /hook and payoff are there.*stopped in shot 1, lands in shot 3.*the end stands where the beginning stands/);
  const weak = two([{ who: who("idle"), seconds: 4 }, { ...walk, seconds: 5 }, walk]); for (const w of [/WEAK/, /nothing is said or written in the first second/, /nobody does anything/, /first shot lasts 4\.0 s/, /shot 2 lasts 5\.0 s/, /there is no payoff/]) assert.match(weak, w);
  assert.match(two([held, walk, end]), /stopped in shot 1 never goes on/); assert.match(two([{ ...walk, words: "The Red Knight" }, walk, walk, lands]), /first big moment comes at 5\.1 s/);
  assert.equal(two([held, walk], { shape: "wide" }), "");
  assert.throws(() => one({ who: [{ person: 1, move: "hurt", falls: 3 }] }), /person 1 falls after the shot is over/); assert.throws(() => one({ freeze: 2 }), /stands still only after it is over/); assert.throws(() => one({ freeze: 0.5, hits: [0.6] }), /while everybody stands still/);
});

test("words are broken into lines that stay big, and on a phone they keep away from the buttons of the app", () => {
  assert.deepEqual(film.linesOf("One swing left", false), ["One swing", "left"]); assert.deepEqual(film.linesOf("The Red Knight", false), ["The Red", "Knight"]); assert.equal(film.linesOf("Nobody ever beat this giant", false).length, 3);
  const upright = film.pageOf(one({ words: "Hi", button: "Go" }), [HERO], null, []), wide = film.pageOf(one({ words: "Hi" }, { shape: "wide" }), [HERO], null, []);
  assert.match(upright, /\.words\{[^}]*top:211px/); assert.match(upright, /\.button\{[^}]*bottom:346px/); assert.match(wide, /\.words\{[^}]*top:49px/);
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

test("the film goes on by itself when the command has answered", { skip: process.env.NO_HYPERFRAMES ? "HyperFrames can't be fetched here" : false }, async () => {
  const first = await make({ people: [HERO], shape: "square", out: "later.mp4", shots: [{ who: [{ person: 1, move: "strike" }], seconds: 1.5, hits: [0.6] }] }, "2"); assert.ok(first.running, first.text);
  const a = await new Promise<any>((done) => execFile(process.execPath, [join(HOME, "studio.mjs"), "--wait", first.running], { cwd: dir, env: { ...process.env, AUTO_EDIT_WAIT: "170" }, timeout: 180_000 }, (_, out) => done(JSON.parse(out))));
  assert.ok(a.ok, a.text); assert.ok(existsSync(join(dir, "later.mp4")));
});
