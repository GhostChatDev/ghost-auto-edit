// What a small picture tells us, in numbers: is it sharp, is there light, where in it are the details, how much moved.
// Plain sums on a picture of about 96 dots across; no AI. Tests: tests/edit-measure.test.ts
export type Look = { at: number; sharp: number; light: number; move: number; across: number; down: number; face?: boolean };

// Brightness, 0 to 255, of each dot of a canvas's picture (RGBA).
export function grey(rgba: ArrayLike<number>): Uint8Array {
  const out = new Uint8Array(rgba.length / 4);
  for (let i = 0; i < out.length; i++) out[i] = (rgba[i * 4] * 77 + rgba[i * 4 + 1] * 150 + rgba[i * 4 + 2] * 29) >> 8;
  return out;
}

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));

// sharp: how different dots are from their neighbours (a blurred picture has none), 0 to 1.
// across, down: where the details are, 0 left or top to 1 right or bottom, pulled towards the middle.
// move: how much changed since the picture before, 0 to 1.
export function look(g: Uint8Array, w: number, h: number, at = 0, before?: Uint8Array): Look {
  let sum = 0, all = 0, x0 = 0, y0 = 0, e = 0, moved = 0;
  for (let i = 0; i < g.length; i++) { sum += g[i]; if (before) moved += Math.abs(g[i] - before[i]); }
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x, d = Math.abs(4 * g[i] - g[i - 1] - g[i + 1] - g[i - w] - g[i + w]);
    all += d * d; e += d; x0 += d * x; y0 += d * y;
  }
  const inside = Math.max(1, (w - 2) * (h - 2)), rough = Math.sqrt(all / inside);
  const middle = (m: number, size: number) => clamp(0.5 + ((e ? m / e : (size - 1) / 2) / (size - 1) - 0.5) * 1.4, 0.15, 0.85);
  return { at, sharp: clamp(rough / 60), light: sum / g.length / 255, move: before ? clamp(moved / g.length / 50) : 0, across: middle(x0, w), down: middle(y0, h) };
}

// One number for a moment, 0 to 1. Sharp counts most; too dark or too bright loses; a little movement is good, a shaking hand isn't.
export function score(l: Look): number {
  const light = clamp(1 - Math.max(0, Math.abs(l.light - 0.48) - 0.18) * 3.2);
  const move = l.move < 0.35 ? l.move / 0.35 : clamp(1 - (l.move - 0.35) * 1.6);
  return clamp((l.face ? 0.12 : 0) + (0.5 * Math.sqrt(l.sharp) + 0.2 * move + 0.3) * (0.15 + 0.85 * light));
}

// A short name for how a picture looks: 64 yes or no answers, "is this spot brighter than the one to its right". Two
// photos of the same thing, taken one after the other, give nearly the same answers.
export function mark(g: Uint8Array, w: number, h: number): string {
  const cell = (cx: number, cy: number) => {
    const xa = Math.floor((cx * w) / 9), xb = Math.max(xa + 1, Math.floor(((cx + 1) * w) / 9)), ya = Math.floor((cy * h) / 8), yb = Math.max(ya + 1, Math.floor(((cy + 1) * h) / 8));
    let s = 0;
    for (let y = ya; y < yb; y++) for (let x = xa; x < xb; x++) s += g[y * w + x];
    return s / ((xb - xa) * (yb - ya));
  };
  let out = "";
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) out += cell(x, y) > cell(x + 1, y) + 1 ? "1" : "0";
  return out;
}
export const apart = (a: string, b: string) => [...a].reduce((n, c, i) => n + (c === b[i] ? 0 : 1), 0);

// The picture as 12 x 12 colours. Two different things on the same white ground have nearly the same mark; here they differ.
export function tiny(rgba: ArrayLike<number>, w: number, h: number): number[] {
  const out = new Array<number>(432).fill(0), many = new Array<number>(144).fill(0);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const c = Math.floor((y * 12) / h) * 12 + Math.floor((x * 12) / w), i = (y * w + x) * 4;
    many[c]++;
    for (let k = 0; k < 3; k++) out[c * 3 + k] += rgba[i + k];
  }
  return out.map((v, i) => v / Math.max(1, many[Math.floor(i / 3)]));
}
// How much of the picture has another colour, 0 to 1.
export function changed(a: number[], b: number[]): number {
  let n = 0;
  for (let c = 0; c < a.length; c += 3) if (Math.max(Math.abs(a[c] - b[c]), Math.abs(a[c + 1] - b[c + 1]), Math.abs(a[c + 2] - b[c + 2])) > 20) n++;
  return n / (a.length / 3);
}

// Which of these times to look at: every half second, 40 at most unless said otherwise, never the very first or last moment.
// A long clip is looked at more often, up to 120 times, but all clips together not much more than 480: a phone has to do it.
export const often = (seconds: number, clips = 1) => Math.round(Math.max(40, Math.min(120, seconds / 5, 480 / clips)));
export function times(seconds: number, most = 40): number[] {
  const n = Math.min(most, Math.max(1, Math.floor(seconds / 0.5)));
  return Array.from({ length: n }, (_, i) => ((i + 0.5) * seconds) / n);
}
