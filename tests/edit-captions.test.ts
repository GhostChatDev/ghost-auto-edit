import { test } from "node:test";
import assert from "node:assert/strict";
import { captionLines, follow, moreToHear, onlyNew, reword, type Word } from "../src/edit/words.ts";

const words: Word[] = "We made this by hand. Come and see us".split(" ").map((text, i) => ({ at: 1 + i * 0.4, to: 1.3 + i * 0.4, text })), say = (w: Word[]) => w.map((x) => x.text).join(" ");

test("a caption put right: the same number of words keep their times; more or fewer share the line's; an empty one goes", () => {
  const [a] = captionLines(words), same = reword(words, a, "We baked this by hand."), more = reword(words, a, "We have made all of this by hand."), none = reword(words, a, "  ");
  assert.equal(say(same), "We baked this by hand. Come and see us");
  assert.deepEqual(same.map((w) => w.at), words.map((w) => w.at));
  assert.equal(say(more), "We have made all of this by hand. Come and see us");
  for (const [i, w] of more.entries()) { assert.ok(w.to > w.at); if (i) assert.ok(w.at >= more[i - 1].at); }
  assert.ok(more[7].to <= a.words.at(-1)!.to + 1e-6);
  assert.equal(say(none), "Come and see us");
  assert.equal(say(reword(none, captionLines(none)[0], "Come and meet us")), "Come and meet us");
});

test("the words go with their clip when shots change places, are cut or are taken out", () => {
  const shot = (item: number, from: number, start: number, frames: number, voice?: { item: number; from: number }) => ({ item, from, start, frames, voice }), was = { fps: 30, shots: [shot(1, 2, 0, 75), shot(2, 0, 75, 90)] };
  assert.equal(say(follow(words, was, was)), say(words));
  for (const [i, w] of follow(words, was, was).entries()) assert.ok(Math.abs(w.at - words[i].at) < 1e-6);
  const turned = follow(words, was, { fps: 30, shots: [shot(2, 0, 0, 90), shot(1, 2, 90, 75)] });
  assert.equal(say(turned), `${say(words.slice(4))} ${say(words.slice(0, 4))}`);
  assert.ok(Math.abs(turned.at(-1)!.at - (words[3].at + 3)) < 1e-6);
  assert.equal(say(follow(words, was, { fps: 30, shots: [shot(1, 2, 0, 75)] })), say(words.slice(0, 4)));
  assert.equal(say(follow(words, was, { fps: 30, shots: [shot(3, 0, 0, 75, { item: 1, from: 2 })] })), say(words.slice(0, 4)), "over the voice of another clip");
});

test("a new cut: only what was not heard before is listened to, and captions put right stay", () => {
  const shot = (item: number, from: number, start: number, frames: number) => ({ item, from, start, frames }), cut = (...shots: ReturnType<typeof shot>[]) => ({ fps: 30, shots });
  const was = cut(shot(1, 2, 0, 60), shot(2, 0, 60, 60)), less = cut(shot(2, 0, 0, 60)), more = cut(shot(2, 0, 0, 60), shot(1, 2, 60, 120));
  assert.equal(moreToHear(was, less), false); assert.equal(moreToHear(was, more), true); assert.equal(moreToHear(was, was), false);
  const mine: Word[] = [{ at: 0.5, to: 1, text: "Harbor" }], heard: Word[] = [{ at: 2.5, to: 3, text: "Harbour" }, { at: 5, to: 5.4, text: "boats" }];
  const all = [...follow(mine, was, more), ...onlyNew(heard, was, more)];
  assert.deepEqual(all.map((w) => [w.text, +w.at.toFixed(2)]), [["Harbor", 2.5], ["boats", 5]], "the corrected word once, not heard again beside it");
});
