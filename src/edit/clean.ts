// Takes a fan, a street or hiss out from behind a voice. The sound is taken apart into 513 pitches, 170 times a second. What a
// pitch never falls below is the noise; it is taken off, and the rest put together again. Sums only, no AI. Tests: tests/edit-clean.test.ts

export const N = 1024, HOP = N / 4, BINS = N / 2 + 1;
const WINDOW = Float64Array.from({ length: N }, (_, i) => Math.sin((Math.PI * (i + 0.5)) / N)), SUM = 2; // squared, four of them over one spot add up to 2
const COS = Float64Array.from({ length: N / 2 }, (_, i) => Math.cos((2 * Math.PI * i) / N)), SIN = Float64Array.from({ length: N / 2 }, (_, i) => Math.sin((2 * Math.PI * i) / N));

// The fast Fourier transform, in place. Two real sounds go through at once: one as re, one as im.
export function fft(re: Float64Array, im: Float64Array, back = false): void {
  for (let i = 1, j = 0; i < N; i++) { let bit = N >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
  for (let size = 2; size <= N; size *= 2) for (let at = 0, step = N / size; at < N; at += size) for (let k = 0; k < size / 2; k++) {
    const c = COS[k * step], s = back ? SIN[k * step] : -SIN[k * step], a = at + k, b = a + size / 2, x = re[b] * c - im[b] * s, y = re[b] * s + im[b] * c;
    re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y;
  }
  if (back) for (let i = 0; i < N; i++) { re[i] /= N; im[i] /= N; }
}

export type Piece = { a: number; b: number }; // from sample a to sample b
const LEAST = 0.07; // what is left of the noise (-23 dB): a voice in full silence sounds cut out
const OVER = 4, QUIET = 0.15, WIDE = 6; // how much more than the floor is taken; the floor is where a pitch is in its quietest seventh, over WIDE moments to each side

// All pieces of one clip, in place: together they say what its noise is. Gives back false when there is no quiet moment to learn from.
export function cleaned(x: { L: Float32Array; R: Float32Array }, pieces: Piece[]): boolean {
  const re = new Float64Array(N), im = new Float64Array(N), frames = pieces.flatMap((p) => Array.from({ length: Math.ceil((p.b - p.a + N - HOP) / HOP) }, (_, k) => ({ p, at: p.a - N + HOP + k * HOP })));
  if (frames.length < 40) return false;
  const load = (f: (typeof frames)[number]) => { for (let i = 0; i < N; i++) { const k = f.at + i, on = k >= f.p.a && k < f.p.b; re[i] = on ? x.L[k] * WINDOW[i] : 0; im[i] = on ? x.R[k] * WINDOW[i] : 0; } fft(re, im); };
  const power = new Float32Array(frames.length * BINS), whole = (f: (typeof frames)[number]) => f.at >= f.p.a && f.at + N <= f.p.b;
  for (const [n, f] of frames.entries()) { load(f); for (let b = 0; b < BINS; b++) { const m = (N - b) % N; power[n * BINS + b] = (re[b] ** 2 + im[b] ** 2 + re[m] ** 2 + im[m] ** 2) / 2; } }
  const full = frames.flatMap((f, n) => (whole(f) ? [n] : [])), floor = new Float64Array(BINS), list = new Float64Array(full.length);
  let noise = 0, loud = 0;
  for (let b = 0; b < BINS; b++) {
    full.forEach((n, i) => { let sum = 0, many = 0; for (let k = Math.max(0, n - WIDE); k <= Math.min(frames.length - 1, n + WIDE); k++) if (frames[k].p === frames[n].p) { sum += power[k * BINS + b]; many++; } list[i] = sum / many; });
    list.sort();
    floor[b] = list[Math.floor(list.length * QUIET)] ?? 0;
    noise += floor[b]; loud += list[Math.floor(list.length * 0.9)] ?? 0;
  }
  if (!(loud > noise * 6)) return false; // as loud all the time: music, or only noise. Nothing to tell apart.
  const gain = new Float64Array(BINS).fill(LEAST), now = new Float64Array(BINS), put = new Map<Piece, { L: Float64Array; R: Float64Array }>(pieces.map((p) => [p, { L: new Float64Array(p.b - p.a), R: new Float64Array(p.b - p.a) }]));
  for (const [n, f] of frames.entries()) {
    load(f);
    for (let b = 0; b < BINS; b++) { const at = n * BINS + b, p = (power[at] * 2 + (power[at - 1] ?? power[at]) + (power[at + 1] ?? power[at]) + (power[at - BINS] ?? power[at]) + (power[at + BINS] ?? power[at])) / 6; now[b] = Math.sqrt(Math.max(LEAST * LEAST, 1 - (OVER * floor[b]) / Math.max(1e-12, p))); }
    for (let b = 0; b < BINS; b++) { const g = (now[Math.max(0, b - 1)] + 2 * now[b] + now[Math.min(BINS - 1, b + 1)]) / 4; gain[b] = g > gain[b] ? g * 0.8 + gain[b] * 0.2 : Math.max(g, gain[b] * 0.72); } // opens at once, closes softly
    for (let i = 0; i < N; i++) { const g = gain[i < BINS ? i : N - i]; re[i] *= g; im[i] *= g; }
    fft(re, im, true);
    const out = put.get(f.p)!;
    for (let i = 0; i < N; i++) { const k = f.at + i - f.p.a; if (k >= 0 && k < out.L.length) { out.L[k] += (re[i] * WINDOW[i]) / SUM; out.R[k] += (im[i] * WINDOW[i]) / SUM; } }
  }
  for (const [p, o] of put) { x.L.set(o.L, p.a); x.R.set(o.R, p.a); }
  return true;
}
