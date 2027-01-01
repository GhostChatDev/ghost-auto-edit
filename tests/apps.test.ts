// The rules of the ready apps (src/templates/*/logic.ts) and the shared day maths.
import { test } from "node:test";
import assert from "node:assert/strict";
import { addDays, dayOf, weekOf } from "../src/lib/dates.ts";
import * as B from "../src/templates/budget/logic.ts";
import * as H from "../src/templates/habits/logic.ts";
import * as F from "../src/templates/focus/logic.ts";
import * as N from "../src/templates/notes/logic.ts";
import * as R from "../src/templates/recipes/logic.ts";
import * as C from "../src/templates/learn/logic.ts";
import * as P from "../src/templates/planner/logic.ts";

const before = (d: string) => addDays(d, -1);

test("days: over months, years, leap days and clock changes", () => {
  assert.equal(addDays("2026-02-28", 1), "2026-03-01");
  assert.equal(addDays("2028-02-28", 1), "2028-02-29");
  assert.equal(addDays("2026-01-01", -1), "2025-12-31");
  let d = "2026-01-01";
  for (let n = 0; n < 365; n++) d = addDays(d, 1);
  assert.equal(d, "2027-01-01");
  assert.deepEqual(weekOf("2026-05-03"), ["2026-04-27", "2026-04-28", "2026-04-29", "2026-04-30", "2026-05-01", "2026-05-02", "2026-05-03"]);
  assert.equal(dayOf(new Date(2026, 0, 5, 23, 59)), "2026-01-05");
});

test("budget: amounts as people type them, sums, and months kept apart", () => {
  assert.deepEqual(["12", "12.5", "12,50", "€ 3.05", "0", "-4", "abc", "1.234"].map(B.cents), [1200, 1250, 1250, 305, null, null, null, null]);
  let s = B.fresh();
  s = B.add(s, { id: "a", what: "Bread", cents: 350, group: "food", day: "2026-05-02" });
  s = B.add(s, { id: "b", what: "Bus", cents: 220, group: "travel", day: "2026-04-30" });
  assert.equal(B.spentOn(s, "food", "2026-05"), 350);
  assert.deepEqual(B.summary(s, "2026-05"), { limit: 87000, spent: 350, left: 86650 });
  assert.equal(B.summary(B.setLimit(s, "food", 100), "2026-05").left, 47000 + 100 - 350);
  assert.equal(B.remove(s, "a").spends.length, 1);
  assert.equal(B.money(-1205), "-€12.05");
  assert.deepEqual(B.revive({ groups: s.groups, spends: [{ id: 1 }, s.spends[0]] }).spends, [s.spends[0]]);
  assert.deepEqual(B.revive("broken"), B.fresh());
});

test("habits: a streak survives until today is over, and the longest run is kept", () => {
  const h = { id: "a", name: "Walk", days: ["2026-04-20", "2026-04-21", "2026-04-22", "2026-05-01", "2026-05-02"] };
  assert.equal(H.streak(h, "2026-05-03", before), 2, "not ticked yet today");
  assert.equal(H.streak(h, "2026-05-02", before), 2);
  assert.equal(H.streak(h, "2026-05-04", before), 0);
  assert.equal(H.best(h, before), 3);
  assert.deepEqual(H.toggle(H.toggle([h], "a", "2026-05-03"), "a", "2026-05-03"), [h]);
  assert.deepEqual(H.add([], "x", "   "), []);
  assert.deepEqual(H.revive([{ id: "a", name: "x", days: ["2026-01-01", "2026-01-01", 4] }, null]), [{ id: "a", name: "x", days: ["2026-01-01"] }]);
});

test("focus: time is measured by the clock, also over a pause", () => {
  let t: F.Timer = { kind: "ready", minutes: 25 };
  t = F.start(t, 1000);
  assert.equal(F.left(t, 1000 + 60_000), 24 * 60_000);
  t = F.pause(t, 1000 + 60_000);
  assert.equal(F.left(t, 9e9), 24 * 60_000);
  t = F.start(t, 5_000_000);
  assert.ok(!F.finished(t, 5_000_000 + 24 * 60_000 - 1) && F.finished(t, 5_000_000 + 24 * 60_000));
  assert.deepEqual([F.clock(1_500_000), F.clock(59_001), F.clock(0)], ["25:00", "01:00", "00:00"]);
  assert.deepEqual([F.spell(25), F.spell(60), F.spell(95)], ["25 min", "1 h", "1 h 35 min"]);
});

test("notes: title, search without accents, pinned first, empty ones dropped", () => {
  let ns = N.save([], "a", "\nCafé list\nmilk", 1);
  ns = N.save(ns, "b", "Books", 2);
  assert.equal(N.titleOf(ns[0]), "Café list");
  assert.deepEqual(N.find(ns, "MILK cafe").map((n) => n.id), ["a"]);
  assert.deepEqual(N.find(ns, "").map((n) => n.id), ["b", "a"]);
  assert.deepEqual(N.find(N.pin(ns, "a"), "").map((n) => n.id), ["a", "b"]);
  assert.equal(N.save(ns, "b", "Books", 99)[1].at, 2, "opening a note doesn't move it");
  assert.equal(N.tidy(N.save(ns, "c", "  \n", 3)).length, 2);
});

test("recipes: amounts follow the number of people", () => {
  assert.deepEqual([R.scale("200 g flour", 4, 6), R.scale("1/2 tsp salt", 2, 4), R.scale("1 egg", 4, 2), R.scale("1,5 l stock", 3, 2), R.scale("Olive oil", 2, 9)], ["300 g flour", "1 tsp salt", "½ egg", "1 l stock", "Olive oil"]);
  assert.equal(R.scale("1 1/2 l stock", 4, 8), "3 l stock");
  assert.deepEqual(R.linesOf(" a \n\n b "), ["a", "b"]);
  assert.equal(R.revive([{ id: "x", name: "y", serves: 0, things: [], steps: [] }]).length, 0);
});

test("learn: right answers wait longer, a wrong one starts again", () => {
  let cs = C.add([], "a", "hola", "hello", "2026-05-01");
  for (const [box, due] of [[2, "2026-05-02"], [3, "2026-05-05"], [4, "2026-05-12"], [5, "2026-06-02"], [5, "2026-06-23"]] as const) {
    cs = C.answer(cs, "a", true, cs[0].due, addDays);
    assert.deepEqual([cs[0].box, cs[0].due], [box, due]);
  }
  assert.equal(C.known(cs), 1);
  cs = C.answer(cs, "a", false, "2026-06-23", addDays);
  assert.deepEqual([cs[0].box, C.due(cs, "2026-06-23").length], [1, 1]);
  assert.equal(C.add(cs, "b", "x", " ", "2026-05-01"), cs);
});

test("planner: tasks move, and late ones come to today", () => {
  let ts = P.add([], "a", " Call ", "2026-05-01");
  ts = P.add(ts, "b", "Someday", null);
  assert.deepEqual(P.late(ts, "2026-05-03").map((t) => t.id), ["a"]);
  assert.equal(P.bring(ts, "2026-05-03")[0].day, "2026-05-03");
  assert.equal(P.late(P.toggle(ts, "a"), "2026-05-03").length, 0, "done tasks are not late");
  assert.equal(P.on(P.move(ts, "b", "2026-05-01"), "2026-05-01").length, 2);
});
