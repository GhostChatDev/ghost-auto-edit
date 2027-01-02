// The engine without screens, for studio.mjs: the very code the app edits with, asked from outside. It reads only the files
// it is handed, and gives back numbers, pictures and the finished film.
import "#src/app/fonts.ts";
import { helpers } from "#src/app/helpers.ts";
import type { Card } from "#src/edit/cards.ts";
import { type Change, type Exact } from "#src/edit/change.ts";
import { camera, crop } from "#src/edit/frame.ts";
import { make, study, type Film } from "#src/edit/make.ts";
import { score } from "#src/edit/measure.ts";
import { openSong } from "#src/edit/open-song.ts";
import type { Sound, Tune } from "#src/edit/own-song.ts";
import { mono, isBad, open, pictures, still, type Clip } from "#src/edit/open.ts";
import type { Plan } from "#src/edit/plan.ts";
import { STYLES } from "#src/edit/styles.ts";
import { cardsOf, clipSound, track } from "#src/edit/track.ts";
import type { Wants } from "#src/edit/wants.ts";
import type { Word } from "#src/edit/words.ts";
import { wav } from "#src/edit/music/sound.mjs";
import { ALL_FORMATS, BlobSource, Input } from "mediabunny";
import { drawn, isFigure, type How } from "./figure.ts";

type Ask = { wants: Wants; asked?: Change[]; changes?: Change[]; keep?: { words: Word[]; plan: Plan }; from?: Plan; fromCards?: Card[]; shots?: Exact[]; plan?: Plan; said?: Word[]; otherPart?: boolean; seen?: unknown[] };
const clips: Clip[] = [], made = new Map<number, File>(), stays = new AbortController().signal;
let tune: Tune | undefined, sounds: Sound[] = [];
let film: Film | null = null, bytes: Uint8Array | null = null;
const tell = (text: string) => (window as unknown as { told?: (t: string) => void }).told?.(text);
const round = (n: number, to = 2) => +n.toFixed(to);

// A page of small pictures with words under them, so that whoever asks can look too.
async function sheet(cells: { src: string; says: string }[], across: number, w = 240, most = 1.78): Promise<string> {
  const pics = await Promise.all(cells.map(async (c) => { const i = new Image(); i.src = c.src; await i.decode().catch(() => {}); return i; })), h = Math.round(w * Math.min(most, Math.max(...pics.map((i) => i.height / Math.max(1, i.width)), 0.5))), line = 22;
  const c = Object.assign(document.createElement("canvas"), { width: across * (w + 8) + 8, height: Math.ceil(cells.length / across) * (h + line + 8) + 8 }), pen = c.getContext("2d")!;
  pen.fillStyle = "#15131c"; pen.fillRect(0, 0, c.width, c.height); pen.font = '700 14px "Space Grotesk", sans-serif'; pen.textBaseline = "middle";
  for (const [n, i] of pics.entries()) {
    const x = 8 + (n % across) * (w + 8), y = 8 + Math.floor(n / across) * (h + line + 8), s = Math.min(w / (i.width || w), h / (i.height || h));
    pen.drawImage(i, x + (w - i.width * s) / 2, y + (h - i.height * s) / 2, i.width * s, i.height * s);
    pen.fillStyle = "#fff"; pen.fillText(cells[n].says, x + 2, y + h + line / 2, w - 4);
  }
  return c.toDataURL("image/jpeg", 0.82).split(",")[1];
}

const edit = {
  // What is in the files: the same numbers the editor decides by. id n is clip n.
  // A 3D figure is made into a clip first, in the shape of the film.
  // The last files are the song (when there is one) and the single sounds.
  async look(how: How & { music?: boolean; sounds?: { at: number; loud: number; speaks: boolean }[] } = {}) {
    const given = [...document.querySelector<HTMLInputElement>("#files")!.files!], more = (how.music ? 1 : 0) + (how.sounds?.length ?? 0), files = given.slice(0, given.length - more), heard = given.slice(files.length), out = [];
    const hear = async (f: File, most?: number): Promise<Tune> => { const t = await openSong(f, most); if ("why" in t) throw new Error(`${f.name}: ${t.why}`); return t; };
    tune = how.music ? await hear(heard.shift()!) : undefined; sounds = [];
    for (const s of how.sounds ?? []) sounds.push({ ...(await hear(heard.shift()!, 180)), ...s });
    for (const [n, f] of files.entries()) {
      const own = isFigure(f) ? await drawn(f, n, how, (p) => tell(`drawing the 3D figure of clip ${n + 1}, ${Math.round(p * 100)}%`)).catch((e: Error) => ({ id: n + 1, name: f.name, why: e.message })) : null;
      if (own && "file" in own) made.set(n + 1, own.file);
      const c = own && "why" in own ? own : await open(own?.file ?? f, clips.length + 1), moves = own && "told" in own ? { moves: own.told.map((m) => ({ name: m.name, from: round(m.from), to: round(m.to) })), missing: own.missing, all: own.all } : {};
      if (isBad(c)) out.push({ clip: n + 1, name: f.name, bad: c.why }); else { clips.push(c); tell(`opened ${n + 1} of ${files.length}`); out.push({ clip: n + 1, name: f.name, kind: c.kind, seconds: round(c.seconds), width: c.width, height: c.height, sound: Boolean(c.heard), ...moves }); }
    }
    return out;
  },
  // The sound of the first clip for the listener, where there is no ffmpeg; take it with piece().
  async numbers(most: number) { const c = clips[0], x = c.heard ? await mono(c, 0, Math.min(c.seconds, most)) : new Float32Array(0); bytes = new Uint8Array(x.buffer, x.byteOffset, x.byteLength); return bytes.length; },
  async study() {
    await study(clips, { talk: true, signal: stays, onPart: (p) => tell(`looking at the clips, ${Math.round(p * 100)}%`) });
    const cells: { src: string; says: string }[] = [], out = [];
    for (const [n, c] of clips.entries()) {
      const looks = [...c.item!.looks].sort((a, b) => score(b) - score(a)), best: typeof looks = [];
      for (const l of looks) if (best.length < 5 && best.every((b) => Math.abs(b.at - l.at) > Math.max(0.8, c.seconds / 12))) best.push(l);
      best.sort((a, b) => a.at - b.at);
      for (let i = 0; i < 5; i++) cells.push(c.kind === "photo" ? { src: i ? "" : c.thumb, says: i ? "" : `clip ${n + 1}, photo` } : best[i] ? { src: await still(c, best[i].at, 360), says: `clip ${n + 1} at ${best[i].at.toFixed(1)} s, ${Math.round(score(best[i]) * 100)}` } : { src: "", says: "" });
      out.push({ clip: n + 1, light: round(looks.reduce((a, l) => a + l.light, 0) / looks.length), best: best.map((l) => ({ at: round(l.at, 1), points: Math.round(score(l) * 100) })), ...(c.item!.screen ? { screen: true } : {}), speech: (c.item!.speech ?? []).map(([a, b]) => [round(a, 1), round(b, 1)]) });
    }
    return { clips: out, sheet: await sheet(cells, 5, 220, 0.9) };
  },
  async film(a: Ask) {
    const canvas = document.createElement("canvas"), plan = a.plan && { ...a.plan, shots: a.plan.shots };
    film = await make({ ...a, wants: { ...a.wants, tune: tune?.id ?? "" }, tune, sounds, ...(await helpers()), plan, clips, canvas, signal: stays, onStep: (s, p) => tell(`${s === "look" ? "looking at the clips" : s === "music" ? "writing the music" : s === "film" ? "cutting the film" : "playing it back"}${p ? `, ${Math.round(p * 100)}%` : ""}`) });
    bytes = new Uint8Array(await film.blob.arrayBuffer());
    const { blob: _, ...rest } = film;
    return { ...rest, bytes: bytes.length, sheet: await edit.sheet() };
  },
  // One picture from the middle of every shot of the finished film.
  async sheet() {
    const f = film!, input = new Input({ source: new BlobSource(f.blob), formats: ALL_FORMATS }), cells: { src: string; says: string }[] = [], s = 300 / Math.max(f.width, f.height);
    try {
      let n = 0;
      for await (const p of pictures({ track: (await input.getPrimaryVideoTrack())! } as Clip, f.plan.shots.map((x) => (x.start + x.frames / 2) / f.plan.fps))) {
        const shot = f.plan.shots[n++], c = Object.assign(document.createElement("canvas"), { width: Math.round(f.width * s), height: Math.round(f.height * s) });
        if (p) { p.draw(c.getContext("2d")!, 0, 0, c.width, c.height); p.close(); }
        cells.push({ src: c.toDataURL("image/jpeg", 0.8), says: `shot ${n}, ${(shot.start / f.plan.fps).toFixed(1)} s, clip ${shot.item}` });
      }
    } finally { input.dispose(); }
    return sheet(cells, Math.min(6, Math.max(3, cells.length)), f.width > f.height ? 300 : 200);
  },
  // The clip a 3D figure became, for those who can't open the figure itself.
  async clip(n: number) { bytes = new Uint8Array(await made.get(n)!.arrayBuffer()); return bytes.length; },
  piece(from: number, long: number) { let s = ""; const part = bytes!.subarray(from, from + long); for (let i = 0; i < part.length; i += 32768) s += String.fromCharCode(...part.subarray(i, i + 32768)); return btoa(s); },
  // For HyperFrames: where each clip stands on the picture at the start and the end of its shot, and the whole sound as a WAV.
  async parts(a: { wants: Wants; plan: Plan; width: number; height: number }) {
    const { plan, width, height } = a, wants = { ...a.wants, tune: tune?.id ?? "" }, own = wants.sound === "music" && wants.style !== "talk" ? undefined : await clipSound(plan, clips, () => false, wants.clean), { speak } = await helpers();
    bytes = wav(await track(plan, wants, clips, own, wants.say.trim() && speak ? await speak(wants.say, wants.speaker).then((v) => (v.wave.length ? v : undefined)) : undefined, stays, cardsOf(plan, wants).placed, { tune, sounds }));
    const at = (n: number, shot: Plan["shots"][number]) => { const c = clips[shot.item - 1], m = camera(shot, n, plan.fps, c.kind === "photo", STYLES[wants.style].land), b = crop(c.width, c.height, width, height, m.across, m.down, m.zoom), s = width / b.w; return { x: round(-b.x * s), y: round(-b.y * s), scale: round(s, 5) }; };
    return { bytes: bytes.length, places: plan.shots.map((s) => ({ width: clips[s.item - 1].width, height: clips[s.item - 1].height, kind: clips[s.item - 1].kind, at: [0, Math.min(s.frames - 1, Math.round(plan.fps * 0.3)), ...(s.punch ? [s.punch[0], s.punch[0] + 0.25, s.punch[1], s.punch[1] + 0.45].map((t) => Math.min(s.frames - 1, Math.round(t * plan.fps))) : []), s.frames - 1].sort((a, b) => a - b).filter((n, i, all) => all.indexOf(n) === i).map((n) => ({ t: round(n / plan.fps, 3), ...at(n, s) })) })) };
  },
};
Object.assign(window, { edit, ready: true });
