// Puts the sounds of a film together: music, effects, the clips' own sound and the voice-over. Whoever speaks is heard:
// the rest steps back and comes again. Sums only, all at 44,100 samples a second. Tests: tests/edit-sound.test.ts
import { duck, loudness, TICK } from "./hear.ts";
import type { Stage } from "./music/band.mjs";
import { RATE } from "./song.ts";

export type Two = { L: ArrayLike<number>; R: ArrayLike<number> };
export type Parts = { seconds: number; music?: Two; loud?: number; effects?: Two; clips?: Two; spoken?: Two; voice?: { wave: ArrayLike<number>; at: number } };
const LOUD = [0.5, 1, 1.5]; // the music quieter, as it is, louder
const CEILING = 0.89; // about -1 dB, so nothing breaks when an app makes the file smaller

// Brings speech to one loudness, wherever it was filmed: at most 8 times louder, so a silent clip stays silent.
export function evened(x: Two, aim = 0.13): number {
  const l = loudness(x.L, RATE).map((v, i, a) => Math.max(v, a[i - 1] ?? 0)).sort((a, b) => a - b), loud = l[Math.floor(l.length * 0.85)] ?? 0;
  return loud > 0.002 ? Math.min(8, aim / loud) : 1;
}

export function mixDown(p: Parts): Stage {
  const n = Math.round(p.seconds * RATE), L = new Float64Array(n), R = new Float64Array(n), gain = p.clips ? evened(p.clips) : 1;
  const said = p.voice ? loudness(p.voice.wave, RATE, p.voice.at) : [], put = p.spoken ? loudness(p.spoken.L, RATE) : [], over = Array.from({ length: Math.max(said.length, put.length) }, (_, i) => Math.max(said[i] ?? 0, put[i] ?? 0)), own = p.clips ? loudness(p.clips.L, RATE).map((v) => v * gain) : [];
  const ticks = Math.ceil(p.seconds / TICK) + 1, heard = Array.from({ length: ticks }, (_, i) => Math.max(over[i] ?? 0, own[i] ?? 0));
  const some = heard.some((v) => v > 0.02), back = some ? duck(heard) : [], under = over.length ? duck(Array.from({ length: ticks }, (_, i) => over[i] ?? 0), 0.15) : [];
  const at = (list: number[], i: number) => { if (!list.length) return 1; const t = i / RATE / TICK, k = Math.floor(t); return (list[k] ?? 1) + ((list[k + 1] ?? list[k] ?? 1) - (list[k] ?? 1)) * (t - k); };
  const add = (x: Two | undefined, vol: number, list: number[] = []) => { if (x) for (let i = 0; i < n; i++) { const g = vol * (list.length ? at(list, i) : 1); L[i] += (x.L[i] ?? 0) * g; R[i] += (x.R[i] ?? 0) * g; } };
  add(p.music, (some ? 0.8 : 1) * LOUD[(p.loud ?? 0) + 1], back); add(p.effects, 1, under); add(p.clips, gain, under); add(p.spoken, 1);
  if (p.voice) for (let i = 0, s = Math.round(p.voice.at * RATE); i < p.voice.wave.length && s + i < n; i++) { L[s + i] += p.voice.wave[i]; R[s + i] += p.voice.wave[i]; }
  return ceiling({ L, R });
}

// Nothing above the ceiling: peaks are pressed down softly for a moment, the rest stays as it is.
function ceiling(st: Stage): Stage {
  const n = st.L.length, ahead = Math.round(0.004 * RATE), need = new Float64Array(n);
  for (let i = 0; i < n; i++) need[i] = Math.min(1, CEILING / Math.max(1e-9, Math.abs(st.L[i]), Math.abs(st.R[i])));
  for (let i = n - 2, k = 1 / ahead; i >= 0; i--) need[i] = Math.min(need[i], need[i + 1] + k); // goes down before the peak
  let g = 1;
  const up = 1 / (0.12 * RATE);
  for (let i = 0; i < n; i++) { g = Math.min(need[i], g + up); st.L[i] *= g; st.R[i] *= g; }
  return st;
}
