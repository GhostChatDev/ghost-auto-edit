// What people read when something about their account isn't right: what happened, and what to do.
export type Entry = { email: string; password: string };
export function accountProblems(e: Partial<Entry>): Partial<Entry> {
  const p: Partial<Entry> = {};
  if (e.email !== undefined && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e.email.trim())) p.email = "Write your full email, like sam@example.com.";
  if (e.password !== undefined && e.password.length < 8) p.password = "Use at least 8 characters. Three words you remember work well.";
  return p;
}
const WHY: Record<string, string> = {
  invalid_credentials: "That email and password don't go together. Try again, or press “Forgot password”.",
  email_not_confirmed: "Open the email we sent you and press the link first. Then sign in.",
  user_already_exists: "There is already an account with this email. Sign in instead.",
  email_exists: "There is already an account with this email. Sign in instead.",
  weak_password: "That password is too easy to guess. Make it longer.",
  same_password: "That is the password you had. Choose another one.",
  email_address_invalid: "This email address isn't accepted. Check it, or use another one.",
  otp_expired: "This link is too old or was used already. Press “Forgot password” to get a new one.",
  signup_disabled: "New accounts are closed at the moment.",
  over_email_send_rate_limit: "Too many emails were sent. Wait an hour and try again.",
  over_request_rate_limit: "Too many tries. Wait a few minutes and try again.",
  email_address_not_authorized: "The email couldn't be sent. The owner of this app still has to set up its email (ONLINE.md, step 5).",
  offline: "There's no connection. Check it and try again.",
  half_deleted: "Your account is still here, but some of its photos may already be deleted. Press “Delete my account” again to finish.",
  P0002: "There is no room with this code. Ask for the invite again.",
  banned: "You can't join this room.",
  PT429: "That's too many in one minute. Wait a little and try again.",
  no_message: "That message is no longer there.",
  PGRST205: "Chat isn't set up yet. The owner of this app still has to run supabase/chat.sql and supabase/chat-safety.sql (ONLINE.md).",
  unsaved: "Not everything is saved to your account yet, so nothing was removed. Check your connection and try again.",
  auth_cancelled: "Sign-in was cancelled. You are still signed out.",
  access_denied: "Sign-in was cancelled or refused. Try again when you're ready.",
  provider_disabled: "That sign-in button isn't turned on in Supabase yet (ONLINE.md).",
  validation_failed: "Sign-in couldn't start. Check the provider settings in Supabase (ONLINE.md).",
  identity_already_exists: "That Google or Apple account is already connected to another account here. Sign in with that one instead.",
  email_conflict: "An account with this email already exists. Sign in with your email and password first, or confirm your email to link accounts.",
  bad_oauth_callback: "The sign-in link didn't work. Try signing in again.",
  bad_oauth_state: "This sign-in link expired or came from another window. Try signing in again.",
  oauth_failed: "Sign-in with that provider didn't finish. Try again in a minute.",
  phone_redirect_missing: "Phone sign-in needs VITE_AUTH_REDIRECT_SCHEME set so the app can reopen (ONLINE.md).",
  phone_plugin_missing: "Phone sign-in needs the Capacitor App plugin installed. Run npm run phone again (ONLINE.md).",
};
export const sayWhy = (code: string) => WHY[code] ?? "Something went wrong and nothing was changed. Try again in a minute.";

// A link from a sign-in or password email, working or too old: a website sends it to the admin page, which explains.
export const fromEmail = (hash: string) => /[#&](access_token|error_code)=/.test(hash);

// Reads an OAuth/email error or cancellation from a callback URL (hash or query string). Empty string means no error.
export function callbackError(href: string): string {
  let u: URL;
  try { u = new URL(href); } catch { return ""; }
  const hash = new URLSearchParams(u.hash.replace(/^#/, ""));
  const q = u.searchParams;
  const code = (hash.get("error_code") || q.get("error_code") || "").trim();
  const err = (hash.get("error") || q.get("error") || "").trim();
  const desc = (hash.get("error_description") || q.get("error_description") || "").trim();
  if (!code && !err && !desc) return "";
  if (code === "otp_expired") return "otp_expired";
  if (err === "access_denied" || /cancel/i.test(desc)) return "auth_cancelled";
  if (/email.*(exists|conflict|not verified|unverified)/i.test(`${code} ${desc}`)) return "email_conflict";
  if (/identity.*already|already.*linked|different.*user/i.test(`${code} ${desc}`)) return "identity_already_exists";
  if (code && WHY[code]) return code;
  if (err && WHY[err]) return err;
  return "oauth_failed";
}

// Everything in a website can be read by its visitors: only the public key may be in it. "" means it is fine.
export function wrongKey(key: string): string {
  let role = "";
  try {
    role = String(JSON.parse(atob((key.split(".")[1] ?? "").replace(/-/g, "+").replace(/_/g, "/"))).role ?? "");
  } catch { /* not that kind of key */ }
  return key.startsWith("sb_secret_") || role === "service_role" ? "VITE_SUPABASE_KEY holds a secret key. Everyone who visits could read it and open your whole database. Use the publishable key (sb_publishable_...), and make a new secret key if this one was ever online." : "";
}
