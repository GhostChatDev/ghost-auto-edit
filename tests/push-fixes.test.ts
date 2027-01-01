// Fixes from the second review: phone sign-in, notice clean-up, booking time zone, sending limits, push services, open room.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { PGlite } from "@electric-sql/pglite";
import { moveSession } from "../src/online/oauth.ts";
import { sayRoomOpen } from "../src/templates/chat/logic.ts";
import { sendWeb, type Device, type Env } from "../supabase/functions/push/push.ts";

const id = (n: string) => `00000000-0000-0000-0000-00000000000${n}`;
async function start() {
  const db = new PGlite();
  await db.exec(`create role anon; create role authenticated; create schema auth; grant usage on schema public, auth to anon, authenticated;
    create table auth.users (id uuid primary key); insert into auth.users values ('${id("a")}'), ('${id("b")}');
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('app.who', true), '')::uuid $$;
    alter default privileges in schema public grant all on tables to anon, authenticated;
    alter default privileges in schema public grant all on functions to anon, authenticated;`);
  for (const f of ["setup", "admin", "chat", "chat-safety", "push", "chat-push", "push", "chat-push"]) await db.exec(readFileSync(`supabase/${f}.sql`, "utf8"));
  const as = async (who: string, sql: string, v: unknown[] = []) => {
    await db.exec(`reset role; set app.who = '${id(who)}'; set role authenticated`);
    try { return (await db.query<Record<string, unknown>>(sql, v)).rows; } finally { await db.exec("reset role"); }
  };
  const count = async (table: string) => (await db.query<{ n: number }>(`select count(*)::int as n from ${table}`)).rows[0].n;
  const room = async () => {
    const r = (await as("a", "select make_room('Tea', 'Ann') as id"))[0].id as string;
    const code = (await db.query<{ code: string }>("select code from rooms where id = $1", [r])).rows[0].code;
    await as("b", "select join_room($1, 'Ben')", [code]);
    return r;
  };
  return { db, as, count, room };
}
const write = "select say($1, 'Hello')";

test("phone sign-in hands the session over and never signs it out", async () => {
  const calls: string[] = [];
  const from = {
    exchangeCodeForSession: async () => ({ data: { session: { access_token: "a", refresh_token: "r" } }, error: null }),
    signOut: async () => void calls.push("signOut"),
  };
  const to = { setSession: async () => (calls.push("setSession"), { error: null }) };
  await moveSession("code", from, to, () => calls.push("forget"));
  assert.deepEqual(calls, ["setSession", "forget"]);
});

test("a waiting notice goes with its message, and none is kept for more than a day", async () => {
  const { db, as, count, room } = await start(), r = await room();
  await as("a", write, [r]);
  assert.equal(await count("push_notices"), 1);
  await db.exec("delete from messages");
  assert.equal(await count("push_notices"), 0, "gone with the message");
  await db.exec(`insert into push_notices (person, kind, title, text, url, made_at) values ('${id("a")}', 'chat', 'Old', 'Old', '/', now() - interval '2 days')`);
  await as("a", write, [r]);
  assert.equal(await count("push_notices"), 1, "the old one is gone");
  await db.close();
});

test("a booking notice shows the person's own time, summer and winter", async () => {
  const { db, as } = await start();
  for (const [at, zone] of [["2027-01-02T10:30:00Z", "Europe/Paris"], ["2027-07-02T10:30:00Z", "Europe/Paris"], ["2027-07-02T10:30:00Z", "No/Where"]]) await as("a", "select booking_push('Sam', $1, '/', $2)", [at, zone]);
  const texts = (await db.query<{ text: string }>("select text from push_notices")).rows.map((x) => x.text).sort();
  assert.deepEqual(texts, ["Sam · 2027-01-02 11:30", "Sam · 2027-07-02 10:30 UTC", "Sam · 2027-07-02 12:30"]);
  await db.close();
});

test("the server stops the 31st chat message and the 11th booking notice in a minute", async () => {
  const { db, as, room } = await start(), r = await room();
  for (let i = 0; i < 30; i++) await as("a", write, [r]);
  await assert.rejects(as("a", write, [r]), (e: { code?: string }) => e.code === "PT429");
  await as("b", write, [r]); // someone else still can
  const book = "select booking_push('Sam', now())";
  for (let i = 0; i < 10; i++) await as("a", book);
  await assert.rejects(as("a", book), (e: { code?: string }) => e.code === "PT429");
  await db.exec("update push_sends set at = now() - interval '2 minutes'");
  await as("a", book);
  await db.close();
});

test("web messages are never sent to an unknown address", async () => {
  const called: string[] = [];
  const web = (async (url: string) => (called.push(url), new Response())) as unknown as typeof fetch;
  for (const endpoint of ["https://evil.example/x", "https://fcm.googleapis.com.evil.example/x", "http://fcm.googleapis.com/x"]) {
    const device: Device = { id: "1", platform: "web", endpoint, keys: { p256dh: "x", auth: "x" } };
    await assert.rejects(sendWeb(device, "{}", {} as Env, web), /Unknown push service/);
  }
  assert.deepEqual(called, []);
});

test("no notice for the room that is open on screen", async () => {
  let heard: ((e: never) => void) | null = null;
  const worker = { addEventListener: (_: "message", f: (e: never) => void) => { heard = f; }, removeEventListener: () => { heard = null; } };
  const close = sayRoomOpen(worker, "1");
  const on: Record<string, (event: unknown) => void> = {}, shown: string[] = [];
  const window = { visibilityState: "visible", postMessage: (data: unknown, ports: MessagePort[]) => (heard as unknown as (e: unknown) => void)?.({ data, ports }) };
  const self = {
    addEventListener: (name: string, fn: (event: unknown) => void) => { on[name] = fn; },
    registration: { scope: "https://me.example/", showNotification: async (title: string) => void shown.push(title) },
    clients: { matchAll: async () => [window] },
  };
  vm.runInNewContext(readFileSync("public/sw.js", "utf8"), { self, URL, MessageChannel, setTimeout, clearTimeout });
  const push = async (title: string, url: string) => {
    let done: unknown;
    on.push({ data: { json: () => ({ id: title, title, text: "Hi", url }) }, waitUntil: (work: unknown) => { done = work; } });
    await done;
  };
  await push("open room", "/#/rooms/1");
  await push("other room", "/#/rooms/2");
  close();
  await push("closed room", "/#/rooms/1");
  assert.deepEqual(shown, ["other room", "closed room"]);
});
