import { ball, box, CanvasGame, type Rules } from "#src/game/index.tsx";
import { note } from "#src/game/sound.ts";
import { FEEL, H, start, step, W, type S } from "./logic.ts";

// Knock down the wall. The feel is in logic.ts (FEEL), the look is in draw.
const rules: Rules<S> = {
  w: W, h: H, start, score: (s) => s.score, over: (s) => s.lives <= 0,
  step: (s, i, dt) => { const n = step(s, i, dt); if (n.bricks.length < s.bricks.length) note(360 + s.bricks.length * 8, 70); else if (n.vy < 0 && s.vy > 0) note(240, 60); return n; },
  draw: (g, s, c) => {
    box(g, 0, 0, W, H, 0, c.surface);
    const fills = [c.primary, c.accent, c.sage, c.ink, c.primary];
    for (const b of s.bricks) box(g, b.x, b.y, b.w, b.h, 5, fills[b.row]);
    for (let n = 0; n < s.lives; n++) ball(g, 22 + n * 20, 28, 6, c.accent);
    box(g, s.p - FEEL.paddle / 2, H - 40, FEEL.paddle, 13, 6, c.ink);
    ball(g, s.x, s.y, FEEL.r, c.accent);
    if (s.held && s.lives) { g.fillStyle = c.ink; g.font = "600 16px system-ui"; g.textAlign = "center"; g.fillText("Space or tap to throw the ball", W / 2, 270); }
  },
};
export default function Bricks() {
  return <CanvasGame id="bricks" name="Brick Garden" how="Move with the arrow keys or your finger. Press space, or tap, to throw the ball." rules={rules} pad={{ left: "Left", go: "Throw", right: "Right" }} />;
}
