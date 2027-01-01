// "Edit it for me": what goes, what stays, and what is made of it. Sums only.
import { test } from "node:test";
import assert from "node:assert/strict";
import { hook, kept, marked, onSound, ours, ownCards, placed, punched, said2cards, single, spansOf, tidy, whole } from "../src/edit/auto.ts";
import { ask } from "../src/edit/ask.ts";
import { camera } from "../src/edit/frame.ts";
import { changes, hum } from "../src/edit/hear.ts";
import { piecesOf } from "../src/edit/open.ts";
import { makePlan, type Item } from "../src/edit/plan.ts";
import { captionLines, type Word } from "../src/edit/words.ts";

// "|" is a pause of 0.8 seconds; every word takes 0.3 and there are 0.05 between two.
const say = (t: string, real = false): Word[] => { let at = 0.5; return t.split(/\s+/).flatMap((x) => { if (x === "|") { at += 0.8; return []; } const long = real ? 0.1 + 0.05 * x.length : 0.3, w = { at, to: at + long, text: x }; at += long + 0.05; return [w]; }); };
const text = (ws: Word[]) => ws.map((w) => w.text).join(" ");
const levelsOf = (ws: Word[], long: number) => Array.from({ length: Math.ceil(long / 0.05) }, (_, n) => (ws.some((w) => (n + 0.5) * 0.05 > w.at && (n + 0.5) * 0.05 < w.to) ? 0.2 : 0.002));
// real: long words take longer, as when people speak.
const clip = (t: string, id = 1, real = false): Item => { const words = say(t, real), seconds = words[words.length - 1].to + 1; return { id, kind: "video", seconds, looks: Array.from({ length: 20 }, (_, n) => ({ at: (n / 20) * seconds, light: 0.5, sharp: 0.4, move: 0.1, across: 0.5, down: 0.4 }) as Item["looks"][number]), words, levels: levelsOf(words, seconds), speech: [[0.4, seconds - 0.9]] }; };

test("ums, stutters and starts that are said again go", () => {
  for (const [said, stays] of [
    ["Um, hello, uh, everybody.", "hello, everybody."],
    ["I I think this is is good.", "I think this is good."],
    ["So today I So today I will show you a cup.", "So today I will show you a cup."],
    ["Every cup on | Every cup on this table is ours.", "Every cup on this table is ours."],
    ["We make these cups by hand in our shop. | We make these cups by hand in our shop. | Come by.", "We make these cups by hand in our shop. Come by."],
    ["This is the first thing you should kno | This is the first thing you should know today.", "This is the first thing you should know today."],
  ]) assert.equal(text(kept(say(said))), stays, said);
});
test("what is said twice on purpose stays", () => {
  for (const t of ["It is very very good.", "No, no, no.", "I want to win, I want to learn, I want to stay.", "Day by day it grows.", "We came, we saw, we left.", "The more you give, the more you get.", "I had had enough.", "Call 5 5 5 1 2 3 4."]) assert.equal(text(kept(say(t))), t);
});
test("the cuts are in the quiet, hold every kept word and none that went", () => {
  const i = clip("Um, hello there. | Every cup on | Every cup on this table, uh, is ours."), t = tidy([i])[0], stay = kept(i.words!), gone = i.words!.filter((w) => !stay.includes(w));
  assert.equal(t.speech!.length, 3);
  for (const w of stay) assert.ok(t.speech!.some(([a, b]) => a <= w.at && b >= w.to), w.text);
  for (const w of gone) for (const [a, b] of t.speech!) assert.ok(Math.min(b, w.to) - Math.max(a, w.at) < 0.01, `${w.text} is still heard`);
  for (let n = 1; n < t.speech!.length; n++) assert.ok(t.speech![n][0] >= t.speech![n - 1][1]);
  for (const s of t.speech!.flat()) assert.ok(i.levels![Math.floor(s / 0.05)] < 0.1, "a cut in the middle of a sound");
  assert.deepEqual(spansOf([], [], 5), []);
});
test("the captions sit on their words in the new cut", () => {
  const items = tidy([clip("Um, hello there. | Every cup on | Every cup on this table is made by hand.")]), p = makePlan(items, { style: "talk", seconds: 60 })!, said = placed(items, p);
  assert.equal(text(said), "hello there. Every cup on this table is made by hand.");
  for (const w of said) { const s = p.shots.find((x) => w.at >= x.start / p.fps - 0.01 && w.at < (x.start + x.frames) / p.fps)!, from = s.from + w.at - s.start / p.fps; assert.ok(items[0].words!.some((x) => x.text === w.text && Math.abs(x.at - from) < 0.04), w.text); }
  assert.ok(p.seconds < 6);
});
test("strong words are few, far apart, and numbers come first", () => {
  const m = marked(say("This little cup costs 12 dollars and it is handmade in our beautiful workshop by the sea.")), on = m.flatMap((w, n) => (w.key ? [n] : []));
  assert.ok(on.length >= 2 && on.length <= 4); assert.ok(m.find((w) => w.text === "12")!.key);
  for (let n = 1; n < on.length; n++) assert.ok(on[n] - on[n - 1] > 2);
  assert.ok(captionLines(m).some((l) => l.words.some((w) => w.key)), "the caption still knows them");
});
test("a strong word brings the picture closer, and it goes back", () => {
  const items = tidy([clip("We have a big secret in our little shop by the harbour. And it is that every single cup is handmade by my own family since 1950.")]), plan = makePlan(items, { style: "talk", seconds: 60 })!, p = punched(plan, placed(items, plan)), on = p.shots.filter((s) => s.punch);
  assert.ok(on.length);
  for (const s of on) { const [a, b] = s.punch!, z = (t: number) => camera(s, t * p.fps, p.fps, false, 0).zoom / (s.zoom ?? 1); assert.ok(a >= 0.4 && b > a + 0.5 && b <= s.frames / p.fps); assert.equal(z(a), 1); assert.ok(Math.abs(z(a + 0.3) - 1.16) < 0.001); assert.ok(z(b + 1) < 1.001); }
});
test("the title is a short sentence that was really said", () => {
  const t = hook(say("Hey, my name is Ana. So, do you know this mistake? Most people throw their old cups away and that is really a pity for everybody."));
  assert.equal(t, "Do you know this mistake?");
  assert.equal(hook(say("one two three four five six seven eight nine ten eleven twelve.")), "");
  assert.ok(ours(t, [clip("So, do you know this mistake? Well.")])); assert.ok(!ours("Big sale today", [clip("So, do you know this mistake?")])); assert.ok(!ours("", [clip("Hi there.")]));
});
test("prices and numbers that are said become cards; years and small numbers don't", () => {
  const cards = (t: string) => { const items = tidy([clip(t)]), p = makePlan(items, { style: "talk", seconds: 60 })!; return said2cards(placed(items, p), p, 0).map(({ shot: _, ...c }) => c); };
  assert.deepEqual(cards("This one costs 12 dollars today."), [{ kind: "price", text: "$12" }]);
  assert.deepEqual(cards("It is $29.99. And that is really nice."), [{ kind: "price", text: "$29.99" }]);
  assert.deepEqual(cards("We sold 3,000 cups here."), [{ kind: "number", text: "3,000", sub: "cups" }]);
  assert.deepEqual(cards("Now 50 percent less for you."), [{ kind: "number", text: "50%" }]);
  assert.deepEqual(cards("In 2019 we had 3 tables here."), []);
});
test("a film that is full stops after a sentence", () => {
  const items = tidy([clip("Here is the first thing. And here is the second thing. But the third one never")]), p = makePlan(items, { style: "talk", seconds: 60 })!, said = placed(items, p), w = whole(p, said, true);
  assert.ok(w.seconds < p.seconds && w.seconds > said[10].to); assert.equal(w.shots.reduce((a, s) => a + s.frames, 0), w.frames); assert.equal(whole(p, said, false), p);
});
test("long talking is listened to in pieces, and nothing is left out", () => {
  const speech: [number, number][] = [[1, 30], [31, 50], [60, 200], [210, 212]], ps = piecesOf(speech, 215);
  for (const [a, b] of ps) assert.ok(b - a <= 55.01 && b > a);
  for (const [a, b] of speech) for (let t = a; t < b; t += 0.5) assert.ok(ps.some(([x, y]) => t >= x && t <= y), `${t}`);
});
test("it is asked for in plain words", () => {
  for (const t of ["Edit it for me.", "Auto edit", "Edit my video for me", "Edit it by itself", "Do everything", "Automatically edit my talking video"]) { const a = ask(t); assert.ok(a.wants.auto, t); assert.deepEqual(a.unsure, [], t); assert.equal(a.wants.style, "talk"); assert.equal(a.wants.captions, true); }
  const a = ask("Edit it for me, wide, 30 seconds, no captions."); assert.equal(a.wants.seconds, 30); assert.equal(a.wants.captions, false); assert.equal(a.wants.shape, "wide");
});
test("two words heard as one become two, in their time", () => {
  assert.deepEqual(single([{ at: 1, to: 2, text: " only $12." }]).map((w) => w.text), ["only", "$12."]); const [a, b] = single([{ at: 1, to: 2, text: "ab cd" }]);
  assert.deepEqual([a.at, a.to, b.at, b.to], [1, 1.5, 1.5, 2]); assert.deepEqual(single([{ at: 1, to: 2, text: " " }]), []);
});
test("words that a listener stretched over a pause go back to their sound, and the pause goes", () => {
  const i = clip("Hello there my friends. | | Every cup is made here."), w = i.words!, off = w.map((x, n) => ({ ...x, at: n === 4 ? w[3].to + 0.1 : x.at, to: n === w.length - 1 ? i.seconds + 0.5 : x.to })); // "Every" begins far too early, the last word ends after the clip
  const back = onSound(off, i.levels!), t = tidy([{ ...i, words: off }])[0], p = makePlan([t], { style: "talk", seconds: 60 })!;
  for (const [n, x] of back.entries()) assert.ok(Math.abs(x.at - w[n].at) < 0.06 && Math.abs(x.to - w[n].to) < 0.06, `${x.text} ${x.at} ${w[n].at}`);
  assert.equal(t.speech!.length, 2); assert.equal(text(placed([t], p)), "Hello there my friends. Every cup is made here.");
  assert.deepEqual(onSound(w, []), w);
});
test("silent clips are laid over the talking, never over the first words, and the voice goes on", () => {
  const sea: Item = { ...clip("x", 2), words: undefined, speech: [], levels: undefined, seconds: 6 }, items = tidy([clip("Hello my dear friends out there. | Every single cup in our shop is made by hand today. | Come and see us."), sea]), p = makePlan(items, { style: "talk", seconds: 60, lay: 2.4 })!, over = p.shots.filter((s) => s.item === 2);
  assert.equal(over.length, 1); assert.equal(p.shots[0].item, 1); assert.equal(over[0].voice!.item, 1);
  assert.equal(text(placed(items, p)), "Hello my dear friends out there. Every single cup in our shop is made by hand today. Come and see us.");
});
test("an um that the listener left out of its text is found by its sound, and goes", () => {
  const long = clip("Hey everybody, | uum | do you know this mistake? | We make them by hand | uum | and sell them here.", 1, true), real: Item = { ...long, flux: long.levels!.map((_, n) => (long.words!.some((w) => w.text === "uum" && n * 0.05 > w.at - 0.1 && n * 0.05 < w.to + 0.1) ? 1 : 4)) }, said = real.words!.filter((w) => w.text !== "uum"), t = tidy([{ ...real, words: said }])[0];
  for (const u of real.words!.filter((w) => w.text === "uum")) for (const [a, b] of t.speech!) assert.ok(Math.min(b, u.to) - Math.max(a, u.at) < 0.05, `the um at ${u.at} is still heard in ${a} to ${b}`);
  for (const w of said) assert.ok(t.speech!.some(([a, b]) => a <= w.at + 0.06 && b >= w.to - 0.06), w.text);
  // The same with a listener that is half a second off.
  const off = tidy([{ ...real, words: said.map((w) => ({ ...w, at: w.at + 0.5, to: w.to + 0.5 })) }])[0];
  for (const w of said) assert.ok(off.speech!.some(([a, b]) => a <= w.at + 0.06 && b >= w.to - 0.06), `${w.text}, half a second off`);
});
test("an um is a sound that stays the same; a word is not", () => {
  const R = 16000, tone = (f: (t: number) => number[]) => Float32Array.from({ length: R }, (_, i) => { const t = i / R; return t < 0.3 || t > 0.7 ? 0 : f(t).reduce((a, hz, n) => a + Math.sin(2 * Math.PI * hz * t) / (n + 1), 0) * 0.2; });
  const um = changes(tone(() => [140, 280, 420, 560]), R), word = changes(tone((t) => [[200, 2200, 3000], [140, 700, 5200], [420, 900], [3900, 6000], [250, 1500, 2100]][Math.floor(t * 20) % 5]), R);
  assert.ok(hum([0.3, 0.7], um)); assert.ok(!hum([0.3, 0.7], word)); assert.ok(!hum([0.3, 1.2], um), "a long one is something else"); assert.ok(!hum([0.3, 0.7], []));
});
test("the person's own cards stay when the film is cut again", () => {
  const items = [clip("This one costs 12 dollars today.")], name = { kind: "name" as const, shot: 1, text: "Ana" }, price = { kind: "price" as const, shot: 2, text: "$99" };
  assert.deepEqual(ownCards([name, { kind: "price", shot: 1, text: "$12" }, price], items), [name, price]);
});
