// The example app's rules (src/templates/lists/logic.ts). Run: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import * as L from "../src/templates/lists/logic.ts";

const withList = () => L.addList(L.empty(), "  Weekend   shopping ", "a");

test("a new list is named neatly and opened; an empty name makes nothing", () => {
  const s = withList();
  assert.deepEqual([s.lists[0].name, s.open], ["Weekend shopping", "a"]);
  assert.equal(L.addList(s, "   "), s);
  assert.equal(L.addList(L.empty(), "x".repeat(100)).lists[0].name.length, L.MAX_NAME);
});

test("items: added at the end, ticked, to do first then done, cleared", () => {
  let s = L.addItem(withList(), "a", "milk", "1");
  s = L.addItem(s, "a", "bread", "2");
  s = L.addItem(s, "a", "  ", "3");
  s = L.toggleItem(s, "a", "1");
  const l = s.lists[0];
  assert.deepEqual(L.sorted(l.items).map((x) => x.text), ["bread", "milk"]);
  assert.deepEqual(L.progress(l), { done: 1, total: 2 });
  assert.deepEqual(L.clearDone(s, "a").lists[0].items.map((x) => x.id), ["2"]);
  assert.deepEqual(L.removeItem(s, "a", "2").lists[0].items.map((x) => x.id), ["1"]);
});

test("removing the open list opens the one next to it, or none when it was the last", () => {
  let s = L.addList(L.addList(L.addList(L.empty(), "A", "a"), "B", "b"), "C", "c");
  s = { ...s, open: "b" };
  assert.equal(L.removeList(s, "b").open, "c");
  assert.equal(L.removeList({ ...s, open: "c" }, "c").open, "b");
  assert.equal(L.removeList(withList(), "a").open, null);
  assert.equal(L.removeList(s, "nope"), s);
});

test("search finds words in any order, ignoring case and accents, across lists", () => {
  let s = L.addItem(withList(), "a", "Crème fraîche, large", "1");
  s = L.addItem(L.addList(s, "Trip", "b"), "b", "Passport", "2");
  assert.deepEqual(L.search(s, "LARGE creme").map((h) => h.item.id), ["1"]);
  assert.deepEqual(L.search(s, "pass").map((h) => h.list.name), ["Trip"]);
  assert.deepEqual(L.search(s, "   "), []);
});

test("what was saved is read back safely: broken or old data never breaks the app", () => {
  assert.deepEqual(L.revive(null), L.empty());
  assert.deepEqual(L.revive({ version: 2, lists: [] }), L.empty());
  const back = L.revive({ version: 1, open: "gone", lists: [{ id: "a", name: "A", at: 1, items: [{ id: "1", text: "x", done: 1 }, null, { text: 5 }] }, { nope: true }] });
  assert.equal(back.lists.length, 1);
  assert.deepEqual(back.lists[0].items, [{ id: "1", text: "x", done: true }]);
  assert.equal(back.open, "a", "a list that no longer exists opens the first one instead");
});

test("the example lists are real lists: named, filled, one item ticked", () => {
  const s = L.examples();
  assert.deepEqual(s.lists.map((l) => [l.name, l.items.length]), [["Weekend bag", 4], ["Shopping", 3]]);
  assert.equal(s.open, s.lists[0].id);
  assert.equal(L.progress(s.lists[0]).done, 1);
});
