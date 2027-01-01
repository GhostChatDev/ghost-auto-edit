// The goal's points that need their own proof: staying signed in, notices going with a room or sender, push services, limit words.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { createClient } from "@supabase/supabase-js";
import { moveSession } from "../src/online/oauth.ts";
import { sayWhy } from "../src/online/words.ts";
import { sendWeb, type Device, type Env } from "../supabase/functions/push/push.ts";

test("after phone sign-in no logout is called, and getUser and refresh still work", async () => {
  const part = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const token = `${part({ alg: "HS256", typ: "JWT" })}.${part({ sub: "u1", exp: Math.floor(Date.now() / 1000) + 3600 })}.sig`;
  const user = { id: "u1", email: "alex@example.com", aud: "authenticated", user_metadata: {} };
  const session = (refresh: string) => ({ access_token: token, refresh_token: refresh, token_type: "bearer", expires_in: 3600, user });
  const called: string[] = [];
  let ended = false; // what a real server does on logout: the session stops working for every client
  const server = (async (input: RequestInfo | URL) => {
    const url = new URL(String(input));
    called.push(url.pathname);
    if (url.pathname.endsWith("/logout")) return (ended = true, new Response(null, { status: 204 }));
    if (ended) return Response.json({ error_code: "session_not_found", msg: "Session not found" }, { status: 403 });
    if (url.pathname.endsWith("/token")) return Response.json(session(url.searchParams.get("grant_type") === "pkce" ? "first" : "second"));
    return Response.json(user);
  }) as typeof fetch;
  const saved = new Map<string, string>([["account-oauth-code-verifier", JSON.stringify("verifier")]]);
  const storage = { getItem: (k: string) => saved.get(k) ?? null, setItem: (k: string, v: string) => void saved.set(k, v), removeItem: (k: string) => void saved.delete(k) };
  const client = (storageKey: string, flowType: "pkce" | "implicit") => createClient("https://db.example", "public-key", { auth: { storageKey, flowType, storage, autoRefreshToken: false, detectSessionInUrl: false }, global: { fetch: server } });
  const phone = client("account-oauth", "pkce"), app = client("account", "implicit");

  await moveSession("code", phone.auth, app.auth, () => storage.removeItem("account-oauth"));

  assert.equal((await app.auth.getUser()).data.user?.id, "u1");
  const again = await app.auth.refreshSession();
  assert.equal(again.error, null);
  assert.equal(again.data.session?.refresh_token, "second");
  assert.equal(called.filter((p) => p.endsWith("/logout")).length, 0);
});

test("chat notices go with their room and with their sender's account", async () => {
  const id = (n: string) => `00000000-0000-0000-0000-00000000000${n}`;
  const db = new PGlite();
  await db.exec(`create role anon; create role authenticated; create schema auth; grant usage on schema public, auth to anon, authenticated;
    create table auth.users (id uuid primary key); insert into auth.users values ('${id("a")}'), ('${id("b")}');
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('app.who', true), '')::uuid $$;
    alter default privileges in schema public grant all on tables to anon, authenticated;
    alter default privileges in schema public grant all on functions to anon, authenticated;`);
  for (const f of ["setup", "admin", "chat", "chat-safety", "push", "chat-push"]) await db.exec(readFileSync(`supabase/${f}.sql`, "utf8"));
  const as = async (who: string, sql: string, v: unknown[] = []) => {
    await db.exec(`set app.who = '${id(who)}'; set role authenticated`);
    try { return (await db.query<Record<string, string>>(sql, v)).rows; } finally { await db.exec("reset role"); }
  };
  const notices = async () => (await db.query<{ n: number }>("select count(*)::int as n from push_notices")).rows[0].n;
  const talk = async () => {
    const room = (await as("a", "select make_room('Tea', 'Ann') as id"))[0].id;
    const code = (await db.query<{ code: string }>("select code from rooms where id = $1", [room])).rows[0].code;
    await as("b", "select join_room($1, 'Ben')", [code]);
    await as("a", "select say($1, 'Hello')", [room]);
    assert.equal(await notices(), 1);
    return room;
  };
  await db.query("delete from rooms where id = $1", [await talk()]);
  assert.equal(await notices(), 0, "gone with the room");
  await talk(); // Ben's notice, from Ann
  await db.query("delete from auth.users where id = $1", [id("a")]);
  assert.equal(await notices(), 0, "gone with the sender");
  await db.close();
});

test("web messages reach all four browser services, and the limit has plain words", async () => {
  const pair = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign"]);
  const browser = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const b64 = (b: ArrayBuffer | Uint8Array) => Buffer.from(b as ArrayBuffer).toString("base64url");
  const env = { VAPID_PUBLIC_KEY: b64(await crypto.subtle.exportKey("raw", pair.publicKey)), VAPID_PRIVATE_KEY: (await crypto.subtle.exportKey("jwk", pair.privateKey)).d!, VAPID_SUBJECT: "mailto:alex@example.com" } as Env;
  const keys = { p256dh: b64(await crypto.subtle.exportKey("raw", browser.publicKey)), auth: b64(crypto.getRandomValues(new Uint8Array(16))) };
  const called: string[] = [];
  const web = (async (url: string) => (called.push(new URL(url).hostname), new Response(null, { status: 201 }))) as unknown as typeof fetch;
  const hosts = ["fcm.googleapis.com", "updates.push.services.mozilla.com", "web.push.apple.com", "wns2.notify.windows.com"];
  for (const host of hosts) await sendWeb({ id: "1", platform: "web", endpoint: `https://${host}/x`, keys } as Device, "{}", env, web);
  assert.deepEqual(called, hosts);
  assert.equal(sayWhy("PT429"), "That's too many in one minute. Wait a little and try again.");
});
