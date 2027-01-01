# Accounts, data online and forms

Off until you connect it. Then:

- **Apps get accounts:** make an account, sign in, forgot password, change name or password, sign out, delete my account.
- **What people make is on all their devices.** The app still works without a connection and catches up later. When two devices both changed something, both changes are kept.
- **Contact forms really send.** What visitors write lands in a table only you can read.

It uses [Supabase](https://supabase.com), which holds the accounts and the data. Look at its [prices and limits](https://supabase.com/pricing) before you launch. Want to see the screens first? Open `/#/kit/online`.

## Connect it
**1. Make a project** at supabase.com.

**2. Make the tables.** Open **SQL Editor**, paste everything from [supabase/setup.sql](supabase/setup.sql), press **Run**. It also sets who may read what.

**3. Fill in two settings.** Copy `.env.example` to `.env.local` and fill in:

| Name | Where to find it |
|---|---|
| `VITE_SUPABASE_URL` | The project's address, like `https://abc.supabase.co`: press **Connect** in your project |
| `VITE_SUPABASE_KEY` | The **publishable** key (`sb_publishable_...`): Settings, **API Keys** |

Visitors can read both, and that is fine: the rules from step 2 protect the data. The **secret** key (`sb_secret_...`) must never be here. The kit stops if it finds one.

**4. Say where links in emails go.** In **Authentication**, **URL Configuration**, set your website's address as Site URL, and add `http://localhost:5173/` and your real address to Redirect URLs.

**5. Set up email before real people use it.** Supabase's own sender only writes to the people in your team, and only a few times an hour. Connect your own email service: [how](https://supabase.com/docs/guides/auth/auth-smtp).

**6. Check it.** Start `npm run dev` again, then:

```bash
npm run online
```

It says what is missing and whether strangers can read anything. Then try it yourself once: make an account, sign in on your phone, send a form.

**7. Going live:** put the same settings in your host (Vercel, Netlify...) and build again.

## Reading what visitors send
In Supabase: **Table Editor**, `letters`. You don't get an email for each one. Want that? Use a form service instead: put its address in `VITE_FORM_URL`. It gets `about`, `name`, `email` and `message` as JSON. Contact forms then go there, and accounts keep working as they were. You need nothing else for a website with only a form.

Anyone can send a form, so machines can too. A hidden field stops the simple ones. If you get a lot of junk, use a form service with its own protection.

## In your own app
```tsx
import { useSaved } from "#src/online/account.ts";
const { value, set, saved } = useSaved("my-app:v1", revive);
```

Give each thing in a list its own `id` (`newId()`), so two devices can be brought together. `AppShell` already has the account screens. Without it, put `<Account />` once in your app and call `openAccount()` from a button. For small settings that belong to one device, use `useStored`.

One person's things: up to 2 MB of text for each app. Pictures and files don't belong in it.

Another service? Only `src/online/service.ts` knows about Supabase: write the same functions for yours.

## Chat between people
For the `chat` template. Do steps 1 to 6 first. Then in **SQL Editor** paste and **Run** these in order: [supabase/chat.sql](supabase/chat.sql), [supabase/admin.sql](supabase/admin.sql), then [supabase/chat-safety.sql](supabase/chat-safety.sql). Each file is safe to run again, but if you ever run `chat.sql` again, run `chat-safety.sql` again right after it (otherwise `chat.sql` restores the old room rules without blocking, bans or owners). Rooms created before `chat-safety.sql` start with no owner so nobody is promoted by surprise; to assign one, run `update public.rooms set owner = '<user-id>' where id = '<room-id>';` in SQL Editor.

Someone makes a room and sends its invite; only people with the invite can read it. New words show within about four seconds while the app is open. Messages while the app is closed need the push setup below. With or without it, `chat-safety.sql` lets one person send at most 30 messages a minute. When the last person leaves, the room and everything in it is deleted.

The person who made a room runs it; if they leave or delete their account, the earliest remaining member takes over. Inside a room, anyone can block a person (hiding words both ways) or report a message with a reason; admins read reports on `/#/admin` under **Reports** and can remove the message or remove the person from that room. The room owner can remove and keep someone out, or make a new invite code so the old one stops working.

This was tested against a local Postgres stand-in, **not** yet with a real Supabase project or real strangers. For a family or a team that's fine; test it with a real project and your own moderation habits before opening it to strangers.

## Push messages while the app is closed
Off until connected. Signed-in people choose chat and booking messages separately under **Settings → Messages while you're away**; turning both off, or signing out, removes this device's registration. Tapping a chat message opens its room. Chat notices never go to the sender, someone who left the room, or either side of a block. Bookings are made by the owner in the app (customers can't book themselves), so a booking notice goes only to that signed-in owner's devices. It shows the time in the time zone of the device that made the booking, summer time included.

**On an iPhone or iPad, the website can only get messages from the Home Screen:** open it in Safari, press **Share**, then **Add to Home Screen**, open it from the new icon and switch the messages on there (iOS 16.4 or later).

A chat message whose room is open on screen shows no notice (Safari gets a silent one that closes at once). One person can send 30 chat messages and 10 booking notices a minute; after that the app asks them to wait. A waiting notice is removed with its message, room or sender. A notice is kept for at most a day: `push.sql` switches on Supabase's `pg_cron` and removes old ones every hour. If running it stops with "pg_cron is needed", turn on `pg_cron` under **Database → Extensions** and run `push.sql` again. A waiting chat notice is also not sent to someone who has since left the room or blocked the sender. Until `VITE_PUSH_PUBLIC_KEY` is filled in, nobody is offered push messages and no booking notice is sent. Web messages go only to Google's, Mozilla's, Apple's and Microsoft's push services.

1. **Make the tables and triggers.** In SQL Editor run [supabase/setup.sql](supabase/setup.sql), [supabase/push.sql](supabase/push.sql), [supabase/chat.sql](supabase/chat.sql), [supabase/admin.sql](supabase/admin.sql), [supabase/chat-safety.sql](supabase/chat-safety.sql), then [supabase/chat-push.sql](supabase/chat-push.sql). Run the last two again after running chat.sql again.
2. **Make a Web Push key pair.** Generate VAPID keys with your usual Web Push tool. Put only the public key in `VITE_PUSH_PUBLIC_KEY` in `.env.local` and your host. The private key belongs only in the Edge Function settings. A website also needs HTTPS (localhost works for development) and a browser that supports service workers and push.
3. **Deploy the sender.** Deploy `supabase/functions/push` with JWT verification off: the function instead requires the `x-webhook-secret` header and compares it with `PUSH_WEBHOOK_SECRET`. Supabase supplies `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` to the function. Keep the service-role key out of `.env.local` and this repository.
4. **Fill in the function's secrets.** `PUSH_WEBHOOK_SECRET` is a new random value shared only with the database webhook. Browser push needs `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, and `VAPID_SUBJECT` (your `mailto:` contact address). Android also needs `FCM_PROJECT_ID` and `FCM_SERVICE_ACCOUNT_JSON` (the complete Firebase service-account JSON). iPhone also needs `APNS_KEY_ID`, `APNS_TEAM_ID`, `APNS_PRIVATE_KEY`, and `APNS_TOPIC` (your app id); `APNS_HOST` can select Apple's sandbox while testing. Never put these in `VITE_` settings.
5. **Connect the database trigger.** Enable Supabase's `pg_net` extension. Then in the dashboard's **Vault** add two secrets: `push_webhook_url` (your deployed function's address) and `push_webhook_secret` (the same random value as `PUSH_WEBHOOK_SECRET`). The trigger in `push.sql` reads both and calls the function. Until both are there, nothing is sent and chat and bookings work as before. Don't write their values into SQL files or the repository.
6. **Phone apps.** `VITE_PUSH_PUBLIC_KEY` from step 2 is also what switches the choices on in a phone app: finish this step before you ship with it, because an Android app without its Firebase file (`google-services.json`) closes when someone turns messages on. Run `npm run phone` again: it adds Capacitor Push Notifications, updates `src/native/index.ts` (your own changes in that file are replaced) and adds the two push functions to the iPhone's `AppDelegate.swift`. Connect Firebase Cloud Messaging in the Android project, and Push Notifications plus your APNs key in the iPhone project. Then run `npx cap sync`. A simulator or emulator cannot prove real delivery: use real phones.

The function validates every webhook payload and uses only the service role to read delivery tokens. Expired browser, FCM and APNs registrations are removed. Tested with local Postgres and service stand-ins, **not yet with a real Supabase project, browser push service, Firebase, APNs or real phones** (Part 6).

## Sign in with Google and Apple
Both buttons are **hidden by default** so nothing breaks when no provider is connected. Switch each one on only after you finish its setup below and in Supabase.

| Setting | Purpose |
|---|---|
| `VITE_AUTH_GOOGLE=true` | Shows **Continue with Google** on the account screen |
| `VITE_AUTH_APPLE=true` | Shows **Continue with Apple** on the account screen |
| `VITE_AUTH_REDIRECT_SCHEME` | Phone apps only: your app's custom URL scheme (for example `com.yourname.app`) so Google or Apple returns straight to the app via `com.yourname.app://auth-callback` |

### Apple's rule (App Store Guideline 4.8)
If your iPhone app lets people create or sign in to their main account with a third-party service (like Google), Apple's App Store Review Guidelines (Section 4.8, Login Services) require you to also offer an equivalent privacy-focused sign-in option — in practice, **Sign in with Apple**. It must limit data to name and email, let people keep their email private, and not collect interactions for advertising without permission. On iPhone apps, avoid turning on Google without also turning on Apple. Check Apple's current page before submitting: [App Review Guidelines 4.8](https://developer.apple.com/app-store/review/guidelines/#login-services).

### 1. Google setup
1. Open [Google Cloud Console](https://console.cloud.google.com/) and pick or create a project.
2. Go to **APIs & Services**, **OAuth consent screen**. Choose **External**, fill in your app name and support email, and add scopes `openid`, `email`, and `profile`. Publish the screen when ready (otherwise only listed test users can sign in).
3. Go to **Credentials**, **Create Credentials**, **OAuth client ID**, choose **Web application**.
4. Under **Authorized redirect URIs**, paste your Supabase callback URL: `https://<your-project-ref>.supabase.co/auth/v1/callback` (you can copy it from Supabase under **Authentication**, **Sign In / Providers**, **Google**).
5. Copy the **Client ID** and **Client Secret** into Supabase under **Authentication**, **Sign In / Providers**, **Google**, turn **Enable Sign in with Google** on, and press **Save**. Never put the Client Secret in `.env.local` or this repository.
6. Set `VITE_AUTH_GOOGLE=true` in `.env.local` (and in your host's settings), then rebuild.

### 2. Apple setup
1. You need an active [Apple Developer Program](https://developer.apple.com/programs/) membership.
2. In **Certificates, Identifiers & Profiles**, **Identifiers**, register your **App ID** (matching your `capacitor.config.json` `appId`) and tick **Sign in with Apple**.
3. Create a **Services ID** (for example `com.yourname.app.web`), tick **Sign in with Apple**, press **Configure**, choose your App ID, and add your Supabase project domain and callback URL: `https://<your-project-ref>.supabase.co/auth/v1/callback`.
4. Under **Keys**, create a new key with **Sign in with Apple** enabled, download the `.p8` file once, and note its **Key ID** and your **Team ID**. Keep the `.p8` file out of this repository.
5. Generate the client secret JWT (Supabase's [Apple guide](https://supabase.com/docs/guides/auth/social-login/auth-apple) has the command; note Apple secrets expire after up to 6 months and must be renewed).
6. In Supabase under **Authentication**, **Sign In / Providers**, **Apple**, turn **Enable Sign in with Apple** on, paste your Services ID (and your App ID for native iOS) into **Client IDs**, paste the secret JWT, and press **Save**.
7. Set `VITE_AUTH_APPLE=true` in `.env.local` (and in your host's settings), then rebuild.

### 3. Redirect URLs (web and phone)
In Supabase under **Authentication**, **URL Configuration**, **Redirect URLs**:
- Web: add `http://localhost:5173/` and your real website address (`https://example.com/`).
- Phone apps (`npm run phone`): `scripts/phone.ts` installs `@capacitor/app` and `@capacitor/browser` and exposes them directly in `src/native/index.ts` via `phoneAuth()` (no global `window.Capacitor.Plugins` lookup). If you ran `npm run phone` before Part 3, run it again so `src/native/index.ts` is updated, then run `npx cap sync`. Add `<your-scheme>://auth-callback` (for example `com.yourname.app://auth-callback`) to Supabase Redirect URLs, and set `VITE_AUTH_REDIRECT_SCHEME=com.yourname.app`.
- **Register the URL scheme on Android and iPhone:** if `VITE_AUTH_REDIRECT_SCHEME` is set in your environment when you run `npm run phone`, the script adds the entries automatically. To add them by hand (replace `com.yourname.app` with your own scheme):
  - **Android** (`android/app/src/main/AndroidManifest.xml`), inside your main `<activity>`:
    ```xml
    <intent-filter>
        <action android:name="android.intent.action.VIEW" />
        <category android:name="android.intent.category.DEFAULT" />
        <category android:name="android.intent.category.BROWSABLE" />
        <data android:scheme="com.yourname.app" android:host="auth-callback" />
    </intent-filter>
    ```
  - **iPhone** (`ios/App/App/Info.plist`), inside the top `<dict>`:
    ```xml
    <key>CFBundleURLTypes</key>
    <array>
        <dict>
            <key>CFBundleURLName</key>
            <string>com.yourname.app</string>
            <key>CFBundleURLSchemes</key>
            <array>
                <string>com.yourname.app</string>
            </array>
        </dict>
    </array>
    ```
- Phone OAuth uses a separate PKCE client (`account-oauth`) so the main account client stays `implicit` and password-reset or confirm-email links continue to open cleanly on the website. Phone callbacks must match an in-app sign-in started within the last 10 minutes; raw token fragments are rejected, and closing the sign-in browser tab before finishing shows "Sign-in was cancelled. You are still signed out."
- If a provider button is switched on in `.env.local` before it is enabled in Supabase, the app checks Supabase's public `/auth/v1/settings` endpoint first and shows a plain message instead of sending the person to an error page.

### 4. Same-email accounts and conflicts
Supabase Auth automatically links identities that share the same **verified** email address to the same user (`id`), so someone who made an email-and-password account (or used Google earlier) keeps the exact same saved data, lists, rooms, and settings when they later sign in with Google or Apple using that same email. See [Supabase Identity Linking](https://supabase.com/docs/guides/auth/auth-identity-linking).

Edge cases the app handles plainly:
- **Cancelled or refused sign-in:** returns to the account screen with "Sign-in was cancelled. You are still signed out."
- **Apple Hide My Email:** Apple gives a private relay address (`@privaterelay.appleid.com`). If it differs from the person's existing email, Supabase treats it as a separate account because the emails do not match.
- **Unverified email or conflict:** shows a plain message telling the person to sign in with email and password first or confirm their email to link accounts.
- **Provider already linked elsewhere:** shows a plain message asking them to sign in with that other account instead.
- **Email/password after OAuth:** a person who signed up with Google or Apple can add a password from **Change password** in their account screen.

This was tested with unit tests and stand-ins, **not** yet with real Google, Apple, or Supabase projects (that is Part 6).

## Not in here
Shared lists, and files. Paying is in [PAY.md](PAY.md).

## Before real people use it
- Say on your website what you keep, why, and how to have it removed. Rules differ by country: ask someone who knows yours.
- Letters stay until you delete them. Delete what you no longer need.
