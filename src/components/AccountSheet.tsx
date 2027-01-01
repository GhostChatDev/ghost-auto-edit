import { useEffect, useRef, useState, type FormEvent } from "react";
import { clearAuthError, getService, leave, removeAccount, syncAll, useAccount } from "../online/account.ts";
import { authProviders } from "../online/config.ts";
import { providerLabel, type Provider } from "../online/oauth.ts";
import type { Person } from "../online/service.ts";
import { accountProblems, sayWhy } from "../online/words.ts";
import { Button } from "./Button.tsx";
import { Field, Waiting } from "./parts.tsx";
import { Sheet } from "./Sheet.tsx";

// Sign in, make an account, forgot password, and the person's own page. `Panel` is the screen, `doing` does the work, so
// the kit can show it without a service.
export type Doing = {
  signIn(email: string, password: string): Promise<void>;
  signUp(email: string, password: string, name: string): Promise<"in" | "mail">;
  signInWithProvider?(provider: Provider): Promise<void>;
  forgot(email: string): Promise<void>;
  setPassword(password: string): Promise<void>;
  rename(name: string): Promise<void>;
  leave(clean: boolean): Promise<void>;
  remove(): Promise<void>;
  again(): void;
};
const real: Doing = {
  signIn: async (e, p) => (await getService()).signIn(e, p),
  signUp: async (e, p, n) => (await getService()).signUp(e, p, n),
  signInWithProvider: async (p) => { clearAuthError(); return (await getService()).signInWithProvider(p); },
  forgot: async (e) => (await getService()).forgot(e),
  setPassword: async (p) => (await getService()).setPassword(p),
  rename: async (n) => (await getService()).rename(n),
  leave, remove: removeAccount, again: () => void syncAll(),
};
type At = "in" | "up" | "forgot" | "mail" | "reset" | "new-password" | "leave" | "delete";
const TITLES: Record<At, string> = { in: "Sign in", up: "Make an account", forgot: "Forgot password", mail: "Look in your email", reset: "Look in your email", "new-password": "Choose a new password", leave: "Sign out", delete: "Delete your account?" };
const SAVING = { ok: "Everything is saved to your account.", busy: "Saving to your account…", offline: "No connection. Your changes are safe on this device and go to your account later.", trouble: "Your last changes are on this device, but not in your account yet." };

export default function AccountSheet({ onClose }: { onClose: () => void }) {
  const a = useAccount();
  const first = a.open === "old-link" ? sayWhy("otp_expired") : a.authError ? sayWhy(a.authError) : "";
  return <Panel who={a.who} ready={a.ready} saving={a.saving} start={a.open === "new-password" ? "new-password" : a.open === "old-link" ? "forgot" : "in"} first={first} providers={authProviders()} doing={real} onClose={onClose} />;
}

export function Panel({ who, ready, saving, start, first = "", providers = [], doing, onClose }: { who: Person | null; ready: boolean; saving: keyof typeof SAVING; start: At; first?: string; providers?: Provider[]; doing: Doing; onClose: () => void }) {
  const [at, setAt] = useState<At>(start);
  const [f, setF] = useState({ name: "", email: "", password: "" });
  const [wrong, setWrong] = useState<{ email?: string; password?: string }>({});
  const [note, setNote] = useState(first);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState("");
  useEffect(() => { if (first) setNote(first); }, [first]);
  const go = (to: At) => (setAt(to), setNote(""), setDone(""), setWrong({}));
  const run = async (work: () => Promise<void>) => {
    setBusy(true); setNote(""); setDone("");
    try { await work(); } catch (e) { setNote(sayWhy((e as Error).message)); } finally { setBusy(false); }
  };
  const field = (k: keyof typeof f) => ({ value: f[k], onChange: (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value }) });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const email = f.email.trim(), bad = accountProblems({ ...(at !== "new-password" ? { email } : {}), ...(at === "up" || at === "new-password" ? { password: f.password } : {}) });
    setWrong(bad);
    if (Object.keys(bad).length) return;
    void run(async () => {
      if (at === "in") await doing.signIn(email, f.password);
      if (at === "up" && (await doing.signUp(email, f.password, f.name.trim())) === "mail") setAt("mail");
      if (at === "forgot") (await doing.forgot(email), setAt("reset"));
      if (at === "new-password") (await doing.setPassword(f.password), setAt("in"), setDone("Your new password works from now on."));
      setF((x) => ({ ...x, password: "" }));
    });
  };
  const trouble = note ? <p role="alert" className="is-wrong">{note}</p> : null;
  const inside = Boolean(who) && at !== "new-password";
  // Another screen: focus follows, so the keyboard and screen readers don't get lost.
  const box = useRef<HTMLDivElement>(null), was = useRef(`${at}${inside}`);
  useEffect(() => { if (was.current !== `${at}${inside}`) box.current?.focus(); was.current = `${at}${inside}`; }, [at, inside]);
  const page = !ready ? <Waiting what="your account" />
    : inside && at === "delete" ? (
      <div className="form"><p>Your account and everything saved in it will be gone, on all your devices. What is on this device stays here. This can't be undone.</p>{trouble}
        <div className="do"><Button onClick={() => go("in")}>Keep my account</Button><Button kind="danger" disabled={busy} onClick={() => void run(async () => (await doing.remove(), go("in")))}>Delete my account</Button></div></div>)
    : inside && at === "leave" ? (
      <div className="form"><p>Is this your own device? Then leave your things on it. On a shared one, take them off: they stay in your account.</p>{trouble}
        <Button kind="primary" disabled={busy} onClick={() => void run(async () => (await doing.leave(false), go("in")))}>Sign out</Button>
        <Button disabled={busy} onClick={() => void run(async () => (await doing.leave(true), go("in")))}>Sign out and take my things off this device</Button></div>)
    : inside ? (
      <div className="form">
        <p><strong>{who!.name || who!.email}</strong>{who!.name ? <><br />{who!.email}</> : null}</p>
        <p role="status" className="muted">{SAVING[saving]}</p>
        {saving === "offline" || saving === "trouble" ? <Button onClick={doing.again}>Try again</Button> : null}
        <form className="form" onSubmit={(e) => (e.preventDefault(), void run(async () => (await doing.rename(f.name.trim()), setDone("Name saved."))))}><Field label="Change your name" autoComplete="name" maxLength={80} {...field("name")} /><Button type="submit" disabled={busy || !f.name.trim()}>Save name</Button></form>
        {done ? <p role="status">{done}</p> : null}{trouble}
        <Button onClick={() => go("new-password")}>Change password</Button>
        <Button onClick={() => go("leave")}>Sign out</Button>
        <Button kind="danger" onClick={() => go("delete")}>Delete my account</Button>
      </div>)
    : at === "mail" || at === "reset" ? (
      <div className="form" role="status"><p>{at === "mail" ? `We sent a link to ${f.email.trim()}. Press it to finish making your account.` : `If there is an account for ${f.email.trim()}, a link is on its way. Press it to choose a new password.`}</p><p className="muted">Nothing there after a few minutes? Look in the spam folder.</p><Button onClick={() => go("in")}>Back to sign in</Button></div>)
    : (
      <form className="form" onSubmit={submit} noValidate>
        {at === "in" || at === "up" ? <p>What you make here is saved to your account, so you have it on all your devices.</p> : at === "forgot" ? <p>We'll send you a link to choose a new one.</p> : null}
        {at === "up" ? <Field label="Your name" hint="You can leave it empty" autoComplete="name" maxLength={80} {...field("name")} /> : null}
        {at !== "new-password" ? <Field label="Email" type="email" autoComplete="username" maxLength={320} {...field("email")} error={wrong.email} /> : null}
        {at !== "forgot" ? <Field label={at === "new-password" ? "New password" : "Password"} type="password" autoComplete={at === "in" ? "current-password" : "new-password"} maxLength={72} hint={at === "in" ? undefined : "At least 8 characters"} {...field("password")} error={wrong.password} /> : null}
        {trouble}{done ? <p role="status">{done}</p> : null}
        <Button kind="primary" type="submit" disabled={busy}>{busy ? "One moment" : at === "in" ? "Sign in" : at === "up" ? "Make my account" : at === "forgot" ? "Send me a link" : "Save new password"}</Button>
        {(at === "in" || at === "up") && providers.length && doing.signInWithProvider ? (
          <>{providers.map((p) => <Button key={p} kind="quiet" disabled={busy} onClick={() => void run(() => doing.signInWithProvider!(p))}>{providerLabel(p)}</Button>)}</>
        ) : null}
        {at === "in" ? <div className="do"><Button kind="ghost" onClick={() => go("up")}>Make an account</Button><Button kind="ghost" onClick={() => go("forgot")}>Forgot password</Button></div> : <Button kind="ghost" onClick={() => go("in")}>{at === "new-password" ? "Not now" : "I have an account"}</Button>}
      </form>);
  return <Sheet title={inside && (at === "in" || at === "up" || at === "forgot" || at === "mail" || at === "reset") ? "Your account" : ready ? TITLES[at] : "Your account"} onClose={onClose}><div ref={box} tabIndex={-1} className="form-page">{page}</div></Sheet>;
}
