// npm run models : fetches the small AI (speech and faces) once into public/models/, so the app brings it along and never
// asks another address for it. Each file is one exact version; what doesn't match its SHA-256 is thrown away. Git leaves
// the folder out. What is already there is not fetched again. Without these files the app works, only without captions
// of speech and without faces.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const hub = (repo: string, version: string) => `https://huggingface.co/${repo}/resolve/${version}`;
const WHISPER = hub("onnx-community/whisper-tiny_timestamped", "517244293732ee2d58139af5814231b7e6830a0d");
const ORT = "node_modules/onnxruntime-web/dist";
type File = { name: string; what: string; from: string; sha256: string; licence: string };
export const FILES: File[] = [
  { name: "ort.wasm", what: "ONNX Runtime Web 1.31.1, runs the models", from: `${ORT}/ort-wasm-simd-threaded.wasm`, sha256: "4b884c203b0fa48d057be3332c65513ff85aa3c5bddd6946acc0fab7ecda001d", licence: "MIT" },
  { name: "ort.js", what: "starts ort.wasm", from: `${ORT}/ort-wasm-simd-threaded.mjs`, sha256: "30ed0b5cd1182ede931fea448afb567d4dc705ec957af09f108a2be5f770dac3", licence: "MIT" },
  { name: "listener.onnx", what: "Silero VAD 5, hears whether somebody speaks", from: `${hub("onnx-community/silero-vad", "e71cae966052b992a7eca6b17738916ce0eca4ec")}/onnx/model_quantized.onnx`, sha256: "982c96dc518784fb9d19bc7f56cc8252473b020e4f2099f32049e4ad0b3b43e7", licence: "MIT" },
  // Not the int8 one (10 MB): on 37 real recordings it got 31 of 100 words wrong, this one 16.
  { name: "whisper-encoder.onnx", what: "Whisper tiny, hears", from: `${WHISPER}/onnx/encoder_model_fp16.onnx`, sha256: "d0e0e8a97d1c35092d457e446dc7312bfd31b1b7c511cebd083c92a25da03759", licence: "MIT" },
  { name: "whisper-decoder.onnx", what: "Whisper tiny, writes", from: `${WHISPER}/onnx/decoder_model_merged_int8.onnx`, sha256: "ced2053c1aa8ff7048927197416a5c169f50010e7b280e5d564b46a991fca011", licence: "MIT" },
  { name: "whisper-words.json", what: "Whisper, its list of words", from: `${WHISPER}/vocab.json`, sha256: "50d6a919f0a0601d56a04eb583c780d18553aa388254ba3158eb6a00f13e2c1a", licence: "MIT" },
  { name: "faces.onnx", what: "YuNet 2023mar, finds faces", from: `${hub("opencv/face_detection_yunet", "3cc26e7f1014a5ee5d74a42acee58bafc9d0a310")}/face_detection_yunet_2023mar.onnx`, sha256: "8f2383e4dd3cfbb4553ea8718107fc0423210dc964f9f4280604804ed2552fa4", licence: "MIT" },
];

// The MIT licence asks that its text goes along with every copy.
const LICENCES = `The files in this folder are made by others and free to use under the MIT licence:

ort.wasm, ort.js: ONNX Runtime Web. Copyright (c) Microsoft Corporation. https://github.com/microsoft/onnxruntime
listener.onnx: Silero VAD. Copyright (c) 2020-present Silero Team. https://github.com/snakers4/silero-vad
whisper-*: Whisper tiny. Copyright (c) 2022 OpenAI. https://github.com/openai/whisper (turned into ONNX by onnx-community)
faces.onnx: YuNet. Copyright (c) 2020 Shiqi Yu <shiqi.yu@gmail.com>. https://github.com/opencv/opencv_zoo

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation
files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy,
modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the
Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the
Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE
WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR
COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR
OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
`;
const sum = (b: Uint8Array) => createHash("sha256").update(b).digest("hex");
const mb = (n: number) => `${(n / 1e6).toFixed(1)} MB`;

export async function get(dir: string, files = FILES, say: (s: string) => void = console.log): Promise<void> {
  mkdirSync(dir, { recursive: true });
  rmSync(join(dir, "list.json"), { force: true }); // only a whole set has a list
  const list = [];
  for (const f of files) {
    const to = join(dir, f.name);
    let b: Uint8Array | undefined = existsSync(to) ? readFileSync(to) : undefined;
    if (b && sum(b) !== f.sha256) { say(`${f.name} isn't the right version: fetched again.`); rmSync(to); b = undefined; }
    if (!b) {
      if (f.from.startsWith("https:")) { const r = await fetch(f.from).catch((e) => { throw new Error(`${f.name}: ${new URL(f.from).host} can't be reached (${e.cause?.code ?? e.message}). Behind a company proxy: NODE_USE_ENV_PROXY=1 npm run models`); }); if (!r.ok) throw new Error(`${f.name}: ${f.from} answered ${r.status}`); b = new Uint8Array(await r.arrayBuffer()); } else b = readFileSync(f.from);
      if (sum(b) !== f.sha256) throw new Error(`${f.name} doesn't match its SHA-256 and was thrown away (got ${sum(b)}).`);
      writeFileSync(to, b);
      say(`${f.name}  ${mb(b.length)}  ${f.what}`);
    }
    list.push({ name: f.name, bytes: b.length, sha256: f.sha256, what: f.what, from: f.from.replace("node_modules/", "npm: "), licence: f.licence });
  }
  for (const old of readdirSync(dir)) if (!files.some((f) => f.name === old)) rmSync(join(dir, old), { recursive: true });
  writeFileSync(join(dir, "LICENCES.txt"), LICENCES);
  const bytes = list.reduce((n, f) => n + f.bytes, 0);
  writeFileSync(join(dir, "list.json"), `${JSON.stringify({ bytes, files: list }, null, 2)}\n`);
  say(`The small AI is there: ${files.length} files, ${mb(bytes)}, in ${dir}`);
}

if (process.argv[1]?.endsWith("models.ts")) await get("public/models").catch((e) => { console.error(e.message); process.exitCode = 1; });
