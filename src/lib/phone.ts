import { useCallback, useEffect } from "react";
import { addNotice, due, reviveNotices, type Notice, type Reminder } from "./notices.ts";
import { useStored } from "./stored.ts";

// Reminders. In a phone app (npm run phone) the phone itself keeps them, so they come even when the app is closed.
// On a website they only come while the page is open: no website can do more without a server, so the screen says so.
export type PhoneAuth = {
  open(url: string): Promise<void>;
  close(): Promise<void>;
  onUrl(fn: (d: { url?: string }) => void): Promise<unknown> | unknown;
  onBrowserClosed(fn: () => void): Promise<unknown> | unknown;
};
export type PhonePush = {
  register(db: import("../online/push.ts").PushClient, prefs: import("../online/push.ts").PushPreferences): Promise<string>;
  disable(db: import("../online/push.ts").PushClient, endpoint?: string): Promise<void>;
  drop(): Promise<void>; // forgets this phone's registration without the server
};
export type Native = { schedule(all: Reminder[]): Promise<void>; ask(): Promise<boolean>; allowed(): Promise<boolean>; share(text: string): Promise<void>; keep(name: string, text: string): Promise<void>; auth?: PhoneAuth; push?: PhonePush };
const file = Object.values(import.meta.glob<{ connect: () => Native | null }>("../native/index.ts"))[0];
const native: Promise<Native | null> = file ? file().then((m) => m.connect()).catch(() => null) : Promise.resolve(null);
export const phoneAuth = async (): Promise<PhoneAuth | null> => (await native)?.auth ?? null;
export const phonePush = async (): Promise<PhonePush | null> => (await native)?.push ?? null;

export type Allowed = "yes" | "ask" | "no";
const web = (): Allowed => (typeof Notification === "undefined" ? "no" : Notification.permission === "granted" ? "yes" : Notification.permission === "denied" ? "no" : "ask");
export async function allowed(): Promise<{ on: Allowed; phone: boolean }> {
  const n = await native;
  return n ? { on: (await n.allowed()) ? "yes" : "ask", phone: true } : { on: web(), phone: false };
}
export async function askToNotify(): Promise<Allowed> {
  const n = await native;
  if (n) return (await n.ask()) ? "yes" : "no";
  if (web() === "ask") await Notification.requestPermission().catch(() => undefined);
  return web();
}

// Hands words to another app. "copied" when this browser can only copy.
export async function shareText(text: string): Promise<"shared" | "copied" | "failed"> {
  try {
    const n = await native;
    if (n) await n.share(text);
    else if (navigator.share) await navigator.share({ text });
    else { await navigator.clipboard.writeText(text); return "copied"; }
    return "shared";
  } catch (e) { return /abort|cancel/i.test(`${(e as Error).name} ${(e as Error).message}`) ? "shared" : "failed"; }
}
// Gives the person a file: a download on the web; on a phone they choose where it goes.
export async function saveFile(name: string, text: string) {
  const n = await native;
  if (n) return n.keep(name, text).catch(() => undefined); // closed without choosing
  const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(new Blob([text], { type: "application/json" })), download: name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

// The bell's list, and the reminders that still have to come. Give it the same reminders every time: each comes once.
export function useNotices(key: string, reminders: Reminder[] = []) {
  const { value: notices, set } = useStored<Notice[]>(`${key}:notices`, reviveNotices);
  const plan = JSON.stringify(reminders);
  useEffect(() => {
    const all = JSON.parse(plan) as Reminder[];
    void native.then((n) => n?.schedule(all.filter((r) => r.at > Date.now())));
    const look = () => {
      let next: Notice[];
      try { next = reviveNotices(JSON.parse(localStorage.getItem(`${key}:notices`) ?? "null")); } catch { next = notices; }
      let told: string[] = []; // clearing the list doesn't bring a reminder back
      try { told = JSON.parse(localStorage.getItem(`${key}:told`) ?? "[]"); } catch { /* none yet */ }
      const now = due(all, Date.now(), [...told, ...next.map((x) => x.id)]);
      if (!now.length) return;
      try { localStorage.setItem(`${key}:told`, JSON.stringify([...told, ...now.map((x) => x.id)].slice(-200))); } catch { /* not saved: the bell still has it */ }
      for (const r of now) next = addNotice(next, r);
      set(next);
      void native.then((n) => { if (!n && web() === "yes") for (const r of now) try { new Notification(r.title, { body: r.text, tag: r.id }); } catch { /* some phones only allow it in an installed app: the bell still shows it */ } });
    };
    look();
    const t = setInterval(look, 20_000);
    return () => clearInterval(t);
    // The list is read from storage each time, so it isn't needed here.
  }, [plan, key, set]);
  const tell = useCallback((n: Omit<Notice, "at">) => set(addNotice(notices, { ...n, at: Date.now() })), [notices, set]);
  return { notices, set, tell };
}
