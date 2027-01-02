// make_3d_film: a plan of shots becomes a HyperFrames project (page/scene3d.ts draws it) and HyperFrames makes the video.
import { execFile } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { basename, dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromes } from './chrome.mjs';
import { FEELINGS, VOICES, speak } from './engine/voice.mjs';
import { hasFfmpeg, measure, probe, shrink } from './ffmpeg.mjs';

const ENGINE = join(dirname(fileURLToPath(import.meta.url)), 'engine'), VERSION = '0.10.86'; // the one tried with this page; another only after a try
const SIZES = { upright: [1080, 1920], square: [1080, 1080], wide: [1920, 1080] }, CAMERAS = ['front', 'back', 'round', 'low', 'close', 'side', 'behind'], INK = { valley: ['#fff3dc', '#ffe08a'], city: ['#ffffff', '#7fe0ff'], snow: ['#14264a', '#a3243b'], meadow: ['#ffffff', '#fff27a'], night: ['#ffffff', '#ffe98a'] };
const PLACE = 'valley: pines and mountains at dusk; city: lit houses at night; snow: a bright winter day; meadow: sunny, with flowers and round trees, for children; night: the same meadow under stars, for bedtime';

export const FILM3D = (str, num, bool, { SOUNDS, MB }) => ({ type: 'object', additionalProperties: false, required: ['people', 'shots', 'out'], properties: {
  people: { type: 'array', items: str('A .glb'), minItems: 1, maxItems: 4, description: "1 to 4 people or heroes with moves (.glb). The first is person 1. Comet Kit's make_person gives low poly ones with idle, walk and strike." },
  place: str(`${PLACE}. Else valley`, { enum: Object.keys(INK) }),
  shots: { type: 'array', minItems: 1, maxItems: 24, description: 'The film, shot by shot. 1.5 to 3 s each is good, and another camera each time.', items: { type: 'object', additionalProperties: false, required: ['who', 'seconds'], properties: {
    who: { type: 'array', minItems: 1, maxItems: 4, description: 'Who is in it, from left to right', items: { type: 'object', additionalProperties: false, required: ['person', 'move'], properties: { person: num('Number of the person', { minimum: 1, maximum: 4 }), move: str('One of its moves, such as walk; walking goes toward the camera, or toward the other one', { maxLength: 60 }), from: num('Second of the shot when the move begins; the person stands until then', { minimum: 0, maximum: 30 }), skip: num('Begin this many seconds into the move: 0.4 of a strike shows the sword on its way down', { minimum: 0, maximum: 10 }), falls: num('Second of the shot when this person goes down and stays down: put it where the blow lands, for a real payoff', { minimum: 0, maximum: 30 }), size: num('1 as it is; 1.6 a giant; 0.6 somebody small', { minimum: 0.4, maximum: 2.5 }) } } },
    seconds: num('How long', { minimum: 0.5, maximum: 30 }), camera: str('front: slowly nearer; back: slowly away; round: around them; low: from below, for a strong look; close: the face; side: walking past; behind: seen from the back, for a cape or the way ahead. Else front', { enum: CAMERAS }),
    facing: str('camera, or each other (two people, for a duel or a meeting). Else camera', { enum: ['camera', 'each other'] }), hits: { type: 'array', maxItems: 8, items: num('Second of the shot', { minimum: 0, maximum: 30 }), description: 'Blows that land: sparks, a flash and a shake. About 0.6 s after a strike begins. With each other the right one is pushed back first, then in turn' },
    freeze: num('Second of the shot from which everybody stands still while the camera goes on: stop a blow just before it lands, and let it land in a later shot', { minimum: 0.05, maximum: 30 }),
    place: str('Another place for this shot, so that a story can go somewhere', { enum: Object.keys(INK) }),
    say: { type: 'array', minItems: 1, maxItems: 4, description: 'What is said in this shot, line by line, by a voice made of math. The shot becomes as long as the lines need; the words stand below and light up; the music steps back.', items: { type: 'object', additionalProperties: false, required: ['text'], properties: { text: str('One or two short sentences. *Stars* around a word give it weight; commas and full stops make the pauses', { maxLength: 220 }), voice: str('her or him: the storyteller; child, boy, giant, mouse: somebody in the story; robot. Else her', { enum: VOICES }), feeling: str('How it is said. Choose it for every line, and change it with the story. Else warm', { enum: FEELINGS }) } } },
    words: str('Big words behind the people, 2 to 6 words, at most 40 letters', { maxLength: 40 }), button: str('A button below, for the last shot: Play it now', { maxLength: 24 }) } } },
  music: str("The song, a sound file such as Comet Kit's make_song"), sounds: SOUNDS, shape: str('Else upright', { enum: Object.keys(SIZES) }), letters: str('strong: heavy capitals; round: soft and friendly, for children. Else round when somebody speaks', { enum: ['strong', 'round'] }), preview: bool('Only the picture of the shots, in seconds: look at it and mend the plan before the whole film'),
  out: str('Where the film goes, ending in .mp4'), folder: str('A new folder that keeps the HyperFrames project, to go on by hand'), max_mb: MB } });

/** The moves in a .glb by their names, as the page calls them; null: it can't be read. */
export function movesIn(file) {
  try { const b = readFileSync(file); if (b.toString('latin1', 0, 4) !== 'glTF') return null; return (JSON.parse(b.toString('utf8', 20, 20 + b.readUInt32LE(12))).animations ?? []).map((a) => String(a.name).replace(/[-_]?loop$/i, '').toLowerCase()); } catch { return null; }
}
/** The plan with everything filled in, or the first thing that is wrong, said by `no`. */
export function planned(a, people, no) {
  const moves = people.map((f, i) => { const m = movesIn(f); if (!m) no(`Person ${i + 1} is not a .glb that can be read: ${basename(f)}`); if (!m.length) no(`Person ${i + 1} (${basename(f)}) has no moves. Comet Kit's make_person and make_hero make figures with moves.`); return m; });
  let at = 0;
  const shots = a.shots.map((s, i) => {
    const facing = s.facing ?? 'camera', hits = [...(s.hits ?? [])].sort((x, y) => x - y), shot = `Shot ${i + 1}`;
    const who = s.who.map((w) => { const move = w.move.toLowerCase(); if (!Number.isInteger(w.person) || !moves[w.person - 1]) no(`${shot}: there is no person ${w.person}.`); if (!moves[w.person - 1].includes(move)) no(`${shot}: person ${w.person} doesn't have the move ${w.move}; it has ${moves[w.person - 1].join(', ')}.`); if (w.falls >= s.seconds) no(`${shot}: person ${w.person} falls after the shot is over.`); if ((w.from ?? 0) >= s.seconds) no(`${shot}: ${w.move} begins after the shot is over.`); return { person: w.person, move, from: w.from ?? 0, ...(w.skip ? { skip: w.skip } : {}), ...(w.size ? { size: w.size } : {}), ...(w.falls !== undefined ? { falls: w.falls } : {}) }; });
    if (new Set(who.map((w) => w.person)).size < who.length) no(`${shot}: the same person stands in it twice.`);
    if (facing === 'each other' && who.length !== 2) no(`${shot}: "each other" needs two people.`);
    let t = 0.35;
    const lines = (s.say ?? []).map((l, k) => { const spoken = speak(l.text, { kind: l.voice ?? 'her', feeling: l.feeling ?? 'warm' }); if (!spoken.words.length) no(`${shot}: line ${k + 1} has nothing that can be said. It speaks English words.`); const one = { at: +t.toFixed(3), seconds: +spoken.seconds.toFixed(3), words: spoken.words.map((w) => ({ at: +(t + w.at).toFixed(3), to: +(t + w.to).toFixed(3), text: w.text })), wave: spoken }; t += spoken.seconds + 0.15; return one; }), seconds = Math.max(s.seconds, lines.length ? Math.ceil((t + 0.25) * 24) / 24 : 0);
    if (hits.some((h) => h >= s.seconds)) no(`${shot}: a hit comes after the shot is over.`);
    if (s.freeze !== undefined && s.freeze >= seconds) no(`${shot}: it stands still only after it is over.`);
    if (hits.some((h) => h >= s.freeze)) no(`${shot}: a hit comes while everybody stands still. Let the blow land in a later shot.`);
    const one = { at, seconds: +seconds.toFixed(3), lines, place: s.place ?? a.place ?? 'valley', who, camera: s.camera ?? 'front', facing, hits, text: s.words?.trim() ?? '', words: Boolean(s.words?.trim()), button: s.button?.trim() ?? '', ...(s.freeze !== undefined ? { freeze: s.freeze } : {}) };
    at = +(at + one.seconds).toFixed(3); return one;
  });
  if (at > 180) no(`That is ${Math.round(at)} seconds. 180 is the most; make it in two parts.`);
  const [width, height] = SIZES[a.shape ?? 'upright'];
  return { width, height, shots, seconds: at, letters: a.letters ?? (shots.some((s) => s.lines.length) ? 'round' : 'strong') };
}
const safe = (t) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
/** One line a word when they are few, else two or three lines of about the same length. */
export function linesOf(text, wide) { const words = text.split(/\s+/); if (wide || words.length === 1) return [words.join(' ')]; if (words.length <= 2) return words; const most = Math.max(...words.map((w) => w.length), text.length > 18 ? Math.ceil(text.length / 3) : Math.ceil(text.length / 2) + 2), lines = ['']; for (const w of words) { const l = lines.at(-1); if (l && `${l} ${w}`.length > most + 1) lines.push(w); else lines[lines.length - 1] = l ? `${l} ${w}` : w; } return lines; }
/** The words of a line in pieces that fit on the screen: up to `most` letters, a new piece after a pause. */
export function pieces(words, most) { const out = [[]]; for (const w of words) { const p = out.at(-1), long = p.reduce((n, x) => n + x.text.length + 1, 0); if (p.length && (long + w.text.length > most || (/[.?!]$/.test(p.at(-1).text)) || (/[,;:]$/.test(p.at(-1).text) && long > most * 0.5))) out.push([w]); else p.push(w); } return out.filter((p) => p.length); }
/** A wave as a WAV file, 16 bits, one channel. */
export function wav({ wave, rate }) { const b = Buffer.alloc(44 + wave.length * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + wave.length * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(wave.length * 2, 40); wave.forEach((x, i) => b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, x)) * 32767), 44 + i * 2)); return b; }
/** An upright film is nearly always a post: does its first second hold people, and do they get what it promised? Only what the plan shows. */
export function asPost(p) {
  if (p.height <= p.width) return [];
  const [a] = p.shots, z = p.shots.at(-1), good = [], weak = [], does = (s) => s.hits.length || s.freeze !== undefined || s.who.some((w) => !/^(idle|calm)/.test(w.move) && w.from < 1), big = p.shots.flatMap((s) => [...s.hits.map((h) => s.at + h), ...(s.who.some((w) => w.move === 'win') ? [s.at] : [])]).sort((x, y) => x - y), held = p.shots.findIndex((s) => s.freeze !== undefined);
  if (!a.words && !(a.lines[0]?.at < 0.6)) weak.push('nothing is said or written in the first second: 3 to 7 words that make people ask what happens');
  if (!does(a)) weak.push('in the first shot nobody does anything: begin in the middle of the move');
  if (a.seconds > 3) weak.push(`the first shot lasts ${a.seconds.toFixed(1)} s: 1 to 2.5 s`);
  if (big.length && big[0] > 4 && held !== 0) weak.push(`the first big moment comes at ${big[0].toFixed(1)} s: show a piece of it at the start and stop it with "freeze"`);
  const long = p.shots.slice(1, -1).map((s, i) => [s, i + 2]).filter(([s]) => s.seconds > 3.5 && !s.lines.length); for (const [s, n] of long) weak.push(`shot ${n} lasts ${s.seconds.toFixed(1)} s without anything new`);
  if (held >= 0) { const s = p.shots[held], n = p.shots.findIndex((x, i) => i > held && x.hits.length && x.who.some((w) => s.who.some((v) => v.person === w.person && v.move === w.move))); if (n < 0) weak.push(`what is stopped in shot ${held + 1} never goes on: the same move with "hits" in a later shot is the payoff`); else good.push(`stopped in shot ${held + 1}, lands in shot ${n + 1}`); } else if (!big.length) weak.push('there is no payoff: a blow that lands, a win or an answer near the end');
  const last = big.at(-1); if (last !== undefined && p.seconds - last > 5) weak.push(`after the last big moment it goes on for ${(p.seconds - last).toFixed(1)} s: end within 2 to 4`);
  if (z !== a && z.place === a.place && z.camera === a.camera && z.who[0].person === a.who[0].person) good.push('the end stands where the beginning stands');
  return [`As a post: ${weak.length ? `WEAK. ${weak.join('; ')}.` : 'hook and payoff are there.'}${good.length ? ` Good: ${good.join('; ')}.` : ''} (A story for children needs none of this.)`];
}
/** The music steps back while somebody speaks: its loudness as a sum for ffmpeg. */
export function ducked(p) { const spans = []; for (const s of p.shots) for (const l of s.lines) { const a = s.at + l.at, b = a + l.seconds, last = spans.at(-1); if (last && a - last[1] < 1.2) last[1] = b; else spans.push([a, b]); } return spans.length ? `1-0.7*min(1,${spans.map(([a, b]) => `clip((t-${(a - 0.35).toFixed(2)})/0.35,0,1)*clip((${(b + 0.6).toFixed(2)}-t)/0.6,0,1)`).join('+')})` : ''; }
export function pageOf(p, people, song, sounds) {
  const { width: W, height: H } = p, low = Math.min(W, H), round = p.letters === 'round', side = H > W ? '12%' : '5%', under = H > W ? 0.18 : 0.05, r = (x) => +x.toFixed(3);
  const words = p.shots.map((s, i) => { if (!s.words) return ''; const ink = INK[s.place], lines = linesOf(s.text, W > H), size = lines.map((l) => Math.min(H * (lines.length > 2 ? 0.115 : W > H ? 0.2 : 0.165), (W * 0.84) / ((round ? 0.6 : 0.76) * l.length))); return `  <div id="w${i}" class="words clip" style="color:${ink[i % 2]}" data-start="${s.at}" data-duration="${s.seconds}" data-track-index="1">${lines.map((l, k) => `<span style="font-size:${Math.round(size[k])}px"><b>${safe(l)}</b></span>`).join('')}</div>\n`; }).join('');
  const said = p.shots.map((s, i) => (s.lines.length && !s.button ? `  <div id="c${i}" class="said clip" data-start="${s.at}" data-duration="${s.seconds}" data-track-index="3">${s.lines.flatMap((l) => pieces(l.words, W > H ? 44 : H > W ? 24 : 30).map((g, k, all) => `<p data-from="${k ? g[0].at : l.at}" data-to="${r(all[k + 1]?.[0].at ?? g.at(-1).to + 0.25)}">${g.map((w) => `<b data-at="${w.at}" data-to="${w.to}">${safe(w.text.replaceAll('*', ''))}</b>`).join(' ')}</p>`)).join('')}</div>\n` : '')).join('');
  const buttons = p.shots.map((s, i) => (s.button ? `  <div id="b${i}" class="button clip" data-start="${s.at}" data-duration="${s.seconds}" data-track-index="2"><p>${safe(s.button)}</p></div>\n` : '')).join('');
  const sound = [...(song ? [`  <audio id="song" data-start="0" data-duration="${r(Math.min(p.seconds, song.seconds))}" data-track-index="8" data-volume="0.8" src="assets/${song.name}"></audio>\n`] : []), ...sounds.filter((s) => s.at < p.seconds).map((s, i) => `  <audio id="s${i}" data-start="${s.at}" data-duration="${r(Math.min(s.seconds, p.seconds - s.at))}" data-track-index="${9 + i}" data-volume="${Math.min(1, s.loud)}" src="assets/${s.name}"></audio>\n`)].join('');
  const voices = p.shots.flatMap((s, i) => s.lines.map((l, k) => `  <audio id="v${i}-${k}" data-start="${r(s.at + l.at)}" data-duration="${r(Math.min(l.seconds, p.seconds - s.at - l.at))}" data-track-index="7" data-volume="1" src="assets/voice-${i}-${k}.wav"></audio>\n`)).join('');
  return `<!doctype html>
<html lang="en"><head><meta charset="UTF-8"><title>3D film</title>
<style>
@font-face{font-family:"Words";src:url("lib/words.woff2") format("woff2")}
*{margin:0;padding:0;box-sizing:border-box}body{background:#111}
#root{position:relative;width:${W}px;height:${H}px;overflow:hidden;font-family:"Words",sans-serif}
canvas,#flash{position:absolute;inset:0;width:${W}px;height:${H}px}#flash{background:#fff3dc;opacity:0}
.words{position:absolute;left:0;right:0;top:${Math.round(H * (H > W ? 0.11 : 0.045))}px;text-align:center;${round ? `line-height:.92;-webkit-text-stroke:${Math.round(low * 0.016)}px #1d2a5c;paint-order:stroke fill` : 'text-transform:uppercase;line-height:.88;letter-spacing:-.02em'}}
.words span{display:block;overflow:hidden;padding:.05em 0;white-space:nowrap}.words b{display:block;font-weight:400}
.said{position:absolute;inset:0;text-align:center}.said p{display:none;position:absolute;left:${side};right:${side};bottom:${Math.round(H * under)}px;font-size:${Math.round(low * (W > H ? 0.06 : 0.072))}px;line-height:1.12;color:#fff;-webkit-text-stroke:${Math.round(low * 0.013)}px #1d2a5c;paint-order:stroke fill}.said b{font-weight:400;display:inline-block}.said b.on{color:#ffe14a}
.button{position:absolute;left:0;right:0;bottom:${Math.round(H * under)}px;text-align:center}.button p{display:inline-block;padding:.5em .9em;font-size:${Math.round(low * 0.07)}px;background:#ffd02e;color:#1a1030;border-radius:.32em}
</style></head><body>
<div id="root" data-composition-id="main" data-start="0" data-duration="${p.seconds}" data-width="${W}" data-height="${H}">
  <canvas id="back" width="${W}" height="${H}"></canvas>
${words}  <canvas id="front" width="${W}" height="${H}"></canvas>
  <div id="flash"></div>
${said}${buttons}${sound}${voices}</div>
<script>
// Each shot: when, who does what, and how the camera goes. lib/scene3d.js draws it and moves the words.
window.PLAN=${JSON.stringify({ width: W, height: H, people: people.map((_, i) => `assets/person-${i + 1}.glb`), shots: p.shots.map((s) => ({ ...s, lines: s.lines.map(({ wave, ...l }) => l) })) }, null, 1).replace(/</g, '\\u003c')};
</script>
<script src="lib/scene3d.js"></script>
</body></html>
`;
}

const run = (file, args, { signal, cwd, env, told } = {}) => new Promise((ok, no) => { const c = execFile(file, args, { signal, cwd, env: { ...process.env, ...env }, maxBuffer: 1 << 26 }, (e, out, err) => (e ? no(new Error(signal?.aborted ? 'Stopped.' : `${basename(args[0] ?? file)}: ${`${out}\n${err}`.trim().split('\n').filter((l) => !/Browser:|^\s*at /.test(l)).slice(-4).join(' ').slice(-600) || e.message}`)) : ok(out))); if (told) c.stdout.on('data', (d) => { const p = [...String(d).matchAll(/(\d{1,3})%/g)].at(-1); if (p) told(Number(p[1])); }); });
/** HyperFrames, fetched once from npm in the version this was tried with. */
async function hyperframes(ctx, no) {
  if (process.env.HYPERFRAMES_CLI) return process.env.HYPERFRAMES_CLI;
  const home = join(process.env.XDG_CACHE_HOME || join(homedir(), '.cache'), 'ghost-auto-edit', `hyperframes-${VERSION}`), cli = (d) => { try { const j = JSON.parse(readFileSync(join(d, 'node_modules/hyperframes/package.json'), 'utf8')); return j.version === VERSION ? join(d, 'node_modules/hyperframes', typeof j.bin === 'string' ? j.bin : j.bin.hyperframes) : null; } catch { return null; } };
  if (cli(home)) return cli(home);
  ctx.progress('fetching HyperFrames, once');
  mkdirSync(dirname(home), { recursive: true }); const part = mkdtempSync(`${home}.`);
  try { await run('npm', ['install', '--prefix', part, '--ignore-scripts', '--no-audit', '--no-fund', `hyperframes@${VERSION}`], { signal: ctx.signal, cwd: part }); try { renameSync(part, home); } catch { /* another one was quicker */ } } catch (e) { if (ctx.signal?.aborted) throw e; no(`HyperFrames could not be fetched from npm (about 130 MB, once): ${e.message}`); } finally { rmSync(part, { recursive: true, force: true }); }
  return cli(home) ?? no('HyperFrames was fetched but does not start here.');
}

/** As loud as other posts (-15 LUFS, peaks under -1 dB); only the sound is written anew. */
async function louder(film, to, signal) {
  const { loudness } = await measure(film, signal), up = -15 - loudness; if (!Number.isFinite(loudness) || Math.abs(up) < 0.7) return;
  await run(process.env.FFMPEG || 'ffmpeg', ['-v', 'error', '-y', '-i', film, '-c:v', 'copy', '-af', `volume=${Math.min(9, up).toFixed(2)}dB,aresample=192000,alimiter=limit=0.76:level=0,aresample=48000`, '-ar', '48000', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', to], { signal }); renameSync(to, film);
}

export async function film3d(a, { people, sound, to, sheet, json, folder, no, signed }, ctx) {
  const t = Date.now(), p = planned(a, people, no);
  if (!hasFfmpeg()) no('A 3D film needs ffmpeg, which is not here.');
  const program = chromes().at(-1); if (!program) no('No Chrome was found. Install Google Chrome, or say where it is with CHROME_PATH.'); // the small one, when there is one: it is quicker here
  const files = [...(sound.music ? [{ file: sound.music }] : []), ...sound.sounds];
  for (const [i, s] of files.entries()) { const q = await probe(s.file); if (!q?.audio) no(`${basename(s.file)} has no sound that can be read.`); files[i] = { ...s, seconds: q.seconds, name: `sound-${i + 1}${extname(s.file).toLowerCase()}` }; }
  const song = sound.music ? files[0] : null, singles = sound.music ? files.slice(1) : files, cli = await hyperframes(ctx, no);
  const desk = mkdtempSync(join(tmpdir(), 'auto-edit-3d-')), home = folder || join(desk, 'film'), env = { HYPERFRAMES_NO_TELEMETRY: '1', DO_NOT_TRACK: '1', PRODUCER_HEADLESS_SHELL_PATH: program, ...(process.argv[2] === '--work' ? { HYPERFRAMES_RENDER_DETACHED: '1' } : {}) }; // the command answers after 80 s and ends, this work goes on: HyperFrames would stop with it
  try {
    for (const d of ['lib', 'assets']) mkdirSync(join(home, d), { recursive: true });
    for (const [from, name] of [['scene3d.js', 'scene3d.js'], [p.letters === 'round' ? 'fonts/baloo-2-latin-700-normal.woff2' : 'fonts/archivo-black-latin-400-normal.woff2', 'words.woff2']]) copyFileSync(join(ENGINE, from), join(home, 'lib', name));
    people.forEach((f, i) => copyFileSync(f, join(home, `assets/person-${i + 1}.glb`))); for (const s of files) copyFileSync(s.file, join(home, 'assets', s.name));
    p.shots.forEach((s, i) => s.lines.forEach((l, k) => writeFileSync(join(home, `assets/voice-${i}-${k}.wav`), wav(l.wave))));
    const duck = song && !a.preview && ducked(p);
    if (duck) { await run(process.env.FFMPEG || 'ffmpeg', ['-v', 'error', '-y', '-i', song.file, '-t', String(p.seconds), '-af', `volume='${duck}':eval=frame`, join(home, 'assets/song-under.wav')], { signal: ctx.signal }); song.name = 'song-under.wav'; }
    writeFileSync(join(home, 'hyperframes.json'), '{"name":"film"}\n'); writeFileSync(join(home, 'index.html'), pageOf(p, people, song, singles));
    const go = (args, told) => run(process.execPath, [cli, ...args], { signal: ctx.signal, cwd: home, env, told }), film = join(desk, 'film.mp4'), stills = join(desk, 'stills'), at = p.shots.map((s) => +(s.at + Math.min(s.seconds - 0.05, s.hits[0] !== undefined ? s.hits[0] - 0.12 : s.seconds * 0.6)).toFixed(2)).map((x) => Math.max(0, x));
    if (a.preview) { ctx.progress('drawing one picture of each shot'); await go(['snapshot', '--at', at.join(','), '--no-end', '-o', stills]); }
    else {
      ctx.progress('drawing the film'); await go(['render', '-o', film, '-q', 'standard', '-f', '24'], (x) => ctx.progress(`drawing the film, ${x}%`));
      await louder(film, join(desk, 'loud.mp4'), ctx.signal);
      mkdirSync(stills); for (const [i, s] of at.entries()) await run(process.env.FFMPEG || 'ffmpeg', ['-v', 'error', '-y', '-ss', String(s), '-i', film, '-frames:v', '1', join(stills, `frame-${String(i).padStart(2, '0')}.png`)], { signal: ctx.signal });
    }
    const shown = readdirSync(stills).filter((f) => /^frame.*\.png$/.test(f)).sort(); if (shown.length < p.shots.length) throw new Error('HyperFrames did not draw every shot.');
    shown.forEach((f, i) => renameSync(join(stills, f), join(stills, `p-${String(i).padStart(2, '0')}.png`)));
    const across = Math.min(p.width > p.height ? 3 : 6, shown.length); await run(process.env.FFMPEG || 'ffmpeg', ['-v', 'error', '-y', '-i', join(stills, 'p-%02d.png'), '-vf', `scale=${p.width > p.height ? 480 : 300}:-2,tile=${across}x${Math.ceil(shown.length / across)}:padding=6`, '-frames:v', '1', '-q:v', '3', join(desk, 'sheet.jpg')], { signal: ctx.signal });
    const table = p.shots.map((s, i) => `shot ${i + 1}: ${s.at.toFixed(1)} s to ${(s.at + s.seconds).toFixed(1)} s, ${s.who.map((w) => `person ${w.person} ${w.move}`).join(', ')}, camera ${s.camera}, ${s.place}${s.lines.length ? `, says "${s.lines.map((l) => l.words.map((w) => w.text).join(' ')).join(' / ')}"` : ''}${s.words ? `, "${s.text}"` : ''}`), kept = folder ? [`The HyperFrames project is in ${folder}.`] : [], wrong = [];
    mkdirSync(dirname(to), { recursive: true });
    if (!a.preview) {
      const big = a.max_mb && statSync(film).size > a.max_mb * 1e6; if (big && !(await shrink(film, a.max_mb, p.seconds, ctx.signal))) wrong.push(`bigger than ${a.max_mb} MB`);
      const q = await probe(film); if (!q?.video || Math.abs(q.seconds - p.seconds) > 0.3) wrong.push(`${q?.seconds ?? 0} s long, planned were ${p.seconds}`); if ((files.length || p.shots.some((s) => s.lines.length)) && !q?.audio) wrong.push('no sound');
      copyFileSync(film, `${to}.part`); renameSync(`${to}.part`, to);
    }
    writeFileSync(sheet, signed(readFileSync(join(desk, 'sheet.jpg')))); writeFileSync(json, JSON.stringify({ made: 'ghost-auto-edit', version: 1, scene: { ...a, people, ...(sound.music ? { music: sound.music } : {}) } }, null, 1));
    return { ok: !wrong.length, pictures: [sheet], text: [a.preview ? `A preview: ${p.shots.length} shots, ${p.seconds} s, in ${Math.round((Date.now() - t) / 1000)} s. No film yet: the same without "preview" makes it.` : `Made ${to}: ${p.seconds} s, ${p.width} x ${p.height}, ${p.shots.length} shots, ${(statSync(to).size / 1e6).toFixed(1)} MB, in ${Math.round((Date.now() - t) / 1000)} s.`, ...(wrong.length ? [`NOT GOOD: ${wrong.join('; ')}.`] : []), ...(song && song.seconds < p.seconds - 0.1 ? [`Mind: the song is over after ${song.seconds.toFixed(1)} s.`] : []), ...table, ...asPost(p), `Look at the picture of its shots: ${sheet}`, ...kept].join('\n') };
  } finally { rmSync(desk, { recursive: true, force: true }); }
}
