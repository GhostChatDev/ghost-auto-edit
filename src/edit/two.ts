// Two clips in one picture: side by side, one in the corner, or one behind a person filmed before a green screen.
// Sums only. Tests: tests/edit-two.test.ts
import type { Item, Plan } from "./plan.ts";
import { crop, type Box } from "./frame.ts";

export type How = "side" | "corner" | "behind";
export type Place = "top left" | "top right" | "bottom left" | "bottom right";
export const HOWS: Record<How, string> = { side: "Side by side", corner: "In the corner", behind: "Green screen" };
export const HOW_IDS = Object.keys(HOWS) as How[], PLACES: Place[] = ["top left", "top right", "bottom left", "bottom right"];
// The second clip of a shot. The shot's own clip is the one that is heard. small: it is the own clip that sits in the corner.
// lift: no face was looked for in the own clip, and a head is in the upper part: a low room shows that.
export type Two = { item: number; from: number; how: How; across: number; down: number; place?: Place; small?: true; lift?: true };
// For a whole film, clips counted from 1. clip: only with this one, 0: with every other.
export type Pair = { how: How; with: number; clip: number; place?: Place };

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
// The same second of both clips when the second one has it: two cameras, or somebody watching, stay together.
export const along = (i: Item, from: number, long: number) => (i.kind === "photo" ? 0 : from + long <= i.seconds ? from : Math.max(0, i.seconds - long));
export function second(i: Item, how: How, from: number, long: number, place?: Place, small = false, own?: Item): Two {
  const at = along(i, from, long), l = i.looks.length ? i.looks.reduce((a, b) => (Math.abs(b.at - at - long / 2) < Math.abs(a.at - at - long / 2) ? b : a)) : { across: 0.5, down: 0.5 };
  return { item: i.id, from: at, how, across: l.across, down: how !== "behind" && !i.people ? headed(l.down) : l.down, ...(own && !own.people && (small || how === "side") ? { lift: true as const } : {}), ...(how === "corner" && place ? { place } : {}), ...(how === "corner" && small ? { small: true as const } : {}) };
}
export const headed = (down: number) => Math.min(down, 0.4);
export const noScreen = (i: Item) => i.looks.length > 0 && !i.screen; // a clip that wasn't looked at yet may have one

// Who is cut into shots and who comes along. Where only the second clip speaks, that one is cut and the others are seen with it.
export type Cast = { mine: Item[]; others: Item[]; how: How; place?: Place; small: boolean };
export function cast(items: Item[], pair: Pair | null | undefined, out: number[]): Cast | string | null {
  if (!pair) return null;
  const other = items[pair.with - 1], rest = items.filter((i, n) => i !== other && !out.includes(n + 1)), mains = pair.clip ? rest.filter((i) => i === items[pair.clip - 1]) : rest;
  if (!other) return `There is no clip ${pair.with} to show with the others; you picked ${items.length}.`;
  if (!mains.length) return "Two clips in one picture need two clips.";
  if (pair.how === "behind" && mains.every(noScreen)) return `${pair.clip ? `Clip ${pair.clip} has no` : "None of your clips has a"} green or blue screen behind the person, so clip ${pair.with} couldn't go behind. Side by side works with every clip.`;
  if (pair.how !== "behind" && other.speech?.length && !mains.some((i) => i.speech?.length)) return { mine: [other], others: mains, how: pair.how, place: pair.place, small: pair.how === "corner" };
  return { mine: rest, others: [other], how: pair.how, place: pair.place, small: false };
}
export function paired(p: Plan, items: Item[], c: Cast, only = 0): Plan {
  return { ...p, shots: p.shots.map((s, n) => {
    const own = items.find((i) => i.id === s.item), other = c.others[n % c.others.length];
    if (!own || (only && c.mine.length > 1 && own !== items[only - 1]) || other === own || (c.how === "behind" && noScreen(own))) return s;
    return { ...s, two: second(other, c.how, s.from, s.frames / p.fps, c.place, c.small, own) };
  }) };
}

// Where both pictures stand on the canvas. back is drawn first. talks: captions are on, the corner stays above them.
export type Rooms = { own: Box; other: Box; line?: Box; round: number };
export function rooms(w: number, h: number, t: Two, other: [number, number], own: [number, number], focus: number, talks: boolean): Rooms {
  const all = { x: 0, y: 0, w, h }, unit = Math.min(w, h), tall = h > w;
  if (t.how === "behind") { // from head to foot, never cut to the width: beside the person only the screen is missing
    const wide = Math.min(w, Math.round((h * own[0]) / own[1]));
    return { own: { x: Math.round((w - wide) / 2), y: 0, w: wide, h }, other: all, round: 0 };
  }
  if (t.how === "side") {
    const half = Math.round((tall ? h : w) / 2), thin = Math.max(2, Math.round(unit * 0.008));
    return tall ? { own: { x: 0, y: 0, w, h: half }, other: { x: 0, y: half, w, h: h - half }, line: { x: 0, y: half - thin / 2, w, h: thin }, round: 0 }
      : { own: { x: 0, y: 0, w: half, h }, other: { x: half, y: 0, w: w - half, h }, line: { x: half - thin / 2, y: 0, w: thin, h }, round: 0 };
  }
  const [pw, ph] = t.small ? own : other, shape = clamp(pw / ph, 0.75, 1.6), cw = Math.round(unit * (shape >= 1 ? 0.44 : 0.36)), ch = Math.round(cw / shape), side = Math.round(unit * 0.05);
  // Without a wish: on the side where the big picture has less to show.
  const place = t.place ?? (focus > 0.5 ? "top left" : "top right"), most = tall ? (talks ? 0.59 : 0.8) : talks ? 0.72 : 0.95;
  const box = { x: place.endsWith("left") ? side : w - side - cw, y: place.startsWith("top") ? Math.round(tall ? h * 0.11 : side) : Math.round(h * most) - ch, w: cw, h: ch };
  return { ...(t.small ? { own: box, other: all } : { own: all, other: box }), round: Math.round(unit * 0.035) };
}
export const fill = (t: Two, pw: number, ph: number, b: Box) => crop(pw, ph, b.w, b.h, t.across, t.down);
