import { useState, type FormEvent } from "react";
import { CalendarDays, Check, Plus, Sprout, Trash2 } from "lucide-react";
import { AppShell, Badge, Button, EmptyState, Field, Meter, Sheet, useToast } from "#src/components/index.ts";
import { addDays, show, today, weekOf } from "#src/lib/dates.ts";
import { newId } from "#src/lib/stored.ts";
import { useSaved } from "#src/online/account.ts";
import { burst } from "#src/motion/index.tsx";
import * as H from "./logic.ts";

// Small daily habits. One tap for today, and a week you can fill in.
const NAME = "Small Habits";
const SCREENS = [{ id: "today", name: "Today", icon: Sprout }, { id: "week", name: "This week", icon: CalendarDays }] as const;
const before = (d: string) => addDays(d, -1);

export default function Habits() {
  const { value: hs, set, saved } = useSaved("habits:v1", H.revive);
  const [at, go] = useState<(typeof SCREENS)[number]["id"]>("today");
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [close] = useState(() => () => setAdding(false));
  const { say, toast } = useToast();
  const now = today(), done = hs.filter((h) => h.days.includes(now)).length;
  const submit = (e: FormEvent) => (e.preventDefault(), name.trim() && (set(H.add(hs, newId(), name)), setName(""), setAdding(false)));
  const tick = (h: H.Habit, el: Element) => {
    const next = H.toggle(hs, h.id, now);
    set(next);
    if (next.every((x) => x.days.includes(now))) burst(el);
  };
  const examples = () => set(["Walk outside", "Read ten pages", "Water, first thing"].map((n, i) => ({ id: newId(), name: n, days: Array.from({ length: 5 - i }, (_, k) => addDays(now, -(k + (i === 1 ? 0 : 1)))).sort() })));
  return (
    <AppShell name={NAME} screens={SCREENS} at={at} onGo={go} saved={saved} data={hs} onDelete={() => set([])} action={<Button kind="primary" disabled={hs.length >= H.MAX} onClick={() => setAdding(true)}><Plus size={18} aria-hidden="true" /> Habit</Button>}>
      {!hs.length ? (
        <><h1 className="visually-hidden">Today</h1><EmptyState title="Start with one small thing" text="So small that you can't say no: one page, one glass, one walk to the corner." action={<div className="do"><Button kind="primary" onClick={() => setAdding(true)}>Add a habit</Button><Button onClick={examples}>Try with examples</Button></div>} /></>
      ) : at === "today" ? (
        <>
          <div className="split"><h1>{show(now, { weekday: "long", day: "numeric", month: "long" })}</h1><strong>{done} of {hs.length} done</strong></div>
          <Meter label="Done today" value={done} max={hs.length} />
          <ul className="items card" style={{ padding: 8 }}>{hs.map((h) => { const on = h.days.includes(now), n = H.streak(h, now, before); return (
            <li key={h.id} className={on ? "is-done" : undefined}>
              <button type="button" className="tick" role="checkbox" aria-checked={on} onClick={(e) => tick(h, e.currentTarget)}><span className="box">{on ? <Check size={16} aria-hidden="true" className="pop" /> : null}</span><span className="text">{h.name}</span></button>
              {n > 1 ? <Badge tone="soft">{n} days</Badge> : null}
            </li>); })}</ul>
          {done === hs.length ? <p role="status">That's everything for today.</p> : null}
        </>
      ) : (
        <><h1>This week</h1>{hs.map((h) => (
          <section key={h.id} className="card box-pad" aria-label={h.name}>
            <div className="split"><h2>{h.name}</h2><Button kind="ghost" icon aria-label={`Delete ${h.name}`} onClick={() => (set(hs.filter((x) => x !== h)), say(`${h.name} deleted`, () => set(hs)))}><Trash2 size={18} aria-hidden="true" /></Button></div>
            <div className="dots">{weekOf(now).map((d) => <button key={d} type="button" className="dot" disabled={d > now} aria-pressed={h.days.includes(d)} aria-label={`${show(d, { weekday: "long" })}: ${h.name}`} onClick={() => set(H.toggle(hs, h.id, d))}>{show(d, { weekday: "narrow" })}</button>)}</div>
            <p className="muted">Longest run: {H.best(h, before)} days</p>
          </section>))}</>
      )}
      {adding ? <Sheet title="New habit" onClose={close} actions={<Button kind="primary" type="submit" form="habit" disabled={!name.trim()}>Add</Button>}><form id="habit" onSubmit={submit}><Field label="What will you do each day?" autoFocus maxLength={50} placeholder="Read one page" value={name} onChange={(e) => setName(e.target.value)} /></form></Sheet> : null}
      {toast}
    </AppShell>
  );
}
