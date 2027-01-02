// What the app remembers on this device between films: the last choices, words that end every film, and how fine the picture is.
import { useStored } from "#src/lib/stored.ts";
import { LOOK_IDS } from "#src/edit/looks.ts";
import { JOIN_IDS, LENGTHS, STYLE_IDS } from "#src/edit/styles.ts";
import { WANTS, type Wants } from "#src/edit/wants.ts";

export type Kept = { remember: boolean; end: string; quick: boolean; last: Partial<Wants> };
export const FRESH: Kept = { remember: true, end: "", quick: false, last: {} };
// Each choice that is remembered, with what it may be. Words, cards and the voice-over belong to one film and are not kept.
const MAY: Partial<Record<keyof Wants, readonly unknown[]>> = {
  style: STYLE_IDS, look: LOOK_IDS, join: ["style", ...JOIN_IDS], shape: ["upright", "square", "wide"], seconds: LENGTHS, sound: ["music", "both", "clips"], speaker: ["her", "him", "robot"], effects: [true, false], loud: [-1, 0, 1], steady: [true, false], clean: [true, false],
};
export const worth = (w: Partial<Wants>): Partial<Wants> => Object.fromEntries(Object.entries(MAY).filter(([k, ok]) => ok.includes(w[k as keyof Wants])).map(([k]) => [k, w[k as keyof Wants]]));
export const revive = (raw: unknown): Kept => {
  const r = (raw && typeof raw === "object" ? raw : {}) as Partial<Kept>;
  return { remember: r.remember !== false, end: typeof r.end === "string" ? r.end.slice(0, 60) : "", quick: r.quick === true, last: worth(r.last && typeof r.last === "object" ? r.last : {}) };
};
// What a new film starts with.
export const startOf = (k: Kept): Wants => ({ ...WANTS, ...(k.remember ? k.last : {}), end: k.end });
export const useSettings = () => useStored("ghost-auto-edit:settings", revive);
