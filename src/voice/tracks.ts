// The row of sounds becomes curves: where the formants are, how loud voice, breath and noise are, 400 times a second.
// The mouth moves, it doesn't jump: every sound bends towards its neighbours (coarticulation).
import type { Mood } from "./feel.ts";
import { isVowel } from "./letters.ts";
import { type Consonant, CONSONANT, type Three, VOWEL } from "./sounds.ts";
import { melody, type Timed } from "./timing.ts";

export const STEP = 0.0025; // seconds
export type Curves = {
  n: number; f: Float64Array[]; b: Float64Array[]; high: Float64Array; voice: Float64Array; breath: Float64Array; hiss: Float64Array;
  nose: Float64Array; dull: Float64Array; kind: string[]; place: Float64Array; times: [number, number][]; // place: the ringing of a k or g
  words: { at: number; to: number; word: number }[];
};
export const dB = (x: number) => (x <= -90 ? 0 : 10 ** (x / 20));
const START = 0.03, mid = (a: number, b: number, t: number) => a + (b - a) * t;

type Piece = { x: Timed; i: number; from: number; to: number; breathe: number }; // breathe: seconds of breath before the voice starts

// The sounds one after the other, with a puff of air after p, t, k and a rest where a phrase ends.
function laid(row: Timed[]): { pieces: Piece[]; seconds: number } {
  const pieces: Piece[] = []; let t = START, puff = 0;
  for (const [i, x] of row.entries()) {
    const c = CONSONANT[x.p], prev = row[i - 1], next = row[i + 1], joined = !!next && !x.rest, fresh = i === 0 || prev.rest > 0;
    let long = x.long / 1000, breathe = 0;
    if (puff && (isVowel(x.p) || c?.kind === "glide" || c?.kind === "nose")) { breathe = puff; long += puff * 0.55; }
    puff = 0;
    if (c?.kind === "stop") {
      if (fresh) long = c.voiced ? Math.min(long, 0.05) : 0.02;
      const afterS = prev && !prev.rest && prev.p === "s" && prev.word === x.word && x.onset;
      if (joined && !c.voiced && (isVowel(next.p) || CONSONANT[next.p].kind === "glide" || CONSONANT[next.p].kind === "nose")) puff = ((c.breath ?? 0) / 1000) * (afterS ? 0.2 : x.stress && x.onset ? 1 : next.word !== x.word ? 0.45 : 0.6);
      long += (c.burst ?? 0) / 1000;
      if (!joined) long += 0.03;
    } else if (c?.burst) long += fresh ? 0.03 : c.burst / 1000; // ch and j start with a shut mouth
    pieces.push({ x, i, from: t, to: t + long, breathe }); t += long + Math.max(0, x.rest) / 1000;
  }
  return { pieces, seconds: t - Math.max(0, row[row.length - 1]?.rest ?? 0) / 1000 + 0.12 };
}

const begin = (p: string): Three => VOWEL[p]?.f ?? CONSONANT[p].at;
const finish = (p: string): Three => VOWEL[p]?.to ?? VOWEL[p]?.f ?? CONSONANT[p].at;
const open = (p: string) => isVowel(p) || CONSONANT[p].kind === "glide";
// The place a shut mouth points to, seen from the vowel beside it.
function toward(p: string, c: Consonant, v: Three, k: number): number {
  let at = c.at[k], pull = c.pull[k];
  if (c.noise === "k" || p === "N") { // k and g are made further forward before i than before o
    if (k === 1) { if (v[1] > 1500) { at = 2350; pull = 0.35; } else { at = 1500; pull = 0.8; } }
    if (k === 2) { if (v[1] > 1500) { at = 2850; pull = 0.4; } else { at = 2150; pull = 0.3; } }
  }
  return at + pull * (v[k] - at);
}

export function curves(row: Timed[], scale: Three, mood?: Mood): Curves {
  const { pieces, seconds } = laid(row), n = Math.ceil(seconds / STEP) + 1, arr = () => new Float64Array(n), N = pieces.length;
  const out: Curves = { n, f: [arr(), arr(), arr()], b: [arr(), arr(), arr()], high: arr(), voice: arr(), breath: arr(), hiss: arr(), nose: arr(), dull: arr(), kind: new Array<string>(n).fill(""), place: arr(), times: pieces.map((p) => [p.from, p.to]), words: [] };
  const linked = (i: number) => i >= 0 && i < N - 1 && row[i].rest <= 0; // does sound i run on into the next?
  const beside = (i: number, d: 1 | -1): Three | null => { for (let k = i + d; k >= 0 && k < N; k += d) { if (!linked(d > 0 ? k - 1 : k)) return null; if (open(row[k].p)) return d > 0 ? begin(row[k].p) : finish(row[k].p); } return null; };
  // Formants at both ends of every sound, and its own places in between.
  const own = pieces.map(({ x }, i): [Three, Three] => {
    if (isVowel(x.p)) return [begin(x.p), finish(x.p)];
    const c = CONSONANT[x.p], l = beside(i, -1), r = beside(i, 1), any: Three = [500, 1500, 2500];
    const one = (v: Three) => [0, 1, 2].map((k) => toward(x.p, c, v, k)) as Three, a = one(l ?? r ?? any), b = one(r ?? l ?? any);
    return x.p === "h" ? [b, b] : c.kind === "glide" ? [b.map((q, k) => (q + a[k]) / 2) as Three, b.map((q, k) => (q + a[k]) / 2) as Three] : [a, b];
  });
  const weight = (p: string) => (isVowel(p) ? 1 : CONSONANT[p].kind === "glide" ? 2 : 9), move = (p: string) => (isVowel(p) ? 50 : CONSONANT[p].move);
  for (const [i, { x, from, to, breathe }] of pieces.entries()) {
    const c = CONSONANT[x.p], V = VOWEL[x.p], long = to - from, [a, b] = own[i], left = linked(i - 1) ? pieces[i - 1] : null, right = linked(i) ? pieces[i + 1] : null;
    const edge = (o: Piece | null, mine: Three, theirs: Three | null): Three => { if (!o || !theirs) return mine; const w = weight(x.p), u = weight(o.x.p); return [0, 1, 2].map((k) => (mine[k] * w + theirs[k] * u) / (w + u)) as Three; };
    const L = edge(left, a, left && own[i - 1][1]), R = edge(right, b, right && own[i + 1][0]), soft = (o: Piece | null) => !!o && (open(o.x.p) && open(x.p));
    const tl = Math.min(long * 0.95, Math.max(0.02, Math.max(left ? move(left.x.p) : 50, c?.kind === "glide" ? 40 : 0) / 1000 * (breathe ? 1.25 : 1))), tr = Math.min(long * 0.95, Math.max(0.02, Math.max(right ? move(right.x.p) : 50, c?.kind === "glide" ? 40 : 0) / 1000));
    const bend = (q: number, s: boolean) => (q >= 1 ? 0 : s ? 1 - q * q * (3 - 2 * q) : (1 - q) * (1 - q));
    const p0 = Math.max(0, Math.round(from / STEP)), p1 = Math.min(n - 1, Math.round(to / STEP));
    for (let p = left ? p0 : i ? Math.round((pieces[i - 1].to + from) / 2 / STEP) : 0; p <= (right ? p1 : i < N - 1 ? Math.round((to + pieces[i + 1].from) / 2 / STEP) : n - 1); p++) {
      const t = Math.min(long, Math.max(0, p * STEP - from)), q = t / long, glideAt = V?.to ? Math.min(1, Math.max(0, (q - 0.2) / 0.62)) : q, g = V ? glideAt * glideAt * (3 - 2 * glideAt) : q;
      for (let k = 0; k < 3; k++) {
        const speed = k ? 1 : 0.75; // the first formant is the quickest
        out.f[k][p] = (mid(a[k], b[k], g) + (L[k] - a[k]) * bend(t / (tl * speed), soft(left)) + (R[k] - b[k]) * bend((long - t) / (tr * speed), soft(right))) * scale[k];
        out.b[k][p] = (V?.b ?? c?.b ?? ([80, 110, 170] as Three))[k];
      }
    }
    loud(out, pieces, i, left, right, breathe, mood);
  }
  ramps(out, pieces, linked);
  for (const { x, from, to } of pieces) { const w = out.words[out.words.length - 1]; if (w && w.word === x.word) w.to = to; else out.words.push({ at: from, to, word: x.word }); }
  const starts = pieces.map((p) => p.from), ends = pieces.map((p) => p.to), points = N ? melody(row, starts, ends, mood) : [[0, 0] as [number, number]];
  for (let p = 0, k = 0; p < n; p++) { const t = p * STEP; while (k < points.length - 2 && points[k + 1][0] < t) k++; const [t0, h0] = points[k], [t1, h1] = points[Math.min(k + 1, points.length - 1)], q = Math.min(1, Math.max(0, (t - t0) / Math.max(0.001, t1 - t0))); out.high[p] = mid(h0, h1, q * q * (3 - 2 * q)); }
  return out;
}

// How loud each part is during one sound (steps here, made soft by ramps()).
function loud(out: Curves, pieces: Piece[], i: number, left: Piece | null, right: Piece | null, breathe: number, mood?: Mood) {
  const { x, from, to } = pieces[i], c = CONSONANT[x.p], V = VOWEL[x.p], a = Math.round(from / STEP), z = Math.min(out.n - 1, Math.round(to / STEP));
  const weak = mood && x.stress === 2 ? (x.accent ? mood.strong * 0.5 : 0) + (x.heavy ? 2 : 0) : x.stress === 2 ? 0 : x.stress ? -1 : -2.5, final = !right && x.rest >= 0;
  for (let p = a; p < z; p++) {
    const t = p * STEP - from, left_ = to - p * STEP;
    if (V || c.kind === "glide" || c.kind === "nose") {
      const puffing = t < breathe;
      out.voice[p] = puffing ? 0 : dB((V ? V.gain : c.gain) + weak); out.breath[p] = puffing ? dB(-4) : 0;
      if (puffing) { out.b[0][p] = 250; out.b[1][p] *= 1.3; }
      if (c?.kind === "nose") { out.nose[p] = 1; } else if (V) {
        if (right && CONSONANT[right.x.p]?.kind === "nose") out.nose[p] = Math.max(out.nose[p], 0.45 * Math.max(0, 1 - left_ / 0.09));
        if (left && CONSONANT[left.x.p]?.kind === "nose") out.nose[p] = Math.max(out.nose[p], 0.35 * Math.max(0, 1 - t / 0.05));
      }
      continue;
    }
    if (x.p === "h") { out.breath[p] = dB(-5); out.b[0][p] = 220; out.voice[p] = left && left.x.p !== "s" ? dB(-22) : 0; continue; }
    const tail = (c.burst ?? 0) / 1000 + (c.kind === "stop" && !right ? 0.03 : 0), rubStart = c.kind === "rub" ? (c.burst ? to - from - x.long / 1000 : 0) : Infinity;
    const shut = c.kind === "stop" ? left_ > tail + 1e-6 : t < rubStart;
    if (shut) { out.voice[p] = c.voiced ? dB(x.p === "X" ? c.gain : -9) : 0; out.dull[p] = c.voiced && x.p !== "X" ? 1 : 0; continue; }
    out.kind[p] = c.noise ?? ""; out.place[p] = out.f[1][p] * (out.f[1][p] > 1900 ? 1.12 : 1.05);
    if (c.kind === "stop") {
      const u = tail - left_, same = right && CONSONANT[right.x.p]?.kind === "stop", h = (c.hiss ?? -99) + (right ? (same ? -7 : 0) : -4) + (x.stress || !x.onset ? 0 : -2);
      out.hiss[p] = u < 0 ? 0 : dB(h) * Math.exp(-Math.max(0, u - (c.burst ?? 0) / 2000) / 0.012); out.voice[p] = c.voiced && right ? dB(-8) : 0;
      if (!right) out.breath[p] = dB(-16) * Math.max(0, 1 - u / tail);
    } else {
      const same = (o: Piece | null) => !!o && CONSONANT[o.x.p]?.noise === c.noise && o.x.p !== "k", rise = c.burst ? Math.min(1, 0.6 + (t - rubStart) / 0.03) : same(left) ? 1 : Math.min(1, 0.2 + t / 0.035), fall = same(right) ? 1 : Math.min(1, 0.2 + left_ / (final ? 0.07 : 0.025)); // a hiss swells and fades
      out.hiss[p] = dB(c.hiss ?? -99) * rise * fall * (x.stress || !x.onset ? 1 : 0.85);
      out.voice[p] = c.voiced ? dB(c.gain - (final ? 5 : 0)) * (final ? Math.min(1, left_ / 0.06) : 1) : 0; out.dull[p] = c.voiced ? 0.35 : 0;
    }
  }
}

// Steps in loudness become short slopes, so nothing clicks; only the burst of p, t, k stays sharp.
function ramps(out: Curves, pieces: Piece[], linked: (i: number) => boolean) {
  const smooth = (x: Float64Array, half: number) => { const y = Float64Array.from(x), w = 2 * half + 1; let s = 0; for (let p = -half; p < x.length; p++) { s += y[p + half] ?? 0; s -= y[p - half - 1] ?? 0; if (p >= 0) x[p] = Math.max(0, s / w); } };
  for (const [i, { x, from, to }] of pieces.entries()) { // the voice starts softly after a rest and dies away before one
    const a = Math.round(from / STEP), z = Math.round(to / STEP);
    if (!isVowel(x.p) && CONSONANT[x.p].kind !== "glide" && CONSONANT[x.p].kind !== "nose") continue;
    if (!linked(i - 1)) for (let p = a; p < Math.min(z, a + 12); p++) out.voice[p] *= (p - a) / 12;
    if (!linked(i)) { const len = Math.min(z - a, 36); for (let p = z - len; p < z; p++) { const q = (z - p) / len; out.voice[p] *= q; out.breath[p] += dB(-20) * q * (1 - q) * 4; } }
  }
  smooth(out.voice, 3); smooth(out.breath, 2); smooth(out.nose, 5); smooth(out.dull, 3); for (const b of out.b) smooth(b, 4);
}
