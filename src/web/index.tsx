import { useState, type FormEvent, type ReactNode } from "react";
import { Button, Field } from "#src/components/index.ts";
import { Go, tidy, usePath } from "#src/lib/site.tsx";
import { APP } from "#src/app.config.ts";
import { DrawTick, Reveal } from "#src/motion/index.tsx";
import { hasAccounts, ONLINE } from "../online/config.ts";
import { send as sendIt } from "../online/send.ts";
import { letter, problems, type Letter } from "./letter.ts";
import { useSay } from "./say.ts";

export { FindUs, Logos, LongText, Newsletter, People, Reviews, Slides, Video } from "./more.tsx";

// The sections a website is made of. Each takes your words and pictures; order and tone make the page your own.
type Link = readonly [text: string, to: string];
export type Tone = "plain" | "soft" | "sage" | "main" | "ink";

export function Site({ name, home = "/", languages, links, action, foot, children }: { name: string; home?: string; languages?: readonly { code: string; name: string; to: string; current: boolean }[]; links: readonly Link[]; action?: Link; foot: ReactNode; children: ReactNode }) {
  const path = usePath(), say = useSay();
  return (
    <div className="site">
      <a className="skip" href="#content" onClick={(e) => (e.preventDefault(), document.getElementById("content")?.focus())}>{say("Skip to the content")}</a>
      <header className="site-nav">
        <Go className="wordmark" to={home}>{name}</Go>
        <nav aria-label={say("Main")}>{links.map(([t, to], i) => <Go key={i} to={to} aria-current={to.startsWith("/") && tidy(to) === path ? "page" : undefined}>{t}</Go>)}</nav>
        {action ? <Go className="btn btn-primary" to={action[1]}>{action[0]}</Go> : null}
      </header>
      <main id="content" tabIndex={-1}>{children}</main>
      <footer className="site-foot"><div>{foot}</div>{languages ? <nav aria-label={say("Language")}>{languages.map((l) => <Go key={l.code} to={l.to} lang={l.code} hrefLang={l.code} aria-current={l.current ? "true" : undefined}>{l.name}</Go>)}</nav> : null}{hasAccounts && APP.ownerLink ? <p><a href="#/admin">{say("Owner sign in")}</a></p> : null}{APP.showKit ? <p><a href="#/kit">Open the kit</a></p> : null}</footer>
    </div>
  );
}

// The first screen. split: words beside the picture. poster: words over it. type: only words, very large. under: picture below.
export function Hero({ title, text, actions = [], art, layout = "split", tone = "plain", children }: { title: ReactNode; text: ReactNode; actions?: readonly Link[]; art?: ReactNode; layout?: "split" | "poster" | "type" | "under"; tone?: Tone; children?: ReactNode }) {
  return (
    <section className={`hero hero-${layout} tone-${tone}`}>
      <div className="hero-words">
        <h1 className="enter">{title}</h1>
        <p className="enter" style={{ animationDelay: "90ms" }}>{text}</p>
        {actions.length ? <div className="hero-do enter" style={{ animationDelay: "180ms" }}>{actions.map(([t, to], n) => <Go key={n} className={`btn ${n ? "btn-quiet" : "btn-primary"}`} to={to}>{t}</Go>)}</div> : null}
        {children}
      </div>
      {art ? <div className="hero-art">{art}</div> : null}
    </section>
  );
}

// A full-width band with an optional heading. `id` is what #links jump to.
export const Band = ({ id, title, text, tone = "plain", wide = false, children }: { id?: string; title?: string; text?: ReactNode; tone?: Tone; wide?: boolean; children: ReactNode }) => (
  <section id={id} tabIndex={id ? -1 : undefined} className={`band tone-${tone}${wide ? " band-wide" : ""}`}>
    {title ? <Reveal className="band-head"><h2>{title}</h2>{text ? <p>{text}</p> : null}</Reveal> : null}
    {children}
  </section>
);

export const Grid = ({ children, min = 260 }: { children: ReactNode; min?: number }) => <div className="grid" style={{ gridTemplateColumns: `repeat(auto-fit, minmax(min(100%, ${min}px), 1fr))` }}>{children}</div>;

// Name on the left, price on the right: a menu, a price list, opening hours.
export const PriceList = ({ title, items }: { title?: string; items: readonly (readonly [name: string, price: string, note?: string])[] }) => (
  <div className="prices">{title ? <h3>{title}</h3> : null}<dl>{items.map(([n, p, note], i) => <div key={i}><dt>{n}{note ? <small>{note}</small> : null}</dt><dd>{p}</dd></div>)}</dl></div>
);

export const Steps = ({ items }: { items: readonly (readonly [title: string, text: string])[] }) => <ol className="steps-row">{items.map(([t, x], i) => <Reveal key={i} as="li" i={i}><h3>{t}</h3><p>{x}</p></Reveal>)}</ol>;

export const Plan = ({ name, price, per, points, to, best = false }: { name: string; price: string; per: string; points: readonly string[]; to: string; best?: boolean }) => (
  <article className={`card plan${best ? " is-best" : ""}`}><h3>{name}</h3><p className="plan-price"><strong>{price}</strong> {per}</p><ul>{points.map((x, i) => <li key={i}>{x}</li>)}</ul><Go className={`btn ${best ? "btn-primary" : "btn-quiet"}`} to={to}><Choose /> {name}</Go></article>
);
const Choose = () => useSay()("Choose");

// Sending a form without pretending. Connected (ONLINE.md) or with `sendTo` it sends; otherwise it opens the
// person's own email app with the letter written. If sending fails, what they typed stays and it says what to do.
export function useLetter(email: string, about: string, sendTo?: string) {
  const [state, setState] = useState<"write" | "sending" | "sent" | "failed" | "opened">("write");
  const post = async (l: Letter, trap = "") => {
    if (trap) return setState("failed"); // only a machine fills in what nobody can see
    setState("sending");
    const r = await sendIt(l, about, { ...ONLINE, form: sendTo || ONLINE.form });
    if (r === "none") location.href = letter(email, about, l);
    setState(r === "none" ? "opened" : r);
  };
  return { state, post };
}
export function LetterState({ state, email }: { state: string; email: string }) {
  const say = useSay();
  return state === "failed" ? <p role="alert">{say("It didn't send. Try again, or write to")} {email}.</p> : state === "opened" ? <p role="status">{say("Your email app should have opened with the message. If it didn't, write to")} {email}.</p> : null;
}
export function Sent({ email }: { email: string }) {
  const say = useSay();
  return <div className="empty" role="status"><DrawTick /><h3>{say("Thank you, it's sent")}</h3><p>{say("We'll answer at")} {email}.</p></div>;
}

// The contact form: a name, an email and a message.
export function Contact({ email, sendTo, about, button = "Send" }: { email: string; sendTo?: string; about: string; button?: string }) {
  const say = useSay();
  const [l, setL] = useState<Letter>({ name: "", email: "", message: "" });
  const { state, post } = useLetter(email, about, sendTo);
  const [wrong, setWrong] = useState<Partial<Letter>>({});
  const [trap, setTrap] = useState("");
  const set = (k: keyof Letter) => (e: { target: { value: string } }) => setL({ ...l, [k]: e.target.value });
  const send = async (e: FormEvent) => {
    e.preventDefault();
    const bad = problems(l);
    setWrong(bad);
    if (!Object.keys(bad).length) await post(l, trap);
  };
  if (state === "sent") return <Sent email={l.email} />;
  return (
    <form className="contact card" onSubmit={send} noValidate>
      <Field label={say("Your name")} autoComplete="name" maxLength={200} value={l.name} onChange={set("name")} error={wrong.name && say(wrong.name)} />
      <Field label={say("Your email")} type="email" autoComplete="email" maxLength={320} value={l.email} onChange={set("email")} error={wrong.email && say(wrong.email)} />
      <Field as="textarea" label={say("Your message")} rows={4} maxLength={5000} value={l.message} onChange={set("message")} error={wrong.message && say(wrong.message)} />
      <input hidden name="website" autoComplete="off" value={trap} onChange={(e) => setTrap(e.target.value)} />
      <Button kind="primary" type="submit" disabled={state === "sending"}>{state === "sending" ? say("Sending") : say(button)}</Button>
      <LetterState state={state} email={email} />
    </form>
  );
}
