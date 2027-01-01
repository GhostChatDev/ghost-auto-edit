// Push stays off until the owner sets it up, old notices are removed by the clock, and a tap always opens.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { PGlite } from "@electric-sql/pglite";
import { offersPush, sendsBookingNotice } from "../src/online/push.ts";

test("nothing is offered or sent until the owner added the public key", () => {
  assert.equal(offersPush(true, ""), false);
  assert.equal(offersPush(false, "key"), false);
  assert.equal(offersPush(true, "key"), true);
  assert.equal(sendsBookingNotice(true, "", false), false);
  assert.match(readFileSync("src/components/PushChoices.tsx", "utf8"), /offersPush\(Boolean\(who\), ONLINE\.pushPublicKey\)/);
});

test("changing a booking sends no 'New booking'", () => {
  assert.equal(sendsBookingNotice(true, "key", false), true);
  assert.equal(sendsBookingNotice(true, "key", true), false);
  assert.match(readFileSync("src/templates/booking/index.tsx", "utf8"), /sendsBookingNotice\(Boolean\(who\), ONLINE\.pushPublicKey, open !== "new"\)/);
});

test("push.sql sets up an hourly clean-up that keeps no notice for more than a day", async () => {
  const sql = readFileSync("supabase/push.sql", "utf8");
  assert.match(sql, /create extension if not exists pg_cron/);
  // A stand-in for Supabase's cron, which records the job so it can be run here.
  const db = new PGlite(), person = "00000000-0000-0000-0000-00000000000a";
  await db.exec(`create role anon; create role authenticated; create schema auth; grant usage on schema public, auth to anon, authenticated;
    create table auth.users (id uuid primary key); insert into auth.users values ('${person}');
    create function auth.uid() returns uuid language sql stable as $$ select '${person}'::uuid $$;
    create schema cron; create table cron.job (name text primary key, schedule text, command text);
    create function cron.schedule(n text, s text, c text) returns void language sql as $$ insert into cron.job values (n, s, c) on conflict (name) do update set schedule = excluded.schedule, command = excluded.command $$;`);
  for (const file of ["setup", "push", "push"]) await db.exec(readFileSync(`supabase/${file}.sql`, "utf8"));
  const jobs = (await db.query<{ schedule: string; command: string }>("select schedule, command from cron.job")).rows;
  assert.equal(jobs.length, 1);
  assert.match(jobs[0].schedule, /^\d+ \* \* \* \*$/);
  const add = (title: string, age: string) => db.exec(`alter table push_notices disable trigger clean_push_notices;
    insert into push_notices (person, kind, title, text, url, made_at) values ('${person}', 'chat', '${title}', 'x', '/', now() - interval '${age}');
    alter table push_notices enable trigger clean_push_notices;`);
  await add("old", "23 hours 1 minute");
  await add("fresh", "22 hours");
  await db.exec(jobs[0].command);
  assert.deepEqual((await db.query("select title from push_notices")).rows, [{ title: "fresh" }]);
  await db.close();
});

test("a tap on a window that can't be moved opens a new one, without using the tap up first", async () => {
  const on: Record<string, (event: unknown) => void> = {}, did: string[] = [];
  let movable = false;
  const window = {
    url: "https://me.example/",
    navigate: async () => { if (!movable) throw new Error("not controlled"); did.push("navigate"); return window; },
    focus: async () => void did.push("focus"),
  };
  const self = {
    addEventListener: (name: string, fn: (event: unknown) => void) => { on[name] = fn; },
    registration: { scope: "https://me.example/" },
    clients: { matchAll: async () => [window], openWindow: async (url: string) => void did.push(`open ${url}`) },
  };
  vm.runInNewContext(readFileSync("public/sw.js", "utf8"), { self, URL, location: { origin: "https://me.example" } });
  const tap = async () => {
    let done: unknown;
    on.notificationclick({ notification: { close: () => undefined, data: { url: "/#/rooms/1" } }, waitUntil: (work: unknown) => { done = work; } });
    await done;
  };
  await tap();
  assert.deepEqual(did.splice(0), ["open https://me.example/#/rooms/1"]);
  movable = true;
  await tap();
  assert.deepEqual(did, ["navigate", "focus"]);
});
