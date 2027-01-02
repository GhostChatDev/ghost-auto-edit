// The second clip of a shot while the film is drawn, and both pictures put on the canvas. Needs a browser; the sums are in two.ts and screen.ts.
import type { Box } from "./frame.ts";
import { empty, pictures, type Clip, type Pen } from "./open.ts";
import { cutOut, type Colour } from "./screen.ts";
import { fill, type Rooms, type Two } from "./two.ts";

export type Second = { size: [number, number]; next: () => Promise<void>; draw: (pen: Pen, b: Box) => void; close: () => Promise<void> };
// Runs at its own speed beside the shot. When it ends before the shot its last picture stays.
export async function secondOf(c: Clip, t: Two, frames: number, fps: number, w: number, h: number): Promise<Second> {
  if (c.load) {
    const p = await c.load(w, h, t.across, t.down), here = { ...t, across: p.across, down: p.down };
    return { size: [c.width, c.height], next: async () => {}, draw: (pen, b) => { const k = fill(here, p.picture.width, p.picture.height, b); pen.drawImage(p.picture, k.x, k.y, k.w, k.h, 0, 0, b.w, b.h); }, close: async () => p.close() };
  }
  const all = pictures(c, Array.from({ length: frames }, (_, i) => Math.min(t.from + i / fps, Math.max(t.from, c.seconds - 0.02))));
  let now: Awaited<ReturnType<typeof all.next>>["value"] | null = null;
  return {
    size: [c.width, c.height],
    next: async () => { const got = await all.next(); if (!got.done && got.value) { now?.close(); now = got.value; } },
    draw: (pen, b) => { if (!now) return; const k = fill(t, now.displayWidth, now.displayHeight, b); now.draw(pen, k.x, k.y, k.w, k.h, 0, 0, b.w, b.h); },
    close: async () => { now?.close(); now = null; await all.return(undefined); },
  };
}

const into = (pen: Pen, b: Box, round: number, draw: () => void) => {
  pen.save();
  if (round) { pen.save(); pen.shadowColor = "rgba(0,0,0,.45)"; pen.shadowBlur = round; pen.fillStyle = "#fff"; pen.beginPath(); pen.roundRect(b.x, b.y, b.w, b.h, round); pen.fill(); pen.restore(); }
  const rim = round ? Math.max(2, Math.round(round * 0.14)) : 0; // a thin white edge round the small picture
  pen.beginPath();
  if (round) pen.roundRect(b.x + rim, b.y + rim, b.w - 2 * rim, b.h - 2 * rim, round - rim); else pen.rect(b.x, b.y, b.w, b.h);
  pen.clip(); pen.translate(b.x, b.y); draw(); pen.restore();
};
// own draws the shot's own picture from 0,0 to the size of its room. key: the colour of its screen.
export function both(pen: Pen, r: Rooms, t: Two, s: Second, own: (pen: Pen) => void, key: Colour | undefined, spare: () => Pen) {
  const mine = () => into(pen, r.own, t.small ? r.round : 0, () => own(pen)), other = () => into(pen, r.other, t.how === "corner" && !t.small ? r.round : 0, () => s.draw(pen, r.other));
  if (t.how === "behind") {
    if (!key) return mine();
    const p = spare(), { x, y, w, h } = r.own;
    p.clearRect(0, 0, p.canvas.width, p.canvas.height); own(p);
    const d = p.getImageData(0, 0, w, h); cutOut(d.data, key); p.putImageData(d, 0, 0);
    other(); pen.drawImage(p.canvas, 0, 0, w, h, x, y, w, h);
    return;
  }
  if (t.small) { other(); mine(); } else { mine(); other(); }
  if (r.line) { pen.fillStyle = "#fff"; pen.fillRect(r.line.x, r.line.y, r.line.w, r.line.h); }
}
export const spareOf = (w: number, h: number) => { let p: Pen | undefined; return { pen: () => { if (!p) { const c = Object.assign(document.createElement("canvas"), { width: w, height: h }); p = c.getContext("2d", { willReadFrequently: true })!; p.imageSmoothingQuality = "high"; } return p; }, close: () => { if (p) { empty(p.canvas as HTMLCanvasElement); p = undefined; } } }; };
