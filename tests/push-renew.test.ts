// The chat limit works without push, and a device with messages on registers itself again when the app opens.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { renewPush, type PushClient } from "../src/online/push.ts";

test("chat without push: the 31st message in a minute is refused, also after removing one", async () => {
  const db = new PGlite(), person = "00000000-0000-0000-0000-00000000000a";
  await db.exec(`create role anon; create role authenticated; create schema auth; grant usage on schema public, auth to anon, authenticated;
    create table auth.users (id uuid primary key); insert into auth.users values ('${person}');
    create function auth.uid() returns uuid language sql stable as $$ select '${person}'::uuid $$;`);
  for (const f of ["setup", "admin", "chat", "chat-safety", "chat-safety"]) await db.exec(readFileSync(`supabase/${f}.sql`, "utf8"));
  const room = (await db.query<{ id: string }>("select make_room('Home', 'Alex') as id")).rows[0].id;
  const say = () => db.query("select say($1, 'Hello')", [room]);
  for (let i = 0; i < 30; i++) await say();
  await db.exec("delete from messages where id = (select max(id) from messages)");
  await assert.rejects(say(), (e: { code?: string }) => e.code === "PT429");
  await db.exec("update chat_sends set at = now() - interval '2 minutes'");
  await say();
  await db.close();
});

const fake = () => {
  const removed: unknown[] = [];
  const chain = { eq: (_key: string, value: unknown) => (removed.push(value), chain), then: (done: (x: unknown) => void) => done({ error: null }) };
  return { removed, db: { auth: { getUser: async () => ({ data: { user: { id: "me" } } }) }, from: () => ({ delete: () => chain }) } as PushClient };
};

test("opening the app registers a switched-on device again and drops the replaced one", async () => {
  const { db, removed } = fake(), asked: unknown[] = [];
  const native = { register: async (_db: PushClient, prefs: unknown) => (asked.push(prefs), "new-token") };
  const kept = { chat: true, bookings: false, endpoint: "old-token", person: "me" };
  assert.equal(await renewPush(db, kept, "me", "key", native), "new-token");
  assert.deepEqual(asked, [{ chat: true, bookings: false }]);
  assert.deepEqual(removed, ["old-token", "me"]);
});

test("nothing is registered when off, set by someone else, or not set up", async () => {
  const { db } = fake();
  const native = { register: async (): Promise<string> => assert.fail("must not register") };
  const on = { chat: true, bookings: true, person: "me" };
  assert.equal(await renewPush(db, { ...on, chat: false, bookings: false }, "me", "key", native), null);
  assert.equal(await renewPush(db, on, "someone-else", "key", native), null);
  assert.equal(await renewPush(db, on, "me", "", native), null);
  assert.equal(await renewPush(db, null, "me", "key", native), null);
  assert.match(readFileSync("src/online/account.ts", "utf8"), /void renewStoredPush\(who\.id\)/);
});
