// npm run online : are accounts, saved data and forms connected and safe? Asks your service; sends and changes nothing.
import { loadEnv } from "vite";
import { wrongKey } from "../src/online/words.ts";

const env = loadEnv("production", process.cwd(), "VITE_");
const url = (env.VITE_SUPABASE_URL ?? "").trim().replace(/\/+$/, ""), key = (env.VITE_SUPABASE_KEY ?? "").trim(), form = (env.VITE_FORM_URL ?? "").trim();
let bad = 0;
const say = (ok: boolean, text: string, fix = "") => { if (!ok) bad++; console.log(`${ok ? "OK     " : "WRONG  "}  ${text}${ok || !fix ? "" : `\n         Fix: ${fix}`}`); };
const ask = async (path: string) => {
  const r = await fetch(url + path, { headers: { apikey: key }, signal: AbortSignal.timeout(15_000) });
  return { status: r.status, body: (await r.json().catch(() => ({}))) as { code?: string; mailer_autoconfirm?: boolean; disable_signup?: boolean } };
};

if (!url && !key && !form) {
  console.log("Nothing is connected yet: apps save on the device, and contact forms open the visitor's email app.\nTo connect accounts, saved data and forms: ONLINE.md");
  process.exit(0);
}
if (form) say(/^https:\/\//.test(form), "The form service has a safe address (not tested: that would send a letter)", "VITE_FORM_URL must start with https://");
if (url || key) {
  say(/^(https:\/\/[^/]+|http:\/\/(localhost|127\.0\.0\.1)(:\d+)?)$/.test(url), "VITE_SUPABASE_URL is filled in", "Copy the project's address, like https://abc.supabase.co");
  say(Boolean(key) && !wrongKey(key), "VITE_SUPABASE_KEY is a public key", wrongKey(key) || "Copy the publishable key: Settings, API Keys");
  if (!bad) try {
    const auth = await ask("/auth/v1/settings");
    say(auth.status === 200, "The service answers and knows this key", "Check the address and the key. A free project that slept for a while must be woken up at supabase.com");
    if (auth.status === 200) {
      for (const t of ["saves", "letters"]) {
        const r = await ask(`/rest/v1/${t}?select=*&limit=1`);
        const missing = r.status === 404 || r.body.code === "PGRST205" || r.body.code === "42P01";
        say(r.status === 401 || r.status === 403, `Strangers can't read "${t}"`, missing ? "The table isn't there: run supabase/setup.sql in the SQL Editor" : r.status === 200 ? "Strangers may read this table. Run supabase/setup.sql again before anyone uses it" : `The service answered ${r.status}. Try again in a minute`);
      }
      if (auth.body.disable_signup) console.log("NOTE     New accounts are closed (Authentication, Sign In / Providers).");
      console.log(auth.body.mailer_autoconfirm ? "NOTE     People get in without confirming their email." : "NOTE     People must confirm their email. For real visitors, set up your own email sender (ONLINE.md, step 5).");
    }
  } catch {
    say(false, "The service answers", "Check your connection and VITE_SUPABASE_URL");
  }
}
console.log(bad ? "\nNot ready yet." : "\nReady. Not checked: emails arriving, and signing in. Do that once yourself.");
process.exit(bad ? 1 : 0);
