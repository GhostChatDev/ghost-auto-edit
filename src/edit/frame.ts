// Where a picture goes on the film's canvas, for every shape of both, and how it moves. Sums only.
import type { Drift, Shot } from "./plan.ts";

export type Shape = "upright" | "square" | "wide";
export const SIZES: Record<Shape, [number, number]> = { upright: [1080, 1920], square: [1080, 1080], wide: [1920, 1080] };
export type Box = { x: number; y: number; w: number; h: number };
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const soft = (t: number) => 1 - (1 - clamp(t, 0, 1)) ** 3;

// The part of the picture that fills the canvas, with the details in view and never past its edge.
export function crop(pw: number, ph: number, w: number, h: number, across: number, down: number, zoom = 1): Box {
  const s = Math.max(w / pw, h / ph) * Math.max(1, zoom), cw = w / s, ch = h / s;
  return { x: clamp(across * pw - cw / 2, 0, pw - cw), y: clamp(down * ph - ch / 2, 0, ph - ch), w: cw, h: ch };
}

const PUNCH = 0.16; // how much closer a strong word brings the picture
// A shot lands on the beat a little too close and settles in 0.3 seconds. A photo then goes on moving, slowly.
export function camera(shot: Pick<Shot, "frames" | "across" | "down" | "zoom" | "punch"> & { drift: Drift }, n: number, fps: number, photo: boolean, closer = 0.05): { zoom: number; across: number; down: number } {
  const more = shot.zoom ?? 1, land = closer * (1 - soft(n / (0.3 * fps))), t = shot.frames > 1 ? n / (shot.frames - 1) : 0;
  if (!photo && shot.punch) { const [a, b] = shot.punch, s = n / fps; return { zoom: more * (1 + land) * (1 + PUNCH * (soft((s - a) / 0.25) - soft((s - b) / 0.45))), across: shot.across, down: shot.down }; }
  if (!photo) return { zoom: more * (1 + land), across: shot.across, down: shot.down };
  const side = shot.drift === "left" ? -1 : shot.drift === "right" ? 1 : 0;
  const zoom = side ? 1.12 : shot.drift === "in" ? 1.02 + 0.1 * t : 1.12 - 0.1 * t;
  return { zoom: more * (zoom + land), across: shot.across + side * 0.07 * (t - 0.5) * 2, down: shot.down };
}

// The words at the start: lines that fit the width. split: a word wider than the room (an address, or a language
// written without spaces) is cut between its letters; without it such a word gets a line of its own.
const letters = (w: string) => (typeof Intl !== "undefined" && "Segmenter" in Intl ? [...new Intl.Segmenter().segment(w)].map((x) => x.segment) : [...w]);
export function lines(words: string, fits: (line: string) => boolean, split = false): string[] {
  const out: string[] = [];
  for (const w of words.trim().split(/\s+/).filter(Boolean)) {
    const next = out.length ? `${out[out.length - 1]} ${w}` : w;
    if (out.length && fits(next)) { out[out.length - 1] = next; continue; }
    if (!split || fits(w)) { out.push(w); continue; }
    let row = "";
    for (const l of letters(w)) if (row && !fits(row + l)) { out.push(row); row = l; } else row += l;
    out.push(row);
  }
  return out;
}
// The same number of lines, as even as they get: no single word left alone at the end when it can be helped.
export function even(words: string, width: (line: string) => number, room: number, split = false): string[] {
  let rows = lines(words, (l) => width(l) <= room, split);
  if (split) return rows;
  for (let r = room; r > room * 0.4; r -= room * 0.03) { const next = lines(words, (l) => width(l) <= r); if (next.length > rows.length) break; rows = next; }
  return rows;
}
