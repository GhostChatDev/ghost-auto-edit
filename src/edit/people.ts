// Keeps faces in the picture: where a clip has one, the crop goes to it, and its moments count a little more.
// The finder itself (src/ai/faces.ts) is small, lives on the device and is only asked for when it is there.
import { pictures, type Clip } from "./open.ts";
import { score } from "./measure.ts";

export type Face = { x: number; y: number; w: number; h: number; sure: number };
export type Finder = (picture: HTMLCanvasElement) => Promise<Face[]>;
const SIDE = 480; // how big a picture it sees
const looksOf = (seconds: number) => Math.round(Math.max(6, Math.min(16, seconds / 60))); // how many of one clip

// The middle of everybody in the picture, big faces first; the eyes stand a little above the middle of the film.
export function aim(faces: Face[]): { across: number; down: number } | null {
  const near = faces.filter((f) => f.sure > 0.7 && f.h > 0.04), most = Math.max(0, ...near.map((f) => f.w * f.h)), who = near.filter((f) => f.w * f.h > most * 0.35);
  if (!who.length) return null;
  const a = Math.min(...who.map((f) => f.x)), b = Math.max(...who.map((f) => f.x + f.w)), c = Math.min(...who.map((f) => f.y)), d = Math.max(...who.map((f) => f.y + f.h));
  return { across: (a + b) / 2, down: Math.min(1, (c + d) / 2 + (d - c) * 0.5) };
}

export async function people(c: Clip, find: Finder, stop: () => boolean): Promise<void> {
  const item = c.item;
  if (!item || item.people !== undefined || !item.looks.length) return;
  const s = SIDE / Math.max(c.width, c.height), canvas = Object.assign(document.createElement("canvas"), { width: Math.round(c.width * s), height: Math.round(c.height * s) }), pen = canvas.getContext("2d", { willReadFrequently: true })!;
  const found: { at: number; to: { across: number; down: number } | null }[] = [];
  if (c.load) { const p = await c.load(canvas.width, canvas.height, 0.5, 0.5); try { pen.drawImage(p.picture, 0, 0, canvas.width, canvas.height); } finally { p.close(); } found.push({ at: 0, to: aim(await find(canvas)) }); } else {
    // The best moments, spread over the clip: the best of each part.
    const parts = Math.min(looksOf(c.seconds), item.looks.length), at = Array.from({ length: parts }, (_, i) => item.looks.slice(Math.floor((i * item.looks.length) / parts), Math.floor(((i + 1) * item.looks.length) / parts)).reduce((a, b) => (score(b) > score(a) ? b : a)).at);
    let n = 0;
    for await (const p of pictures(c, at)) { if (stop()) { p?.close(); return; } if (p) { p.draw(pen, 0, 0, canvas.width, canvas.height); p.close(); found.push({ at: at[n], to: aim(await find(canvas)) }); } n++; }
  }
  canvas.width = canvas.height = 0;
  const seen = found.filter((f) => f.to);
  item.people = seen.length;
  if (seen.length) for (const l of item.looks) { const f = [...found].sort((a, b) => Math.abs(a.at - l.at) - Math.abs(b.at - l.at))[0]; if (f.to) Object.assign(l, f.to, { face: true }); }
}
