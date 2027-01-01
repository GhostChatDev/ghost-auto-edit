// Feelings, as numbers. A person who is glad speaks higher, quicker and with bigger hills in the melody; a sad one lower, slower,
// flatter and with more air (Scherer 2003; Murray and Arnott 1993). Without a feeling the voice is as it always was.
import type { Curves } from "./tracks.ts";

export type Mood = {
  up: number; range: number; fall: number; end: number; // the melody: half tones higher, how big its hills are, how fast it sinks, how far it falls at the end (below 0: it rises)
  pace: number; rest: number; // how quick, and how long the pauses are
  strong: number; // how much louder the important words are, in dB
  soft: number; air: number; wide: number; // the throat: added dullness, added breath, added openness
  smile: number; // lips drawn wide make the mouth shorter, so it rings higher
  shake: number; whisper: number; room: number; // trembling, 1 for no voice at all, how much of the room is heard
};
const mood = (m: Partial<Mood>): Mood => ({ up: 0, range: 1.25, fall: 1, end: 1, pace: 1, rest: 1.2, strong: 1, soft: 0.06, air: 0.012, wide: 0.02, smile: 1, shake: 0, whisper: 0, room: 0.1, ...m });
export const MOODS = {
  warm: mood({ pace: 0.9, rest: 1.45, range: 1.35, soft: 0.14, air: 0.02, wide: 0.05, smile: 1.015 }),
  happy: mood({ up: 2, range: 1.7, fall: 0.7, end: 0.6, strong: 2, soft: -0.06, smile: 1.05 }),
  excited: mood({ up: 3.5, range: 2, fall: 0.4, end: 0.4, pace: 1.1, rest: 0.85, strong: 3, soft: -0.14, smile: 1.06 }),
  curious: mood({ up: 1.2, range: 1.55, fall: 0.5, end: -0.9, pace: 0.93, rest: 1.5, smile: 1.02 }),
  sad: mood({ up: -1.5, range: 0.6, fall: 1.5, end: 1.3, pace: 0.8, rest: 1.8, strong: -0.5, soft: 0.28, air: 0.04, wide: 0.08, smile: 0.975 }),
  scared: mood({ up: 2.6, range: 0.95, fall: 0.3, end: 0.2, pace: 1.02, rest: 1.35, soft: 0.1, air: 0.045, shake: 0.028 }),
  angry: mood({ up: 0.8, range: 1.45, fall: 1.2, end: 1.5, pace: 0.97, strong: 4, soft: -0.2, air: 0, wide: -0.1, smile: 0.98 }),
  sleepy: mood({ up: -1, range: 0.7, fall: 1.4, end: 1.2, pace: 0.76, rest: 2, strong: -0.5, soft: 0.26, air: 0.045, wide: 0.09 }),
  whisper: mood({ pace: 0.84, rest: 1.6, whisper: 1, room: 0.06 }),
} satisfies Record<string, Mood>;
export type Feeling = keyof typeof MOODS;
export const FEELINGS = Object.keys(MOODS) as Feeling[];

/** The same number for the same place, -1 to 1: no two words are said quite alike, but the same text always sounds the same. */
export const chance = (n: number) => { const x = Math.sin(n * 91.7 + 47.3) * 24634.6345; return (x - Math.floor(x)) * 2 - 1; };

/** The voice gets duller where it is quiet or ends, and air is drawn in before a sentence. times: where each sound is; rests: the pause after it, in ms. */
export function alive(c: Curves, rests: number[], step: number): void {
  for (let p = 0; p < c.n; p++) c.dull[p] = Math.min(1, c.dull[p] + 0.3 * Math.max(0, 0.9 - c.voice[p]) * (c.voice[p] > 0 ? 1 : 0));
  for (const [i, rest] of rests.entries()) {
    const next = c.times[i + 1]; if (!next || rest < 330) continue;
    const to = next[0] - 0.06, long = Math.min(0.34, rest / 1000 - 0.12); // the breath before a sentence
    for (let p = Math.max(0, Math.round((to - long) / step)); p < to / step; p++) { const q = 1 - (to - p * step) / long; c.breath[p] += 0.1 * Math.sin(Math.PI * q) ** 2 * (0.5 + q); }
  }
}

/** A small room around the voice: a few early echoes from the walls and a short soft tail. */
export function room(x: Float64Array, rate: number, much: number): Float64Array {
  const tail = Math.round(0.3 * rate), n = x.length + tail, out = new Float64Array(n), sum = new Float64Array(n), at = (i: number) => (i >= 0 && i < x.length ? x[i] : 0);
  for (const [k, ms] of [29.7, 37.1, 41.1, 43.7].entries()) { // Schroeder's four combs, 1962
    const d = Math.round((ms * rate) / 1000), back = 10 ** ((-3 * ms) / 420), y = new Float64Array(n); let low = 0;
    for (let i = 0; i < n; i++) { low += 0.45 * ((i >= d ? y[i - d] : 0) - low); y[i] = at(i) + back * low; sum[i] += y[i] * (k % 2 ? -0.5 : 0.5); }
  }
  for (const ms of [5, 1.7]) { const d = Math.round((ms * rate) / 1000), dry = Float64Array.from(sum); for (let i = 0; i < n; i++) sum[i] = -0.7 * dry[i] + (i >= d ? dry[i - d] + 0.7 * sum[i - d] : 0); }
  for (let i = 0; i < n; i++) out[i] = at(i) + much * (sum[i] * 0.55 + 0.5 * at(i - Math.round(0.0113 * rate)) - 0.35 * at(i - Math.round(0.0191 * rate)));
  return out;
}
