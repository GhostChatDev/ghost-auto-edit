// The film's whole sound: music, effects, the clips' own sound and the voice-over, made and mixed on the device.
import { cleaned } from "./clean.ts";
import { homes, placeCards, type Placed } from "./cards.ts";
import { mixDown, type Two } from "./mix.ts";
import type { Stage } from "./music/band.mjs";
import { sounds, type Clip } from "./open.ts";
import { laid, partUnder, strewn, type Sound, type Tune } from "./own-song.ts";
import type { Plan } from "./plan.ts";
import { cues, effects } from "./sfx.ts";
import { RATE, songFor } from "./song.ts";
import type { Wants } from "./wants.ts";
import type { Word } from "./words.ts";

export const VOICE_AT = 0.5; // the voice-over begins a moment after the film
export const END_FOR = 2.4; // how long the closing words stay, in seconds
export const endAt = (p: Plan) => Math.max(0, p.seconds - Math.min(END_FOR, p.seconds * 0.4));
const WORD_BEATS = 6; // how long the words at the start stay
export const titleFor = (p: Plan, w: Pick<Wants, "words">) => (w.words.trim() ? Math.min((WORD_BEATS * 60) / p.bpm, p.seconds * 0.4) : 0);
const free = (p: Plan, w: Pick<Wants, "words" | "end">) => ({ after: titleFor(p, w), before: w.end.trim() ? endAt(p) : undefined }); // between the words at the start and at the end
export const settled = (p: Plan, w: Wants): Wants => ({ ...w, cards: homes(w.cards, p, free(p, w)) });
export const cardsOf = (p: Plan, w: Pick<Wants, "words" | "end" | "cards">) => placeCards(w.cards, p, free(p, w));
export type Voice = { wave: ArrayLike<number>; words: Word[]; seconds: number };

// Which piece of which clip is heard when. Shots that go on with the same sound are one piece, or a cut would click.
export function pieces(p: Plan, heard: (id: number) => boolean): { item: number; from: number; at: number; long: number }[] {
  const out: { item: number; from: number; at: number; long: number }[] = [];
  for (const s of p.shots) {
    const src = s.voice ?? { item: s.item, from: s.from }, at = s.start / p.fps, long = s.frames / p.fps, l = out[out.length - 1];
    if (!heard(src.item) || (s.speed && !s.voice)) continue; // at another speed its own sound would be a growl or a squeak: it rests
    if (l && l.item === src.item && Math.abs(l.at + l.long - at) < 0.02 && Math.abs(l.from + l.long - src.from) < 0.05) l.long += long; else out.push({ ...src, at, long });
  }
  return out;
}

const SOFT = 0.03; // seconds: every piece comes and goes softly
export async function clipSound(p: Plan, clips: Clip[], stop: () => boolean, clean = false): Promise<Two | undefined> {
  const list = pieces(p, (id) => Boolean(clips.find((c) => c.id === id)?.heard));
  if (!list.length) return undefined;
  const off = new OfflineAudioContext(2, Math.round(p.seconds * RATE), RATE);
  for (const one of list) {
    const vol = off.createGain(), to = one.at + one.long;
    vol.gain.setValueAtTime(0, one.at); vol.gain.linearRampToValueAtTime(1, one.at + SOFT); vol.gain.setValueAtTime(1, Math.max(one.at + SOFT, to - SOFT)); vol.gain.linearRampToValueAtTime(0, to);
    vol.connect(off.destination);
    for await (const b of sounds(clips.find((c) => c.id === one.item)!, one.from, one.from + one.long)) {
      if (stop()) return undefined;
      const s = off.createBufferSource(), at = one.at + b.at - one.from, skip = Math.max(0, one.at - at);
      s.buffer = b.buffer; s.connect(vol);
      if (b.buffer.duration > skip) s.start(at + skip, skip);
    }
  }
  const got = await off.startRendering();
  const all = { L: got.getChannelData(0), R: got.getChannelData(got.numberOfChannels > 1 ? 1 : 0) };
  // Each clip has its own noise, so each is cleaned for itself.
  if (clean) for (const id of new Set(list.map((x) => x.item))) { cleaned(all, list.filter((x) => x.item === id).map((x) => ({ a: Math.round(x.at * RATE), b: Math.min(all.L.length, Math.round((x.at + x.long) * RATE)) }))); await new Promise((r) => setTimeout(r, 0)); }
  return all;
}

// Music takes the longest to work out, so it is made beside the page; where that can't be, on it.
async function songBeside(w: Wants, seconds: number, signal: AbortSignal): Promise<Two> {
  try {
    const { default: Beside } = await import("./song-worker.ts?worker&inline"), worker = new Beside();
    try {
      return await new Promise<Two>((ok, no) => {
        worker.onmessage = (e: MessageEvent<Two>) => ok(e.data); worker.onerror = (e) => { e.preventDefault(); no(new Error("no worker here")); };
        signal.addEventListener("abort", () => no(signal.reason), { once: true });
        worker.postMessage({ style: w.style, seconds, seed: w.seed + w.song });
      });
    } finally { worker.terminate(); }
  } catch { signal.throwIfAborted(); return songFor(w.style, seconds, w.seed + w.song); }
}

export async function track(p: Plan, w: Wants, clips: Clip[], own: Two | undefined, voice: Voice | undefined, signal: AbortSignal, cards: Placed[] = [], mine: { tune?: Tune; sounds?: Sound[] } = {}): Promise<Stage> {
  const tune = w.tune ? mine.tune : undefined, list = mine.sounds ?? [];
  const music = w.sound === "clips" ? undefined : tune ? laid(tune, partUnder(tune, p, w.song), p.seconds) : await songBeside(w, p.seconds, signal), photos = new Set(clips.filter((c) => c.kind === "photo").map((c) => c.id));
  return mixDown({ seconds: p.seconds, music, loud: w.loud, effects: strewn(list.filter((x) => !x.speaks), p.seconds, w.effects ? effects(cues(p, { style: w.style, words: w.words, end: w.end, endAt: endAt(p), photos, join: w.join, cards, confetti: w.confetti }), p.seconds, w.seed) : undefined), clips: own, spoken: strewn(list.filter((x) => x.speaks), p.seconds), voice: voice && { wave: voice.wave, at: VOICE_AT } });
}
