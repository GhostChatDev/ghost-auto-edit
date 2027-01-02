// The other listener: Groq hears more languages and makes fewer mistakes than the small one on the phone, but the sound of
// the clips goes to Groq for it. Only when the person chose it and gave their own key. Nothing else is ever sent: no picture, no name.
import type { Word } from "./whisper.ts";

export const GROQ = "https://api.groq.com";
const MODEL = "whisper-large-v3-turbo";
export class NoGroq extends Error {}
const plain = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");

// The single words come without commas and full stops; the whole text has them, and the cut needs them to know where a sentence ends.
export function dressed(words: Word[], text: string): Word[] {
  const all = text.split(/\s+/).filter(Boolean);
  let at = 0;
  return words.map((w) => { const n = all.slice(at, at + 4).findIndex((x) => plain(x) === plain(w.text)); if (n < 0) return w; at += n + 1; return { ...w, text: all[at - 1] }; });
}
type Got = { text?: string; words?: { word: string; start: number; end: number }[]; segments?: { start: number; end: number; no_speech_prob?: number; avg_logprob?: number }[] };
// Over silence and music it makes words up, as every Whisper does; what it marks so itself is left out.
export function wordsOf(g: Got): Word[] {
  const empty = (g.segments ?? []).filter((s) => (s.no_speech_prob ?? 0) > 0.6 && (s.avg_logprob ?? 0) < -0.7), all = (g.words ?? []).filter((w) => w.word.trim() && w.end >= w.start).map((w) => ({ at: w.start, to: w.end, text: w.word.trim() }));
  return dressed(all, g.text ?? "").filter((w) => !empty.some((s) => (w.at + w.to) / 2 >= s.start && (w.at + w.to) / 2 < s.end));
}
const why = (status: number) => (status === 401 || status === 403 ? "Groq didn't take your key. Look at it in Settings." : status === 429 ? "Groq says it's too much for now. Try again in a minute." : status === 413 ? "That was too long for Groq." : "Groq didn't answer.");

/** sound: one channel, 16000 numbers a second. Throws NoGroq in plain words. */
export async function hearGroq(sound: Float32Array, key: string, o: { signal?: AbortSignal; ask?: typeof fetch } = {}): Promise<Word[]> {
  const form = new FormData(), one = new Int16Array(sound.length);
  sound.forEach((v, i) => { one[i] = Math.max(-1, Math.min(1, v)) * 32767; });
  form.append("file", new Blob([head(one.byteLength), one], { type: "audio/wav" }), "sound.wav");
  for (const [k, v] of [["model", MODEL], ["response_format", "verbose_json"], ["temperature", "0"], ["timestamp_granularities[]", "word"], ["timestamp_granularities[]", "segment"]]) form.append(k, v);
  let r: Response;
  try { r = await (o.ask ?? fetch)(`${GROQ}/openai/v1/audio/transcriptions`, { method: "POST", headers: { Authorization: `Bearer ${key}` }, body: form, signal: o.signal, referrerPolicy: "no-referrer", credentials: "omit" }); } catch { o.signal?.throwIfAborted(); throw new NoGroq("Groq can't be reached. Is there a connection?"); }
  if (!r.ok) throw new NoGroq(why(r.status));
  return wordsOf((await r.json().catch(() => { throw new NoGroq(why(0)); })) as Got);
}
function head(long: number): ArrayBuffer {
  const v = new DataView(new ArrayBuffer(44)), put = (at: number, s: string) => [...s].forEach((c, i) => v.setUint8(at + i, c.charCodeAt(0)));
  put(0, "RIFF"); v.setUint32(4, 36 + long, true); put(8, "WAVEfmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, 16_000, true); v.setUint32(28, 32_000, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); put(36, "data"); v.setUint32(40, long, true);
  return v.buffer;
}
