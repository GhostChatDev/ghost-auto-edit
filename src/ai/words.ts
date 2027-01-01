// What is said in a clip, word by word, in the language it is said in. Worked out on this device: nothing is sent.
import { run } from "./run.ts";
import type { Word } from "./whisper.ts";

// sound: one channel, 16000 numbers a second, up to 60 seconds. Silence, noise and music give []. Times in seconds; in
// languages without spaces between words, short phrases instead of words. Ask aiReady() first.
export async function hearWords(sound: Float32Array, o: { onPart?: (part: number) => void; signal?: AbortSignal } = {}): Promise<Word[]> {
  const copy = sound.slice(0, 60 * 16000); // the caller keeps its own
  return run<Word[]>("words", { sound: copy }, [copy.buffer], o);
}
