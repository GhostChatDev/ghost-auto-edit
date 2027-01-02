// The person's own song: its beat is found, its best part is taken, and the cuts fall on it. And single sounds.
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { times } from "../src/edit/measure.ts";
import { mixDown, type Two } from "../src/edit/mix.ts";
import { laid, partFor, partUnder, strewn } from "../src/edit/own-song.ts";
import { beatsFor, makePlan, type Item } from "../src/edit/plan.ts";
import { songFor } from "../src/edit/song.ts";
import { STYLE_IDS, STYLES } from "../src/edit/styles.ts";
import { wav } from "../src/edit/music/sound.mjs";
import { clip, site } from "./edit-site.ts";

const RATE = 44_100;
// A drum on every beat (low), a tick between them, and a chord that is soft until `full`, then loud.
function drums(bpm: number, seconds: number, { lead = 0, full = 0 } = {}): Two {
  const n = Math.round((lead + seconds) * RATE), L = new Float64Array(n), gap = (60 / bpm) * RATE;
  for (let i = Math.round(lead * RATE); i < n; i++) {
    const t = i - lead * RATE, beat = (t % gap) / RATE, half = ((t + gap / 2) % gap) / RATE, loud = t / RATE >= full ? 1 : 0.3;
    L[i] = loud * (0.6 * Math.exp(-beat * 18) * Math.sin(2 * Math.PI * 70 * beat) + 0.1 * Math.exp(-half * 60) * Math.sin(2 * Math.PI * 5000 * half) + 0.08 * Math.sin((2 * Math.PI * 220 * t) / RATE));
  }
  return { L, R: L };
}
const offBeat = (t: number, bpm: number) => { const x = (((t * bpm) / 60) % 1 + 1) % 1; return Math.min(x, 1 - x) * (60 / bpm); };
const rms = (x: ArrayLike<number>) => { let s = 0; for (let i = 0; i < x.length; i++) s += x[i] ** 2; return Math.sqrt(s / x.length); };

test("the beat is found to a hundredth of a second, at any speed", () => {
  for (const bpm of [74, 93.5, 104, 118, 127, 140, 171]) {
    const p = partFor(drums(bpm, 40, { lead: 1.37 }), 15, 0, { like: bpm });
    assert.ok(Math.abs(p.bpm - bpm) < 0.15, `${bpm}: ${p.bpm}`); assert.ok(offBeat(p.from - 1.37, bpm) < 0.02, `${bpm}: ${p.from}`);
    assert.ok(offBeat(p.from + (Math.round(bpm / 4) * 60) / p.bpm - 1.37, bpm) < 0.02); // and still at the end of the film
  }
  for (const id of STYLE_IDS) for (const seed of [1, 2]) { const p = partFor(songFor(id, 20, seed), 15, 0, { like: STYLES[id].bpm }); assert.ok(Math.abs(p.bpm - STYLES[id].bpm) < 0.3, `${id} ${seed}: ${p.bpm}`); }
});
test("the part is the one where the song is full, another number takes another, and the speed of a cut that is there stays", () => {
  const x = drums(120, 100, { full: 60 }), p = partFor(x, 15);
  assert.ok(p.from > 58 && p.from < 84, String(p.from)); assert.ok(Math.abs(partFor(x, 15, 1).from - p.from) > 5);
  assert.equal(partFor(x, 15, 0, { known: 119.9 }).bpm, 119.9);
  assert.equal(Math.round(partFor(drums(80, 40), 15, 0, { like: 160 }).bpm), 160); assert.equal(Math.round(partFor(drums(160, 40), 15, 0, { like: 90 }).bpm), 80);
});
test("waltzes and marches, slow and fast", () => {
  for (const meter of [3, 4]) for (const bpm of [84, 96, 110, 125, 140, 150, 160, 174]) {
    const gap = 60 / bpm, L = Float64Array.from({ length: 40 * RATE }, (_, i) => { const t = i / RATE, b = Math.floor(t / gap), x = t - b * gap; return b % meter ? 0.25 * Math.exp(-x * 30) * Math.sin(2 * Math.PI * 900 * x) : 0.7 * Math.exp(-x * 14) * Math.sin(2 * Math.PI * 65 * x); });
    const r = partFor({ L, R: L }, 15, 0, { like: 128 }).bpm / bpm; assert.ok([0.5, 1, 2].some((k) => Math.abs(r - k) < 0.01), `${meter}/4 at ${bpm}: ${r}`);
  }
});
test("there is enough of the song to the end of the film, and how many parts it has is known", () => {
  for (const bpm of [76, 83, 91, 104, 118]) { const p = partFor(drums(bpm, 100, { full: 70 }), 28.4); assert.ok(p.to - p.from >= 28.3, `${bpm}: ${p.to - p.from}`); assert.ok(p.parts > 1); }
  assert.equal(partFor(drums(120, 17), 15).parts, 1);
});
test("under a cut that was made to another song, a song keeps its own speed; whole numbers are heard as loud as others", () => {
  const x = drums(133, 40); assert.ok(Math.abs(partUnder(x, { bpm: 104, seconds: 15 }).bpm - 133) < 0.2); assert.equal(partUnder(x, { bpm: 133.05, seconds: 15 }).bpm, 133.05);
  const whole = { L: Int16Array.from(x.L, (v) => v * 32767), R: Int16Array.from(x.R, (v) => v * 32767), unit: 1 / 32767 }, a = partFor(x, 15), b = partFor(whole, 15); assert.ok(Math.abs(a.from - b.from) < 0.02 && Math.abs(a.bpm - b.bpm) < 0.05);
  assert.ok(Math.abs(rms(laid(whole, a, 15).L) - rms(laid(x, a, 15).L)) < 0.002); assert.ok(Math.abs(rms(strewn([{ ...whole, at: 0, loud: 1 }], 15)!.L) - rms(Float64Array.from(x.L).subarray(0, 15 * RATE))) < 0.002);
  assert.equal(beatsFor(15, 128), 32); assert.equal(beatsFor(15, 104), 24); assert.equal(beatsFor(3.75, 70), 4);
});
test("a voice that was recorded is as loud as it is put", () => {
  const voice = { L: Float64Array.from({ length: 3 * RATE }, (_, i) => 0.1 * Math.sin((2 * Math.PI * 200 * i) / RATE)), R: new Float64Array(3 * RATE) }, at = (loud: number) => rms(Float64Array.from(mixDown({ seconds: 6, spoken: strewn([{ ...voice, at: 1, loud }], 6) }).L).subarray(RATE, 4 * RATE));
  assert.ok(Math.abs(at(1) - 0.0707) < 0.002, String(at(1))); assert.ok(Math.abs(at(0.5) * 2 - at(1)) < 0.002);
});
test("a short song goes round in whole bars, every song is as loud as ours, and begins and ends without a click", () => {
  for (const [long, gain] of [[11, 1], [40, 0.05], [1, 1]]) {
    const d = drums(120, long), x = { L: Float64Array.from(d.L, (v) => v * gain), R: Float64Array.from(d.R, (v) => v * gain) }, p = partFor(x, 30), y = laid(x, p, 30);
    assert.equal(y.L.length, 30 * RATE); assert.ok(rms(y.L) > 0.1 && rms(y.L) < 0.2, `${long}: ${rms(y.L)}`); assert.ok(Math.abs(y.L[0]) < 0.01 && Math.abs(y.L[y.L.length - 1]) < 0.01);
    for (let s = 1; s < 28; s++) assert.ok(rms(y.L.subarray(s * RATE, (s + 1) * RATE)) > 0.05, `${long}: silent at ${s}`);
  }
  for (const silent of [new Float64Array(RATE), new Float64Array(100), new Float64Array(0)]) { const p = partFor({ L: silent, R: silent }, 15), y = laid({ L: silent, R: silent }, p, 5); assert.ok(y.L.every((v) => Number.isFinite(v)) && Number.isFinite(p.bpm)); }
});
test("a film to an own song has whole bars, and its cuts are on the beat", () => {
  const clips = Array.from({ length: 6 }, (_, id): Item => ({ id, kind: "video", seconds: 20, looks: times(20).map((at) => ({ at, sharp: 0.5, light: 0.5, move: 0.1, across: 0.5, down: 0.5 })) }));
  for (const bpm of [74, 93.5, 104, 118, 171]) for (const style of STYLE_IDS) for (const seconds of [15, 30, 60]) for (const least of [undefined, 11]) {
    const p = makePlan(clips, { style, seconds, bpm, least })!, says = `${bpm} ${style} ${seconds}`;
    assert.ok(p && p.seconds <= seconds + 0.02 && p.seconds > seconds - 3.5 - 0.02 || seconds > 30, `${says}: ${p?.seconds}`); assert.equal(p.bpm, bpm); assert.equal(p.shots.reduce((a, s) => a + s.frames, 0), p.frames);
    for (const s of p.shots) assert.ok(offBeat(s.start / p.fps, bpm) < 0.02, says);
  }
});
test("a single sound is where it was put, and the music steps back for one that speaks", () => {
  const hum = { L: Float64Array.from({ length: 2 * RATE }, (_, i) => 0.3 * Math.sin((2 * Math.PI * 200 * i) / RATE)), R: new Float64Array(2 * RATE) }, x = strewn([{ ...hum, at: 3, loud: 0.5 }], 8)!;
  assert.equal(x.L.length, 8 * RATE); const at = Float64Array.from(x.L); assert.ok(rms(at.subarray(0, 3 * RATE)) === 0 && Math.abs(rms(at.subarray(3 * RATE, 5 * RATE)) - 0.106) < 0.002); assert.equal(strewn([], 8), undefined);
  assert.equal(strewn([{ ...hum, at: 7.5, loud: 1 }], 8)!.L.length, 8 * RATE);
  const tone = { L: Float64Array.from({ length: 8 * RATE }, (_, i) => 0.15 * Math.sin((2 * Math.PI * 3000 * i) / RATE)), R: new Float64Array(8 * RATE) }, quiet = { L: new Float64Array(8 * RATE), R: Float64Array.from(x.L) };
  const y = mixDown({ seconds: 8, music: tone, spoken: { L: x.L, R: quiet.R } }), high = (a: number) => { let c = 0, s = 0; for (let i = a * RATE; i < (a + 0.5) * RATE; i++) { c += y.L[i] * Math.cos((2 * Math.PI * 3000 * i) / RATE); s += y.L[i] * Math.sin((2 * Math.PI * 3000 * i) / RATE); } return Math.hypot(c, s); };
  assert.ok(high(4) < high(1) * 0.6, `${high(4)} ${high(1)}`);
});
test("an own song in the app", { timeout: 280_000 }, async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "song-")), song = join(dir, "my song with a very long name that a phone can not show in one line.wav"), none = join(dir, "silent.wav"), fast = join(dir, "fast.wav"), d = drums(104, 24);
  writeFileSync(song, wav({ L: d.L as Float64Array, R: d.R as Float64Array })); writeFileSync(none, wav({ L: new Float64Array(RATE), R: new Float64Array(RATE) }));
  const at48 = wav({ L: d.L as Float64Array, R: d.R as Float64Array }); new DataView(at48.buffer, at48.byteOffset).setUint32(24, 48_000, true); new DataView(at48.buffer, at48.byteOffset).setUint32(28, 192_000, true); writeFileSync(fast, at48);
  try { await site(t, async (p) => {
    const btn = (name: string) => p.getByRole("button", { name, exact: true }), ready = () => p.getByRole("heading", { name: "Your film is ready" }).waitFor({ timeout: 100_000 }), pickAgain = async () => { await p.getByRole("button", { name: /^Take out fast/ }).click(); await pick(song); await p.getByText("my song with").waitFor(); }, pick = (f: string) => p.locator(".ae-setup input[type=file]").setInputFiles(f);
    await btn("Settings").click(); await p.locator("summary", { hasText: /^Picture/ }).click(); await btn("Quick").click(); await btn("Done").click(); await p.locator("input[type=file]").setInputFiles(["fast60.mov", "square.webm", "turned.jpg"].map(clip)); await p.getByText("3 clips ready").waitFor(); await btn("Choose style").click();
    const group = p.locator("summary", { hasText: "Music and sound" });
    await t.test("a file without a sound is said, a song is taken and shown", async () => {
      await group.click(); await pick(none); await p.getByText("Nothing can be heard in this file.").waitFor(); await pick(clip("turned.jpg")); await p.getByText("This file can't be read as sound.").waitFor();
      await pick(song); await p.getByText("my song with").waitFor(); assert.match((await group.textContent())!, /My own song/);
      await p.setViewportSize({ width: 320, height: 700 }); assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), 320); await p.setViewportSize({ width: 390, height: 844 });
    });
    await t.test("the film is cut to its beat", async () => {
      await btn("Make my film").click(); await ready(); const long = Number(/([\d.]+) s/.exec((await p.locator(".ae-result dl").textContent())!)![1]), bars = long / (240 / 104);
      assert.ok(Math.abs(bars - Math.round(bars)) < 0.03, `${long} s`); assert.match((await p.locator(".ae-result dl").textContent())!, /All passed/);
    });
    await t.test("the film can't be gone back to while a song opens, and a 48 kHz song of another name is taken too", async () => {
      await btn("Back to the style").click(); await group.click(); await p.getByRole("button", { name: /^Take out my song/ }).click();
      await p.evaluate(() => { const was = OfflineAudioContext.prototype.startRendering; OfflineAudioContext.prototype.startRendering = async function () { await new Promise((r) => setTimeout(r, 400)); return was.call(this); }; });
      await pick(fast); await p.getByText("Opening your song").waitFor(); assert.ok(await btn("Back to my film").isDisabled()); assert.ok(await btn("Make my film").isDisabled());
      await p.getByText("fast.wav").waitFor(); assert.ok(await btn("Back to my film").isEnabled()); await pickAgain(); await btn("Back to my film").click(); await ready();
    });
    await t.test("another song is another part of it, and taking it out brings ours back", async () => {
      await p.getByLabel("Change something").fill("Another song"); await btn("Change it").click(); await ready(); await p.getByText(/This is another part of your own song|only long enough for this one part/).waitFor({ timeout: 100_000 });
      await btn("Back to the style").click(); await group.click(); await p.getByRole("button", { name: /^Take out my song/ }).click(); await p.getByText("Use my own song").waitFor(); await btn("Make my film").click(); await ready();
      const long = Number(/([\d.]+) s/.exec((await p.locator(".ae-result dl").textContent())!)![1]); assert.ok([7.5, 15].includes(long), `${long} s`);
    });
  }); } finally { rmSync(dir, { recursive: true, force: true }); }
});
