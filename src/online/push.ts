// Browser push client (part 4). Saves this browser's subscription in `push_devices`.
// One endpoint belongs to one account, including when people share a browser.
export type PushPreferences = { chat: boolean; bookings: boolean };
export const defaultPushPreferences: PushPreferences = { chat: false, bookings: false };
export const DEFAULT_PUSH_PREFERENCES = defaultPushPreferences;
export type PushClient = {
  auth: { getUser(): Promise<{ data: { user: { id: string } | null } }> };
  from(table: "push_devices"): any;
};
// The public key is the owner's switch: without it push isn't set up, so nothing is offered or sent.
export const offersPush = (signedIn: boolean, publicKey: string): boolean => signedIn && Boolean(publicKey);
// "New booking" is only for a new one, never for a change to an old one.
export const sendsBookingNotice = (signedIn: boolean, publicKey: string, changed: boolean): boolean => offersPush(signedIn, publicKey) && !changed;
export type PushSupport = { supported: boolean; reason: string };
export function pushSupport(): PushSupport {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return { supported: false, reason: "no-service-worker" };
  if (typeof window === "undefined" || !("PushManager" in window)) return { supported: false, reason: "no-push-manager" };
  if (!("Notification" in window)) return { supported: false, reason: "no-notification" };
  return { supported: true, reason: "ok" };
}
export function pushPermission(): NotificationPermission | "unsupported" {
  if (!pushSupport().supported) return "unsupported";
  return Notification.permission;
}
// `ready` never answers when no service worker was installed (npm run dev), so waiting has an end.
async function worker(): Promise<ServiceWorkerRegistration> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<never>((_, no) => { timer = setTimeout(() => no(new Error("Messages only work in the built app. Reload the page and try again.")), 5_000); });
  try { return await Promise.race([navigator.serviceWorker.ready, late]); } finally { clearTimeout(timer); }
}
export async function browserSubscription(): Promise<PushSubscription | null> {
  if (!pushSupport().supported) return null;
  const registration = await worker();
  return registration.pushManager.getSubscription();
}
export function urlBase64ToUint8Array(base64: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const text = (base64 + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(text);
  const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return bytes;
}
const toBase64Url = (key: ArrayBuffer | null): string => {
  if (!key) throw new Error("push subscription has no keys");
  const bytes = new Uint8Array(key);
  let text = "";
  for (const byte of bytes) text += String.fromCharCode(byte);
  return btoa(text).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};
const checked = async (call: PromiseLike<{ error?: { message?: string } | null }>): Promise<void> => {
  const result = await call;
  if (result?.error) throw new Error(result.error.message || "could not save push settings");
};
const signedInId = async (db: PushClient): Promise<string> => {
  const user = (await db.auth.getUser()).data.user;
  if (!user) throw new Error("sign in to turn on notifications");
  return user.id;
};
export async function enablePush(db: PushClient, vapidPublicKey: string, prefs: PushPreferences): Promise<"on" | "denied" | "unsupported"> {
  if (!pushSupport().supported) return "unsupported";
  if (Notification.permission === "denied") return "denied";
  if (Notification.permission === "default") {
    const answer = await Notification.requestPermission();
    if (answer !== "granted") return "denied";
  }
  const person = await signedInId(db);
  const registration = await worker();
  const subscription = (await registration.pushManager.getSubscription()) ??
    (await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(vapidPublicKey) }));
  await checked(db.from("push_devices").upsert({
    person, platform: "web", endpoint: subscription.endpoint,
    p256dh: toBase64Url(subscription.getKey("p256dh")), auth: toBase64Url(subscription.getKey("auth")),
    chat: prefs.chat, bookings: prefs.bookings,
  }, { onConflict: "endpoint" }));
  return "on";
}
// The remembered endpoint removes the server row even if the browser subscription was cleared.
export async function disablePush(db: PushClient, endpoint?: string): Promise<void> {
  const user = (await db.auth.getUser()).data.user;
  if (!user) throw new Error("Sign in to turn off push messages.");
  const subscription = await browserSubscription(), current = endpoint ?? subscription?.endpoint;
  if (current) await checked(db.from("push_devices").delete().eq("endpoint", current).eq("person", user.id));
  await subscription?.unsubscribe();
}
// Signing out: this device must stop getting that person's messages. Without a connection the registration on the
// device itself is dropped, so the push service refuses the next message and the server then removes the row.
export async function releasePush(db: PushClient, endpoint: string, native: { disable(db: PushClient, endpoint?: string): Promise<void>; drop(): Promise<void> } | null): Promise<void> {
  try {
    if (native) await native.disable(db, endpoint);
    else await disablePush(db, endpoint);
  } catch {
    try {
      if (native) await native.drop();
      else await (await browserSubscription())?.unsubscribe();
    } catch { /* nothing more this device can do; signing out goes on */ }
  }
}
// A browser or phone can replace its registration, and the server removes a dead one. So each time the app opens,
// a device with messages on registers again, without asking for permission. Gives the endpoint now in use.
export async function renewPush(db: PushClient, kept: (PushPreferences & { endpoint?: string; person?: string }) | null, person: string, publicKey: string,
  native: { register(db: PushClient, prefs: PushPreferences): Promise<string> } | null): Promise<string | null> {
  if (!kept || kept.person !== person || !offersPush(true, publicKey) || (!kept.chat && !kept.bookings)) return null;
  const prefs = { chat: Boolean(kept.chat), bookings: Boolean(kept.bookings) };
  let endpoint: string | undefined;
  if (native) endpoint = await native.register(db, prefs);
  else if (pushPermission() === "granted" && (await enablePush(db, publicKey, prefs)) === "on") endpoint = (await browserSubscription())?.endpoint;
  if (!endpoint) return null;
  if (kept.endpoint && kept.endpoint !== endpoint) await checked(db.from("push_devices").delete().eq("endpoint", kept.endpoint).eq("person", person));
  return endpoint;
}
export async function savePushPreferences(db: PushClient, prefs: PushPreferences): Promise<void> {
  const person = await signedInId(db);
  await checked(db.from("push_devices").update({ chat: prefs.chat, bookings: prefs.bookings }).eq("person", person));
}
