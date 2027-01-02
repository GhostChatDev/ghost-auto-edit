import { test } from "node:test";
import assert from "node:assert/strict";
import { crop } from "../src/edit/frame.ts";
import { furthest, held, moved, steadied, type Move, type Small } from "../src/edit/steady.ts";

// A wall with soft spots on it, seen by a camera that moves. Everything moves by exactly what is asked.
const spot = (x: number, y: number) => 120 + 50 * Math.sin(x * 0.31 + Math.sin(y * 0.17) * 2) + 45 * Math.cos(y * 0.27 - x * 0.09) + 20 * Math.sin((x + y) * 0.55);
const view = (dx = 0, dy = 0, turn = 0, w = 96, h = 54, walker?: number): Small => {
  const g = new Uint8Array(w * h), mx = (w - 1) / 2, my = (h - 1) / 2;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const u = x - dx - mx, v = y - dy - my; g[y * w + x] = walker !== undefined && Math.abs(x - walker) < 9 && y > 14 ? 20 : spot(u + turn * v + mx, v - turn * u + my); }
  return { g, w, h };
};
const near = (a: number, b: number, by: number, what: string) => assert.ok(Math.abs(a - b) <= by, `${what}: ${a}, not ${b}`);

test("how far the camera moved and turned is found to a tenth of a dot", () => {
  for (const [dx, dy, turn] of [[0, 0, 0], [0.4, -0.3, 0], [3.2, 1.7, 0], [-7, 4, 0], [1.5, -2, 0.02], [0, 0, -0.03]]) {
    const m = moved(view(), view(dx, dy, turn));
    near(m.x * 96, dx, 0.12, "across"); near(m.y * 96, dy, 0.12, "down"); near(m.turn, turn, 0.002, "turn");
  }
});
test("somebody walking through doesn't pull the picture along; an even wall and another scene say nothing", () => {
  const m = moved(view(0, 0, 0, 96, 54, 30), view(1, 0, 0, 96, 54, 36));
  near(m.x * 96, 1, 0.3, "across");
  const even = { g: new Uint8Array(96 * 54).fill(90), w: 96, h: 54 };
  assert.deepEqual(moved(even, even), { x: 0, y: 0, turn: 0 });
});
test("a shaking hand is taken out and a slow pan stays", () => {
  let s = 7;
  const chance = () => ((s = (s * 16807) % 2147483647) / 2147483647 - 0.5) * 2, way = Array.from({ length: 91 }, (_, i) => ({ x: i * 0.002 + chance() * 0.008, y: chance() * 0.008, turn: chance() * 0.006 }));
  const steps: Move[] = way.slice(1).map((p, i) => ({ x: p.x - way[i].x, y: p.y - way[i].y, turn: p.turn - way[i].turn })), back = steadied(steps, 30)!;
  const rough = (k: keyof Move, put: boolean) => { const at = way.map((p, i) => p[k] + (put ? back[i][k] : 0)); return Math.sqrt(at.slice(2).reduce((a, v, i) => a + (v - 2 * at[i + 1] + at[i]) ** 2, 0)); };
  for (const k of ["x", "y", "turn"] as const) assert.ok(rough(k, true) < rough(k, false) * 0.12, `${k}: ${rough(k, true)} of ${rough(k, false)}`);
  const end = way[90].x + back[90].x - way[0].x - back[0].x;
  near(end, 0.18, 0.03, "the pan");
  assert.equal(steadied(Array.from({ length: 60 }, () => ({ x: 0.002, y: 0, turn: 0 })), 30), null, "a smooth pan needs nothing");
  assert.equal(steadied([], 30), null);
});
test("no edge of the picture is ever seen, in any shape", () => {
  const most = { x: 0.05, y: 0.04, turn: 0.03 };
  for (const [pw, ph] of [[1920, 1080], [1080, 1920], [640, 480]]) for (const [w, h] of [[1080, 1920], [1080, 1080], [1920, 1080]]) for (const across of [0.15, 0.5, 0.85]) for (const sx of [-1, 0, 1]) for (const sy of [-1, 1]) for (const st of [-1, 1]) {
    const b = held(crop(pw, ph, w, h, across, 0.5), pw, ph, { x: most.x * sx, y: most.y * sy, turn: most.turn * st }, most);
    assert.ok(b.x - b.rim >= -1e-6 && b.y - b.rim >= -1e-6 && b.x + b.w + b.rim <= pw + 1e-6 && b.y + b.h + b.rim <= ph + 1e-6, JSON.stringify({ pw, ph, w, h, b }));
    near(b.w / b.h, w / h, 1e-6, "shape");
  }
  assert.deepEqual(furthest([{ x: -2, y: 1, turn: 0 }, { x: 1, y: -3, turn: 0.1 }]), { x: 2, y: 3, turn: 0.1 });
});
