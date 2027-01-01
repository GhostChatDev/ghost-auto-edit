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

// Sentences a second reader typed that went wrong once.
const means = (t: string, wants: object, changes: object[] = []) => { const a = ask(t); assert.deepEqual(a.wants, wants, t); assert.deepEqual(a.changes, changes, t); };
test("what is refused is never turned on, however it is said", () => {
  for (const t of ["remove all captions", "delete the captions", "hide the captions", "get rid of the captions", "captions off", "turn captions off", "take the captions out", "I hate captions", "captions are not needed", "no captions please", "without any captions"]) means(t, { captions: false });
  for (const t of ["too many sound effects", "mute the sound effects", "remove all sound effects"]) means(t, { effects: false });
  for (const t of ["no captions and no music", "without captions and without music", "without music and captions"]) means(t, { captions: false, sound: "clips" });
  means("no music, captions or sound effects", { captions: false, sound: "clips", effects: false });
  for (const t of ["I don't want the whole film to be so fast", "I don't want the film to be in black and white", "Don't make it bright, fast or colourful", "It shouldn't be bright", "The colours can't be warm", "I do not want this video to be made with captions"]) means(t, {});
  means("No intro and make it faster", { pace: 1 }); means("Don't make it slow, but add captions", { captions: true });
});
test("seconds and shapes beside a list of shots are not shots", () => {
  means("Remove shot 3, 15 seconds", { seconds: 15 }, [{ do: "out", shot: 3 }]); means("Without clip 2, 30 seconds", { out: [2], seconds: 30 }); means("Take out clip 4, 1 minute", { out: [4], seconds: 60 }); means("no clip 3, 9:16", { out: [3], shape: "upright" });
  assert.deepEqual(ask("Remove shot 2 and 5 seconds of shot 3").changes, [{ do: "out", shot: 2 }]); assert.deepEqual(ask("Take out shots 2, 4 and 6").changes.length, 3);
});
test("a complaint about one shot never changes the whole film", () => {
  means("Shot 2 is too long, make it 2 seconds", {}, [{ do: "length", shot: 2, seconds: 2 }]);
  for (const t of ["Shot 2 is too dark, make it brighter", "Clip 3 is too dark. Make it brighter."]) { means(t, {}); assert.ok(ask(t).unsure.length, t); }
  means("Take out shot 3. Make it faster.", { pace: 1 }, [{ do: "out", shot: 3 }]);
});
test("a length in ordinary words, and two complaints at once", () => {
  for (const t of ["The film should be 15 seconds", "cut it to 15 seconds", "trim to 15 seconds", "shorten it to 15 seconds"]) means(t, { seconds: 15 });
  for (const t of ["Could you make it 30 seconds?", "change it to 30 seconds", "Keep it under 30 seconds", "less than 30 seconds please", "It should not be longer than 30 seconds", "30 seconds for my shop", "Make a 30 second video"]) means(t, { seconds: 30 });
  means("A 30 second video with no captions", { seconds: 30, captions: false }); means("Make me a 15 second clip for TikTok", { seconds: 15, shape: "upright" });
  for (const t of ["Hold the title for 3 seconds", "Show the logo for 5 seconds", "Wait 2 seconds before the music"]) assert.equal(ask(t).wants.seconds, undefined, t);
  means("too bright and warm", { light: -0.6, warm: -0.7 }); means("It's too fast and bright", { pace: -1, light: -0.6 }); means("not too fast or too bright", { pace: -1, light: -0.6 });
});
test("words without quotes, when it is plain which are meant", () => {
  const card = (t: string, c: object) => { const a = ask(t); assert.deepEqual(a.wants.cards, [c], t); assert.deepEqual(a.unsure, [], t); };
  card("put the price 12 dollars on shot 2", { kind: "price", text: "$12", shot: 2 }); card("Price: €9.50", { kind: "price", text: "€9.50", shot: 0 }); card("name tag Ana Cruz in shot 1", { kind: "name", text: "Ana Cruz", shot: 1 });
  card("Add 3 points: light, strong, cheap", { kind: "points", items: ["light", "strong", "cheap"], shot: 0 }); card("add text Sale on shot 3", { kind: "words", text: "Sale", shot: 3 }); card("Words: Made by hand on shot 2", { kind: "words", text: "Made by hand", shot: 2 });
  card('Quote "So good" by Ben Cruz in shot 2', { kind: "quote", text: "So good", sub: "Ben Cruz", shot: 2 }); card('show a quote from a customer: "I love it"', { kind: "quote", text: "I love it", shot: 0 }); card("countdown 3 2 1 at the start", { kind: "count", from: 3, shot: 1 });
  means("add my shop name Blue Cup at the start", { words: "Blue Cup" }); means("Title: New bags. End with Come by and add confetti", { words: "New bags", end: "Come by", confetti: true });
  means("make it look like neon", { look: "neon" }); means("sports style with fast cuts", { look: "sports", pace: 1 }); means("use whip pan between shots", { join: "whip" }); means("I want confetti when it ends", { confetti: true });
  for (const t of ["Start with clip 2. End with Shot 3", "Make the title Bigger", "Show the product name", "Text looks good"]) { const w = ask(t).wants; assert.ok(!w.words && !w.end && !w.cards, t); }
  assert.deepEqual(ask('Title "Price 5 dollars"').wants, { words: "Price 5 dollars" });
  assert.deepEqual(ask("Move the price to shot 4").to, [{ kind: "price", shot: 4 }]);
});
test("a countdown's seconds, points in quotes, and words that are no titles", () => {
  const cards = (t: string) => { const a = ask(t); assert.equal(a.wants.seconds, undefined, t); return a.wants.cards; };
  for (const t of ["3 second countdown", "Count down 3 seconds"]) assert.deepEqual(cards(t), [{ kind: "count", from: 3, shot: 0 }], t);
  assert.deepEqual(cards('5 second countdown to "Launch"'), [{ kind: "count", from: 5, text: "Launch", shot: 0 }]);
  assert.deepEqual(cards('Points "Milk" and "Eggs"'), [{ kind: "points", items: ["Milk", "Eggs"], shot: 0 }]); assert.deepEqual(cards('Points "Shopping" "Milk, Eggs"'), [{ kind: "points", text: "Shopping", items: ["Milk", "Eggs"], shot: 0 }]);
  assert.match(ask('Points "A, B, C, D, E, F"').unsure.join(), /E, F/);
  for (const t of ["Start with 2 photos", "Start with 3 seconds of music", "Show the title 3 seconds", "Start with Slow cuts"]) assert.equal(ask(t).wants.words, undefined, t);
  means("End with Order now 15 seconds", { end: "Order now", seconds: 15 }); assert.equal(ask("Points: shot 2 is too long, make it shorter").wants.cards, undefined);
});
