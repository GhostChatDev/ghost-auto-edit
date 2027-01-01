// Star Catcher's rules: catch the stars, let the rocks go by. Three rocks and it's over; stars in a row are worth more.
export const W = 360, H = 480;
export const FEEL = { speed: 330, basket: 66, fall: 150, faster: 4, every: 0.75, quickest: 0.3, rocks: 0.28, lives: 3 };
export type Thing = { x: number; y: number; rock: boolean; id: number };
export type S = { x: number; things: Thing[]; t: number; next: number; made: number; score: number; row: number; lives: number };
export const start = (): S => ({ x: W / 2, things: [], t: 0, next: 0.4, made: 0, score: 0, row: 0, lives: FEEL.lives });

export function step(s: S, i: { left: boolean; right: boolean; at: number | null }, dt: number, rnd: () => number = Math.random): S {
  if (s.lives <= 0) return s;
  const reach = FEEL.speed * dt, half = FEEL.basket / 2;
  const move = i.left || i.right ? (i.right ? reach : 0) - (i.left ? reach : 0) : i.at === null ? 0 : Math.max(-reach * 1.6, Math.min(reach * 1.6, i.at - s.x));
  const x = Math.min(W - half, Math.max(half, s.x + move));
  let { score, row, lives, next, made } = s;
  let things = s.things.map((o) => ({ ...o, y: o.y + (FEEL.fall + FEEL.faster * s.t) * dt }));
  things = things.filter((o) => {
    const caught = o.y > H - 58 && o.y < H - 24 && Math.abs(o.x - x) < half + 6;
    if (caught && o.rock) (lives -= 1), (row = 0);
    if (caught && !o.rock) (row += 1), (score += Math.min(5, 1 + Math.floor(row / 5)));
    if (!caught && !o.rock && o.y > H + 14) row = 0;
    return !caught && o.y <= H + 14;
  });
  next -= dt;
  if (next <= 0) { made += 1; things.push({ id: made, x: 24 + rnd() * (W - 48), y: -14, rock: rnd() < FEEL.rocks }); next = Math.max(FEEL.quickest, FEEL.every - s.t * 0.008); }
  return { x, things, t: s.t + dt, next, made, score, row, lives };
}
