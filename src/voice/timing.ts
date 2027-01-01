// How long each sound lasts and how high the voice is at every moment. The rules for length follow Klatt (1979):
// a sound has a full and a shortest length, and its place in the sentence says where between the two it falls.
import { chance, type Mood } from "./feel.ts";
import { isVowel } from "./letters.ts";
import type { Phone } from "./phones.ts";
import { CONSONANT, VOWEL } from "./sounds.ts";

export type Timed = Phone & { long: number; heavy?: boolean }; // milliseconds

export function lengths(row: Phone[], pace: number, mood?: Mood, heavy?: Set<number>): Timed[] {
  const out: Timed[] = [], n = row.length;
  const restAfter = (i: number) => { // is this sound in the last syllable before a pause?
    for (let k = i; k < n; k++) { if (k > i && isVowel(row[k].p)) return 0; if (row[k].rest) return row[k].rest > 0 ? 2 : 1; }
    return 2;
  };
  for (const [i, x] of row.entries()) {
    const prev = row[i - 1], next = row[i + 1], joined = !!next && !x.rest, vow = VOWEL[x.p], con = CONSONANT[x.p], end = restAfter(i), lastSyllable = x.syllable === x.of - 1;
    const full = vow ? vow.long : con.long; let least = vow ? vow.short : con.short, part = 1;
    if (vow) {
      if (end === 2) part *= 1.3; else if (end === 1) part *= 1.15; else part *= 0.78;
      if (!lastSyllable) part *= 0.88;
      if (x.of > 1) part *= x.of > 2 ? 0.82 : 0.9;
      if (!x.stress) { part *= 0.7; least *= 0.75; } else if (x.stress === 1) part *= 0.85;
      if (joined) { // what follows makes it longer or shorter: bead is longer than beat
        const c = CONSONANT[next.p], own = !next.onset && next.word === x.word;
        const f = !c ? 1.1 : next.p === "Q" || next.p === "L" ? 0.85 : c.kind === "rub" ? (c.voiced ? 1.35 : 0.95) : c.kind === "stop" ? (c.voiced ? 1.2 : 0.75) : c.kind === "nose" ? 0.95 : 1;
        part *= own || next.word === x.word ? (end ? f : 1 + (f - 1) * 0.6) : 1;
      } else part *= 1.1;
    } else {
      const after = joined ? CONSONANT[next.p] : undefined, before = prev && !prev.rest ? CONSONANT[prev.p] : undefined;
      if (end && !x.onset) part *= con.kind === "nose" || con.kind === "glide" ? 1.35 : 1.15;
      if (after && before) part *= 0.65; else if (after || before) part *= 0.78;
      if (!x.stress && x.onset && !x.begins) part *= 0.82;
      if (x.begins && x.stress === 2) part *= 1.12;
    }
    const long = Math.max(least * 0.8, (full - least) * part + least) / pace, big = heavy?.has(x.word);
    out.push(mood ? { ...x, heavy: big, accent: x.accent || (!!big && x.stress > 0), rest: x.rest > 0 ? x.rest * mood.rest : x.rest, long: long * (1 + 0.05 * chance(x.word + 3)) * (big ? (vow ? 1.35 : 1.12) : 1) * (vow && end === 2 ? 1.08 : 1) } : { ...x, long });
  }
  return out;
}

// The melody, as points [seconds, half tones above the speaker's own height]. It starts high, every stressed word is a
// small hill, the hills get lower, and the end falls. A question that wants a yes or no goes up at the end.
export function melody(row: Timed[], starts: number[], ends: number[], mood?: Mood): [number, number][] {
  const points: [number, number][] = [];
  for (let a = 0; a < row.length;) {
    let b = a; while (b < row.length - 1 && row[b].rest <= 0) b++;
    const t0 = starts[a], t1 = ends[b], stop = row[b].stop, first = a === 0 || /[.?!]/.test(row[a - 1].stop), hills: number[] = [];
    for (let i = a; i <= b; i++) if (isVowel(row[i].p) && row[i].accent) hills.push(i);
    const ask = stop === "?" && !/^[wh]/.test(row[a].p), line = (t: number) => (first ? 1.2 : 0.6) - 2.6 * (mood?.fall ?? 1) * (t - t0) / Math.max(1.2, t1 - t0);
    points.push([t0, line(t0)]);
    for (const [k, i] of hills.entries()) {
      const s = starts[i], e = ends[i], last = k === hills.length - 1, size = (k === 0 ? 4.2 : last ? 3.8 : k % 2 ? 2.6 : 3.1) * (stop === "!" ? 1.25 : 1) * (mood ? mood.range * (1 + 0.22 * chance(row[i].word)) * (row[i].heavy ? 1.55 : 1) : 1);
      if (last && ask) { points.push([s, line(s) - 1], [e, line(e) + 2]); continue; }
      points.push([s - 0.05, line(s)], [s + (e - s) * (last ? 0.3 : 0.55), line(s) + size], [e + (last ? 0.05 : 0.11), line(e) + (last ? -0.8 : 0.3)]);
    }
    points.push([t1, ask ? 7 : stop === "," ? line(t1) + 2.2 : line(t1) - 3 * (mood?.end ?? 1)]);
    a = b + 1;
  }
  if (mood) for (const p of points) p[1] += mood.up;
  const out: [number, number][] = [];
  for (const p of points) { const last = out[out.length - 1]; if (!last || p[0] > last[0] + 0.015) out.push(p); else if (p[1] > last[1]) last[1] = p[1]; }
  return out;
}
