// The edit plan: which moment, how long, in which order, as numbers. No picture is touched here, so the same plan can
// drive this app and, later, HyperFrames on a computer. Tests: tests/edit-plan.test.ts
import { apart, changed, score, type Look } from "./measure.ts";
import type { Speed } from "./speed.ts";
import { STYLES, type StyleId } from "./styles.ts";
import type { Two } from "./two.ts";
import type { Word } from "./words.ts";

export type Span = [number, number];
// speech: where in the clip somebody speaks (hear.ts), for the talking style.
export type Item = { id: number; kind: "photo" | "video"; seconds: number; looks: Look[]; mark?: string; tiny?: number[]; speech?: Span[]; people?: number; levels?: number[]; flux?: number[]; words?: Word[]; screen?: [number, number, number] }; // screen: the colour of the green or blue screen behind the person; levels: how loud each tick is, flux: how much its sound changes; words: what is said in it (auto.ts)
export type Drift = "in" | "out" | "left" | "right";
// speed: how time runs in it, its own sound rests then; steady: the shaking out of it, or not, whatever the film has. zoom: closer than the picture needs, for a talking clip. voice: another clip is heard while this one is seen.
export type Shot = { item: number; from: number; start: number; frames: number; across: number; down: number; drift: Drift; zoom?: number; voice?: { item: number; from: number }; speed?: Speed; steady?: boolean; punch?: Span; two?: Two }; // two: a second clip in the same picture; punch: from and to when, in the shot, the picture comes closer
export type Plan = { fps: number; bpm: number; frames: number; seconds: number; shots: Shot[]; hand?: true }; // hand: single shots were changed by the person

const LONG = [60, 30, 15, 7.5, 3.75]; // the lengths tried, longest first
// Says a rhythm again until it has this many beats. The film never ends on a short shot when a longer one can be had.
export function rhythm(way: number[], beats: number): number[] {
  const out: number[] = [];
  for (let left = beats, n = 0; left > 0; n++) { const b = Math.min(way[n % way.length], left); out.push(b); left -= b; }
  while (out.length > 1 && out[out.length - 1] < Math.min(4, beats / 2)) out.push(out.pop()! + out.pop()!);
  return out;
}
// Every way to fill this many beats: the style's own first, longer and longer shots next, and for very short clips tiny ones.
// With more clips than the style has shots, more and shorter shots come first, so that more of them are in it.
function waysOf(ways: number[][], beats: number, clips: number): number[][] {
  const tiny = beats % 2 ? [] : [new Array<number>(beats / 2).fill(2)]; // all short, the last one too: for many clips, or very short ones
  const own = rhythm(ways[0], beats), many = [...[[4, ...new Array<number>(6).fill(2)], [2]].map((w) => rhythm(w, beats)), ...tiny].filter((w) => w.length > own.length);
  const all = [...(clips > own.length ? [many.find((w) => w.length >= clips) ?? many[many.length - 1] ?? own] : []), ...ways.map((w) => rhythm(w, beats)), ...[[4], [4, 4, 2, 2], [4, 2, 2], [4, 4, 8], [8, 4, 4], [8], [8, 8, 16], [16], [beats], [2]].map((w) => rhythm(w, beats)), ...tiny];
  return all.filter((w, i) => all.findIndex((x) => x.join() === w.join()) === i);
}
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

const black = (l: Look) => l.light < 0.03 && l.sharp < 0.02; // a covered lens, a fade: never shown, a shorter film is better

type Moment = { from: number; worth: number; across: number; down: number };
type Used = { times: number; spans: [number, number][] };

// The best free stretch of this length in a clip.
function moment(item: Item, seconds: number, used: Used, seed: number, calm: boolean): Moment | null {
  const worth = (ls: Look[]) => mean(ls.map(points)) * 0.7 + Math.min(...ls.map(points)) * 0.3 - (calm ? 0.25 * mean(ls.map((l) => l.move)) : 0);
  if (item.kind === "photo") {
    if (used.times >= PHOTO_USES || seconds > PHOTO_MOST || !item.looks.length || black(item.looks[0])) return null;
    const l = item.looks[0];
    return { from: 0, worth: worth([l]) + 0.06 * noise(seed, item.id, 0), across: l.across, down: l.down };
  }
  let best: Moment | null = null;
  const holds = (a: number, b: number) => Math.max(0, Math.floor((b - a + GAP + 1e-6) / (seconds + GAP))); // how many such shots fit between
  const edge = edgeOf(item.seconds), walls = [edge - GAP, ...used.spans.flat(), item.seconds - edge + GAP].sort((a, b) => a - b);
  const last = item.seconds - edge - seconds;
  const step = Math.max(0.25, item.seconds / 200); // an hour-long clip is not tried at 14,000 places
  // In a long clip the looks are far apart. Then a shot is only put where a look is in it: nothing is shown that nobody saw.
  const apartBy = item.seconds / Math.max(1, item.looks.length), sparse = apartBy > 1, inside = Math.min(seconds, 2) * 0.2;
  const places = sparse ? item.looks.flatMap((l) => [l.at - seconds / 2, l.at - inside, l.at - seconds + inside]).map((f) => Math.min(Math.max(f, edge), last)).filter((f) => f >= edge - 1e-6) : Array.from({ length: Math.max(0, Math.floor((last - edge + 1e-6) / step) + 1) }, (_, n) => edge + n * step);
  const room = item.seconds / 12, crowd = (a: number, b: number) => (sparse ? Math.max(0, ...used.spans.map(([x, y]) => 1 - Math.max(0, a - y, x - b) / room)) : 0); // the shots of a long clip come from all over it
  for (const [n, from] of places.entries()) {
    const to = from + seconds;
    if (used.spans.some(([a, b]) => from < b + GAP && to > a - GAP)) continue;
    let ls = item.looks.filter((l) => l.at >= from && l.at <= to);
    if (!ls.length) ls = [...item.looks].sort((a, b) => Math.abs(a.at - (from + to) / 2) - Math.abs(b.at - (from + to) / 2)).slice(0, 1);
    if (!ls.length) return null;
    if (ls.some(black)) continue;
    // In a short clip a shot in the middle would spoil the room for a second one: that costs.
    const a = Math.max(...walls.filter((x) => x <= from + 1e-6)) + GAP, b = Math.min(...walls.filter((x) => x >= to - 1e-6)) - GAP, all = holds(a, b);
    const lost = all > 1 ? (all - 1 - holds(a, from - GAP) - holds(to + GAP, b)) / all : 0;
    const w = worth(ls) + 0.06 * noise(seed, item.id, n + 1) - 0.5 * lost - 0.2 * crowd(from, to);
    if (!best || w > best.worth) best = { from, worth: w, across: mean(ls.map((l) => l.across)), down: mean(ls.map((l) => l.down)) };
  }
  return best;
}

// The moments of one clip that follow each other go forward in time. Shots of other lengths move a little for it; where that would show black they stay.
function forward(out: (Moment & { item: Item })[], long: number[]): void {
  for (let a = 0, b = 1; a < out.length; a = b++) {
    const { item } = out[a];
    while (b < out.length && out[b].item === item) b++;
    const run = out.slice(a, b), from = run.map((m) => m.from).sort((x, y) => x - y), end = item.seconds - edgeOf(item.seconds);
    if (item.kind === "photo" || run.every((m, i) => m.from === from[i])) continue;
    const after = (i: number) => long.slice(a + i, b).reduce((x, y) => x + y + GAP, -GAP); // what this shot and the rest of the run need
    for (let i = 0; i < run.length; i++) from[i] = Math.min(i ? Math.max(from[i], from[i - 1] + long[a + i - 1] + GAP) : from[i], end - after(i));
    const wide = item.seconds / Math.max(1, item.looks.length) > 1 ? 1 : 0, seen = from.map((f, i) => item.looks.filter((l) => l.at >= f - wide && l.at <= f + long[a + i] + wide));
    if (from[0] < edgeOf(item.seconds) - 1e-6 || seen.some((ls) => !ls.length || ls.some(black))) continue;
    seen.forEach((ls, i) => { out[a + i] = { ...run[i], from: from[i], across: mean(ls.map((l) => l.across)), down: mean(ls.map((l) => l.down)) }; });
  }
}

// Fills one way of cutting, or says it can't. The opening and the ending are chosen first, so they get the best; then
// every clip comes once before any comes twice (after that a good moment beats a fair turn), and never the same one twice running (when there is another).
// inTurn: the clips come in the order they were given, and so do the moments of one clip.
function fill(items: Item[], beats: number[], beat: number, seed: number, inTurn = false, twice = false): (Moment & { item: Item })[] | null {
  const used = new Map<number, Used>(items.map((i) => [i.id, { times: 0, spans: [] }])), out: (Moment & { item: Item })[] = [];
  const turnOf = (n: number) => items[Math.floor((n * items.length) / beats.length)];
  const order = [0, ...(beats.length > 2 ? [beats.length - 1] : []), ...beats.keys()].filter((n, i, all) => all.indexOf(n) === i);
  for (const n of order) {
    const seconds = beats[n] * beat, beside = items.length > 1 ? [out[n - 1]?.item.id, out[n + 1]?.item.id] : [];
    const all = (inTurn ? [turnOf(n)] : items.filter((i) => !beside.includes(i.id))).flatMap((item) => { const calm = n > 0 && n === beats.length - 1, m = moment(item, seconds, used.get(item.id)!, seed, calm) ?? (twice ? moment(item, seconds, { times: 0, spans: [] }, seed + n, calm) : null); return m ? [{ ...m, item }] : []; });
    const turn = (m: Moment & { item: Item }) => { const t = used.get(m.item.id)!.times; return t ? m.worth - 0.15 * t : 10 + m.worth; };
    all.sort((a, b) => turn(b) - turn(a));
    if (!all[0]) return null;
    out[n] = all[0];
    const u = used.get(all[0].item.id)!;
    u.times++; u.spans.push([all[0].from, all[0].from + seconds]);
  }
  if (inTurn) forward(out, beats.map((b) => b * beat));
  return out;
}

// The best moment of a clip that the film doesn't show yet, for one shot that is changed by hand.
export const bestMoment = (item: Item, seconds: number, taken: Span[], seed: number) => moment(item, seconds, { times: item.kind === "photo" ? 0 : taken.length, spans: taken }, seed, false);

// In the person's order: with more clips than shots the best ones, still in that order; a clip with nothing to show for so long stays out.
function best(items: Item[], most: number, seconds: number): Item[] {
  const can = items.flatMap((i) => { const m = moment(i, seconds, { times: 0, spans: [] }, 1, false); return m ? [{ i, worth: m.worth }] : []; });
  return [...can].sort((a, b) => b.worth - a.worth).slice(0, most).map((x) => x.i).sort((a, b) => items.indexOf(a) - items.indexOf(b));
}
// Are the clips one after the other as they were picked?
export const inOrder = (p: Plan, ids: number[]) => p.shots.every((s, n) => !n || ids.indexOf(s.item) >= ids.indexOf(p.shots[n - 1].item));

// How many beats a film to the person's own song has: whole bars.
export const beatsFor = (seconds: number, bpm: number) => Math.max(4, Math.floor((seconds * bpm) / 240 + 0.02) * 4);
export type Ask = { style: StyleId; seconds?: number; fps?: number; seed?: number; inTurn?: boolean; pace?: -1 | 0 | 1; least?: number; bpm?: number; lay?: number }; // bpm: of the person's own song. lay: how long somebody speaks in one go before another clip is laid over it

// null: there isn't enough to fill even 3.75 seconds. seconds: the longest film wanted; least: what a voice-over needs.
// With few clips a short film at the style's own speed is better than a long one that drags; only when none fits may it drag.
export function makePlan(items: Item[], o: Ask): Plan | null {
  const { fps = 30, seed = 1 } = o, { block } = STYLES[o.style], bpm = o.bpm ?? STYLES[o.style].bpm, ways = o.pace ? [o.pace > 0 ? [2] : [8, 4, 4], ...STYLES[o.style].ways] : STYLES[o.style].ways, beat = 60 / bpm, { keep } = withoutTwins(items);
  const beatsIn = (long: number) => (o.bpm ? beatsFor(long, o.bpm) : (block * long) / 15);
  if (o.style === "talk") { const t = talkPlan(items, o); if (t) return t; }
  if (!keep.length) return null;
  const lively = STYLES[o.style].slow, least = o.least ?? 0, longest = o.seconds ?? 15;
  // In turn: the style's own speed; slower; for a voice-over moments may come twice, so that it is not cut off; whatever there is.
  const tries = [...(o.pace === -1 ? [] : [{ slow: lively, from: Math.max(7.5, least) }]), { slow: Infinity, from: least }, ...(least ? [{ slow: 5, from: least, twice: true }, { slow: Infinity, from: 0 }] : [])] as { slow: number; from: number; twice?: boolean }[];
  for (const { slow, from, twice } of tries) for (const long of twice ? [...LONG].reverse() : LONG) if (long <= longest && long >= from && (!o.bpm || !from || beatsIn(long) * beat >= least)) for (const beats of waysOf(ways, beatsIn(long), keep.length)) {
    if (long / beats.length > slow) continue;
    const some = o.inTurn ? best(keep, beats.length, beat * Math.min(...beats)) : keep, got = some.length ? fill(some, beats, beat, seed, o.inTurn, twice) : null;
    if (!got) continue;
    const frame = (b: number) => Math.round(b * beat * fps), frames = frame(beatsIn(long));
    let at = 0;
    const shots = got.map((g, n): Shot => {
      const start = frame(at), photo = g.item.kind === "photo";
      at += beats[n];
      return { item: g.item.id, from: g.from, start, frames: frame(at) - start, across: g.across, down: g.down, drift: photo ? (["in", "left", "out", "right"] as const)[(n + seed) % 4] : "in" };
    });
    return { fps, bpm, frames, seconds: frames / fps, shots };
  }
  return o.inTurn ? makePlan(items, { ...o, inTurn: false }) : null; // a film in another order is better than none; make.ts says so
}

const CLOSER = 1.14, BREATH = 0.1, LONGEST = 7, OVER = 2.4; // zoom of every second shot; seconds
// Much more is said than fits: the film takes one part of it, another version the next part. A part begins after the longest pause near its place.
export function partOf(items: Item[], seconds: number, seed: number): { item: number; from: number; parts: number } | null {
  const all = items.flatMap((i) => (i.speech ?? []).map(([a, b], n, s) => ({ item: i.id, a, long: b - a, pause: n ? a - s[n - 1][1] : 9 })));
  const total = all.reduce((t, x) => t + x.long, 0), parts = Math.floor(total / seconds);
  if (parts < 2) return null;
  const want = ((seed - 1) % parts) * seconds, near = seconds / 4;
  let said = 0;
  const when = all.map((x) => { const at = said; said += x.long; return { ...x, at }; }), open = when.filter((x) => Math.abs(x.at - want) <= near && total - x.at >= seconds * 0.9);
  const first = want ? open.sort((x, y) => y.pause - x.pause || Math.abs(x.at - want) - Math.abs(y.at - want))[0] : when[0];
  if (first) return { item: first.item, from: first.a, parts };
  const inside = when.filter((x) => x.at <= want).pop()!; // somebody speaks without a pause: then it begins in the middle
  return { item: inside.item, from: inside.a + want - inside.at, parts };
}
// Somebody speaks: what is said stays in its order, the pauses go. Every second shot is a little closer, so a jump looks
// meant. Photos and silent clips are laid over the middle of long stretches, while the voice goes on.
export function talkPlan(items: Item[], o: Ask): Plan | null {
  const { fps = 30, seconds = 15 } = o, bpm = o.bpm ?? STYLES.talk.bpm, shots: Shot[] = [], over = items.filter((i) => !i.speech?.length && i.looks.length);
  const part = partOf(items, seconds, o.seed ?? 1), begin = part ? items.findIndex((i) => i.id === part.item) : 0;
  let at = 0, close = false, next = 0;
  const put = (s: Omit<Shot, "start" | "frames" | "drift">, long: number, drift: Drift = "in") => { const frames = Math.min(Math.round(long * fps), Math.round(seconds * fps) - at); if (frames >= 6) { shots.push({ ...s, start: at, frames, drift }); at += frames; } };
  for (const [nth, i] of items.entries()) for (const [start, b] of i.speech ?? []) {
    if (part && (nth < begin || (nth === begin && b <= part.from))) continue;
    const a = part && nth === begin ? Math.max(start, part.from) : start;
    const from = Math.max(0, a - BREATH), to = Math.min(i.seconds, b + BREATH), parts = Math.max(1, Math.ceil((to - from) / LONGEST)), long = (to - from) / parts;
    for (let n = 0; n < parts; n++) {
      const t = from + n * long, near = [...i.looks].sort((x, y) => Math.abs(x.at - t) - Math.abs(y.at - t))[0], see = (when: number) => ({ item: i.id, from: when, across: near?.across ?? 0.5, down: near?.down ?? 0.5, ...(close ? { zoom: CLOSER } : {}) });
      const lay = long >= (o.lay ?? OVER * 2) && (!o.lay || at > 0) ? over[next] : undefined, most = Math.min(OVER, long * 0.6), free = lay?.kind === "video" ? Math.min(most, lay.seconds) : most; // with lay the film begins with the face
      if (lay && free > 1) {
        const before = (long - free) * 0.45, l = lay.looks.reduce((x, y) => (score(y) > score(x) ? y : x)), start = Math.min(Math.max(0, l.at - free / 2), Math.max(0, lay.seconds - free));
        put(see(t), before);
        put({ item: lay.id, from: lay.kind === "video" ? start : 0, across: l.across, down: l.down, voice: { item: i.id, from: t + before } }, free, next % 2 ? "left" : "in");
        put(see(t + before + free), long - before - free);
        next++;
      } else put(see(t), long);
      close = !close;
    }
  }
  return at >= 2 * fps ? { fps, bpm, frames: at, seconds: at / fps, shots } : null;
}
