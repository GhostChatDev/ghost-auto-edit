// Opens the person's own files, on their device. Reading only: a file is never written, and never sent anywhere.
import { ALL_FORMATS, BlobSource, Input, VideoSampleSink, type InputVideoTrack, type VideoSample } from "mediabunny";
import { grey, look, mark, score, times } from "./measure.ts";
import type { Item } from "./plan.ts";

export type Pen = CanvasRenderingContext2D;
export type Clip = {
  id: number; name: string; kind: "photo" | "video"; width: number; height: number; seconds: number;
  about: string; // for the result: what kind of file it is
  thumb: string; track?: InputVideoTrack;
  load?: (edge: number) => Promise<ImageBitmap>; // a photo, no longer than this on its long side; the caller closes it
  close: () => void;
};
export type Bad = { id: number; name: string; why: string };
export const isBad = (c: Clip | Bad): c is Bad => "why" in c;

export const PHOTO_EDGE = 2600; // dots: enough for the film and its slow zoom
const isPhoto = (f: File) => f.type.startsWith("image/") || /\.(jpe?g|png|webp|gif|heic|heif|avif)$/i.test(f.name);

// A little picture for the list, as a data address.
function thumb(w: number, h: number, draw: (pen: Pen, w: number, h: number) => void): string {
  const s = 200 / Math.min(w, h), c = Object.assign(document.createElement("canvas"), { width: Math.round(w * s), height: Math.round(h * s) });
  draw(c.getContext("2d")!, c.width, c.height);
  return c.toDataURL("image/jpeg", 0.8);
}

// A photo is opened only while it is needed: twenty big ones at once would fill a phone's memory.
async function openPhoto(f: File, id: number): Promise<Clip> {
  const load = async (edge: number) => {
    const whole = await createImageBitmap(f, { imageOrientation: "from-image" }), s = edge / Math.max(whole.width, whole.height);
    if (s >= 1) return whole;
    try { return await createImageBitmap(whole, { resizeWidth: Math.max(1, Math.round(whole.width * s)), resizeHeight: Math.max(1, Math.round(whole.height * s)), resizeQuality: "high" }); } finally { whole.close(); }
  };
  const p = await createImageBitmap(f, { imageOrientation: "from-image" }), { width, height } = p;
  const small = thumb(width, height, (pen, w, h) => pen.drawImage(p, 0, 0, w, h));
  p.close();
  return { id, name: f.name, kind: "photo", width, height, seconds: 0, about: `photo ${width}x${height}`, thumb: small, load, close: () => {} };
}

async function openVideo(f: File, id: number): Promise<Clip | Bad> {
  const input = new Input({ source: new BlobSource(f), formats: ALL_FORMATS }), bad = (why: string): Bad => { input.dispose(); return { id, name: f.name, why }; };
  try {
    const track = await input.getPrimaryVideoTrack();
    if (!track) return bad("There is no picture in this file.");
    if (!(await track.canDecode())) return bad("This phone or browser can't open this kind of video.");
    const [width, height, end, first, codec, hdr] = await Promise.all([track.getDisplayWidth(), track.getDisplayHeight(), track.computeDuration(), track.getFirstTimestamp(), track.getCodecParameterString(), track.hasHighDynamicRange()]);
    const clip: Clip = { id, name: f.name, kind: "video", width, height, seconds: end - Math.max(0, first), about: `${codec ?? "video"} ${width}x${height} ${end.toFixed(1)}s${hdr ? " HDR" : ""}`, thumb: "", track, close: () => input.dispose() };
    // The little picture: the best of three, so a clip that starts in the dark doesn't show as a black square.
    let best = -1;
    for await (const p of pictures(clip, [0.1, 0.4, 0.7].map((x) => x * clip.seconds))) if (p) {
      let worth = 0;
      const url = thumb(width, height, (pen, w, h) => { p.draw(pen, 0, 0, w, h); worth = score(look(grey(pen.getImageData(0, 0, w, h).data), w, h)); });
      p.close();
      if (worth > best) { best = worth; clip.thumb = url; }
    }
    return clip.thumb ? clip : bad("This phone or browser can't play this video.");
  } catch { return bad("This file can't be read."); }
}

export async function open(f: File, id: number): Promise<Clip | Bad> {
  if (!isPhoto(f)) return openVideo(f, id);
  try { return await openPhoto(f, id); } catch { return { id, name: f.name, why: "This photo can't be opened here." }; }
}

// The pictures of a clip at these times, one after the other. The caller closes each. Times count from the clip's first picture.
export async function* pictures(c: Clip, at: Iterable<number>): AsyncGenerator<VideoSample | null> {
  const first = Math.max(0, await c.track!.getFirstTimestamp());
  yield* new VideoSampleSink(c.track!).samplesAtTimestamps([...at].map((t) => t + first));
}

const SMALL = 96;
export async function measure(c: Clip, stop: () => boolean): Promise<Item> {
  const w = c.width >= c.height ? SMALL : Math.max(16, Math.round((SMALL * c.width) / c.height)), h = c.width >= c.height ? Math.max(16, Math.round((SMALL * c.height) / c.width)) : SMALL;
  const canvas = Object.assign(document.createElement("canvas"), { width: w, height: h }), pen = canvas.getContext("2d", { willReadFrequently: true })!;
  pen.imageSmoothingQuality = "high";
  const read = () => grey(pen.getImageData(0, 0, w, h).data);
  const item: Item = { id: c.id, kind: c.kind, seconds: c.seconds, looks: [] };
  if (c.load) {
    const p = await c.load(SMALL * 4);
    pen.drawImage(p, 0, 0, w, h);
    p.close();
    const g = read();
    return { ...item, looks: [look(g, w, h)], mark: mark(g, w, h) };
  }
  // Movement is measured between two pictures a fifteenth of a second apart, so a slow and a long clip are judged alike.
  const at = times(c.seconds), pairs = at.flatMap((t) => [Math.max(0, t - 1 / 15), t]);
  let n = 0, before: Uint8Array | undefined;
  for await (const p of pictures(c, pairs)) {
    if (stop()) { p?.close(); break; }
    if (p) {
      p.draw(pen, 0, 0, w, h);
      p.close();
      const g = read();
      if (n % 2) item.looks.push(look(g, w, h, at[(n - 1) / 2], before)); else before = g;
    }
    n++;
  }
  canvas.width = canvas.height = 0; // gives an iPhone its memory back at once
  return item;
}
