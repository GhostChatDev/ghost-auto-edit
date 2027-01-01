import type { Wish } from "#src/edit/make.ts";

// The parts that are only fetched when a film needs them: the voice made of math, and the small AI models when the app was
// built with them (npm run models). Without the models the app edits all the same. Nothing here sends anything away.
export async function hearsHere(): Promise<boolean> { const { aiReady } = await import("#src/ai/ready.ts"); return aiReady(); }

export async function helpers(): Promise<Pick<Wish, "speak" | "find" | "hearWords">> {
  const speak: Wish["speak"] = async (text, kind) => (await import("#src/voice/speak.ts")).speak(text, { kind, pace: 1.15, rate: 44_100 });
  if (!(await hearsHere().catch(() => false))) return { speak };
  return { speak, find: async (c) => (await import("#src/ai/faces.ts")).findFaces(c), hearWords: async (sound, o) => { try { return await (await import("#src/ai/words.ts")).hearWords(sound, o); } finally { (await import("#src/ai/run.ts")).aiRest(); } } }; // its memory is needed for the film now
}
