// The small AI for real: the built page with its rule, the models, a browser. Needs: npm run models. Clips: tests/ai-clips.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { RULE } from "../scripts/only-here.ts";
import { RATE, songFor } from "../src/edit/song.ts";
import { STYLE_IDS } from "../src/edit/styles.ts";
import { aiPage, missing, NEEDS } from "./ai-site.ts";

type Word = { at: number; to: number; text: string };
type Ai = { aiReady(): Promise<boolean>; aiRest(): void; hearWords(x: Float32Array, o?: { signal?: AbortSignal; onPart?: (p: number) => void }): Promise<Word[]>; hear(x: number[]): Promise<Word[]>; facesIn(a: string): Promise<{ x: number; y: number; w: number; h: number; sure: number }[]> };
declare global { interface Window { ai: Ai } }
const file = (n: string) => readFileSync(join(import.meta.dirname, "ai-clips", n));
const plain = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "").replace("harbour", "harbor");

test("the page's rule lets the small AI start", () => assert.ok(RULE.includes(NEEDS)));

test("without the models the page says so, and nothing breaks", { timeout: 60_000 }, async (t) => aiPage(t, async (p) => assert.equal(await p.evaluate(() => window.ai.aiReady()), false), { publicDir: false }));

test("speech, noise and faces on the device", { timeout: 240_000 }, async (t) => {
  if (missing(t)) return;
  await aiPage(t, async (p) => {
    assert.equal(await p.evaluate(() => window.ai.aiReady()), true);
    for (const n of ["shop", "spanish"]) await t.test(`the words of ${n}, at their time`, async () => {
      const r = await p.evaluate(async (b64) => {
        const d = await new OfflineAudioContext(1, 1, 16000).decodeAudioData(Uint8Array.from(atob(b64), (x) => x.charCodeAt(0)).buffer), parts: number[] = [], from = performance.now();
        let slow = 0, last = from;
        const beat = setInterval(() => { const n = performance.now(); slow = Math.max(slow, n - last); last = n; }, 20);
        const words = await window.ai.hearWords(d.getChannelData(0), { onPart: (x) => parts.push(x) });
        clearInterval(beat);
        return { words, parts, slow, took: performance.now() - from, length: d.length };
      }, file(`${n}.ogg`).toString("base64"));
      const real = JSON.parse(file(`${n}.json`).toString()) as Word[], off: number[] = [];
      let wrong = 0;
      for (const w of real) { const g = r.words.find((x) => plain(x.text) === plain(w.text) && Math.abs(x.at - w.at) < 0.5); if (g) off.push(Math.abs(g.at - w.at)); else wrong++; }
      off.sort((a, b) => a - b);
      t.diagnostic(`${n}: ${r.words.length} words, ${wrong} of ${real.length} wrong, half within ${off[off.length >> 1].toFixed(3)} s, the worst ${off.at(-1)!.toFixed(3)} s, took ${(r.took / 1000).toFixed(1)} s, page busy at most ${Math.round(r.slow)} ms`);
      assert.ok(wrong <= 2 && Math.abs(r.words.length - real.length) <= 2, r.words.map((w) => w.text).join(" "));
      assert.ok(off[off.length >> 1] < 0.1 && off.at(-1)! < 0.35);
      assert.ok(r.words.every((w, i) => w.to >= w.at && (!i || w.at >= r.words[i - 1].at)));
      assert.ok(r.parts.at(-1) === 1 && r.parts.every((x, i) => !i || x >= r.parts[i - 1]), String(r.parts));
    });
    await t.test("silence, hiss and our own music: no words", async () => {
      let n = 7;
      const chance = () => (n = (n * 1103515245 + 12345) % 2147483648) / 1073741824 - 1, sounds: Record<string, number[]> = { silence: new Array(160000).fill(0), hiss: Array.from({ length: 160000 }, () => Math.round(chance() * 6000)) };
      for (const s of STYLE_IDS) { const st = songFor(s, 15, 1); sounds[`music ${s}`] = Array.from({ length: 15 * 16000 }, (_, i) => { const a = Math.floor((i * RATE) / 16000); return Math.round(((st.L[a] + st.R[a] + st.L[a + 1] + st.R[a + 1]) / 4) * 32767); }); }
      for (const [name, x] of Object.entries(sounds)) assert.deepEqual(await p.evaluate((x) => window.ai.hear(x), x), [], name);
    });
    await t.test("faces: where they are, and none where nobody is", async () => {
      const at = (n: string) => p.evaluate((a) => window.ai.facesIn(a), `data:image/webp;base64,${file(n).toString("base64")}`), middle = (f: { x: number; w: number }) => f.x + f.w / 2;
      const one = await at("one.webp"), three = (await at("three.webp")).sort((a, b) => a.x - b.x);
      assert.equal(one.length, 1);
      assert.ok(Math.abs(middle(one[0]) - 0.47) < 0.05 && Math.abs(one[0].y + one[0].h / 2 - 0.38) < 0.05, JSON.stringify(one));
      assert.deepEqual(three.map((f) => Math.round(middle(f) * 10)), [2, 5, 8]);
      assert.deepEqual(await at("nobody.webp"), []);
    });
    await t.test("the worker may not reach another address either", async () => {
      assert.equal(p.workers().length, 1);
      assert.equal(await p.workers()[0].evaluate(() => fetch("https://example.com/", { mode: "no-cors" }).then(() => "sent", () => "refused")), "refused");
    });
    await t.test("stopping works at once, and the next job still runs", async () => {
      const r = await p.evaluate(async () => {
        const c = new AbortController(), x = Float32Array.from({ length: 960000 }, (_, i) => Math.sin(i / 9) * 0.3), from = performance.now();
        setTimeout(() => c.abort(), 100);
        const said = await window.ai.hearWords(x, { signal: c.signal }).then(() => "done", (e) => e.name), took = performance.now() - from;
        return { said, took, next: await window.ai.hearWords(x.subarray(0, 16000)) };
      });
      assert.equal(r.said, "AbortError");
      assert.ok(r.took < 1000, `${r.took} ms`);
      assert.deepEqual(r.next, []);
      await p.evaluate(() => window.ai.aiRest());
      const from = Date.now();
      while (p.workers().length && Date.now() - from < 5000) await p.waitForTimeout(50);
      t.diagnostic(`the worker was gone after ${Date.now() - from} ms`);
      assert.equal(p.workers().length, 0, "the memory is given back");
    });
  });
});
