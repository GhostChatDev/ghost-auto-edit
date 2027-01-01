import { test } from "node:test";
import assert from "node:assert/strict";
import { cleaned, fft } from "../src/edit/clean.ts";
import { speak } from "../src/voice/speak.ts";

const RATE = 44_100;
const hiss = (n: number, loud: number) => { let s = 11, low = 0; return Float32Array.from({ length: n }, () => { s = (s * 16807) % 2147483647; const v = (s / 2147483647 - 0.5) * 2; low = low * 0.9 + v * 0.1; return (v * 0.4 + low * 2) * loud; }); };
const level = (x: ArrayLike<number>, a = 0, b = x.length) => { let e = 0; for (let i = a; i < b; i++) e += x[i] ** 2; return 20 * Math.log10(Math.sqrt(e / (b - a)) + 1e-9); };

test("taken apart and put together again, a sound is the same", () => {
  const re = Float64Array.from({ length: 1024 }, (_, i) => Math.sin(i * 0.37) + Math.cos(i * 1.9)), im = new Float64Array(1024), was = re.slice();
  fft(re, im); fft(re, im, true);
  assert.ok(re.every((v, i) => Math.abs(v - was[i]) < 1e-9) && im.every((v) => Math.abs(v) < 1e-9));
});
test("the noise behind a voice goes, the voice stays", () => {
  const voice = speak("Good morning. This is my little shop. Come in and look around.", { kind: "him", rate: RATE }).wave, quiet = RATE, n = voice.length + 2 * quiet, clean = new Float32Array(n);
  clean.set(Float32Array.from(voice), quiet);
  const noise = hiss(n, 0.04), both = clean.map((v, i) => v + noise[i]), x = { L: both.slice(), R: both.slice() };
  assert.equal(cleaned(x, [{ a: 0, b: n }]), true);
  const pause = (y: ArrayLike<number>) => level(y, 4000, quiet - 4000), wrong = (y: Float32Array) => level(y.map((v, i) => v - clean[i]), quiet, n - quiet);
  assert.ok(pause(x.L) < pause(both) - 15, `pause ${pause(both).toFixed(1)} to ${pause(x.L).toFixed(1)} dB`);
  assert.ok(wrong(x.L) < wrong(both) - 2, `behind the words ${wrong(both).toFixed(1)} to ${wrong(x.L).toFixed(1)} dB`);
  assert.ok(Math.abs(level(x.L, quiet, n - quiet) - level(clean, quiet, n - quiet)) < 1.5, "as loud as it was");
  assert.deepEqual(x.L, x.R);
});
test("only the pieces named are touched; one even sound stays as it is", () => {
  const n = RATE * 3, noise = hiss(n, 0.1), x = { L: noise.slice(), R: noise.slice() };
  assert.equal(cleaned(x, [{ a: 0, b: n }]), false); assert.deepEqual(x.L, noise);
  const beeps = noise.map((v, i) => v * 0.1 + (i % RATE > RATE / 2 ? Math.sin(i * 0.05) * 0.4 : 0)), y = { L: beeps.slice(), R: beeps.slice() };
  assert.equal(cleaned(y, [{ a: RATE, b: n }]), true);
  assert.deepEqual(y.L.slice(0, RATE), beeps.slice(0, RATE)); assert.notDeepEqual(y.L, beeps);
});
