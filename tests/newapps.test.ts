// The rules of booking, dashboard, chat, restaurant, homes and gym.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as B from "../src/templates/booking/logic.ts";
import * as D from "../src/templates/dashboard/logic.ts";
import { ticks } from "../src/lib/chart.ts";
import * as C from "../src/templates/chat/logic.ts";
import * as R from "../src/templates/restaurant/logic.ts";
import * as H from "../src/templates/homes/logic.ts";
import * as G from "../src/templates/gym/logic.ts";

const visit = (id: string, start: number, minutes = 30, day = "2026-05-04") => ({ id, who: "Kim", phone: "", service: "short", day, start, minutes, note: "" });
test("booking: never two at once, never when closed, and back to back is fine", () => {
  let s = B.book(B.START, visit("a", 540, 60)); // Monday 9:00 to 10:00
  assert.equal(B.book(s, visit("b", 585)), s, "over another booking");
  assert.equal(B.book(s, visit("b", 510)), s, "before opening");
  assert.equal(B.book(s, visit("b", 1005)), s, "ends after closing");
  assert.equal(B.book(s, visit("b", 600, 30, "2026-05-10")), s, "closed on Sunday");
  s = B.book(s, visit("b", 600));
  assert.equal(s.bookings.length, 2);
  assert.equal(B.book(s, visit("b", 615)).bookings.find((b) => b.id === "b")!.start, 615, "moving it over its own old time");
  assert.equal(B.free(s, "2026-05-04", 60)[0], 630);
});
test("booking: the past isn't free, reminders come half an hour before, broken data is repaired", () => {
  assert.equal(B.free(B.START, "2026-05-04", 30, { day: "2026-05-04", minute: 600 })[0], 615);
  assert.deepEqual(B.free(B.START, "2026-05-01", 30, { day: "2026-05-04", minute: 0 }), []);
  const s = B.book(B.START, visit("a", 540)), r = B.reminders(s, new Date(2026, 4, 4, 8).getTime());
  assert.equal(new Date(r[0].at).toTimeString().slice(0, 5), "08:30");
  assert.equal(r[0].title, "Kim at 09:00");
  assert.deepEqual(B.revive(null), B.START);
  assert.deepEqual(B.revive({ hours: [[600, 500], null, 3, null, null, null, null], bookings: [{ id: 1 }] }), { ...B.START, hours: Array(7).fill(null) });
  assert.equal(B.minutesOf("25:00"), null);
});
test("dashboard: reads spreadsheets from any country, and says which lines it couldn't", () => {
  assert.deepEqual(["1,234.50", "1.234,50", "€ 12", "-3", "12,5", "1,234", "abc", ""].map(D.amountOf), [123450, 123450, 1200, -300, 1250, 123400, null, null]);
  assert.deepEqual(["2026-05-04", "4/5/2026", "31.12.2025", "31/02/2026", "soon"].map(D.dayFrom), ["2026-05-04", "2026-05-04", "2025-12-31", null, null]);
  const r = D.readCsv('\uFEFFDate;What;Category;Amount\r\n04-05-2026;"Lamp; the ""big"" one";Lights;1.089,00\r\nnever;x;y;1\r\n', String);
  assert.deepEqual(r, { rows: [{ id: "0", day: "2026-05-04", what: 'Lamp; the "big" one', group: "Lights", amount: 108900 }], bad: [3] });
  assert.match(D.readCsv("a,b\n1,2", String).error!, /day/);
});
test("dashboard: totals, change, no missing points, and small groups together", () => {
  const row = (day: string, amount: number, group = "a") => ({ id: day + group, day, what: "", group, amount });
  const rows = [row("2026-05-04", 300), row("2026-05-01", 100), row("2026-04-01", 200)];
  const o = D.overview(rows, "30", "2026-05-04");
  assert.deepEqual([o.total, o.count, o.each, o.change], [400, 2, 200, 100]);
  assert.equal(D.overview(rows.slice(0, 2), "30", "2026-05-04").change, null, "nothing to compare with");
  for (const p of ["30", "90", "365"] as const) assert.equal(D.sum(D.line(rows, p, "2026-05-04").map((x) => ({ ...rows[0], amount: x.amount }))), p === "30" ? 400 : 600);
  assert.equal(D.line(rows, "30", "2026-05-04").length, 30);
  const g = D.groups("abcdefgh".split("").map((x, i) => row("2026-05-01", 100 - i, x)));
  assert.deepEqual([g.length, g.at(-1)!.name, g.reduce((a, x) => a + x.amount, 0)], [6, "Other", 772]);
  assert.deepEqual(D.groups([row("2026-05-01", 9, ""), ..."abcdefg".split("").map((x) => row("2026-05-01", 1, x))]).filter((x) => x.name === "Other").length, 1);
  for (const m of [3, 7, 99, 100, 12345]) { const t = ticks(m); assert.ok(t[0] === 0 && t.at(-1)! >= m && t.length <= 6, `${m}: ${t}`); }
  assert.deepEqual(ticks(100, -40), [-50, 0, 50, 100]);
  assert.deepEqual(ticks(0), [0]);
  assert.deepEqual([D.say(123450, "€"), D.say(-500, "$"), D.say(1200, "hours")], ["€1,234.50", "-$5", "12 hours"]);
});
test("chat: the code is found inside the whole invite, and your own lines are yours", () => {
  const room = { id: "1", name: "Picnic at two", code: "abcd2345efgh" };
  assert.equal(C.codeIn(C.invite(room, "https://site.com/app")), room.code);
  assert.equal(C.codeIn(" ABCD2345EFGH "), room.code);
  assert.equal(C.codeIn("hello there"), "");
  assert.deepEqual(C.linesOf([{ id: 4, person: "me", name: "Ann", text: "Hi", sent_at: "2026-05-04T10:00:00Z" }], "me")[0].mine, true);
});
test("restaurant: only days and times you are open, and the message says it all", () => {
  assert.deepEqual(R.times("2026-05-04"), [], "closed on Monday");
  assert.deepEqual([R.times("2026-05-06")[0], R.times("2026-05-06").at(-1)], ["18:00", "21:30"]);
  assert.equal(R.canAsk("2026-05-06", "2026-05-06"), false, "today: call");
  assert.equal(R.nextOpen("2026-05-03"), "2026-05-06");
  assert.match(R.ask({ name: "Sam", email: "a@b.co", day: "2026-05-06", time: "19:00", people: 4, note: "A high chair" }).message, /^Table for 4, .* at 19:00\.\nA high chair$/);
});
test("homes: filters go together, and rents never mix with prices to buy", () => {
  const h = (id: string, how: "buy" | "rent", price: number, rooms: number) => ({ id, name: id, street: "", area: "North", how, price, rooms, size: 1, text: "", art: "house" as const, more: ["Garden"] });
  const xs = [h("a", "buy", 300, 3), h("b", "rent", 900, 2), h("c", "buy", 100, 1), h("d", "rent", 500, 4)];
  assert.deepEqual(H.look(xs, { ...H.ALL, rooms: "2", words: "garden" }).map((x) => x.id), ["a", "b", "d"]);
  assert.deepEqual(H.look(xs, { ...H.ALL, order: "low" }).map((x) => x.id), ["c", "a", "d", "b"]);
  assert.equal(H.price(xs[1]), "€900 a month");
});
test("gym: the week in order, and the next class also when that is next week", () => {
  const l = (day: number, time: string, kind = "x") => ({ day, time, minutes: 60, name: time, kind, who: "" });
  const all = [l(2, "18:00"), l(0, "19:00", "y"), l(0, "07:00")];
  assert.deepEqual(G.week(all, "").map((d) => d.lessons.map((x) => x.time)), [["07:00", "19:00"], ["18:00"]]);
  assert.equal(G.week(all, "y").length, 1);
  assert.equal(G.next(all, 0, "08:00")!.time, "19:00");
  assert.equal(G.next(all, 2, "19:00")!.time, "07:00");
  assert.equal(G.next(all.slice(0, 1), 2, "19:00")!.time, "18:00");
  assert.equal(G.next([], 0, "08:00"), null);
});
