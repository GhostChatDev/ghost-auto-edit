// Every SQL file says running it again is safe. setup.sql run after admin.sql must not lock the admin out of messages.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";

const ADMIN = "00000000-0000-0000-0000-00000000000a";
const OTHER = "00000000-0000-0000-0000-00000000000b";

async function start(files: string[]) {
  const db = new PGlite();
  await db.exec(`create role anon; create role authenticated; create schema auth; grant usage on schema public, auth to anon, authenticated;
    create table auth.users (id uuid primary key); insert into auth.users values ('${ADMIN}'), ('${OTHER}');
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('app.who', true), '')::uuid $$;
    alter default privileges in schema public grant all on tables to anon, authenticated;
    alter default privileges in schema public grant all on functions to anon, authenticated;`);
  for (const f of files) await db.exec(readFileSync(`supabase/${f}.sql`, "utf8"));
  const as = async (who: string, sql: string) => {
    await db.exec(`reset role; set app.who = '${who}'; set role ${who ? "authenticated" : "anon"}`);
    try { return (await db.query(sql)).rows; } finally { await db.exec("reset role"); }
  };
  await as("", "insert into public.letters (about, name, email, message) values ('Hi', 'Alex', 'alex@example.com', 'Sample message')");
  return { db, as };
}

test("setup.sql run again after admin.sql keeps the admin's messages, and nobody else gets them", async () => {
  const { db, as } = await start(["setup", "admin", "setup"]);
  await db.exec(`insert into public.admins (person) values ('${ADMIN}')`);
  assert.equal((await as(ADMIN, "select * from letters")).length, 1);
  assert.equal((await as(ADMIN, "update letters set done = true returning id")).length, 1);
  assert.equal((await as(OTHER, "select * from letters")).length, 0);
  assert.equal((await as(OTHER, "delete from letters returning id")).length, 0);
  await assert.rejects(as(ADMIN, "update letters set message = 'changed'"), /permission denied/);
  await assert.rejects(as("", "select * from letters"), /permission denied/);
  assert.equal((await as(ADMIN, "delete from letters returning id")).length, 1);
  await db.close();
});

test("setup.sql alone, run twice, still lets nobody read the messages", async () => {
  const { db, as } = await start(["setup", "setup"]);
  for (const who of ["", ADMIN]) await assert.rejects(as(who, "select * from letters"), /permission denied/);
  await db.close();
});
