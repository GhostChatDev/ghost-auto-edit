import { useState, type FormEvent } from "react";
import { ChartColumn, Plus, SlidersHorizontal, Wallet, X } from "lucide-react";
import { AppShell, Bars, Button, EmptyState, Field, Meter, Row, Sheet, Stat, useToast } from "#src/components/index.ts";
import { addDays, show, today } from "#src/lib/dates.ts";
import { newId } from "#src/lib/stored.ts";
import { useSaved } from "#src/online/account.ts";
import { CountUp } from "#src/motion/index.tsx";
import * as B from "./logic.ts";

// Set an amount for each group, write down what you spend, see what's left.
const NAME = "Simple Budget";
const SCREENS = [{ id: "month", name: "This month", icon: Wallet }, { id: "days", name: "All spending", icon: ChartColumn }, { id: "limits", name: "Limits", icon: SlidersHorizontal }] as const;

export default function Budget() {
  const { value: s, set, saved } = useSaved("budget:v1", B.revive);
  const [at, go] = useState<(typeof SCREENS)[number]["id"]>("month");
  const [adding, setAdding] = useState(false);
  const { say, toast } = useToast();
  const month = B.monthOf(today());
  const sum = B.summary(s, month), list = B.inMonth(s, month);
  const [close] = useState(() => () => setAdding(false));
  const drop = (x: B.Spend) => (set(B.remove(s, x.id)), say(`${x.what} removed`, () => set(s)));
  const examples = () => set([["Market", 3240, "food", 0], ["Bus pass", 4900, "travel", 1], ["Cinema", 1850, "fun", 1], ["Light bulbs", 1290, "home", 2]].reduce((a, [what, cents, group, ago]) => B.add(a, { id: newId(), what, cents, group, day: B.monthOf(addDays(today(), -(ago as number))) === month ? addDays(today(), -(ago as number)) : today() } as B.Spend), s));
  const rows = (xs: B.Spend[]) => <ul className="rows">{xs.map((x) => <Row key={x.id} title={x.what} note={`${show(x.day)} · ${s.groups.find((g) => g.id === x.group)?.name}`} end={<><strong>{B.money(x.cents)}</strong><Button kind="ghost" icon aria-label={`Remove ${x.what}`} onClick={() => drop(x)}><X size={18} aria-hidden="true" /></Button></>} />)}</ul>;
  const none = <EmptyState title="Nothing spent yet" text="Write down the next thing you buy. It takes five seconds." action={<div className="do"><Button kind="primary" onClick={() => setAdding(true)}>Add spending</Button><Button onClick={examples}>Try with examples</Button></div>} />;
  return (
    <AppShell name={NAME} screens={SCREENS} at={at} onGo={go} saved={saved} data={s} onDelete={() => set(B.fresh())} action={<Button kind="primary" onClick={() => setAdding(true)}><Plus size={18} aria-hidden="true" /> Add</Button>}>
      {at === "month" ? (
        <>
          <h1 className="visually-hidden">This month</h1>
          <Stat label={sum.left < 0 ? "Over by" : "Left this month"} note={`${B.money(sum.spent)} spent of ${B.money(sum.limit)}`}><CountUp to={Math.abs(sum.left)} format={B.money} /></Stat>
          <section className="card box-pad" aria-label="Groups">{s.groups.map((g) => { const n = B.spentOn(s, g.id, month); return <div key={g.id}><div className="split"><strong>{g.name}</strong><span>{n > g.limit ? `${B.money(n - g.limit)} over` : `${B.money(g.limit - n)} left`}</span></div><Meter label={`${g.name}: spent`} value={n} max={g.limit} /></div>; })}</section>
          {list.length ? <section><h2>Latest</h2>{rows(list.slice(0, 4))}</section> : none}
        </>
      ) : at === "days" ? (
        <><h1>All spending this month</h1>{list.length ? <><section className="card box-pad"><Bars label="Spent by group" format={(n) => `€${Math.round(n / 100)}`} bars={s.groups.map((g) => ({ name: g.name, value: B.spentOn(s, g.id, month) }))} /></section>{rows(list)}</> : none}</>
      ) : (
        <><h1>Monthly limits</h1><section className="card box-pad">{s.groups.map((g) => <Limit key={g.id} g={g} onSet={(n) => (set(B.setLimit(s, g.id, n)), say(`${g.name}: ${B.money(n)} a month`))} />)}</section></>
      )}
      {adding ? <AddSheet groups={s.groups} onClose={close} onAdd={(x) => (set(B.add(s, x)), setAdding(false), say(`${x.what} added`))} /> : null}
      {toast}
    </AppShell>
  );
}

function Limit({ g, onSet }: { g: B.Group; onSet: (n: number) => void }) {
  const [text, setText] = useState((g.limit / 100).toFixed(2));
  const n = B.cents(text);
  return <Field label={g.name} inputMode="decimal" value={text} onChange={(e) => setText(e.target.value)} onBlur={() => n && n !== g.limit && onSet(n)} error={n ? undefined : "Write an amount, like 250 or 99.50."} />;
}

function AddSheet({ groups, onClose, onAdd }: { groups: B.Group[]; onClose: () => void; onAdd: (x: B.Spend) => void }) {
  const [f, setF] = useState({ what: "", much: "", group: groups[0].id, day: today() });
  const [tried, setTried] = useState(false);
  const cents = B.cents(f.much);
  const put = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (cents && f.day) onAdd({ id: newId(), what: f.what.trim() || groups.find((g) => g.id === f.group)!.name, cents, group: f.group, day: f.day });
  };
  return (
    <Sheet title="Add spending" onClose={onClose} actions={<Button kind="primary" type="submit" form="spend">Add</Button>}>
      <form id="spend" className="box-pad" style={{ padding: 0 }} onSubmit={submit} noValidate>
        <Field label="How much?" autoFocus inputMode="decimal" placeholder="12.50" value={f.much} onChange={put("much")} error={tried && !cents ? "Write an amount, like 12 or 12.50." : undefined} />
        <Field label="What for?" maxLength={60} placeholder="Lunch" value={f.what} onChange={put("what")} />
        <div className="form-row"><Field as="select" label="Group" value={f.group} onChange={put("group")}>{groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</Field><Field label="Day" type="date" value={f.day} onChange={put("day")} /></div>
      </form>
    </Sheet>
  );
}
