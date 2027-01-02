// What the studio can do, for the plain command (studio.mjs) and for MCP (mcp.mjs). Each tool: what it says of itself, its
// arguments, and the work. Films are made by the same engine as in the app (engine/index.html), in a Chrome without a window.
import { randomUUID } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CARDS, CARD_KINDS, FIXES, HOW_IDS, JOIN_IDS, LENGTHS, LOOKS, LOOK_IDS, PLACES, PROMPTS, STYLES, STYLE_IDS, WANTS, ask, mixed } from './engine/brain.mjs';
import { openPage } from './chrome.mjs';
import { hasFfmpeg, measure, playable, probe, readable, shrink, withAac } from './ffmpeg.mjs';
import { FILM3D, film3d } from './film3d.mjs';
import { handbook } from './handbook.mjs';
import { wordsOf } from './listen.mjs';
import { project } from './hyperframes.mjs';

const HERE = dirname(fileURLToPath(import.meta.url)), ENGINE = join(HERE, 'engine/index.html');
class Refused extends Error {}
const no = (text) => { throw new Refused(text); };
const str = (says, more = {}) => ({ type: 'string', description: says, ...more }), num = (says, more = {}) => ({ type: 'number', description: says, ...more }), bool = (says) => ({ type: 'boolean', description: says });
const FILES = { type: 'array', items: { type: 'string' }, minItems: 1, maxItems: 20, description: 'Photos, videos and 3D figures with moves (.glb, as Comet Kit makes them) on this computer, 1 to 20. The first is clip 1.' };
const MOVES = { type: 'array', items: str('Move', { maxLength: 60 }), minItems: 1, maxItems: 8, description: 'For 3D figures: the moves to show, in this order, by the names look_at_clips gives, such as ["walk","strike"]. Left out: up to five that show a figure well.' };
const MUSIC = str("A song for under the film instead of the studio's own music: a sound file on this computer, such as one of Comet Kit's make_song. The best part of its first five minutes is taken and the cuts fall on its beat; `shots` of your own stay as you give them. In change_film \"\" takes the studio's music again.");
const SOUNDS = { type: 'array', maxItems: 20, description: "Single sounds at a second of the film, such as Comet Kit's make_sound: [{\"file\":\"coin.wav\",\"at\":2.5}]. In change_film this is the whole new list.", items: { type: 'object', additionalProperties: false, required: ['file', 'at'], properties: { file: str('A sound file on this computer'), at: num('Second of the film', { minimum: 0, maximum: 180 }), loud: num('1 as it is, 0.5 half', { minimum: 0.05, maximum: 3 }), speaks: bool('Somebody speaks in it: the music steps back') } } };
const is3d = (f) => /\.glb$/i.test(f);
const CARD = { type: 'object', additionalProperties: false, required: ['kind'], properties: {
  kind: str(CARD_KINDS.map((k) => `${k}: ${CARDS[k].says.toLowerCase()}`).join('; '), { enum: CARD_KINDS }), shot: num('The shot it comes in with; 0 or left out: where it fits', { minimum: 0, maximum: 400 }), text: str('The main words; for number the number itself, "1,200+"; for count the last word', { maxLength: 160 }),
  sub: str('Smaller words: who that is, who said it, what costs it, what is counted', { maxLength: 100 }), items: { type: 'array', items: str('A point, or the name of a bar', { maxLength: 60 }), maxItems: 6, description: 'points: up to 4; bars: up to 6 names' }, values: { type: 'array', items: num('A bar', { minimum: 0 }), maxItems: 6, description: 'bars: one number for each name' },
  from: num('count: the first number', { minimum: 1, maximum: 9 }), seconds: num('How long it stays, else as long as it takes to read', { minimum: 1, maximum: 20 }) } };
const n = (says) => num(says, { minimum: 1, maximum: 400 });
const HOW_SAYS = 'side: side by side, one over the other in an upright film; corner: the other clip small in a corner; behind: green screen, the other clip comes behind the person of this one, who was filmed before a green or blue screen';
const WANT = {
  type: 'object', additionalProperties: false, description: 'The same as the prompt, as exact values. Wins over the prompt.',
  properties: {
    style: str('The look, the music and the rhythm', { enum: STYLE_IDS }), look: str(`How words and cards look. style: as the style has it; ${LOOK_IDS.slice(1).map((l) => `${l}: ${LOOKS[l].says.toLowerCase()}`).join('; ')}`, { enum: LOOK_IDS }), join: str('How one shot becomes the next. style: as the style has it, with its second kind where a new part begins', { enum: ['style', ...JOIN_IDS] }),
    cards: { type: 'array', items: CARD, maxItems: 12, description: 'Moving cards over the film, one at a time. In change_film this is the whole new list.' }, confetti: bool('Confetti at the end'), shape: str('upright 1080x1920, square 1080x1080, wide 1920x1080', { enum: ['upright', 'square', 'wide'] }), seconds: num('The longest the film may be', { enum: LENGTHS }),
    words: str('Big words at the start', { maxLength: 80 }), end: str('Big words at the end', { maxLength: 80 }), say: str('Voice-over, spoken by a voice made of math', { maxLength: 400 }), speaker: str('Who speaks', { enum: ['her', 'him', 'robot'] }),
    loud: num('-1 quieter music, 0, 1 louder', { enum: [-1, 0, 1] }),
    auto: bool('The whole edit of somebody talking, worked out from what is said: pauses, ums and failed takes out, captions with strong words, zooms, title, cards. The words are listened to on this computer'),
    sound: str("music; both: music and the clips' own sound; clips: no music", { enum: ['music', 'both', 'clips'] }), effects: bool('Small sounds on the cuts'), captions: bool('Captions, from the voice-over or from `said`'),
    pace: num('-1 slower cuts, 0, 1 faster', { enum: [-1, 0, 1] }), speed: str('"": as filmed; slow: every video in slow motion; ramp: shots rush in, slow down and rush out', { enum: ['', 'slow', 'ramp'] }), steady: bool('Take the shaking of the hand out of the clips'), clean: bool('Take the noise out from behind the voices in the clips'), inTurn: bool('Keep the clips in the order given'), pair: { type: ['object', 'null'], additionalProperties: false, required: ['how', 'with'], description: `Two clips in one picture through the whole film; null: no. ${HOW_SAYS}. The clip named in \`with\` is then not a shot of its own. When only that one speaks, it is the one that is cut and heard.`, properties: { how: str('How', { enum: HOW_IDS }), with: n('The second clip'), clip: num('Only together with this clip; 0: with all others', { minimum: 0, maximum: 400 }), place: str('corner: which one', { enum: PLACES }) } }, out: { type: 'array', items: num('Clip', { minimum: 1, maximum: 20 }), maxItems: 20, description: 'Clips that stay out, by number' }, open: num('The clip that opens the film, 0: the best', { minimum: 0, maximum: 20 }), close: num('The clip that ends it, 0: the best', { minimum: 0, maximum: 20 }), light: num('-1 darker to 1 brighter', { minimum: -1, maximum: 1 }), warm: num('-1 cooler to 1 warmer', { minimum: -1, maximum: 1 }), colour: num('-1 black and white to 1 strong', { minimum: -1, maximum: 1 }), seed: num('Another number: another song and another choice', { minimum: 1, maximum: 9999 }),
  },
};
const SPEEDS = ['slow', 'slower', 'fast', 'ramp', 'back', 'still'], SPEED_SAYS = 'How time runs in the shot; the clip\'s own sound rests then. slow: half as fast; slower: a third; fast: twice, and it needs twice the seconds of its clip; ramp: rushes, slow in the middle, rushes; back: backwards; still: one moment stands still';
const SHOTS = { type: 'array', minItems: 1, maxItems: 120, description: 'Every shot said exactly, one after the other; then nothing is chosen for you.', items: { type: 'object', additionalProperties: false, required: ['clip', 'seconds'], properties: { clip: n('Number of the clip'), from: num('Second of the clip where the shot starts', { minimum: 0 }), seconds: num('How long', { minimum: 0.2, maximum: 60 }), zoom: num('1 to 3, closer', { minimum: 1, maximum: 3 }), across: num('What stays in the picture when it is cut to shape: 0 left to 1 right', { minimum: 0, maximum: 1 }), down: num('0 top to 1 bottom', { minimum: 0, maximum: 1 }), speed: str(SPEED_SAYS, { enum: SPEEDS }), steady: bool('Take the shaking out of it'), two: { type: 'object', additionalProperties: false, required: ['clip', 'how'], description: `A second clip in the same picture. ${HOW_SAYS}`, properties: { clip: n('The other clip'), how: str('How', { enum: HOW_IDS }), place: str('corner: which one', { enum: PLACES }), from: num('Second of the other clip; else the same second as this one', { minimum: 0 }) } } } } };
const CHANGES = { type: 'array', maxItems: 60, description: 'Exact changes, done in this order. Shots and clips count from 1. {"do":"out","shot":2} {"do":"swap","shot":1,"with":3} {"do":"move","shot":5,"to":1} {"do":"length","shot":2,"seconds":3} or "by":-0.5, {"do":"moment","shot":3} another moment of the same clip, {"do":"from","shot":3,"from":4.5} {"do":"clip","shot":1,"clip":4,"from":2} {"do":"zoom","shot":2,"zoom":1.3} {"do":"speed","shot":2,"speed":"slow"} {"do":"steady","shot":2} {"do":"pair","shot":2,"clip":3,"how":"side"} a second clip in the same picture, {"do":"single","shot":2} only one again, {"do":"open","clip":2} {"do":"close","clip":5}', items: { type: 'object', additionalProperties: false, required: ['do'], properties: { do: str('What', { enum: ['out', 'swap', 'move', 'length', 'moment', 'from', 'clip', 'zoom', 'speed', 'steady', 'pair', 'single', 'open', 'close'] }), shot: n('Shot'), with: n('The other shot'), to: n('New place'), seconds: num('New length', { minimum: 0.2, maximum: 60 }), by: num('Longer or shorter by', { minimum: -60, maximum: 60 }), clip: n('Clip'), from: num('Second of the clip', { minimum: 0 }), zoom: num('1 to 3', { minimum: 1, maximum: 3 }), speed: str(`${SPEED_SAYS}; normal: as filmed`, { enum: [...SPEEDS, 'normal'] }), on: bool('steady: false leaves it as it was filmed'), how: str(`pair: ${HOW_SAYS}`, { enum: HOW_IDS }), place: str('pair, corner: which one', { enum: PLACES }) } } };
const TRANSCRIPTS = { type: 'array', maxItems: 40, description: 'Not needed: auto listens by itself. For words you know better: one file for each clip in order, "" for none. A .json list of words with start and end in seconds of the CLIP, as `listen` or `npx hyperframes transcribe` writes it.', items: str('Path of the .json, or ""') };
const wordsIn = (f) => { if (!f) return null; const p = resolve(f); if (!existsSync(p)) no(`The transcript is not there: ${f}`); let x; try { x = JSON.parse(readFileSync(p, 'utf8')); } catch { no(`${f} is not JSON.`); } const all = (Array.isArray(x) ? x : x?.words ?? []).map((w) => ({ at: +(w.start ?? w.at), to: +(w.end ?? w.to), text: String(w.text ?? w.word ?? '') })).filter((w) => w.to >= w.at && w.text.trim()); return all.length ? all : no(`${f} has no words with start and end.`); };
// What is said in the clips, for the whole edit of somebody talking. Without the listener the film is made all the same, and it is said.
const SOUNDLESS = /\.(glb|jpe?g|png|webp|gif|avif|heic|bmp)$/i;
async function listened(list, ctx) {
  const out = [], notes = [];
  for (const f of list) try { out.push(SOUNDLESS.test(f) ? null : (await hearing(f, ctx)).words); } catch (e) {
    ctx.signal?.throwIfAborted();
    return { notes: [`Nothing could be listened to: ${e.message}. So only the pauses are cut out, without captions or a title from what is said. Tell the person so.`] };
  }
  return { words: out, notes };
}
const SAID = { type: 'array', maxItems: 600, description: 'Captions you know: words with the second of the FILM they are said at.', items: { type: 'object', additionalProperties: false, required: ['at', 'to', 'text'], properties: { at: num('Start', { minimum: 0 }), to: num('End', { minimum: 0 }), text: str('One word', { maxLength: 60 }) } } };
const PROMPT = str('In plain words, for example: Promo for Reels, 15 seconds. Start with "Big sale". Another moment for shot 3. What stands in quotes is taken word for word. See the tool prompts.', { maxLength: 2000 });
const MB = num('The biggest the file may be, in MB', { minimum: 1, maximum: 2000 });
const OUT = str('Where the film goes, ending in .mp4'), FILM = str('A film this studio made, the .mp4 (its .film.json stands beside it)');

/** The argument against its schema: the first thing that is wrong, in words. */
export function wrongIn(v, s, at = '') {
  const is = Array.isArray(v) ? 'array' : v === null ? 'null' : typeof v, name = at || 'The arguments';
  if (Array.isArray(s.type)) return s.type.includes(is) ? (is === 'null' ? null : wrongIn(v, { ...s, type: is }, at)) : `${name} must be ${s.type.join(' or ')}.`;
  if (s.type !== is) return `${name} must be ${/^[ao]/.test(s.type) ? 'an' : 'a'} ${s.type}.`;
  if (s.enum && !s.enum.includes(v)) return `${name} must be one of: ${s.enum.join(', ')}.`;
  if (is === 'number' && (!Number.isFinite(v) || v < (s.minimum ?? -Infinity) || v > (s.maximum ?? Infinity))) return `${name} must be ${s.minimum ?? 'any'} to ${s.maximum ?? 'any'}.`;
  if (is === 'string' && v.length > (s.maxLength ?? 4000)) return `${name} is too long, ${s.maxLength ?? 4000} letters at most.`;
  if (is === 'array') { if (v.length < (s.minItems ?? 0) || v.length > (s.maxItems ?? 1000)) return `${name} must have ${s.minItems ?? 0} to ${s.maxItems} entries.`; for (const [i, x] of v.entries()) { const w = wrongIn(x, s.items, `${at}[${i + 1}]`); if (w) return w; } }
  if (is === 'object') {
    for (const k of s.required ?? []) if (v[k] === undefined) return `${at ? `${at}.` : ''}${k} is missing.`;
    for (const [k, x] of Object.entries(v)) { const p = s.properties?.[k]; if (!p) return `${at ? `${at}.` : ''}${k} is not known here. Known: ${Object.keys(s.properties ?? {}).join(', ')}.`; const w = wrongIn(x, p, `${at ? `${at}.` : ''}${k}`); if (w) return w; }
  }
  return null;
}

const jsonOf = (film) => film.replace(/\.mp4$/i, '.film.json');
const outOf = (out) => { const p = resolve(out); if (extname(p).toLowerCase() !== '.mp4') no('out must end in .mp4.'); return p; };
const filesOf = (files) => files.map((f, i) => { const p = resolve(f); if (!existsSync(p) || !statSync(p).isFile()) no(`File ${i + 1} is not there: ${f}`); return p; });
function memory(film) {
  const p = jsonOf(resolve(film));
  if (p === resolve(film) || !existsSync(p)) no(`${film}: no ${basename(p)} beside it. Only films made by this studio can be changed; make one with make_film.`);
  let m; try { m = JSON.parse(readFileSync(p, 'utf8')); } catch { no(`${p} can't be read.`); }
  if (m.made === 'ghost-auto-edit' && m.scene) no(`${film} is a 3D film. Its plan stands in ${p} under "scene": change that and give it to make_3d_film with the same out.`);
  if (m.made !== 'ghost-auto-edit' || !m.plan?.shots || !Array.isArray(m.files)) no(`${p} is not a film of this studio.`);
  m.wants = { ...WANTS, ...m.wants };
  return m;
}
// The person's own files are never written over, and nothing else that this studio did not make.
const real = (p) => { try { return realpathSync(p); } catch { return p; } };
const ours = (out) => { try { return JSON.parse(readFileSync(jsonOf(out), 'utf8')).made === 'ghost-auto-edit'; } catch { return false; } };
const SHEET = Buffer.from('made by ghost-auto-edit'), mine = (p) => { try { return readFileSync(p).subarray(0, 64).includes(SHEET); } catch { return false; } }; // a picture of this studio says so in a comment at its start
const signed = (jpeg) => Buffer.concat([jpeg.subarray(0, 2), Buffer.from([0xff, 0xfe, 0, SHEET.length + 2]), SHEET, jpeg.subarray(2)]);
const sheetOf = (out) => out.replace(/\.mp4$/i, '.sheet.jpg');
function free(out, files) {
  const own = new Set(files.map(real));
  for (const p of [out, sheetOf(out), jsonOf(out)]) if (own.has(real(p))) no(`${p} is one of the person's files; give the film another name.`);
  if (!ours(out)) for (const p of [out, sheetOf(out), jsonOf(out)]) if (existsSync(p)) no(`${p} is there already and was not made here; give the film another name.`);
  return out;
}
const emptyOrNew = (to) => { if (existsSync(to) && (!statSync(to).isDirectory() || readdirSync(to).length)) no(`${to} is not empty. Give a new folder.`); return to; };
const s1 = (x) => `${x.toFixed(1)} s`;
const moveAt = (c, at) => c?.moves?.find((m) => at < m.to)?.name;
const lacking = (seen) => seen.filter((c) => c.missing?.length).map((c) => `clip ${c.clip} doesn't have the move ${c.missing.join(', ')}; it has ${c.all.join(', ')}.`);
// The song and the sounds go in after the clips.
const soundsOf = (music, sounds = []) => { const at = (f, what) => { const p = resolve(f); if (!existsSync(p) || !statSync(p).isFile()) no(`${what} is not there: ${f}`); return p; }; return { music: music ? at(music, 'The song') : '', sounds: sounds.map((s, i) => ({ loud: 1, speaks: false, ...s, file: at(s.file, `Sound ${i + 1}`) })) }; };
// Which file it was, so that a song made anew under the same name is noticed.
const stamp = (f) => { const s = statSync(f); return `${f}|${s.size}|${Math.round(s.mtimeMs)}`; }, stamps = (x) => ({ song: x.music ? stamp(x.music) : '', sounds: x.sounds.map((s) => ({ ...s, file: stamp(s.file) })) });
// Where the person's own song is heard: the cuts fall on its beat.
const BOTH = 'The film was to have only the sound of the clips. A song was given, so it has both.';
const mute = (w) => w.sound === 'clips', withSong = (w, sound) => (sound.music && mute(w) ? { ...w, sound: 'both' } : w);
const heard = (x = {}) => [...(x.music ? [x.music] : []), ...(x.sounds ?? []).map((s) => s.file)];
const shotTable = (p, files, seen = []) => p.shots.map((s, i) => `shot ${i + 1}: ${s1(s.start / p.fps)} to ${s1((s.start + s.frames) / p.fps)}, clip ${s.item}${/\.(jpe?g|png|webp|heic|avif|gif)$/i.test(files[s.item - 1]) ? ' (photo)' : ` from ${s1(s.from)}`}${moveAt(seen[s.item - 1], s.from + s.frames / p.fps / 2) ? ` (${moveAt(seen[s.item - 1], s.from + s.frames / p.fps / 2)})` : ''}${s.zoom ? `, zoom ${s.zoom.toFixed(2)}` : ''}${s.speed ? `, ${s.speed === 'back' ? 'backwards' : s.speed === 'still' ? 'standing still' : s.speed}` : ''}${s.steady ? ', steady' : ''}${s.two ? `, with clip ${s.two.item} ${s.two.how === 'behind' ? 'behind the person' : s.two.how === 'side' ? 'beside it' : s.two.small ? 'in full and this one in the corner' : 'in the corner'}` : ''}${s.voice ? `, over the voice of clip ${s.voice.item}` : ''}`).join('\n');

/** The engine with these files open. What Chrome can't open, ffmpeg turns into what it can. */
async function withClips(files, ctx, job, { sound = {}, ...rest } = {}) {
  ctx.signal?.throwIfAborted();
  const first = [], how = { ...rest, music: Boolean(sound.music), sounds: (sound.sounds ?? []).map(({ at, loud, speaks }) => ({ at, loud, speaks })) }, extra = [];
  for (const f of heard(sound)) extra.push(await playable(f, ctx.signal));
  for (const f of files) { const p = /\.(mp4|mov|m4v|webm|mkv|avi|3gp|mts|m2ts|wmv|flv|mpg|mpeg)$/i.test(f) ? await probe(f) : null; first.push(p?.video && /^(hevc|prores|mpeg2video|mpeg4|wmv\w*|mjpeg|dvvideo)$/.test(p.video.codec) ? await (ctx.progress('getting a clip ready'), readable(f, { picture: true }, ctx.signal)) : f); }
  const attempt = async (use) => { const page = await openPage(ENGINE, { told: ctx.progress, signal: ctx.signal }); try { await page.give([...use, ...extra]); return { page, seen: await page.run('look', how).catch((e) => { throw extra.length && !/^(Chrome|The engine)/.test(e.message) ? new Refused(e.message) : e; }) }; } catch (e) { await page.close(); throw e; } };
  let { page, seen } = await attempt(first);
  const again = await Promise.all(seen.map(async (c, i) => { if (!hasFfmpeg() || first[i] !== files[i] || is3d(files[i])) return null; if (c.bad) return { picture: true }; if (c.kind === 'video' && !c.sound && (await probe(files[i]))?.audio) return { picture: false }; return null; }));
  if (again.some(Boolean)) {
    await page.close();
    const use = [];
    for (const [i, a] of again.entries()) use.push(a ? await readable(files[i], a, ctx.signal).catch(() => files[i]) : first[i]);
    ({ page, seen } = await attempt(use));
  }
  try { const bad = seen.find((c) => c.bad); if (bad) no(`Clip ${bad.clip} (${basename(files[bad.clip - 1])}): ${bad.bad}`); return await job(page, seen.map((c, i) => ({ ...c, name: basename(files[i]) }))); } finally { await page.close(); }
}
async function bytesOf(page, size) { const parts = [], step = 6_000_000; for (let at = 0; at < size; at += step) parts.push(Buffer.from(await page.run('piece', at, step), 'base64')); return Buffer.concat(parts); }
// Listening, also without ffmpeg: then the engine takes the sound out of the clip.
const hearing = (f, ctx) => wordsOf(f, { ...ctx, engine: (file, most) => withClips([file], ctx, async (page) => { const b = await bytesOf(page, await page.run('numbers', most)); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); }) });
async function take(page, size, to) { const all = await bytesOf(page, size); mkdirSync(dirname(to), { recursive: true }); writeFileSync(to, all); }

async function film(files, to, want, ctx, extra = {}) {
  const t = Date.now(), out = join(dirname(to), `.${basename(to, extname(to))}.${process.pid}.${randomUUID().slice(0, 8)}.part.mp4`); // takes its name when it is whole: a film that is there stays until then
  try { return await withClips(files, ctx, async (page, seen) => {
    const f = await page.run('film', want).catch((e) => { throw ctx.signal?.aborted || /^(Chrome|The engine)/.test(e.message) ? e : new Refused(e.message); });
    await take(page, f.bytes, out);
    ctx.progress('finishing the sound');
    const aac = f.sound === 'aac' || (f.sound && hasFfmpeg() && (await withAac(out, ctx.signal)));
    const big = extra.mb && statSync(out).size > extra.mb * 1e6, small = big && hasFfmpeg() && (ctx.progress('making the file smaller'), await shrink(out, extra.mb, f.plan.seconds, ctx.signal));
    const sheet = sheetOf(to), size = statSync(out).size;
    ctx.signal?.throwIfAborted();
    renameSync(out, to);
    writeFileSync(sheet, signed(Buffer.from(f.sheet, 'base64')));
    writeFileSync(jsonOf(to), JSON.stringify({ made: 'ghost-auto-edit', version: 1, files, ...(extra.moves ? { moves: extra.moves } : {}), ...(extra.sound?.music ? { music: extra.sound.music } : {}), ...(extra.sound?.sounds.length ? { sounds: extra.sound.sounds } : {}), ...(heard(extra.sound).length ? { stamps: stamps(extra.sound) } : {}), wants: f.wants, plan: f.plan, said: f.said, ...(want.heard ? { heard: want.heard } : {}), width: f.width, height: f.height }, null, 1));
    const lines = [`Made ${to}: ${s1(f.plan.seconds)}, ${f.width} x ${f.height}, ${f.plan.shots.length} shots, style ${STYLES[f.wants.style].name}, ${(size / 1e6).toFixed(1)} MB, in ${Math.round((Date.now() - t) / 1000)} s.`,
      ...(extra.read ? readBack(extra.read) : []), ...[...f.notes, ...(extra.notes ?? []), ...lacking(seen)].map((x) => `Mind: ${x}`),
      ...(f.plan.seconds < f.wants.seconds * 0.6 && !want.shots && !want.plan ? ['Shorter than asked: with these clips a longer film would drag. More clips make a longer one; your own `shots` or a slower pace too.'] : []), ...(f.left ? [`${f.left} clip(s) are not in it: nearly the same as another, too short, or no room.`] : []), ...(f.quiet ? ['No captions: there is no voice-over, and no words were given in `said`.'] : []),
      ...(big && !small ? [`It is bigger than ${extra.mb} MB, and ${hasFfmpeg() ? 'so small it would look bad: make it shorter' : 'only ffmpeg can make it smaller'}.`] : []), ...(!aac ? ['Its sound is Opus, which some apps play silent: install ffmpeg for AAC.'] : []), `Checks: ${f.wrong.length ? `NOT GOOD: ${f.wrong.join('; ')}` : 'length, every shot, sound: good'}.`, shotTable(f.plan, files, seen), `Look at the picture of its shots before you hand it over: ${sheet}`, `To change it: change_film {"film":"${to}", "prompt":"Another moment for shot 3"}`];
    return { text: lines.join('\n'), pictures: [sheet], ok: !f.wrong.length };
  }, { shape: want.wants.shape, moves: extra.moves, sound: extra.sound }); } finally { rmSync(out, { force: true }); }
}
const readBack = (a) => [...(a.did.length ? [`Understood: ${a.did.join('; ')}.`] : []), ...(a.unsure.length ? [`NOT understood, so not done: ${a.unsure.join('; ')}.`] : [])];
const homeless = (w) => (w.cards ? { ...w, cards: w.cards.map((c) => ({ shot: 0, ...c })) } : w); // a card without a shot gets one when the film is cut
const CUT = ['style', 'seconds', 'pace', 'speed', 'inTurn', 'out', 'pair', 'seed'];
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

export const TOOLS = [
  { name: 'look_at_clips', long: true, says: 'Start here. Looks at photos, videos and 3D figures and says what is in them: length, size, sound, where somebody speaks, which move a 3D figure does when, and the best moments with points. Gives a picture of those moments to look at. Changes nothing.',
    args: { type: 'object', additionalProperties: false, required: ['files'], properties: { files: FILES, moves: MOVES, sheet: str('Where the picture goes, ending in .jpg (else clips.sheet.jpg in the current folder)') } },
    run: async ({ files, moves, sheet }, ctx) => { const to = resolve(sheet ?? 'clips.sheet.jpg'), list = filesOf(files);
      if (!/\.jpe?g$/i.test(to)) no('sheet must end in .jpg.');
      if (list.map(real).includes(real(to)) || (existsSync(to) && !mine(to))) no(`${to} is there already; give the picture another name.`);
      return withClips(list, ctx, async (page, seen) => {
      const r = await page.run('study');
      mkdirSync(dirname(to), { recursive: true }); writeFileSync(to, signed(Buffer.from(r.sheet, 'base64')));
      return { pictures: [to], text: seen.map((c, i) => `clip ${c.clip}: ${c.name}, ${c.kind === 'photo' ? 'photo' : s1(c.seconds)}, ${c.moves ? 'drawn in the shape of the film' : `${c.width} x ${c.height}`}${c.kind === 'video' ? `, ${c.sound ? (r.clips[i].speech.length ? `sound or speech at ${r.clips[i].speech.slice(0, 12).map(([a, b]) => `${a}-${b}`).join(', ')}` : 'sound, nobody speaks') : 'no sound'}; best moments ${r.clips[i].best.map((b) => `${b.at} s (${b.points})`).join(', ')}` : ''}${r.clips[i].light < 0.2 ? '; dark' : ''}${r.clips[i].screen ? '; a green or blue screen: another clip can go behind the person' : ''}${c.moves ? `\n  3D figure. Moves in this clip: ${c.moves.map((m) => `${m.name} ${m.from}-${m.to} s`).join(', ')}. All it has: ${c.all.join(', ')}` : ''}`).concat(lacking(seen).map((x) => `Mind: ${x}`)).join('\n') };
    }, { moves, small: true }); } },
  { name: 'listen', long: true, says: 'Writes down what is said in a clip or a recording, word by word with its times, on this computer and for free: up to the first 6 minutes, in the language that is spoken. Read it to know a clip before you cut it. Names are often heard wrong.',
    args: { type: 'object', additionalProperties: false, required: ['file'], properties: { file: str('The clip or recording'), out: str('Where the words go as JSON, to put some right and give them to make_film as `transcripts`') } },
    run: async ({ file, out }, ctx) => { const f = resolve(file); if (!existsSync(f)) no(`The file is not there: ${file}`); const to = out && resolve(out); if (to && (!/\.json$/i.test(to) || to === f)) no('`out` must be a new .json file.');
      const { words, more } = await hearing(f, ctx); if (!words.length) return { text: 'Nobody speaks in it, or too softly.' };
      if (to) { mkdirSync(dirname(to), { recursive: true }); writeFileSync(to, JSON.stringify(words.map((w) => ({ start: w.at, end: w.to, text: w.text })), null, 1)); }
      const rows = []; for (const w of words) { const l = rows.at(-1); if (l && w.at - l.to < 0.7 && l.text.length < 90) { l.text += ` ${w.text}`; l.to = w.to; } else rows.push({ ...w }); }
      return { text: [...rows.map((r) => `${s1(r.at)}: ${r.text}`), ...(more ? ['Mind: it is longer than 6 minutes; only these were listened to.'] : []), ...(to ? [`Written to ${to}`] : [])].join('\n') }; } },
  { name: 'make_film', long: true, says: 'Makes a film from photos, videos and 3D figures: chooses the best moments, cuts them on the beat, adds music, effects, words and a voice-over made by math. Say it with `prompt`, with exact `wants`, or give every shot yourself in `shots`. Gives the .mp4, a picture of its shots and a .film.json it can be changed by.',
    args: { type: 'object', additionalProperties: false, required: ['files', 'out'], properties: { files: FILES, moves: MOVES, music: MUSIC, sounds: SOUNDS, out: OUT, prompt: PROMPT, wants: WANT, shots: SHOTS, changes: CHANGES, said: SAID, transcripts: TRANSCRIPTS, max_mb: MB } },
    run: async ({ files, moves, music, sounds, out, prompt = '', wants = {}, shots, changes = [], said, transcripts, max_mb: mb }, ctx) => { const given = transcripts?.map(wordsIn), a = ask(given && !/edit/i.test(prompt) ? `Edit it for me. ${prompt}` : prompt), list = filesOf(files), sound = soundsOf(music, sounds), to = free(outOf(out), [...list, ...heard(sound)]); const all = { ...mixed(WANTS, a), ...homeless(wants), ...(said?.length ? { captions: true } : {}) }, own = given || !all.auto || shots || all.say?.trim() ? { words: given, notes: [] } : await listened(list, ctx); return film(list, to, { wants: withSong(all, sound), asked: a.changes, changes, shots, heard: own.words, said: said?.length ? said : undefined }, ctx, { read: prompt ? a : null, mb, moves, sound, notes: [...own.notes, ...(sound.music && mute(all) ? [BOTH] : [])] }); } },
  { name: 'change_film', long: true, says: 'Changes a film made here, exactly: only the shots, words, sounds or colours you name; all else stays as it was. With `prompt` ("Use clip 4 from 0:02 in shot 1"), `changes` or `wants`. Another style, length, pace or speed cuts it anew.',
    args: { type: 'object', additionalProperties: false, required: ['film'], properties: { film: FILM, out: str('Where the changed film goes (else the old one is replaced)'), prompt: PROMPT, changes: CHANGES, wants: WANT, music: MUSIC, sounds: SOUNDS, said: SAID, max_mb: MB } },
    run: async ({ film: f, out, music, sounds, prompt = '', changes = [], wants = {}, said, max_mb: mb }, ctx) => {
      const m = memory(f), a = ask(prompt), now = { ...mixed({ ...WANTS, ...m.wants }, a), ...homeless(wants), ...(said?.length ? { captions: true } : {}) };
      if (a.again) now.seed += 1;
      if (a.song) now.song += 1;
      const old = { ...WANTS, ...m.wants }, sound = soundsOf(music ?? m.music, sounds ?? m.sounds), is = stamps(sound), was = m.stamps ?? { song: '', sounds: [] }, fresh = is.song !== was.song, both = Boolean(music) && mute(now), other = fresh || !same(is.sounds, was.sounds);
      if (both) now.sound = 'both';
      if (fresh && !a.song && wants.song === undefined) now.song = 0;
      // A cut made by hand stays when only the song is another one.
      const cut = CUT.some((k) => !same(now[k], old[k])), turn = (mute(now) ? '' : is.song) !== (mute(old) ? '' : was.song), anew = cut || (turn && !m.plan.hand), list = filesOf(m.files), lost = anew ? [...a.changes, ...changes].filter((c) => c.shot) : [], stay = (c) => !lost.includes(c);
      const notes = [...(both ? [BOTH] : []), ...(turn && !anew ? ['The cut stays as it was made by hand, so its shots don\'t follow the beat of the new song. Another version (a new seed) cuts to it.'] : []), ...(lost.length ? [`The film was cut anew, so its shots have new numbers. Not done: ${JSON.stringify(lost)}. Look at the new shots and ask again with their numbers.`] : []), ...(anew && m.plan.hand ? ['The film was cut anew, so changes made to single shots before are not in it.'] : [])];
      if (!a.changes.length && !changes.length && !anew && !other && !said?.length && same(now, old)) no([`Nothing to change was found.`, ...readBack(a)].join(' '));
      // Captions that were given go with their clips: this studio can't hear them again.
      const keep = !said?.length && now.captions && !now.say.trim() && !old.say.trim() && m.said?.length ? { words: m.said, plan: m.plan } : undefined;
      return film(list, free(outOf(out ?? f), [...list, ...heard(sound)]), { wants: now, asked: a.changes.filter(stay), changes: changes.filter(stay), otherPart: a.song, heard: anew ? m.heard : undefined, plan: anew ? undefined : m.plan, from: m.plan, fromCards: old.cards, said: said?.length ? said : undefined, keep }, ctx, { read: prompt ? a : null, mb, notes, moves: m.moves, sound });
    } },
  { name: 'make_3d_film', long: true, says: 'Makes a film in 3D from people or heroes with moves (.glb, as Comet Kit makes them): they stand together in a low poly place with shadows, a moving camera and big words behind them. You plan every shot; HyperFrames draws it. First with "preview": true for only the picture of its shots, then whole. For 3D figures this looks much better than make_film. An upright film is judged as a post: its answer says whether hook and payoff are there.',
    args: FILM3D(str, num, bool, { SOUNDS, MB }),
    run: async (a, ctx) => { const people = filesOf(a.people), sound = soundsOf(a.music, a.sounds), to = free(outOf(a.out), [...people, ...heard(sound)]); return film3d(a, { people, sound, to, sheet: sheetOf(to), json: jsonOf(to), folder: a.folder && emptyOrNew(resolve(a.folder)), no, signed }, ctx); } },
  { name: 'check_film', long: true, says: 'Measures a finished film as an eye and an ear would: length, loudness, black or silent stretches, its shots. Needs ffmpeg.',
    args: { type: 'object', additionalProperties: false, required: ['film'], properties: { film: FILM } },
    run: async ({ film: f }, ctx) => {
      const p = resolve(f);
      if (!existsSync(p)) no(`${f} is not there.`);
      if (!hasFfmpeg()) no('This needs ffmpeg, which is not here. make_film has played the film back and checked it already.');
      const i = await probe(p), q = await measure(p, ctx.signal), m = existsSync(jsonOf(p)) && jsonOf(p) !== p && !readFileSync(jsonOf(p), 'utf8').includes('"scene"') ? memory(f) : null, bad = [];
      if (!i?.video) no(`${f} is not a video.`);
      if (!i.audio) bad.push('no sound'); else { if (q.loudness === null || q.loudness < -30) bad.push(`very quiet (${q.loudness} LUFS)`); if (q.peak > 0) bad.push(`too loud at its loudest (${q.peak} dB)`); if (q.silent.length) bad.push(`silent at ${q.silent.join(', ')} s`); }
      if (q.black.length) bad.push(`black at ${q.black.map(([a, b]) => `${a}-${b}`).join(', ')} s`);
      if (m && Math.abs(i.seconds - m.plan.seconds) > 0.2) bad.push(`${i.seconds.toFixed(2)} s long, planned were ${m.plan.seconds.toFixed(2)}`);
      const sheet = p.replace(/\.mp4$/i, '.sheet.jpg');
      return { ok: !bad.length, pictures: existsSync(sheet) ? [sheet] : [], text: [`${basename(p)}: ${s1(i.seconds)}, ${i.video.width} x ${i.video.height}, ${i.video.codec}, sound ${i.audio?.codec ?? 'none'}, ${q.loudness} LUFS.`, bad.length ? `NOT GOOD: ${bad.join('; ')}.` : 'Nothing wrong measured. Whether it is a good film only looking tells.', ...(m ? [shotTable(m.plan, m.files)] : [])].join('\n') };
    } },
  { name: 'prompts', says: 'Ready prompts for whole films and for exact changes, and the styles. Change what stands in quotes.', args: { type: 'object', additionalProperties: false, properties: {} },
    run: async () => ({ text: ['Styles:', ...STYLE_IDS.map((id) => `- ${id}: ${STYLES[id].says}`), 'Looks:', ...LOOK_IDS.slice(1).map((id) => `- ${LOOKS[id].name.toLowerCase()} look: ${LOOKS[id].says}`), 'A whole film (make_film):', ...PROMPTS.map((p) => `- ${p.name}: ${p.text}`), 'An exact change (change_film):', ...FIXES.map((p) => `- ${p.name}: ${p.text}`)].join('\n') }) },
  { name: 'understand', says: 'Says what a prompt would do, without making anything.', args: { type: 'object', additionalProperties: false, required: ['prompt'], properties: { prompt: PROMPT } },
    run: async ({ prompt }) => { const a = ask(prompt); return { text: [...readBack(a), `wants ${JSON.stringify(a.wants)}`, ...['gone', 'to', 'set'].filter((k) => a[k].length).map((k) => `cards ${k} ${JSON.stringify(a[k])}`), ...(a.changes.length ? [`changes ${JSON.stringify(a.changes)}`] : [])].join('\n') || 'Nothing.' }; } },
  { name: 'handbook', says: 'Short guides to planning, editing, titles, motion, transitions, sound and captions, and the list of 450 ready parts for a HyperFrames project. Nothing given: what there is. Read the one that fits the step in front of you.',
    args: { type: 'object', additionalProperties: false, properties: { read: str('A guide by its name'), file: str('Another file of that guide, as it was listed'), parts: str('Words to find ready HyperFrames parts by, like: transition, chart, caption') } },
    run: async (a) => ({ text: handbook(a, no) }) },
  { name: 'to_hyperframes', long: true, says: 'Writes a film made here as a HyperFrames project (HTML), to go on with its text, motion and graphics by hand or with the HyperFrames skills, and render it with `npx hyperframes render`.',
    args: { type: 'object', additionalProperties: false, required: ['film', 'folder'], properties: { film: FILM, folder: str('A new or empty folder') } },
    run: async ({ film: f, folder }, ctx) => { const m = memory(f), files = filesOf(m.files), to = emptyOrNew(resolve(folder)), desk = mkdtempSync(join(tmpdir(), 'auto-edit-3d-')); return withClips(files, ctx, async (page) => {
      const use = [...files]; for (const [i, f] of files.entries()) if (is3d(f) && m.plan.shots.some((s) => s.item === i + 1)) await take(page, await page.run('clip', i + 1), (use[i] = join(desk, `${i + 1}.mp4`))); // HyperFrames gets the clip it became
      const parts = await page.run('parts', m); await take(page, parts.bytes, join(to, 'assets/sound.wav')); const text = project(m, use, parts.places, to, { copy: copyFileSync }); return { text }; }, { shape: m.wants.shape, moves: m.moves, sound: soundsOf(m.music, m.sounds) }).finally(() => rmSync(desk, { recursive: true, force: true })).catch((e) => { throw e.code === 'FULL' ? new Refused(e.message) : e; }); } },
];

/** Runs one tool. Always gives { ok, text, pictures, code }; code 0 good, 1 red, 2 not understood. */
export async function use(name, given = {}, { signal, progress = () => {} } = {}) {
  if (name === 'help') { const t = TOOLS.find((x) => x.name === given?.tool); return { ok: true, code: 0, pictures: [], text: t ? `${t.name}: ${t.says}\n${JSON.stringify(t.args)}` : list() }; }
  const tool = TOOLS.find((t) => t.name === name);
  if (!tool) return { ok: false, code: 2, pictures: [], text: `There is no tool "${name}". There are: ${TOOLS.map((t) => t.name).join(', ')}.` };
  const wrong = wrongIn(given, tool.args);
  if (wrong) return { ok: false, code: 2, pictures: [], text: `${wrong} Its keys: help {"tool":"${name}"}` };
  try { const r = await tool.run(given, { signal, progress }); return { pictures: [], ...r, ok: r.ok !== false, code: r.ok === false ? 1 : 0 }; } catch (e) { return { ok: false, code: 1, pictures: [], text: e instanceof Refused ? e.message : signal?.aborted ? 'Stopped.' : `It didn't work: ${e.message}` }; }
}
export const list = () => TOOLS.map((t) => `${t.name}: ${t.says}`).join('\n');
