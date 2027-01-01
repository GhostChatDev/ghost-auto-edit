// Chat rooms on a real Postgres: only people in a room can read it, and only with the invite code can you get in.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";

const id = (n: string) => `00000000-0000-0000-0000-00000000000${n}`;
test("chat: rooms are private, names can't be faked, and an empty room disappears", async () => {
  const db = new PGlite();
  await db.exec(`create role anon; create role authenticated; create schema auth; grant usage on schema public, auth to anon, authenticated;
    create table auth.users (id uuid primary key); insert into auth.users values ('${id("a")}'), ('${id("b")}'), ('${id("c")}');
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('app.who', true), '')::uuid $$;
    alter default privileges in schema public grant all on tables to anon, authenticated;
    alter default privileges in schema public grant all on functions to anon, authenticated;`);
  for (const f of ["setup", "chat", "chat"]) await db.exec(readFileSync(`supabase/${f}.sql`, "utf8"));
  const as = async (who: string, sql: string, v: unknown[] = []) => {
    await db.exec(`reset role; set app.who = '${who ? id(who) : ""}'; set role ${who ? "authenticated" : "anon"}`);
    try { return (await db.query<Record<string, unknown>>(sql, v)).rows; } finally { await db.exec("reset role"); }
  };
  const no = (who: string, sql: string, v: unknown[] = []) => assert.rejects(as(who, sql, v), /permission denied|row-level security|not in this room|no room|too|check constraint/, `${who || "stranger"}: ${sql}`);

  const room = (await as("a", "select public.make_room('Picnic', 'Ann') as id"))[0].id as string;
  const code = (await as("a", "select code from rooms"))[0].code as string;
  assert.match(code, /^[a-z2-9]{12}$/);
  await as("a", "select public.say($1, 'Hello')", [room]);
  for (const t of ["rooms", "members", "messages"]) {
    assert.equal((await as("b", `select * from ${t}`)).length, 0, `b sees nothing in ${t}`);
    await no("", `select * from ${t}`);
  }
  await no("b", "select public.say($1, 'let me in')", [room]);
  await no("b", "select public.join_room('wrongwrongwr', 'Bob')");
  await no("b", "insert into members (room, person, name) values ($1, $2, 'Bob')", [room, id("b")]);
  await no("b", "insert into messages (room, person, name, text) values ($1, $2, 'Ann', 'fake')", [room, id("a")]);
  await as("b", "select public.join_room($1, 'Bob')", [code.toUpperCase()]);
  await as("b", "select public.say($1, 'Hi Ann')", [room]);
  assert.deepEqual((await as("a", "select name, text from messages order by id")).map((m) => `${m.name}: ${m.text}`), ["Ann: Hello", "Bob: Hi Ann"]);
  assert.equal((await as("b", "delete from messages where text = 'Hello' returning id")).length, 0, "you can't remove someone else's words");
  assert.equal((await as("b", "delete from messages where text = 'Hi Ann' returning id")).length, 1);
  await no("a", "update messages set text = 'changed'");
  await no("a", "select public.say($1, repeat('x', 2001))", [room]);
  await no("", "select public.make_room('x', 'y')");
  assert.equal((await as("c", "select * from messages")).length, 0);
  await as("b", "select public.leave_room($1)", [room]);
  assert.equal((await as("b", "select * from rooms")).length, 0);
  await as("a", "select public.delete_me()");
  assert.equal((await db.query("select * from rooms")).rows.length, 0, "nobody left: the room and its words are gone");
  await db.close();
});
