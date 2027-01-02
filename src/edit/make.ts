// Makes the film on the device: picture by picture on a canvas, into the phone's own encoder, into an MP4. How long a
// picture takes to draw doesn't matter: a slow phone takes longer and the film is the same.
import { AudioBufferSink, AudioBufferSource, BlobSource, BufferTarget, CanvasSource, ALL_FORMATS, Input, Mp4OutputFormat, Output, Quality, canEncodeVideo, getFirstEncodableAudioCodec, type AudioCodec } from "mediabunny";
import { hook, ours, ownCards, placed, punched, said2cards, single, tidy, whole } from "./auto.ts";
import { cardAt, moveCards, refit, type Card } from "./cards.ts";
import { changeAll, exact, type Change, type Exact } from "./change.ts";
import { confetti, drawCard } from "./draw-cards.ts";
import { camera, crop, SIZES, type Shape, type Box } from "./frame.ts";
import { lookOf } from "./looks.ts";
import { drawMark, type Mark } from "./mark.ts";
import type { Two } from "./mix.ts";
import { backwards, listen, measure, paper, pictures, readWords, shake, type Clip, type HearWords, type Pen } from "./open.ts";
import { big, caption, fontsOf, grade, join } from "./paint.ts";
import { people, type Finder } from "./people.ts";
import { partFor, partUnder, type Sound, type Tune } from "./own-song.ts";
import { beatsFor, inOrder, makePlan, partOf, type Item, type Plan, type Shot } from "./plan.ts";
import { RATE } from "./song.ts";
import { both, secondOf, spareOf, type Second } from "./second.ts";
import { cast, headed, paired, rooms, type Cast } from "./two.ts";
import { paced, whenIn } from "./speed.ts";
import { furthest, held, steadied, type Move } from "./steady.ts";
import { joinAt, LENGTHS, STYLES } from "./styles.ts";
import { cardsOf, clipSound, endAt, settled, titleFor, track, VOICE_AT, type Voice } from "./track.ts";
import type { Speaker, Wants } from "./wants.ts";
import { captionLines, follow, lineAt, moreToHear, onlyNew, type Word } from "./words.ts";

export type Step = "look" | "music" | "film" | "check";
export type Wish = {
  clips: Clip[]; wants: Wants; canvas: HTMLCanvasElement; onStep: (s: Step, part: number) => void; signal: AbortSignal;
  quick?: boolean; // 720p: made faster, a smaller file
  fps?: number; mark?: Mark; // pictures a second, 30 when not said; the person's own mark in a corner
  asked?: Change[]; changes?: Change[]; // exact changes, clips and shots counted from 1. asked: by the numbers of the film as it is seen; changes: one after the other
  shots?: Exact[]; // every shot said exactly
  plan?: Plan; said?: Word[]; // a cut list and captions that are there already: a changed film
  otherPart?: boolean; // another part of the own song was asked for
  tune?: Tune; sounds?: Sound[]; // the person's own song (wants.tune says whether it is used), and single sounds
  keep?: { words: Word[]; plan: Plan }; // what was heard in an earlier cut, perhaps put right by hand: it goes with its clips into this one
  spoke?: { words: Word[]; long: number }; // captions of the same voice-over, put right by hand, and how long it was: another speaker takes another time
  from?: Plan; fromCards?: Card[]; // the film as it was seen and the cards in it, when it is cut anew: they find their clips again
  speak?: (text: string, who: Speaker) => Promise<Voice>; find?: Finder; hearWords?: HearWords;
  heard?: (Word[] | null)[]; // what is said in each clip, in the time of the clip, where somebody else listened already
};
// spoke: how long the voice-over is. notes: changes that could not be made, in words. said: the captions. quiet: captions were wanted and nobody was heard. left: clips that aren't in it.
export type Film = { blob: Blob; plan: Plan; wants: Wants; said: Word[]; quiet: boolean; notes: string[]; width: number; height: number; sound: AudioCodec | null; left: number; spoke?: number; took: Record<Step, number>; wrong: string[] };
export class Trouble extends Error {}

const BITS = 10_000_000; // a second of a 1080p film with 30 pictures; 60 take half as much again
const now = () => performance.now() / 1000;
const pause = () => new Promise((r) => setTimeout(r, 0)); // lets the page paint and a tap on Stop through

// 1080p where the phone can; otherwise, or when it should be quick, two thirds of it.
async function size(shape: Shape, quick = false): Promise<[number, number]> {
  const [w, h] = SIZES[shape];
  for (const s of quick ? [2 / 3] : [1, 2 / 3]) { const [a, b] = [Math.round((w * s) / 2) * 2, Math.round((h * s) / 2) * 2]; if (await canEncodeVideo("avc", { width: a, height: b, quality: new Quality({ bitrate: Math.round(BITS * s * s) }) })) return [a, b]; }
  throw new Trouble("This browser can't write a video. On an iPhone you need iOS 26 or newer; on Android or a computer, use Chrome.");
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

const mono16 = async (x: Two, seconds: number): Promise<Float32Array> => { // what the caption AI listens to
  const off = new OfflineAudioContext(1, Math.round(seconds * 16_000), 16_000), b = off.createBuffer(2, x.L.length, RATE), s = off.createBufferSource();
  b.copyToChannel(Float32Array.from(x.L), 0); b.copyToChannel(Float32Array.from(x.R), 1); s.buffer = b; s.connect(off.destination); s.start();
  return (await off.startRendering()).getChannelData(0);
};

// Looks at every clip and says what is in it. Done once for each clip: another version is made from the same numbers.
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
export async function study(clips: Clip[], o: Pick<Wish, "find" | "signal"> & { talk: boolean; onPart?: (part: number) => void }): Promise<Item[]> {
  const stop = () => o.signal.aborted, items: Item[] = [];
  for (const [n, c] of clips.entries()) {
    o.signal.throwIfAborted();
    const part = (from: number, share: number) => (p: number) => o.onPart?.((n + from + p * share) / clips.length), some = o.talk && c.heard ? 0.5 : 1; // one long clip is half looked at, half listened to
    items.push(await measure(c, stop, clips.length, part(0, some)));
    if (o.talk) await listen(c, stop, part(some, 1 - some));
    if (o.find) await people(c, o.find, stop).catch(() => {}); // without it the crop follows the details, as before
    o.onPart?.((n + 1) / clips.length);
  }
  o.signal.throwIfAborted();
  return items;
}

export async function make(o: Wish): Promise<Film> {
  const { clips, canvas, signal, onStep } = o, took = { look: 0, music: 0, film: 0, check: 0 }, stop = () => signal.aborted;
  let wants = o.wants, told: Word[] | undefined, fresh: Card[] = []; // told: the captions, when the whole edit was worked out from what is said
  const look = lookOf(wants.style, wants.look), timed = async <T>(s: Step, job: () => Promise<T>): Promise<T> => { onStep(s, 0); await pause(); signal.throwIfAborted(); const t = now(); try { return await job(); } finally { took[s] = now() - t; } };
  const [w, h] = await size(wants.shape, o.quick), voice = wants.say.trim() && o.speak ? await o.speak(wants.say, wants.speaker).then((v) => (v.wave.length ? v : undefined)) : undefined;
  // A voice-over longer than the film makes the film longer, up to the next length there is.
  if (wants.tune && !o.tune) throw new Trouble("Your song isn't here any more. Pick it again, or take our music.");
  const notes: string[] = [], own = wants.tune && wants.sound !== "clips" ? o.tune : undefined, like = STYLES[wants.style].bpm, bpm = own && !o.plan ? partFor(own, wants.seconds, wants.song, { like }).bpm : undefined;
  const seconds = voice ? Math.max(wants.seconds, LENGTHS.find((l) => (bpm ? (beatsFor(l, bpm) * 60) / bpm : l) >= voice.seconds + VOICE_AT + 0.5) ?? 60) : wants.seconds;
  if (wants.say.trim() && o.speak && !voice) notes.push("The voice reads English letters and numbers only, so there is no voice-over.");
  let pairs: Cast | null = null; // two clips in one picture: who is cut, and who comes along
  const stay = (items: Item[]) => (pairs ? pairs.mine : items.filter((_, n) => !wants.out.includes(n + 1)));
  // The whole edit from what is said. Nobody speaks: then it is a film of the best moments, as always.
  const auto = async (items: Item[]): Promise<Plan | null> => {
    const mine = stay(items), speaks = clips.filter((c) => mine.includes(c.item!) && c.item!.speech?.length);
    let more = false;
    for (const [n, c] of clips.entries()) if (o.heard?.[n] && c.heard) c.item!.words = single(o.heard[n]);
    if (o.hearWords || o.heard) for (const [n, c] of speaks.entries()) more = (await readWords(c, c.item!.words ? null : o.hearWords ?? null, signal, (p) => onStep("look", 0.5 + (0.5 * (n + p)) / speaks.length))) || more;
    const now = tidy(mine).map((i) => (o.hearWords && i.words && !i.words.length ? { ...i, speech: [] } : i)), said = now.some((i) => i.words?.length), ask = { fps: o.fps, style: "talk" as const, seconds, seed: wants.seed };
    if (wants.say.trim() || !(said || (!o.hearWords && !o.heard && speaks.length))) {
      notes.push(wants.say.trim() ? "There is a voice-over, so the film is cut to that." : "Nobody speaks in your clips, so this is a film of their best moments.");
      wants = { ...wants, auto: false, style: wants.style === "talk" ? "promo" : wants.style, captions: Boolean(wants.say.trim()) && wants.captions, seconds: Math.min(30, seconds) };
      return makePlan(mine, { fps: o.fps, style: wants.style, seconds: voice ? seconds : wants.seconds, bpm, seed: wants.seed, inTurn: wants.inTurn, pace: wants.pace, least: voice && voice.seconds + VOICE_AT + 0.5 });
    }
    wants = { ...wants, style: "talk" };
    if (!said) notes.push("The pauses are out. Captions, zooms and the title need the small AI that listens, and it isn't here.");
    if (more) notes.push("Only the first six minutes of talking were listened to.");
    let plan = makePlan(now, { ...ask, bpm, lay: 2.4 });
    if (!plan || !said) return plan;
    plan = whole(plan, placed(now, plan), plan.seconds > seconds - 0.2);
    const heard = placed(now, plan);
    plan = punched(plan, heard);
    if (!wants.words.trim() || ours(wants.words, items)) wants = { ...wants, words: hook(heard) };
    wants = { ...wants, cards: ownCards(wants.cards, items) };
    fresh = said2cards(heard, plan, titleFor(plan, wants));
    told = heard;
    return plan;
  };
  let plan = await timed("look", async () => {
    await Promise.all([...new Set([look, lookOf("product", wants.look), lookOf("talk", wants.look)].flatMap(fontsOf))].map((f) => document.fonts.load(f, `A${wants.words}${wants.end}${JSON.stringify(wants.cards)}`).catch(() => [])));
    const items = await study(clips, { ...o, talk: wants.style === "talk" || wants.auto, onPart: (p) => onStep("look", wants.auto && o.hearWords ? p * 0.5 : p) });
    if (!o.plan && !o.shots) { const c = cast(items, wants.pair, wants.out); if (typeof c === "string") { notes.push(c); wants = { ...wants, pair: null }; } else pairs = c; }
    if (wants.auto && !o.plan && !o.shots) return auto(items);
    if (o.shots && !o.plan) { const p = exact(o.shots, items, { fps: o.fps, bpm: bpm ?? like, seed: wants.seed }); if (typeof p === "string") throw new Trouble(p); return p; }
    return o.plan ?? makePlan(stay(items), { fps: o.fps, style: wants.style, seconds, bpm, seed: wants.seed, inTurn: wants.inTurn, pace: wants.pace, least: voice && voice.seconds + VOICE_AT + 0.5 });
  });
  if (!plan) throw new Trouble(wants.out.length ? "There isn't enough to make a film without the clips that stay out. Say “use all my clips”, or add a few more." : "There isn't enough to make a film. Add a few more photos, or clips longer than one second.");
  const talked = wants.style === "talk" && !o.plan && !o.shots ? partOf(stay(clips.map((x) => x.item!)), seconds, wants.seed) : null;
  if (talked) notes.push(`There is much more talking than fits. This film starts at ${clock(talked.from)} of clip ${clips.findIndex((c) => c.id === talked.item) + 1}. Another version takes the next part.`);
  const items = clips.map((x) => x.item!), rims: Change[] = o.plan || o.shots ? [] : [...(wants.open ? [{ do: "open" as const, clip: wants.open }] : []), ...(wants.close ? [{ do: "close" as const, clip: wants.close }] : [])];
  if (!o.plan && !o.shots && wants.inTurn && wants.style !== "talk" && !inOrder(plan, items.map((i) => i.id))) notes.push("The clips couldn't all stay in your order: some are too short for it.");
  if (pairs) plan = paired(plan, items, pairs, wants.pair!.clip);
  const all = changeAll(plan, items, [...rims, ...(o.asked ?? []).filter((c) => !rims.some((e) => e.do === c.do))], wants.seed);
  plan = all.plan; notes.push(...all.notes);
  // A card goes along with its shot. In a cut that is new, its number is meant in the new cut.
  if (o.plan) wants = { ...wants, cards: moveCards(wants.cards, all.now) };
  for (const c of o.changes ?? []) { const next = changeAll(plan, items, [c], wants.seed); notes.push(...next.notes); plan = next.plan; if (o.plan) wants = { ...wants, cards: moveCards(wants.cards, next.now) }; }
  if (o.from && !o.plan) wants = { ...wants, cards: refit(wants.cards, o.from, plan, o.fromCards) };
  wants = { ...wants, cards: [...wants.cards, ...fresh.filter((c) => !wants.cards.some((x) => x.shot === c.shot))] };
  if (!o.plan && !o.shots) plan = paced(plan, items, wants.speed);
  wants = settled(plan, wants);
  const { placed: cards, notes: lost } = cardsOf(plan, wants);
  notes.push(...lost);

  if (voice && voice.seconds + VOICE_AT > plan.seconds + 0.05) notes.push("The voice-over is longer than the film, so its end is cut off. Write fewer words, or make the film longer.");

  if (own && o.otherPart) notes.push(partUnder(own, plan, wants.song).parts > 1 ? "This is another part of your own song. For our music, take your song out." : "Your song is only long enough for this one part.");
  for (const [n, s] of (o.sounds ?? []).entries()) if (s.at >= plan.seconds) notes.push(`Sound ${n + 1} is at ${clock(s.at)}, after the end of the film, so it isn't heard.`);
  const kept = voice ? undefined : o.keep, cut: Plan = plan;
  let said: Word[] = (wants.captions && !o.keep ? told : undefined) ?? o.said ?? (kept ? follow(kept.words, kept.plan, cut) : []), quiet = false;
  const tune = await timed("music", async () => {
    // Captions without a voice-over are for what is said in the clips: then that must be heard too, even if only music was asked for.
    const listen = wants.captions && !voice && Boolean(o.hearWords);
    let own = wants.sound === "music" && wants.style !== "talk" && !listen ? undefined : await clipSound(plan, clips, stop, wants.clean);
    if (wants.captions && !o.said && !(told && !kept) && (!kept || (o.hearWords && moreToHear(kept.plan, cut)))) {
      if (voice && o.spoke) { const k = voice.seconds / o.spoke.long, at = (t: number) => VOICE_AT + (t - VOICE_AT) * k; said = o.spoke.words.map((x) => ({ ...x, at: at(x.at), to: at(x.to) })); }
      else if (voice) said = voice.words.map((x) => ({ ...x, at: x.at + VOICE_AT, to: x.to + VOICE_AT }));
      else if (own && o.hearWords) { const heard = await o.hearWords(await mono16(own, cut.seconds), { signal, onPart: (p) => onStep("music", p * 0.8) }); said = kept ? [...said, ...onlyNew(heard, kept.plan, cut)].sort((a, b) => a.at - b.at) : heard; }
      signal.throwIfAborted();
      quiet = !said.length;
      if (listen && said.length && wants.style !== "talk") notes.push("Somebody speaks in your clips. The Talking style keeps every sentence whole and in order.");
    }
    const mix = listen && said.length && wants.sound === "music" && wants.style !== "talk" ? { ...wants, sound: "both" as const } : wants;
    if (mix === wants && wants.sound === "music" && wants.style !== "talk") own = undefined;
    const st = await track(plan, mix, clips, own, voice, signal, cards, o), b = new AudioBuffer({ length: st.L.length, numberOfChannels: 2, sampleRate: RATE });
    b.copyToChannel(Float32Array.from(st.L), 0); b.copyToChannel(Float32Array.from(st.R), 1);
    return b;
  });
  const rows = wants.captions ? captionLines(said, plan.seconds) : [], style = STYLES[wants.style], ends = wants.end.trim() ? endAt(plan) : Infinity;

  const sound = await getFirstEncodableAudioCodec(["aac", "opus"], { numberOfChannels: 2, sampleRate: 48_000 });
  const target = new BufferTarget(), out = new Output({ format: new Mp4OutputFormat({ fastStart: "in-memory" }), target });
  const spare = spareOf(w, h), before = Object.assign(document.createElement("canvas"), { width: w, height: h }), keep = before.getContext("2d", { alpha: false })!;
  await timed("film", async () => {
    Object.assign(canvas, { width: w, height: h });
    const pen = canvas.getContext("2d", { alpha: false })!;
    pen.imageSmoothingQuality = "high";
    const film = new CanvasSource(canvas, { codec: "avc", quality: new Quality({ bitrate: Math.round((BITS * w * h * (plan.fps > 30 ? 1.5 : 1)) / (1080 * 1920)) }), keyFrameInterval: 1 });
    const heard = sound ? new AudioBufferSource({ codec: sound, quality: new Quality({ bitrate: 192_000 }), transform: { sampleRate: 48_000 } }) : null;
    out.addVideoTrack(film, { frameRate: plan.fps });
    if (heard) out.addAudioTrack(heard);
    await out.start();
    const playing = heard?.add(tune).then(() => heard.close());
    playing?.catch(() => {}); // seen below, once the pictures are done
    const until = titleFor(plan, wants);
    const frame = async (shot: Shot, n: number, c: Clip, pw: number, ph: number, nth: number, draw: ((b: ReturnType<typeof crop>, pen: Pen, w: number, h: number) => void) | null, beside: Second | null, calm?: { back: Move[]; most: Move } | null) => {
      const cam = camera(shot, n, plan.fps, c.kind === "photo", style.land), at = shot.start + n, t = at / plan.fps;
      if (draw) { // a picture the clip lacks: the one before stays on the canvas, words and all
        paper(pen, w, h);
        const put = calm?.back[n], own = (pen: Pen, w: number, h: number) => {
          const b = crop(pw, ph, w, h, cam.across, shot.two?.lift ? headed(cam.down) : cam.down, cam.zoom);
          if (!calm || !put) return draw(b, pen, w, h);
          const k = held(b, pw, ph, put, calm.most), all = { x: k.x - k.rim, y: k.y - k.rim, w: k.w + 2 * k.rim, h: k.h + 2 * k.rim }; // a little more than the picture, turned about its middle
          pen.save(); pen.translate(w / 2, h / 2); pen.rotate(put.turn); pen.scale(all.w / k.w, all.h / k.h); pen.translate(-w / 2, -h / 2);
          draw(all, pen, w, h);
          pen.restore();
        };
        let small: Box | undefined; // words keep clear of the picture in the corner
        if (beside && shot.two) { const r = rooms(w, h, shot.two, beside.size, [c.width, c.height], shot.across, rows.length > 0); both(pen, r, shot.two, beside, (p) => own(p, r.own.w, r.own.h), c.item?.screen, spare.pen); small = shot.two.how === "corner" ? (shot.two.small ? r.own : r.other) : undefined; } else own(pen, w, h);
        grade(pen, w, h, wants.style, wants, lightOf(c, shot));
        if (n === shot.frames - 1) keep.drawImage(canvas, 0, 0);
        if (nth) join(pen, w, h, joinAt(plan, nth, wants.style, wants.join), before, n, plan.fps, shot.frames, nth % 2 === 1);
        const line = t < ends ? lineAt(rows, t) : undefined, title = wants.words.trim() && t < until, card = cardAt(cards, t);
        if (title) big(pen, w, h, wants.words.trim(), wants.style, look, t, until - t, false, undefined, wants.auto, small);
        if (card) drawCard(pen, w, h, card.card, look, t - card.at, card.to - t, rows.length > 0, wants.auto);
        if (line && (!title || wants.auto)) caption(pen, w, h, line, wants.style, wants.look, t);
        if (o.mark) drawMark(pen, w, h, o.mark);
        const party = () => { if (wants.confetti && t >= endAt(plan)) confetti(pen, w, h, look, t - endAt(plan), wants.seed); };
        if (t >= ends) big(pen, w, h, wants.end.trim(), wants.style, look, t - ends, Infinity, true, party); else party();
      }
      await film.add(t, 1 / plan.fps);
      if (at % 6 === 0) { onStep("film", at / plan.frames); await pause(); }
      signal.throwIfAborted();
    };
    for (const [nth, shot] of plan.shots.entries()) {
      const c = clips.find((x) => x.id === shot.item)!, other = shot.two && clips.find((x) => x.id === shot.two!.item);
      const beside = other ? await secondOf(other, shot.two!, shot.frames, plan.fps, w, h) : null;
      try {
      if (c.load) {
        const p = await c.load(w, h, shot.across, shot.down), here = { ...shot, across: p.across, down: p.down };
        try { for (let n = 0; n < shot.frames; n++) { await beside?.next(); await frame(here, n, c, p.picture.width, p.picture.height, nth, (b, pen, w, h) => pen.drawImage(p.picture, b.x, b.y, b.w, b.h, 0, 0, w, h), beside); } } finally { p.close(); }
        continue;
      }
      let n = 0, seen = false;
      const long = shot.frames / plan.fps, at = Array.from({ length: shot.frames }, (_, i) => shot.from + whenIn(i / plan.fps, long, shot.speed)), turned = shot.speed === "back";
      const back = (shot.steady ?? wants.steady) && shot.two?.how !== "behind" && shot.speed !== "still" && shot.frames > 5 ? steadied(await shake(c, turned ? [...at].reverse() : at, stop), plan.fps) : null, calm = back && { back: turned ? back.reverse() : back, most: furthest(back) };
      for await (const p of turned ? backwards(c, at, Math.max(w, h) * 1.2) : pictures(c, at)) {
        try {
          if (p) seen = true;
          if (!seen) throw new Trouble(`“${c.name}” stopped playing in the middle. Take it out and try again.`);
          await beside?.next();
          await frame(shot, n++, c, p?.displayWidth ?? 1, p?.displayHeight ?? 1, nth, p && ((b, pen, w, h) => p.draw(pen, b.x, b.y, b.w, b.h, 0, 0, w, h)), beside, calm);
        } finally { p?.close(); }
      }
      } finally { await beside?.close(); }
    }
    film.close();
    await playing;
    await out.finalize();
  }).catch(async (e) => { if (out.state !== "finalized") await out.cancel().catch(() => {}); throw e; }).finally(() => { spare.close(); before.width = before.height = 0; });

  const blob = new Blob([target.buffer!], { type: "video/mp4" });
  const wrong = await timed("check", () => check(blob, plan, Boolean(sound), signal));
  signal.throwIfAborted();
  return { blob, plan, wants, said, spoke: voice?.seconds, quiet, notes, width: w, height: h, sound, left: clips.length - new Set(plan.shots.flatMap((s) => [s.item, ...(s.two ? [s.two.item] : [])])).size, took, wrong };
}
// How light a shot was filmed, from the looks nearest to it.
const lightOf = (c: Clip, s: Shot) => c.item?.looks.reduce((a, b) => (Math.abs(b.at - s.from) < Math.abs(a.at - s.from) ? b : a))?.light ?? 0.5;
