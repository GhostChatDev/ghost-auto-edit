// Takes the shaking of a hand out of a clip. From one small picture to the next it finds how far everything moved and turned,
// draws the smooth way a calm hand would have gone, and says by how much each picture must be put back. Sums only, no AI.
// Tests: tests/edit-steady.test.ts
import type { Box } from "./frame.ts";

export type Small = { g: ArrayLike<number>; w: number; h: number }; // brightness 0 to 255
export type Move = { x: number; y: number; turn: number }; // x, y as a part of the picture's width; turn in radians
const NONE: Move = { x: 0, y: 0, turn: 0 };
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

function half(p: Small): Small {
  const w = p.w >> 1, h = p.h >> 1, g = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * 2 * p.w + x * 2; g[y * w + x] = (p.g[i] + p.g[i + 1] + p.g[i + p.w] + p.g[i + p.w + 1]) / 4; }
  return { g, w, h };
}
// Three equations with three unknowns, by Cramer's rule.
function solve(m: number[], r: number[]): number[] | null {
  const det = (a: number[]) => a[0] * (a[4] * a[8] - a[5] * a[7]) - a[1] * (a[3] * a[8] - a[5] * a[6]) + a[2] * (a[3] * a[7] - a[4] * a[6]), d = det(m);
  return Math.abs(d) < 1e-6 ? null : [0, 1, 2].map((k) => det(m.map((v, i) => (i % 3 === k ? r[Math.floor(i / 3)] : v))) / d);
}
// How the picture moved from a to b. The guess is made better step by step (Gauss and Newton), first on a coarse picture,
// then on the fine one. Dots that go their own way, such as somebody walking through, count less and less.
export function moved(a: Small, b: Small): Move {
  const levels = [{ a, b }];
  while (Math.min(levels[0].a.w, levels[0].a.h) > 30 && levels.length < 3) levels.unshift({ a: half(levels[0].a), b: half(levels[0].b) });
  let dx = 0, dy = 0, turn = 0;
  for (const [n, l] of levels.entries()) {
    const { w, h, g } = l.a, to = l.b.g, mx = (w - 1) / 2, my = (h - 1) / 2;
    if (n) { dx *= 2; dy *= 2; }
    for (let round = 0; round < 8; round++) {
      const m = new Array<number>(9).fill(0), r = [0, 0, 0];
      for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
        const u = x - mx, v = y - my, px = x + dx - turn * v, py = y + dy + turn * u;
        if (px < 0 || py < 0 || px >= w - 1 || py >= h - 1) continue;
        const i = y * w + x, gx = (g[i + 1] - g[i - 1]) / 2, gy = (g[i + w] - g[i - w]) / 2;
        if (!gx && !gy) continue;
        const X = Math.floor(px), Y = Math.floor(py), fx = px - X, fy = py - Y, j = Y * w + X;
        const off = (to[j] * (1 - fx) + to[j + 1] * fx) * (1 - fy) + (to[j + w] * (1 - fx) + to[j + w + 1] * fx) * fy - g[i], k = 1 / (1 + (off / 12) ** 2), gt = gy * u - gx * v;
        m[0] += k * gx * gx; m[1] += k * gx * gy; m[2] += k * gx * gt; m[4] += k * gy * gy; m[5] += k * gy * gt; m[8] += k * gt * gt;
        r[0] -= k * gx * off; r[1] -= k * gy * off; r[2] -= k * gt * off;
      }
      m[3] = m[1]; m[6] = m[2]; m[7] = m[5]; m[0] += 1; m[4] += 1; m[8] += 1; // an even wall says nothing: then nothing moved
      const s = solve(m, r);
      if (!s) break;
      dx += s[0]; dy += s[1]; turn += s[2];
      if (Math.abs(s[0]) + Math.abs(s[1]) < 0.005) break;
    }
  }
  const far = { x: dx / a.w, y: dy / a.w, turn };
  return [far.x, far.y].every((v) => Math.abs(v) < 0.15) && Math.abs(turn) < 0.1 ? far : NONE; // further than a hand shakes: a cut inside the clip, or nothing to hold on to
}

const CALM = 0.4, MOST = 0.06, TURN = 0.035; // seconds the way is smoothed over; the furthest a picture is put back
// For each picture, how far to put it back. null: the clip is calm already.
export function steadied(steps: Move[], fps: number): Move[] | null {
  const way = [NONE];
  for (const s of steps) { const l = way[way.length - 1]; way.push({ x: l.x + s.x, y: l.y + s.y, turn: l.turn + s.turn }); }
  const n = way.length, reach = Math.ceil(CALM * fps * 2.5), share = Array.from({ length: 2 * reach + 1 }, (_, i) => Math.exp(-0.5 * ((i - reach) / (CALM * fps)) ** 2)), all = share.reduce((a, b) => a + b, 0);
  // Past its ends the way goes on as it came, mirrored, so that a slow pan isn't held back there.
  const at = (i: number, k: keyof Move): number => (n < 2 ? 0 : i < 0 ? 2 * way[0][k] - at(Math.min(n - 1, -i), k) : i >= n ? 2 * way[n - 1][k] - at(Math.max(0, 2 * (n - 1) - i), k) : way[i][k]);
  const back = way.map((p, i) => { const s = (k: keyof Move, most: number) => clamp(share.reduce((a, v, j) => a + v * at(i + j - reach, k), 0) / all - p[k], -most, most); return { x: s("x", MOST), y: s("y", MOST), turn: s("turn", TURN) }; });
  const shake = Math.sqrt(back.reduce((a, b) => a + b.x ** 2 + b.y ** 2 + (b.turn / 3) ** 2, 0) / n);
  return shake < 0.0012 ? null : back;
}
export const furthest = (all: Move[]): Move => all.reduce((a, b) => ({ x: Math.max(a.x, Math.abs(b.x)), y: Math.max(a.y, Math.abs(b.y)), turn: Math.max(a.turn, Math.abs(b.turn)) }), NONE);

// The part of the picture to draw (b is the part without steadying), moved by the shake, and as much closer as it takes that no
// edge is ever seen. rim: how much more must be drawn on each side before it is turned.
export function held(b: Box, pw: number, ph: number, back: Move, most: Move): Box & { rim: number } {
  const big = Math.max(b.w, b.h), need = (v: number) => 2 * (v * pw + (most.turn * big) / 2), z = clamp(Math.max(b.w / Math.max(1, pw - need(most.x)), b.h / Math.max(1, ph - need(most.y))), 1, 1.25), w = b.w / z, h = b.h / z, rim = (Math.abs(back.turn) * Math.max(w, h)) / 2, edge = (most.turn * Math.max(w, h)) / 2;
  const place = (mid: number, size: number, all: number, far: number, by: number) => { const room = Math.max(0, all - size), safe = Math.min(room / 2, far + edge); return clamp(clamp(mid - size / 2, safe, room - safe) - by, Math.min(rim, room / 2), Math.max(room / 2, room - rim)); };
  return { x: place(b.x + b.w / 2, w, pw, most.x * pw, back.x * pw), y: place(b.y + b.h / 2, h, ph, most.y * pw, back.y * pw), w, h, rim };
}
