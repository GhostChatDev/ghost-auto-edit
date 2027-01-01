import { test } from "node:test";
import assert from "node:assert/strict";
import { times, type Look } from "../src/edit/measure.ts";
import { inOrder, makePlan, withoutTwins, type Item, type Plan } from "../src/edit/plan.ts";
import { camera, crop, even, lines, SIZES } from "../src/edit/frame.ts";
import { RATE, secondsOf, song } from "../src/edit/song.ts";

const at = (t: number, sharp = 0.5): Look => ({ at: t, sharp, light: 0.5, move: 0.2, across: 0.5, down: 0.5 });
const video = (id: number, seconds: number, sharp: (t: number) => number = () => 0.5): Item => ({ id, kind: "video", seconds, looks: times(seconds).map((t) => at(t, sharp(t))) });
const photo = (id: number, sharp = 0.5, mark?: string): Item => ({ id, kind: "photo", seconds: 0, looks: [at(0, sharp)], mark });
const plan = (items: Item[], seed = 1) => makePlan(items, { style: "promo", seed });

// What must hold for every film, whatever goes in.
function sound(p: Plan, items: Item[]) {
  let next = 0;
  for (const s of p.shots) { assert.equal(s.start, next); assert.ok(s.frames > 0); next += s.frames; }
  assert.equal(next, p.frames);
  const beat = (60 / p.bpm) * p.fps;
  for (const s of p.shots) assert.ok(Math.abs(s.start / beat - Math.round(s.start / beat)) * beat <= 0.5 + 1e-9, "a cut is not on a beat");
  for (const s of p.shots) { const i = items.find((x) => x.id === s.item)!; if (i.kind === "video") assert.ok(s.from >= 0 && s.from + s.frames / p.fps <= i.seconds, "past the end of the clip"); }
  for (const [n, a] of p.shots.entries()) for (const b of p.shots.slice(n + 1)) if (a.item === b.item && items.find((x) => x.id === a.item)!.kind === "video") assert.ok(a.from + a.frames / p.fps <= b.from || b.from + b.frames / p.fps <= a.from, "the same moment twice");
  if (new Set(p.shots.map((s) => s.item)).size > 1) for (const [n, s] of p.shots.entries()) if (n) assert.notEqual(s.item, p.shots[n - 1].item, "the same clip twice running");
}

test("five clips become exactly 15 seconds, every clip is in it, every cut is on a beat", () => {
  const items = [1, 2, 3, 4, 5].map((i) => video(i, 6 + i)), p = plan(items)!;
  sound(p, items);
  assert.equal(p.seconds, 15);
  assert.equal(new Set(p.shots.map((s) => s.item)).size, 5);
  assert.ok(p.shots.length >= 9);
});
test("holds for many mixtures of clips and photos", () => {
  let made = 0;
  for (let s = 1; s < 250; s++) {
    const r = (n: number) => { const x = Math.sin(s * 91.7 + n * 37.3) * 9999; return x - Math.floor(x); };
    const items = Array.from({ length: 1 + Math.floor(r(0) * 14) }, (_, i) => (r(i + 1) < 0.35 ? photo(i, r(i + 50)) : video(i, 0.3 + r(i + 20) ** 2 * 40, () => r(i + 70))));
    const p = plan(items, s);
    if (p) { made++; sound(p, items); }
  }
  assert.ok(made > 200, `${made}`);
});
test("opens with the best, and takes the good part of a clip", () => {
  const s = plan([video(1, 8), video(2, 8, (t) => (t > 5 ? 0.6 : 0.02)), video(3, 8), video(4, 8), video(5, 8, () => 1)])!.shots;
  assert.equal(s[0].item, 5);
  assert.deepEqual(s.filter((x) => x.item === 2).map((x) => x.from > 4.5), s.filter((x) => x.item === 2).map(() => true));
  assert.ok(s.some((x) => x.item === 2));
});
test("little material makes a shorter film, never a repeated moment; next to nothing makes none", () => {
  assert.equal(plan([video(1, 5), video(2, 5)])!.seconds, 7.5);
  assert.equal(plan([1, 2, 3, 4, 5].map((i) => video(i, 2)))!.seconds, 7.5);
  assert.ok(plan([1, 2, 3, 4].map((i) => video(i, 1.1))));
  assert.equal(plan([photo(1)])!.seconds, 7.5);
  assert.equal(plan([photo(1), photo(2), photo(3), photo(4), photo(5)])!.seconds, 15);
  assert.equal(plan([video(1, 0.5)]), null);
  assert.equal(plan([]), null);
});
test("many clips get more, shorter shots, so up to 16 are in it", () => {
  for (const [n, want] of [[11, 11], [13, 13], [16, 16], [20, 16]]) { const items = Array.from({ length: n }, (_, i) => video(i, 9)), p = plan(items)!; sound(p, items); assert.equal(new Set(p.shots.map((s) => s.item)).size, want); }
});
test("twenty clips of an hour are planned quickly", () => {
  const t = performance.now();
  assert.ok(plan(Array.from({ length: 20 }, (_, i) => video(i, 3600))));
  assert.ok(performance.now() - t < 1500);
});
test("of two photos of the same thing the better one stays", () => {
  const a = "10".repeat(32), b = `01${a.slice(2)}`, c = "0110".repeat(16);
  const r = withoutTwins([photo(1, 0.2, a), photo(2, 0.8, b), photo(3, 0.5, c)]);
  assert.deepEqual([r.keep.map((i) => i.id), r.twins], [[2, 3], [1]]);
});
test("same clips and seed, same film; another seed, another film", () => {
  const items = [1, 2, 3, 4, 5, 6].map((i) => video(i, 12));
  assert.deepEqual(plan(items, 3), plan(items, 3));
  assert.notDeepEqual(plan(items, 1)!.shots, plan(items, 2)!.shots);
});
test("the picture always fills the canvas and never leaves its own edge, also while it moves", () => {
  for (const [w, h] of Object.values(SIZES)) for (const [pw, ph] of [[1920, 1080], [1080, 1920], [4032, 3024], [500, 500], [3000, 400]]) for (const across of [0, 0.5, 1]) for (const drift of ["in", "out", "left", "right"] as const) for (const n of [0, 5, 27]) {
    const c = camera({ frames: 28, across, down: 1 - across, drift }, n, 30, true), b = crop(pw, ph, w, h, c.across, c.down, c.zoom);
    assert.ok(b.x >= 0 && b.y >= 0 && b.x + b.w <= pw + 1e-6 && b.y + b.h <= ph + 1e-6);
    assert.ok(Math.abs(b.w / b.h - w / h) < 1e-6, "stretched");
  }
});
test("words break into lines and none is lost", () => {
  assert.deepEqual(lines("  Our new   bread is here ", (l) => l.length <= 10), ["Our new", "bread is", "here"]);
  assert.deepEqual(lines("Extraordinarily good", (l) => l.length <= 5), ["Extraordinarily", "good"]);
  assert.deepEqual(lines("Extraordinarily good", (l) => l.length <= 8, true), ["Extraord", "inarily", "good"]);
  assert.equal(lines("海辺の一日をもう一度見たい", (l) => l.length <= 5, true).join(""), "海辺の一日をもう一度見たい");
  assert.deepEqual(lines("  ", () => true), []);
  assert.deepEqual(even("A day by the sea", (l) => l.length, 12), ["A day by", "the sea"]);
  assert.deepEqual(even("Hello", (l) => l.length, 3), ["Hello"]);
});
test("the music is as long as the film, not silent, never too loud, and starts at once", () => {
  for (const [bars, seed] of [[8, 1], [4, 2], [2, 3]]) {
    const s = song(bars, seed);
    assert.equal(s.L.length, Math.round(secondsOf(bars) * RATE));
    const peak = (x: Float64Array) => x.reduce((a, v) => Math.max(a, Math.abs(v)), 0);
    assert.ok(peak(s.L) < 1 && peak(s.L) > 0.5 && peak(s.R) < 1);
    assert.ok(peak(s.L.slice(0, RATE / 10)) > 0.1);
    assert.ok(Math.abs(s.L[s.L.length - 1]) < 0.01);
  }
});

test("few clips: a short lively film instead of a long one that drags, unless a slow one is asked for or a voice needs the time", () => {
  const few = [video(1, 4), video(2, 6), photo(3)], of = (o: object) => makePlan(few, { style: "promo", ...o })!, pace = (p: Plan) => p.seconds / p.shots.length;
  assert.ok(of({}).seconds >= 7.4 && pace(of({})) <= 2.6, `${of({}).seconds} s, ${pace(of({}))} s a shot`);
  assert.ok(pace(of({ pace: -1 })) > pace(of({})));
  for (const c of [few, [video(1, 3)], [photo(3)]]) assert.ok(makePlan(c, { style: "promo", least: 9 })!.seconds >= 9, "the voice is not cut off");
});

test("in the person's order: always, also with more clips than shots, a black one, or short ones", () => {
  const black: Item = { id: 99, kind: "video", seconds: 8, looks: times(8).map((t) => ({ at: t, sharp: 0, light: 0, move: 0, across: 0.5, down: 0.5 })) };
  const sets: Item[][] = [Array.from({ length: 13 }, (_, i) => video(i + 1, 5)), Array.from({ length: 20 }, (_, i) => video(i + 1, 5, () => (i % 3) / 3)), Array.from({ length: 8 }, (_, i) => video(i + 1, 6)), [video(1, 6), video(2, 6), black, video(4, 6), video(5, 6)], [video(1, 1.5), video(2, 9), photo(3), video(4, 2)]];
  for (const items of sets) for (const style of ["promo", "travel", "family", "product", "music"] as const) for (const seconds of [15, 30, 60]) {
    const p = makePlan(items, { style, seconds, inTurn: true })!;
    assert.ok(p, `${style} ${seconds}`); assert.ok(inOrder(p, items.map((i) => i.id)), `${style} ${seconds}: ${p.shots.map((s) => s.item)}`);
    p.shots.forEach((x, n) => { assert.equal(x.start, n ? p.shots[n - 1].start + p.shots[n - 1].frames : 0); for (const y of p.shots.slice(0, n)) if (y.item === x.item && items.find((i) => i.id === x.item)!.kind === "video") assert.ok(x.from >= y.from + y.frames / p.fps - 0.01, "a moment shown twice, or back in time"); });
  }
});
