// The rules behind the shared app screens: finding things, the calendar, notices and reminders.
import { test } from "node:test";
import assert from "node:assert/strict";
import { find } from "../src/lib/find.ts";
import { monthDays, moveMonth, stepDay } from "../src/lib/month.ts";
import { addNotice, due, readAll, reviveNotices, unread } from "../src/lib/notices.ts";

const xs = [{ n: "Café table", kind: "a", p: 3 }, { n: "Lamp", kind: "b", p: 1 }, { n: "Table lamp", kind: "b", p: 2 }];
test("find: words in any order, accents and capitals don't matter, filters go together", () => {
  const by = (words: string, only: Partial<Record<"kind", string>> = {}) => find(xs, { words, text: (x) => x.n, only }).map((x) => x.p);
  assert.deepEqual(by("cafe"), [3]);
  assert.deepEqual(by("LAMP table"), [2]);
  assert.deepEqual(by("", { kind: "b" }), [1, 2]);
  assert.deepEqual(by("table", { kind: "b" }), [2]);
  assert.deepEqual(by("", { kind: "" }).length, 3, "an empty filter means all");
  assert.deepEqual(by("nothing"), []);
});
test("calendar: whole weeks from Monday, every month right, across years and clock changes", () => {
  for (const [m, first, last, n] of [["2026-02", "2026-01-26", "2026-03-01", 35], ["2026-03", "2026-02-23", "2026-04-05", 42], ["2027-02", "2027-02-01", "2027-02-28", 28]] as const) {
    const d = monthDays(m);
    assert.deepEqual([d[0], d.at(-1), d.length], [first, last, n], m);
    assert.equal(new Set(d).size, d.length);
  }
  assert.equal(moveMonth("2026-12", 1), "2027-01");
  assert.equal(moveMonth("2026-01", -1), "2025-12");
  assert.equal(moveMonth("2026-05", 14), "2027-07");
});
test("calendar keys: arrows, week ends, and months of different length", () => {
  assert.equal(stepDay("2026-05-31", "ArrowRight"), "2026-06-01");
  assert.equal(stepDay("2026-05-13", "ArrowUp"), "2026-05-06");
  assert.equal(stepDay("2026-05-13", "Home"), "2026-05-11");
  assert.equal(stepDay("2026-05-13", "End"), "2026-05-17");
  assert.equal(stepDay("2026-01-31", "PageDown"), "2026-02-28");
  assert.equal(stepDay("2026-03-31", "PageUp"), "2026-02-28");
  assert.equal(stepDay("2026-05-13", "x"), null);
});
test("notices: newest first, each one once, read together, and old ones go", () => {
  let n = addNotice([], { id: "1", title: "A", text: "", at: 1 });
  n = addNotice(addNotice(n, { id: "2", title: "B", text: "", at: 2 }), { id: "1", title: "again", text: "", at: 3 });
  assert.deepEqual(n.map((x) => x.id), ["2", "1"]);
  assert.equal(unread(n), 2);
  assert.equal(unread(readAll(n)), 0);
  for (let i = 3; i < 200; i++) n = addNotice(n, { id: String(i), title: "x", text: "", at: i });
  assert.equal(n.length, 50);
  assert.deepEqual(reviveNotices([{ id: 1 }, null, { id: "a", title: "ok", text: "", at: 5 }]), [{ id: "a", title: "ok", text: "", at: 5, read: false }]);
});
test("reminders: due ones once, late ones only if it was recent", () => {
  const h = 3_600_000, r = [{ id: "now", at: 10 * h }, { id: "later", at: 11 * h }, { id: "long ago", at: 1 * h }].map((x) => ({ ...x, title: "", text: "" }));
  assert.deepEqual(due(r, 10 * h + 5, []).map((x) => x.id), ["now"]);
  assert.deepEqual(due(r, 10 * h + 5, ["now"]), []);
});
