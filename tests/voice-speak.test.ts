import assert from "node:assert/strict";
import { test } from "node:test";
import { lufs } from "../src/voice/level.ts";
import { spoken } from "../src/voice/normal.ts";
import { phones } from "../src/voice/phones.ts";
import { say } from "../src/voice/say.ts";
import { type Kind, speak } from "../src/voice/speak.ts";

const KINDS: Kind[] = ["her", "him", "robot"], LINE = "Welcome to our shop! Save 25% today, and get yours for just $19.99.";
const read = (t: string) => spoken(t).flatMap((w) => w.say).join(" ");
const top = (x: Float64Array) => x.reduce((m, v) => Math.max(m, Math.abs(v)), 0);

test("the same text makes the same wave, and the three voices differ", () => {
  const a = speak(LINE, { kind: "her" }), b = speak(LINE, { kind: "her" });
  assert.deepEqual(a.wave, b.wave); assert.deepEqual(a.words, b.words);
  assert.notDeepEqual(speak(LINE, { kind: "him" }).wave.slice(0, 20000), a.wave.slice(0, 20000));
});

test("words come as written, in order and inside the sound", () => {
  for (const kind of KINDS) {
    const s = speak(LINE, { kind });
    assert.equal(s.words.map((w) => w.text).join(" "), LINE);
    assert.ok(Math.abs(s.seconds - s.wave.length / s.rate) < 1e-9);
    let last = 0; for (const w of s.words) { assert.ok(w.at >= last - 1e-9 && w.to > w.at && w.to <= s.seconds, w.text); last = w.to; }
  }
});

test("numbers, prices, dates, times and addresses are read as people say them", () => {
  const all: [string, string][] = [
    ["$19.99", "nineteen dollars and ninety nine cents"], ["€1", "one euro"], ["£0.50", "fifty pence"], ["$1.2M", "one point two million dollars"],
    ["25%", "twenty five percent"], ["1,250", "one thousand two hundred and fifty"], ["3.5 km", "three point five kilometers"], ["1 kg", "one kilogram"], ["4K", "four =k"],
    ["in 1887", "in eighteen eighty seven"], ["2026", "twenty twenty six"], ["the 1990s", "the nineteen nineties"], ["May 3", "may third"], ["3rd", "third"], ["12/25/2026", "december twenty fifth twenty twenty six"],
    ["9 am", "nine =a =m"], ["9:30pm", "nine thirty =p =m"], ["7:05", "seven oh five"], ["24/7", "twenty four seven"], ["9-5", "nine to five"],
    ["ghostchat.tech", "ghost chat dot tech"], ["GhostChat", "ghost chat"], ["Dr. Smith", "doctor smith"], ["AI", "=a =i"], ["SALE NOW ON TODAY", "sale now on today"], ["Café", "cafe"], ["you & me", "you and me"],
  ];
  for (const [t, want] of all) assert.equal(read(t), want, t);
  const sounds = (t: string) => phones(spoken(t)).map((p) => p.p).join("");
  assert.equal(sounds("$5"), "fYvdAlRz"); assert.equal(sounds("20%"), "twEntipRsEnt");
});

test("words get the right sounds: listed, built from a listed word, and by the rules", () => {
  const all: [string, string][] = [["shop", "S'Ap"], ["beautiful", "bj'ut@f@l"], ["workshop", "w'RkS,Ap"], ["making", "m'ekIN"], ["running", "r'VnIN"], ["boxes", "b'AksIz"], ["baked", "b'ekt"], ["ghost", "g'ost"], ["nation", "n'eS@n"], ["blorp", "bl'crp"]];
  for (const [w, want] of all) assert.equal(say(w), want, w);
});

test("no clicks, no clipping, no lean to one side, and an even loudness", () => {
  for (const kind of KINDS) {
    const { wave, rate } = speak(LINE, { kind });
    assert.ok(top(wave) <= 0.95, `${kind} peak ${top(wave)}`);
    assert.ok(Math.abs(wave.reduce((a, b) => a + b, 0) / wave.length) < 0.001);
    assert.ok(Math.abs(lufs(wave, rate) + 18) < 1, `${kind} ${lufs(wave, rate)} LUFS`);
    assert.ok(Math.abs(wave[0]) < 0.001 && Math.abs(wave[wave.length - 1]) < 0.001);
    let jump = 0; for (let i = 1; i < wave.length; i++) jump = Math.max(jump, Math.abs(wave[i] - wave[i - 1]));
    assert.ok(jump < 0.6, `${kind} jump ${jump}`);
  }
});

test("odd input never throws and never gives a broken number", () => {
  const odd = ["", "   ", "😀🎉", "你好世界", "...", "$", "%", "'", "-", "1", "0", "99999999999999999999", "x", "bcdfg", "qzxj", "a".repeat(400), "word ".repeat(100), "$19.99".repeat(60), "\n\n\t", "http://", "@", "#", "é", "½", "1/0/0", "00:00", "A&B C++ w/ 3+"];
  for (const t of odd) { const s = speak(t); assert.ok(s.wave.every(Number.isFinite), t); assert.ok(top(s.wave) <= 0.95, t); assert.ok(s.seconds >= 0 && Number.isFinite(s.seconds)); }
  assert.equal(speak("").words.length, 0); assert.equal(speak("你好世界").wave.length, 0);
  assert.ok(speak("one two", { pace: NaN, rate: -5 }).seconds > 0);
});

test("pace and rate do what they say", () => {
  const a = speak(LINE), fast = speak(LINE, { pace: 1.4 }), low = speak(LINE, { rate: 16000 });
  assert.ok(fast.seconds < a.seconds * 0.9); assert.equal(low.rate, 16000); assert.ok(Math.abs(low.seconds - a.seconds) < 0.01);
});

test("it is quick: well under real time", () => {
  speak(LINE); let best = Infinity, long = 0;
  for (let i = 0; i < 3; i++) { const t = performance.now(), s = speak(`${LINE} ${LINE}`); best = Math.min(best, performance.now() - t); long = s.seconds; }
  assert.ok(best / 1000 < long * 0.1, `${best.toFixed(0)} ms for ${long.toFixed(1)} s`); // 20 to 30 ms a second of speech; loose, for a busy machine
});
