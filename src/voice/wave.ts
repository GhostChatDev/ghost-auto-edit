// From curves to a wave: a throat that pulses, filters that ring like a mouth (Klatt's way, 1980), and noise for s, f, t.
// Works at 22050 samples a second inside and is then turned into the rate that was asked for.
import type { Mood } from "./feel.ts";
import { NOISE } from "./sounds.ts";
import { type Curves, dB, STEP } from "./tracks.ts";

export const INSIDE = 22050;
// high: the speaker's own height in Hz. open: the part of a pulse in which the throat is open. tilt: how dull (0 to 1).
// air: breath in the voice. flat: no melody, like a machine. size: how much higher the noises of a smaller mouth are.
export type Way = { high: number; open: number; tilt: number; air: number; flat: boolean; size: number };
const PI2 = 2 * Math.PI;

export function wave(c: Curves, way: Way, mood?: Mood): Float64Array {
  const per = INSIDE * STEP, n = Math.floor((c.n - 1) * per), out = new Float64Array(n);
  // Ringing filters: y = a x + b y1 + c y2. 0 the nose's hollow, 1 the nose, 2 to 4 the moving formants, 5 to 9 the fixed ones.
  const R = 10, A = new Float64Array(R), B = new Float64Array(R), C = new Float64Array(R), y1 = new Float64Array(R), y2 = new Float64Array(R);
  const set = (k: number, f: number, b: number) => { const r = Math.exp(-Math.PI * b / INSIDE); C[k] = -r * r; B[k] = 2 * r * Math.cos(PI2 * f / INSIDE); A[k] = 1 - B[k] - C[k]; };
  const s = way.size;
  set(1, 270, 100); set(5, Math.min(3400 * s, s > 1.2 ? 4700 : 3950), 250); set(6, 4300 * s, 350); set(7, 5400 * s, 500); set(8, 6600 * s, 700); set(9, 7900 * s, 900);
  const tilt = Math.min(0.9, Math.max(0, way.tilt + (mood?.soft ?? 0))), air = way.air + (mood?.air ?? 0), open = way.open + (mood?.wide ?? 0), hush = mood?.whisper ?? 0;
  // The noise branch: three filters side by side.
  const NA = new Float64Array(3), NB = new Float64Array(3), NC = new Float64Array(3), n1 = new Float64Array(3), n2 = new Float64Array(3); let flat = 0, kind = "";
  const ring = (k: number, f: number, b: number, g: number) => { const r = Math.exp(-Math.PI * b / INSIDE), w = PI2 * Math.min(f, INSIDE * 0.47) / INSIDE; NC[k] = -r * r; NB[k] = 2 * r * Math.cos(w); NA[k] = dB(g) * (1 - r * r) / 2; }; // at its own tone as loud as it came in, nothing at 0 Hz
  let seed = 0x2f6e2b1, phase = 0, period = INSIDE / way.high, tl = 0, tl2 = 0, x1 = 0, x2 = 0, e0 = 0, e1 = 0, e2 = 0;
  for (let i = 0, p = -1; i < n; i++) {
    const at = i / per, q0 = Math.floor(at), t = at - q0;
    if (q0 !== p) {
      p = q0;
      for (let k = 0; k < 3; k++) set(2 + k, Math.max(150, c.f[k][p]), c.b[k][p]);
      set(0, 270 + 190 * c.nose[p], 100);
      if (c.kind[p] && (c.kind[p] !== kind || c.kind[p] === "k")) { kind = c.kind[p]; const o = NOISE[kind]; for (let k = 0; k < 3; k++) { const a = o.at[k]; if (a) ring(k, kind === "k" && k === 0 ? c.place[p] : a[0] * (1 + (s - 1) * 0.7), a[1], a[2]); else NA[k] = 0; } flat = dB(o.flat); }
    }
    const lin = (a: Float64Array) => a[p] + (a[p + 1] - a[p]) * t, voice = lin(c.voice), breath = lin(c.breath), hiss = lin(c.hiss), dull = lin(c.dull);
    seed = (seed * 1103515245 + 12345) & 0x7fffffff; const noise = seed / 0x3fffffff - 1;
    // The pulse: air flows out, then the throat shuts at once; that snap makes the voice bright (Klatt and Klatt, 1990).
    if (phase >= 1) { phase -= 1; const sec = i / INSIDE, shake = way.flat ? 0 : 0.008 * (Math.sin(PI2 * 12.7 * sec) + Math.sin(PI2 * 7.1 * sec) + Math.sin(PI2 * 4.7 * sec)) / 1.5; period = INSIDE / (way.high * 2 ** ((way.flat ? Math.round(lin(c.high) / 4) * 1.2 : lin(c.high)) / 12) * (1 + shake + (mood ? mood.shake * Math.sin(PI2 * 6.3 * sec) + 0.004 * noise : 0))); }
    const step = 1 / period, o = open; let g = phase < o ? 2 * (phase / o) - 3 * (phase / o) ** 2 : 0;
    const d = (phase - o) / step; if (d > -1 && d < 1) g += d < 0 ? 0.5 * (1 + d) ** 2 : -0.5 * (1 - d) ** 2; // the snap without a whistle
    phase += step;
    const k1 = tilt + (0.93 - tilt) * dull; tl += (1 - k1) * (g - tl); tl2 += (1 - 0.9 * dull) * (tl - tl2);
    const puff = noise * (hush || (mood && voice < 0.01) ? 0.7 : phase < o ? 1 : 0.35);
    let x = tl2 * voice * (1 - hush) + puff * (voice * (air + 0.14 * hush) + breath * 0.16);
    const z = (x - B[0] * x1 - C[0] * x2) / A[0]; x2 = x1; x1 = x; x = z; // the hollow
    for (let k = 1; k < R; k++) { const y = A[k] * x + B[k] * y1[k] + C[k] * y2[k]; y2[k] = y1[k]; y1[k] = y; x = y; }
    let h = 0;
    if (hiss > 1e-5 || Math.abs(n1[0]) + Math.abs(n1[1]) + Math.abs(n1[2]) > 1e-7) { const e = (kind === "s" ? noise - 0.8 * e0 : noise) * hiss * (voice > 0.02 ? (phase < o ? 1.25 : 0.6) : 1); h = e * flat; for (let k = 0; k < 3; k++) { const y = NA[k] * (e - e2) + NB[k] * n1[k] + NC[k] * n2[k]; n2[k] = n1[k]; n1[k] = y; h += y; } e2 = e1; e1 = e; }
    e0 = noise;
    out[i] = x * 0.5 + h * (hush ? 1.1 : 3); // in a whisper an s is no louder than the rest
  }
  return out;
}
