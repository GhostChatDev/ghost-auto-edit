import { useState, type FormEvent } from "react";
import { CalendarDays, Clock, List, Phone, Plus, X } from "lucide-react";
import { AppShell, Art, Bell, Button, Calendar, EmptyState, Field, Row, Sheet, Switch, useToast, Welcome } from "#src/components/index.ts";
import { addDays, show, today } from "#src/lib/dates.ts";
import { useNotices } from "#src/lib/phone.ts";
import { newId, useStored } from "#src/lib/stored.ts";
import { getService, useAccount, useSaved } from "#src/online/account.ts";
import { ONLINE } from "#src/online/config.ts";
import { sendsBookingNotice } from "#src/online/push.ts";
import * as B from "./logic.ts";
import { centsOf, moneyOf } from "./money.ts";

// An appointment book for one person or one chair. Times that are taken can't be given twice.
const NAME = "Fair Hour";
const SCREENS = [{ id: "days", name: "Bookings", icon: CalendarDays }, { id: "services", name: "Services", icon: List }, { id: "hours", name: "Hours", icon: Clock }] as const;
const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const STEPS = [
  { title: "Your appointments, in one place", text: "See the day at a glance, and who comes next.", picture: <Art name="book" /> },
  { title: "No time is given twice", text: "You only see times that are really free, inside your opening hours.", picture: <Art name="vase" /> },
  { title: "Start with your hours", text: "Set when you're open and what you offer. You can change it later.", picture: <Art name="lamp" /> },
];
const nowIs = () => ({ day: today(), minute: new Date().getHours() * 60 + new Date().getMinutes() });

export default function Booking() {
  const { value: s, set, saved } = useSaved("booking:v1", B.revive);
  const { value: seen, set: setSeen } = useStored("booking:welcome", Boolean);
  const { who } = useAccount();
  const { notices, set: setNotices } = useNotices("booking", B.reminders(s, Date.now()));
  const [at, go] = useState<(typeof SCREENS)[number]["id"]>("days");
  const [day, setDay] = useState(today);
  const [open, setOpen] = useState<null | "new" | B.Booking>(null);
  const [close] = useState(() => () => setOpen(null));
  const { say, toast } = useToast();
  const list = B.on(s, day), hours = B.openOn(s, day);
  const examples = () => {
    let d = today();
    while (!B.free(s, d, 60, nowIs()).length) d = addDays(d, 1);
    let next = s;
    for (const [who, service, wait] of [["Kim Berg", 0, 0], ["Sam Osei", 1, 2], ["Ada Lund", 0, 1]] as const) {
      const x = s.services[Math.min(service, s.services.length - 1)], start = B.free(next, d, x.minutes, nowIs())[wait];
      if (start !== undefined) next = B.book(next, { id: newId(), who, phone: "", service: x.id, day: d, start, minutes: x.minutes, note: "" });
    }
    set(next);
    setDay(d);
  };
  if (!seen) return <main className="app-welcome"><Welcome steps={STEPS} onDone={() => setSeen(true)} /></main>;
  return (
    <AppShell name={NAME} screens={SCREENS} at={at} onGo={go} saved={saved} data={s} onDelete={() => (set(B.START), setNotices([]))} action={<><Bell notices={notices} onChange={setNotices} /><Button kind="primary" onClick={() => setOpen("new")}><Plus size={18} aria-hidden="true" /> Book</Button></>}>
      {at === "days" ? (
        <div className="day-side">
          <section className="card box-pad"><h1 className="visually-hidden">Bookings</h1><Calendar value={day} onPick={setDay} marks={(d) => B.on(s, d).length} /></section>
          <section aria-label="This day"><h2>{day === today() ? "Today" : show(day, { weekday: "long", day: "numeric", month: "long" })}</h2><p className="muted">{hours ? `Open ${B.clock(hours[0])} to ${B.clock(hours[1])}` : "Closed"}</p>
            {list.length ? <ul className="rows">{list.map((b) => <Row key={b.id} title={`${B.clock(b.start)} ${b.who}`} note={`${s.services.find((x) => x.id === b.service)?.name ?? "Visit"}, until ${B.clock(b.start + b.minutes)}${b.note ? ` · ${b.note}` : ""}`} onOpen={() => setOpen(b)} end={b.phone ? <a className="btn btn-ghost btn-icon" href={`tel:${b.phone.replace(/[^\d+]/g, "")}`} aria-label={`Call ${b.who}`}><Phone size={18} aria-hidden="true" /></a> : undefined} />)}</ul>
              : s.bookings.length ? <EmptyState title="Nobody yet" text={hours ? "This day is free." : "You're closed on this day. Change that under Hours."} action={hours ? <Button onClick={() => setOpen("new")}>Book someone in</Button> : undefined} />
              : <EmptyState title="Your book is empty" text="Add your first appointment, or look around with examples." action={<div className="do"><Button kind="primary" onClick={() => setOpen("new")}>Book someone in</Button><Button onClick={examples}>Try with examples</Button></div>} />}
          </section>
        </div>
      ) : at === "services" ? <Services s={s} onSet={(services) => set({ ...s, services })} say={say} />
        : <><h1>Opening hours</h1><section className="card box-pad">{DAYS.map((name, i) => <DayHours key={name} name={name} open={s.hours[i]} onSet={(h) => set({ ...s, hours: s.hours.map((x, n) => (n === i ? h : x)) })} />)}</section><p className="muted">Changing your hours doesn't move or cancel anything that's already booked.</p></>}
      {open ? <BookSheet s={s} day={day} old={open === "new" ? null : open} onClose={close} onBook={(b) => { const next = B.book(s, b); if (next === s) return false; set(next); setDay(b.day); setOpen(null); say(`${b.who}, ${show(b.day)} at ${B.clock(b.start)}`); if (sendsBookingNotice(Boolean(who), ONLINE.pushPublicKey, open !== "new")) { const at = new Date(`${b.day}T00:00:00`); at.setMinutes(b.start); void getService().then((service) => service.bookingNotice(b.who, at.getTime())).catch((e) => say((e as Error).message === "PT429" ? "Booking saved. Too many booking messages in one minute, so this one wasn't sent." : "Booking saved. Its away message could not be sent.")); } return true; }} onCancel={(b) => (set(B.cancel(s, b.id)), setOpen(null), say(`${b.who} cancelled`, () => set(s)))} /> : null}
      {toast}
    </AppShell>
  );
}

function BookSheet({ s, day, old, onClose, onBook, onCancel }: { s: B.State; day: string; old: B.Booking | null; onClose: () => void; onBook: (b: B.Booking) => boolean; onCancel: (b: B.Booking) => void }) {
  const [f, setF] = useState({ who: old?.who ?? "", phone: old?.phone ?? "", note: old?.note ?? "", service: old?.service ?? s.services[0].id, day: old?.day ?? (day < today() ? today() : day), start: old ? String(old.start) : "" });
  const [wrong, setWrong] = useState("");
  const minutes = s.services.find((x) => x.id === f.service)?.minutes ?? old?.minutes ?? 30;
  const past = old && B.at(old) < Date.now() ? old.start : null;
  const times = f.day ? B.free(s, f.day, minutes, nowIs(), old?.id) : [];
  if (past !== null && f.day === old!.day && !times.includes(past)) times.unshift(past); // a visit that has been keeps its time
  const start = times.includes(Number(f.start)) && f.start ? Number(f.start) : times[0];
  const put = (k: keyof typeof f) => (e: { target: { value: string } }) => (setWrong(""), setF({ ...f, [k]: e.target.value }));
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!f.who.trim()) return setWrong("Write who is coming.");
    if (start === undefined || !onBook({ id: old?.id ?? newId(), who: f.who, phone: f.phone.trim(), note: f.note.trim(), service: f.service, day: f.day, start, minutes })) setWrong("That time isn't free any more. Choose another.");
  };
  return (
    <Sheet title={old ? "Change the booking" : "Book someone in"} onClose={onClose} actions={<>{old ? <Button kind="danger" onClick={() => onCancel(old)}>Cancel booking</Button> : null}<Button kind="primary" type="submit" form="book" disabled={start === undefined}>{old ? "Save" : "Book"}</Button></>}>
      <form id="book" className="form" onSubmit={submit} noValidate>
        <Field label="Who?" autoFocus maxLength={80} autoComplete="off" value={f.who} onChange={put("who")} error={wrong || undefined} />
        <Field as="select" label="What for?" value={f.service} onChange={put("service")}>{s.services.map((x) => <option key={x.id} value={x.id}>{x.name}, {x.minutes} min</option>)}</Field>
        <div className="form-row"><Field label="Day" type="date" min={old ? undefined : today()} value={f.day} onChange={put("day")} /><Field as="select" label="Time" value={start ?? ""} onChange={put("start")} disabled={!times.length}>{times.length ? times.map((t) => <option key={t} value={t}>{B.clock(t)}</option>) : <option value="">Nothing free</option>}</Field></div>
        {f.day && !times.length ? <p role="status">{B.openOn(s, f.day) ? "No free time is left on this day." : "You're closed on this day."} Choose another day.</p> : null}
        <Field label="Phone, if you like" type="tel" maxLength={30} autoComplete="off" value={f.phone} onChange={put("phone")} />
        <Field label="Note, if you like" maxLength={200} value={f.note} onChange={put("note")} />
      </form>
    </Sheet>
  );
}

function Services({ s, onSet, say }: { s: B.State; onSet: (x: B.Service[]) => void; say: (t: string, undo?: () => void) => void }) {
  const [f, setF] = useState({ name: "", minutes: "30", price: "" }), [wrong, setWrong] = useState("");
  const add = (e: FormEvent) => {
    e.preventDefault();
    const minutes = Number(f.minutes), cents = f.price.trim() ? centsOf(f.price) : 0;
    if (!f.name.trim() || cents === null) return setWrong(cents === null ? "Write a price, like 30 or 27.50." : "Write a name for it.");
    onSet([...s.services, { id: newId(), name: f.name.trim(), minutes, cents }]);
    setF({ name: "", minutes: "30", price: "" });
    setWrong("");
  };
  return (
    <><h1>Services</h1>
      <ul className="rows">{s.services.map((x) => <Row key={x.id} title={x.name} note={`${x.minutes} minutes${x.cents ? ` · ${moneyOf(x.cents)}` : ""}`} end={s.services.length > 1 ? <Button kind="ghost" icon aria-label={`Remove ${x.name}`} onClick={() => (onSet(s.services.filter((y) => y !== x)), say(`${x.name} removed`, () => onSet(s.services)))}><X size={18} aria-hidden="true" /></Button> : undefined} />)}</ul>
      <form className="card box-pad" onSubmit={add} noValidate><h2>Add a service</h2><Field label="Name" maxLength={60} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} error={wrong || undefined} /><div className="form-row"><Field as="select" label="How long?" value={f.minutes} onChange={(e) => setF({ ...f, minutes: e.target.value })}>{[15, 30, 45, 60, 75, 90, 120, 180].map((m) => <option key={m} value={m}>{m} minutes</option>)}</Field><Field label="Price, if you like" inputMode="decimal" value={f.price} onChange={(e) => setF({ ...f, price: e.target.value })} /></div><Button type="submit" kind="primary">Add service</Button></form></>
  );
}

function DayHours({ name, open, onSet }: { name: string; open: B.Hours[number]; onSet: (h: B.Hours[number]) => void }) {
  const [f, setF] = useState<[string, string]>(open ? [B.clock(open[0]), B.clock(open[1])] : ["09:00", "17:00"]);
  const from = B.minutesOf(f[0]), to = B.minutesOf(f[1]), good = from !== null && to !== null && from < to;
  const change = (n: 0 | 1, v: string) => { const x: [string, string] = n ? [f[0], v] : [v, f[1]]; setF(x); const a = B.minutesOf(x[0]), b = B.minutesOf(x[1]); if (a !== null && b !== null && a < b) onSet([a, b]); };
  return <div className="form"><Switch label={name} on={Boolean(open)} onChange={(on) => onSet(on ? (good ? [from!, to!] : [540, 1020]) : null)} />{open ? <div className="form-row"><Field label={`${name}, from`} type="time" value={f[0]} onChange={(e) => change(0, e.target.value)} /><Field label={`${name}, to`} type="time" value={f[1]} onChange={(e) => change(1, e.target.value)} error={good ? undefined : "This must be later than the start."} /></div> : null}</div>;
}
