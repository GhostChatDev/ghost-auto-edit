import { test } from "node:test";
import assert from "node:assert/strict";
import { around, paced, SPEED_IDS, uses, whenIn } from "../src/edit/speed.ts";
import { change, exact } from "../src/edit/change.ts";
import { times } from "../src/edit/measure.ts";
import type { Item, Plan } from "../src/edit/plan.ts";
import { pieces } from "../src/edit/track.ts";

const look = (at: number) => ({ at, sharp: 0.5, light: 0.5, move: 0.2, across: 0.5, down: 0.5 });
const clips: Item[] = [{ id: 1, kind: "video", seconds: 10, looks: times(10).map(look) }, { id: 2, kind: "photo", seconds: 0, looks: [look(0)] }, { id: 3, kind: "video", seconds: 2.5, looks: times(2.5).map(look) }];
const film = exact([{ clip: 1, from: 4, seconds: 2 }, { clip: 2, seconds: 2 }, { clip: 3, from: 0, seconds: 2 }], clips, { bpm: 120 }) as Plan;

test("every speed stays inside its part of the clip, and only backwards goes back", () => {
  for (const s of SPEED_IDS) {
    let last = s === "back" ? 2 : 0;
    for (let t = 0; t <= 2.0001; t += 1 / 30) { const at = whenIn(t, 2, s); assert.ok(at >= -1e-9 && at <= uses(2, s) + 1e-9, `${s} at ${t}: ${at}`); assert.ok(s === "back" ? at <= last + 1e-9 : at >= last - 1e-9, s); last = at; }
  }
  assert.ok(Math.abs(whenIn(2, 2, "ramp") - uses(2, "ramp")) < 1e-9);
  const v = (t: number) => (whenIn(t + 0.01, 2, "ramp") - whenIn(t, 2, "ramp")) / 0.01;
  assert.ok(v(0) > 2 && v(1) < 0.5 && v(1.98) > 2, "rushes, slow, rushes");
});
test("a shot gets a speed around the same moment; what can't be is said", () => {
  const slow = change(film, clips, { do: "speed", shot: 1, speed: "slow" }) as Plan;
  assert.equal(slow.shots[0].speed, "slow"); assert.equal(slow.shots[0].from, 4.5); assert.equal(slow.frames, film.frames);
  const plain = change(slow, clips, { do: "speed", shot: 1, speed: "normal" }) as Plan;
  assert.equal(plain.shots[0].speed, undefined); assert.equal(plain.shots[0].from, 4);
  assert.match(change(film, clips, { do: "speed", shot: 2, speed: "slow" }) as string, /photo/);
  assert.match(change(film, clips, { do: "speed", shot: 3, speed: "fast" }) as string, /too short/);
  assert.equal(around(9, 1, undefined, "fast", 10), 8);
});
test("a fast shot never asks for more than its clip has, whatever is changed after", () => {
  const fast = change(film, clips, { do: "speed", shot: 1, speed: "fast" }) as Plan;
  for (const c of [{ do: "length", shot: 1, seconds: 4 }, { do: "from", shot: 1, from: 9 }, { do: "moment", shot: 1 }] as const) { const p = change(c.do === "moment" ? change(fast, clips, { do: "length", shot: 1, seconds: 1 }) as Plan : fast, clips, c) as Plan, s = p.shots[0]; assert.equal(typeof p, "object"); assert.ok(s.from >= 0 && s.from + uses(s.frames / p.fps, s.speed) <= 10.001, JSON.stringify(c)); }
  assert.match(change(fast, clips, { do: "length", shot: 1, seconds: 6 }) as string, /can't be that long/);
  const photo = change(fast, clips, { do: "clip", shot: 1, clip: 2 }) as Plan;
  assert.equal(photo.shots[0].speed, undefined);
  assert.match(change(fast, clips, { do: "clip", shot: 1, clip: 3 }) as string, /too short/);
});
test("slow motion for the whole film leaves photos and voices alone; its own sound rests", () => {
  const all = paced({ ...film, shots: film.shots.map((s, n) => (n === 2 ? { ...s, voice: { item: 1, from: 0 } } : s)) }, clips, "slow");
  assert.deepEqual(all.shots.map((s) => s.speed), ["slow", undefined, undefined]);
  assert.deepEqual(pieces(all, () => true).map((x) => [x.item, x.at]), [[2, 2], [1, 4]]);
  assert.equal(paced(film, clips, ""), film);
});
