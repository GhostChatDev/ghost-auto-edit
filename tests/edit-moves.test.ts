// A 3D figure's moves as one clip: the sums, without a browser.
import { test } from "node:test";
import assert from "node:assert/strict";
import { moveOf, pick, poseAt, spotAt, timeline } from "../src/edit/moves.ts";

const HAVE = [["idle-loop", 2], ["walk-loop", 0.8], ["strike", 1], ["jump", 1.1], ["dance", 2.73], ["kick", 0.9], ["hurt", 0.7]].map(([n, s]) => moveOf(n as string, s as number));

test("the moves asked for come in that order; what the figure lacks is said", () => {
  assert.deepEqual(pick(HAVE, ["strike", "fly", "walk", "strike"]), { names: ["strike", "walk"], missing: ["fly"] });
  const own = pick(HAVE); assert.equal(own.names.length, 5); assert.equal(own.names[0], "walk"); assert.ok(own.names.includes("strike")); assert.deepEqual(own.missing, []);
  assert.deepEqual(pick([moveOf("still", 0)]).names, []);
});

test("a walk goes round in whole rounds, a strike ends standing still, and each says when it is", () => {
  const { parts, told, seconds } = timeline(HAVE, ["walk", "strike"]);
  assert.deepEqual(told.map((m) => m.name), ["walk", "strike"]); assert.equal(told[0].from, 0); assert.equal(told[1].from, told[0].to); assert.equal(told[1].to, seconds);
  assert.ok(Math.abs(told[0].to / 0.8 - Math.round(told[0].to / 0.8)) < 1e-6 && told[0].to >= 2.39); assert.equal(HAVE[parts.at(-1)!.move].name, "idle");
  const again = timeline([moveOf("wave", 0.9)], ["wave"]); assert.equal(again.parts.length, 3, "without standing still it is done again");
});

test("at every moment the shares add up to one, a time lies inside its move, and no limb jumps from one move to the next", () => {
  const { parts, seconds } = timeline(HAVE, ["walk", "strike", "dance"]);
  const share = (t: number) => { const s = HAVE.map(() => 0); for (const p of poseAt(HAVE, parts, t)) { s[p.move] += p.share; assert.ok(p.time >= 0 && p.time < HAVE[p.move].seconds, `${p.time} at ${t}`); } assert.ok(Math.abs(s.reduce((a, b) => a + b) - 1) < 1e-9); return s; };
  for (let n = 1, before = share(0); n < seconds * 30; n++) { const now = share(n / 30); now.forEach((x, i) => assert.ok(Math.abs(x - before[i]) < 0.2, `a jump at ${n / 30}`)); before = now; }
});

test("the eye is far enough back during the whole of a wide move, and never jumps", () => {
  const spots = [{ from: 0, to: 2, far: 5, middle: 1 }, { from: 2, to: 4, far: 9, middle: 1.4 }, { from: 4, to: 6, far: 6, middle: 1 }];
  for (let t = 2; t < 4; t += 0.05) assert.ok(spotAt(spots, t).far >= 9 - 1e-9, String(t));
  for (let t = 1 / 30; t < 6; t += 1 / 30) { assert.ok(Math.abs(spotAt(spots, t).far - spotAt(spots, t - 1 / 30).far) < 0.45, String(t)); assert.ok(spotAt(spots, t).far >= 5); }
});
