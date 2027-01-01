// Words broken into lines that fit, and the two sums every movement uses. Needs nothing but a pen.
import { even } from "./frame.ts";

export type Ink = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const soft = (t: number) => 1 - (1 - clamp(t)) ** 3;
export const FONT = '"Space Grotesk", system-ui, sans-serif'; // for letters the style's own font lacks

// Smaller until there are few enough lines; if even small a word is too wide, between its letters.
export function fit(pen: Ink, words: string, weight: number, font: string, from: number, room: number, most: number): { rows: string[]; px: number } {
  const step = Math.max(1, Math.round(from / 40));
  let px = from, rows: string[] = [];
  for (const split of [false, true]) for (px = from; px >= (split ? Math.min(22, from * 0.3) : Math.round(from * 0.45)); px -= step) {
    pen.font = `${weight} ${px}px ${font}, ${FONT}`;
    rows = even(words, (l) => pen.measureText(l).width, room, split);
    if (rows.length <= most && rows.every((r) => pen.measureText(r).width <= room)) return { rows, px };
  }
  return { rows, px: px + step };
}
