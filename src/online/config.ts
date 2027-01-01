import { isPhone } from "../lib/where.ts";
import { wrongKey } from "./words.ts";

// Filled in from .env.local or your host's settings (ONLINE.md). Empty: the app keeps everything on the device, as before.
const env = (import.meta.env ?? {}) as Record<string, string | undefined>;
const url = (env.VITE_SUPABASE_URL ?? "").trim().replace(/\/+$/, ""), key = (env.VITE_SUPABASE_KEY ?? "").trim();
const isOn = (v: unknown) => ["1", "true", "yes", "on"].includes(String(v ?? "").trim().toLowerCase());
const UNSAFE_SCHEMES = new Set(["http", "https", "javascript", "data", "vbscript", "file"]);
const scheme = (v: unknown) => {
  const s = String(v ?? "").trim().toLowerCase().replace(/:\/.*$/, "").replace(/:$/, "");
  return /^[a-z][a-z0-9+.-]*$/.test(s) && !UNSAFE_SCHEMES.has(s) ? s : "";
};
export const providersFrom = (e: Record<string, unknown>) => ({
  google: isOn(e.VITE_AUTH_GOOGLE),
  apple: isOn(e.VITE_AUTH_APPLE),
  redirectScheme: scheme(e.VITE_AUTH_REDIRECT_SCHEME),
});
export const ONLINE = {
  url,
  key,
  form: (env.VITE_FORM_URL ?? "").trim(),
  pay: isPhone ? "" : (env.VITE_PAY_URL ?? "").trim(), // your payment server only answers your website
  ...providersFrom(env),
  pushPublicKey: (env.VITE_PUSH_PUBLIC_KEY ?? "").trim(),
};
export const hasAccounts = Boolean(url && key && !wrongKey(key));
export const authProviders = (o: { google?: boolean; apple?: boolean } = ONLINE): ("google" | "apple")[] => [
  ...(o.google ? ["google" as const] : []),
  ...(o.apple ? ["apple" as const] : []),
];
