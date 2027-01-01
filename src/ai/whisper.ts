// Writes down what is said, with the Whisper model. Works the same in the browser and in Node: it gets the opened models.
import type { InferenceSession, Tensor as T } from "onnxruntime-web/wasm";
import { looks, path } from "./align.ts";
import { MOMENTS, mel, PITCHES, RATE } from "./mel.ts";
import { back, packed, PIECE, quiet, rounds, speech, type Part } from "./speech.ts";
import { END, FIRST_LANGUAGE, keep, LANGUAGES, NEVER, NO_SPEECH, NO_TIMES, SPACE, START, WRITE, Words } from "./tokens.ts";

export type Word = { at: number; to: number; text: string };
type Tensor = typeof T;
export type Models = { Tensor: Tensor; listener: () => Promise<InferenceSession>; encoder: () => Promise<InferenceSession>; decoder: () => Promise<InferenceSession>; words: () => Promise<Words> };
type Feeds = Record<string, T>;

const LAYERS = 4, HEADS = 6, WIDE = 64, MOST = 220;
const ALIGN = [[2, 2], [3, 0], [3, 2], [3, 3], [3, 4], [3, 5]]; // the heads that follow the sound in this model
// Real speech, also with loud music, stays far from these; what the model makes up for noise and music is past one of them.
const UNSURE = -1, NOBODY = 0.5;

// How sure the listener is that somebody speaks, for each piece.
async function listen(m: Models, sound: Float32Array): Promise<Float32Array> {
  const s = await m.listener(), out = new Float32Array(Math.ceil(sound.length / PIECE)), sr = new m.Tensor("int64", BigInt64Array.of(BigInt(RATE)), []);
  let state = new m.Tensor("float32", new Float32Array(256), [2, 1, 128]);
  const x = new Float32Array(64 + PIECE); // with the end of the piece before
  for (let i = 0; i < out.length; i++) {
    x.copyWithin(0, PIECE);
    x.fill(0, 64);
    x.set(sound.subarray(i * PIECE, (i + 1) * PIECE), 64);
    const r = await s.run({ input: new m.Tensor("float32", x, [1, x.length]), state, sr });
    out[i] = (r.output.data as Float32Array)[0];
    state = r.stateN as typeof state;
  }
  return out;
}

const past = (m: Models): Feeds => Object.fromEntries(Array.from({ length: LAYERS }, (_, l) => ["decoder.key", "decoder.value", "encoder.key", "encoder.value"].map((n) => [`past_key_values.${l}.${n}`, new m.Tensor("float32", new Float32Array(0), [1, HEADS, 0, WIDE])])).flat());
const ask = (m: Models, tokens: number[], heard: T, old: Feeds | null): Feeds => ({
  input_ids: new m.Tensor("int64", BigInt64Array.from(tokens, BigInt), [1, tokens.length]), encoder_hidden_states: heard,
  use_cache_branch: new m.Tensor("bool", Uint8Array.of(old ? 1 : 0), [1]), ...(old ?? past(m)),
});
// The log of how likely each number is.
function likely(x: Float32Array): Float32Array {
  let top = -Infinity, sum = 0;
  for (const v of x) top = Math.max(top, v);
  for (const v of x) sum += Math.exp(v - top);
  return x.map((v) => v - top - Math.log(sum));
}
const best = (x: ArrayLike<number>) => { let b = 0; for (let i = 1; i < x.length; i++) if (x[i] > x[b]) b = i; return b; };

// The most likely words, one token after the other.
async function write(m: Models, d: InferenceSession, heard: T, head: number[], stop: () => void): Promise<{ tokens: number[]; sure: number }> {
  const mine = d.outputNames.filter((n) => /^present\..*decoder/.test(n)), tokens: number[] = [];
  let r = await d.run(ask(m, head, heard, null), ["logits", ...d.outputNames.filter((n) => n.startsWith("present."))]), sum = 0;
  const old: Feeds = {};
  const take = (names: readonly string[]) => { for (const n of names) old[n.replace("present", "past_key_values")] = r[n] as T; };
  take(d.outputNames.filter((n) => n.startsWith("present.")));
  for (;;) {
    stop();
    const all = r.logits.data as Float32Array, x = all.slice(all.length - r.logits.dims[2]);
    for (const t of NEVER) x[t] = -Infinity;
    if (!tokens.length) x[SPACE] = x[END] = -Infinity;
    x.fill(-Infinity, END + 1);
    const p = likely(x), t = best(p);
    sum += p[t];
    if (t === END || tokens.length >= MOST) break;
    tokens.push(t);
    if (keep(tokens) < tokens.length) break;
    r = await d.run(ask(m, [t], heard, old), ["logits", ...mine]);
    take(mine);
  }
  return { tokens, sure: sum / (tokens.length + 1) };
}

// When each token starts and ends, in seconds of this round.
async function when(m: Models, d: InferenceSession, heard: T, head: number[], tokens: number[], seconds: number): Promise<number[]> {
  const all = [...head, ...tokens, END], names = [...new Set(ALIGN.map(([l]) => `cross_attentions.${l}`))], r = await d.run(ask(m, all, heard, null), names);
  const wide = heard.dims[1], moments = Math.min(wide, Math.max(1, Math.ceil(seconds * 50))), rows = tokens.length + 1, from = head.length - 1;
  const heads = ALIGN.map(([l, h]) => {
    const a = r[`cross_attentions.${l}`].data as Float32Array, out = new Float32Array(rows * moments);
    for (let t = 0; t < rows; t++) { const o = (h * all.length + from + t) * wide; out.set(a.subarray(o, o + moments), t * moments); }
    return out;
  });
  return path(looks(heads, rows, moments), rows, moments).map((x) => x / 50);
}

export async function hear(m: Models, sound: Float32Array, onPart: (part: number) => void = () => {}, stop: () => void = () => {}): Promise<Word[]> {
  if (quiet(sound)) return [];
  const parts = speech(await listen(m, sound), sound.length);
  onPart(0.1);
  if (!parts.length) return [];
  const all = rounds(parts), enc = await m.encoder(), out: Word[] = [], heard: T[] = [];
  const long = (r: Part[]) => r.reduce((n, p) => n + p.to - p.from, 0) / RATE;
  for (const r of all) {
    stop();
    heard.push((await enc.run({ input_features: new m.Tensor("float32", mel(packed(sound, r)), [1, PITCHES, MOMENTS]) })).last_hidden_state as T);
    onPart(0.1 + (0.5 * heard.length) / all.length);
  }
  // One language for the whole sound: each round votes, a longer one more.
  const dec = await m.decoder(), words = await m.words(), votes = new Float64Array(LANGUAGES), nobody: number[] = [];
  for (const [i, h] of heard.entries()) {
    const p = likely((await dec.run(ask(m, [START], h, null), ["logits"])).logits.data as Float32Array);
    nobody.push(Math.exp(p[NO_SPEECH]));
    for (let l = 0; l < LANGUAGES; l++) votes[l] += p[FIRST_LANGUAGE + l] * long(all[i]);
  }
  const language = FIRST_LANGUAGE + best(votes), head = [START, language, WRITE, NO_TIMES];
  for (const [i, h] of heard.entries()) {
    stop();
    const w = await write(m, dec, h, head, stop), tokens = w.tokens.slice(0, keep(w.tokens));
    if (tokens.length && w.sure > UNSURE && nobody[i] < NOBODY) {
      const start = await when(m, dec, h, head, tokens, long(all[i]));
      for (const x of words.split(tokens, language)) out.push({ ...back(start[x.from], start[x.to], all[i]), text: x.text });
    }
    onPart(0.6 + (0.4 * (i + 1)) / heard.length);
  }
  return out;
}
