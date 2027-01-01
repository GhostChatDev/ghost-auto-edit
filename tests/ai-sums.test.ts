// The sums behind the small AI: no browser, no models needed.
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { FILES, get } from "../scripts/models.ts";
import { looks, path } from "../src/ai/align.ts";
import { boxes } from "../src/ai/boxes.ts";
import { mel, MOMENTS, PITCHES } from "../src/ai/mel.ts";
import { back, PIECE, quiet, rounds, speech } from "../src/ai/speech.ts";
import { keep, Words } from "../src/ai/tokens.ts";

test("a tone shows up at its own pitch and time; silence is flat", () => {
  const x = new Float32Array(32000), at = (o: Float32Array, m: number) => { let b = 0; for (let p = 0; p < PITCHES; p++) if (o[p * MOMENTS + m] > o[b * MOMENTS + m]) b = p; return b; };
  for (let i = 16000; i < 32000; i++) x[i] = Math.sin((i / 16000) * 2 * Math.PI * 1000) * 0.5;
  const o = mel(x);
  assert.ok(Math.abs(at(o, 150) - 25) <= 1, `pitch ${at(o, 150)}`); // 1000 Hz on this scale
  assert.ok(o[25 * MOMENTS + 150] > o[25 * MOMENTS + 50] + 1, "nothing is heard in the first second");
  assert.equal(new Set(mel(new Float32Array(16000))).size, 1);
});

test("speech: short noises fall out, pauses split, nothing runs over 30 seconds, times come back", () => {
  const sure = new Array(3000).fill(0), say = (a: number, b: number) => sure.fill(0.9, a, b), length = sure.length * PIECE;
  say(10, 13); say(100, 200); say(206, 260); say(600, 2200);
  const p = speech(sure, length);
  assert.equal(Math.round(p[0].from / PIECE), 95, "a click is no speech");
  assert.ok(p.every((x, i) => x.to > x.from && (!i || x.from >= p[i - 1].to) && x.to - x.from <= 30 * 16000));
  for (const r of rounds(p)) assert.ok(r.reduce((n, x) => n + x.to - x.from, 0) <= 30 * 16000);
  assert.deepEqual(back(0.5, 0.9, [{ from: 16000, to: 32000 }, { from: 80000, to: 96000 }]), { at: 1.5, to: 1.9 });
  assert.deepEqual(back(1.25, 1.5, [{ from: 16000, to: 32000 }, { from: 80000, to: 96000 }]), { at: 5.25, to: 5.5 });
  assert.equal(back(0.5, 1.5, [{ from: 16000, to: 32000 }, { from: 80000, to: 96000 }]).to, 1.85, "a word ends before the pause");
  assert.ok(quiet(new Float32Array(9000)) && !quiet(new Float32Array(9000).fill(0.1)));
});

test("words: signs stay with their word, half letters wait, a stuck model is cut off", () => {
  const w = new Words({ "ĠCome": 0, "Ġin": 1, ",": 2, "Ġcaf": 3, "Ã": 4, "©": 5, "Ġ(": 6, "now": 7, ")": 8 });
  assert.deepEqual(w.split([0, 1, 2, 3, 4, 5, 6, 7, 8], 50259), [{ text: "Come", from: 0, to: 1 }, { text: "in,", from: 1, to: 3 }, { text: "café", from: 3, to: 6 }, { text: "(now)", from: 6, to: 9 }]);
  assert.equal(keep([1, 2, 3, 4, 5, 3, 4, 5, 3, 4, 5]), 5);
  assert.equal(keep([7, 7, 7, 1]), 4, "no, no, no: people say that");
});

test("the way through the picture follows where the model looks", () => {
  const h = new Float32Array(3 * 30);
  for (let t = 0; t < 3; t++) for (let m = t * 10; m < t * 10 + 10; m++) h[t * 30 + m] = 1;
  const p = path(looks([h], 3, 30), 3, 30);
  assert.ok(Math.abs(p[0]) <= 1 && Math.abs(p[1] - 10) <= 1 && Math.abs(p[2] - 20) <= 1, String(p));
});

test("faces: one box for each, the surest, inside the picture", () => {
  const got = (n: string) => {
    const [kind, step] = n.split("_"), many = (640 / Number(step)) ** 2, out = new Float32Array(many * (kind === "bbox" ? 4 : 1));
    if (step === "32" && kind !== "bbox") { out[0] = 0.9; out[1] = 0.8; out[10 * 20 + 10] = 1; }
    if (step === "32" && kind === "bbox") { out.fill(Math.log(4)); for (const i of [0, 1]) { out[i * 4] = 1 - i; out[i * 4 + 1] = 0; } }
    return out;
  };
  const f = boxes(got, 640, 360);
  assert.equal(f.length, 2);
  assert.ok(f.every((b) => b.x >= 0 && b.y >= 0 && b.x + b.w <= 1 && b.y + b.h <= 1.0001));
  assert.ok(f[0].sure === 1 && Math.abs(f[1].sure - 0.9) < 1e-6);
});

test("npm run models throws away what doesn't match, and leaves no list", async () => {
  const d = mkdtempSync(join(tmpdir(), "models-")), from = join(d, "from"), to = join(d, "to"), f = { ...FILES[0], name: "a.bin", from };
  try {
    writeFileSync(from, "something else");
    await assert.rejects(get(to, [f], () => {}), /doesn't match/);
    assert.ok(!existsSync(join(to, "a.bin")) && !existsSync(join(to, "list.json")));
    await get(to, [{ ...f, sha256: "f41f3fa625ff120ddca7ef456bf66371ecea23c129f4e4c32367101edb516cf8" }], () => {});
    assert.equal(JSON.parse(readFileSync(join(to, "list.json"), "utf8")).files[0].bytes, 14);
    assert.ok(FILES.every((x) => /^[0-9a-f]{64}$/.test(x.sha256) && (!x.from.startsWith("http") || /\/resolve\/[0-9a-f]{40}\//.test(x.from))), "every file is one exact version");
    assert.match(readFileSync("package.json", "utf8"), /"onnxruntime-web": "1\.31\.1"/);
  } finally { rmSync(d, { recursive: true, force: true }); }
});
