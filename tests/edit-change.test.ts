import { test } from "node:test";
import assert from "node:assert/strict";
import { times, type Look } from "../src/edit/measure.ts";
import { change, type Change } from "../src/edit/change.ts";
import { makePlan, type Item, type Plan } from "../src/edit/plan.ts";

const at = (t: number): Look => ({ at: t, sharp: 0.5, light: 0.5, move: 0.2, across: 0.5, down: 0.5 });
const clips: Item[] = [1, 2, 3, 4].map((id) => ({ id: id * 10, kind: "video", seconds: 12, looks: times(12).map(at) }));
clips.push({ id: 50, kind: "photo", seconds: 0, looks: [at(0)] }, { id: 60, kind: "video", seconds: 1.2, looks: times(1.2).map(at) });
const p = makePlan(clips, { style: "promo" })!, beat = (60 / p.bpm) * p.fps;
const good = (x: Plan | string): Plan => {
  assert.notEqual(typeof x, "string", String(x));
  const q = x as Plan;
  let next = 0;
  for (const s of q.shots) { assert.equal(s.start, next); next += s.frames; assert.ok(Math.abs(s.start / beat - Math.round(s.start / beat)) * beat <= 0.6, "on the beat"); const i = clips.find((c) => c.id === s.item)!; if (i.kind === "video") assert.ok(s.from >= 0 && s.from + s.frames / q.fps <= i.seconds + 0.02, `past the end: ${s.from} ${s.frames / q.fps}`); }
  assert.equal(next, q.frames); assert.ok(Math.abs(q.seconds - q.frames / q.fps) < 1e-9);
  return q;
};
const does = (c: Change) => good(change(p, clips, c));

test("out, swap, move: only what was asked changes", () => {
  const ids = (q: Plan) => q.shots.map((s) => `${s.item}@${s.from.toFixed(2)}`), was = ids(p);
  assert.deepEqual(ids(does({ do: "out", shot: 2 })), was.filter((_, i) => i !== 1));
  assert.deepEqual(ids(does({ do: "swap", shot: 1, with: 3 })), [was[2], was[1], was[0], ...was.slice(3)]);
  assert.deepEqual(ids(does({ do: "move", shot: 4, to: 1 })), [was[3], was[0], was[1], was[2], ...was.slice(4)]);
  assert.equal(p.shots.length, was.length, "the old plan stays as it was");
});
test("longer, shorter, an exact part of an exact clip", () => {
  assert.ok(does({ do: "length", shot: 2, by: 1 }).seconds > p.seconds);
  const q = does({ do: "clip", shot: 3, clip: 2, from: 4.5 });
  assert.equal(q.shots[2].item, 20); assert.equal(q.shots[2].from, 4.5);
  assert.equal(does({ do: "clip", shot: 3, clip: 5 }).shots[2].item, 50);
  assert.equal(does({ do: "zoom", shot: 1, zoom: 9 }).shots[0].zoom, 3);
  const n = p.shots.findIndex((s) => s.item !== 50), m = does({ do: "moment", shot: n + 1 });
  assert.ok(Math.abs(m.shots[n].from - p.shots[n].from) > 0.4);
});
test("opens and closes with the clip that was named", () => {
  assert.equal(does({ do: "open", clip: 5 }).shots[0].item, 50);
  assert.equal(does({ do: "close", clip: 2 }).shots.at(-1)!.item, 20);
});
test("what can't be is said, in words", () => {
  for (const [c, re] of [[{ do: "out", shot: 99 }, /no shot 99/], [{ do: "clip", shot: 1, clip: 9 }, /no clip 9/], [{ do: "clip", shot: 1, clip: 6 }, /too short/], [{ do: "length", shot: 1, seconds: 50 }, /can't be that long/]] as [Change, RegExp][]) { const r = change(p, clips, c); assert.equal(typeof r, "string"); assert.match(r as string, re); }
});
