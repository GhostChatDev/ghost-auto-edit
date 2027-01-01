// The edit plan: which moment, how long, in which order, as numbers. No picture is touched here, so the same plan can
// drive this app and, later, HyperFrames on a computer. Tests: tests/edit-plan.test.ts
import { apart, changed, score, type Look } from "./measure.ts";

export type Item = { id: number; kind: "photo" | "video"; seconds: number; looks: Look[]; mark?: string; tiny?: number[] };
export type Drift = "in" | "out" | "left" | "right";
export type Shot = { item: number; from: number; start: number; frames: number; across: number; down: number; drift: Drift };
export type Plan = { fps: number; bpm: number; bars: number; frames: number; seconds: number; shots: Shot[] };

const two = (n: number) => new Array<number>(n).fill(2); // for very short clips
// For many clips: more, shorter shots.
const MANY: [number, number[]][] = [[14, two(16)], [11, [4, ...two(12), 4]]];
// How many beats each shot lasts. Most shots first; the first that the clips can fill is taken. 8 bars are 15 seconds.
const WAYS: Record<number, number[][]> = {
  8: [[4, 2, 2, 4, 2, 2, 4, 2, 2, 4, 4], [4, 2, 2, 4, 4, 2, 2, 4, 4, 4], [4, 2, 2, 4, 4, 4, 4, 4, 4], [4, 4, 4, 4, 4, 4, 4, 4], [4, 4, 4, 8, 4, 4, 4], [4, 4, 8, 4, 4, 8], [8, 4, 4, 8, 8], [8, 8, 8, 8], [8, 8, 16], [16, 16], [32], two(16)],
  4: [[4, 2, 2, 4, 4], [4, 4, 4, 4], [4, 4, 8], [8, 8], [16], two(8)],
  2: [[4, 2, 2], [4, 4], [8], two(4)],
};
const edgeOf = (seconds: number) => Math.min(0.15, seconds * 0.03); // the first and last moment of a clip: a thumb on the button
const GAP = 0.4; // two moments of one clip are at least this far apart
const PHOTO_USES = 2, PHOTO_MOST = 4; // times, and seconds in one go
const SAME = 9, OTHER = 0.05; // two photos of the same thing: at most 9 of 64 answers and a twentieth of the colours differ

const noise = (seed: number, a: number, b: number) => { const x = Math.sin(seed * 127.1 + a * 311.7 + b * 74.7) * 43758.5453; return x - Math.floor(x); };
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);

// Of photos that look the same only the better one stays.
export function withoutTwins(items: Item[]): { keep: Item[]; twins: number[] } {
  const keep: Item[] = [], twins: number[] = [];
  const best = (i: Item) => Math.max(0, ...i.looks.map(score));
  for (const i of items) {
    const n = i.kind === "photo" && i.mark ? keep.findIndex((k) => k.kind === "photo" && k.mark && apart(k.mark, i.mark!) <= SAME && (!k.tiny || !i.tiny || changed(k.tiny, i.tiny) <= OTHER)) : -1;
    if (n < 0) keep.push(i);
    else if (best(i) > best(keep[n])) { twins.push(keep[n].id); keep[n] = i; } else twins.push(i.id);
  }
  return { keep, twins };
}

const known = new WeakMap<Look, number>(); // each moment is asked for often, its score worked out once
const points = (l: Look) => { let s = known.get(l); if (s === undefined) known.set(l, (s = score(l))); return s; };

type Moment = { from: number; worth: number; across: number; down: number };
type Used = { times: number; spans: [number, number][] };

// The best free stretch of this length in a clip.
function moment(item: Item, seconds: number, used: Used, seed: number, calm: boolean): Moment | null {
  const worth = (ls: Look[]) => mean(ls.map(points)) * 0.7 + Math.min(...ls.map(points)) * 0.3 - (calm ? 0.25 * mean(ls.map((l) => l.move)) : 0);
  if (item.kind === "photo") {
    if (used.times >= PHOTO_USES || seconds > PHOTO_MOST || !item.looks.length) return null;
    const l = item.looks[0];
    return { from: 0, worth: worth([l]) + 0.06 * noise(seed, item.id, 0), across: l.across, down: l.down };
  }
  let best: Moment | null = null;
  const holds = (a: number, b: number) => Math.max(0, Math.floor((b - a + GAP + 1e-6) / (seconds + GAP))); // how many such shots fit between
  const edge = edgeOf(item.seconds), walls = [edge - GAP, ...used.spans.flat(), item.seconds - edge + GAP].sort((a, b) => a - b);
  const last = item.seconds - edge - seconds;
  const step = Math.max(0.25, item.seconds / 200); // an hour-long clip is not tried at 14,000 places
  for (let n = 0; edge + n * step <= last + 1e-6; n++) {
    const from = edge + n * step, to = from + seconds;
    if (used.spans.some(([a, b]) => from < b + GAP && to > a - GAP)) continue;
    let ls = item.looks.filter((l) => l.at >= from && l.at <= to);
    if (!ls.length) ls = [...item.looks].sort((a, b) => Math.abs(a.at - (from + to) / 2) - Math.abs(b.at - (from + to) / 2)).slice(0, 1);
    if (!ls.length) return null;
    // In a short clip a shot in the middle would spoil the room for a second one: that costs.
    const a = Math.max(...walls.filter((x) => x <= from + 1e-6)) + GAP, b = Math.min(...walls.filter((x) => x >= to - 1e-6)) - GAP, all = holds(a, b);
    const lost = all > 1 ? (all - 1 - holds(a, from - GAP) - holds(to + GAP, b)) / all : 0;
    const w = worth(ls) + 0.06 * noise(seed, item.id, n + 1) - 0.5 * lost;
    if (!best || w > best.worth) best = { from, worth: w, across: mean(ls.map((l) => l.across)), down: mean(ls.map((l) => l.down)) };
  }
  return best;
}

// Fills one way of cutting, or says it can't. The opening and the ending are chosen first, so they get the best; then
// every clip comes once before any comes twice (after that a good moment beats a fair turn), and never the same one twice running (when there is another).
function fill(items: Item[], beats: number[], beat: number, seed: number): (Moment & { item: Item })[] | null {
  const used = new Map<number, Used>(items.map((i) => [i.id, { times: 0, spans: [] }])), out: (Moment & { item: Item })[] = [];
  const order = [0, ...(beats.length > 2 ? [beats.length - 1] : []), ...beats.keys()].filter((n, i, all) => all.indexOf(n) === i);
  for (const n of order) {
    const seconds = beats[n] * beat, beside = items.length > 1 ? [out[n - 1]?.item.id, out[n + 1]?.item.id] : [];
    const all = items.filter((i) => !beside.includes(i.id)).flatMap((item) => { const m = moment(item, seconds, used.get(item.id)!, seed, n > 0 && n === beats.length - 1); return m ? [{ ...m, item }] : []; });
    const turn = (m: Moment & { item: Item }) => { const t = used.get(m.item.id)!.times; return t ? m.worth - 0.15 * t : 10 + m.worth; };
    all.sort((a, b) => turn(b) - turn(a));
    if (!all[0]) return null;
    out[n] = all[0];
    const u = used.get(all[0].item.id)!;
    u.times++; u.spans.push([all[0].from, all[0].from + seconds]);
  }
  return out;
}

// null: there isn't enough to fill even 2 bars (3.75 seconds). bars: the longest film wanted.
export function makePlan(items: Item[], o: { bpm: number; fps?: number; seed?: number; bars?: number }): Plan | null {
  const { bpm, fps = 30, seed = 1 } = o, beat = 60 / bpm, { keep } = withoutTwins(items);
  for (const bars of [8, 4, 2]) if (bars <= (o.bars ?? 8)) for (const beats of [...(bars === 8 ? MANY.filter(([n]) => keep.length > n).map(([, way]) => way) : []), ...WAYS[bars]]) {
    const got = keep.length ? fill(keep, beats, beat, seed) : null;
    if (!got) continue;
    const frame = (b: number) => Math.round(b * beat * fps), frames = frame(bars * 4);
    let at = 0;
    const shots = got.map((g, n): Shot => {
      const start = frame(at), photo = g.item.kind === "photo";
      at += beats[n];
      return { item: g.item.id, from: g.from, start, frames: frame(at) - start, across: g.across, down: g.down, drift: photo ? (["in", "left", "out", "right"] as const)[(n + seed) % 4] : "in" };
    });
    return { fps, bpm, bars, frames, seconds: frames / fps, shots };
  }
  return null;
}
