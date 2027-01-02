// Opens the person's own files, on their device. Reading only: a file is never written, and never sent anywhere.
import { ALL_FORMATS, AudioBufferSink, BlobSource, EncodedPacketSink, Input, VideoSampleSink, type InputAudioTrack, type InputVideoTrack, type VideoSample } from "mediabunny";
import { single } from "./auto.ts";
import { crop, type Shape } from "./frame.ts";
import { changes, loudness, piecesOf, speech } from "./hear.ts";
import { grey, look, mark, often, score, times, tiny } from "./measure.ts";
import type { Item, Span } from "./plan.ts";
import { screenIn, screenOf, type Colour } from "./screen.ts";
import { moved, type Move } from "./steady.ts";
import type { Word } from "./words.ts";

export type Pen = CanvasRenderingContext2D;
export type Clip = {
  id: number; name: string; kind: "photo" | "video"; width: number; height: number; seconds: number;
  about: string; // for the result: what kind of file it is
  thumb: string; track?: InputVideoTrack; heard?: InputAudioTrack; // heard: its sound, when it has one that can be played here
  load?: (w: number, h: number, across: number, down: number) => Promise<Photo>; // a photo for a film of this size; the caller closes it
  file?: File; // where it came from, for a HyperFrames project
  item?: Item; // what measuring found
  hero?: { file: File; moves: string[]; shape: Shape; nth: number }; // a 3D hero: what it was drawn from and for which shape (src/app/heroes.ts)
  close: () => void;
};
export type Photo = { picture: HTMLCanvasElement; across: number; down: number; close: () => void };
export type Bad = { id: number; name: string; why: string; odd?: true }; // odd: a kind that can't be opened here; ffmpeg may
export const isBad = (c: Clip | Bad): c is Bad => "why" in c;

// What shows through a see-through picture (a product cut out of its background).
export const PAPER = "#f3f1f7";
export const paper = (pen: Pen, w: number, h: number) => { pen.fillStyle = PAPER; pen.fillRect(0, 0, w, h); };
const canvasOf = (w: number, h: number) => Object.assign(document.createElement("canvas"), { width: Math.max(1, Math.round(w)), height: Math.max(1, Math.round(h)) });
export const empty = (c: HTMLCanvasElement) => { c.width = c.height = 0; }; // gives an iPhone its memory back at once
const SHORTEST = 1;
const isPhoto = (f: File) => f.type.startsWith("image/") || /\.(jpe?g|png|webp|gif|heic|heif|avif)$/i.test(f.name);

// A little picture for the list, as a data address.
function thumb(w: number, h: number, draw: (pen: Pen, w: number, h: number) => void): string {
  const s = Math.min(200 / Math.min(w, h), 800 / Math.max(w, h)), c = canvasOf(w * s, h * s), pen = c.getContext("2d")!;
  paper(pen, c.width, c.height);
  draw(pen, c.width, c.height);
  const url = c.toDataURL("image/jpeg", 0.8);
  empty(c);
  return url;
}

// A photo is opened only while it is needed: twenty big ones at once would fill a phone's memory. What is kept is the
// part a shot needs, as big as the film needs it: of a panorama only the piece around its details.
async function openPhoto(f: File, id: number): Promise<Clip> {
  const whole = () => createImageBitmap(f, { imageOrientation: "from-image" });
  const load = async (w: number, h: number, across: number, down: number): Promise<Photo> => {
    const p = await whole();
    try {
      const fit = Math.max(w / p.width, h / p.height), b = crop(p.width, p.height, Math.min(p.width * fit, w * 1.5), Math.min(p.height * fit, h * 1.5), across, down), s = Math.min(1, fit * 1.18), c = canvasOf(b.w * s, b.h * s), pen = c.getContext("2d")!;
      paper(pen, c.width, c.height);
      pen.imageSmoothingQuality = "high";
      pen.drawImage(p, b.x, b.y, b.w, b.h, 0, 0, c.width, c.height);
      return { picture: c, across: (across * p.width - b.x) / b.w, down: (down * p.height - b.y) / b.h, close: () => empty(c) };
    } finally { p.close(); }
  };
  const p = await whole(), { width, height } = p;
  try {
    const clip: Clip = { id, name: f.name, kind: "photo", width, height, seconds: 0, about: `photo ${width}x${height}`, thumb: thumb(width, height, (pen, w, h) => pen.drawImage(p, 0, 0, w, h)), load, close: () => {} };
    small(clip, (pen, w, h, read) => { pen.drawImage(p, 0, 0, w, h); const { rgba, g } = read(); clip.item = { id, kind: "photo", seconds: 0, looks: [look(g, w, h)], screen: screenOf(rgba, w, h) ?? undefined, mark: mark(g, w, h), tiny: tiny(rgba, w, h) }; });
    return clip;
  } finally { p.close(); }
}

async function openVideo(f: File, id: number): Promise<Clip | Bad> {
  const input = new Input({ source: new BlobSource(f), formats: ALL_FORMATS }), bad = (why: string, odd?: true): Bad => { input.dispose(); return { id, name: f.name, why, odd }; };
  try {
    const track = await input.getPrimaryVideoTrack();
    if (!track) return bad("There is no picture in this file.");
    if (!(await track.canDecode())) return bad("This phone or browser can't open this kind of video.", true);
    const [width, height, end, first, codec, hdr] = await Promise.all([track.getDisplayWidth(), track.getDisplayHeight(), track.computeDuration(), track.getFirstTimestamp(), track.getCodecParameterString(), track.hasHighDynamicRange()]);
    const own = await input.getPrimaryAudioTrack(), heard = own && (await own.canDecode()) ? own : undefined;
    if (end - Math.max(0, first) < SHORTEST) return bad("This clip is shorter than one second, too short to use.");
    const clip: Clip = { id, name: f.name, kind: "video", width, height, seconds: end - Math.max(0, first), about: `${codec ?? "video"} ${width}x${height} ${end.toFixed(1)}s${hdr ? " HDR" : ""}`, thumb: "", track, heard, close: () => input.dispose() };
    // The little picture: the best of three, so a clip that starts in the dark doesn't show as a black square.
    let best = -1;
    for await (const p of pictures(clip, [0.1, 0.4, 0.7].map((x) => x * clip.seconds))) if (p) {
      let worth = 0;
      const url = thumb(width, height, (pen, w, h) => { p.draw(pen, 0, 0, w, h); worth = score(look(grey(pen.getImageData(0, 0, w, h).data), w, h)); });
      p.close();
      if (worth > best) { best = worth; clip.thumb = url; }
    }
    return clip.thumb ? clip : bad("This phone or browser can't play this video.", true);
  } catch { return bad("This file can't be read.", true); }
}

export async function open(f: File, id: number): Promise<Clip | Bad> { const c = await opened(f, id); return isBad(c) ? c : Object.assign(c, { file: f }); }
async function opened(f: File, id: number): Promise<Clip | Bad> {
  if (!isPhoto(f)) return openVideo(f, id);
  try { return await openPhoto(f, id); } catch { return { id, name: f.name, why: "This photo can't be opened here." }; }
}

// The pictures of a clip at these times, one after the other. The caller closes each. Times count from the clip's first picture.
export async function* pictures(c: Clip, at: Iterable<number>): AsyncGenerator<VideoSample | null> {
  const first = Math.max(0, await c.track!.getFirstTimestamp());
  yield* new VideoSampleSink(c.track!).samplesAtTimestamps([...at].map((t) => t + first));
}

// The same, last one first. A clip can only be opened forwards, so a few at a time are opened, kept as pictures, and given back turned round.
type Seen = { displayWidth: number; displayHeight: number; draw: (pen: Pen, ...at: [number, number, number, number, number, number, number, number]) => void; close: () => void };
const TURNED = 10;
export async function* backwards(c: Clip, at: number[], most: number): AsyncGenerator<Seen | null> {
  for (let n = 0; n < at.length; n += TURNED) {
    const kept: (Seen | null)[] = [], s = Math.min(1, most / Math.max(c.width, c.height));
    try {
      for await (const p of pictures(c, at.slice(n, n + TURNED).reverse())) {
        if (!p) { kept.unshift(null); continue; }
        try {
          const k = canvasOf(c.width * s, c.height * s), q = [k.width / p.displayWidth, k.height / p.displayHeight];
          p.draw(k.getContext("2d")!, 0, 0, k.width, k.height);
          kept.unshift({ displayWidth: p.displayWidth, displayHeight: p.displayHeight, draw: (pen, x, y, w, h, ...to) => pen.drawImage(k, x * q[0], y * q[1], w * q[0], h * q[1], ...to), close: () => empty(k) });
        } finally { p.close(); }
      }
      yield* kept;
    } finally { kept.forEach((k) => k?.close()); }
  }
}

// How the camera moved from each of these pictures to the next.
export const shake = (c: Clip, at: number[], stop: () => boolean): Promise<Move[]> => small(c, async (pen, w, h, read) => {
  const out: Move[] = [];
  let last: Uint8Array | undefined;
  for await (const p of pictures(c, at)) {
    if (stop()) { p?.close(); break; }
    if (p) try { p.draw(pen, 0, 0, w, h); } finally { p.close(); }
    const g = p ? read().g : last;
    if (last && g) out.push(g === last ? { x: 0, y: 0, turn: 0 } : moved({ g: last, w, h }, { g, w, h }));
    last = g;
    if (out.length % 8 === 7) await new Promise((r) => setTimeout(r, 0));
  }
  return out;
});

// A piece of the clip's own sound, as the decoder gives it. Times count from the clip's first picture, like the pictures.
export async function* sounds(c: Clip, from: number, to: number): AsyncGenerator<{ buffer: AudioBuffer; at: number }> {
  if (!c.heard) return;
  const first = Math.max(0, await c.track!.getFirstTimestamp());
  for await (const b of new AudioBufferSink(c.heard).buffers(from + first, to + first)) yield { buffer: b.buffer, at: b.timestamp - first };
}
const LISTEN = 1800; // seconds of a clip that are searched for speech
export async function listen(c: Clip, stop: () => boolean, onPart?: (part: number) => void): Promise<void> {
  if (!c.heard || !c.item || c.item.speech) return;
  const levels: number[] = [], long = Math.min(LISTEN, c.seconds);
  let told = 0;
  for await (const b of sounds(c, 0, long)) { if (stop()) return; loudness(b.buffer.getChannelData(0), b.buffer.sampleRate, Math.max(0, b.at), levels); if (b.at > told + 10) { told = b.at; onPart?.(told / long); } }
  c.item.levels = Array.from(levels, (v) => v ?? 0);
  c.item.speech = speech(Array.from(levels, (v) => v ?? 0)).map(([a, b]) => [a, Math.min(b, c.seconds)]);
}

// What is said in a clip, word by word: the places where somebody speaks, in pieces as long as the listener takes.
const MOST_HEARD = 360; // seconds
export type HearWords = (sound: Float32Array, o: { signal?: AbortSignal; onPart?: (part: number) => void }) => Promise<Word[]>;
// The sound of a clip as the listener takes it: one channel, 16000 numbers a second.
export async function mono(c: Clip, a: number, b: number): Promise<Float32Array> {
  const off = new OfflineAudioContext(1, Math.ceil((b - a) * 16_000), 16_000);
  for await (const s of sounds(c, a, b)) { const from = off.createBufferSource(), skip = Math.max(0, a - s.at); from.buffer = s.buffer; from.connect(off.destination); if (s.buffer.duration > skip) from.start(Math.max(0, s.at - a), skip); }
  return (await off.startRendering()).getChannelData(0);
}
// true when more is said than was listened to. hear: null where the words are known already; then only how the sound changes is measured.
export async function readWords(c: Clip, hear: HearWords | null, signal: AbortSignal, onPart?: (part: number) => void): Promise<boolean> {
  const all = piecesOf(c.item?.speech ?? [], c.seconds), some: Span[] = [];
  for (const p of all) if (some.reduce((t, [a, b]) => t + b - a, 0) < MOST_HEARD) some.push(p);
  if (!c.heard || !c.item || c.item.flux) return some.length < all.length;
  const words: Word[] = [], flux: number[] = [];
  for (const [n, [a, b]] of some.entries()) {
    signal.throwIfAborted();
    const sound = await mono(c, a, b);
    changes(sound, 16_000, a, flux);
    if (hear) words.push(...(await hear(sound, { signal, onPart: (p) => onPart?.((n + p) / some.length) })).map((w) => ({ ...w, at: w.at + a, to: w.to + a })));
  }
  if (hear) c.item.words = single(words);
  c.item.flux = flux;
  return some.length < all.length;
}

// A canvas of about 96 dots to measure on.
const SMALL = 96;
type Read = () => { rgba: Uint8ClampedArray; g: Uint8Array };
function small<T>(c: { width: number; height: number }, job: (pen: Pen, w: number, h: number, read: Read) => T): T {
  const s = SMALL / Math.max(c.width, c.height), canvas = canvasOf(Math.max(16, c.width * s), Math.max(16, c.height * s)), { width: w, height: h } = canvas, pen = canvas.getContext("2d", { willReadFrequently: true })!;
  paper(pen, w, h);
  pen.imageSmoothingQuality = "high";
  return job(pen, w, h, () => { const rgba = pen.getImageData(0, 0, w, h).data; return { rgba, g: grey(rgba) }; });
}

// In a long clip the looks go to pictures that stand for themselves (key pictures), up to half a gap away: others can only be
// opened by opening all since the last of those, which takes a phone ten times as long.
const KEYS_FROM = 60; // seconds
async function atKeys(c: Clip, at: number[]): Promise<number[]> {
  if (c.seconds <= KEYS_FROM) return at;
  const sink = new EncodedPacketSink(c.track!), first = Math.max(0, await c.track!.getFirstTimestamp()), half = c.seconds / at.length / 2, out: number[] = [];
  for (const t of at) { const k = await sink.getKeyPacket(t + first, { metadataOnly: true }), near = k ? k.timestamp - first + 1 / 15 : -1; out.push(near > 1 / 15 && t - near < half ? near : t); }
  return out;
}

// Once for each clip: another version doesn't look at everything again. clips: how many there are.
export async function measure(c: Clip, stop: () => boolean, clips = 1, onPart?: (part: number) => void): Promise<Item> {
  if (c.item) return c.item;
  const item: Item = { id: c.id, kind: c.kind, seconds: c.seconds, looks: [] }, behind: (Colour | null)[] = [];
  // Movement is measured between two pictures a fifteenth of a second apart, so a slow and a long clip are judged alike.
  const at = await atKeys(c, times(c.seconds, often(c.seconds, clips))), pairs = at.flatMap((t) => [Math.max(0, t - 1 / 15), t]);
  await small(c, async (pen, w, h, read) => {
    let n = 0, before: Uint8Array | undefined;
    for await (const p of pictures(c, pairs)) {
      if (stop()) { p?.close(); return; }
      if (p) {
        try { p.draw(pen, 0, 0, w, h); } finally { p.close(); }
        const { g, rgba } = read();
        if (n % 2) { item.looks.push(look(g, w, h, at[(n - 1) / 2], before)); behind.push(screenOf(rgba, w, h)); } else before = g;
      }
      if (++n % 8 === 0) onPart?.(n / pairs.length);
    }
    item.screen = screenIn(behind);
    c.item = item;
  });
  return item;
}

// One small picture of one moment, for the list of shots.
export async function still(c: Clip, at: number, side = 160): Promise<string> {
  const s = side / Math.max(c.width, c.height), canvas = Object.assign(document.createElement("canvas"), { width: Math.max(1, Math.round(c.width * s)), height: Math.max(1, Math.round(c.height * s)) });
  try { for await (const p of pictures(c, [at])) if (p) { try { p.draw(canvas.getContext("2d")!, 0, 0, canvas.width, canvas.height); } finally { p.close(); } return canvas.toDataURL("image/jpeg", 0.7); } return ""; } finally { canvas.width = canvas.height = 0; }
}
