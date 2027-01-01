import { test } from "node:test";
import assert from "node:assert/strict";
import { registerNativePush, disableNativePush, type PushPlugin } from "../src/online/native-push.ts";

const plugin = (receive = "granted", token = "device-token", removed: boolean[] = []): PushPlugin => {
  let callback: ((event: { value: string }) => void) | undefined;
  return {
  requestPermissions: async () => ({ receive }),
  register: async () => { queueMicrotask(() => callback?.({ value: token })); },
  addListener: async (_name, fn) => { callback = fn; return { remove: async () => { removed.push(true); callback = undefined; } }; },
  };
};
const db = (fail = false) => {
  const calls: unknown[] = [];
  const chain = { eq: (key: string, value: unknown) => (calls.push(["eq", key, value]), chain), then: (resolve: (x: unknown) => void) => resolve({ error: fail ? { message: "save failed" } : null }) };
  return { calls, client: { auth: { getUser: async () => ({ data: { user: { id: "person-1" } } }) }, from: (table: string) => (calls.push(["from", table]), { upsert: (row: unknown, options: unknown) => (calls.push(["upsert", row, options]), Promise.resolve({ error: fail ? { message: "save failed" } : null })), delete: () => chain }) } };
};

test("native push returns its token and removes the one-shot registration listener", async () => {
  const { calls, client } = db(), removed: boolean[] = [];
  assert.equal(await registerNativePush(plugin("granted", "device-token", removed), "ios", client, { chat: true, bookings: false }), "device-token");
  const saved = calls.find((x) => Array.isArray(x) && x[0] === "upsert") as unknown[];
  assert.deepEqual(saved[1], { person: "person-1", platform: "apns", endpoint: "device-token", chat: true, bookings: false });
  assert.deepEqual(saved[2], { onConflict: "endpoint" });
  assert.equal(removed.length, 1);
});

test("native push maps Android to FCM and refuses denied permission before saving", async () => {
  const android = db();
  await registerNativePush(plugin(), "android", android.client, { chat: false, bookings: true });
  const saved = android.calls.find((x) => Array.isArray(x) && x[0] === "upsert") as unknown[];
  assert.equal((saved[1] as { platform: string }).platform, "fcm");
  await assert.rejects(registerNativePush(plugin("denied"), "android", android.client, { chat: true, bookings: true }), /does not allow/);
  assert.equal(android.calls.filter((x) => Array.isArray(x) && x[0] === "upsert").length, 1);
  const removed: boolean[] = [];
  await assert.rejects(registerNativePush(plugin("granted", "device-token", removed), "android", db(true).client, { chat: true, bookings: true }), /save failed/);
  assert.equal(removed.length, 1, "listener is removed after a failed save too");
});

test("turning native push off removes only this installation's token, never the other phone", async () => {
  const { calls, client } = db();
  await disableNativePush(client, "this-phone-token");
  assert.deepEqual(calls, [["from", "push_devices"], ["eq", "person", "person-1"], ["eq", "endpoint", "this-phone-token"]]);
  const noToken = db();
  await disableNativePush(noToken.client);
  assert.equal(noToken.calls.filter((x) => Array.isArray(x) && x[0] === "eq").length, 0);
});
