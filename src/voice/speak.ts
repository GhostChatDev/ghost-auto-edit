// A voice from numbers alone: no recording, no model, nothing to download. Same text, same wave.
// Written words (normal.ts) to sounds (say.ts, phones.ts), sounds to curves (timing.ts, tracks.ts), curves to a wave (wave.ts).
import { atRate, level } from "./level.ts";
import { spoken } from "./normal.ts";
import { phones } from "./phones.ts";
import type { Three } from "./sounds.ts";
import { lengths } from "./timing.ts";
import { curves } from "./tracks.ts";
import { type Way, wave } from "./wave.ts";

export type Kind = "her" | "him" | "robot";
export type Speech = { wave: Float64Array; rate: number; seconds: number; words: { at: number; to: number; text: string }[] };
export const MOST = 400; // letters

// How each speaker differs: height, throat, and how much higher the formants of a smaller head are.
export const WAYS: Record<Kind, Way & { scale: Three; pace: number }> = {
  her: { high: 196, open: 0.58, tilt: 0.35, air: 0.03, flat: false, size: 1.15, scale: [1.13, 1.16, 1.16], pace: 1 },
  him: { high: 108, open: 0.5, tilt: 0.25, air: 0.012, flat: false, size: 1, scale: [1, 1, 1], pace: 1 },
  robot: { high: 124, open: 0.42, tilt: 0.15, air: 0.004, flat: true, size: 1.04, scale: [1.04, 1.04, 1.04], pace: 0.95 },
};

export function speak(text: string, o: { kind?: Kind; pace?: number; rate?: number } = {}): Speech {
  const way = WAYS[o.kind ?? "her"] ?? WAYS.her, pace = Math.min(2, Math.max(0.5, Number(o.pace) || 1)) * way.pace, rate = Math.min(96000, Math.max(8000, Math.round(Number(o.rate) || 44100)));
  const words = spoken(String(text ?? "").slice(0, MOST)), row = lengths(phones(words), pace);
  if (!row.length) return { wave: new Float64Array(0), rate, seconds: 0, words: [] };
  const c = curves(row, way.scale), w = level(atRate(wave(c, way), rate), rate), seconds = w.length / rate;
  return { wave: w, rate, seconds, words: c.words.map((x) => ({ at: x.at, to: Math.min(x.to, seconds), text: words[x.word].text })) };
}
