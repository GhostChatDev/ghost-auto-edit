import { useState } from "react";
import { Button } from "../components/index.ts";
import { Panel, type Doing } from "../components/AccountSheet.tsx";
import { ONLINE, hasAccounts } from "../online/config.ts";
import type { Person } from "../online/service.ts";

// Accounts, saved data online and forms: what is connected, how to connect it, and the screens to try without a service.
const STEPS = ["Make a free project at supabase.com.", "In SQL Editor, paste supabase/setup.sql and press Run.", "Put the project's address and its publishable key in .env.local.", "Start npm run dev again, then run npm run online to see if it all works."];

export function Online() {
  const [open, setOpen] = useState(false);
  const [who, setWho] = useState<Person | null>(null);
  const [close] = useState(() => () => setOpen(false));
  const wait = () => new Promise<void>((r) => setTimeout(r, 400));
  const as = (email: string, name = "") => setWho({ id: "practice", email, name });
  const practice: Doing = {
    signIn: async (e) => (await wait(), as(e)), signUp: async (e, _, n) => (await wait(), as(e, n), "in"), forgot: wait, setPassword: wait,
    rename: async (name) => (await wait(), setWho((w) => w && { ...w, name })), leave: async () => (await wait(), setWho(null)), remove: async () => (await wait(), setWho(null)), again: () => undefined,
  };
  const rows = [
    ["Accounts, and data on every device", hasAccounts, "In every app. People sign in from Settings.", "Off: apps keep everything on the device."],
    ["Paying with a card", Boolean(ONLINE.pay), "In the shop's basket, on Stripe's own page.", "Off: the shop takes orders by email. How to connect it: PAY.md."],
    ["Forms that send", Boolean(ONLINE.form || hasAccounts), ONLINE.form ? "Contact forms go to your form service." : "Contact forms go to your letters table.", "Off: contact forms open the visitor's own email app."],
  ] as const;
  return (
    <>
      <div className="kit-intro"><div><h1>Accounts and forms</h1><p className="muted">Off until you connect a service. Without one, everything keeps working as before.</p></div><Button kind="primary" onClick={() => setOpen(true)}>Try the account screens</Button></div>
      <ul className="rows">{rows.map(([name, on, yes, no]) => <li key={name} className="row"><div className="row-text"><strong>{name}</strong><small>{on ? yes : no}</small></div><strong>{on ? "On" : "Off"}</strong></li>)}</ul>
      <section className="kit-steps"><h2>Connect it</h2><ol>{STEPS.map((s) => <li key={s}>{s}</li>)}</ol><p className="muted">All the steps are in ONLINE.md. The account screens above are only for practice: nothing is sent or saved.</p></section>
      {open ? <Panel who={who} ready saving="ok" start="in" doing={practice} onClose={close} /> : null}
    </>
  );
}
