// The moving cards and the confetti for a HyperFrames project: the same drawing as in the film, on one clear canvas over the
// shots, drawn anew for whatever moment the timeline stands at.
import { cardAt, type Placed } from "#src/edit/cards.ts";
import { confetti, drawCard } from "#src/edit/draw-cards.ts";
import type { Look } from "#src/edit/looks.ts";

type Film = { look: Look; placed: Placed[]; captions: boolean; above?: boolean; confetti: number | null; seed: number };
Object.assign(window, { overlay(canvas: HTMLCanvasElement, film: Film) {
  const pen = canvas.getContext("2d")!, { width: w, height: h } = canvas;
  let now = 0;
  const draw = (t: number) => {
    now = t; pen.clearRect(0, 0, w, h);
    const c = cardAt(film.placed, t);
    if (c) drawCard(pen, w, h, c.card, film.look, t - c.at, c.to - t, film.captions, film.above);
    if (film.confetti !== null && t >= film.confetti) confetti(pen, w, h, film.look, t - film.confetti, film.seed);
  };
  void document.fonts.load(`${film.look.weight} 60px ${film.look.font}`).then(() => draw(now)); // the letters may come after the first picture
  return draw;
} });
