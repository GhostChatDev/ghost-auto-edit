import { canEncodeAudio } from "mediabunny";
import type { Wish } from "#src/edit/make.ts";
import { groqMay } from "./settings.ts";

// The parts that are only fetched when a film needs them: the voice made of math, and the small AI models when the app was
// built with them (npm run models). Without the models the app edits all the same. Nothing here sends anything away, but
// for one thing the person has to choose: Groq as the listener, with their own key.
export async function hearsHere(): Promise<boolean> { const { aiReady } = await import("#src/ai/ready.ts"); return aiReady(); }

// groq: the person's key. tell: something they should know about this film.
export async function helpers(o: { groq?: string; tell?: (note: string) => void } = {}): Promise<Pick<Wish, "speak" | "find" | "hearWords">> {
  const speak: Wish["speak"] = async (text, kind) => (await import("#src/voice/speak.ts")).speak(text, { kind, pace: 1.15, rate: 44_100 }), here = await hearsHere().catch(() => false);
  const own: Wish["hearWords"] = async (sound, o) => { try { return await (await import("#src/ai/words.ts")).hearWords(sound, o); } finally { (await import("#src/ai/run.ts")).aiRest(); } }; // its memory is needed for the film now
  const find: Wish["find"] = here ? async (c) => (await import("#src/ai/faces.ts")).findFaces(c) : undefined;
  if (!o.groq || !groqMay) return { speak, find, hearWords: here ? own : undefined };
  const { hearGroq, NoGroq } = await import("#src/ai/groq.ts");
  let off = false; // it didn't answer once: the rest of this film is not asked for again
  return { speak, find, hearWords: async (sound, x) => {
    if (!off) try { return await hearGroq(sound, o.groq!, x); } catch (e) { if (!(e instanceof NoGroq)) throw e; off = true; o.tell?.(`${e.message} ${here ? "The small AI on this device listened instead." : "So nobody listened to your clips."}`); }
    return here ? own(sound, x) : [];
  } };
}

// Sound as AAC plays everywhere. Where the browser can't write it, a small piece of ffmpeg does (mediabunny's own).
let aac: Promise<void> | undefined;
export const aacHere = (): Promise<void> => (aac ??= (async () => { if (!(await canEncodeAudio("aac", { numberOfChannels: 2, sampleRate: 48_000 }))) (await import("@mediabunny/aac-encoder")).registerAacEncoder(); })().catch(() => { aac = undefined; }));
