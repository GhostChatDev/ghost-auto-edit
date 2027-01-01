// The person's own song, or one that Comet Kit made: which part of it is used, where its beat falls, and that part laid under the film.
// Sums only, all at 44,100 samples a second. Tests: tests/edit-song.test.ts
import type { Two } from "./mix.ts";

const RATE = 44_100, HOP = 441, SLOWEST = 70, FASTEST = 180;
const per = RATE / HOP; // steps in a second
export type Tune = Two & { name: string; id: string }; // id: tells one song from another, also when the film is changed later
export type Sound = Two & { at: number; loud: number; speaks?: boolean }; // one sound at a second of the film; speaks: the music steps back for it
export type Part = { bpm: number; from: number; to: number }; // the part begins on a beat; to: where the song is over (seconds)

// How loud each hundredth of a second is: all of it, and the low notes alone (drums and bass carry the beat).
function steps(x: Two): { all: Float64Array; low: Float64Array } {
  const n = Math.floor(x.L.length / HOP), all = new Float64Array(n), low = new Float64Array(n), k = 1 - Math.exp((-2 * Math.PI * 160) / RATE);
  for (let i = 0, y = 0; i < n; i++) {
    let a = 0, b = 0;
    for (let j = i * HOP; j < (i + 1) * HOP; j++) { const v = (x.L[j] + x.R[j]) / 2; y += k * (v - y); a += v * v; b += y * y; }
    all[i] = Math.sqrt(a / HOP); low[i] = Math.sqrt(b / HOP);
  }
  return { all, low };
}
// Where something begins: louder than a moment ago.
function hits({ all, low }: { all: Float64Array; low: Float64Array }, from: number, to: number): Float64Array {
  const out = new Float64Array(Math.max(0, to - from)), db = (v: number) => Math.log(1 + 200 * v);
  for (let i = 1; i < out.length; i++) { const a = from + i, b = Math.max(0, a - 2); out[i] = Math.max(0, db(all[a]) - db(all[b])) + 1.5 * Math.max(0, db(low[a]) - db(low[b])); }
  const mean = out.reduce((a, v) => a + v, 0) / Math.max(1, out.length);
  return out.map((v) => v - mean);
}
const between = (x: Float64Array, at: number) => { const i = Math.floor(at), k = at - i; return (x[i] ?? 0) * (1 - k) + (x[i + 1] ?? 0) * k; };

// Beats a minute, and the time of the first beat. Around 120 is likelier than 75 or 170 when both would do.
export function beatOf(h: Float64Array, known = 0): { bpm: number; first: number } {
  const like = (bpm: number) => Math.exp(-0.5 * (Math.log2(bpm / 118) / 0.55) ** 2), again = (lag: number) => { let s = 0; for (let i = 0; i + lag + 1 < h.length; i++) s += h[i] * between(h, i + lag); return s / Math.max(1, h.length - lag); };
  let best = { bpm: 120, worth: -Infinity };
  for (let bpm = SLOWEST; bpm <= FASTEST; bpm += 1) { const lag = (60 / bpm) * per, worth = (again(lag) + 0.6 * again(lag * 2) + 0.6 * again(lag * 4)) * like(bpm); if (worth > best.worth) best = { bpm, worth }; }
  // Laid over the whole part like a comb, finer and finer: a tenth of a beat a minute too much is half a beat after five minutes.
  let found = { bpm: known || best.bpm, first: 0, worth: -Infinity };
  for (const [wide, fine] of known ? [[0, 1]] : [[1.5, 0.1], [0.1, 0.01]]) for (let bpm = found.bpm - wide, end = found.bpm + wide; bpm <= end + 1e-9; bpm += fine) {
    const gap = (60 / bpm) * per;
    for (let at = 0; at < gap; at += 1) { let s = 0; for (let t = at; t < h.length - 1; t += gap) s += Math.max(between(h, t), 0.7 * (h[Math.round(t) - 1] ?? 0), 0.7 * (h[Math.round(t) + 1] ?? 0)); if (s > found.worth) found = { bpm, first: at / per, worth: s }; }
  }
  if (known) return { bpm: known, first: found.first };
  const round = Math.round(found.bpm); // most songs made on a computer have a whole number
  return { bpm: Math.abs(found.bpm - round) <= 0.1 ? round : found.bpm, first: found.first };
}

// The part for a film of so many seconds: the fullest one, best where the song just got louder. nth 1, 2, 3: another part each time. A short song is used from its start.
// like: the speed the cuts would like; 80 beats a minute are also 160. known: the speed the film was cut to already.
export function partFor(x: Two, seconds: number, nth = 0, { like = 0, known = 0 } = {}): Part {
  const s = steps(x), n = s.all.length, top = s.all.reduce((a, v) => Math.max(a, v), 0), quiet = top * 0.02;
  let a = 0, b = n;
  while (a < n && s.all[a] <= quiet) a++;
  while (b > a && s.all[b - 1] <= quiet) b--;
  const long = Math.round(seconds * per), sum = new Float64Array(n + 1);
  for (let i = 0; i < n; i++) sum[i + 1] = sum[i] + s.all[i];
  const loud = (i: number, j: number) => { const p = Math.max(a, i), q = Math.min(b, j); return q > p ? (sum[q] - sum[p]) / (q - p) : 0; };
  let from = a;
  if (b - a > long * 1.15) {
    const all: { at: number; worth: number }[] = [];
    for (let at = a; at + long <= b; at += Math.round(per / 2)) all.push({ at, worth: loud(at, at + long) + 0.35 * Math.max(0, loud(at, at + 4 * per) - loud(at - 4 * per, at)) - (at === a ? 0.1 * loud(a, b) : 0) });
    const picks: typeof all = [];
    for (const one of all.sort((p, q) => q.worth - p.worth)) if (picks.every((p) => Math.abs(p.at - one.at) > Math.min(long, (b - a - long) / 3))) picks.push(one);
    from = picks[nth % picks.length].at;
  }
  const { bpm, first } = beatOf(hits(s, from, Math.min(b, from + Math.max(long, 12 * per))), known), half = like && !known ? 2 ** Math.round(Math.log2(like / bpm)) : 1;
  return { bpm: bpm * half, from: from / per + first, to: b / per };
}

const AIM = 0.15, EVEN = 0.02, OUT = 1.2; // how loud our own songs are; seconds
// That part, as loud as our own songs, from its beat on. Too short a song goes round in whole bars.
export function laid(x: Two, p: Part, seconds: number): { L: Float64Array; R: Float64Array } {
  const n = Math.round(seconds * RATE), L = new Float64Array(n), R = new Float64Array(n), beat = 60 / p.bpm, has = p.to - p.from, beats = Math.floor(has / beat + 0.05), turn = has >= seconds ? Infinity : Math.max(1, beats >= 4 ? beats - (beats % 4) : beats) * beat;
  const start = Math.round(p.from * RATE), soft = Math.round(EVEN * RATE), round = Number.isFinite(turn) ? Math.round(turn * RATE) : n;
  for (let at = 0; at < n; at += round) for (let i = 0; i < round + soft && at + i < n; i++) {
    const g = (at ? Math.min(1, i / soft) : 1) * (i > round ? 1 - (i - round) / soft : 1); // one turn melts into the next
    L[at + i] += (x.L[start + i] ?? 0) * g; R[at + i] += (x.R[start + i] ?? 0) * g;
  }
  let e = 0;
  for (let i = 0; i < n; i++) e += L[i] * L[i] + R[i] * R[i];
  const loud = Math.sqrt(e / Math.max(1, 2 * n)), gain = loud > 1e-4 ? Math.min(20, AIM / loud) : 1, out = Math.min(OUT, seconds / 4) * RATE;
  for (let i = 0; i < n; i++) { const g = gain * Math.min(1, i / (0.004 * RATE), (n - i) / out); L[i] *= g; R[i] *= g; }
  return { L, R };
}

// Single sounds laid over what is there, such as one that Comet Kit made.
export function strewn(list: Sound[], seconds: number, under?: Two): Two | undefined {
  if (!list.length) return under;
  const n = Math.round(seconds * RATE), L = Float64Array.from({ length: n }, (_, i) => under?.L[i] ?? 0), R = Float64Array.from({ length: n }, (_, i) => under?.R[i] ?? 0);
  for (const s of list) for (let i = 0, a = Math.round(s.at * RATE); i < s.L.length && a + i < n; i++) { L[a + i] += s.L[i] * s.loud; R[a + i] += s.R[i] * s.loud; }
  return { L, R };
}
