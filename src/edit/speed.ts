// How time runs inside a shot: slow, fast, a ramp, backwards, or standing still. Each is a curve that says which moment of
// the clip is seen when. Sums only. Tests: tests/edit-speed.test.ts
import type { Item, Plan } from "./plan.ts";

export type Speed = "slow" | "slower" | "fast" | "ramp" | "back" | "still";
export const SPEEDS: Record<Speed, { name: string; says: string }> = {
  slow: { name: "Slow", says: "Half as fast" }, slower: { name: "Very slow", says: "A third as fast" }, fast: { name: "Fast", says: "Twice as fast" },
  ramp: { name: "Ramp", says: "Rushes in, slow in the middle, rushes out" }, back: { name: "Backwards", says: "From its end to its start" }, still: { name: "Freeze", says: "One moment stands still" },
};
export const SPEED_IDS = Object.keys(SPEEDS) as Speed[];
// Seconds of the clip for each second of the film. The ramp is this on average: 2.2 at its ends, 0.4 in the middle.
const RATE: Record<Speed, number> = { slow: 0.5, slower: 1 / 3, fast: 2, ramp: 1.3, back: 1, still: 0 };
const SWING = 0.9;

// How many seconds of the clip a shot of this length shows.
export const uses = (long: number, s?: Speed): number => long * (s ? RATE[s] : 1);
// Which second of its part is seen t seconds into a shot.
export function whenIn(t: number, long: number, s?: Speed): number {
  if (!s) return t;
  if (s === "back") return Math.max(0, long - t);
  if (s === "ramp") return RATE.ramp * t + (SWING * long * Math.sin((2 * Math.PI * t) / long)) / (2 * Math.PI);
  return t * RATE[s];
}

// The same part of the clip at another speed: around the same middle. null: the clip is too short for it.
export function around(from: number, long: number, was: Speed | undefined, now: Speed | undefined, seconds: number): number | null {
  const need = uses(long, now);
  return need > seconds + 1e-6 ? null : Math.min(seconds - need, Math.max(0, from + uses(long, was) / 2 - need / 2));
}

// For a whole film. Slow motion is for every video; a ramp only for shots long enough to feel it. Where somebody speaks nothing changes.
export function paced(p: Plan, items: Item[], speed: Speed | ""): Plan {
  if (!speed) return p;
  return { ...p, shots: p.shots.map((s) => {
    const i = items.find((x) => x.id === s.item), long = s.frames / p.fps;
    if (i?.kind !== "video" || s.speed || s.voice || (speed === "ramp" && long < 0.8)) return s;
    const from = around(s.from, long, undefined, speed, i.seconds);
    return from === null ? s : { ...s, from, speed };
  }) };
}
