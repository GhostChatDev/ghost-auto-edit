import { test } from "node:test";
import assert from "node:assert/strict";
import { apart, changed, grey, look, mark, score, times, tiny } from "../src/edit/measure.ts";

const W = 96, H = 64;
const pic = (f: (x: number, y: number) => number) => Uint8Array.from({ length: W * H }, (_, i) => f(i % W, Math.floor(i / W)));
const checks = pic((x, y) => ((x >> 2) + (y >> 2)) % 2 ? 190 : 60), blurred = pic((x) => 90 + x / 3);

test("grey weighs the colours as an eye does", () => assert.deepEqual([...grey([255, 255, 255, 255, 0, 0, 0, 255, 0, 255, 0, 255, 0, 0, 255, 255])], [255, 0, 149, 28]));
test("a sharp picture beats a blurred one, and a lit one beats a dark one", () => {
  assert.ok(look(checks, W, H).sharp > look(blurred, W, H).sharp + 0.3);
  assert.ok(score(look(checks, W, H)) > score(look(blurred, W, H)));
  assert.ok(score(look(checks, W, H)) > 2 * score(look(pic((x, y) => checks[y * W + x] / 12), W, H)));
});
test("it knows on which side the details are", () => {
  const right = pic((x, y) => (x > 64 ? checks[y * W + x] : 120)), low = pic((x, y) => (y > 44 ? checks[y * W + x] : 120));
  assert.ok(look(right, W, H).across > 0.7);
  assert.ok(look(low, W, H).down > 0.7);
  const plain = look(pic(() => 120), W, H);
  assert.deepEqual([plain.across, plain.down, plain.sharp], [0.5, 0.5, 0]);
});
test("movement: none for the same picture, a lot for another; a shaking hand scores less than a calm one", () => {
  assert.equal(look(checks, W, H, 0, checks).move, 0);
  assert.ok(look(checks, W, H, 0, pic((x, y) => 250 - checks[y * W + x])).move > 0.9);
  const l = { at: 0, sharp: 0.5, light: 0.5, across: 0.5, down: 0.5 };
  assert.ok(score({ ...l, move: 0.3 }) > score({ ...l, move: 1 }));
  assert.ok(score({ ...l, move: 0.3 }) > score({ ...l, move: 0 }));
});
test("two photos of the same thing have nearly the same mark, others don't", () => {
  const hill = (x: number, y: number) => 128 + 90 * Math.sin(x / 9) * Math.cos(y / 11), a = mark(pic(hill), W, H);
  assert.ok(apart(a, mark(pic((x, y) => hill(x + 1, y) + 8), W, H)) <= 9);
  assert.ok(apart(a, mark(pic((x, y) => hill(x * 2 + 20, y * 0.4)), W, H)) > 20);
});
test("two products on the same white ground are not the same photo; the same one a little lighter is", () => {
  const shop = (inside: (x: number, y: number) => boolean, c: number[], plus = 0) => Uint8ClampedArray.from({ length: W * H * 4 }, (_, i) => { const d = i >> 2, x = d % W, y = Math.floor(d / W); return i % 4 === 3 ? 255 : (inside(x, y) ? c[i % 4] : 245) + plus; });
  const ball = (x: number, y: number) => (x - 48) ** 2 + (y - 32) ** 2 < 180, mug = (x: number, y: number) => x > 36 && x < 60 && y > 20 && y < 46;
  const t = (p: Uint8ClampedArray) => tiny(p, W, H);
  assert.ok(changed(t(shop(ball, [200, 40, 40])), t(shop(mug, [30, 90, 160]))) > 0.05);
  assert.ok(changed(t(shop(ball, [200, 40, 40])), t(shop(ball, [30, 90, 160]))) > 0.05);
  assert.equal(changed(t(shop(ball, [200, 40, 40])), t(shop(ball, [200, 40, 40], 8))), 0);
});
test("looks every half second, 40 times at most, always inside the clip", () => {
  assert.equal(times(5).length, 10);
  assert.equal(times(0.2).length, 1);
  assert.equal(times(3600).length, 40);
  for (const s of [0.2, 3, 3600]) for (const t of times(s)) assert.ok(t > 0 && t < s);
});
