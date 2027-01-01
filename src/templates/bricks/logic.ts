// Brick Garden's rules: a paddle, a ball, rows of bricks. Clear them all and the next row set comes, a little faster.
export const W = 360, H = 480;
export const FEEL = { paddle: 78, paddleSpeed: 430, ball: 270, faster: 1.08, r: 8, lives: 3 };
export type Brick = { x: number; y: number; w: number; h: number; row: number };
export type S = { p: number; x: number; y: number; vx: number; vy: number; held: boolean; bricks: Brick[]; score: number; lives: number; level: number };
export const wall = (): Brick[] => Array.from({ length: 30 }, (_, n) => ({ x: 14 + (n % 6) * 56, y: 60 + Math.floor(n / 6) * 26, w: 50, h: 20, row: Math.floor(n / 6) }));
export const start = (): S => ({ p: W / 2, x: W / 2, y: H - 48, vx: 0, vy: 0, held: true, bricks: wall(), score: 0, lives: FEEL.lives, level: 1 });
const clamp = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));

export function step(s: S, i: { left: boolean; right: boolean; hit: boolean; at: number | null }, dt: number): S {
  if (s.lives <= 0) return s;
  const reach = FEEL.paddleSpeed * dt, half = FEEL.paddle / 2, r = FEEL.r;
  const goal = i.left || i.right ? s.p + (i.right ? reach : 0) - (i.left ? reach : 0) : i.at === null ? s.p : s.p + clamp(i.at - s.p, -reach * 2, reach * 2);
  const p = clamp(goal, half, W - half);
  if (s.held) {
    if (!i.hit) return { ...s, p, x: p, y: H - 48 };
    const v = FEEL.ball * FEEL.faster ** (s.level - 1);
    return { ...s, p, held: false, vx: v * 0.4, vy: -v * 0.917 };
  }
  let { vx, vy } = s;
  let x = s.x + vx * dt, y = s.y + vy * dt;
  if (x < r || x > W - r) (vx = -vx), (x = clamp(x, r, W - r));
  if (y < r) (vy = Math.abs(vy)), (y = r);
  const v = Math.hypot(vx, vy);
  if (vy > 0 && y + r >= H - 40 && y - r < H - 28 && Math.abs(x - p) < half + r) {
    const a = clamp((x - p) / half, -1, 1) * 1.05; // where it lands on the paddle decides the angle
    (vx = v * Math.sin(a)), (vy = -v * Math.cos(a)), (y = H - 40 - r);
  }
  const n = s.bricks.findIndex((b) => x + r > b.x && x - r < b.x + b.w && y + r > b.y && y - r < b.y + b.h);
  let { bricks, score, level, lives } = s, held = false as boolean;
  if (n >= 0) {
    const b = bricks[n];
    if (s.y + r <= b.y || s.y - r >= b.y + b.h) vy = -vy; else vx = -vx;
    bricks = bricks.filter((_, k) => k !== n);
    score += 10 * level;
    (x = s.x), (y = s.y);
  }
  if (!bricks.length) (bricks = wall()), (level += 1), (held = true);
  if (y > H + r) (lives -= 1), (held = true);
  return { p, x, y, vx, vy, held, bricks, score, lives, level };
}
