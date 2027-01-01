import { callbackError } from "./words.ts";

export type Provider = "google" | "apple";

export type AuthCallback =
  | { kind: "none" }
  | { kind: "error"; code: string }
  | { kind: "tokens"; access_token: string; refresh_token: string }
  | { kind: "code"; code: string };

const SAFE_URL = /^https:\/\//i;
const cleanScheme = (s: string) => s.trim().toLowerCase().replace(/:\/.*$/, "").replace(/:$/, "");

type Traded = { data: { session: { access_token: string; refresh_token: string } | null }; error: { code?: string; message?: string } | null };

// The phone's sign-in client only borrows the session. Signing it out would end that same session on the server
// (the app would be signed out too), so its saved copy is just forgotten.
export async function moveSession(
  code: string,
  from: { exchangeCodeForSession(code: string): Promise<Traded> },
  to: { setSession(s: { access_token: string; refresh_token: string }): Promise<{ error: Traded["error"] }> },
  forget: () => void,
): Promise<void> {
  const fail = (e: Traded["error"]) => new Error(e?.code || "bad_oauth_callback");
  const traded = await from.exchangeCodeForSession(code), session = traded.data.session;
  if (traded.error || !session) throw fail(traded.error);
  const kept = await to.setSession({ access_token: session.access_token, refresh_token: session.refresh_token });
  forget();
  if (kept.error) throw fail(kept.error);
}

export function providerLabel(provider: Provider): string {
  return provider === "google" ? "Continue with Google" : "Continue with Apple";
}

export function isAuthCallbackUrl(href: string, phoneScheme = ""): boolean {
  const s = cleanScheme(phoneScheme);
  if (s) {
    const low = href.toLowerCase();
    const base = `${s}://auth-callback`;
    if (low === base || low.startsWith(`${base}?`) || low.startsWith(`${base}#`) || low.startsWith(`${base}/`)) return true;
  }
  return Boolean(callbackError(href)) || /[?&#](access_token|refresh_token|code)=/.test(href);
}

export function parseAuthCallback(href: string): AuthCallback {
  const err = callbackError(href);
  if (err) return { kind: "error", code: err };
  let u: URL;
  try { u = new URL(href); } catch { return { kind: "none" }; }
  const hash = new URLSearchParams(u.hash.replace(/^#/, ""));
  const access_token = (hash.get("access_token") ?? "").trim();
  const refresh_token = (hash.get("refresh_token") ?? "").trim();
  if (access_token && refresh_token) return { kind: "tokens", access_token, refresh_token };
  const code = (u.searchParams.get("code") ?? "").trim();
  if (code) return { kind: "code", code };
  return { kind: "none" };
}

export function oauthErrorCode(err: { code?: string; name?: string; message?: string }): string {
  const raw = `${err.code ?? ""} ${err.message ?? ""}`;
  if (err.name === "AuthRetryableFetchError" || /fetch|network|load failed/i.test(err.message ?? "")) return "offline";
  if (/provider.*(not enabled|disabled)/i.test(raw)) return "provider_disabled";
  if (/cancel|access_denied/i.test(raw)) return "auth_cancelled";
  if (/email.*(exists|conflict|not verified|unverified)/i.test(raw)) return "email_conflict";
  if (/identity.*already|already.*linked|different.*user/i.test(raw)) return "identity_already_exists";
  return err.code || "oauth_failed";
}

// Checks Supabase's public /auth/v1/settings so a disabled provider shows a plain message before redirecting away.
export async function checkProviderEnabled(
  provider: Provider,
  url: string,
  key: string,
  fetchFn: typeof fetch = fetch,
): Promise<boolean | null> {
  if (!url || !key) return null;
  try {
    const r = await fetchFn(`${url.replace(/\/+$/, "")}/auth/v1/settings`, { headers: { apikey: key }, signal: AbortSignal.timeout(8_000) });
    if (!r.ok) return null;
    const body = (await r.json().catch(() => null)) as { external?: Record<string, unknown> } | null;
    const enabled = body?.external?.[provider];
    return typeof enabled === "boolean" ? enabled : null;
  } catch {
    return null;
  }
}

// Checks that a phone OAuth callback matches an active sign-in attempt started by this app.
const PENDING_TTL_MS = 10 * 60_000;
export const PENDING_KEY = "account:oauth-pending";
export type PendingAuth = { provider: Provider; startedAt: number };
export function hasPendingAuth(raw: string | null, now = Date.now()): boolean {
  if (!raw) return false;
  try {
    const p = JSON.parse(raw) as Partial<PendingAuth>;
    return (p.provider === "google" || p.provider === "apple") && typeof p.startedAt === "number" && now - p.startedAt >= 0 && now - p.startedAt <= PENDING_TTL_MS;
  } catch {
    return false;
  }
}

export async function startOAuth({
  provider,
  phone,
  scheme,
  hasAppPlugin = true,
  redirectTo,
  isEnabled,
  authorize,
  openUrl,
  markPending,
}: {
  provider: Provider;
  phone: boolean;
  scheme: string;
  hasAppPlugin?: boolean;
  redirectTo: string;
  isEnabled?: () => Promise<boolean | null>;
  authorize: (p: Provider, opts: { redirectTo: string; skipBrowserRedirect: boolean }) => Promise<{ url?: string | null; error?: { code?: string; name?: string; message?: string } | null }>;
  openUrl: (url: string) => Promise<void>;
  markPending?: (pending: PendingAuth) => void;
}): Promise<void> {
  if (phone && !cleanScheme(scheme)) throw new Error("phone_redirect_missing");
  if (phone && !hasAppPlugin) throw new Error("phone_plugin_missing");
  if (isEnabled && (await isEnabled()) === false) throw new Error("provider_disabled");
  const r = await authorize(provider, { redirectTo, skipBrowserRedirect: phone });
  if (r.error) throw new Error(oauthErrorCode(r.error));
  if (!phone) return;
  if (!r.url || !SAFE_URL.test(r.url)) throw new Error("oauth_failed");
  markPending?.({ provider, startedAt: Date.now() });
  await openUrl(r.url);
}

// Exchanges a phone OAuth callback using PKCE code only (rejects raw access/refresh token URLs and unsolicited callbacks).
export async function finishOAuth({
  href,
  pending,
  exchangeCode,
  clearPending,
}: {
  href: string;
  pending: boolean;
  exchangeCode: (code: string) => Promise<void>;
  clearPending?: () => void;
}): Promise<void> {
  const parsed = parseAuthCallback(href);
  if (parsed.kind === "error") { clearPending?.(); throw new Error(parsed.code); }
  if (!pending) throw new Error("bad_oauth_state");
  clearPending?.();
  if (parsed.kind === "code") return exchangeCode(parsed.code);
  throw new Error("bad_oauth_callback");
}

// Returns "auth_cancelled" when a person closes the phone sign-in browser tab before the callback arrives.
export function cancelPendingAuth(raw: string | null, clearPending?: () => void, now = Date.now()): string {
  if (!hasPendingAuth(raw, now)) return "";
  clearPending?.();
  return "auth_cancelled";
}

// Removes OAuth error params from the address bar while keeping valid hash routes (like #/admin).
export function stripAuthErrorUrl(href: string): string {
  try {
    const u = new URL(href);
    for (const k of ["error", "error_code", "error_description"]) u.searchParams.delete(k);
    const keepHash = u.hash.startsWith("#/") ? u.hash : "";
    return `${u.pathname}${u.search}${keepHash}`;
  } catch {
    return "/";
  }
}
