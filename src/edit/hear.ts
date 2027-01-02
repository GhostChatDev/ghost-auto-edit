// What is heard in a clip, in numbers: how loud each twentieth of a second is, and from that where somebody speaks.
// Sums only. Tests: tests/edit-sound.test.ts
import { fft, N as SIZE } from "./clean.ts";
import type { Span } from "./plan.ts";

export const TICK = 0.05;
// Adds one piece of sound to the list of loudness, one number (0 to 1) for each tick.
export function loudness(x: ArrayLike<number>, rate: number, at = 0, out: number[] = []): number[] {
  const n = Math.round(rate * TICK);
  for (let i = 0; i < x.length; i += n) {
    let e = 0, m = 0;
    for (let k = i; k < Math.min(x.length, i + n); k++, m++) e += x[k] * x[k];
    const t = Math.round((at + i / rate) / TICK);
    out[t] = Math.max(out[t] ?? 0, Math.sqrt(e / Math.max(1, m)));
  }
  return out;
}
// How much the colour of the sound changes from tick to tick. Words change all the time (4 or so), an um stays as it is (1 or so).
const EDGES = [100, 300, 500, 800, 1200, 1800, 2600, 3600, 5000, 7500];
export function changes(x: Float32Array, rate: number, at = 0, out: number[] = []): number[] {
  const hop = Math.round(rate * TICK), size = SIZE, n = Math.min(size, 2 * hop), re = new Float64Array(size), im = new Float64Array(size), first = Math.round(at / TICK);
  let was: number[] | null = null;
  for (let k = 0; (k + 2) * hop <= x.length; k++) {
    const power = new Float64Array(size / 2);
    for (const from of [k * hop, (k + 2) * hop - n]) { // a tenth of a second, in two looks
      re.fill(0); im.fill(0);
      for (let i = 0; i < n; i++) re[i] = x[from + i] * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (n - 1)));
      fft(re, im);
      for (let f = 0; f < size / 2; f++) power[f] += re[f] ** 2 + im[f] ** 2;
    }
    const bands = EDGES.slice(1).map((hi, b) => { let e = 0; for (let f = Math.ceil((EDGES[b] * size) / rate); f < (hi * size) / rate && f < size / 2; f++) e += power[f]; return e; }), all = bands.reduce((a, b) => a + b, 0), d = bands.map((e) => 10 * Math.log10(e + 1e-3 * all + 1e-12)), top = Math.max(...d), now = d.map((v) => v - top);
    out[first + k] = was ? now.reduce((a, v, b) => a + Math.abs(v - was![b]), 0) / now.length : 9;
    was = now;
  }
  return out;
}
// Short, alone and always the same: an um, not a word.
export function hum([a, b]: Span, flux: number[]): boolean {
  const s = flux.slice(Math.round(a / TICK) + 1, Math.round(b / TICK)).filter((v) => v !== undefined).sort((x, y) => x - y);
  return b - a <= 0.65 && s.length >= 3 && s[s.length >> 1] < 2;
}

const db = (v: number) => 20 * Math.log10(Math.max(v, 1e-5));
const part = (sorted: number[], p: number) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))] ?? -100;

// Loud against quiet in this very clip: a whisper in a silent room counts, a fan that hums all the time doesn't.
export function speech(levels: number[], o: { pause?: number; shortest?: number } = {}): Span[] {
  const { pause = 0.4, shortest = 0.3 } = o, d = Array.from(levels, (v) => db(v ?? 0)), s = [...d].sort((a, b) => a - b), floor = part(s, 0.1), top = part(s, 0.95);
  if (top < -48) return []; // nothing to hear
  if (top - floor < 9) return [[0, d.length * TICK]]; // one even sound: nothing to cut out
  const line = floor + (top - floor) * 0.4, out: Span[] = [];
  for (let i = 0; i < d.length; i++) if (d[i] > line) {
    const a = i * TICK, b = a + TICK, l = out[out.length - 1];
    if (l && a - l[1] <= pause) l[1] = b; else out.push([a, b]);
  }
  return out.filter(([a, b]) => b - a >= shortest);
}

// How loud the music is at each tick while somebody is heard: down quickly, back slowly.
export function duck(levels: number[], low = 0.25): number[] {
  const on = Math.max(0.02, levels.reduce((a, b) => Math.max(a, b ?? 0), 0) * 0.15);
  let v = 1;
  return Array.from(levels, (_, i) => { const heard = [0, 1, 2, 3].some((k) => (levels[i + k] ?? 0) > on); v += ((heard ? low : 1) - v) * (heard ? 0.45 : 0.06); return v; });
}

// The places where somebody speaks, in pieces as long as the listener takes.
const PIECE = 55; // seconds
export function piecesOf(speech: Span[], seconds: number): Span[] {
  const out: Span[] = [];
  for (const [x, y] of speech) for (let a = Math.max(0, x - 0.25); a < y; ) {
    const b = Math.min(seconds, y + 0.25), l = out[out.length - 1];
    if (l && b - l[0] <= PIECE) { l[1] = b; break; }
    out.push([a, Math.min(b, a + PIECE)]); a += PIECE;
  }
  return out;
}
