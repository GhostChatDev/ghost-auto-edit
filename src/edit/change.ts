// Exact changes to a film that is there already, shot by shot. Shots and clips are counted from 1, as people do. Every
// change gives a new cut list, or says in plain words why it can't be. Sums only. Tests: tests/edit-change.test.ts
import { bestMoment, type Item, type Plan, type Shot, type Span } from "./plan.ts";
import { along, noScreen, second, type How, type Place } from "./two.ts";
import { around, SPEEDS, uses, type Speed } from "./speed.ts";

export type Change =
  | { do: "out"; shot: number } | { do: "swap"; shot: number; with: number } | { do: "move"; shot: number; to: number }
  | { do: "length"; shot: number; seconds?: number; by?: number } // seconds: as long as this; by: this much longer, or shorter
  | { do: "moment"; shot: number } | { do: "from"; shot: number; from: number }
  | { do: "clip"; shot: number; clip: number; from?: number } | { do: "zoom"; shot: number; zoom: number }
  | { do: "speed"; shot: number; speed: Speed | "normal" } | { do: "steady"; shot: number; on?: boolean }
  | { do: "pair"; shot: number; clip: number; how: How; place?: Place; from?: number } | { do: "single"; shot: number } // a second clip in the same picture
  | { do: "open"; clip: number } | { do: "close"; clip: number };

export const byShot = (c: Change): boolean => "shot" in c; // it names a shot of the film as it is seen: in a film cut anew that number is another shot
const SHORTEST = 0.35;
// Puts the shots one after the other again. On the beat where the film was on it: each keeps its number of beats.
function laid(p: Plan, shots: (Omit<Shot, "start" | "frames"> & { long: number })[], beats: boolean): Plan {
  const beat = 60 / p.bpm;
  let at = 0;
  const out = shots.map(({ long, ...s }): Shot => { const a = at; at += beats ? Math.max(1, Math.round(long / beat)) * beat : Math.max(SHORTEST, long); const start = Math.round(a * p.fps); return { ...s, start, frames: Math.round(at * p.fps) - start }; });
  const frames = Math.round(at * p.fps);
  return { ...p, shots: out, frames, seconds: frames / p.fps, hand: true };
}
const onBeat = (p: Plan) => { const beat = (60 / p.bpm) * p.fps; return p.shots.every((s) => Math.abs(s.start / beat - Math.round(s.start / beat)) * beat <= 0.6); };
const place = (i: Item, t: number) => i.looks.length ? i.looks.reduce((a, b) => (Math.abs(b.at - t) < Math.abs(a.at - t) ? b : a)) : { across: 0.5, down: 0.5 };
export const clock = (s: number) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, "0")}`;

// clips: the items in the order they were picked; clip 1 is the first.
export function change(p: Plan, clips: Item[], c: Change, seed = 1): Plan | string {
  const list = p.shots.map((s) => ({ ...s, long: s.frames / p.fps })), beats = onBeat(p);
  // The second clip goes along: in step with the first where it was, and never past its own end.
  const done = () => laid(p, list.map((x) => { const t = x.two, was = p.shots.find((o) => o.two && o.two === t), i = t && clips.find((c) => c.id === t.item); return t && was && i ? { ...x, two: { ...t, from: along(i, Math.abs(was.from - t.from) < 0.01 ? x.from : t.from, x.long) } } : x; }), beats);
  const item = (id: number) => clips.find((i) => i.id === id)!, noShot = (n: number) => `There is no shot ${n}; the film has ${list.length}.`, noClip = (n: number) => `There is no clip ${n}; you picked ${clips.length}.`;
  const taken = (id: number, but: number): Span[] => list.flatMap((s, n) => (s.item === id && n !== but ? [[s.from, s.from + uses(s.long, s.speed)] as Span] : []));
  // This clip into that shot: from a given second, or its best moment that isn't in the film yet.
  const put = (n: number, i: Item, from?: number): string | null => {
    const s = list[n], need = uses(s.long, i.kind === "photo" ? undefined : s.speed);
    if (i.kind === "video" && i.seconds < need) return `Clip ${clips.indexOf(i) + 1} is only ${clock(i.seconds)} long, too short for shot ${n + 1}.`;
    const m = from === undefined ? bestMoment(i, Math.max(need, SHORTEST), taken(i.id, n), seed) ?? bestMoment(i, Math.max(need, SHORTEST), [], seed) : null, at = i.kind === "photo" ? 0 : Math.min(i.seconds - need, Math.max(0, from ?? m?.from ?? 0)), look = m ?? place(i, at + need / 2);
    list[n] = { ...s, item: i.id, from: at, across: look.across, down: look.down, drift: i.kind === "photo" ? (["in", "left", "out", "right"] as const)[(n + seed) % 4] : "in" };
    if (!s.voice) delete list[n].voice;
    if (s.two && (s.two.item === i.id || (s.two.how === "behind" && noScreen(i)))) delete list[n].two;
    delete list[n].punch; // it was for a word of the moment before
    if (i.kind === "photo") delete list[n].speed;
    return null;
  };
  if (c.do === "open" || c.do === "close") {
    const i = clips[c.clip - 1], n = c.do === "open" ? 0 : list.length - 1;
    if (!i) return noClip(c.clip);
    const there = list.findIndex((s) => s.item === i.id);
    if (list[n].item === i.id) return p;
    if (there >= 0) { const [s] = list.splice(there, 1); list.splice(c.do === "open" ? 0 : list.length, 0, s); return done(); }
    return put(n, i) ?? done();
  }
  const n = c.shot - 1, s = list[n];
  if (!s) return noShot(c.shot);
  if (c.do === "out") { if (list.length < 2) return "This is the only shot; a film needs one."; list.splice(n, 1); return done(); }
  if (c.do === "swap") { const m = c.with - 1; if (!list[m]) return noShot(c.with); [list[n], list[m]] = [list[m], list[n]]; return done(); }
  if (c.do === "move") { const to = Math.min(list.length, Math.max(1, c.to)) - 1; list.splice(n, 1); list.splice(to, 0, s); return done(); }
  if (c.do === "zoom") { s.zoom = Math.min(3, Math.max(1, c.zoom)); return done(); }
  if (c.do === "steady") { s.steady = c.on ?? true; return done(); }
  const i = item(s.item);
  if (c.do === "single") { delete s.two; return done(); }
  if (c.do === "pair") {
    const other = clips[c.clip - 1];
    if (!other) return noClip(c.clip);
    if (other === i) return `Shot ${c.shot} shows clip ${c.clip} already. Pick another clip for the second picture.`;
    if (c.how === "behind" && noScreen(i)) return `Shot ${c.shot} has no green or blue screen behind the person, so clip ${c.clip} can't go behind. Side by side works with every clip.`;
    s.two = second(other, c.how, c.from ?? s.from, s.long, c.place, false, i);
    return done();
  }
  if (c.do === "speed") {
    const now = c.speed === "normal" ? undefined : c.speed;
    if (i.kind === "photo") return now ? `Shot ${c.shot} is a photo; it doesn't move, so it has no speed.` : p;
    const from = around(s.from, s.long, s.speed, now, i.seconds);
    if (from === null) return `The clip of shot ${c.shot} is too short for that: ${SPEEDS[now ?? "back"].name.toLowerCase()} needs ${clock(uses(s.long, now))} of it, and it has ${clock(i.seconds)}.`;
    s.from = from;
    if (now) s.speed = now; else delete s.speed;
    return done();
  }
  if (c.do === "length") {
    const beat = 60 / p.bpm, want = c.seconds ?? s.long + (c.by ?? 0), long = beats ? Math.max(1, Math.round(want / beat)) * beat : Math.max(SHORTEST, want);
    if (i.kind === "video" && uses(long, s.speed) > i.seconds) return `Shot ${c.shot} can't be that long: its clip has only ${clock(i.seconds)}.`;
    s.long = long;
    if (i.kind === "video") s.from = Math.min(s.from, i.seconds - uses(long, s.speed));
    return done();
  }
  if (c.do === "from") { if (i.kind === "photo") return `Shot ${c.shot} is a photo; it has no other moment.`; if (c.from >= i.seconds) return `The clip of shot ${c.shot} ends at ${clock(i.seconds)}.`; return put(n, i, c.from) ?? done(); }
  if (c.do === "moment") { if (i.kind === "photo") return `Shot ${c.shot} is a photo; it has no other moment.`; const m = bestMoment(i, Math.max(uses(s.long, s.speed), SHORTEST), [...taken(i.id, n), [s.from, s.from + uses(s.long, s.speed)]], seed); return m ? put(n, i, m.from) ?? done() : `The clip of shot ${c.shot} has no other free moment that long.`; }
  const other = clips[c.clip - 1];
  return other ? put(n, other, c.from) ?? done() : noClip(c.clip);
}

// Several changes said at once: every shot number is the one the person sees now, before any of them is made.
// now: where each of those shots is afterwards, 0 when it went out, a number no shot had stays; the cards go along with it.
export function changeAll(p: Plan, clips: Item[], all: Change[], seed = 1): { plan: Plan; notes: string[]; now: (shot: number) => number } {
  const notes: string[] = [], tagged = p.shots.map((s, i) => ({ ...s, was: i + 1 })); // the tag goes along with its shot
  let plan: Plan = { ...p, shots: tagged };
  const now = (n: number) => (plan.shots as typeof tagged).findIndex((s) => s.was === n) + 1, gone = (n: number) => n >= 1 && n <= p.shots.length && !now(n);
  for (const c of [...all.filter((x) => x.do === "out"), ...all.filter((x) => x.do !== "out")]) {
    const shots = c.do === "open" || c.do === "close" ? [] : c.do === "swap" ? [c.shot, c.with] : [c.shot], lost = shots.find(gone);
    if (lost) { if (c.do !== "out") notes.push(`Shot ${lost} goes out, so nothing else was done with it.`); continue; }
    const at = (n: number) => now(n) || n, got = change(plan, clips, c.do === "open" || c.do === "close" ? c : c.do === "swap" ? { ...c, shot: at(c.shot), with: at(c.with) } : { ...c, shot: at(c.shot) }, seed);
    if (typeof got === "string") notes.push(got); else plan = got;
  }
  const places = (plan.shots as typeof tagged).map((s) => s.was);
  if (all.every((c) => c.do === "open" || c.do === "close") && !p.hand) delete plan.hand; // the first and the last clip are kept in the wants
  return { plan: { ...plan, shots: (plan.shots as typeof tagged).map(({ was: _, ...s }) => s) }, notes, now: (shot) => (shot >= 1 && shot <= p.shots.length ? places.indexOf(shot) + 1 : shot) };
}

// A cut list written by hand, or by an AI through the studio: exactly these parts of these clips, one after the other.
export type Exact = { clip: number; seconds: number; from?: number; zoom?: number; across?: number; down?: number; speed?: Speed; steady?: boolean; two?: { clip: number; how: How; place?: Place; from?: number } };
export function exact(list: Exact[], clips: Item[], o: { bpm: number; fps?: number; seed?: number }): Plan | string {
  const fps = o.fps ?? 30, shots: Shot[] = [];
  let at = 0;
  for (const [n, e] of list.entries()) {
    const i = clips[e.clip - 1];
    if (!i) return `Shot ${n + 1}: there is no clip ${e.clip}; there are ${clips.length}.`;
    if (!(e.seconds >= 0.2 && e.seconds <= 60)) return `Shot ${n + 1}: seconds must be 0.2 to 60.`;
    if (i.kind === "photo" && e.speed) return `Shot ${n + 1} is a photo; it doesn't move, so it has no speed.`;
    const need = uses(e.seconds, e.speed);
    if (i.kind === "video" && (e.from ?? 0) + need > i.seconds + 0.05) return `Shot ${n + 1}: clip ${e.clip} ends at ${clock(i.seconds)}, and this needs it until ${clock((e.from ?? 0) + need)}.`;
    const other = e.two && clips[e.two.clip - 1];
    if (e.two && (!other || other === i)) return `Shot ${n + 1}: two.clip must be another clip, 1 to ${clips.length}.`;
    if (e.two?.how === "behind" && noScreen(i)) return `Shot ${n + 1}: clip ${e.clip} has no green or blue screen behind the person, so nothing can go behind it.`;
    const look = place(i, (e.from ?? 0) + need / 2), a = Math.round(at * fps);
    at += e.seconds;
    shots.push({ item: i.id, from: i.kind === "photo" ? 0 : Math.max(0, e.from ?? 0), start: a, frames: Math.round(at * fps) - a, across: e.across ?? look.across, down: e.down ?? look.down, drift: i.kind === "photo" ? (["in", "left", "out", "right"] as const)[(n + (o.seed ?? 1)) % 4] : "in", ...(e.zoom && e.zoom > 1 ? { zoom: Math.min(3, e.zoom) } : {}), ...(e.speed ? { speed: e.speed } : {}), ...(other ? { two: second(other, e.two!.how, e.two!.from ?? e.from ?? 0, e.seconds, e.two!.place, false, e.down === undefined ? i : undefined) } : {}), ...(e.steady === undefined ? {} : { steady: e.steady }) });
  }
  const frames = Math.round(at * fps);
  return !shots.length || frames < fps ? "The film must be at least one second long." : at > 180 ? "180 seconds is the longest." : { fps, bpm: o.bpm, frames, seconds: frames / fps, shots, hand: true };
}
