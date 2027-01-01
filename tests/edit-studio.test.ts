// The studio for an AI, as it is given away: built, then used through the command and through MCP, with real films.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { execFile, execFileSync, spawn } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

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
  assert.match(readFileSync(join(HOME, "NOTICE.md"), "utf8"), /Redistributions in binary form must reproduce/, "the word list's licence goes along");
});

test("what is wrong in the arguments is said in words, and nothing is made", async () => {
  const out = join(dir, "no.mp4");
  for (const [tool, args, say, code] of [
    ["make_film", { out }, /files is missing/, 2], ["make_film", { files: CLIPS, out, wants: { style: "opera" } }, /one of: promo/, 2], ["make_film", { files: CLIPS, out, colour: 1 }, /colour is not known here/, 2],
    ["make_film", { files: ["nowhere.mp4"], out }, /File 1 is not there/, 1], ["make_film", { files: CLIPS, out: "x.mov" }, /must end in \.mp4/, 1], ["change_film", { film: CLIPS[0], prompt: "Take out shot 1" }, /Only films made by this studio|no .*beside it/, 1], ["edit_everything", {}, /no tool/, 2],
  ] as const) { const a = await studio(tool, args); assert.equal(a.ok, false); assert.match(a.text, say); assert.equal(a.code, code, tool); }
  assert.ok(!existsSync(out));
});

test("a prompt is read back before anything is made; what it can't do is said", async () => {
  const a = await studio("understand", { prompt: 'Promo, square. Start with "Big sale". Swap shots 1 and 2. Paint a dragon.' });
  assert.match(a.text, /Square/); assert.match(a.text, /Big sale/); assert.match(a.text, /NOT understood.*dragon/); assert.match(a.text, /"do":"swap","shot":1,"with":2/);
});

test("a film is made, one thing in it is changed exactly, and it goes to HyperFrames", { timeout: 300_000 }, async () => {
  const film = join(dir, "a.mp4"), made = await studio("make_film", { files: CLIPS, out: film, prompt: 'Product video, square. Title "New cups".' });
  assert.ok(made.ok, made.text);
  const was = JSON.parse(readFileSync(film.replace(".mp4", ".film.json"), "utf8"));
  assert.equal(was.width, 1080); assert.equal(was.height, 1080); assert.equal(was.wants.words, "New cups");
  const mended = await studio("change_film", { film, out: join(dir, "b.mp4"), prompt: "Shot 2 shows clip 1 from 0:01. Black and white." });
  assert.ok(mended.ok, mended.text);
  const now = JSON.parse(readFileSync(join(dir, "b.film.json"), "utf8"));
  assert.equal(now.plan.shots[1].item, 1); assert.equal(now.plan.shots[1].from, 1); assert.equal(now.wants.colour, -1);
  was.plan.shots.forEach((s: object, i: number) => { if (i !== 1) assert.deepEqual(now.plan.shots[i], s, `shot ${i + 1} stays`); });
  const project = join(dir, "hyper"), hf = await studio("to_hyperframes", { film, folder: project });
  assert.ok(hf.ok, hf.text);
  const page = readFileSync(join(project, "index.html"), "utf8");
  assert.match(page, /data-composition-id/); assert.match(page, /New cups|New<\/span>/); assert.ok(existsSync(join(project, "assets/sound.wav")));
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
