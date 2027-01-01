// The admin page and photos on a real Postgres: admins can, other people can't, strangers can't.
// Supabase's storage tables are a stand-in here. Its own size and kind limit is only checked as a setting.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";

const id = (n: string) => `00000000-0000-0000-0000-00000000000${n}`;
const NO = /permission denied|row-level security|not an admin|changed elsewhere|check constraint/;

async function start() {
  const db = new PGlite();
  await db.exec(`create role anon; create role authenticated; create schema auth; grant usage on schema public, auth to anon, authenticated;
    create table auth.users (id uuid primary key); insert into auth.users values ('${id("a")}'), ('${id("b")}');
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('app.who', true), '')::uuid $$;
    create schema storage; grant usage on schema storage to anon, authenticated;
    create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
    create table storage.objects (bucket_id text, name text);
    alter table storage.objects enable row level security;
    grant select, insert, update, delete on storage.objects to anon, authenticated;
    create function storage.foldername(n text) returns text[] language sql immutable as $$ select (string_to_array(n, '/'))[1:array_length(string_to_array(n, '/'), 1) - 1] $$;
    alter default privileges in schema public grant all on tables to anon, authenticated;
    alter default privileges in schema public grant all on functions to anon, authenticated;`);
  for (const f of ["setup", "admin", "photos", "admin", "photos"]) await db.exec(readFileSync(`supabase/${f}.sql`, "utf8"));
  await db.exec(`insert into public.admins (person) values ('${id("a")}')`);
  const as = async (who: string, sql: string, v: unknown[] = []) => {
    await db.exec(`reset role; set app.who = '${who ? id(who) : ""}'; set role ${who ? "authenticated" : "anon"}`);
    try { return (await db.query<Record<string, unknown>>(sql, v)).rows; } finally { await db.exec("reset role"); }
  };
  const no = (who: string, sql: string, v: unknown[] = []) => assert.rejects(as(who, sql, v), NO, `${who || "stranger"}: ${sql}`);
  return { db, as, no };
}

test("admin: only an admin saves, everyone reads what is saved, earlier versions stay", async () => {
  const { db, as, no } = await start();
  const save = "select public.publish('shop', $1::jsonb, $2) as v";
  assert.equal((await as("a", "select public.is_admin() as y"))[0].y, true);
  assert.equal((await as("b", "select public.is_admin() as y"))[0].y, false);
  await no("", "select public.is_admin()");
  await no("b", save, ['{"n":1}', 0]);
  await no("", save, ['{"n":1}', 0]);
  await no("b", "insert into public.admins (person) values ($1)", [id("b")]);
  await no("b", "insert into public.content (key, data, version) values ('shop', '{}', 1)");
  await no("a", "insert into public.content (key, data, version) values ('shop', '{}', 1)");
  assert.equal(Number((await as("a", save, ['{"n":1}', 0]))[0].v), 1);
  assert.equal(Number((await as("a", save, ['{"n":2}', 1]))[0].v), 2);
  await no("a", save, ['{"n":3}', 1]); // somebody else saved in between
  for (const who of ["", "b"]) assert.deepEqual((await as(who, "select data from content"))[0].data, { n: 2 });
  assert.equal((await as("a", "select * from versions")).length, 2);
  assert.equal((await as("b", "select * from versions")).length, 0);
  await no("", "select * from versions");
  await no("b", "select public.unpublish('shop')");
  await as("a", "select public.unpublish('shop')");
  assert.equal((await as("", "select * from content")).length, 0);
  assert.equal(Number((await as("a", save, ['{"n":4}', 0]))[0].v), 3, "numbers are never used twice");
  for (let v = 3; v < 33; v++) await as("a", save, ['{"n":5}', v]);
  assert.equal((await as("a", "select * from versions")).length, 20);
  await db.close();
});

test("admin: letters are read, marked done and deleted by admins only", async () => {
  const { db, as, no } = await start();
  await as("", "insert into public.letters (about, name, email, message) values ('Hi', 'Alex', 'alex@example.com', 'Sample message')");
  await no("", "select * from letters");
  await no("", "insert into public.letters (about, name, email, message, done) values ('Hi', 'Alex', 'alex@example.com', 'x', true)");
  assert.equal((await as("b", "select * from letters")).length, 0);
  assert.equal((await as("b", "update letters set done = true returning id")).length, 0);
  assert.equal((await as("b", "delete from letters returning id")).length, 0);
  assert.equal((await as("a", "select * from letters")).length, 1);
  assert.equal((await as("a", "update letters set done = true returning id")).length, 1);
  await no("a", "update letters set message = 'changed'");
  assert.equal((await as("a", "delete from letters returning id")).length, 1);
  await db.close();
});

test("photos: public ones are added by admins, private ones belong to their owner", async () => {
  const { db, as, no } = await start();
  const buckets = (await db.query<{ id: string; public: boolean; file_size_limit: string; allowed_mime_types: string[] }>("select * from storage.buckets order by id")).rows;
  assert.deepEqual(buckets.map((b) => [b.id, b.public, Number(b.file_size_limit)]), [["private-photos", false, 1048576], ["public-photos", true, 1048576]]);
  for (const b of buckets) assert.deepEqual(b.allowed_mime_types, ["image/webp", "image/jpeg", "image/png"]);
  const add = "insert into storage.objects (bucket_id, name) values ($1, $2)";
  await as("a", add, ["public-photos", "one.webp"]);
  await no("b", add, ["public-photos", "two.webp"]);
  await no("", add, ["public-photos", "two.webp"]);
  await as("b", add, ["private-photos", `${id("b")}/mine.webp`]);
  await no("b", add, ["private-photos", `${id("a")}/theirs.webp`]);
  await no("", add, ["private-photos", `${id("b")}/x.webp`]);
  const see = "select name from storage.objects where bucket_id = 'private-photos'";
  assert.equal((await as("b", see)).length, 1);
  assert.equal((await as("a", see)).length, 0, "not even an admin");
  assert.equal((await as("", see)).length, 0);
  assert.equal((await as("a", "delete from storage.objects where bucket_id = 'private-photos' returning name")).length, 0);
  assert.equal((await as("b", "delete from storage.objects where bucket_id = 'public-photos' returning name")).length, 0);
  await db.close();
});
