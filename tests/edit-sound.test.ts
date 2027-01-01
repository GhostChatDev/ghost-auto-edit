import { test } from "node:test";
import assert from "node:assert/strict";
import { duck, loudness, speech, TICK } from "../src/edit/hear.ts";
import { mixDown } from "../src/edit/mix.ts";
import { makePlan, talkPlan, type Item } from "../src/edit/plan.ts";
import { cues, effects } from "../src/edit/sfx.ts";
import { RATE, songFor } from "../src/edit/song.ts";
import { STYLE_IDS, STYLES } from "../src/edit/styles.ts";
import { pieces } from "../src/edit/track.ts";
import { captionLines } from "../src/edit/words.ts";
import { times } from "../src/edit/measure.ts";

const peak = (x: ArrayLike<number>) => Array.from(x).reduce((a, v) => Math.max(a, Math.abs(v)), 0);
const voice = (spans: [number, number][], seconds: number, hum = 0.002) => Float64Array.from({ length: seconds * RATE }, (_, i) => { const t = i / RATE; return hum * Math.sin(t * 700) + (spans.some(([a, b]) => t >= a && t < b) ? 0.2 * Math.sin(t * 1400) * (0.6 + 0.4 * Math.sin(t * 25)) : 0); });
const at = (t: number) => ({ at: t, sharp: 0.5, light: 0.5, move: 0.2, across: 0.5, down: 0.5 });

test("speech is found between the pauses; silence and an even hum are not cut", () => {
  const s = speech(loudness(voice([[1, 3], [4.5, 6], [6.2, 7]], 9), RATE));
  assert.equal(s.length, 2);
  for (const [n, [a, b]] of [[0, [1, 3]], [1, [4.5, 7]]] as [number, number[]][]) { assert.ok(Math.abs(s[n][0] - a) < 0.1); assert.ok(Math.abs(s[n][1] - b) < 0.1); }
  assert.deepEqual(speech(loudness(new Float64Array(RATE * 3), RATE)), []);
  assert.equal(speech(loudness(voice([], 4, 0.1), RATE)).length, 1);
});
test("a talking clip keeps every word in its order, loses the pauses, and a photo lies over the voice", () => {
  const items: Item[] = [{ id: 1, kind: "video", seconds: 30, looks: times(30).map(at), speech: [[1, 3], [5, 11], [14, 15.5]] }, { id: 2, kind: "photo", seconds: 0, looks: [at(0)] }];
  const p = talkPlan(items, { style: "talk", seconds: 60 })!, heard = pieces(p, () => true);
  assert.equal(heard.length, 3, "a picture on top doesn't cut the sound");
  assert.deepEqual(heard.map((h) => [Math.round(h.from * 10) / 10, Math.round((h.from + h.long) * 10) / 10]), [[0.9, 3.1], [4.9, 11.1], [13.9, 15.6]]);
  assert.ok(p.shots.some((s) => s.item === 2 && s.voice?.item === 1));
  assert.ok(Math.abs(p.seconds - 10.1) < 0.1);
  assert.equal(makePlan(items, { style: "talk", seconds: 60 })!.shots.length, p.shots.length);
});
for (const id of STYLE_IDS) test(`the song and the effects of ${id}: there, unbroken, as long as the film, the same again`, () => {
  const a = songFor(id, 15, 2);
  assert.equal(a.L.length, 15 * RATE);
  assert.ok(peak(a.L) > 0.3 && peak(a.L) < 0.99 && a.L.every(Number.isFinite));
  assert.ok(Math.abs(a.L[a.L.length - 1]) < 0.01);
  const b = songFor(id, 3.75, 2);
  assert.deepEqual(b.L, songFor(id, 3.75, 2).L);
  const p = makePlan(Array.from({ length: 5 }, (_, i) => ({ id: i, kind: "video" as const, seconds: 20, looks: times(20).map(at) })), { style: id })!;
  assert.ok(Math.abs(p.seconds - 15) < 0.04, `${p.seconds}`);
  const c = cues(p, { style: id, words: "Hi", end: "Bye", endAt: 12.6 });
  assert.ok(c.length >= 2 && c.every((x) => x.at >= 0 && x.at < p.seconds));
  assert.ok(peak(effects(c, p.seconds).L) > 0.05);
  assert.ok(STYLES[id].bpm * 15 / 60 === STYLES[id].block);
});
test("whoever speaks is heard: the music goes down and comes back, and nothing breaks", () => {
  const music = { L: voice([[0, 10]], 10), R: voice([[0, 10]], 10) }, wave = voice([[0, 2]], 2).map((v) => v * 4.5);
  const m = mixDown({ seconds: 10, music, voice: { wave, at: 3 } });
  assert.ok(peak(m.L) <= 0.9);
  const g = duck(loudness(wave, RATE, 3, []).map((v) => v ?? 0).concat(new Array(100).fill(0)));
  assert.ok(g[Math.round(4 / TICK)] < 0.3 && g[g.length - 1] > 0.95);
  assert.equal(peak(mixDown({ seconds: 1 }).L), 0);
});
test("captions are short, in order, and never lie over each other", () => {
  const w = "This is the new one and it is ready to go today. Come and see it".split(" ").map((text, i) => ({ at: i * 0.3, to: i * 0.3 + 0.25, text })), l = captionLines(w, 4);
  assert.ok(l.length > 2);
  for (const [i, x] of l.entries()) { assert.ok(x.words.map((v) => v.text).join(" ").length <= 24); assert.ok(x.to > x.at && x.to <= 4); if (i) assert.ok(x.at >= l[i - 1].to - 1e-9); }
});
