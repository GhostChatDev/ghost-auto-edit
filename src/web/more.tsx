import { useRef, useState, type FormEvent, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, MapPin, Play } from "lucide-react";
import { Button, Field } from "#src/components/index.ts";
import { Go } from "#src/lib/site.tsx";
import { DrawTick, Reveal } from "#src/motion/index.tsx";
import { ONLINE } from "../online/config.ts";
import { send } from "../online/send.ts";
import { problems } from "./letter.ts";
import { mapOf, videoOf } from "./outside.ts";
import { useSay } from "./say.ts";

// More sections for websites. Reviews and logos must be real, and used with the owner's OK.
export const Reviews = ({ items }: { items: readonly { who: string; from?: string; text: string }[] }) => (
  <div className="reviews">{items.map((r, i) => <Reveal key={i} i={i % 3}><figure><blockquote>{r.text.split(/\n+/).map((p, n) => <p key={n}>{p}</p>)}</blockquote><figcaption><strong>{r.who}</strong>{r.from ? <span>{r.from}</span> : null}</figcaption></figure></Reveal>)}</div>
);

export const People = ({ items }: { items: readonly { name: string; does?: string; text?: string; picture?: ReactNode }[] }) => (
  <ul className="people">{items.map((p, i) => <Reveal key={i} as="li" i={i % 4}>{p.picture ? <div className="people-pic">{p.picture}</div> : null}<h3>{p.name}</h3>{p.does ? <strong>{p.does}</strong> : null}{p.text ? <p>{p.text}</p> : null}</Reveal>)}</ul>
);

export const Logos = ({ items }: { items: readonly { name: string; picture?: ReactNode }[] }) => <ul className="logos">{items.map((l, i) => <li key={i}>{l.picture ?? <strong>{l.name}</strong>}</li>)}</ul>;

// Shows a picture with a play button. Your own file plays here; YouTube and Vimeo open on their own website, so no
// other site knows your visitor is here before they press.
export function Video({ to, title, picture }: { to: string; title: string; picture?: ReactNode }) {
  const [on, setOn] = useState(false);
  const say = useSay();
  const v = videoOf(to);
  if (!v) return null;
  if (on) return <div className="video"><video src={v.from ? v.file : import.meta.env.BASE_URL + v.file} title={title} controls autoPlay playsInline /></div>;
  const play = <><Play size={20} aria-hidden="true" /> {say("Play the video")}</>;
  return <div className="video">{picture}{v.open ? <a className="btn btn-primary" href={v.open} target="_blank" rel="noreferrer">{play}</a> : <Button kind="primary" onClick={() => setOn(true)}>{play}</Button>}{v.from ? <small>{v.open ? `${say("Opens")} ${v.from}` : `${say("Plays from")} ${v.from}`}</small> : null}</div>;
}

export const FindUs = ({ place, picture }: { place: string; picture?: ReactNode }) => {
  const say = useSay();
  return (
  <div className={`find${picture ? " has-pic" : ""}`}>
    <div><address>{place.split("\n").map((l, i) => <span key={i}>{l}</span>)}</address><a className="btn btn-quiet" href={mapOf(place)} target="_blank" rel="noreferrer"><MapPin size={18} aria-hidden="true" /> {say("Open the map")}</a></div>
    {picture ? <div className="find-pic">{picture}</div> : null}
  </div>
  );
};

// Asks for one thing: an email. It goes where your forms go (ONLINE.md), or opens the visitor's own email app.
export function Newsletter({ email, button }: { email: string; button?: string }) {
  const say = useSay();
  const [own, setOwn] = useState(""), [trap, setTrap] = useState(""), [wrong, setWrong] = useState("");
  const [state, setState] = useState<"write" | "sending" | "sent" | "failed" | "opened">("write");
  const go = async (e: FormEvent) => {
    e.preventDefault();
    const bad = problems({ name: "-", email: own, message: "news" }).email ?? "";
    setWrong(bad);
    if (bad) return;
    if (trap) return setState("failed");
    setState("sending");
    const r = await send({ name: "Newsletter", email: own, message: "Please keep me posted." }, "Newsletter", ONLINE);
    if (r === "none") location.href = `mailto:${email}?subject=Newsletter&body=${encodeURIComponent(`${say("Please keep me posted at")} ${own.trim()}.`)}`;
    setState(r === "none" ? "opened" : r);
  };
  if (state === "sent") return <p role="status" className="news-ok"><DrawTick /> {say("Thank you. We'll write to")} {own.trim()}.</p>;
  return (
    <form className="news" onSubmit={go} noValidate>
      <Field label={say("Your email")} type="email" autoComplete="email" maxLength={320} value={own} onChange={(e) => setOwn(e.target.value)} error={wrong ? say(wrong) : undefined} />
      <input hidden name="website" autoComplete="off" value={trap} onChange={(e) => setTrap(e.target.value)} />
      <Button kind="primary" type="submit" disabled={state === "sending"}>{state === "sending" ? say("Sending") : button || say("Keep me posted")}</Button>
      <small>{say("Only for our news. Write to us and we take you off the list.")}</small>
      {state === "failed" ? <p role="alert">{say("It didn't send. Try again, or write to")} {email}.</p> : null}
      {state === "opened" ? <p role="status">{say("Your email app should have opened. Send that message and you're on the list.")}</p> : null}
    </form>
  );
}

// Swipe, scroll, or use the buttons. It never moves by itself.
export function Slides({ items, label }: { items: readonly { text: string; picture: ReactNode }[]; label: string }) {
  const row = useRef<HTMLUListElement>(null);
  const say = useSay();
  const go = (by: number) => { const el = row.current!; el.scrollBy({ left: by * (el.firstElementChild?.clientWidth ?? el.clientWidth), behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); };
  return (
    <div className="slides">
      <ul ref={row} tabIndex={0} aria-label={label}>{items.map((s, i) => <li key={i}>{s.picture}{s.text ? <span>{s.text}</span> : null}</li>)}</ul>
      {items.length > 1 ? <div className="do"><Button icon aria-label={say("Back")} onClick={() => go(-1)}><ArrowLeft size={20} aria-hidden="true" /></Button><Button icon aria-label={say("Next")} onClick={() => go(1)}><ArrowRight size={20} aria-hidden="true" /></Button></div> : null}
    </div>
  );
}

// "## " starts a heading, "- " a list line, an empty line a new paragraph.
export const LongText = ({ text }: { text: string }) => (
  <>{text.split(/\n{2,}/).map((b) => b.trim()).filter(Boolean).flatMap((b, i) => {
    const [first, ...rest] = b.split("\n"), head = first.startsWith("## ") ? <h2 key={i}>{first.slice(3)}</h2> : null, body = head ? rest : [first, ...rest];
    if (!body.length) return [head];
    return [head, body.every((l) => l.startsWith("- ")) ? <ul key={`${i}b`}>{body.map((l, n) => <li key={n}>{l.slice(2)}</li>)}</ul> : <p key={`${i}b`}>{body.join(" ")}</p>];
  })}</>
);

// An address that doesn't exist. The build also writes it as 404.html, which hosts show by themselves.
export const Lost = ({ name }: { name: string }) => (
  <div className="site"><header className="site-nav"><Go className="wordmark" to="/">{name}</Go></header><main id="content" className="band"><div className="band-head"><h1>This page isn't here</h1><p>It was moved or the address has a mistake in it.</p></div><p><Go className="btn btn-primary" to="/">Go to the first page</Go></p></main></div>
);
