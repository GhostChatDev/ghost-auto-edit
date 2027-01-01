import { test } from "node:test";
import assert from "node:assert/strict";
import { defaultPushPreferences, disablePush, enablePush, type PushPreferences } from "../src/online/push.ts";

const preferences: PushPreferences = { chat: true, bookings: false };
const browser = (endpoint: string | null) => {
  const old = Object.getOwnPropertyDescriptors(globalThis);
  const subscription = { endpoint, getKey: () => new Uint8Array(16).buffer, unsubscribe: async () => undefined };
  Object.defineProperties(globalThis, {
    navigator: { configurable: true, value: { serviceWorker: { ready: Promise.resolve({ pushManager: { getSubscription: async () => endpoint ? subscription : null, subscribe: async () => subscription } }) } } },
    window: { configurable: true, value: { PushManager: class {}, Notification: class {} } },
    Notification: { configurable: true, value: { permission: "granted", requestPermission: async () => "granted" } },
  });
  return () => Object.defineProperties(globalThis, old);
};
const db = () => {
  const calls: unknown[] = [];
  const chain = { eq: (key: string, value: unknown) => (calls.push([key, value]), chain), then: (resolve: (x: unknown) => void) => resolve({ error: null }) };
  return { calls, client: { auth: { getUser: async () => ({ data: { user: { id: "person-b" } } }) }, from: () => ({ upsert: (_row: unknown, options: unknown) => (calls.push(options), Promise.resolve({ error: null })), delete: () => chain }) } };
};

test("new devices start with push choices off, not falsely registered", () => {
  assert.deepEqual(defaultPushPreferences, { chat: false, bookings: false });
});

test("web registration uses the endpoint conflict so a shared browser moves to the new account", async () => {
  const restore = browser("https://push.example/shared"), { calls, client } = db();
  try {
    assert.equal(await enablePush(client, "key", preferences), "on");
    assert.deepEqual(calls, [{ onConflict: "endpoint" }]);
  } finally { restore(); }
});

test("disabling web push removes the remembered row even after the subscription was cleared", async () => {
  const restore = browser(null), { calls, client } = db();
  try {
    await disablePush(client, "https://push.example/cleared");
    assert.deepEqual(calls, [["endpoint", "https://push.example/cleared"], ["person", "person-b"]]);
  } finally { restore(); }
});
