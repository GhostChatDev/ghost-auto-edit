// Part 3: Google and Apple sign-in config flags, error wording, web/phone redirects, and same-email data preservation.
import { test } from "node:test";
import assert from "node:assert/strict";
import { authProviders, providersFrom } from "../src/online/config.ts";
import { cancelPendingAuth, checkProviderEnabled, finishOAuth, hasPendingAuth, isAuthCallbackUrl, oauthErrorCode, parseAuthCallback, providerLabel, startOAuth, stripAuthErrorUrl, type PendingAuth } from "../src/online/oauth.ts";
import { callbackError, sayWhy } from "../src/online/words.ts";
import { authRedirect } from "../src/lib/where.ts";
import { sync, type Saves } from "../src/online/sync.ts";
import { manifestUrlScheme, plistUrlScheme } from "../scripts/phone.ts";

test("providers stay hidden by default and appear only when switched on", () => {
  assert.deepEqual(providersFrom({}), { google: false, apple: false, redirectScheme: "" });
  assert.deepEqual(authProviders(providersFrom({})), []);
  assert.deepEqual(authProviders(providersFrom({ VITE_AUTH_GOOGLE: "false", VITE_AUTH_APPLE: "0" })), []);
  assert.deepEqual(authProviders(providersFrom({ VITE_AUTH_GOOGLE: "true" })), ["google"]);
  assert.deepEqual(authProviders(providersFrom({ VITE_AUTH_APPLE: "1" })), ["apple"]);
  assert.deepEqual(authProviders(providersFrom({ VITE_AUTH_GOOGLE: "yes", VITE_AUTH_APPLE: "ON", VITE_AUTH_REDIRECT_SCHEME: "Com.MyApp.Lists://" })), ["google", "apple"]);
  assert.equal(providersFrom({ VITE_AUTH_REDIRECT_SCHEME: "Com.MyApp.Lists://" }).redirectScheme, "com.myapp.lists");
  assert.equal(providersFrom({ VITE_AUTH_REDIRECT_SCHEME: "javascript:alert(1)" }).redirectScheme, "");
  assert.equal(providersFrom({ VITE_AUTH_REDIRECT_SCHEME: "https://evil.example" }).redirectScheme, "");
  assert.equal(providersFrom({ VITE_AUTH_REDIRECT_SCHEME: "123bad" }).redirectScheme, "");
  assert.equal(providerLabel("google"), "Continue with Google");
  assert.equal(providerLabel("apple"), "Continue with Apple");
});

test("phone redirect uses a custom URL scheme; web falls back cleanly", () => {
  assert.equal(authRedirect(true, "com.kim.lists"), "com.kim.lists://auth-callback");
  assert.equal(authRedirect(true, "COM.KIM.LISTS://"), "com.kim.lists://auth-callback");
  assert.equal(isAuthCallbackUrl("com.kim.lists://auth-callback#access_token=a&refresh_token=b", "com.kim.lists"), true);
  assert.equal(isAuthCallbackUrl("com.kim.lists://auth-callback?code=c1", "com.kim.lists"), true);
  assert.equal(isAuthCallbackUrl("com.kim.lists://auth-callback-evil/x", "com.kim.lists"), false);
  assert.equal(isAuthCallbackUrl("https://evil.example/other", "com.kim.lists"), false);
  assert.equal(isAuthCallbackUrl("https://app.example/?error=access_denied"), true);
  assert.equal(stripAuthErrorUrl("https://app.example/?error=access_denied&keep=1#access_token=x"), "/?keep=1");
  assert.equal(stripAuthErrorUrl("https://app.example/?error=access_denied#/admin"), "/#/admin");
});

test("error wording covers cancellation, disabled providers, conflicts, and expired links", () => {
  assert.equal(callbackError("https://app.example/#error=access_denied&error_description=User+cancelled"), "auth_cancelled");
  assert.equal(callbackError("https://app.example/?error_code=otp_expired"), "otp_expired");
  assert.equal(callbackError("https://app.example/#error=server_error&error_description=Identity+is+already+linked+to+another+user"), "identity_already_exists");
  assert.equal(callbackError("https://app.example/#error=server_error&error_description=Email+already+exists+for+unverified+account"), "email_conflict");
  assert.equal(callbackError("https://app.example/#error=unknown_thing"), "oauth_failed");
  assert.equal(callbackError("https://app.example/"), "");
  assert.equal(oauthErrorCode({ message: "Unsupported provider: provider is not enabled" }), "provider_disabled");
  assert.equal(oauthErrorCode({ name: "AuthRetryableFetchError", message: "fetch failed" }), "offline");
  for (const code of ["auth_cancelled", "access_denied", "provider_disabled", "identity_already_exists", "email_conflict", "bad_oauth_callback", "bad_oauth_state", "oauth_failed", "phone_redirect_missing", "phone_plugin_missing"]) {
    assert.match(sayWhy(code), /\.$/);
  }
});

test("provider preflight reads Supabase /auth/v1/settings and reports disabled providers plainly", async () => {
  const fakeFetch = (body: unknown, ok = true) => (async () => ({ ok, json: async () => body })) as unknown as typeof fetch;
  assert.equal(await checkProviderEnabled("google", "https://p.supabase.co", "pk", fakeFetch({ external: { google: false, apple: true } })), false);
  assert.equal(await checkProviderEnabled("apple", "https://p.supabase.co", "pk", fakeFetch({ external: { google: false, apple: true } })), true);
  assert.equal(await checkProviderEnabled("google", "https://p.supabase.co", "pk", fakeFetch({}, false)), null);
  assert.equal(await checkProviderEnabled("google", "https://p.supabase.co", "pk", (async () => { throw new Error("down"); }) as unknown as typeof fetch), null);
  assert.equal(await checkProviderEnabled("google", "", "pk"), null);
});

test("web and phone OAuth start/finish work with stand-ins and fail cleanly on cancel, missing plugin, or unsolicited callback", async () => {
  const opened: string[] = [];
  const openUrl = async (u: string) => { opened.push(u); };
  let webOpts: { redirectTo: string; skipBrowserRedirect: boolean } | null = null;
  const pending: { value: PendingAuth | null } = { value: null };
  await startOAuth({
    provider: "google",
    phone: false,
    scheme: "",
    redirectTo: "https://app.example/",
    authorize: async (_p, opts) => ((webOpts = opts), { url: "https://auth.example/google" }),
    openUrl,
  });
  assert.deepEqual(webOpts, { redirectTo: "https://app.example/", skipBrowserRedirect: false });
  assert.deepEqual(opened, []);

  await startOAuth({
    provider: "apple",
    phone: true,
    scheme: "com.kim.lists",
    hasAppPlugin: true,
    redirectTo: "com.kim.lists://auth-callback",
    isEnabled: async () => true,
    authorize: async () => ({ url: "https://auth.example/apple" }),
    markPending: (p) => { pending.value = p; },
    openUrl,
  });
  assert.deepEqual(opened, ["https://auth.example/apple"]);
  assert.equal(pending.value?.provider, "apple");

  await assert.rejects(
    startOAuth({
      provider: "google",
      phone: true,
      scheme: "com.kim.lists",
      hasAppPlugin: false,
      redirectTo: "com.kim.lists://auth-callback",
      authorize: async () => ({ url: "https://auth.example/google" }),
      openUrl,
    }),
    /phone_plugin_missing/,
  );
  await assert.rejects(
    startOAuth({
      provider: "google",
      phone: false,
      scheme: "",
      redirectTo: "https://app.example/",
      isEnabled: async () => false,
      authorize: async () => ({ url: "https://auth.example/google" }),
      openUrl,
    }),
    /provider_disabled/,
  );

  await assert.rejects(
    startOAuth({
      provider: "google",
      phone: true,
      scheme: "",
      redirectTo: "https://app.example/",
      authorize: async () => ({ url: "https://auth.example/google" }),
      openUrl,
    }),
    /phone_redirect_missing/,
  );
  await assert.rejects(
    startOAuth({
      provider: "google",
      phone: true,
      scheme: "com.kim.lists",
      redirectTo: "com.kim.lists://auth-callback",
      authorize: async () => ({ url: "javascript:alert(1)" }),
      openUrl,
    }),
    /oauth_failed/,
  );
  await assert.rejects(
    startOAuth({
      provider: "apple",
      phone: false,
      scheme: "",
      redirectTo: "https://app.example/",
      authorize: async () => ({ error: { message: "User cancelled" } }),
      openUrl: async () => undefined,
    }),
    /auth_cancelled/,
  );

  assert.deepEqual(parseAuthCallback("com.kim.lists://auth-callback#access_token=t1&refresh_token=r1"), { kind: "tokens", access_token: "t1", refresh_token: "r1" });
  assert.deepEqual(parseAuthCallback("com.kim.lists://auth-callback?code=c1"), { kind: "code", code: "c1" });
  assert.deepEqual(parseAuthCallback("https://app.example/"), { kind: "none" });

  assert.equal(hasPendingAuth(JSON.stringify({ provider: "google", startedAt: 1000 }), 1000 + 60_000), true);
  assert.equal(hasPendingAuth(JSON.stringify({ provider: "google", startedAt: 1000 }), 1000 + 11 * 60_000), false);
  assert.equal(hasPendingAuth(JSON.stringify({ provider: "other", startedAt: 1000 }), 1000), false);
  assert.equal(hasPendingAuth("not-json"), false);
  assert.equal(hasPendingAuth(null), false);

  // Closing the phone sign-in browser tab cancels the pending attempt and clears state.
  let cancelCleared = 0;
  assert.equal(cancelPendingAuth(JSON.stringify({ provider: "google", startedAt: 1000 }), () => { cancelCleared++; }, 1000 + 5_000), "auth_cancelled");
  assert.equal(cancelCleared, 1);
  assert.equal(cancelPendingAuth(null, () => { cancelCleared++; }, 1000 + 5_000), "");
  assert.equal(cancelCleared, 1);
  assert.equal(cancelPendingAuth(JSON.stringify({ provider: "google", startedAt: 1000 }), () => { cancelCleared++; }, 1000 + 11 * 60_000), "");
  assert.equal(cancelCleared, 1);

  let gotCode = "";
  let cleared = 0;
  // Unsolicited callback without an active in-app sign-in is rejected (prevents session injection).
  await assert.rejects(
    finishOAuth({
      href: "com.kim.lists://auth-callback?code=c1",
      pending: false,
      exchangeCode: async (c) => { gotCode = c; },
      clearPending: () => { cleared++; },
    }),
    /bad_oauth_state/,
  );
  assert.equal(gotCode, "");

  // Raw access/refresh token fragments on phone callbacks are rejected (PKCE code exchange only).
  await assert.rejects(
    finishOAuth({
      href: "com.kim.lists://auth-callback#access_token=t1&refresh_token=r1",
      pending: true,
      exchangeCode: async (c) => { gotCode = c; },
      clearPending: () => { cleared++; },
    }),
    /bad_oauth_callback/,
  );
  assert.equal(cleared, 1);

  await finishOAuth({
    href: "com.kim.lists://auth-callback?code=c1",
    pending: true,
    exchangeCode: async (c) => { gotCode = c; },
    clearPending: () => { cleared++; },
  });
  assert.equal(gotCode, "c1");
  assert.equal(cleared, 2);

  await assert.rejects(
    finishOAuth({ href: "com.kim.lists://auth-callback#error=access_denied", pending: true, exchangeCode: async () => undefined, clearPending: () => { cleared++; } }),
    /auth_cancelled/,
  );
  assert.equal(cleared, 3);
  await assert.rejects(
    finishOAuth({ href: "https://app.example/", pending: true, exchangeCode: async () => undefined }),
    /bad_oauth_callback/,
  );
});

test("account sync isolates different user ids and keeps saved data on the same id", async () => {
  // Note: real cross-provider identity linking happens inside Supabase Auth (documented in ONLINE.md)
  // and cannot be proven without a live Supabase project (Part 6).
  // Here we verify the client sync contract: if the provider returns the same user id, saved data stays intact;
  // if the provider returns a different user id (e.g. Apple Hide My Email), data is kept separate and never overwritten.
  const m = new Map<string, string>();
  const box = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
  const rows = new Map<string, { data: unknown; rev: number }>();
  const savesFor = (who: string): Saves => ({
    get: async () => structuredClone(rows.get(who) ?? null),
    add: async (_app, data) => (rows.has(who) ? false : (rows.set(who, { data, rev: 1 }), true)),
    set: async (_app, data, rev) => (rows.get(who)?.rev === rev ? (rows.set(who, { data, rev: rev + 1 }), true) : false),
  });
  const revive = (raw: unknown) => (Array.isArray(raw) ? raw : []);
  box.setItem("lists", JSON.stringify([{ id: "item-1", text: "Milk" }]));
  await sync({ box, key: "lists", who: "user-1", saves: savesFor("user-1"), revive });
  await sync({ box, key: "lists", who: "user-1", saves: savesFor("user-1"), revive });
  assert.deepEqual(JSON.parse(box.getItem("lists")!), [{ id: "item-1", text: "Milk" }]);
  assert.deepEqual(rows.get("user-1")?.data, [{ id: "item-1", text: "Milk" }]);
  // Different user id (e.g. Apple private relay) never sees or overwrites user-1's data.
  await sync({ box, key: "lists", who: "user-relay", saves: savesFor("user-relay"), revive });
  assert.equal(box.getItem("lists"), null);
  assert.equal(rows.get("user-relay"), undefined);
  assert.deepEqual(rows.get("user-1")?.data, [{ id: "item-1", text: "Milk" }]);
});

test("phone setup registers the custom URL scheme in iOS Info.plist and AndroidManifest.xml once", () => {
  const basePlist = "<plist version=\"1.0\">\n<dict>\n\t<key>A</key>\n\t<string>b</string>\n</dict>\n</plist>\n";
  const withIos = plistUrlScheme(basePlist, "COM.KIM.LISTS://");
  assert.match(withIos, /<key>CFBundleURLTypes<\/key>/);
  assert.match(withIos, /<string>com\.kim\.lists<\/string>/);
  assert.equal(plistUrlScheme(withIos, "com.kim.lists"), withIos);

  const baseManifest = "<manifest>\n    <application>\n        <activity android:name=\".MainActivity\">\n        </activity>\n    </application>\n</manifest>\n";
  const withAndroid = manifestUrlScheme(baseManifest, "com.kim.lists");
  assert.match(withAndroid, /android:scheme="com\.kim\.lists"/);
  assert.match(withAndroid, /android:host="auth-callback"/);
  assert.equal(manifestUrlScheme(withAndroid, "com.kim.lists"), withAndroid);
});
