// Makes the film on the device: picture by picture on a canvas, into the phone's own encoder, into an MP4. How long a
// picture takes to draw doesn't matter: a slow phone takes longer and the film is the same.
import { AudioBufferSink, AudioBufferSource, BlobSource, BufferTarget, CanvasSource, ALL_FORMATS, Input, Mp4OutputFormat, Output, Quality, canEncodeVideo, getFirstEncodableAudioCodec, type AudioCodec } from "mediabunny";
import { camera, crop, even, SIZES, type Shape } from "./frame.ts";
import { measure, paper, pictures, type Clip, type Pen } from "./open.ts";
import { makePlan, type Plan, type Shot } from "./plan.ts";
import { BPM, RATE, song } from "./song.ts";

export type Step = "look" | "music" | "film" | "check";
export type Wish = { clips: Clip[]; shape: Shape; words: string; seed: number; canvas: HTMLCanvasElement; font: string; onStep: (s: Step, part: number) => void; signal: AbortSignal };
export type Film = { blob: Blob; plan: Plan; width: number; height: number; sound: AudioCodec | null; left: number; took: Record<Step, number>; wrong: string[] };
export class Trouble extends Error {}

const BITS = 10_000_000; // a second of a 1080p film
const WORD_BEATS = 6; // how long the words at the start stay
const now = () => performance.now() / 1000;
const pause = () => new Promise((r) => setTimeout(r, 0)); // lets the page paint and a tap on Stop through

// 1080p where the phone can; otherwise two thirds of it.
async function size(shape: Shape): Promise<[number, number]> {
  const [w, h] = SIZES[shape];
  for (const s of [1, 2 / 3]) { const [a, b] = [Math.round((w * s) / 2) * 2, Math.round((h * s) / 2) * 2]; if (await canEncodeVideo("avc", { width: a, height: b, quality: new Quality({ bitrate: BITS * s * s }) })) return [a, b]; }
  throw new Trouble("This browser can't write a video. On an iPhone you need iOS 26 or newer; on Android or a computer, use Chrome.");
}

async function music(bars: number, seed: number): Promise<AudioBuffer> {
  const s = song(bars, seed), to = 48_000, off = new OfflineAudioContext(2, Math.round((s.L.length / RATE) * to), to), b = off.createBuffer(2, s.L.length, RATE);
  b.copyToChannel(Float32Array.from(s.L), 0); b.copyToChannel(Float32Array.from(s.R), 1);
  const p = off.createBufferSource();
  p.buffer = b; p.connect(off.destination); p.start();
  return off.startRendering();
}

// The words at the start: each one rises in on its own, over a soft shadow, clear of the buttons phones lay over a video.
function title(pen: Pen, w: number, h: number, words: string, font: string, t: number, until: number) {
  const tall = h > w * 1.5, side = w * 0.1, room = w - side * 2;
  const from = Math.round(Math.min(w, h) * 0.13), to = Math.round(from * 0.45);
  let px = from, rows: string[] = [], fits = false;
  // Smaller until it fits in four lines; if even small a word is too wide, the words are cut between letters.
  for (const split of [false, true]) {
    for (px = from; px >= (split ? 24 : to); px -= 4) {
      pen.font = `700 ${px}px ${font}`;
      rows = even(words, (l) => pen.measureText(l).width, room, split);
      fits = rows.length <= 4 && rows.every((r) => pen.measureText(r).width <= room);
      if (fits) break;
    }
    if (fits) break;
  }
  const line = px * 1.12, bottom = h * (tall ? 0.74 : 0.88), top = bottom - rows.length * line, gone = Math.min(1, Math.max(0, (until - t) / 0.2));
  const shade = pen.createLinearGradient(0, top - px * 2, 0, h);
  shade.addColorStop(0, "rgba(0,0,0,0)"); shade.addColorStop(0.45, `rgba(0,0,0,${0.55 * gone})`); shade.addColorStop(1, `rgba(0,0,0,${0.3 * gone})`);
  pen.fillStyle = shade; pen.fillRect(0, 0, w, h);
  pen.fillStyle = "#fff"; pen.textBaseline = "alphabetic"; pen.textAlign = "left";
  const space = pen.measureText(" ").width;
  let n = 0;
  rows.forEach((row, r) => {
    let x = side;
    for (const word of row.split(" ")) {
      const p = Math.min(1, Math.max(0, (t - 0.1 - n++ * 0.11) / 0.26)), e = 1 - (1 - p) ** 3;
      pen.globalAlpha = e * gone;
      pen.fillText(word, x, top + (r + 0.8) * line + (1 - e) * px * 0.5);
      x += pen.measureText(word).width + space;
    }
  });
  pen.globalAlpha = 1;
}

// Plays the finished file back: as long as planned, every shot there and none of them black, with its sound.
async function check(blob: Blob, plan: Plan, sound: boolean, signal: AbortSignal): Promise<string[]> {
  const input = new Input({ source: new BlobSource(blob), formats: ALL_FORMATS }), wrong: string[] = [];
  try {
    const track = await input.getPrimaryVideoTrack();
    if (!track) return ["no picture in the file"];
    const long = await track.computeDuration();
    if (Math.abs(long - plan.seconds) > 0.05) wrong.push(`${long.toFixed(2)} s long, not ${plan.seconds.toFixed(2)}`);
    const heard = await input.getPrimaryAudioTrack();
    if (sound && !heard) wrong.push("no sound in the file");
    if (heard) {
      let peak = 0;
      for await (const { buffer } of new AudioBufferSink(heard).buffers(1, 2)) peak = buffer.getChannelData(0).reduce((a, v) => Math.max(a, Math.abs(v)), peak);
      if (peak < 0.05) wrong.push("the sound is silent");
    }
    const canvas = Object.assign(document.createElement("canvas"), { width: 32, height: 32 }), pen = canvas.getContext("2d", { willReadFrequently: true })!;
    let n = 0;
    for await (const p of pictures({ track } as Clip, plan.shots.map((s) => (s.start + s.frames / 2) / plan.fps))) {
      if (signal.aborted) { p?.close(); break; }
      n++;
      if (!p) { wrong.push(`shot ${n} is missing`); continue; }
      p.draw(pen, 0, 0, 32, 32); p.close();
      if (Math.max(...pen.getImageData(0, 0, 32, 32).data.filter((_, i) => i % 4 < 3)) < 12) wrong.push(`shot ${n} is black`);
    }
  } catch (e) { wrong.push(`the file didn't play back (${(e as Error).message})`); } finally { input.dispose(); }
  return wrong;
}

export async function make(o: Wish): Promise<Film> {
  const { clips, canvas, signal, onStep } = o, took = { look: 0, music: 0, film: 0, check: 0 };
  const timed = async <T>(s: Step, job: () => Promise<T>): Promise<T> => { onStep(s, 0); await pause(); signal.throwIfAborted(); const t = now(); try { return await job(); } finally { took[s] = now() - t; } };
  const [w, h] = await size(o.shape);

  const plan = await timed("look", async () => {
    const items = [];
    for (const [n, c] of clips.entries()) { signal.throwIfAborted(); items.push(await measure(c, () => signal.aborted)); onStep("look", (n + 1) / clips.length); }
    signal.throwIfAborted();
    return makePlan(items, { bpm: BPM, seed: o.seed });
  });
  if (!plan) throw new Trouble("There isn't enough to make a film. Add a few more photos, or clips longer than one second.");
  const tune = await timed("music", () => music(plan.bars, o.seed));

  const sound = await getFirstEncodableAudioCodec(["aac", "opus"], { numberOfChannels: 2, sampleRate: 48_000 });
  const target = new BufferTarget(), out = new Output({ format: new Mp4OutputFormat({ fastStart: "in-memory" }), target });
  await timed("film", async () => {
    Object.assign(canvas, { width: w, height: h });
    const pen = canvas.getContext("2d", { alpha: false })!;
    pen.imageSmoothingQuality = "high";
    const film = new CanvasSource(canvas, { codec: "avc", quality: new Quality({ bitrate: Math.round((BITS * w * h) / (1080 * 1920)) }), keyFrameInterval: 1 });
    const heard = sound ? new AudioBufferSource({ codec: sound, quality: new Quality({ bitrate: 192_000 }) }) : null;
    out.addVideoTrack(film, { frameRate: plan.fps });
    if (heard) out.addAudioTrack(heard);
    await out.start();
    const playing = heard?.add(tune).then(() => heard.close());
    playing?.catch(() => {}); // seen below, once the pictures are done
    const until = (WORD_BEATS * 60) / plan.bpm;
    const frame = async (shot: Shot, n: number, c: Clip, pw: number, ph: number, draw: ((b: ReturnType<typeof crop>) => void) | null) => {
      const cam = camera(shot, n, plan.fps, c.kind === "photo"), at = shot.start + n, t = at / plan.fps;
      if (draw) { // a picture the clip lacks: the one before stays on the canvas, words and all
        paper(pen, w, h);
        draw(crop(pw, ph, w, h, cam.across, cam.down, cam.zoom));
        if (o.words.trim() && t < until) title(pen, w, h, o.words, o.font, t, until);
      }
      await film.add(t, 1 / plan.fps);
      if (at % 6 === 0) { onStep("film", at / plan.frames); await pause(); }
      signal.throwIfAborted();
    };
    for (const shot of plan.shots) {
      const c = clips.find((x) => x.id === shot.item)!;
      if (c.load) {
        const p = await c.load(w, h, shot.across, shot.down), here = { ...shot, across: p.across, down: p.down };
        try { for (let n = 0; n < shot.frames; n++) await frame(here, n, c, p.picture.width, p.picture.height, (b) => pen.drawImage(p.picture, b.x, b.y, b.w, b.h, 0, 0, w, h)); } finally { p.close(); }
        continue;
      }
      let n = 0, seen = false;
      for await (const p of pictures(c, Array.from({ length: shot.frames }, (_, i) => shot.from + i / plan.fps))) {
        try {
          if (p) seen = true;
          if (!seen) throw new Trouble(`“${c.name}” stopped playing in the middle. Take it out and try again.`);
          await frame(shot, n++, c, p?.displayWidth ?? 1, p?.displayHeight ?? 1, p && ((b) => p.draw(pen, b.x, b.y, b.w, b.h, 0, 0, w, h)));
        } finally { p?.close(); }
      }
    }
    film.close();
    await playing;
    await out.finalize();
  }).catch(async (e) => { if (out.state !== "finalized") await out.cancel().catch(() => {}); throw e; });

  const blob = new Blob([target.buffer!], { type: "video/mp4" });
  const wrong = await timed("check", () => check(blob, plan, Boolean(sound), signal));
  signal.throwIfAborted();
  return { blob, plan, width: w, height: h, sound, left: clips.length - new Set(plan.shots.map((s) => s.item)).size, took, wrong };
}
