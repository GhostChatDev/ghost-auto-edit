// The little sounds under the cuts, made from numbers with the same sound code as the music. Which one comes where is
// read from the edit itself (cues), so a changed film has its sounds in the right places again.
import { type Stage } from "./music/band.mjs";
import { DRUMS } from "./music/instruments.mjs";
import { fall, filter, mix, mono, noise, put, random, room, shaped, stage, tone } from "./music/sound.mjs";
import type { Plan } from "./plan.ts";
import { COUNT, FIRST, type Placed } from "./cards.ts";
import { joinAt, STYLES, type Join, type StyleId } from "./styles.ts";

export type Sound = "whoosh" | "soft" | "hit" | "pop" | "rise" | "click" | "shine";
export type Cue = { at: number; sound: Sound; vol: number };

const MAKE: Record<Sound, (r: () => number) => Float64Array> = {
  whoosh: (r) => filter(shaped(noise(0.42, r), { attack: 0.2, decay: 0.05, hold: 0.9, release: 0.17 }), "band", (t) => 500 + 5200 * Math.sin((Math.min(t, 0.42) / 0.42) * Math.PI) ** 2, 1.1),
  soft: (r) => filter(shaped(noise(0.9, r), { attack: 0.4, decay: 0.05, hold: 0.8, release: 0.42 }), "band", (t) => 300 + 900 * Math.sin((Math.min(t, 0.9) / 0.9) * Math.PI), 0.8),
  hit: (r) => mix([fall(tone(0.7, (t) => 44 + 90 * Math.exp(-t * 26)), 6), 1], [fall(filter(noise(0.35, r), "low", 2400), 15), 0.5], [DRUMS.crash(r), 0.1]),
  pop: () => fall(tone(0.09, (t) => 420 + 700 * Math.exp(-t * 60)), 42),
  rise: (r) => shaped(mix([filter(noise(1.1, r), "band", (t) => 400 + 5000 * (t / 1.1) ** 2, 1.4), 0.7], [tone(1.1, (t) => 180 + 420 * (t / 1.1) ** 2, { shape: "saw" }), 0.1]), { attack: 1.02, decay: 0.01, hold: 1, release: 0.05 }),
  click: (r) => mix([fall(filter(noise(0.03, r), "high", 2500), 130), 0.9], [fall(filter(noise(0.04, r), "high", 1800), 110), 0.7, 0.07]), // a camera's shutter: open, shut
  shine: () => mix(...[0, 4, 7, 12].map((n, i): [Float64Array, number, number] => [fall(tone(0.9, 1318 * 2 ** (n / 12)), 5), 0.28, i * 0.06])),
};

// Where a sound belongs. Few and quiet: one that is noticed every time is one too many.
export function cues(p: Plan, o: { style: StyleId; words?: string; end?: string; endAt?: number; photos?: Set<number>; join?: Join | "style"; cards?: Placed[]; confetti?: boolean }): Cue[] {
  const s = STYLES[o.style], out: Cue[] = [], beat = 60 / p.bpm;
  let last = -9;
  for (const [n, shot] of p.shots.entries()) {
    if (shot.punch) out.push({ at: shot.start / p.fps + shot.punch[0] - 0.1, sound: "whoosh", vol: 0.13 });
    const at = shot.start / p.fps, join = joinAt(p, n, o.style, o.join), loud = n > 0 && join !== s.join && o.join !== "cut"; // a new part of the film is always heard
    if (!n || (o.style === "talk" && !loud)) { if (shot.voice) out.push({ at: at - 0.1, sound: "pop", vol: 0.25 }); continue; }
    if (at - last < beat * (loud ? 2 : 4) - 0.01) continue; // at most one a bar
    last = at;
    const kind: Sound = join === "melt" || join === "glow" ? "soft" : join === "flash" ? "hit" : "whoosh";
    if (kind === "hit") out.push({ at, sound: "hit", vol: 0.3 });
    else if (o.photos?.has(shot.item) && join === "cut") out.push({ at: at - 0.02, sound: "click", vol: 0.22 });
    else out.push({ at: at - (kind === "soft" ? 0.45 : 0.21), sound: kind, vol: kind === "soft" ? 0.16 : 0.24 }); // its loudest moment is on the cut
  }
  for (const { card, at } of o.cards ?? []) {
    if (card.kind === "count") { for (let i = 0; i < FIRST(card); i++) out.push({ at: at + i * COUNT, sound: "pop", vol: 0.3 }); out.push({ at: at + FIRST(card) * COUNT, sound: "hit", vol: 0.34 }); }
    else if (card.kind === "points") { for (let i = 0; i < (card.items?.length ?? 0); i++) out.push({ at: at + 0.3 + i * 0.24, sound: "pop", vol: 0.16 }); }
    else if (card.kind === "number") out.push({ at, sound: "rise", vol: 0.12 }, { at: at + 1.15, sound: "shine", vol: 0.24 });
    else out.push({ at: at + 0.04, sound: card.kind === "price" ? "shine" : "pop", vol: card.kind === "price" ? 0.26 : 0.2 });
  }
  if (o.confetti && o.endAt !== undefined) out.push({ at: o.endAt + 0.1, sound: "shine", vol: 0.24 });
  if (o.words?.trim()) out.push({ at: 0.08, sound: s.join === "melt" ? "shine" : "hit", vol: s.join === "melt" ? 0.18 : 0.3 });
  if (o.end?.trim() && o.endAt !== undefined) { if (o.endAt > 1.2 && s.join !== "melt" && o.style !== "talk") out.push({ at: o.endAt - 1.08, sound: "rise", vol: 0.16 }); out.push({ at: o.endAt, sound: s.join === "melt" || o.style === "product" ? "shine" : "hit", vol: 0.3 }); }
  return out.map((c) => ({ ...c, at: Math.max(0, c.at) })).sort((a, b) => a.at - b.at);
}

export function effects(list: Cue[], seconds: number, seed = 1): Stage {
  const st = stage(seconds), r = random(seed + 5), made = new Map<Sound, Float64Array>();
  for (const c of list) { const x = made.get(c.sound) ?? mono(MAKE[c.sound](r), { peak: 1 }).L; made.set(c.sound, x); put(st, x, c.at, c.vol, (r() - 0.5) * 0.4); }
  if (list.length) room(st, { size: 0.4, vol: 0.12 });
  return st;
}
