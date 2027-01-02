// The listener of the app, outside a browser: the same Whisper, opened from a folder on this computer.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import * as ort from "../../node_modules/onnxruntime-web/dist/ort.wasm.min.mjs";
import { FILES } from "../../scripts/models.ts";
import { Words } from "#src/ai/tokens.ts";
import { hear, type Models, type Word } from "#src/ai/whisper.ts";
import { single } from "#src/edit/auto.ts";
import { loudness, piecesOf, speech } from "#src/edit/hear.ts";

export const NEEDS = FILES.filter((f) => f.name !== "faces.onnx").map(({ name, sha256 }) => ({ name, sha256 }));
const RATE = 16_000;
let models: Models | undefined;
function open(folder: string): Models {
  const read = (name: string) => new Uint8Array(readFileSync(join(folder, name))), w = ort.env.wasm;
  w.numThreads = 1; w.wasmPaths = { mjs: pathToFileURL(join(folder, "ort.mjs")).href }; w.wasmBinary = read("ort.wasm");
  const once = <T>(make: () => Promise<T>) => { let p: Promise<T> | undefined; return () => (p ??= make()); }, model = (name: string) => once(() => ort.InferenceSession.create(read(name), { executionProviders: ["wasm"], logSeverityLevel: 3 }));
  return { Tensor: ort.Tensor, listener: model("listener.onnx"), encoder: model("whisper-encoder.onnx"), decoder: model("whisper-decoder.onnx"), words: once(async () => new Words(JSON.parse(new TextDecoder().decode(read("whisper-words.json"))))) };
}
// sound: one channel, 16000 numbers a second. The words with their times in it; [] when nobody speaks.
export async function listen(folder: string, sound: Float32Array, onPart: (part: number) => void = () => {}): Promise<Word[]> {
  const m = (models ??= open(folder)), all = piecesOf(speech(loudness(sound, RATE)), sound.length / RATE), out: Word[] = [];
  for (const [n, [a, b]] of all.entries()) out.push(...(await hear(m, sound.slice(Math.round(a * RATE), Math.round(b * RATE)), (p) => onPart((n + p) / all.length))).map((w) => ({ ...w, at: w.at + a, to: w.to + a })));
  return single(out).map((w) => ({ at: +w.at.toFixed(3), to: +w.to.toFixed(3), text: w.text }));
}
export { hearGroq } from "#src/ai/groq.ts";
