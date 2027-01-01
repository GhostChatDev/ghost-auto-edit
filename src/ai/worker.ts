// Beside the page: opens the models this app brings along and lets them work. Only loaded when somebody needs it.
import * as ort from "../../node_modules/onnxruntime-web/dist/ort.wasm.min.mjs"; // the smallest build: one processor, no graphics card needed
import { boxes, SIDE, square, type Face } from "./boxes.ts";
import { Words } from "./tokens.ts";
import { hear, type Word } from "./whisper.ts";

export type Ask = { from: string } & ({ job: "words"; sound: Float32Array } | { job: "faces"; rgba: Uint8ClampedArray; wide: number; high: number });
export type Said = { part: number } | { bad: string } | { out: Word[] | Face[] };
const say = (x: Said) => (self as unknown as Worker).postMessage(x);

type Listed = { name: string; bytes: number; sha256: string };
let list: Promise<Listed[]> | undefined;
// A file the browser has already is not fetched again; a new version has a new address.
async function file(from: string, name: string): Promise<Uint8Array> {
  const all = await (list ??= fetch(`${from}list.json`).then((r) => r.json()).then((l) => l.files)), f = all.find((x: Listed) => x.name === name);
  if (!f) throw new Error(`The models are older than the app: ${name} is missing. Run: npm run models`);
  for (const cache of ["force-cache", "reload"] as const) {
    const r = await fetch(`${from}${name}?${f.sha256.slice(0, 8)}`, { cache }), b = new Uint8Array(await r.arrayBuffer());
    if (r.ok && b.length === f.bytes) return b;
  }
  throw new Error("A model didn't arrive whole. Check the connection and try again.");
}
const once = <T>(make: (from: string) => Promise<T>) => { let p: Promise<T> | undefined; return (from: string) => (p ??= make(from)); };
const engine = once(async (from) => {
  const w = ort.env.wasm;
  w.numThreads = 1; // more needs a page that is shut off from others, which most hosts can't do
  w.wasmPaths = { mjs: `${from}ort.js` };
  w.wasmBinary = await file(from, "ort.wasm");
});
const open = (name: string) => once(async (from) => { await engine(from); return ort.InferenceSession.create(await file(from, name), { executionProviders: ["wasm"], logSeverityLevel: 3 }); });
const listener = open("listener.onnx"), encoder = open("whisper-encoder.onnx"), decoder = open("whisper-decoder.onnx"), faces = open("faces.onnx");
const words = once(async (from) => new Words(JSON.parse(new TextDecoder().decode(await file(from, "whisper-words.json")))));

async function work(a: Ask): Promise<Word[] | Face[]> {
  if (a.job === "words") return hear({ Tensor: ort.Tensor, listener: () => listener(a.from), encoder: () => encoder(a.from), decoder: () => decoder(a.from), words: () => words(a.from) }, a.sound, (part) => say({ part }));
  const s = await faces(a.from), r = await s.run({ input: new ort.Tensor("float32", square(a.rgba), [1, 3, SIDE, SIDE]) });
  return boxes((n) => r[n].data as Float32Array, a.wide, a.high);
}
self.onmessage = (e: MessageEvent<Ask>) => work(e.data).then((out) => say({ out }), (x) => say({ bad: x instanceof Error ? x.message : String(x) }));
