import { test } from "node:test";
import assert from "node:assert/strict";
import { ask } from "../src/edit/ask.ts";
import { FIXES, PROMPTS } from "../src/edit/prompts.ts";

test("every ready prompt is understood to the last word", () => {
  for (const p of [...PROMPTS, ...FIXES]) { const a = ask(p.text); assert.deepEqual(a.unsure, [], `${p.name}: ${a.unsure}`); assert.ok(a.did.length, p.name); }
});
test("a whole film in one sentence", () => {
  const { wants } = ask(PROMPTS[1].text);
  assert.deepEqual(wants, { style: "product", shape: "square", seconds: 15, words: "New in the shop", end: "Link in bio", say: "Look what just came in. Made to last, and ready to ship today.", captions: true });
  assert.deepEqual(ask(PROMPTS[5].text).wants, { style: "talk", shape: "upright", seconds: 60, sound: "both", captions: true });
});
test("one shot, exactly", () => {
  const c = (t: string) => { const a = ask(t); assert.deepEqual(a.unsure, [], t); return a.changes; };
  assert.deepEqual(c("Use clip 4 from 0:02.5 in shot 1"), [{ do: "clip", shot: 1, clip: 4, from: 2.5 }]);
  assert.deepEqual(c("shot 2 from 1:01 to 1:03"), [{ do: "length", shot: 2, seconds: 2 }, { do: "from", shot: 2, from: 61 }]);
  assert.deepEqual(c("make the third shot 2.5 seconds"), [{ do: "length", shot: 3, seconds: 2.5 }]);
  assert.deepEqual(c("take out shots 2 and 5"), [{ do: "out", shot: 5 }, { do: "out", shot: 2 }]);
  assert.deepEqual(c("move shot 5 to the start"), [{ do: "move", shot: 5, to: 1 }]);
  assert.deepEqual(c("move shot 5 to place 2"), [{ do: "move", shot: 5, to: 2 }]);
  assert.deepEqual(c("start with clip 2, end with photo 3"), [{ do: "open", clip: 2 }, { do: "close", clip: 3 }]);
  assert.deepEqual(ask("without clip 3").out, [3]);
});
test("what stands in quotes is never read as an order", () => {
  const a = ask('Title "No music, black and white, take out shot 2"');
  assert.deepEqual(a.wants, { words: "No music, black and white, take out shot 2" });
  assert.deepEqual(a.changes, []);
});
test("sound: what is kept and what goes", () => {
  for (const [t, v] of [["no music", "clips"], ["keep my voice", "both"], ["keep the sound of the clips", "both"], ["mute the clips", "music"], ["only music", "music"]] as const) assert.equal(ask(t).wants.sound, v, t);
  assert.equal(ask("music video").wants.style, "music");
  assert.equal(ask("no music").wants.style, undefined);
  assert.equal(ask("another song").again, true);
});
test("what it doesn't know it says, and does nothing", () => {
  const a = ask("add a dancing elephant behind me");
  assert.deepEqual(a.wants, {}); assert.deepEqual(a.changes, []);
  assert.match(a.unsure.join(), /dancing elephant/);
  for (const t of ["", "   ", "😀", '"', "shot", "海辺の一日", "shot 2 from 5 to 3", "x".repeat(5000)]) ask(t);
});

test("somebody who talks is the talking style", () => {
  for (const s of ["Someone talks, upright, with captions.", "I'm talking to the camera", "She speaks"]) { const a = ask(s); assert.equal(a.wants.style, "talk", s); assert.deepEqual(a.unsure, [], s); }
});
