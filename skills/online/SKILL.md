---
name: online
description: "Connect accounts, sign in, data on every device, and forms that send. Use when someone wants log in, users, a database, sync between devices, or a contact form that really arrives."
---

# Accounts, data and forms

1. Read ONLINE.md. Say plainly what the person has to do themselves: make the project, run the SQL, fill in `.env.local`. Never ask for a key in the chat, and never read `.env.local`.
2. **A website with only a form?** `VITE_FORM_URL` with a form service is enough: no accounts, no database.
3. **An app:** save with `useSaved("name:v1", revive)` from `#src/online/account.ts`. Everything in a list has an `id`. `AppShell` shows the account screens by itself; otherwise add `<Account />` and a button that calls `openAccount()`.
4. The app must work without an account and without a connection. Never put a sign-in wall in front of something that works on the device.
5. **A new table?** Add it to `supabase/setup.sql`, never only in the dashboard. In this order: row level security on, `revoke all`, grant only what is needed, one policy per action. Add a test to `tests/online.test.ts`: the owner can, another person can't, a stranger can't.
6. The secret key stays out of this project. Something needs it (payments, sending email)? That runs on a server, such as a Supabase Edge Function. Say so before you start.
7. **Push messages while closed?** Follow ONLINE.md's push section: run the SQL in order, deploy the sender with server-only keys, and connect its webhook secret. Ask for permission only from the person's settings switch. Test Web Push, FCM and APNs separately on real services before claiming delivery.
8. Check: `npm test`, then the person runs `npm run online`, makes an account and sends one form. Until someone did that, say "not tested with the real service".

Finish with `review`.
