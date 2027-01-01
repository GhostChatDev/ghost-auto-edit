// npm run phone -- --id com.yourname.app : makes the Android and iPhone projects (once), from your project (SHIP.md, part 3)
// npm run phone                          : after a change, builds and puts the new version into both
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { pathToFileURL } from "node:url";

export const idProblem = (id?: string) =>
  !id ? "Give your app its own id, like: npm run phone -- --id com.yourname.app"
  : !/^[a-z][a-z0-9]*(\.[a-z][a-z0-9]*){1,}$/.test(id) ? "The id is two or more words with dots between them, only small letters and numbers, like com.yourname.app"
  : /^com\.example\b/.test(id) ? "The stores refuse com.example. Use your own name or website, turned around: com.yourname.app"
  : id.split(".").some((w) => ["new", "class", "int", "public", "package", "default", "switch", "native", "import"].includes(w)) ? "One of these words can't be used in an id. Choose another." : "";
export const configOf = (appId: string, appName: string) => `${JSON.stringify({ appId, appName, webDir: "dist" }, null, 2)}\n`;
// iPhones close an app that opens the camera without saying why.
export const plist = (s: string) => (s.includes("NSCameraUsageDescription") ? s : s.replace(/<\/dict>\s*<\/plist>\s*$/, "\t<key>NSCameraUsageDescription</key>\n\t<string>Take a photo to add it to what you are making.</string>\n</dict>\n</plist>\n"));
// Adds a custom URL scheme (for example com.yourname.app://auth-callback) to iOS Info.plist so OAuth returns to the app.
export const plistUrlScheme = (s: string, scheme: string) => {
  const clean = scheme.trim().toLowerCase().replace(/:\/.*$/, "").replace(/:$/, "");
  if (!clean || s.includes(`<string>${clean}</string>`)) return s;
  const entry = `\t<key>CFBundleURLTypes</key>\n\t<array>\n\t\t<dict>\n\t\t\t<key>CFBundleURLName</key>\n\t\t\t<string>${clean}</string>\n\t\t\t<key>CFBundleURLSchemes</key>\n\t\t\t<array>\n\t\t\t\t<string>${clean}</string>\n\t\t\t</array>\n\t\t</dict>\n\t</array>\n`;
  return s.replace(/<\/dict>\s*<\/plist>\s*$/, `${entry}</dict>\n</plist>\n`);
};
// Adds an intent filter for the custom URL scheme in Android AndroidManifest.xml so OAuth returns to the app.
export const manifestUrlScheme = (s: string, scheme: string) => {
  const clean = scheme.trim().toLowerCase().replace(/:\/.*$/, "").replace(/:$/, "");
  if (!clean || s.includes(`android:scheme="${clean}"`)) return s;
  const filter = `            <intent-filter>\n                <action android:name="android.intent.action.VIEW" />\n                <category android:name="android.intent.category.DEFAULT" />\n                <category android:name="android.intent.category.BROWSABLE" />\n                <data android:scheme="${clean}" android:host="auth-callback" />\n            </intent-filter>\n`;
  return s.replace(/(\s*<\/activity>)/, `\n${filter}$1`);
};

const PARTS = ["core", "cli", "android", "ios", "app", "browser", "filesystem", "local-notifications", "push-notifications", "share"].map((p) => `@capacitor/${p}@^9`);
// Any missing part means installing again, so a phone project made before a new part gets it too.
export const needsParts = (has: (path: string) => boolean): boolean => PARTS.some((p) => !has(`node_modules/${p.slice(0, p.lastIndexOf("@"))}`));
export const NATIVE = `import { App } from "@capacitor/app";
import { Browser } from "@capacitor/browser";
import { Directory, Encoding, Filesystem } from "@capacitor/filesystem";
import { LocalNotifications as Later } from "@capacitor/local-notifications";
import { PushNotifications } from "@capacitor/push-notifications";
import { Capacitor } from "@capacitor/core";
import { Share } from "@capacitor/share";
import { numberOf } from "../lib/notices.ts";
import { registerNativePush, disableNativePush, openPushTap } from "../online/native-push.ts";
import type { Native } from "../lib/phone.ts";

// What only a phone can do. Written by \`npm run phone\`; src/lib/phone.ts uses it when it is here. On a website it does nothing.
const allowed = async () => (await Later.checkPermissions()).display === "granted";
export const connect = (): Native | null => (!Capacitor.isNativePlatform() ? null : {
  allowed,
  ask: async () => (await Later.requestPermissions()).display === "granted",
  schedule: async (all) => {
    if (!(await allowed())) return;
    const old = (await Later.getPending()).notifications;
    if (old.length) await Later.cancel({ notifications: old.map(({ id }) => ({ id })) });
    const next = [...all].sort((a, b) => a.at - b.at).slice(0, 60); // an iPhone keeps 64 at most
    if (next.length) await Later.schedule({ notifications: next.map((r) => ({ id: numberOf(r.id), title: r.title, body: r.text, schedule: { at: new Date(r.at) } })) });
  },
  share: async (text) => void (await Share.share({ text })),
  keep: async (name, text) => {
    const { uri } = await Filesystem.writeFile({ path: name, data: text, directory: Directory.Cache, encoding: Encoding.UTF8 });
    await Share.share({ files: [uri] });
  },
  auth: {
    open: (url) => Browser.open({ url }),
    close: () => Browser.close(),
    onUrl: (fn) => App.addListener("appUrlOpen", fn),
    onBrowserClosed: (fn) => Browser.addListener("browserFinished", fn),
  },
  push: {
    register: (db, prefs) => registerNativePush(PushNotifications, Capacitor.getPlatform(), db, prefs),
    disable: (db, endpoint) => disableNativePush(db, endpoint),
    drop: () => PushNotifications.unregister(),
  },
});
if (Capacitor.isNativePlatform()) void PushNotifications.addListener("pushNotificationActionPerformed", ({ notification }) => openPushTap(notification.data));
`;
// An iPhone hands its push registration to the app only through these two functions.
export const appDelegatePush = (s: string) => (s.includes("capacitorDidRegisterForRemoteNotifications") ? s : s.replace(/\}\s*$/, `
    func application(_ application: UIApplication, didRegisterForRemoteNotificationsWithDeviceToken deviceToken: Data) {
        NotificationCenter.default.post(name: .capacitorDidRegisterForRemoteNotifications, object: deviceToken)
    }

    func application(_ application: UIApplication, didFailToRegisterForRemoteNotificationsWithError error: Error) {
        NotificationCenter.default.post(name: .capacitorDidFailToRegisterForRemoteNotifications, object: error)
    }
}
`));

// Your icon (public/favicon.svg) in the sizes each phone asks for.
async function pictures() {
  const { default: sharp } = await import("sharp"), { APP } = await import("../src/app.config.ts"), { styleOf } = await import("../src/catalog/styles.ts");
  const colour = styleOf(APP.style).light.primary, flat = "public/icon-512.png";
  const on = async (size: number, icon: number, to: string, background: string | { r: number; g: number; b: number; alpha: number } = colour) => { mkdirSync(dirname(to), { recursive: true }); const i = await sharp(flat).resize(icon, icon).png().toBuffer(); await sharp({ create: { width: size, height: size, channels: 4, background } }).composite([{ input: i }]).png().toFile(to); };
  const res = "android/app/src/main/res";
  if (existsSync(res)) for (const [d, k] of [["mdpi", 1], ["hdpi", 1.5], ["xhdpi", 2], ["xxhdpi", 3], ["xxxhdpi", 4]] as const) {
    for (const f of ["ic_launcher", "ic_launcher_round"]) await on(48 * k, 48 * k, `${res}/mipmap-${d}/${f}.png`);
    await on(108 * k, Math.round(66 * k), `${res}/mipmap-${d}/ic_launcher_foreground.png`, { r: 0, g: 0, b: 0, alpha: 0 }); // the phone cuts off the edge
  }
  if (existsSync(`${res}/values/ic_launcher_background.xml`)) writeFileSync(`${res}/values/ic_launcher_background.xml`, `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">${colour}</color>\n</resources>\n`);
  const ios = "ios/App/App/Assets.xcassets/AppIcon.appiconset";
  if (existsSync(ios)) for (const f of readdirSync(ios).filter((x) => x.endsWith(".png"))) await sharp(flat).resize(1024, 1024).flatten({ background: colour }).png().toFile(join(ios, f));
  // The first moment, before the app is drawn: the icon on its colour.
  const splash = (d: string) => (existsSync(d) ? readdirSync(d, { recursive: true, encoding: "utf8" }).filter((f) => /splash[^/]*\.png$/.test(f)).map((f) => join(d, f)) : []);
  for (const f of [...splash(res), ...splash("ios/App/App/Assets.xcassets")]) {
    const { width = 480, height = 800 } = await sharp(readFileSync(f)).metadata(), n = Math.round(Math.min(width, height) * 0.3);
    await sharp({ create: { width, height, channels: 3, background: colour } }).composite([{ input: await sharp(flat).resize(n, n).toBuffer() }]).png().toFile(f);
  }
}

async function main() {
  const run = (cmd: string, args: string[]) => { console.log(`\n> ${cmd} ${args.join(" ")}`); if (spawnSync(cmd, args, { stdio: "inherit", shell: process.platform === "win32" }).status !== 0) { console.error("\nStopped here. The message above says why. Run the same command again when it's fixed: what is done stays done."); process.exit(1); } };
  const stop = (why: string) => { console.error(why); process.exit(1); };
  if (Number(process.versions.node.split(".")[0]) < 24) stop(`Phone apps need Node 24 or newer; this is ${process.versions.node}. Install the newest from nodejs.org. The rest of the kit works with yours.`);
  const at = process.argv.indexOf("--id"), id = at > 0 ? process.argv[at + 1] : undefined, first = !existsSync("capacitor.config.json");
  const { APP } = await import("../src/app.config.ts");
  if (first) {
    const wrong = idProblem(id);
    if (wrong) stop(`${wrong}\nChoose well: after the first upload to a store it can never change.`);
    writeFileSync("capacitor.config.json", configOf(id!, APP.name));
  } else if (id && JSON.parse(readFileSync("capacitor.config.json", "utf8")).appId !== id) stop("This app already has another id, in capacitor.config.json. Changing it makes it a new app for the stores.");
  if (needsParts(existsSync)) run("npm", ["install", ...PARTS]);
  if (!existsSync("src/native/index.ts") || !readFileSync("src/native/index.ts", "utf8").includes("openPushTap")) { mkdirSync("src/native", { recursive: true }); writeFileSync("src/native/index.ts", NATIVE); }
  run("npm", ["run", "build"]);
  let made = false;
  for (const p of ["android", "ios"]) if (!existsSync(p)) { run("npx", ["cap", "add", p]); made = true; }
  if (made || process.argv.includes("--icons")) await pictures();
  const scheme = (process.env.VITE_AUTH_REDIRECT_SCHEME || "").trim();
  if (existsSync("ios/App/App/Info.plist")) {
    const next = plist(readFileSync("ios/App/App/Info.plist", "utf8"));
    writeFileSync("ios/App/App/Info.plist", scheme ? plistUrlScheme(next, scheme) : next);
  }
  const delegate = "ios/App/App/AppDelegate.swift";
  if (existsSync(delegate)) writeFileSync(delegate, appDelegatePush(readFileSync(delegate, "utf8")));
  if (scheme && existsSync("android/app/src/main/AndroidManifest.xml")) {
    writeFileSync("android/app/src/main/AndroidManifest.xml", manifestUrlScheme(readFileSync("android/app/src/main/AndroidManifest.xml", "utf8"), scheme));
  }
  run("npx", ["cap", "sync"]);
  console.log(`\n${APP.name} is in android/ and ios/.${APP.showKit ? "\nNOTE  The kit still shows. Set showKit: false in src/app.config.ts and run npm run phone again before you send it to a store." : ""}
Android: npx cap open android   (needs Android Studio)
iPhone:  npx cap open ios       (needs a Mac with Xcode)
Next: SHIP.md, part 3. Not checked: that it runs on a real phone.`);
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
