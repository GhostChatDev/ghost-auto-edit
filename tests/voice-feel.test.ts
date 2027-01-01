// The voice with feelings: each one does what a person's voice does, and the voice without one stays as it was.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";
import { FEELINGS, type Feeling } from "../src/voice/feel.ts";
import { lufs } from "../src/voice/level.ts";
import { say } from "../src/voice/say.ts";
import { TALE } from "../src/voice/tale.ts";
import { type Kind, speak } from "../src/voice/speak.ts";

const LINE = "One night, she saw a *bright* light. What could it be?", KINDS: Kind[] = ["her", "him", "child", "boy", "giant", "mouse"];
// The height of the voice, measured on the finished wave: where it is most like itself a moment later.
function heights(kind: Kind, feeling: Feeling): number[] {
  const { wave, rate } = speak(LINE, { kind, feeling, rate: 11025 }), out: number[] = [], N = 400;
  for (let a = 0; a + N + 220 < wave.length; a += 220) {
    let own = 0; for (let i = 0; i < N; i++) own += wave[a + i] ** 2; if (own / N < 0.002) continue;
    let best = 0, lag = 0; for (let d = Math.floor(rate / 500); d < rate / 55; d++) { let s = 0, e = 0; for (let i = 0; i < N; i++) { s += wave[a + i] * wave[a + i + d]; e += wave[a + i + d] ** 2; } const r = s / Math.sqrt(own * e + 1e-9); if (r > best + 0.02) { best = r; lag = d; } }
    if (best > 0.75) out.push(12 * Math.log2(rate / lag / 100));
  }
  return out.sort((a, b) => a - b);
}
const middle = (x: number[]) => x[x.length >> 1], spread = (x: number[]) => x[Math.floor(x.length * 0.85)] - x[Math.floor(x.length * 0.15)];

test("without a feeling every voice is the very same wave as before", () => {
  const sha = (kind: Kind) => createHash("sha1").update(new Uint8Array(speak("Welcome to our shop! Save 25% today. Who wins, and why?", { kind }).wave.buffer)).digest("hex").slice(0, 12);
  assert.deepEqual([sha("her"), sha("him"), sha("robot")], ["703750f36efa", "0709585169eb", "99867f8d05a7"]);
});

test("glad is higher and livelier, sad is lower, slower and flatter", () => {
  const glad = heights("him", "excited"), sad = heights("him", "sad"), long = (f: Feeling) => speak(LINE, { kind: "him", feeling: f }).seconds;
  assert.ok(middle(glad) > middle(sad) + 3, `${middle(glad)} against ${middle(sad)}`);
  assert.ok(spread(glad) > spread(sad) * 1.3, `${spread(glad)} against ${spread(sad)}`);
  assert.ok(long("sad") > long("excited") * 1.25 && long("sleepy") > long("warm"));
});

test("a whisper has no voice in it, and nobody else whispers", () => {
  assert.ok(heights("her", "whisper").length * 4 < heights("her", "warm").length);
});

test("every speaker with every feeling: whole, even in loudness, no click, every word in its place", () => {
  for (const kind of KINDS) for (const feeling of FEELINGS) {
    const s = speak(LINE, { kind, feeling }), name = `${kind} ${feeling}`; let top = 0, jump = 0, last = 0;
    s.wave.forEach((x, i) => { top = Math.max(top, Math.abs(x)); if (i) jump = Math.max(jump, Math.abs(x - s.wave[i - 1])); });
    assert.ok(Number.isFinite(top) && top <= 0.95 && jump < 0.6, `${name}: ${top} ${jump}`);
    assert.ok(Math.abs(lufs(s.wave, s.rate) + 18) < 1.5, `${name}: ${lufs(s.wave, s.rate)} LUFS`);
    assert.equal(s.words.map((w) => w.text).join(" "), LINE.replaceAll("*", ""));
    for (const w of s.words) { assert.ok(w.at >= last - 1e-9 && w.to > w.at && w.to <= s.seconds, name); last = w.to; }
  }
});

test("a word between stars is said longer", () => {
  const at = (t: string) => { const w = speak(t, { feeling: "warm" }).words.find((x) => x.text.includes("bright"))!; return w.to - w.at; };
  assert.ok(at("She saw a *bright* light.") > at("She saw a bright light.") * 1.1);
  assert.ok(speak("**", { feeling: "sad" }).wave.length === 0 && speak("a * b", { feeling: "sad" }).seconds > 0);
});

test("names and words of stories are said right, and every sign in the list is a sound", () => {
  for (const [w, want] of [["mia", "m'i@"], ["laughed", "l'aft"], ["tiger", "t'YgR"], ["sword", "s'crd"]]) assert.equal(say(w), want);
  for (const pair of TALE.split(/\s+/)) { const [w, sounds] = pair.split("="); assert.match(sounds, /^[',iIeEaAcoUuVR@YWOpbtdkgfvTDszSZCJhmnNlLrQwjX]+$/, w); assert.ok(speak(w, { feeling: "warm", rate: 8000 }).wave.every(Number.isFinite), w); }
});
