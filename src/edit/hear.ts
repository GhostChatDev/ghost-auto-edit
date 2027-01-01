// What is heard in a clip, in numbers: how loud each twentieth of a second is, and from that where somebody speaks.
// Sums only. Tests: tests/edit-sound.test.ts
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
