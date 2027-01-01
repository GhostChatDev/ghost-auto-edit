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
  assert.deepEqual([ask("another song").song, ask("another song").again], [true, false], "the same cut");
  assert.equal(ask("another version").again, true);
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

test("too, less, not and don't are heard; what is turned down is not done", () => {
  for (const [t, w] of [["It's too fast", { pace: -1 }], ["It is too slow", { pace: 1 }], ["Not so bright please", { light: -0.6 }], ["Less warm", { warm: -0.7 }], ["too colourful", { colour: -0.45 }], ["a bit too dark", { light: 0.6 }], ["No longer than 30 seconds", { seconds: 30 }], ["no effects or captions", { effects: false, captions: false }], ["Don't forget the captions", { captions: true }]] as const) { const a = ask(t); assert.deepEqual(a.wants, w, t); assert.deepEqual(a.unsure.filter((u) => !/^it/.test(u)), [], t); }
  for (const t of ["don't add captions", "Don't take out shot 2", "Don't change shot 3", "without black and white", "never make it faster", "Don't say \"Hello there\""]) { const a = ask(t); assert.deepEqual([a.wants, a.changes], [{}, []], t); assert.ok(a.unsure.length, t); }
});
test("what is said of one shot never changes the whole film", () => {
  for (const t of ["Make shot 3 brighter", "mute shot 3", "make shot 2 black and white", "Cut the first 3 seconds of clip 2", "Keep the title on screen for 3 seconds"]) { const a = ask(t); assert.deepEqual([a.wants, a.changes], [{}, []], t); assert.ok(a.unsure.length, t); }
  const a = ask("Make shot 3 brighter and add captions");
  assert.deepEqual(a.wants, { captions: true }); assert.match(a.unsure.join(), /shot 3 brighter/);
});
test("one shot in ordinary words", () => {
  const c = (t: string) => { const a = ask(t); assert.deepEqual([a.unsure, a.wants], [[], {}], t); return a.changes; };
  assert.deepEqual(c("Make shot 3 2 seconds longer"), [{ do: "length", shot: 3, by: 2 }]);
  assert.deepEqual(c("Shot 2 should be 1 second shorter"), [{ do: "length", shot: 2, by: -1 }]);
  assert.deepEqual(c("Make shot 3 longer by 2 seconds"), [{ do: "length", shot: 3, by: 2 }]);
  assert.deepEqual(c("Replace shot 3 with clip 2"), [{ do: "clip", shot: 3, clip: 2 }]);
  assert.deepEqual(c("take out shots 2 to 4"), [4, 3, 2].map((shot) => ({ do: "out", shot })));
  assert.deepEqual(c("remove shot 3's zoom"), [{ do: "zoom", shot: 3, zoom: 1 }]);
  assert.deepEqual(c("zoom in on shot 2"), [{ do: "zoom", shot: 2, zoom: 1.3 }]);
});
test("clips that stay out, and the first and the last, are kept for the next version", () => {
  assert.deepEqual(ask("Promo without clips 3 and 5, start with clip 2").wants, { style: "promo", out: [3, 5], open: 2 });
  assert.deepEqual(ask("use all my clips").wants, { out: [] });
});
