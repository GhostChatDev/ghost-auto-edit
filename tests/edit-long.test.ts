// Clips of up to twenty minutes: looked at all over, never shown where nobody looked, and long talks come in parts.
import assert from "node:assert/strict";
import { test } from "node:test";
import { often, times, type Look } from "../src/edit/measure.ts";
import { makePlan, partOf, talkPlan, type Item, type Span } from "../src/edit/plan.ts";
import { clip, site } from "./edit-site.ts";

const at = (t: number, sharp = 0.5, light = 0.5): Look => ({ at: t, sharp, light, move: 0.1, across: 0.5, down: 0.5 });
const long = (id: number, minutes: number, look: (t: number) => Look = (t) => at(t)): Item => ({ id, kind: "video", seconds: minutes * 60, looks: times(minutes * 60, often(minutes * 60)).map(look) });
const dark = (t: number) => Math.floor(t / 50) % 3 === 1;

test("a long clip is looked at more often, many of them together not too often", () => {
  assert.equal(often(10), 40); assert.equal(often(1200), 120); assert.ok(often(300) > 40 && often(300) < 120); assert.equal(often(1200, 6), 80); assert.equal(often(1200, 20), 40);
});
test("every shot of a long clip has a moment in it that was seen, from all over the clip, and none that is black", () => {
  for (const minutes of [1, 2, 5, 12, 20]) for (const style of ["promo", "travel", "music"] as const) for (const seconds of [15, 30, 60]) for (const seed of [1, 2]) for (const inTurn of [false, true]) {
    const item = long(1, minutes, (t) => (dark(t) ? at(t, 0, 0) : at(t, 0.4 + 0.2 * Math.sin(t)))), p = makePlan([item], { style, seconds, seed, inTurn })!, says = `${minutes} min, ${style}, ${seconds} s, ${seed}, ${inTurn}`;
    assert.ok(p, says);
    for (const s of p.shots) {
      const to = s.from + s.frames / p.fps;
      assert.ok(s.from >= 0 && to <= item.seconds, says);
      const near = item.looks.reduce((a, l) => { const far = Math.max(0, s.from - l.at, l.at - to); return far < a.far ? { far, l } : a; }, { far: Infinity, l: item.looks[0] });
      assert.ok(near.far <= 1 && !dark(near.l.at), `${says}: shot at ${s.from.toFixed(1)} is ${near.far.toFixed(1)} s from what was seen`);
    }
    if (minutes >= 12 && seconds === 30) { const from = p.shots.map((s) => s.from); assert.ok(Math.max(...from) - Math.min(...from) > item.seconds * 0.4, `${says}: all from one corner`); }
  }
});
test("much more talking than fits: one part, another version the next, each from the start of something said", () => {
  const speech = Array.from({ length: 300 }, (_, i): Span => [i * 4, i * 4 + 3 - (i % 5 === 4 ? 1 : 0)]), item = { ...long(1, 20), speech }, starts = [1, 2, 3].map((seed) => { const p = talkPlan([item], { style: "talk", seconds: 30, seed })!; assert.equal(Math.round(p.seconds), 30); return p.shots[0].from; });
  assert.ok(starts[0] < 1 && starts[1] > 25 && starts[2] > starts[1] + 20, String(starts));
  for (const s of starts.slice(1)) assert.ok(speech.some(([a]) => Math.abs(a - 0.1 - s) < 0.01), String(s));
  for (const [each, seconds] of [[12, 15], [20, 15], [40, 30], [1200, 15], [1200, 60]]) { // without pauses too, every version is another part
    const talk = { ...long(1, 20), speech: Array.from({ length: Math.floor(1200 / each) }, (_, i): Span => [i * each, (i + 1) * each - (each < 1200 ? 0.5 : 0)]) }, from = [1, 2, 3, 4, 5, 6].map((seed) => { const p = talkPlan([talk], { style: "talk", seconds, seed })!; assert.equal(Math.round(p.seconds), seconds); return p.shots[0].from; });
    assert.ok(from.every((f, i) => !i || f > from[i - 1] + seconds * 0.4), `${each}, ${seconds}: ${from}`);
  }
  assert.equal(partOf([{ ...long(1, 20), speech: [[3, 8], [9, 20]] }], 30, 1), null); // what fits is taken whole
  const two = partOf([{ ...item, id: 7 }, { ...item, id: 8 }], 60, 15)!; assert.equal(two.item, 8); assert.equal(two.parts, 28);
});
test("a clip of 20 minutes in the app", { timeout: 280_000 }, async (t) => {
  await site(t, async (p) => {
    const btn = (name: string) => p.getByRole("button", { name, exact: true }), ready = () => p.getByRole("heading", { name: "Your film is ready" }).waitFor({ timeout: 100_000 });
    await btn("Settings").click(); await p.locator("summary", { hasText: /^Picture/ }).click(); await btn("Quick").click(); await btn("Done").click(); await p.locator("input[type=file]").setInputFiles(clip("long.mp4")); await p.getByText("1 clip ready").waitFor();
    await t.test("its shots come from many places, and the film is right", async () => {
      await btn("Make my film").click(); await ready(); assert.match((await p.locator(".ae-result dl").textContent())!, /15\.0 s.*All passed/); await btn("Shots").click();
      const from = (await p.locator(".ae-shot span").allTextContents()).flatMap((x) => { const m = /from (\d+):(\d+)/.exec(x); return m ? [+m[1] * 60 + +m[2]] : []; }); assert.ok(from.length > 3, String(from)); assert.ok(Math.max(...from) - Math.min(...from) > 400, String(from)); assert.ok(from.every((x) => !dark(x + 0.5)), String(from));
    });
    await t.test("talking after the first ten minutes is found", async () => {
      await btn("Back to the style").click(); await p.getByRole("button", { name: /^Talking Someone/ }).click(); await btn("Make my film").click(); await ready(); await p.getByText("This film starts at 15:00 of clip 1. Another version takes the next part.").waitFor();
      await btn("Another version").click(); await p.getByText(/This film starts at 15:[12]\d of clip 1/).waitFor({ timeout: 100_000 });
    });
  });
});
