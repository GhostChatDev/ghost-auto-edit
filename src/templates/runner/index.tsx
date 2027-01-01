import { ball, box, CanvasGame, type Rules } from "#src/game/index.tsx";
import { note } from "#src/game/sound.ts";
import { FLOOR, H, HERO, score, start, step, W, type S } from "./logic.ts";

// An endless run over the hills. Change how it feels in logic.ts (FEEL) and how it looks in draw.
const rules: Rules<S> = {
  w: W, h: H, start, score, over: (s) => s.dead,
  step: (s, i, dt) => { const n = step(s, i, dt); if (n.vy > 0 && s.vy <= 0) note(420, 80); return n; },
  draw: (g, s, c) => {
    box(g, 0, 0, W, H, 0, c["accent-soft"]);
    ball(g, 280, 96, 40, c.accent);
    const hill = (far: number, y: number, r: number, fill: string) => { for (let n = -1; n < 5; n++) ball(g, n * r * 1.5 - ((s.x * far) % (r * 1.5)), y + r, r, fill); };
    hill(0.1, 230, 150, c.sage);
    hill(0.3, 310, 110, c.primary);
    box(g, 0, FLOOR, W, H - FLOOR, 0, c.ink);
    for (let n = 0; n < 9; n++) box(g, ((n * 47 - s.x) % 423 + 423) % 423 - 30, FLOOR + 22 + (n % 3) * 18, 18, 4, 2, c.sage);
    for (const b of s.blocks) { box(g, b.x, FLOOR - b.h, b.w, b.h + 4, 6, c.ink); box(g, b.x + 5, FLOOR - b.h + 6, b.w - 10, 5, 2, c.accent); }
    // The hero squashes on landing and stretches in the air.
    const squash = s.y === 0 ? Math.max(0, 0.12 - s.landed) * 2 : -Math.min(0.14, Math.abs(s.vy) / 5000);
    const w = HERO.w * (1 + squash), h = HERO.h * (1 - squash), x = HERO.x + (HERO.w - w) / 2, y = FLOOR - s.y - h;
    const run = s.y === 0 && !s.dead ? Math.sin(s.x / 12) * 5 : 4;
    box(g, x + 6, y + h - 6, 7, 6 + Math.max(0, run), 3, c.ink); box(g, x + w - 13, y + h - 6, 7, 6 + Math.max(0, -run), 3, c.ink);
    box(g, x - 2, y - 2, w + 4, h + 2, 13, c.ink); box(g, x + 1, y + 1, w - 2, h - 4, 11, c.surface);
    ball(g, x + w - 12, y + 14, 3.5, c.ink); ball(g, x + w - 22, y + 14, 3.5, c.ink); box(g, x + 1, y + h - 14, w - 2, 7, 2, c.accent);
  },
};
export default function Runner() {
  return <CanvasGame id="runner" name="Hill Hopper" how="Jump over everything. Press space, or tap. Hold for a higher jump." rules={rules} pad={{ go: "Jump" }} />;
}
