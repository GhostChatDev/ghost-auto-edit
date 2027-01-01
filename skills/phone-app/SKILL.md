---
name: phone-app
description: "Turn the project into a real app for the App Store and Google Play. Use when someone wants an Android or iPhone app, reminders when the app is closed, or a store listing."
---

# Phone app

Read SHIP.md, part 3.

1. Is it useful as an app? Stores refuse a website in a frame. A brochure site stays a website.
2. Choose the id with the person (`com.theirname.app`). It can never change after the first upload.
3. `npm run phone -- --id ...` makes `android/` and `ios/`. After each change: `npm run phone`.
4. What only a phone can do goes through `src/lib/phone.ts` (`useNotices`, `shareText`, `saveFile`), which also works on the web. New ones: add them to `Native` there and to `src/native/index.ts`, always with a way that works without.
5. Test on real phones: back button, keyboard over a field, no connection, light and dark, a reminder with the app closed.
6. Accounts, signing keys and paying a store are the person's. Never save a signing key in the project.

Say what wasn't tried on a real phone.
