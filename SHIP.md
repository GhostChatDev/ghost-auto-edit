# Put it online

## 1. Before
- [ ] `showKit: false` in `src/app.config.ts`
- [ ] No sample words, prices, links or email addresses left in `src/app/`
- [ ] Your own `public/share.png` (1200 by 630), the picture people see when a link is shared
- [ ] These three are clean:

```bash
npm test
```

```bash
npm run build
```

```bash
npm run check -- --mine
```

- [ ] Accounts or forms connected? `npm run online` says **Ready**, and you made an account and sent a form yourself ([ONLINE.md](ONLINE.md))
- [ ] Taking payments? You bought something yourself ([PAY.md](PAY.md))
- [ ] You used it on a real phone, with one hand
- [ ] A website that takes names or email addresses says what it does with them. Rules differ by country: ask someone who knows yours.

## 2. Online
The finished files are in `dist/`. Any host for static files works.

| Host | Build command | Folder |
|---|---|---|
| Vercel, Netlify, Cloudflare Pages | `npm run build` | `dist` |
| GitHub Pages | Actions, then **Put it online (GitHub Pages)**, then **Run workflow** | done for you |

For GitHub Pages, first open Settings, **Pages**, and choose **GitHub Actions** as the source.

Two settings the build understands:

| Name | When | Example |
|---|---|---|
| `SITE_URL` | Always for a website: sitemap, link previews | `https://example.com` |
| `BASE_PATH` | When it lives in a folder | `/my-repo/` |

## 3. On a phone
**Without a store:** open the address on the phone and choose "Add to Home Screen". It gets its icon and opens without a connection after the first visit.

**In the App Store and Google Play:** the same project becomes a real app with [Capacitor](https://capacitorjs.com/docs). Reminders then also come when the app is closed.

You need [Node](https://nodejs.org) 24 or newer, and:

| | Android | iPhone |
|---|---|---|
| Program | [Android Studio](https://developer.android.com/studio), on any computer | [Xcode](https://developer.apple.com/xcode/), only on a Mac |
| Account | [Play Console](https://play.google.com/console/signup), paid once | [Apple Developer Program](https://developer.apple.com/programs/), paid every year |

**Make the app.** Choose its id well: your name or website turned around, then the app. It can never change after the first upload.

```bash
npm run phone -- --id com.yourname.app
```

This makes `android/` and `ios/` with your name, icon and colours. Save both folders in git. After every change to your project:

```bash
npm run phone
```

New icon? Add `-- --icons`. Using accounts, invites or email links? Set `SITE_URL` first, so links lead to your website.

**Try it on your phone.** Open it, connect the phone with a cable, and press Run:

```bash
npx cap open android
```

```bash
npx cap open ios
```

- [ ] The main thing works, with a connection and without
- [ ] The keyboard doesn't cover the field you type in
- [ ] The back button does what you expect (Android)
- [ ] A reminder comes with the app closed
- [ ] Settings, **Save a copy** opens the share menu
- [ ] Light, dark, and very large text

**Send it to the stores.**
- [ ] `showKit: false`, then `npm run phone` once more
- [ ] A page with your privacy text online (the studio has one to start from). Both stores ask for its address
- [ ] Pictures of the app, a short and a long description, and honest answers about the data you keep
- [ ] People can make an account? Then they must be able to delete it in the app: it is in Settings, **Account**
- [ ] **Android:** in Android Studio, Build, **Generate Signed App Bundle**. Keep the signing key and its password somewhere safe, never in this project
- [ ] **iPhone:** in Xcode, Product, **Archive**, then **Distribute App**
- [ ] A higher version number each time: `versionCode` in `android/app/build.gradle`, **Build** in Xcode

A new personal Play account must first [test with 12 people for 14 days](https://support.google.com/googleplay/android-developer/answer/14151465), so start early. Stores refuse apps that are only a website: yours must be useful as an app.

**Tested here:** making both projects, and building the Android app into a file you can install. **Not tested:** running it on a phone, building the iPhone app, and the stores.

## 4. After
- [ ] Open the real address on a phone and do the main thing
- [ ] Turn on flight mode and open it again
- [ ] Send yourself the link: is the preview right?
- [ ] Keys are in the host's settings, never in the code. Everything in a website can be read by its visitors.
