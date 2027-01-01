// The push parts most likely to break quietly: encryption, Apple's token, signing out, taps and the server's own access.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { PGlite } from "@electric-sql/pglite";
import { appDelegatePush } from "../scripts/phone.ts";
import { openPushTap, registerNativePush, type PushPlugin } from "../src/online/native-push.ts";
import { releasePush, type PushClient } from "../src/online/push.ts";
import { apnsAuthorization, encryptWebPush, type Env } from "../supabase/functions/push/push.ts";

const raw = (text: string) => new Uint8Array(Buffer.from(text, "base64url"));

test("web messages are encrypted exactly like the worked example in the standard (RFC 8291, section 5)", async () => {
  const senderPublic = "BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8";
  const receiver = "BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4";
  const point = Buffer.from(senderPublic, "base64url"), curve = { name: "ECDH", namedCurve: "P-256" };
  const d = "yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw";
  const privateKey = await crypto.subtle.importKey("jwk", { kty: "EC", crv: "P-256", x: point.subarray(1, 33).toString("base64url"), y: point.subarray(33).toString("base64url"), d }, curve, false, ["deriveBits"]);
  const publicKey = await crypto.subtle.importKey("raw", raw(senderPublic), curve, true, []);
  const { body } = await encryptWebPush("When I grow up, I want to be a watermelon", receiver, "BTBZMqHH6r4Tts7J_aSIgg", { local: { privateKey, publicKey }, salt: raw("DGv6ra1nlYgDCS1FRnbzlw") });
  assert.equal(Buffer.from(body).toString("base64url"), [
    "DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27ml",
    "mlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPT",
    "pK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN",
  ].join(""));
});

test("Apple's token has a valid signature, is reused for 40 minutes and is then made again", async () => {
  const keys = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  const label = ["PRIVATE", "KEY"].join(" "), text = Buffer.from(await crypto.subtle.exportKey("pkcs8", keys.privateKey)).toString("base64");
  const env: Env = { APNS_KEY_ID: "key-id", APNS_TEAM_ID: "team-id", APNS_PRIVATE_KEY: `-----BEGIN ${label}-----\n${text}\n-----END ${label}-----` };
  const at = 1_700_000_000_000, first = await apnsAuthorization(env, at);
  const [head, body, signature] = first.split(".");
  assert.equal(raw(signature).length, 64);
  assert.equal(await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, keys.publicKey, raw(signature), new TextEncoder().encode(`${head}.${body}`)), true);
  assert.equal(await apnsAuthorization(env, at + 39 * 60_000), first);
  assert.notEqual(await apnsAuthorization(env, at + 41 * 60_000), first);
});

test("signing out stops messages on this phone, also without a connection, and never blocks signing out", async () => {
  const db = {} as PushClient, calls: string[] = [];
  const native = (offline: boolean, broken = false) => ({
    disable: async (_db: PushClient, endpoint?: string) => { calls.push(`disable ${endpoint}`); if (offline) throw new Error("offline"); },
    drop: async () => { calls.push("drop"); if (broken) throw new Error("broken"); },
  });
  await releasePush(db, "token", native(false));
  assert.deepEqual(calls.splice(0), ["disable token"]);
  await releasePush(db, "token", native(true));
  assert.deepEqual(calls.splice(0), ["disable token", "drop"]);
  await releasePush(db, "token", native(true, true));
  assert.deepEqual(calls, ["disable token", "drop"]);
});

test("a tapped phone message opens its place in this app and nothing outside it", () => {
  const opened: string[] = [], go = (hash: string) => void opened.push(hash);
  openPushTap({ url: "/#/rooms/1" }, go);
  for (const bad of [null, {}, { url: 4 }, { url: "https://evil.example/#/x" }, { url: "//evil.example/#/x" }]) openPushTap(bad, go);
  assert.deepEqual(opened, ["#/rooms/1"]);
});

test("registration takes the platform as the plain text Capacitor gives", async () => {
  const platform: string = "ios", saved: { platform: string }[] = [];
  let heard: (event: { value: string }) => void = () => undefined;
  const plugin: PushPlugin = {
    requestPermissions: async () => ({ receive: "granted" }),
    register: async () => heard({ value: "token" }),
    addListener: async (_name, fn) => { heard = fn; return { remove: async () => undefined }; },
  };
  const db = { auth: { getUser: async () => ({ data: { user: { id: "person" } } }) }, from: () => ({ upsert: async (row: { platform: string }) => { saved.push(row); return { error: null }; } }) };
  await registerNativePush(plugin, platform, db, { chat: true, bookings: true });
  assert.equal(saved[0].platform, "apns");
});

test("the iPhone app gets both registration functions once", () => {
  const once = appDelegatePush("class AppDelegate {\n}\n");
  assert.match(once, /capacitorDidRegisterForRemoteNotifications/);
  assert.match(once, /capacitorDidFailToRegisterForRemoteNotifications/);
  assert.equal(once.split("{").length, once.split("}").length);
  assert.equal(appDelegatePush(once), once);
});

test("a tapped browser message opens inside the app's own folder, never another site", async () => {
  const on: Record<string, (event: unknown) => void> = {}, opened: string[] = [];
  const self = {
    addEventListener: (name: string, fn: (event: unknown) => void) => { on[name] = fn; },
    registration: { scope: "https://me.example/my-app/" },
    clients: { matchAll: async () => [], openWindow: async (url: string) => void opened.push(url) },
  };
  vm.runInNewContext(readFileSync("public/sw.js", "utf8"), { self, URL, location: { origin: "https://me.example" } });
  const tap = async (url: unknown) => {
    let done: unknown;
    on.notificationclick({ notification: { close: () => undefined, data: { url } }, waitUntil: (work: unknown) => { done = work; } });
    await done;
  };
  await tap("/#/rooms/1");
  await tap("//evil.example/");
  await tap("https://evil.example/");
  assert.deepEqual(opened, ["https://me.example/my-app/#/rooms/1", "https://me.example/my-app/", "https://me.example/my-app/"]);
});

test("only the server's role reads the delivery list and removes an expired device through it", async () => {
  const db = new PGlite(), person = "00000000-0000-0000-0000-00000000000a";
  await db.exec(`create role anon; create role authenticated; create role service_role nologin bypassrls; create schema auth; grant usage on schema public, auth to anon, authenticated, service_role;
    create table auth.users (id uuid primary key); insert into auth.users values ('${person}');
    create function auth.uid() returns uuid language sql stable as $$ select '${person}'::uuid $$;`);
  for (const file of ["setup", "push"]) await db.exec(readFileSync(`supabase/${file}.sql`, "utf8"));
  await db.exec(`insert into push_devices (person, platform, endpoint) values ('${person}', 'fcm', 'old'), ('${person}', 'fcm', 'good');
    insert into push_notices (person, kind, title, text, url) values ('${person}', 'chat', 'Tea', 'Ann: Hello', '/#/rooms/1');`);
  await db.exec("set role authenticated");
  await assert.rejects(db.query("select * from push_deliveries"), /permission denied/);
  await db.exec("reset role; set role service_role");
  const { rows } = await db.query<{ id: string; endpoint: string }>("select id, endpoint from push_deliveries order by endpoint");
  assert.deepEqual(rows.map((row) => row.endpoint), ["good", "old"]);
  await db.query("delete from push_deliveries where id = $1", [rows[1].id]);
  await db.exec("reset role");
  assert.deepEqual((await db.query<{ endpoint: string }>("select endpoint from push_devices")).rows, [{ endpoint: "good" }]);
  await db.close();
});
