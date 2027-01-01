// Hill Hopper's rules. Units are board pixels and seconds. Every number that changes how it feels is in FEEL.
export const W = 360, H = 480, FLOOR = 390;
export const FEEL = { gravity: 2300, jump: 760, cut: 0.45, speed: 190, faster: 5, most: 400, late: 0.09, early: 0.12, gap: [1.0, 1.9] as const };
export type Block = { x: number; w: number; h: number };
export type S = { y: number; vy: number; air: number; want: number; t: number; x: number; next: number; blocks: Block[]; dead: boolean; landed: number };
export const HERO = { x: 70, w: 34, h: 38 };
export const start = (): S => ({ y: 0, vy: 0, air: 0, want: 9, t: 0, x: 0, next: 1.2, blocks: [], dead: false, landed: 0 });
export const speed = (t: number) => Math.min(FEEL.most, FEEL.speed + FEEL.faster * t);

export function step(s: S, i: { go: boolean; hit: boolean }, dt: number, rnd: () => number = Math.random): S {
  if (s.dead) return s;
  const v = speed(s.t);
  let { y, vy, air, want, next, landed } = s;
  want = i.hit ? 0 : want + dt;
  // A press just before landing, or just after an edge, still counts: that's what makes a jump feel fair.
  if (want <= FEEL.early && air <= FEEL.late) (vy = FEEL.jump), (air = 9), (want = 9);
  if (!i.go && vy > FEEL.jump * FEEL.cut) vy = FEEL.jump * FEEL.cut; // let go early for a small hop
  vy -= FEEL.gravity * dt;
  y += vy * dt;
  landed += dt;
  if (y <= 0) { if (s.y > 0) landed = 0; y = 0; vy = 0; air = 0; } else air += dt;
  let blocks = s.blocks.map((b) => ({ ...b, x: b.x - v * dt })).filter((b) => b.x + b.w > -20);
  next -= dt;
  if (next <= 0) { blocks = [...blocks, { x: W + 20, w: 22 + rnd() * 26, h: 26 + rnd() * 34 }]; next = FEEL.gap[0] + rnd() * (FEEL.gap[1] - FEEL.gap[0]); }
  const dead = blocks.some((b) => b.x < HERO.x + HERO.w - 6 && b.x + b.w > HERO.x + 6 && y < b.h - 5); // a little kinder than the drawing
  return { y, vy, air, want, t: s.t + dt, x: s.x + v * dt, next, blocks, dead, landed };
}
export const score = (s: S) => Math.floor(s.x / 40);
