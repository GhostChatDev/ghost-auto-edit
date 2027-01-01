// Safer chat on a real Postgres: blocking, reporting, kicking/banning, rotating invites and room owners.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { sayWhy } from "../src/online/words.ts";

const id = (n: string) => `00000000-0000-0000-0000-00000000000${n}`;
const NO = /permission denied|row-level security|only the owner|not an admin|banned|no room|no such|cannot|write a reason|check constraint/;

async function start() {
  const db = new PGlite();
  await db.exec(`create role anon; create role authenticated; create schema auth; grant usage on schema public, auth to anon, authenticated;
    create table auth.users (id uuid primary key); insert into auth.users values ('${id("a")}'), ('${id("b")}'), ('${id("c")}'), ('${id("d")}');
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('app.who', true), '')::uuid $$;
    alter default privileges in schema public grant all on tables to anon, authenticated;
    alter default privileges in schema public grant all on functions to anon, authenticated;`);
  for (const f of ["setup", "admin", "chat", "chat-safety", "chat-safety"]) await db.exec(readFileSync(`supabase/${f}.sql`, "utf8"));
  await db.exec(`insert into public.admins (person) values ('${id("d")}')`);
  const as = async (who: string, sql: string, v: unknown[] = []) => {
    await db.exec(`reset role; set app.who = '${who ? id(who) : ""}'; set role ${who ? "authenticated" : "anon"}`);
    try { return (await db.query<Record<string, unknown>>(sql, v)).rows; } finally { await db.exec("reset role"); }
  };
  const no = (who: string, sql: string, v: unknown[] = []) => assert.rejects(as(who, sql, v), NO, `${who || "stranger"}: ${sql}`);
  return { db, as, no };
}

test("chat safety: block hides words both ways, and unblock shows them again", async () => {
  const { db, as, no } = await start();
  const room = (await as("a", "select public.make_room('Tea', 'Ann') as id"))[0].id as string;
  const code = (await as("a", "select code from rooms"))[0].code as string;
  await as("b", "select public.join_room($1, 'Bob')", [code]);
  await as("c", "select public.join_room($1, 'Cam')", [code]);
  await as("a", "select public.say($1, 'Hi from Ann')", [room]);
  await as("b", "select public.say($1, 'Hi from Bob')", [room]);
  await as("c", "select public.say($1, 'Hi from Cam')", [room]);
  await no("a", "select public.block_person($1)", [id("a")]);
  await no("", "select public.block_person($1)", [id("b")]);
  await as("a", "select public.block_person($1)", [id("b")]);
  assert.deepEqual((await as("a", "select name from messages order by id")).map((m) => m.name), ["Ann", "Cam"]);
  assert.deepEqual((await as("b", "select name from messages order by id")).map((m) => m.name), ["Bob", "Cam"]);
  assert.deepEqual((await as("c", "select name from messages order by id")).map((m) => m.name), ["Ann", "Bob", "Cam"]);
  assert.equal((await as("b", "select * from blocks")).length, 0, "blocked person can't read who blocked them");
  await assert.rejects(as("b", "select public.hidden_people()"), /does not exist/, "block lookup is not exposed in public");
  await as("a", "select public.unblock_person($1)", [id("b")]);
  assert.equal((await as("a", "select * from messages")).length, 3);
  assert.notEqual(sayWhy("42501"), "You can't join this room.", "42501 is a general permission error, not just joining");
  assert.equal(sayWhy("banned"), "You can't join this room.");
  assert.equal(sayWhy("no_message"), "That message is no longer there.");
  await db.close();
});

test("chat safety: existing rooms keep no owner until assigned manually", async () => {
  const db = new PGlite();
  await db.exec(`create role anon; create role authenticated; create schema auth; grant usage on schema public, auth to anon, authenticated;
    create table auth.users (id uuid primary key); insert into auth.users values ('${id("a")}'), ('${id("b")}');
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('app.who', true), '')::uuid $$;
    alter default privileges in schema public grant all on tables to anon, authenticated;
    alter default privileges in schema public grant all on functions to anon, authenticated;`);
  for (const f of ["setup", "admin", "chat"]) await db.exec(readFileSync(`supabase/${f}.sql`, "utf8"));
  await db.exec(`set app.who = '${id("a")}'; set role authenticated`);
  const room = (await db.query<{ id: string }>("select public.make_room('Old', 'Ann') as id")).rows[0].id;
  const code = (await db.query<{ code: string }>("select code from rooms")).rows[0].code;
  await db.exec(`reset role; set app.who = '${id("b")}'; set role authenticated`);
  await db.query("select public.join_room($1, 'Bob')", [code]);
  await db.exec("reset role");
  await db.exec(readFileSync("supabase/chat-safety.sql", "utf8"));
  await db.exec(`set app.who = '${id("a")}'; set role authenticated`);
  assert.equal((await db.query<{ owner: string | null }>("select owner from rooms where id = $1", [room])).rows[0].owner, null);
  await db.exec(`reset role; set app.who = '${id("b")}'; set role authenticated`);
  await db.query("select public.leave_room($1)", [room]);
  await db.exec(`reset role; set app.who = '${id("a")}'; set role authenticated`);
  assert.equal((await db.query<{ owner: string | null }>("select owner from rooms where id = $1", [room])).rows[0].owner, null);
  await db.close();
});

test("chat safety: kick/ban, reset invite, and owner transfer on leave or delete", async () => {
  const { db, as, no } = await start();
  const room = (await as("a", "select public.make_room('Club', 'Ann') as id"))[0].id as string;
  const first = (await as("a", "select code, owner from rooms"))[0];
  assert.equal(first.owner, id("a"));
  await as("b", "select public.join_room($1, 'Bob')", [first.code]);
  await as("c", "select public.join_room($1, 'Cam')", [first.code]);
  await no("b", "select public.reset_invite($1)", [room]);
  await no("b", "select public.kick_from_room($1, $2)", [room, id("c")]);
  await no("a", "select public.kick_from_room($1, $2)", [room, id("a")]);
  const next = (await as("a", "select public.reset_invite($1) as code", [room]))[0].code as string;
  assert.match(next, /^[a-z2-9]{12}$/);
  assert.notEqual(next, first.code);
  await no("d", "select public.join_room($1, 'Dan')", [first.code]);
  await as("a", "select public.kick_from_room($1, $2)", [room, id("c")]);
  assert.equal((await as("c", "select * from rooms")).length, 0);
  await no("c", "select public.join_room($1, 'Cam')", [next]);
  assert.equal((await as("b", "select * from room_bans")).length, 0);
  await as("a", "select public.leave_room($1)", [room]);
  assert.equal((await as("b", "select owner from rooms"))[0].owner, id("b"), "ownership passed to Bob");
  await as("d", "select public.join_room($1, 'Dan')", [next]);
  await as("b", "select public.delete_me()");
  assert.equal((await as("d", "select owner from rooms"))[0].owner, id("d"), "deleting owner passes room to Dan");
  await as("d", "select public.leave_room($1)", [room]);
  assert.equal((await db.query("select * from rooms")).rows.length, 0);
  await db.close();
});

test("chat safety: reports go to admins who can remove the message or the person", async () => {
  const { db, as, no } = await start();
  const room = (await as("a", "select public.make_room('Park', 'Ann') as id"))[0].id as string;
  const code = (await as("a", "select code from rooms"))[0].code as string;
  await as("b", "select public.join_room($1, 'Bob')", [code]);
  await as("a", "select public.say($1, 'Mean words')", [room]);
  await as("b", "select public.say($1, 'Rude reply')", [room]);
  const [m1, m2] = (await as("a", "select id from messages order by id")).map((r) => r.id);
  await no("a", "select public.report_message($1, 'self')", [m1]);
  await no("a", "select public.report_message($1, '   ')", [m2]);
  await no("c", "select public.report_message($1, 'spam')", [m1]);
  await no("", "select public.report_message($1, 'spam')", [m1]);
  await as("b", "select public.report_message($1, 'Harassment')", [m1]);
  await as("b", "select public.report_message($1, 'Duplicate')", [m1]);
  await as("a", "select public.report_message($1, 'Spam')", [m2]);
  assert.equal((await as("a", "select * from reports")).length, 0);
  await no("", "select * from reports");
  await no("a", "select public.admin_remove_message(1)");
  await no("b", "select public.admin_remove_person(2)");
  const reps = await as("d", "select id, text, reason, done from reports order by id");
  assert.equal(reps.length, 2);
  assert.equal(reps[0].text, "Mean words");
  await as("d", "select public.admin_remove_message($1)", [reps[0].id]);
  assert.equal((await as("a", "select * from messages where id = $1", [m1])).length, 0);
  await as("d", "select public.admin_remove_person($1)", [reps[1].id]);
  assert.equal((await as("b", "select * from rooms")).length, 0);
  await no("b", "select public.join_room($1, 'Bob')", [code]);
  assert.deepEqual((await as("d", "select done from reports order by id")).map((r) => r.done), [true, true]);
  assert.equal((await as("d", "delete from reports returning id")).length, 2);
  await db.close();
});
