// The rules of the ready games. Played here by code, with a fixed "random", so every run is the same.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as Run from "../src/templates/runner/logic.ts";
import * as Br from "../src/templates/bricks/logic.ts";
import * as St from "../src/templates/stars/logic.ts";
import * as M from "../src/templates/merge/logic.ts";
import * as Pa from "../src/templates/pairs/logic.ts";
import { random } from "../src/catalog/pick.ts";

const dt = 1 / 60, none = { left: false, right: false, go: false, hit: false, at: null };

test("runner: someone who never jumps loses; someone who jumps in time goes far", () => {
  const play = (bot: (s: Run.S) => boolean, seed: number) => {
    let s = Run.start(), held = false;
    const rnd = random(seed);
    for (let n = 0; n < 60 * 60 && !s.dead; n++) { const go = bot(s); s = Run.step(s, { go, hit: go && !held }, dt, rnd); held = go; }
    return s;
  };
  assert.ok(play(() => false, 1).dead);
  const near = (s: Run.S) => s.y > 0 || s.blocks.some((b) => b.x > Run.HERO.x && b.x - Run.HERO.x - Run.HERO.w < Run.speed(s.t) * 0.13);
  for (const seed of [1, 2, 3, 4, 5]) assert.ok(!play(near, seed).dead, `seed ${seed}: every gap can be jumped for a whole minute`);
});

test("runner: holding jumps higher than a tap, and a press just before landing counts", () => {
  const top = (hold: number) => { let s = { ...Run.start(), next: 99 }, most = 0; for (let n = 0; n < 60; n++) (s = Run.step(s, { go: n < hold, hit: n === 0 }, dt)), (most = Math.max(most, s.y)); return most; };
  assert.ok(top(30) > top(2) * 1.6);
  let s: Run.S = { ...Run.start(), next: 99, y: 12, vy: -300, air: 1 };
  s = Run.step(s, { go: true, hit: true }, dt);
  for (let n = 0; n < 5; n++) s = Run.step(s, { go: true, hit: false }, dt);
  assert.ok(s.y > 10 && s.vy > 0, "jumped again on landing");
});

test("bricks: the ball stays on the board, bricks give points, missing costs a life", () => {
  let s = Br.start();
  for (let n = 0; n < 60 * 240 && s.level < 2 && s.lives > 0; n++) {
    s = Br.step(s, { left: false, right: false, hit: true, at: s.x + 20 * Math.sin(n / 40) }, dt);
    assert.ok(s.x >= 0 && s.x <= Br.W && s.y >= 0, `ball is on the board at step ${n}`);
  }
  assert.ok(s.level === 2 && s.score >= 300, `a good player clears the wall (score ${s.score}, level ${s.level})`);
  let idle = Br.start();
  for (let n = 0; n < 60 * 120 && idle.lives > 0; n++) idle = Br.step(idle, { ...none, hit: true, at: 0 }, dt);
  assert.equal(idle.lives, 0);
});

test("stars: catching scores, rocks cost a life, a row is worth more", () => {
  const at = (rock: boolean, row = 0): St.S => ({ ...St.start(), next: 9, row, things: [{ id: 1, x: St.W / 2, y: St.H - 57, rock }] });
  assert.deepEqual([St.step(at(false), none, dt).score, St.step(at(false, 9), none, dt).score], [1, 3]);
  const hit = St.step(at(true, 4), none, dt);
  assert.deepEqual([hit.lives, hit.row, hit.score], [2, 0, 0]);
});

test("merge: tiles slide, join once per move, and the end is found", () => {
  const r = M.slide([2, 2, 2, 2, 4, 0, 4, 8, 0, 0, 0, 2, 2, 4, 8, 16], "left");
  assert.deepEqual(r.board, [4, 4, 0, 0, 8, 8, 0, 0, 2, 0, 0, 0, 2, 4, 8, 16]);
  assert.deepEqual([r.gained, r.moved], [16, true]);
  assert.deepEqual(M.slide([2, 0, 0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], "down").board.slice(12), [4, 0, 0, 0]);
  assert.ok(M.stuck([2, 4, 2, 4, 4, 2, 4, 2, 2, 4, 2, 4, 4, 2, 4, 2]));
  assert.equal(M.start(random(1)).filter(Boolean).length, 2);
});

test("pairs: two cards at a time, pairs stay up, a perfect game is 100", () => {
  let s: Pa.S = { cards: ["a", "b", "a", "b"], up: [], found: [], tries: 0 };
  s = Pa.turn(Pa.turn(s, 0), 1);
  assert.equal(Pa.turn(s, 2), s, "a third card waits");
  s = Pa.hide(s);
  for (const n of [0, 2, 1, 3]) s = Pa.turn(s, n);
  assert.ok(Pa.won(s));
  assert.equal(Pa.score(s), 67);
  const all = Pa.start(["a", "b", "c"], random(2)).cards;
  assert.deepEqual([...all].sort(), ["a", "a", "b", "b", "c", "c"]);
});
