import { ball, box, CanvasGame, type Rules } from "#src/game/index.tsx";
import { note } from "#src/game/sound.ts";
import { FEEL, H, start, step, W, type S } from "./logic.ts";

// Catch what shines. The feel is in logic.ts (FEEL), the look is in draw.
const star = (g: CanvasRenderingContext2D, x: number, y: number, r: number, turn: number, fill: string) => { g.fillStyle = fill; g.beginPath(); for (let n = 0; n < 10; n++) { const a = turn + (n * Math.PI) / 5, q = n % 2 ? r * 0.5 : r; g.lineTo(x + Math.sin(a) * q, y - Math.cos(a) * q); } g.closePath(); g.fill(); };
const rules: Rules<S> = {
  w: W, h: H, start, score: (s) => s.score, over: (s) => s.lives <= 0,
  step: (s, i, dt) => { const n = step(s, i, dt); if (n.score > s.score) note(440 + Math.min(12, n.row) * 40, 90, "sine"); else if (n.lives < s.lives) note(130, 200, "sawtooth"); return n; },
  draw: (g, s, c) => {
    box(g, 0, 0, W, H, 0, c.surface);
    for (let n = 0; n < 26; n++) ball(g, (n * 83) % W, (n * 137 + s.t * (6 + (n % 3) * 5)) % H, 1 + (n % 3) * 0.6, c.muted);
    ball(g, 60, H + 150, 200, c.sage); ball(g, 300, H + 170, 200, c.sage);
    for (const o of s.things) { if (o.rock) { ball(g, o.x, o.y, 14, c.ink); ball(g, o.x - 4, o.y - 4, 4, c.muted); } else { star(g, o.x, o.y, 17, s.t * 2 + o.id, c.ink); star(g, o.x, o.y, 13, s.t * 2 + o.id, c.accent); } }
    box(g, s.x - FEEL.basket / 2, H - 46, FEEL.basket, 32, 12, c.ink); box(g, s.x - FEEL.basket / 2 + 4, H - 42, FEEL.basket - 8, 9, 5, c.primary);
    ball(g, s.x - 9, H - 24, 3, c.surface); ball(g, s.x + 9, H - 24, 3, c.surface);
    for (let n = 0; n < s.lives; n++) star(g, 24 + n * 24, 26, 9, 0, c.primary);
  },
};
export default function Stars() {
  return <CanvasGame id="stars" name="Star Catcher" how="Catch the stars and leave the round rocks. Arrow keys, or follow your finger." rules={rules} pad={{ left: "Left", right: "Right" }} />;
}
