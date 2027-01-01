// The small part of Capacitor's push plugin this kit needs. The real plugin is injected,
// so registration and failures can be tested without a phone or a real push account.
export type PushPlugin = {
  requestPermissions(): Promise<{ receive: string }>;
  register(): Promise<void>;
  addListener(name: "registration", fn: (event: { value: string }) => void): Promise<{ remove(): Promise<void> }>;
};
export type PushPlatform = string; // Capacitor.getPlatform() is typed as plain text: "ios" or "android" in a phone app
export type PushDb = {
  auth: { getUser(): Promise<{ data: { user: { id: string } | null } }> };
  from(table: "push_devices"): any;
};

const personOf = async (db: PushDb) => {
  const person = (await db.auth.getUser()).data.user;
  if (!person) throw new Error("Sign in to turn on push messages.");
  return person.id;
};
const checked = async (call: PromiseLike<{ error?: { message?: string } | null }>) => {
  const result = await call;
  if (result?.error) throw new Error(result.error.message || "Could not save push messages.");
};

// The token identifies one app installation, and the listener is removed after this registration.
export async function registerNativePush(plugin: PushPlugin, platform: PushPlatform, db: PushDb, prefs: { chat: boolean; bookings: boolean }): Promise<string> {
  const permission = await plugin.requestPermissions();
  if (permission.receive !== "granted") throw new Error("This phone does not allow push messages. You can change that in its settings.");
  const person = await personOf(db), kind = platform === "ios" ? "apns" : "fcm";
  let listening: { remove(): Promise<void> } | undefined, timeout: ReturnType<typeof setTimeout> | undefined;
  let resolveToken!: (token: string) => void;
  try {
    const token = new Promise<string>((resolve, reject) => {
      resolveToken = resolve;
      timeout = setTimeout(() => reject(new Error("The phone did not return a push registration. Check its push setup and try again.")), 15_000);
    });
    listening = await plugin.addListener("registration", ({ value }) => resolveToken(value));
    await plugin.register();
    const endpoint = await token;
    if (!endpoint) throw new Error("The phone returned an empty push registration.");
    await checked(db.from("push_devices").upsert({ person, platform: kind, endpoint, chat: prefs.chat, bookings: prefs.bookings }, { onConflict: "endpoint" }));
    return endpoint;
  } finally {
    clearTimeout(timeout);
    if (listening) await listening.remove();
  }
}

// Someone tapped a message: go to the place it is about, inside this app only.
export function openPushTap(data: unknown, go: (hash: string) => void = (hash) => { location.hash = hash; }): void {
  const url = data && typeof data === "object" && "url" in data ? data.url : "";
  if (typeof url === "string" && url.startsWith("/#/")) go(url.slice(1));
}

// Only this installation's saved token is removed: another phone keeps its own row.
export async function disableNativePush(db: PushDb, endpoint?: string): Promise<void> {
  const person = await personOf(db);
  if (endpoint) await checked(db.from("push_devices").delete().eq("person", person).eq("endpoint", endpoint));
}
