// The moving cards, the looks and the changes between shots: when they are seen, where they go when shots change, and what sentences say.
import assert from "node:assert/strict";
import { test } from "node:test";
import { ask } from "../src/edit/ask.ts";
import { barsOf, CARD_KINDS, homes, moveCards, numberIn, placeCards, readTime, refit, wrongCard, type Card } from "../src/edit/cards.ts";
import { changeAll } from "../src/edit/change.ts";
import { contrast, LOOKS, lookOf, LOOK_IDS, onto } from "../src/edit/looks.ts";
import type { Item, Plan } from "../src/edit/plan.ts";
import { cues } from "../src/edit/sfx.ts";
import { JOIN_IDS, joinAt, STYLE_IDS, STYLES } from "../src/edit/styles.ts";
import { mixed, WANTS } from "../src/edit/wants.ts";

const plan = (items = [1, 2, 3, 1, 2, 3], long = 60): Plan => ({ fps: 30, bpm: 120, frames: items.length * long, seconds: (items.length * long) / 30, shots: items.map((item, n) => ({ item, from: n, start: n * long, frames: long, across: 0.5, down: 0.5, drift: "in" })) });
const price = (shot: number): Card => ({ kind: "price", shot, text: "$12" });

test("a card comes with its shot, after the title and before the closing words, one at a time, and long enough to read", () => {
  const cards: Card[] = [{ kind: "quote", shot: 2, text: "one two three four five six seven eight nine ten" }, price(3), price(1)], { placed, notes } = placeCards(cards, plan(), { after: 1, before: 10 });
  assert.deepEqual(notes, []); assert.equal(placed.length, 3); assert.equal(placed[0].at, 1, "after the title"); assert.equal(placed[1].at, 2.6, "when the one before could be read");
  for (const [n, p] of placed.entries()) { assert.ok(p.to <= 10); if (n) assert.ok(p.at >= placed[n - 1].to - 1e-9, "no two at once"); }
  assert.ok(placed[1].to - placed[1].at >= readTime(cards[0]) - 1e-9);
});
test("a card that can't be shown is said, never dropped in silence", () => {
  const all: Card[] = [price(99), price(6), { kind: "bars", shot: 1, text: "x" }, { kind: "number", shot: 1, text: "many" }], { placed, notes } = placeCards(all, plan(), { before: 10.5 });
  assert.equal(placed.length, 0); assert.equal(notes.length, 4); assert.match(notes.join(" "), /no shot 99.*|no time is left/);
});
test("random cards in random films: in the film, in order, never two at once, each shown or said", () => {
  let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 3000; i++) {
    const p = plan(Array.from({ length: 1 + Math.floor(rnd() * 14) }, () => 1 + Math.floor(rnd() * 4)), 12 + Math.floor(rnd() * 90)), o = { after: rnd() < 0.5 ? 0 : p.seconds * 0.3, before: rnd() < 0.5 ? undefined : p.seconds * 0.8 };
    const cards = homes(Array.from({ length: 1 + Math.floor(rnd() * 6) }, (): Card => { const kind = CARD_KINDS[Math.floor(rnd() * 8)]; return { kind, shot: rnd() < 0.5 ? 0 : 1 + Math.floor(rnd() * 15), text: "12 good words", items: ["a", "b"], ...(kind === "bars" ? { values: [1, 2] } : {}) }; }), p, o), { placed, notes } = placeCards(cards, p, o);
    assert.ok(cards.every((c) => c.shot > 0)); assert.equal(placed.length + notes.length, cards.length);
    placed.forEach((x, n) => { assert.ok(x.to > x.at + 0.5 && x.at >= o.after && x.to <= (o.before ?? p.seconds) + 1e-9); if (n) assert.ok(x.at >= placed[n - 1].to - 1e-9); });
  }
});
test("cards go along with their shots; one whose shot goes out goes too; in a new cut they find their clip again", () => {
  const items = [1, 2, 3].map((id): Item => ({ id, kind: "video", seconds: 60, looks: [] })), got = changeAll(plan(), items, [{ do: "out", shot: 1 }, { do: "swap", shot: 2, with: 4 }]);
  assert.deepEqual(got.notes, []); assert.deepEqual(moveCards([price(1), price(2), price(4), price(6)], got.now).map((c) => c.shot), [3, 1, 5]);
  assert.deepEqual(refit([price(3), price(6), price(2), price(0)], plan(), plan([3, 1, 1, 3])).map((c) => c.shot), [1, 4, 0, 0]);
  assert.deepEqual(moveCards([price(0), price(20), price(4)], got.now).map((c) => c.shot), [0, 20, 1], "one without a shot gets its home later, one with a number no shot has is said, neither is lost");
  assert.deepEqual(refit([price(3), { kind: "name", shot: 3, text: "new" }], plan(), plan([3, 1, 1, 3]), [price(3)]).map((c) => c.shot), [1, 3], "a card that is new means the new cut");
});
test("what stands on a card can be read: every look, letters and accents", () => {
  for (const id of LOOK_IDS) for (const st of STYLE_IDS) { const k = lookOf(st, id); assert.ok(contrast(k.panel, k.ink) >= 7, `${id} ${st} ink`); assert.ok(contrast(k.panel, k.soft) >= 4.5, `${id} ${st} soft`); assert.ok(contrast(k.accent, onto(k.accent)) >= 4.5, `${id} ${st} accent`); assert.ok(contrast(k.accent, k.panel) >= 3, `${id} ${st} big`); if (k.bar) assert.ok(contrast(k.bar, k.on) >= 7); }
  assert.equal(Object.keys(LOOKS).length, 6);
});
test("one change between shots all through, the style's second one where a part begins; what is asked wins", () => {
  const p = plan(Array.from({ length: 12 }, () => 1)), all = (w?: "wipe") => p.shots.map((_, n) => joinAt(p, n, "promo", w));
  assert.deepEqual(all(), ["cut", "cut", "cut", "cut", STYLES.promo.turn, "cut", "cut", "cut", STYLES.promo.turn, "cut", "cut", "cut"]); assert.deepEqual(new Set(all("wipe").slice(1)), new Set(["wipe"]));
  for (const join of JOIN_IDS) assert.ok(cues(p, { style: "promo", words: "", join }).every((c) => Number.isFinite(c.at)));
  assert.equal(cues(p, { style: "talk", words: "", cards: [{ card: { kind: "count", shot: 1, from: 3 }, at: 0, to: 3 }] }).filter((c) => c.sound === "pop").length, 3);
});
test("numbers and bars as people type them", () => {
  assert.deepEqual(barsOf("Mon 3, Tue: 5.5; Wed = 1,200"), { items: ["Mon", "Tue", "Wed"], values: [3, 5.5, 1200] }); assert.equal(barsOf("Light, Strong"), null); assert.equal(barsOf("Mon 3"), null);
  const n = (t: string, v: number) => { const x = numberIn(t)!; return [x.before, x.value, x.after, x.at(v)]; };
  assert.deepEqual(n("$1,200.50+", 1000), ["$", 1200.5, "+", "1,000.00"]); assert.deepEqual(n("12,50 €", 3.1), ["", 12.5, " €", "3,10"]); assert.deepEqual(n("4,9 stars", 4), ["", 4.9, " stars", "4,0"]); assert.deepEqual(n("1200", 7), ["", 1200, "", "7"]); assert.equal(numberIn("many"), null);
  assert.match(wrongCard({ kind: "name", shot: 1, text: " " })!, /no words/); assert.equal(wrongCard({ kind: "count", shot: 1 }), null);
});
test("cards, looks and transitions in plain sentences", () => {
  const one = (t: string) => { const a = ask(t); assert.deepEqual(a.unsure, [], t); return a; }, card = (t: string) => { const c = one(t).wants.cards!; assert.equal(c.length, 1, t); return c[0]; };
  assert.deepEqual(card('Name "Ana Cruz, baker" in shot 2'), { kind: "name", text: "Ana Cruz", sub: "baker", shot: 2 });
  assert.deepEqual(card('Price tag "$12" for "Blue mug"'), { kind: "price", text: "$12", sub: "Blue mug", shot: 0 });
  assert.deepEqual(card('Quote "Best bread" by "Ben" in shot 3'), { kind: "quote", text: "Best bread", sub: "Ben", shot: 3 });
  assert.deepEqual(card('Points "Why this bag": "Light", "Strong", "Dry inside"'), { kind: "points", text: "Why this bag", items: ["Light", "Strong", "Dry inside"], shot: 0 });
  assert.deepEqual(card('Chart "Orders" "Mon 3, Tue 5" in shot 2'), { kind: "bars", text: "Orders", items: ["Mon", "Tue"], values: [3, 5], shot: 2 });
  assert.deepEqual(card('Number "1,200 happy customers"'), { kind: "number", text: "1,200", sub: "happy customers", shot: 0 });
  assert.deepEqual(card('Countdown from 5 to "Open"'), { kind: "count", from: 5, text: "Open", shot: 0 });
  for (const t of ['Shot 2 should say "Hello"', 'Words "Hello" in shot 2', 'Put "Hello" on shot 2']) assert.deepEqual(card(t), { kind: "words", text: "Hello", shot: 2 }, t);
  const a = one("Neon look, whip transitions, confetti at the end."); assert.deepEqual(a.wants, { look: "neon", join: "whip", confetti: true });
  assert.equal(one("Zoom in on shot 2").wants.join, undefined); assert.deepEqual(one("No confetti, no cards").wants, { confetti: false, cards: [] });
  assert.deepEqual(ask("Don't add a countdown").wants, {});
});
test("what is taken away goes, in that shot only when one is named; other words go onto the card, never into the title", () => {
  const was = { ...WANTS, words: "My title", look: "neon" as const, join: "zoom" as const, cards: [price(2), price(5), { kind: "count", shot: 1 } as Card, { kind: "words", shot: 4, text: "Made by hand" } as Card] };
  const by = (t: string) => { const w = mixed(was, ask(t)); assert.equal(w.words, "My title", t); return w.cards.map((c) => `${c.kind}${c.shot}${c.text ?? ""}`).join(" "); }, all = "price2$12 price5$12 count1 words4Made by hand";
  for (const t of ["Remove the countdown", "Take out the countdown please", "Turn off the countdown"]) assert.equal(by(t), all.replace("count1 ", ""), t);
  assert.equal(by("Remove the price card in shot 5"), all.replace("price5$12 ", "")); assert.equal(by('Remove the price "$12"'), "count1 words4Made by hand"); assert.equal(by("Remove the words from shot 4"), all.replace(" words4Made by hand", "")); assert.equal(by('Remove the words "Made by hand" from shot 4'), all.replace(" words4Made by hand", ""));
  assert.equal(by("Remove the cards from shot 2"), all.replace("price2$12 ", "")); assert.equal(by('On shot 3 add a price "$7"'), `${all} price3$7`); assert.equal(by('Add a price "$7"'), `${all} price0$7`); assert.equal(by("Countdown from 5"), all.replace("count1 ", "") + " count0");
  for (const t of ['Change the price in shot 5 to "$15"', "Change the price in shot 5 to $15"]) assert.equal(by(t), all.replace("price5$12", "price5$15"), t);
  for (const t of ['Change the price to "$15"', 'The price is "$15"']) assert.equal(by(t), all.replaceAll("$12", "$15"), t); assert.equal(by('Change the quote to "Best ever"'), `${all} quote0Best ever`);
  for (const t of ["Remove the neon look", "No neon look"]) assert.equal(mixed(was, ask(t)).look, "style", t);
  for (const t of ["Remove the zoom transitions", "Too many zoom transitions", "Less flash cuts", "No transitions", "Remove the whip transitions"]) assert.equal(mixed(was, ask(t)).join, "cut", t);
  assert.equal(mixed(was, ask("Replace zoom transitions with fade transitions")).join, "melt");
});
test("a sentence adds its cards to those that are there, and takes out only what it names", () => {
  const was = { ...WANTS, cards: [price(3), { kind: "name", shot: 1, text: "Ana" } as Card] }, by = (t: string) => mixed(was, ask(t)).cards.map((c) => `${c.kind}${c.shot}${c.text}`);
  assert.deepEqual(by('Quote "Good" in shot 2'), ["price3$12", "name1Ana", "quote2Good"]); assert.deepEqual(by('Price "$9" in shot 3'), ["name1Ana", "price3$9"]); assert.deepEqual(by("Remove the price card"), ["name1Ana"]);
  assert.deepEqual(by("Put the price in shot 1"), ["price1$12", "name1Ana"]); assert.deepEqual(by("No cards"), []); assert.equal(mixed(was, ask("Brighter")).cards, was.cards);
});
