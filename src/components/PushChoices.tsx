import { useState } from "react";
import { Bell } from "lucide-react";
import { Switch } from "./parts.tsx";
import { usePush } from "../lib/push-settings.ts";
import { ONLINE, hasAccounts } from "../online/config.ts";
import { offersPush } from "../online/push.ts";

// Explicit choices, not a permission prompt on page load.
export function PushChoices() {
  const { prefs, change, who } = usePush();
  const [busy, setBusy] = useState(false), [wrong, setWrong] = useState("");
  if (!hasAccounts || !offersPush(Boolean(who), ONLINE.pushPublicKey)) return null;
  const flip = async (kind: "chat" | "bookings", on: boolean) => {
    setBusy(true); setWrong("");
    try { await change({ ...prefs, [kind]: on }); }
    catch (e) { setWrong((e as Error).message); }
    finally { setBusy(false); }
  };
  return <section className="form" aria-label="Push messages">
    <h2><Bell size={18} aria-hidden="true" /> Messages while you're away</h2>
    <p className="muted">New room messages and bookings, on this device. Turn both off to stop them.</p>
    <Switch label="Chat messages" disabled={busy} on={prefs.chat} onChange={(on) => void flip("chat", on)} />
    <Switch label="New bookings" disabled={busy} on={prefs.bookings} onChange={(on) => void flip("bookings", on)} />
    {wrong ? <p role="alert" className="is-wrong">{wrong}</p> : null}
    {busy ? <p role="status">Saving your choices…</p> : null}
  </section>;
}
