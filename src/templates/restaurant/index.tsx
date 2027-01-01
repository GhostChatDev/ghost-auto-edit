import { useEffect, useState, type FormEvent } from "react";
import { Art, Button, Field } from "#src/components/index.ts";
import { addDays, show, today } from "#src/lib/dates.ts";
import { usePath, type Page } from "#src/lib/site.tsx";
import { Reveal } from "#src/motion/index.tsx";
import { Band, FindUs, Grid, Hero, LetterState, PriceList, Sent, Site, useLetter } from "#src/web/index.tsx";
import { problems } from "#src/web/letter.ts";
import { AHEAD, ask, canAsk, MOST, nextOpen, OPEN, times } from "./logic.ts";

// A restaurant with a menu, a place to find it and a way to ask for a table. Opening times are in logic.ts.
const NAME = "Olive Yard";
const PHONE = "555 0117";
const EMAIL = "table@example.com";
const PLACE = "12 Mill Lane";
const MENU: { title: string; items: [name: string, price: string, note?: string][] }[] = [
  { title: "To share", items: [["Warm bread, green oil", "€5"], ["Burnt aubergine, yoghurt", "€9", "Has milk"], ["Fried courgette, lemon", "€9", "Has gluten"]] },
  { title: "Bigger plates", items: [["Lamb, white beans", "€24"], ["Whole sea bream", "€26", "Has fish"], ["Leek pie", "€18", "Has gluten and milk"]] },
  { title: "After", items: [["Orange cake", "€8", "Has egg and nuts"], ["Two cheeses, quince", "€11", "Has milk"]] },
];
const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
export const pages: Page[] = [
  { path: "/", title: `${NAME}, a kitchen with a yard`, description: "Plates to share, cooked over a fire. Open Wednesday to Sunday." },
  { path: "/menu/", title: `Menu · ${NAME}`, description: "What we cook now, with prices." },
  { path: "/visit/", title: `Find us · ${NAME}`, description: "Where we are and when we're open." },
  { path: "/table/", title: `Ask for a table · ${NAME}`, description: `Tables for one to ${MOST} people.` },
];
const Hours = () => <PriceList title="When we're open" items={DAYS.map((d, i) => { const o = OPEN[i]; return [d, o ? `${o[0]} to ${o[1]}` : "Closed"] as const; })} />;

export default function Restaurant() {
  const path = usePath(), tel = `tel:${PHONE.replace(/\s/g, "")}`;
  return (
    <Site name={NAME} links={[["Menu", "/menu/"], ["Find us", "/visit/"]]} action={["Ask for a table", "/table/"]} foot={<p>{NAME}, {PLACE}. Call {PHONE}. Sample restaurant: put your own details here.</p>}>
      {path === "/menu/" ? (
        <><Hero layout="type" title="Menu" text="Tell us about allergies when you order. The kitchen uses nuts, milk, egg, fish and gluten." />
          <Band title="What we cook now"><Grid min={300}>{MENU.map((m, i) => <Reveal key={m.title} i={i}><PriceList {...m} /></Reveal>)}</Grid></Band></>
      ) : path === "/visit/" ? (
        <><Hero layout="type" title="Find us" text={`${PLACE}. The door is in the yard, behind the blue gate.`} actions={[[`Call ${PHONE}`, tel]]} />
          <Band title="Hours and address"><Grid min={320}><Hours /><FindUs place={PLACE} picture={<Art name="flat" />} /></Grid></Band></>
      ) : path === "/table/" ? (
        <><Hero layout="type" title="Ask for a table" text={`For one to ${MOST} people, up to ${AHEAD} days ahead. For today, call ${PHONE}.`} /><Band><TableForm /></Band></>
      ) : (
        <><Hero layout="poster" tone="ink" title="Dinner in the yard" text="Plates to share, cooked over a fire." actions={[["Ask for a table", "/table/"], ["See the menu", "/menu/"]]} art={<Art name="plate" />} />
          <Band title="A few things we cook"><Grid min={320}><Reveal><PriceList items={MENU[0].items} /></Reveal><Reveal i={1}><PriceList items={MENU[1].items} /></Reveal></Grid></Band>
          <Band tone="sage" title="When and where"><Grid min={320}><Hours /><div className="read"><p>{PLACE}. The door is in the yard, behind the blue gate.</p><p>We keep a few tables for people who walk in.</p></div></Grid></Band></>
      )}
    </Site>
  );
}

function TableForm() {
  const [f, setF] = useState({ name: "", email: "", day: "", time: "", people: "2", note: "", trap: "" });
  const [now, setNow] = useState(""), [wrong, setWrong] = useState<{ name?: string; email?: string }>({});
  const { state, post } = useLetter(EMAIL, "Table");
  useEffect(() => { const d = today(); setNow(d); setF((x) => ({ ...x, day: nextOpen(d) })); }, []); // the page is built on another day than it's read
  const list = f.day ? times(f.day) : [], time = list.includes(f.time) ? f.time : list[0], good = Boolean(now) && canAsk(f.day, now);
  const put = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const send = async (e: FormEvent) => {
    e.preventDefault();
    const l = ask({ ...f, time, people: Number(f.people) }), bad = problems(l);
    setWrong(bad);
    if (good && !bad.name && !bad.email) await post(l, f.trap);
  };
  if (state === "sent") return <Sent email={f.email} />;
  return (
    <form className="contact card" onSubmit={(e) => void send(e)} noValidate>
      <Field label="Day" type="date" min={now ? addDays(now, 1) : undefined} max={now ? addDays(now, AHEAD) : undefined} value={f.day} onChange={put("day")} error={now && !good ? (f.day && f.day > now && f.day <= addDays(now, AHEAD) ? `We're closed on ${show(f.day, { weekday: "long" })}. Choose another day.` : "Choose a day from tomorrow on.") : undefined} />
      <div className="form-row"><Field as="select" label="Time" value={time ?? ""} disabled={!good} onChange={put("time")}>{good ? list.map((t) => <option key={t}>{t}</option>) : <option value="">Choose a day first</option>}</Field><Field as="select" label="People" value={f.people} onChange={put("people")}>{Array.from({ length: MOST }, (_, i) => <option key={i}>{i + 1}</option>)}</Field></div>
      <Field label="Your name" autoComplete="name" maxLength={200} value={f.name} onChange={put("name")} error={wrong.name} />
      <Field label="Your email" type="email" autoComplete="email" maxLength={320} value={f.email} onChange={put("email")} error={wrong.email} />
      <Field as="textarea" label="Anything we should know? Allergies, a pram, a birthday" rows={3} maxLength={1000} value={f.note} onChange={put("note")} />
      <input hidden name="website" autoComplete="off" value={f.trap} onChange={put("trap")} />
      <Button kind="primary" type="submit" disabled={state === "sending"}>{state === "sending" ? "Sending" : "Ask for this table"}</Button>
      <p className="muted">The table is yours once we've answered.</p>
      <LetterState state={state} email={EMAIL} />
    </form>
  );
}
