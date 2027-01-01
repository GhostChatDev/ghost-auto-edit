import { useEffect } from "react";
import { getService, PUSH_KEY, useAccount } from "../online/account.ts";
import { ONLINE } from "../online/config.ts";
import { useStored } from "./stored.ts";
import { oneAtATime } from "./one-at-a-time.ts";
import { phonePush } from "./phone.ts";
import { disablePush, enablePush, browserSubscription, type PushPreferences } from "../online/push.ts";

// One person's choices for this device. No push service: the switches are not shown.
type Kept = PushPreferences & { endpoint?: string; person?: string };
const revive = (raw: unknown): Kept => {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const text = (x: unknown) => (typeof x === "string" ? x : undefined);
  return { chat: Boolean(r.chat), bookings: Boolean(r.bookings), endpoint: text(r.endpoint), person: text(r.person) };
};
const saving = oneAtATime(); // shared by every screen that shows these switches
export function usePush() {
  const { who } = useAccount();
  const { value: stored, set, again } = useStored(PUSH_KEY, revive);
  const id = who?.id;
  useEffect(() => again(), [id, again]); // signing out cleared the saved choices
  const mine = Boolean(id) && stored.person === id;
  const prefs = { chat: mine && stored.chat, bookings: mine && stored.bookings };
  const change = (next: PushPreferences) => saving(async () => {
    if (!who) throw new Error("Sign in to choose messages.");
    again(); // the app may have registered this device anew since this screen opened
    let latest = stored;
    try { latest = revive(JSON.parse(localStorage.getItem(PUSH_KEY) ?? "null")); } catch { /* keep what is shown */ }
    const before = latest, keep = (endpoint?: string) => set({ ...next, endpoint, person: who.id });
    keep(before.endpoint);
    try {
      const s = await getService(), db = s.pushClient(), native = await phonePush();
      if (!next.chat && !next.bookings) {
        if (native) await native.disable(db, before.endpoint);
        else await disablePush(db, before.endpoint);
        keep();
        return;
      }
      // Phones too: an Android app without its Firebase file stops at once when it asks for a registration.
      if (!ONLINE.pushPublicKey) throw new Error("Push messages are not set up yet.");
      if (native) return keep(await native.register(db, next));
      if ((await enablePush(db, ONLINE.pushPublicKey, next)) !== "on") throw new Error("This browser does not allow messages.");
      keep((await browserSubscription())?.endpoint);
    } catch (e) { set(before); throw e; }
  });
  return { prefs, change, who };
}
