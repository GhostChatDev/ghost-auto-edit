// What the app remembers on this device between films: everything a person wants the same in each of them.
import { useStored } from "#src/lib/stored.ts";
import { LOOK_IDS } from "#src/edit/looks.ts";
import { MARK_PLACES, type MarkPlace } from "#src/edit/mark.ts";
import { JOIN_IDS, LENGTHS, STYLE_IDS } from "#src/edit/styles.ts";
import { WANTS, type Wants } from "#src/edit/wants.ts";

// mark, logo: a name and a small picture in the corner of every film. post: words that go along when a film is shared. file: how saved films are called.
export type Kept = { remember: boolean; end: string; quick: boolean; last: Partial<Wants>; fps: 24 | 30 | 60; captions: boolean; mark: string; logo: string; markAt: MarkPlace; post: string; file: string; ring: boolean; groq: boolean; key: string };
export const FRESH: Kept = { remember: true, end: "", quick: false, last: {}, fps: 30, captions: false, mark: "", logo: "", markAt: "top right", post: "", file: "", ring: false, groq: false, key: "" };
// A page inside claude.ai may ask no other address, so there is no Groq there.
export const groqMay = typeof __GROQ__ === "undefined" || __GROQ__;
// Each choice that is remembered, with what it may be. Words, cards and the voice-over belong to one film and are not kept.
const MAY: Partial<Record<keyof Wants, readonly unknown[]>> = {
  style: STYLE_IDS, look: LOOK_IDS, join: ["style", ...JOIN_IDS], shape: ["upright", "square", "wide"], seconds: LENGTHS, sound: ["music", "both", "clips"], speaker: ["her", "him", "robot"], effects: [true, false], loud: [-1, 0, 1], steady: [true, false], clean: [true, false],
};
export const worth = (w: Partial<Wants>): Partial<Wants> => Object.fromEntries(Object.entries(MAY).filter(([k, ok]) => ok.includes(w[k as keyof Wants])).map(([k]) => [k, w[k as keyof Wants]]));
export const revive = (raw: unknown): Kept => {
  const r = (raw && typeof raw === "object" ? raw : {}) as Partial<Kept>, text = (k: "end" | "mark" | "post" | "file" | "key", most: number) => (typeof r[k] === "string" ? r[k].slice(0, most) : "");
  return {
    remember: r.remember !== false, end: text("end", 60), quick: r.quick === true, last: worth(r.last && typeof r.last === "object" ? r.last : {}), fps: r.fps === 24 || r.fps === 60 ? r.fps : 30, captions: r.captions === true,
    mark: text("mark", 30), logo: typeof r.logo === "string" && /^data:image\/(png|webp);base64,/.test(r.logo) ? r.logo : "", markAt: MARK_PLACES.includes(r.markAt as MarkPlace) ? r.markAt! : "top right", post: text("post", 300), file: text("file", 40), ring: r.ring === true, groq: r.groq === true, key: text("key", 200),
  };
};
// What a new film starts with.
export const startOf = (k: Kept): Wants => ({ ...WANTS, ...(k.remember ? k.last : {}), end: k.end, captions: k.captions });
export const fileName = (k: Kept, seed: number) => `${k.file.replace(/[\\/:*?"<>|\u0000-\u001f]/g, "").trim() || "auto-edit"}-${seed}.mp4`;
// What changes the film itself: when it is another than the film was made with, the film can be made again.
export const howOf = (k: Kept) => JSON.stringify([k.quick, k.mark.trim(), k.logo, k.mark.trim() || k.logo ? k.markAt : ""]);
export const useSettings = () => useStored("ghost-auto-edit:settings", revive);
