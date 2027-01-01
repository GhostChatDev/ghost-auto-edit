// Push database rules on a real Postgres stand-in: ownership, room/block fanout and booking notices.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";

const id = (n: string) => `00000000-0000-0000-0000-00000000000${n}`;
async function start() {
  const db = new PGlite();
  await db.exec(`create role anon; create role authenticated; create schema auth; grant usage on schema public, auth to anon, authenticated;
    create table auth.users (id uuid primary key); insert into auth.users values ('${id("a")}'), ('${id("b")}'), ('${id("c")}');
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('app.who', true), '')::uuid $$;
    alter default privileges in schema public grant all on tables to anon, authenticated;
    alter default privileges in schema public grant all on functions to anon, authenticated;`);
  for (const f of ["setup", "admin", "chat", "chat-safety", "push", "chat-push", "push", "chat-push"]) await db.exec(readFileSync(`supabase/${f}.sql`, "utf8"));
  const as = async (who: string, sql: string, v: unknown[] = []) => {
    await db.exec(`reset role; set app.who = '${who ? id(who) : ""}'; set role ${who ? "authenticated" : "anon"}`);
    try { return (await db.query<Record<string, unknown>>(sql, v)).rows; } finally { await db.exec("reset role"); }
  };
  return { db, as };
}

test("push devices are private, choices filter delivery, and bookings notify only their signed-in owner", async () => {
  const { db, as } = await start();
  await as("a", "insert into push_devices (person, platform, endpoint) values (auth.uid(), 'fcm', 'a-token')");
  await as("b", "insert into push_devices (person, platform, endpoint, chat) values (auth.uid(), 'fcm', 'b-token', false)");
  await as("b", "insert into push_devices (person, platform, endpoint, chat) values (auth.uid(), 'fcm', 'a-token', false) on conflict (endpoint) do update set person = excluded.person, chat = excluded.chat");
  assert.deepEqual((await db.query<{ person: string }>("select person from push_devices where endpoint = 'a-token'")).rows.map((r) => r.person), [id("b")]);
  assert.equal((await as("a", "select * from push_devices")).length, 0, "shared registration left the old account");
  await as("c", "insert into push_devices (person, platform, endpoint, bookings) values (auth.uid(), 'fcm', 'c-token', false)");
  assert.equal((await as("b", "select * from push_devices")).length, 2, "both registrations belong to the new account");
  await assert.rejects(as("b", "update push_devices set person = $1", [id("a")]), /row-level security/);
  const endpoints = async (order = false) => (await db.query<{ endpoint: string }>(`select endpoint from push_deliveries${order ? " order by endpoint" : ""}`)).rows.map((r) => r.endpoint);
  await as("b", "select booking_push('Alex', '2027-01-02T10:30:00Z', '/')");
  assert.equal((await db.query<{ n: number }>("select count(*)::int as n from push_notices where person = $1 and kind = 'booking'", [id("b")])).rows[0].n, 1);
  assert.deepEqual(await endpoints(true), ["a-token", "b-token"]);
  await as("a", "select booking_push('Sam', '2027-01-02T10:30:00Z', '/')");
  assert.deepEqual(await endpoints(true), ["a-token", "b-token"]);
  await assert.rejects(as("", "select booking_push('Nobody', now(), '/')"), /permission denied|sign in first/);
  await db.close();
});

test("chat notices exclude the sender, people who left and either side of a block", async () => {
  const { db, as } = await start();
  for (const who of ["a", "b", "c"]) await as(who, "insert into push_devices (person, platform, endpoint) values (auth.uid(), 'fcm', $1)", [`${who}-token`]);
  const room = (await as("a", "select make_room('Tea', 'Ann') as id"))[0].id as string;
  const code = (await as("a", "select code from rooms"))[0].code as string;
  await as("b", "select join_room($1, 'Bob')", [code]);
  await as("c", "select join_room($1, 'Cam')", [code]);
  await as("a", "select block_person($1)", [id("b")]);
  await as("a", "select say($1, 'Hello')", [room]);
  assert.deepEqual((await db.query<{ person: string }>("select person from push_notices where kind = 'chat'")).rows.map((r) => r.person), [id("c")]);
  assert.deepEqual((await db.query<{ endpoint: string }>("select endpoint from push_deliveries")).rows.map((r) => r.endpoint), ["c-token"]);
  await as("c", "select leave_room($1)", [room]);
  await as("a", "select unblock_person($1)", [id("b")]);
  await as("a", "select say($1, 'Again')", [room]);
  assert.deepEqual((await db.query<{ person: string }>("select person from push_notices where kind = 'chat' order by made_at, person")).rows.map((r) => r.person), [id("c"), id("b")]);
  await db.close();
});
