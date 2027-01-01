// A bare page with only the small AI on it, for tests/ai-browser.test.ts.
import { findFaces } from "../../src/ai/faces.ts";
import { aiReady } from "../../src/ai/ready.ts";
import { aiRest } from "../../src/ai/run.ts";
import { hearWords } from "../../src/ai/words.ts";

const canvas = (w: number, h: number) => Object.assign(document.createElement("canvas"), { width: w, height: h });
async function facesIn(address: string, side = 480) {
  const b = await createImageBitmap(await (await fetch(address)).blob()), s = side / Math.max(b.width, b.height), c = canvas(Math.round(b.width * s), Math.round(b.height * s)), pen = c.getContext("2d")!;
  pen.fillStyle = "#888"; pen.fillRect(0, 0, c.width, c.height);
  pen.drawImage(b, 0, 0, c.width, c.height);
  return findFaces(c);
}
Object.assign(window, { ai: { aiReady, aiRest, hearWords, findFaces, facesIn, hear: (x: number[]) => hearWords(Float32Array.from(x, (v) => v / 32768)) } });
