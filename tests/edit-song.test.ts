// The person's own song: its beat is found, its best part is taken, and the cuts fall on it. And single sounds.
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { times } from "../src/edit/measure.ts";
import { mixDown, type Two } from "../src/edit/mix.ts";
import { laid, partFor, strewn } from "../src/edit/own-song.ts";
import { makePlan, type Item } from "../src/edit/plan.ts";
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
  const y = mixDown({ seconds: 8, music: tone, clips: { L: x.L, R: quiet.R } }), high = (a: number) => { let c = 0, s = 0; for (let i = a * RATE; i < (a + 0.5) * RATE; i++) { c += y.L[i] * Math.cos((2 * Math.PI * 3000 * i) / RATE); s += y.L[i] * Math.sin((2 * Math.PI * 3000 * i) / RATE); } return Math.hypot(c, s); };
  assert.ok(high(4) < high(1) * 0.6, `${high(4)} ${high(1)}`);
});
test("an own song in the app", { timeout: 280_000 }, async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "song-")), song = join(dir, "my song with a very long name that a phone can not show in one line.wav"), none = join(dir, "silent.wav"), d = drums(104, 24);
  writeFileSync(song, wav({ L: d.L as Float64Array, R: d.R as Float64Array })); writeFileSync(none, wav({ L: new Float64Array(RATE), R: new Float64Array(RATE) }));
  try { await site(t, async (p) => {
    const btn = (name: string) => p.getByRole("button", { name, exact: true }), ready = () => p.getByRole("heading", { name: "Your film is ready" }).waitFor({ timeout: 100_000 }), pick = (f: string) => p.locator(".ae-setup input[type=file]").setInputFiles(f);
    await btn("Settings").click(); await btn("Quick").click(); await btn("Done").click(); await p.locator("input[type=file]").setInputFiles(["fast60.mov", "square.webm", "turned.jpg"].map(clip)); await p.getByText("3 clips ready").waitFor(); await btn("Choose style").click();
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
    await t.test("another song is another part of it, and taking it out brings ours back", async () => {
      await p.getByLabel("Change something").fill("Another song"); await btn("Change it").click(); await p.getByText("This is another part of your own song.").waitFor({ timeout: 100_000 });
      await btn("Back to the style").click(); await group.click(); await p.getByRole("button", { name: /^Take out my song/ }).click(); await p.getByText("Use my own song").waitFor(); await btn("Make my film").click(); await ready();
      const long = Number(/([\d.]+) s/.exec((await p.locator(".ae-result dl").textContent())!)![1]); assert.ok([7.5, 15].includes(long), `${long} s`);
    });
  }); } finally { rmSync(dir, { recursive: true, force: true }); }
});
