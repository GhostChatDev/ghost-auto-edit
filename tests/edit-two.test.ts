import { test } from "node:test";
import assert from "node:assert/strict";
import { ask } from "../src/edit/ask.ts";
import { change, exact } from "../src/edit/change.ts";
import { times } from "../src/edit/measure.ts";
import { makePlan, type Item, type Plan } from "../src/edit/plan.ts";
import { cutOut, screenIn, screenOf, type Colour } from "../src/edit/screen.ts";
import { cast, paired, PLACES, rooms, type Cast, type Two } from "../src/edit/two.ts";

const look = (at: number) => ({ at, sharp: 0.5, light: 0.5, move: 0.2, across: 0.3, down: 0.5 });
const video = (id: number, seconds: number, more: Partial<Item> = {}): Item => ({ id, kind: "video", seconds, looks: times(seconds).map(look), ...more });
const GREEN: Colour = [20, 180, 60], clips = [video(1, 10, { screen: GREEN }), video(2, 4), video(3, 20)];
const film = exact([{ clip: 1, from: 1, seconds: 2 }, { clip: 3, from: 9, seconds: 2 }], clips, { bpm: 120 }) as Plan;
// A person (skin) on a screen that is lit unevenly, with a soft edge.
const W = 40, H = 40, dots = (c: Colour, blue = false) => { const d = new Uint8ClampedArray(W * H * 4); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const a = Math.min(1, Math.max(0, (11 - Math.hypot(x - 20, y - 24)) / 2)), lit = 0.65 + (0.35 * x) / W, skin = [200, 150, 120], i = (y * W + x) * 4, k = blue ? [c[0], c[2], c[1]] : c; for (let n = 0; n < 3; n++) d[i + n] = skin[n] * a + k[n] * lit * (1 - a); d[i + 3] = 255; } return d; };

test("a green or a blue screen is found; a room, a lawn and a blue sky are not one", () => {
  const g = screenOf(dots(GREEN), W, H)!, b = screenOf(dots(GREEN, true), W, H)!;
  assert.ok(g[1] > 110 && g[0] < 30); assert.ok(b[2] > 110 && b[1] < 80);
  const plain = (r: number, gr: number, bl: number) => { const d = new Uint8ClampedArray(W * H * 4); for (let i = 0; i < d.length; i += 4) d.set([r, gr, bl, 255], i); return screenOf(d, W, H); };
  assert.equal(plain(120, 110, 100), null); assert.equal(plain(95, 125, 60), null); assert.equal(plain(125, 175, 235), null);
  assert.equal(screenIn([g, null, null]), undefined); assert.deepEqual(screenIn([g, g, null]), g);
});
test("the screen goes, the person stays, the edge is soft and not green", () => {
  for (const blue of [false, true]) {
    const d = dots(GREEN, blue), key = screenOf(d, W, H)!; cutOut(d, key);
    const at = (x: number, y: number) => [...d.slice((y * W + x) * 4, (y * W + x) * 4 + 4)];
    for (const x of [0, 5, 35, 39]) assert.equal(at(x, 3)[3], 0, `screen at ${x}`);
    assert.deepEqual(at(20, 24), [200, 150, 120, 255]);
    let soft = 0;
    for (let i = 0; i < d.length; i += 4) { if (d[i + 3] > 0 && d[i + 3] < 255) soft++; if (d[i + 3]) assert.ok(d[i + (blue ? 2 : 1)] <= Math.max(d[i], d[i + (blue ? 1 : 2)]), "no shine"); }
    assert.ok(soft > 20);
  }
});
test("one shot gets a second clip, in step, and never past its end", () => {
  const side = change(film, clips, { do: "pair", shot: 1, clip: 3, how: "side" }) as Plan;
  assert.deepEqual([side.shots[0].two!.item, side.shots[0].two!.from, side.shots[1].two], [3, 1, undefined]);
  assert.equal((change(side, clips, { do: "from", shot: 1, from: 5 }) as Plan).shots[0].two!.from, 5);
  const short = change(film, clips, { do: "pair", shot: 2, clip: 2, how: "corner", place: "top left" }) as Plan;
  assert.equal(short.shots[1].two!.from, 2); assert.equal(short.shots[1].two!.place, "top left");
  assert.equal((change(short, clips, { do: "length", shot: 2, seconds: 6 }) as Plan).shots[1].two!.from, 0);
  const own = change(film, clips, { do: "pair", shot: 1, clip: 3, how: "side", from: 12 }) as Plan;
  assert.equal((change(own, clips, { do: "from", shot: 1, from: 5 }) as Plan).shots[0].two!.from, 12);
  assert.equal((change(side, clips, { do: "single", shot: 1 }) as Plan).shots[0].two, undefined);
  assert.equal((change(side, clips, { do: "clip", shot: 1, clip: 3 }) as Plan).shots[0].two, undefined);
});
test("what can't be is said", () => {
  assert.match(change(film, clips, { do: "pair", shot: 2, clip: 1, how: "behind" }) as string, /no green or blue screen/);
  assert.match(change(film, clips, { do: "pair", shot: 1, clip: 1, how: "side" }) as string, /already/);
  assert.match(change(film, clips, { do: "pair", shot: 1, clip: 9, how: "side" }) as string, /no clip 9/);
  assert.match(exact([{ clip: 2, seconds: 2, two: { clip: 1, how: "behind" } }], clips, { bpm: 120 }) as string, /no green/);
  assert.match(cast(clips, { how: "side", with: 7, clip: 0 }, []) as string, /no clip 7/);
  assert.match(cast([clips[1]], { how: "side", with: 1, clip: 0 }, []) as string, /two clips/);
  assert.match(cast(clips.slice(1), { how: "behind", with: 1, clip: 0 }, []) as string, /None of your clips/);
});
test("through a whole film the second clip is no shot of its own", () => {
  const c = cast(clips, { how: "behind", with: 3, clip: 0 }, []) as Cast, p = paired(makePlan(c.mine, { style: "promo", seconds: 15, seed: 1 })!, clips, c);
  assert.ok(p.shots.every((s) => s.item !== 3)); assert.ok(p.shots.some((s) => s.item === 1) && p.shots.every((s) => Boolean(s.two) === (s.item === 1)));
});
test("when only the corner speaks, it is the one that is cut and heard", () => {
  const talk = [video(1, 30, { speech: [] }), video(2, 30, { speech: [[1, 20]] })], c = cast(talk, { how: "corner", with: 2, clip: 0 }, []) as Cast;
  assert.deepEqual([c.mine[0].id, c.others[0].id, c.small], [2, 1, true]);
  const p = paired(makePlan(c.mine, { style: "talk", seconds: 15, seed: 1 })!, talk, c);
  assert.ok(p.shots.every((s) => s.item === 2 && s.two!.small && s.two!.item === 1));
});
test("both pictures stay on the canvas in every shape", () => {
  for (const [w, h] of [[1080, 1920], [1080, 1080], [1920, 1080]]) for (const how of ["side", "corner"] as const) for (const place of [undefined, ...PLACES]) for (const size of [[1080, 1920], [1920, 1080]] as [number, number][]) for (const small of [undefined, true as const]) {
    const r = rooms(w, h, { item: 2, from: 0, how, across: 0.5, down: 0.5, place, small } as Two, size, size, 0.3, true);
    for (const b of [r.own, r.other]) assert.ok(b.x >= 0 && b.y >= 0 && b.x + b.w <= w && b.y + b.h <= h && b.w > 0 && b.h > 0);
    if (how === "side") assert.equal(r.own.w * r.own.h + r.other.w * r.other.h, w * h);
    else { const b = small ? r.own : r.other; assert.ok(b.w * b.h < w * h * 0.2); }
  }
});
test("a person before a green screen is seen from head to foot in every shape", () => {
  const two = { item: 2, from: 0, how: "behind", across: 0.5, down: 0.5 } as Two;
  assert.deepEqual(rooms(1920, 1080, two, [1920, 1080], [1080, 1920], 0.5, false).own, { x: 656, y: 0, w: 608, h: 1080 });
  assert.deepEqual(rooms(1080, 1920, two, [1920, 1080], [1920, 1080], 0.5, false).own, { x: 0, y: 0, w: 1080, h: 1920 });
});
test("without a face that was found, the head stays in a low room; a place said exactly stays", () => {
  const t = (change(film, clips, { do: "pair", shot: 1, clip: 3, how: "side" }) as Plan).shots[0].two!;
  assert.ok(t.lift && t.down <= 0.4);
  assert.equal((exact([{ clip: 1, seconds: 2, down: 0.8, two: { clip: 3, how: "side" } }], clips, { bpm: 120 }) as Plan).shots[0].two!.lift, undefined);
  const seen = clips.map((c) => ({ ...c, people: 1 }));
  assert.equal((change(film, seen, { do: "pair", shot: 1, clip: 3, how: "side" }) as Plan).shots[0].two!.lift, undefined);
});
test("people say it in many ways", () => {
  const w = (t: string) => { const a = ask(t); assert.deepEqual([a.unsure, a.changes], [[], []], t); return a.wants.pair; }, c = (t: string) => { const a = ask(t); assert.deepEqual([a.unsure, a.wants], [[], {}], t); return a.changes; };
  for (const t of ["Green screen with clip 3", "Put clip 3 behind me", "Use clip 3 as the background", "Replace the green background with clip 3"]) assert.deepEqual(w(t), { how: "behind", with: 3, clip: 0 }, t);
  assert.deepEqual(w("Clip 3 behind clip 1"), { how: "behind", with: 3, clip: 1 });
  for (const t of ["Split screen", "Split screen with clip 2", "side by side"]) assert.deepEqual(w(t), { how: "side", with: 2, clip: 0 }, t);
  assert.deepEqual(w("Clip 1 and clip 2 side by side"), { how: "side", with: 2, clip: 1 });
  assert.deepEqual(w("Picture in picture with clip 3"), { how: "corner", with: 3, clip: 0 });
  assert.deepEqual(w("Put clip 2 in the bottom left corner"), { how: "corner", with: 2, clip: 0, place: "bottom left" });
  for (const t of ["No split screen", "remove the green screen"]) assert.equal(w(t), null, t);
  assert.deepEqual(c("Put clip 2 in the corner of shot 3"), [{ do: "pair", shot: 3, clip: 2, how: "corner" }]);
  assert.deepEqual(c("Shot 2 side by side with clip 3"), [{ do: "pair", shot: 2, clip: 3, how: "side" }]);
  assert.deepEqual(c("Clip 4 behind shot 1"), [{ do: "pair", shot: 1, clip: 4, how: "behind" }]);
  assert.deepEqual(c("No split screen in shot 2"), [{ do: "single", shot: 2 }]);
  assert.deepEqual(c("Use clip 3 in shot 2"), [{ do: "clip", shot: 2, clip: 3 }]);
});
