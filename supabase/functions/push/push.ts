// Sends one database notice to its saved devices. No packages and no secrets in logs.
export type Notice = { id: string; kind: "chat" | "booking"; title: string; text: string; url: string };
export type Device = { id: string; platform: "web" | "fcm" | "apns"; endpoint: string; keys: { p256dh?: string; auth?: string } };
export type Env = {
  SUPABASE_URL?: string; SUPABASE_SERVICE_ROLE_KEY?: string; PUSH_WEBHOOK_SECRET?: string;
  VAPID_PUBLIC_KEY?: string; VAPID_PRIVATE_KEY?: string; VAPID_SUBJECT?: string;
  FCM_PROJECT_ID?: string; FCM_SERVICE_ACCOUNT_JSON?: string;
  APNS_KEY_ID?: string; APNS_TEAM_ID?: string; APNS_PRIVATE_KEY?: string; APNS_HOST?: string; APNS_TOPIC?: string;
};
export type Result = { sent: number; failed: number; deleted: number };
const MAX_BODY = 16_384, MAX_PAYLOAD = 3_500;
const encoder = new TextEncoder();
const bytes = (value: string) => encoder.encode(value);
const clean = (value: unknown, max: number) => typeof value === "string" && value.trim().length > 0 && value.length <= max && !/[\u0000-\u001f\u007f]/.test(value) ? value.trim() : "";

export function validatePayload(value: unknown): Notice | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const body = value as Record<string, unknown>;
  if (body.type !== "INSERT" || !body.record || typeof body.record !== "object" || Array.isArray(body.record)) return null;
  const row = body.record as Record<string, unknown>;
  const id = clean(row.id, 200), title = clean(row.title, 200), text = clean(row.text, 4_000), url = clean(row.url, 2_000);
  if (!id || !title || !text || !url || (row.kind !== "chat" && row.kind !== "booking")) return null;
  if (!/^(https:\/\/|\/)/.test(url)) return null;
  return { id, kind: row.kind, title, text, url };
}

export function noticePayload(notice: Notice): string {
  return JSON.stringify({ id: notice.id, kind: notice.kind, title: notice.title, body: notice.text, text: notice.text, url: notice.url });
}

export function missingEnv(env: Env): string[] {
  return ["SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY", "PUSH_WEBHOOK_SECRET"].filter((key) => !(env[key as keyof Env] ?? "").trim());
}

function b64url(value: ArrayBuffer | Uint8Array): string {
  const data = value instanceof Uint8Array ? value : new Uint8Array(value);
  let binary = "";
  for (let i = 0; i < data.length; i += 0x8000) binary += String.fromCharCode(...data.subarray(i, i + 0x8000));
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function fromB64url(value: string): Uint8Array {
  const base = value.replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(base + "=".repeat((4 - base.length % 4) % 4));
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}
function concat(...parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  parts.reduce((at, part) => (out.set(part, at), at + part.length), 0);
  return out;
}
async function hmac(key: Uint8Array, value: Uint8Array): Promise<Uint8Array> {
  const cryptoKey = await crypto.subtle.importKey("raw", key, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", cryptoKey, value));
}
async function hkdfExtract(salt: Uint8Array, ikm: Uint8Array) { return hmac(salt, ikm); }
async function hkdfExpand(prk: Uint8Array, info: Uint8Array, length: number): Promise<Uint8Array> {
  const out = new Uint8Array(length), blocks = Math.ceil(length / 32);
  let previous = new Uint8Array();
  for (let i = 1; i <= blocks; i++) {
    previous = await hmac(prk, concat(previous, info, Uint8Array.of(i)));
    out.set(previous.subarray(0, Math.min(32, length - (i - 1) * 32)), (i - 1) * 32);
  }
  return out;
}
async function ecPublic(value: string): Promise<CryptoKey> {
  return crypto.subtle.importKey("raw", fromB64url(value), { name: "ECDH", namedCurve: "P-256" }, false, []);
}
async function vapidKey(publicKey: string, privateKey: string): Promise<CryptoKey> {
  const pub = fromB64url(publicKey), d = fromB64url(privateKey);
  if (pub.length !== 65 || pub[0] !== 4 || d.length !== 32) throw new Error("Invalid VAPID key shape");
  return crypto.subtle.importKey("jwk", { kty: "EC", crv: "P-256", x: b64url(pub.subarray(1, 33)), y: b64url(pub.subarray(33)), d: b64url(d) }, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
}
async function jwt(header: object, claims: object, key: CryptoKey, algorithm: "ES256" | "RS256"): Promise<string> {
  const head = b64url(bytes(JSON.stringify(header))), body = b64url(bytes(JSON.stringify(claims)));
  const input = bytes(`${head}.${body}`);
  const signature = await crypto.subtle.sign(algorithm === "ES256" ? { name: "ECDSA", hash: "SHA-256" } : "RSASSA-PKCS1-v1_5", key, input);
  return `${head}.${body}.${b64url(signature)}`; // Web Crypto already gives the raw form a JWT needs
}
function pem(value: string): ArrayBuffer {
  const base = value.replace(/-----BEGIN [^-]+-----|-----END [^-]+-----|\s/g, "");
  const binary = atob(base);
  return Uint8Array.from(binary, (char) => char.charCodeAt(0)).buffer;
}
async function privatePem(value: string, algorithm: "ECDSA" | "RSA"): Promise<CryptoKey> {
  const namedCurve = algorithm === "ECDSA" ? { namedCurve: "P-256" } : {};
  return crypto.subtle.importKey("pkcs8", pem(value), { name: algorithm === "ECDSA" ? "ECDSA" : "RSASSA-PKCS1-v1_5", hash: "SHA-256", ...namedCurve }, false, ["sign"]);
}

export async function secretsEqual(given: string, expected: string): Promise<boolean> {
  const [a, b] = await Promise.all([given, expected].map(async (value) => new Uint8Array(await crypto.subtle.digest("SHA-256", bytes(value)))));
  let different = 0;
  for (let i = 0; i < a.length; i++) different |= a[i] ^ b[i];
  return different === 0;
}

// RFC 8291: ECDH, auth secret, aes128gcm header and one encrypted record.
// `fixed` is only for checking against the example in the standard; real messages always get a new key and salt.
export async function encryptWebPush(payload: string, p256dh: string, auth: string, fixed?: { local: CryptoKeyPair; salt: Uint8Array }): Promise<{ body: Uint8Array; publicKey: string }> {
  const userPublic = await ecPublic(p256dh), authSecret = fromB64url(auth);
  if (authSecret.length !== 16) throw new Error("Invalid Web Push keys");
  const local = fixed?.local ?? await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]) as CryptoKeyPair;
  const shared = await crypto.subtle.deriveBits({ name: "ECDH", public: userPublic }, local.privateKey, 256);
  const rawLocal = new Uint8Array(await crypto.subtle.exportKey("raw", local.publicKey));
  const ecdhSecret = await hkdfExtract(authSecret, new Uint8Array(shared));
  // The browser's key first, then this message's own key, as raw points.
  const info = concat(bytes("WebPush: info\0"), fromB64url(p256dh), rawLocal);
  const ikm = await hkdfExpand(ecdhSecret, info, 32);
  const salt = fixed?.salt ?? crypto.getRandomValues(new Uint8Array(16));
  const aesKey = await hkdfExpand(await hkdfExtract(salt, ikm), bytes("Content-Encoding: aes128gcm\0"), 16);
  const nonce = await hkdfExpand(await hkdfExtract(salt, ikm), bytes("Content-Encoding: nonce\0"), 12);
  const aes = await crypto.subtle.importKey("raw", aesKey, "AES-GCM", false, ["encrypt"]);
  const plaintext = concat(bytes(payload), Uint8Array.of(2));
  const encrypted = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, aes, plaintext));
  const header = concat(salt, Uint8Array.of(0, 0, 16, 0, 65), rawLocal); // record size 4096 in 4 bytes, then the key's length
  return { body: concat(header, encrypted), publicKey: b64url(rawLocal) };
}

export async function vapidAuthorization(endpoint: string, env: Env, now = Date.now()): Promise<string> {
  const url = new URL(endpoint);
  if (url.protocol !== "https:") throw new Error("Web Push endpoint must use HTTPS");
  const subject = (env.VAPID_SUBJECT ?? "").trim();
  if (!/^mailto:[^\s@]+@[^\s@]+\.[^\s@]+$|^https:\/\//.test(subject)) throw new Error("Invalid VAPID subject");
  const key = await vapidKey(env.VAPID_PUBLIC_KEY ?? "", env.VAPID_PRIVATE_KEY ?? "");
  const token = await jwt({ typ: "JWT", alg: "ES256" }, { aud: url.origin, exp: Math.floor(now / 1000) + 12 * 60 * 60, sub: subject }, key, "ES256");
  return `vapid t=${token}, k=${env.VAPID_PUBLIC_KEY}`;
}

// The browsers' own push services (Google, Mozilla, Apple, Microsoft). A saved address is written by a person,
// so the server never sends to any other one.
const WEB_PUSH_HOSTS = ["fcm.googleapis.com", "push.services.mozilla.com", "push.apple.com", "notify.windows.com"];
export function knownPushService(endpoint: string): boolean {
  try {
    const url = new URL(endpoint);
    return url.protocol === "https:" && !url.port && !url.username && !url.password && WEB_PUSH_HOSTS.some((host) => url.hostname === host || url.hostname.endsWith(`.${host}`));
  } catch { return false; }
}

export async function sendWeb(device: Device, payload: string, env: Env, web: typeof fetch, now = Date.now()): Promise<Response> {
  if (!knownPushService(device.endpoint)) throw new Error("Unknown push service");
  if (!device.keys.p256dh || !device.keys.auth) throw new Error("Missing Web Push keys");
  const encrypted = await encryptWebPush(payload, device.keys.p256dh, device.keys.auth);
  return web(device.endpoint, {
    method: "POST",
    headers: {
      Authorization: await vapidAuthorization(device.endpoint, env, now),
      "Content-Encoding": "aes128gcm", "Content-Type": "application/octet-stream",
      TTL: "86400", Urgency: "high", "Content-Length": String(encrypted.body.length),
    },
    body: encrypted.body,
    redirect: "error",
    signal: AbortSignal.timeout(10_000),
  });
}

function serviceAccount(env: Env): { client_email: string; private_key: string; token_uri?: string } {
  const value = JSON.parse(env.FCM_SERVICE_ACCOUNT_JSON ?? "") as Record<string, unknown>;
  if (typeof value.client_email !== "string" || typeof value.private_key !== "string") throw new Error("Invalid FCM service account");
  return { client_email: value.client_email, private_key: value.private_key, token_uri: typeof value.token_uri === "string" ? value.token_uri : undefined };
}
let fcmToken: { value: string; expires: number } | null = null;
export async function fcmAccessToken(env: Env, web: typeof fetch, now = Date.now()): Promise<string> {
  if (fcmToken && fcmToken.expires > now + 60_000) return fcmToken.value;
  const account = serviceAccount(env), key = await privatePem(account.private_key, "RSA");
  const assertion = await jwt({ alg: "RS256", typ: "JWT" }, {
    iss: account.client_email, scope: "https://www.googleapis.com/auth/firebase.messaging",
    aud: account.token_uri ?? "https://oauth2.googleapis.com/token", iat: Math.floor(now / 1000), exp: Math.floor(now / 1000) + 3600,
  }, key, "RS256");
  const response = await web(account.token_uri ?? "https://oauth2.googleapis.com/token", {
    method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion }).toString(),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error("FCM token request failed");
  const body = await response.json() as { access_token?: unknown; expires_in?: unknown };
  if (typeof body.access_token !== "string") throw new Error("FCM token response invalid");
  fcmToken = { value: body.access_token, expires: now + (typeof body.expires_in === "number" ? body.expires_in : 3600) * 1000 };
  return body.access_token;
}

export async function sendFcm(device: Device, notice: Notice, env: Env, web: typeof fetch, now = Date.now()): Promise<Response> {
  const project = (env.FCM_PROJECT_ID ?? "").trim();
  if (!project) throw new Error("FCM is not configured");
  const token = await fcmAccessToken(env, web, now);
  return web(`https://fcm.googleapis.com/v1/projects/${encodeURIComponent(project)}/messages:send`, {
    method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ message: { token: device.endpoint, notification: { title: notice.title, body: notice.text }, data: { id: notice.id, kind: notice.kind, url: notice.url }, android: { priority: "HIGH" }, apns: { payload: { aps: { sound: "default" } } } } }),
    signal: AbortSignal.timeout(10_000),
  });
}

// Apple refuses a new token more than once in 20 minutes, and one older than an hour: keep each for 40 minutes.
let apnsToken: { of: string; made: number; value: Promise<string> } | null = null;
export function apnsAuthorization(env: Env, now = Date.now()): Promise<string> {
  const of = JSON.stringify([env.APNS_KEY_ID, env.APNS_TEAM_ID, env.APNS_PRIVATE_KEY]);
  if (apnsToken?.of === of && now >= apnsToken.made && now - apnsToken.made < 40 * 60_000) return apnsToken.value;
  const value = privatePem(env.APNS_PRIVATE_KEY ?? "", "ECDSA").then((key) => jwt({ alg: "ES256", kid: env.APNS_KEY_ID }, { iss: env.APNS_TEAM_ID, iat: Math.floor(now / 1000) }, key, "ES256"));
  apnsToken = { of, made: now, value };
  return value;
}
export async function sendApns(device: Device, notice: Notice, env: Env, web: typeof fetch, now = Date.now()): Promise<Response> {
  const configured = (env.APNS_HOST ?? "api.push.apple.com").trim();
  if (!/^[a-z0-9.-]+$/.test(configured)) throw new Error("Invalid APNs host");
  const headers: Record<string, string> = { authorization: `bearer ${await apnsAuthorization(env, now)}`, "apns-topic": env.APNS_TOPIC ?? "", "apns-push-type": "alert", "apns-priority": "10" };
  if (env.APNS_TOPIC) headers["apns-topic"] = env.APNS_TOPIC;
  else delete headers["apns-topic"];
  return web(`https://${configured}/3/device/${encodeURIComponent(device.endpoint)}`, {
    method: "POST", headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify({ aps: { alert: { title: notice.title, body: notice.text }, sound: "default" }, id: notice.id, kind: notice.kind, url: notice.url }),
    signal: AbortSignal.timeout(10_000),
  });
}

export function validateDevice(value: unknown): Device | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const row = value as Record<string, unknown>;
  const id = clean(row.id, 200), endpoint = clean(row.endpoint, 4_096);
  if (!id || !endpoint || (row.platform !== "web" && row.platform !== "fcm" && row.platform !== "apns")) return null;
  if (!row.keys || typeof row.keys !== "object" || Array.isArray(row.keys)) return null;
  const keys = row.keys as Record<string, unknown>;
  const p256dh = typeof keys.p256dh === "string" ? keys.p256dh : "", auth = typeof keys.auth === "string" ? keys.auth : "";
  if (row.platform === "web" && (!p256dh || !auth)) return null;
  return { id, platform: row.platform, endpoint, keys: { p256dh, auth } };
}

function restUrl(env: Env, query: string): string {
  const base = (env.SUPABASE_URL ?? "").trim().replace(/\/+$/, "");
  const url = new URL(base);
  if (url.protocol !== "https:" && url.protocol !== "http:") throw new Error("Invalid Supabase URL");
  return `${base}/rest/v1/push_deliveries?${query}`;
}
function restHeaders(env: Env): Record<string, string> {
  const key = (env.SUPABASE_SERVICE_ROLE_KEY ?? "").trim();
  return { apikey: key, Authorization: `Bearer ${key}` };
}
async function removeDevice(device: Device, env: Env, web: typeof fetch): Promise<boolean> {
  const response = await web(restUrl(env, `id=eq.${encodeURIComponent(device.id)}`), {
    method: "DELETE", headers: { ...restHeaders(env), Prefer: "return=minimal" }, signal: AbortSignal.timeout(10_000),
  });
  return response.ok;
}
async function deliver(device: Device, notice: Notice, payload: string, env: Env, web: typeof fetch, now: number): Promise<"sent" | "failed" | "deleted"> {
  try {
    const response = device.platform === "web" ? await sendWeb(device, payload, env, web, now)
      : device.platform === "fcm" ? await sendFcm(device, notice, env, web, now)
        : await sendApns(device, notice, env, web, now);
    if (response.status === 404 || response.status === 410) return await removeDevice(device, env, web) ? "deleted" : "failed";
    return response.ok ? "sent" : "failed";
  } catch { return "failed"; }
}
function say(status: number, body: object): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
}

export async function answer(req: Request, env: Env, web: typeof fetch = fetch, now = Date.now()): Promise<Response> {
  if (req.method !== "POST") return say(405, { wrong: "method" });
  if (missingEnv(env).length) return say(503, { wrong: "not set up" });
  if (!await secretsEqual(req.headers.get("x-webhook-secret") ?? "", env.PUSH_WEBHOOK_SECRET ?? "")) return say(401, { wrong: "secret" });
  const declared = Number(req.headers.get("content-length") ?? 0);
  if (declared > MAX_BODY) return say(413, { wrong: "too large" });
  let body: unknown;
  try {
    const text = await req.text();
    if (bytes(text).length > MAX_BODY) return say(413, { wrong: "too large" });
    body = JSON.parse(text);
  } catch { return say(400, { wrong: "payload" }); }
  const notice = validatePayload(body);
  if (!notice) return say(400, { wrong: "payload" });
  const payload = noticePayload(notice);
  if (bytes(payload).length > MAX_PAYLOAD) return say(400, { wrong: "payload too large" });

  let rows: unknown;
  try {
    const response = await web(restUrl(env, `notice_id=eq.${encodeURIComponent(notice.id)}&select=id,platform,endpoint,keys`), {
      headers: restHeaders(env), signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) return say(502, { wrong: "device service" });
    rows = await response.json();
  } catch { return say(502, { wrong: "device service" }); }
  if (!Array.isArray(rows)) return say(502, { wrong: "device service" });
  const devices = rows.map(validateDevice);
  const outcomes = await Promise.all(devices.map((device) => device ? deliver(device, notice, payload, env, web, now) : Promise.resolve("failed" as const)));
  const result: Result = { sent: 0, failed: 0, deleted: 0 };
  for (const outcome of outcomes) result[outcome]++;
  return say(200, result);
}
