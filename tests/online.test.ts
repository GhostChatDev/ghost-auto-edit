// Accounts and saved data online: two devices never lose each other's work, one person never sees another's.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { merge, same } from "../src/online/merge.ts";
import { sync, metaKey, type Saves } from "../src/online/sync.ts";
import { accountProblems, sayWhy, wrongKey } from "../src/online/words.ts";
import { send } from "../src/online/send.ts";

const it = (id: string, more = {}) => ({ id, ...more });

test("merge keeps what both devices added, changed and removed", () => {
  const base = [it("a", { t: 1 }), it("b", { t: 1 }), it("c", { t: 1 })];
  const mine = [it("a", { t: 2 }), it("c", { t: 1 }), it("m")]; // changed a, removed b, added m
  const theirs = [it("a", { t: 1, n: 5 }), it("b", { t: 1 }), it("x")]; // added n to a, removed c, added x
  assert.deepEqual(merge(base, mine, theirs), [it("a", { t: 2, n: 5 }), it("m"), it("x")]);
});
test("merge: a change wins over a removal, so work is never lost", () => {
  assert.deepEqual(merge([it("a", { t: 1 })], [], [it("a", { t: 2 })]), [it("a", { t: 2 })]);
  assert.deepEqual(merge([it("a", { t: 1 })], [it("a", { t: 2 })], []), [it("a", { t: 2 })]);
});
test("merge: first time (no base) keeps everything from both; days are joined; the same field takes this device's", () => {
  assert.deepEqual(merge(undefined, [it("a")], [it("b")]), [it("a"), it("b")]);
  assert.deepEqual(merge({ days: ["1", "2"] }, { days: ["1", "2", "3"] }, { days: ["2", "4"] }), { days: ["2", "3", "4"] });
  assert.equal(merge("x", "mine", "theirs"), "mine");
  assert.ok(same({ a: 1, b: [2] }, { b: [2], a: 1 }), "the order of names doesn't matter");
});

// Two devices and one account, in memory.
const boxOf = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) }; };
const cloud = () => {
  let row: { data: unknown; rev: number } | null = null;
  const saves: Saves = {
    get: async () => structuredClone(row),
    add: async (_, data) => (row ? false : ((row = { data, rev: 1 }), true)),
    set: async (_, data, rev) => (row?.rev === rev ? ((row = { data, rev: rev + 1 }), true) : false),
  };
  return { saves, row: () => row };
};
const list = (raw: unknown) => (Array.isArray(raw) ? raw.filter((x) => typeof x?.id === "string") : []);
const put = (b: ReturnType<typeof boxOf>, v: unknown) => b.setItem("k", JSON.stringify(v));
const got = (b: ReturnType<typeof boxOf>) => JSON.parse(b.getItem("k") ?? "null");

test("two devices end up the same, also when both changed while offline", async () => {
  const c = cloud(), a = boxOf(), b = boxOf();
  const go = (box: typeof a) => sync({ box, key: "k", who: "ann", saves: c.saves, revive: list });
  put(a, [it("1"), it("2")]);
  await go(a);
  assert.equal(await go(b), true, "device b was changed");
  assert.deepEqual(got(b), [it("1"), it("2")]);
  put(a, [it("2"), it("3")]);
  put(b, [it("1"), it("2"), it("4")]);
  await go(a); await go(b); await go(a);
  assert.deepEqual(got(a).map((x: { id: string }) => x.id).sort(), ["2", "3", "4"]);
  assert.ok(same(got(a).map((x: { id: string }) => x.id).sort(), got(b).map((x: { id: string }) => x.id).sort()));
  assert.equal(await go(a), false, "nothing left to do");
});
test("a change made while saving is kept, and a race with another device is tried again", async () => {
  const c = cloud(), a = boxOf();
  put(a, [it("1")]);
  await sync({ box: a, key: "k", who: "ann", saves: c.saves, revive: list });
  put(a, [it("1"), it("2")]);
  let once = true;
  const slow: Saves = { ...c.saves, set: async (k, d, r) => {
    if (once) { once = false; await c.saves.set(k, [it("1"), it("other")], r); put(a, [it("1"), it("2"), it("late")]); }
    return c.saves.set(k, d, r);
  } };
  await sync({ box: a, key: "k", who: "ann", saves: slow, revive: list });
  assert.deepEqual(got(a).map((x: { id: string }) => x.id).sort(), ["1", "2", "late", "other"]);
});
test("what an older app can't read stays in the account", async () => {
  const c = cloud(), a = boxOf();
  await c.saves.add("k", [it("1"), { kind: "from a newer version" }]);
  const go = () => sync({ box: a, key: "k", who: "ann", saves: c.saves, revive: list });
  await go();
  assert.deepEqual(got(a), [it("1")]);
  put(a, [it("1"), it("2")]);
  await go();
  assert.equal((c.row()!.data as unknown[]).length, 3);
});
test("another person on the same device gets their own data, and the first one's waits for them", async () => {
  const ann = cloud(), bob = cloud(), box = boxOf();
  put(box, [it("ann's")]);
  await sync({ box, key: "k", who: "ann", saves: ann.saves, revive: list });
  put(box, [it("ann's"), it("not saved yet")]);
  await sync({ box, key: "k", who: "bob", saves: bob.saves, revive: list });
  assert.deepEqual(list(got(box)), []);
  assert.equal(bob.row(), null, "nothing of Ann's went to Bob");
  await sync({ box, key: "k", who: "ann", saves: ann.saves, revive: list });
  assert.equal((ann.row()!.data as unknown[]).length, 2);
});
test("when the account can't be reached, nothing on the device changes", async () => {
  const box = boxOf();
  put(box, [it("1")]);
  await assert.rejects(sync({ box, key: "k", who: "ann", saves: { ...cloud().saves, get: async () => { throw new Error("offline"); } }, revive: list }));
  assert.deepEqual(got(box), [it("1")]);
  assert.equal(box.getItem(metaKey("k")), null);
});

test("words: every problem says what to do, and a secret key is never accepted in the app", () => {
  assert.deepEqual(accountProblems({ email: "sam@example.com", password: "long enough" }), {});
  assert.ok(accountProblems({ email: "sam", password: "short" }).email && accountProblems({ email: "sam", password: "short" }).password);
  for (const c of ["invalid_credentials", "email_not_confirmed", "over_email_send_rate_limit", "email_address_not_authorized", "offline", "never heard of"]) assert.match(sayWhy(c), /\.$/);
  const jwt = (role: string) => `x.${Buffer.from(JSON.stringify({ role })).toString("base64url")}.y`;
  assert.equal(wrongKey("sb_publishable_abc"), "");
  assert.equal(wrongKey(jwt("anon")), "");
  for (const k of ["sb_secret_abc", jwt("service_role")]) assert.match(wrongKey(k), /secret/);
});

test("a form is only 'sent' when the other side says so", async () => {
  const l = { name: "Sam", email: "sam@example.com", message: "Hello" };
  const calls: [string, RequestInit][] = [];
  const web = (ok: boolean) => (async (u: string, o: RequestInit) => (calls.push([u, o]), { ok })) as unknown as typeof fetch;
  assert.equal(await send(l, "Booking", {}, web(true)), "none");
  assert.equal(await send(l, "Booking", { form: "https://forms.example/x" }, web(true)), "sent");
  assert.equal(await send(l, "Booking", { url: "https://p.example", key: "k" }, web(false)), "failed");
  assert.equal(await send(l, "Booking", { url: "https://p.example", key: "k" }, (async () => { throw new Error(); }) as unknown as typeof fetch), "failed");
  assert.equal(calls[1][0], "https://p.example/rest/v1/letters");
  assert.equal((calls[1][1].headers as Record<string, string>).apikey, "k");
});

test("the database rules: each person reaches only their own, and nobody can read the letters", async () => {
  const db = new PGlite();
  // What Supabase already has: the roles, the people, and (in older projects) far too open rights on new tables.
  await db.exec(`create role anon; create role authenticated; create schema auth; grant usage on schema public, auth to anon, authenticated;
    create table auth.users (id uuid primary key); insert into auth.users values ('00000000-0000-0000-0000-00000000000a'), ('00000000-0000-0000-0000-00000000000b');
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('app.who', true), '')::uuid $$;
    alter default privileges in schema public grant all on tables to anon, authenticated;
    alter default privileges in schema public grant all on functions to anon, authenticated;`);
  const setup = readFileSync("supabase/setup.sql", "utf8");
  await db.exec(setup);
  await db.exec(setup); // running it twice is fine
  const as = async (who: "a" | "b" | "anon", sql: string) => {
    await db.exec(`reset role; set app.who = '${who === "anon" ? "" : `00000000-0000-0000-0000-00000000000${who}`}'; set role ${who === "anon" ? "anon" : "authenticated"}`);
    try { return (await db.query(sql)); } finally { await db.exec("reset role"); }
  };
  const no = (who: "a" | "b" | "anon", sql: string) => assert.rejects(as(who, sql), /permission denied|row-level security|check constraint/, `${who}: ${sql}`);
  await as("a", `insert into saves (app, data) values ('lists', '[1]')`);
  assert.equal((await as("a", "select * from saves")).rows.length, 1);
  assert.equal((await as("b", "select * from saves")).rows.length, 0);
  assert.equal((await as("b", "update saves set data = '[]' returning app")).rows.length, 0);
  assert.equal((await as("a", "update saves set data = '[2]', rev = 2 where rev = 1 returning rev")).rows.length, 1);
  await no("b", `insert into saves (owner, app, data) values ('00000000-0000-0000-0000-00000000000a', 'x', '[]')`);
  await no("a", "update saves set owner = '00000000-0000-0000-0000-00000000000b'");
  await no("anon", "select * from saves");
  await no("anon", `insert into saves (app, data) values ('x', '[]')`);
  await no("anon", "select public.delete_me()");
  const letter = (m: string) => `insert into letters (about, name, email, message) values ('Hi', 'Sam', 'sam@example.com', ${m})`;
  await as("anon", letter("'Hello'"));
  await as("a", letter("'Hello'"));
  await no("anon", letter("repeat('x', 5001)"));
  for (const who of ["anon", "a"] as const) for (const q of ["select * from letters", "delete from letters", "update letters set name = 'x'"]) await no(who, q);
  await as("a", "select public.delete_me()");
  assert.deepEqual((await db.query("select (select count(*)::int from saves) as saves, (select count(*)::int from auth.users) as people")).rows, [{ saves: 0, people: 1 }]);
  await db.close();
});
