// What is said in a clip, word by word, heard on this computer: nothing is sent. The listener is the small Whisper of the app. It is
// not in the packed studio (64 MB), so it is fetched once from the branch listener-1 of this project, each file by its SHA-256, and kept.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { NEEDS, hearGroq, listen } from './engine/ear.mjs';
import { hasFfmpeg, numbers } from './ffmpeg.mjs';

const FROM = 'https://raw.githubusercontent.com/GhostChatDev/ghost-auto-edit/34d4f156968980727c5be528263858fab65ba2c0', MOST = 360; // the branch listener-1, by its exact commit
// With a key of its own (not GROQ_API_KEY, which may be there for something else) Groq listens instead: more exact, more languages, but the sound goes to Groq.
const groq = () => process.env.AUTO_EDIT_GROQ_KEY?.trim();
const home = () => process.env.AUTO_EDIT_LISTENER || join(process.env.XDG_CACHE_HOME || join(homedir(), '.cache'), 'ghost-auto-edit/listener-1');
const sum = (b) => createHash('sha256').update(b).digest('hex');
const kept = (name) => (name === 'ort.js' ? 'ort.mjs' : name); // Node asks for this ending

let there;
async function fetched(progress, signal) {
  const folder = home(); mkdirSync(folder, { recursive: true });
  for (const [n, f] of NEEDS.entries()) {
    const to = join(folder, kept(f.name));
    if (existsSync(to) && sum(readFileSync(to)) === f.sha256) continue;
    progress(`fetching the listener, ${n + 1} of ${NEEDS.length} (once)`);
    const r = await fetch(`${FROM}/${f.name}`, { signal: AbortSignal.any([AbortSignal.timeout(120_000), ...(signal ? [signal] : [])]) }).catch((e) => { signal?.throwIfAborted(); throw new Error(`the listener could not be fetched (${e.cause?.code ?? e.message})`); });
    if (!r.ok) throw new Error(`the listener could not be fetched (${new URL(FROM).host} answered ${r.status})`);
    const b = Buffer.from(await r.arrayBuffer()), part = `${to}.${process.pid}`;
    if (sum(b) !== f.sha256) throw new Error(`${f.name} of the listener is not the right version and was thrown away`);
    try { writeFileSync(part, b); renameSync(part, to); } finally { rmSync(part, { force: true }); }
  }
  return folder;
}

/** The words of a clip, [] when nobody speaks; more: it is longer than what is listened to. Kept for the next time.
 * engine: gives the sound as numbers where there is no ffmpeg. */
export async function wordsOf(file, { progress = () => {}, signal, engine } = {}) {
  const key = groq(), folder = key ? home() : await (there ??= fetched(progress, signal).catch((e) => { there = undefined; throw e; })), s = statSync(file), to = join(folder, 'heard', `${sum(`${file}|${s.size}|${s.mtimeMs}${key ? '|groq' : ''}`).slice(0, 24)}.json`);
  if (existsSync(to)) return JSON.parse(readFileSync(to, 'utf8'));
  const sound = await (hasFfmpeg() ? numbers(file, MOST + 1, signal) : engine(file, MOST + 1)), more = sound.length > MOST * 16_000;
  if (key) progress('Groq is listening');
  const part = sound.subarray(0, MOST * 16_000), words = key ? (part.length ? await hearGroq(part, key, { signal }) : []) : await listen(folder, part, (p) => { signal?.throwIfAborted(); progress(`listening, ${Math.round(p * 100)}%`); }), out = { words, more };
  mkdirSync(join(folder, 'heard'), { recursive: true, mode: 0o700 }); writeFileSync(`${to}.${process.pid}`, JSON.stringify(out)); renameSync(`${to}.${process.pid}`, to);
  return out;
}
