import { useState, type FormEvent } from "react";
import { CalendarDays, Check, Inbox, Plus, X } from "lucide-react";
import { AppShell, Button, EmptyState, Field, useToast } from "#src/components/index.ts";
import { addDays, show, today, weekOf } from "#src/lib/dates.ts";
import { newId } from "#src/lib/stored.ts";
import { useSaved } from "#src/online/account.ts";
import * as P from "./logic.ts";

// Seven days and a place for later. Every task can change its day with one choice, no dragging needed.
const NAME = "Week Plan";
const SCREENS = [{ id: "week", name: "This week", icon: CalendarDays }, { id: "someday", name: "Someday", icon: Inbox }] as const;

export default function Planner() {
  const { value: ts, set, saved } = useSaved("planner:v1", P.revive);
  const [at, go] = useState<(typeof SCREENS)[number]["id"]>("week");
  const now = today();
  const [f, setF] = useState({ text: "", day: now });
  const { say, toast } = useToast();
  const week = weekOf(now), late = P.late(ts, now).filter((t) => t.day! < week[0] || t.day! < now);
  const submit = (e: FormEvent) => (e.preventDefault(), f.text.trim() && (set(P.add(ts, newId(), f.text, at === "someday" ? null : f.day)), setF({ ...f, text: "" })));
  const examples = () => set([["Send the photos to Kim", 0], ["Buy a lemon tree", 0], ["Dentist, 9:15", 1], ["Return the library books", 2], ["Fix the garden gate", null]].reduce((a, [t, n]) => P.add(a, newId(), t as string, n === null ? null : week[Math.min(6, week.indexOf(now) + (n as number))]), ts));
  const options = [...week, addDays(week[6], 1)];
  const list = (day: string | null) => (
    <ul className="items">{P.on(ts, day).map((t) => (
      <li key={t.id} className={t.done ? "is-done" : undefined}>
        <button type="button" className="tick" role="checkbox" aria-checked={t.done} onClick={() => set(P.toggle(ts, t.id))}><span className="box">{t.done ? <Check size={16} aria-hidden="true" className="pop" /> : null}</span><span className="text">{t.text}</span></button>
        <select className="input" style={{ width: 104, paddingRight: 4 }} aria-label={`Day for ${t.text}`} value={t.day ?? ""} onChange={(e) => set(P.move(ts, t.id, e.target.value || null))}>{t.day && !options.includes(t.day) ? <option value={t.day}>{show(t.day)}</option> : null}{options.map((d) => <option key={d} value={d}>{d === now ? "Today" : show(d, { weekday: "short", day: "numeric" })}</option>)}<option value="">Someday</option></select>
        <Button kind="ghost" icon aria-label={`Remove ${t.text}`} onClick={() => (set(ts.filter((x) => x !== t)), say("Task removed", () => set(ts)))}><X size={18} aria-hidden="true" /></Button>
      </li>))}</ul>
  );
  return (
    <AppShell name={NAME} screens={SCREENS} at={at} onGo={go} saved={saved} data={ts} onDelete={() => set([])}>
      <h1>{at === "week" ? "This week" : "Someday"}</h1>
      <form className="card box-pad" onSubmit={submit}><div className="form-row"><Field label="New task" maxLength={120} placeholder="Call the bike shop" value={f.text} onChange={(e) => setF({ ...f, text: e.target.value })} />{at === "week" ? <Field as="select" label="Day" value={f.day} onChange={(e) => setF({ ...f, day: e.target.value })}>{options.filter((d) => d >= now).map((d) => <option key={d} value={d}>{d === now ? "Today" : show(d)}</option>)}</Field> : null}</div><Button kind="primary" type="submit" disabled={!f.text.trim()}><Plus size={18} aria-hidden="true" /> Add task</Button></form>
      {late.length ? <div className="card box-pad split"><span>{late.length === 1 ? "1 task is" : `${late.length} tasks are`} left from earlier.</span><Button onClick={() => (set(P.bring(ts, now)), say("Moved to today", () => set(ts)))}>Move to today</Button></div> : null}
      {!ts.length ? <EmptyState title="An empty week" text="Add the one thing that would make today a good day." action={<Button onClick={examples}>Try with examples</Button>} />
        : at === "someday" ? (P.on(ts, null).length ? <section className="card box-pad">{list(null)}</section> : <EmptyState title="Nothing for later" text="Ideas without a day wait here until you give them one." />)
        : week.filter((d) => d === now || P.on(ts, d).length).map((d) => <section key={d} className={`card box-pad day-col${d === now ? " is-today" : ""}`}><h2>{d === now ? "Today" : show(d, { weekday: "long", day: "numeric" })}</h2>{P.on(ts, d).length ? list(d) : <p className="muted">Nothing planned.</p>}</section>)}
      {toast}
    </AppShell>
  );
}
