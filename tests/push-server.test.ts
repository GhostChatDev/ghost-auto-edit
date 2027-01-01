// Webhook validation, authorization and real push fanout with local fetch stand-ins.
import { test } from "node:test";
import assert from "node:assert/strict";
import { answer, missingEnv, noticePayload, secretsEqual, validateDevice, validatePayload, type Device, type Env } from "../supabase/functions/push/push.ts";

const base: Env = {
  SUPABASE_URL: "https://db.example", SUPABASE_SERVICE_ROLE_KEY: "service-key", PUSH_WEBHOOK_SECRET: "hook-secret",
};
const record = { id: "notice 1", kind: "chat", title: "New message", text: "Tea at five?", url: "/chat/1" } as const;
const request = (body: unknown = { type: "INSERT", record }, secret = "hook-secret") => new Request("https://fn.example", {
  method: "POST", headers: { "x-webhook-secret": secret }, body: JSON.stringify(body),
});
const noFetch = (async () => { throw new Error("fetch must not be called"); }) as typeof fetch;
const pem = (key: ArrayBuffer) => { const label = ["PRIVATE", "KEY"].join(" "); return `-----BEGIN ${label}-----` + `\n${Buffer.from(key).toString("base64")}\n` + `-----END ${label}-----`; };
const b64 = (key: ArrayBuffer) => Buffer.from(key).toString("base64url");

test("payload and device validation accepts only the webhook contract", () => {
  assert.deepEqual(validatePayload({ type: "INSERT", record }), record);
  assert.deepEqual(noticePayload(record), JSON.stringify({ id: record.id, kind: "chat", title: record.title, body: record.text, text: record.text, url: record.url }));
  for (const bad of [null, [], {}, { type: "UPDATE", record }, { type: "INSERT", record: { ...record, kind: "other" } }, { type: "INSERT", record: { ...record, url: "javascript:alert(1)" } }, { type: "INSERT", record: { ...record, title: "" } }]) assert.equal(validatePayload(bad), null);
  const web: Device = { id: "1", platform: "web", endpoint: "https://push.example/1", keys: { p256dh: "key", auth: "auth" } };
  assert.deepEqual(validateDevice(web), web);
  assert.deepEqual(validateDevice({ id: "2", platform: "fcm", endpoint: "token", keys: {} }), { id: "2", platform: "fcm", endpoint: "token", keys: { p256dh: "", auth: "" } });
  assert.equal(validateDevice({ ...web, keys: {} }), null);
  assert.equal(validateDevice({ ...web, platform: "other" }), null);
  assert.deepEqual(missingEnv(base), []);
  assert.deepEqual(missingEnv({}), ["SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY", "PUSH_WEBHOOK_SECRET"]);
});

test("secret comparison and webhook guards reject before any network call", async () => {
  assert.equal(await secretsEqual("same", "same"), true);
  assert.equal(await secretsEqual("same", "different"), false);
  assert.equal((await answer(request(), { ...base, PUSH_WEBHOOK_SECRET: "wrong" }, noFetch)).status, 401);
  assert.equal((await answer(request({}, "wrong"), base, noFetch)).status, 401);
  assert.equal((await answer(new Request("https://fn.example"), base, noFetch)).status, 405);
  assert.equal((await answer(request(), {}, noFetch)).status, 503);
  assert.equal((await answer(new Request("https://fn.example", { method: "POST", headers: { "x-webhook-secret": "hook-secret", "content-length": "20000" } }), base, noFetch)).status, 413);
  assert.equal((await answer(request({ type: "INSERT", record: { ...record, title: " " } }), base, noFetch)).status, 400);
});

async function configured() {
  const vapid = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign"]);
  const browser = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const apns = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign"]);
  const fcm = await crypto.subtle.generateKey({ name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: Uint8Array.of(1, 0, 1), hash: "SHA-256" }, true, ["sign"]);
  const vapidJwk = await crypto.subtle.exportKey("jwk", vapid.privateKey);
  const env: Env = {
    ...base, VAPID_PUBLIC_KEY: b64(await crypto.subtle.exportKey("raw", vapid.publicKey)), VAPID_PRIVATE_KEY: vapidJwk.d!, VAPID_SUBJECT: "mailto:push@example.com",
    FCM_PROJECT_ID: "project", FCM_SERVICE_ACCOUNT_JSON: JSON.stringify({ client_email: "push@example.com", private_key: pem(await crypto.subtle.exportKey("pkcs8", fcm.privateKey)) }),
    APNS_KEY_ID: "key-id", APNS_TEAM_ID: "team-id", APNS_PRIVATE_KEY: pem(await crypto.subtle.exportKey("pkcs8", apns.privateKey)),
  };
  const devices: Device[] = [
    { id: "web", platform: "web", endpoint: "https://updates.push.services.mozilla.com/device", keys: { p256dh: b64(await crypto.subtle.exportKey("raw", browser.publicKey)), auth: b64(crypto.getRandomValues(new Uint8Array(16)).buffer) } },
    { id: "fcm", platform: "fcm", endpoint: "registration", keys: {} },
    { id: "apns", platform: "apns", endpoint: "device-token", keys: {} },
  ];
  return { env, devices };
}

test("one notice fans out to Web Push, FCM and APNs with authorized REST access", async () => {
  const { env, devices } = await configured();
  const calls: { url: string; init?: RequestInit }[] = [];
  const web = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input); calls.push({ url, init });
    if (url.startsWith("https://db.example/rest/v1/")) return Response.json(devices);
    if (url === "https://oauth2.googleapis.com/token") return Response.json({ access_token: "oauth-token", expires_in: 3600 });
    return new Response(null, { status: url.startsWith("https://updates.push.services.mozilla.com/") ? 201 : 200 });
  }) as typeof fetch;
  const response = await answer(request(), env, web, 1_700_000_000_000);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { sent: 3, failed: 0, deleted: 0 });
  assert.equal(calls.length, 5);
  assert.match(calls[0].url, /notice_id=eq\.notice%201&select=id,platform,endpoint,keys$/);
  const headers = calls[0].init!.headers as Record<string, string>;
  assert.equal(headers.apikey, "service-key");
  assert.equal(headers.Authorization, "Bearer service-key");
  const browser = calls.find((call) => call.url === "https://updates.push.services.mozilla.com/device")!;
  const native = calls.find((call) => call.url.includes("fcm.googleapis.com"))!;
  const apple = calls.find((call) => call.url.includes("api.push.apple.com"))!;
  assert.match((browser.init!.headers as Record<string, string>).Authorization, /^vapid t=.+, k=/);
  assert.equal((browser.init!.headers as Record<string, string>)["Content-Encoding"], "aes128gcm");
  assert.ok(new Uint8Array(browser.init!.body as ArrayBuffer).length > 87);
  assert.match(native.url, /\/v1\/projects\/project\/messages:send$/);
  assert.equal((native.init!.headers as Record<string, string>).Authorization, "Bearer oauth-token");
  assert.match(apple.url, /^https:\/\/api\.push\.apple\.com\/3\/device\/device-token$/);
});

test("an expired device is deleted through the authorized REST endpoint", async () => {
  const { env, devices } = await configured();
  const calls: { url: string; init?: RequestInit }[] = [];
  const web = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input); calls.push({ url, init });
    if (init?.method === "DELETE") return new Response(null, { status: 204 });
    if (url.startsWith("https://db.example/")) return Response.json([devices[0]]);
    return new Response(null, { status: 410 });
  }) as typeof fetch;
  assert.deepEqual(await (await answer(request(), env, web)).json(), { sent: 0, failed: 0, deleted: 1 });
  const deleted = calls.find((call) => call.init?.method === "DELETE")!;
  assert.match(deleted.url, /push_deliveries\?id=eq\.web$/);
  assert.equal((deleted.init!.headers as Record<string, string>).apikey, "service-key");
});
