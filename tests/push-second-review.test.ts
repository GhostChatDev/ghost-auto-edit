// Second review: who may still get a waiting notice, overlapping saves, missing clean-up, and the real phone sign-in.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { PGlite } from "@electric-sql/pglite";

// `import.meta.glob` is the build tool's. Here there is no phone part, so it finds no files.
registerHooks({
  load(url, context, nextLoad) {
    const loaded = nextLoad(url, context);
    if (!url.endsWith("/src/lib/phone.ts")) return loaded;
    return { ...loaded, source: String(loaded.source).replace("import.meta.glob", "(() => ({}))") };
  },
});

const id = (n: string) => `00000000-0000-0000-0000-00000000000${n}`;
const base = `create role anon; create role authenticated; create role service_role; create schema auth;
  grant usage on schema public, auth to anon, authenticated, service_role;
  create table auth.users (id uuid primary key); insert into auth.users values ('${id("a")}'), ('${id("b")}');
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('app.who', true), '')::uuid $$;
  alter default privileges in schema public grant all on tables to anon, authenticated;
  alter default privileges in schema public grant all on functions to anon, authenticated;`;
const sql = (name: string) => readFileSync(`supabase/${name}.sql`, "utf8");

test("a waiting chat notice is not delivered after leaving the room or blocking the sender", async () => {
  const db = new PGlite();
  await db.exec(base);
  // push.sql runs again last: it must not undo the check that chat-push.sql adds.
  for (const f of ["setup", "admin", "chat", "chat-safety", "push", "chat-push", "push"]) await db.exec(sql(f));
  const as = async (who: string, q: string, v: unknown[] = []) => {
    await db.exec(`reset role; set app.who = '${id(who)}'; set role authenticated`);
    try { return (await db.query<Record<string, unknown>>(q, v)).rows; } finally { await db.exec("reset role"); }
  };
  const waiting = async () => {
    await db.exec("set role service_role");
    try { return (await db.query("select * from push_deliveries")).rows.length; } finally { await db.exec("reset role"); }
  };
  const room = (await as("a", "select make_room('Tea', 'Ann') as id"))[0].id as string;
  const code = (await db.query<{ code: string }>("select code from rooms where id = $1", [room])).rows[0].code;
  await as("b", "select join_room($1, 'Ben')", [code]);
  await db.exec(`insert into push_devices (person, platform, endpoint) values ('${id("b")}', 'fcm', 'phone')`);
  await as("a", "select say($1, 'Hello')", [room]);
  assert.equal(await waiting(), 1);
  await as("b", "select block_person($1)", [id("a")]);
  assert.equal(await waiting(), 0, "blocked the sender");
  await as("b", "select unblock_person($1)", [id("a")]);
  await db.exec(`delete from members where person = '${id("b")}'`);
  assert.equal(await waiting(), 0, "left the room");
  await db.close();
});

test("a second choice is not sent while the first is still saving", async () => {
  const { oneAtATime } = await import("../src/lib/one-at-a-time.ts");
  const run = oneAtATime(), done: string[] = [];
  let finish = () => {};
  const first = run(() => new Promise<void>((ok) => { finish = () => (done.push("first"), ok()); }));
  await run(async () => void done.push("second"));
  finish(); await first;
  assert.deepEqual(done, ["first"]);
  await run(async () => void done.push("third"));
  assert.deepEqual(done, ["first", "third"]);
  await assert.rejects(run(async () => { throw new Error("no"); }));
  await run(async () => void done.push("after an error"));
  assert.equal(done.at(-1), "after an error");
  assert.match(readFileSync("src/lib/push-settings.ts", "utf8"), /const change = \(next: PushPreferences\) => saving\(/);
  assert.equal(readFileSync("src/components/PushChoices.tsx", "utf8").match(/disabled=\{busy\}/g)?.length, 2);
});

test("a Supabase project that cannot clean up old notices is not set up for push", async () => {
  const db = new PGlite();
  await db.exec(`${base} create schema vault; create table vault.decrypted_secrets (name text, decrypted_secret text);`);
  await db.exec(sql("setup"));
  await assert.rejects(db.exec(sql("push")), /pg_cron/);
  await db.close();
});

test("the real phone sign-in keeps the session alive: no sign-out, and getUser and refresh still work", async () => {
  const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const token = `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub: id("a"), exp: Math.floor(Date.now() / 1000) + 3600 })}.c2ln`;
  const user = { id: id("a"), email: "alex@example.com", user_metadata: {} };
  const session = { access_token: token, refresh_token: "refresh", expires_in: 3600, token_type: "bearer", user };
  const store = new Map<string, string>(), called: string[] = [];
  const localStorage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) };
  // A phone app: a window with the native shell, set before the app's files are loaded.
  const window = { Capacitor: { isNativePlatform: () => true }, location: new URL("https://me.example/"), localStorage, addEventListener() {}, removeEventListener() {} };
  const document = { visibilityState: "visible", addEventListener() {}, removeEventListener() {} };
  Object.assign(globalThis, { window, document, localStorage, location: window.location, __SITE__: "" });
  // The sign-in library's tab-to-tab channel and refresh timer would keep this test file from ever ending.
  const realFetch = globalThis.fetch, realChannel = globalThis.BroadcastChannel;
  Object.assign(globalThis, { BroadcastChannel: undefined });
  let stop = async () => {};
  globalThis.fetch = (async (input: string | URL) => {
    const url = new URL(String(input));
    called.push(url.pathname + url.search);
    return Response.json(url.pathname.endsWith("/token") ? session : url.pathname.endsWith("/user") ? user : {});
  }) as typeof fetch;
  try {
    const { ONLINE } = await import("../src/online/config.ts");
    Object.assign(ONLINE, { url: "https://x.supabase.co", key: "public-test-key" });
    const { PENDING_KEY } = await import("../src/online/oauth.ts");
    const service = (await import("../src/online/service.ts")).connect();
    store.set(PENDING_KEY, JSON.stringify({ provider: "google", startedAt: Date.now() }));
    store.set("account-oauth-code-verifier", JSON.stringify("verifier"));
    await service.finishOAuth("myapp://auth-callback?code=abc");
    const db = service.pushClient() as unknown as { auth: { stopAutoRefresh(): Promise<void>; getUser(): Promise<{ data: { user: { id: string } | null } }>; refreshSession(): Promise<{ error: unknown; data: { session: unknown } }> } };
    stop = () => db.auth.stopAutoRefresh();
    assert.equal((await db.auth.getUser()).data.user?.id, id("a"));
    const again = await db.auth.refreshSession();
    assert.equal(again.error, null);
    assert.ok(again.data.session);
    assert.deepEqual(called.filter((path) => path.includes("/logout")), []);
  } finally {
    await stop();
    Object.assign(globalThis, { fetch: realFetch, BroadcastChannel: realChannel });
  }
});
