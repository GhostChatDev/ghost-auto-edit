import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, Bell as BellIcon, Camera, Search, Send, X } from "lucide-react";
import { toDate, today } from "../lib/dates.ts";
import { monthDays, monthOf, moveMonth, stepDay } from "../lib/month.ts";
import { readAll, unread, type Notice } from "../lib/notices.ts";
import { allowed, askToNotify, type Allowed } from "../lib/phone.ts";
import { shrink } from "../online/photos.ts";
import { Button } from "./Button.tsx";
import { EmptyState } from "./EmptyState.tsx";
import { Field } from "./parts.tsx";
import { Sheet } from "./Sheet.tsx";

// Whole screens many apps need. Try them at /#/kit/screens.

// The first time someone opens the app: two to four steps, always with a way past them.
export function Welcome({ steps, onDone }: { steps: readonly { title: string; text: string; picture?: ReactNode }[]; onDone: () => void }) {
  const [n, setN] = useState(0), head = useRef<HTMLHeadingElement>(null), first = useRef(true);
  useEffect(() => { if (first.current) first.current = false; else head.current?.focus(); }, [n]);
  const s = steps[n], last = n === steps.length - 1;
  return (
    <section className="welcome" aria-label="Welcome">
      {s.picture ? <div className="welcome-pic" key={n}>{s.picture}</div> : null}
      <div className="welcome-words"><p className="muted">{n + 1} of {steps.length}</p><h1 ref={head} tabIndex={-1}>{s.title}</h1><p>{s.text}</p>
        <div className="do"><Button kind="primary" onClick={() => (last ? onDone() : setN(n + 1))}>{last ? "Start" : "Next"}</Button>{n ? <Button onClick={() => setN(n - 1)}>Back</Button> : null}{last ? null : <Button kind="ghost" onClick={onDone}>Skip</Button>}</div></div>
    </section>
  );
}

// Search and filters above a list. Do the finding with find() from lib/find.ts and pass how many are left.
export type Filter = { id: string; label: string; options: readonly (readonly [value: string, text: string])[]; value: string };
export function Finder({ what, words, onWords, filters = [], onFilter, count }: { what: string; words: string; onWords: (w: string) => void; filters?: readonly Filter[]; onFilter?: (id: string, value: string) => void; count: number }) {
  const id = useId(), some = words || filters.some((f) => f.value);
  return (
    <div className="finder" role="search">
      <div className="finder-box"><Search size={18} aria-hidden="true" /><input id={id} type="search" className="input" aria-label={`Search ${what}`} placeholder={`Search ${what}`} value={words} onChange={(e) => onWords(e.target.value)} /></div>
      {filters.map((f) => <Field key={f.id} as="select" label={f.label} value={f.value} onChange={(e) => onFilter?.(f.id, e.target.value)}>{f.options.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</Field>)}
      <p className="finder-count"><span role="status">{count ? `${count} ${what}` : `No ${what} found`}</span>{some ? <Button kind="ghost" onClick={() => (onWords(""), filters.forEach((f) => f.value && onFilter?.(f.id, "")))}><X size={16} aria-hidden="true" /> Clear</Button> : null}</p>
    </div>
  );
}

// A month to choose a day from. Arrow keys move by day and week, Page Up and Page Down by month.
export function Calendar({ value, onPick, marks, off, label = "Choose a day" }: { value: string; onPick: (day: string) => void; marks?: (day: string) => number; off?: (day: string) => boolean; label?: string }) {
  const [month, setMonth] = useState(monthOf(value)), [at, setAt] = useState(value);
  const grid = useRef<HTMLTableElement>(null), byKey = useRef(false), now = today();
  useEffect(() => { setMonth(monthOf(value)); setAt(value); }, [value]);
  useEffect(() => { if (byKey.current) grid.current?.querySelector<HTMLElement>(`[data-day="${at}"]`)?.focus(); byKey.current = false; }, [at, month]);
  const turn = (by: number) => { const m = moveMonth(month, by); setMonth(m); setAt(m === monthOf(value) ? value : `${m}-01`); };
  const key = (e: KeyboardEvent) => { const to = stepDay(at, e.key); if (!to) return; e.preventDefault(); byKey.current = true; setAt(to); setMonth(monthOf(to)); };
  const days = monthDays(month), weeks = Array.from({ length: days.length / 7 }, (_, i) => days.slice(i * 7, i * 7 + 7));
  return (
    <div className="calendar">
      <div className="split"><Button kind="ghost" icon aria-label="Month before" onClick={() => turn(-1)}><ArrowLeft size={20} aria-hidden="true" /></Button><strong aria-live="polite">{toDate(`${month}-01`).toLocaleDateString(undefined, { month: "long", year: "numeric" })}</strong><Button kind="ghost" icon aria-label="Month after" onClick={() => turn(1)}><ArrowRight size={20} aria-hidden="true" /></Button></div>
      <table ref={grid} role="grid" aria-label={label} onKeyDown={key}>
        <thead><tr>{weeks[0].map((d) => <th key={d} scope="col" abbr={toDate(d).toLocaleDateString(undefined, { weekday: "long" })}>{toDate(d).toLocaleDateString(undefined, { weekday: "short" })}</th>)}</tr></thead>
        <tbody>{weeks.map((w) => <tr key={w[0]}>{w.map((d) => { const n = marks?.(d) ?? 0, no = off?.(d) ?? false; return (
          <td key={d} role="gridcell" aria-selected={d === value}><button type="button" data-day={d} tabIndex={d === at ? 0 : -1} aria-disabled={no || undefined} aria-current={d === now ? "date" : undefined} className={monthOf(d) === month ? "" : "is-out"} aria-label={`${toDate(d).toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })}${n ? `, ${n} planned` : ""}${no ? ", not possible" : ""}`} onClick={() => (setAt(d), no || onPick(d))}>{Number(d.slice(8))}{n ? <i aria-hidden="true" /> : null}</button></td>); })}</tr>)}</tbody>
      </table>
    </div>
  );
}

// A conversation: newest at the bottom. Enter sends, Shift+Enter starts a new line.
export type Line = { id: string; who: string; mine: boolean; text: string; at: number };
export function Thread({ lines, onSend, onRemove, onReport, label }: { lines: readonly Line[]; onSend: (text: string) => Promise<boolean> | boolean; onRemove?: (id: string) => void; onReport?: (line: Line) => void; label: string }) {
  const [text, setText] = useState(""), [state, setState] = useState<"" | "busy" | "failed">("");
  const box = useRef<HTMLDivElement>(null), low = useRef(true);
  useEffect(() => { const el = box.current; if (el && low.current) el.scrollTop = el.scrollHeight; }, [lines]);
  const go = async (e?: FormEvent) => {
    e?.preventDefault();
    if (!text.trim() || state === "busy") return;
    setState("busy");
    low.current = true;
    const ok = await onSend(text.trim());
    if (ok) setText(""); // not sent: the words stay
    setState(ok ? "" : "failed");
  };
  const day = (at: number) => new Date(at).toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" });
  return (
    <div className="thread">
      <div ref={box} className="thread-lines" role="log" aria-label={label} tabIndex={0} onScroll={(e) => { const el = e.currentTarget; low.current = el.scrollHeight - el.scrollTop - el.clientHeight < 60; }}><ol>
        {lines.map((l, i) => (
          <li key={l.id} className={l.mine ? "is-mine" : ""}>
            {!i || day(lines[i - 1].at) !== day(l.at) ? <p className="thread-day">{day(l.at)}</p> : null}
            <div className="bubble">{!l.mine && lines[i - 1]?.who !== l.who ? <strong>{l.who}</strong> : <span className="visually-hidden">{l.mine ? "You" : l.who}: </span>}<p>{l.text}</p><span className="bubble-end"><small>{new Date(l.at).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })}</small>{l.mine && onRemove ? <Button kind="ghost" icon aria-label={`Take back: ${l.text.slice(0, 40)}`} onClick={() => onRemove(l.id)}><X size={16} aria-hidden="true" /></Button> : null}{!l.mine && onReport ? <Button kind="ghost" aria-label={`Report message from ${l.who}`} onClick={() => onReport(l)}>Report</Button> : null}</span></div>
          </li>))}
      </ol></div>
      <form onSubmit={(e) => void go(e)}><textarea className="input" rows={1} aria-label="Your message" placeholder="Your message" maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) (e.preventDefault(), void go()); }} /><Button kind="primary" icon type="submit" aria-label="Send" disabled={!text.trim() || state === "busy"}><Send size={18} aria-hidden="true" /></Button></form>
      {state === "failed" ? <p role="alert" className="is-wrong">That wasn't sent. Your words are still here: try again.</p> : null}
    </div>
  );
}

// The bell, with everything the app wanted to tell. Use it with useNotices() from lib/phone.ts.
export function Bell({ notices, onChange }: { notices: Notice[]; onChange: (n: Notice[]) => void }) {
  const [open, setOpen] = useState(false), [on, setOn] = useState<{ on: Allowed; phone: boolean } | null>(null);
  const [close] = useState(() => () => setOpen(false)), n = unread(notices);
  useEffect(() => { if (open) void allowed().then(setOn); }, [open]);
  return (
    <>
      <Button kind="ghost" icon aria-label={n ? `Notices, ${n} new` : "Notices"} onClick={() => setOpen(true)}><span className="bell"><BellIcon size={20} aria-hidden="true" />{n ? <i aria-hidden="true">{n > 9 ? "9+" : n}</i> : null}</span></Button>
      {open ? (
        <Sheet title="Notices" onClose={() => (notices.some((x) => !x.read) && onChange(readAll(notices)), close())}>
          {on?.on === "ask" ? <div className="form"><p>{on.phone ? "Get a reminder on your phone, also when the app is closed." : "Get a reminder while this page is open."}</p><Button kind="primary" onClick={() => void askToNotify().then((x) => setOn({ ...on, on: x }))}>Turn on reminders</Button></div>
            : on?.on === "no" ? <p className="muted">Reminders are off for this {on.phone ? "app" : "website"}. You can turn them on in your {on.phone ? "phone's" : "browser's"} settings. New notices still show here.</p>
            : on && !on.phone ? <p className="muted">Reminders come while this page is open.</p> : null}
          {notices.length ? <><ul className="rows">{notices.map((x) => <li key={x.id} className="row"><div className="row-text"><strong>{x.title}{x.read ? "" : " · new"}</strong><small>{x.text}{x.text ? " · " : ""}{new Date(x.at).toLocaleString(undefined, { weekday: "short", hour: "2-digit", minute: "2-digit" })}</small></div></li>)}</ul><Button onClick={() => onChange([])}>Clear all</Button></> : <EmptyState title="Nothing new" text="When something needs you, it shows here." />}
        </Sheet>) : null}
    </>
  );
}

// Takes a photo on a phone, or chooses one. Gives it back small enough to save (1200 px, WebP or JPEG).
// With `describe`, it also asks for words that say what the photo shows, and gives both.
export function PhotoButton({ label = "Add a photo", describe, onPhoto }: { label?: string; describe?: boolean; onPhoto: (src: string, alt: string) => void }) {
  const [wrong, setWrong] = useState(""), [taken, setTaken] = useState(""), [alt, setAlt] = useState("");
  const take = async (f?: File) => {
    if (!f) return;
    try {
      const src = await shrink(f, 1200);
      if (describe) (setTaken(src), setAlt(""));
      else onPhoto(src, "");
      setWrong("");
    } catch { setWrong("This file couldn't be opened as a photo. Try another one."); }
  };
  return (
    <div className="form">
      <label className="btn btn-quiet photo-btn"><Camera size={18} aria-hidden="true" /> {label}<input type="file" accept="image/*" onChange={(e) => (void take(e.target.files?.[0]), (e.target.value = ""))} /></label>
      {taken ? <><img src={taken} alt="" width={240} /><Field label="What it shows" hint="Read out to people who can't see it" maxLength={200} value={alt} onChange={(e) => setAlt(e.target.value)} /><Button kind="primary" disabled={!alt.trim()} onClick={() => (onPhoto(taken, alt.trim()), setTaken(""))}>Use this photo</Button></> : null}
      {wrong ? <p role="alert" className="is-wrong">{wrong}</p> : null}
    </div>
  );
}
