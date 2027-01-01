import { useState, type FormEvent } from "react";
import { ChartLine, List, Plus, Upload, X } from "lucide-react";
import { AppShell, Button, Choice, EmptyState, Field, Finder, LineChart, RankBars, Row, Sheet, Stat, useToast } from "#src/components/index.ts";
import { show, today } from "#src/lib/dates.ts";
import { find } from "#src/lib/find.ts";
import { newId } from "#src/lib/stored.ts";
import { useSaved } from "#src/online/account.ts";
import * as D from "./logic.ts";

// Your own numbers: write them down or bring a spreadsheet, and see how it's going.
const NAME = "Clear Numbers";
const SCREENS = [{ id: "look", name: "Overview", icon: ChartLine }, { id: "rows", name: "All numbers", icon: List }] as const;
const PERIODS = [["30", "30 days"], ["90", "90 days"], ["365", "1 year"]] as const;

export default function Dashboard() {
  const { value: s, set, saved } = useSaved("dashboard:v1", D.revive);
  const [at, go] = useState<(typeof SCREENS)[number]["id"]>("look");
  const [period, setPeriod] = useState<D.Period>("30"), [group, setGroup] = useState(""), [words, setWords] = useState(""), [many, setMany] = useState(50);
  const [open, setOpen] = useState<null | "add" | "file">(null);
  const [close] = useState(() => () => setOpen(null));
  const { say, toast } = useToast();
  const now = today(), names = [...new Set(s.rows.map((r) => r.group).filter(Boolean))].sort();
  const mine = group ? s.rows.filter((r) => r.group === group) : s.rows, o = D.overview(mine, period, now), money = (n: number) => D.say(n, s.unit);
  const hits = find(s.rows, { words, text: (r) => `${r.what} ${r.group} ${r.day}`, only: { group } }).sort((a, b) => b.day.localeCompare(a.day));
  const sample = s.rows.some((r) => r.id.startsWith("sample-"));
  const none = <EmptyState title="No numbers yet" text="Write one down, or bring a spreadsheet you already have." action={<div className="do"><Button kind="primary" onClick={() => setOpen("add")}>Add a number</Button><Button onClick={() => setOpen("file")}>Bring a spreadsheet</Button><Button onClick={() => set({ ...s, rows: D.examples(now) })}>Try with examples</Button></div>} />;
  return (
    <AppShell name={NAME} screens={SCREENS} at={at} onGo={go} saved={saved} data={s} onDelete={() => set({ ...s, rows: [] })} action={<Button kind="primary" onClick={() => setOpen("add")}><Plus size={18} aria-hidden="true" /> Add</Button>}>
      <h1>{at === "look" ? "Overview" : "All numbers"}</h1>
      {sample ? <p className="card box-pad split"><span>These are sample numbers, not real ones.</span><Button onClick={() => set({ ...s, rows: s.rows.filter((r) => !r.id.startsWith("sample-")) })}>Remove the samples</Button></p> : null}
      {!s.rows.length ? none : at === "look" ? (
        <>
          <div className="do"><Choice label="Period" options={PERIODS} value={period} onChange={setPeriod} />{names.length > 1 ? <Field as="select" label="Group" value={group} onChange={(e) => setGroup(e.target.value)}><option value="">All groups</option>{names.map((n) => <option key={n}>{n}</option>)}</Field> : null}</div>
          <div className="stats"><Stat label="Total" note={o.change === null ? "Nothing before this to compare with" : `${o.change > 0 ? "+" : ""}${o.change}% against the ${period} days before`}>{money(o.total)}</Stat><Stat label="How many">{o.count}</Stat><Stat label="On average">{money(o.each)}</Stat></div>
          <section className="card box-pad"><h2>Over time, by {period === "30" ? "day" : period === "90" ? "week" : "month"}</h2>
            {o.count ? <LineChart key={period} label={`Total by ${period === "30" ? "day" : period === "90" ? "week" : "month"}`} format={money} points={D.line(mine, period, now).map((p) => ({ name: show(p.day, period === "365" ? { month: "short", year: "2-digit" } : { day: "numeric", month: "short" }), value: p.amount }))} names={3} /> : <p>Nothing in this period. Choose a longer one.</p>}</section>
          {!group && o.count ? <section className="card box-pad"><h2>By group</h2><RankBars label="Total by group" format={money} points={D.groups(o.now).map((g) => ({ name: g.name, value: g.amount }))} /></section> : null}
        </>
      ) : (
        <>
          <Finder what="numbers" words={words} onWords={setWords} count={hits.length} filters={[{ id: "group", label: "Group", value: group, options: [["", "All groups"], ...names.map((n) => [n, n] as const)] }]} onFilter={(_, v) => setGroup(v)} />
          <ul className="rows">{hits.slice(0, many).map((r) => <Row key={r.id} title={r.what || r.group || "Number"} note={`${show(r.day, { day: "numeric", month: "short", year: "numeric" })}${r.group && r.what ? ` · ${r.group}` : ""}`} end={<><strong>{money(r.amount)}</strong><Button kind="ghost" icon aria-label={`Remove ${r.what || "this number"}, ${show(r.day)}`} onClick={() => (set({ ...s, rows: s.rows.filter((x) => x !== r) }), say("Removed", () => set(s)))}><X size={18} aria-hidden="true" /></Button></>} />)}</ul>
          {hits.length > many ? <Button onClick={() => setMany(many + 50)}>Show 50 more</Button> : null}
          <div className="card box-pad"><Field label="What are these numbers in?" hint="€, $, hours, km... Leave it empty for plain numbers." maxLength={12} value={s.unit} onChange={(e) => set({ ...s, unit: e.target.value })} /><Button onClick={() => setOpen("file")}><Upload size={18} aria-hidden="true" /> Bring a spreadsheet</Button></div>
        </>
      )}
      {open === "add" ? <Add groups={names} onClose={close} onAdd={(r) => (set({ ...s, rows: [...s.rows, r] }), setOpen(null), say("Added"))} /> : null}
      {open === "file" ? <Bring onClose={close} onRows={(rows) => (set({ ...s, rows: [...s.rows, ...rows] }), setOpen(null), say(`${rows.length} added`, () => set(s)))} /> : null}
      {toast}
    </AppShell>
  );
}

function Add({ groups, onClose, onAdd }: { groups: string[]; onClose: () => void; onAdd: (r: D.Row) => void }) {
  const [f, setF] = useState({ amount: "", what: "", group: "", day: today() }), [tried, setTried] = useState(false);
  const amount = D.amountOf(f.amount), put = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const submit = (e: FormEvent) => { e.preventDefault(); setTried(true); if (amount !== null && f.day) onAdd({ id: newId(), day: f.day, amount, what: f.what.trim(), group: f.group.trim() }); };
  return (
    <Sheet title="Add a number" onClose={onClose} actions={<Button kind="primary" type="submit" form="number">Add</Button>}>
      <form id="number" className="form" onSubmit={submit} noValidate>
        <Field label="How much?" autoFocus inputMode="decimal" value={f.amount} onChange={put("amount")} error={tried && amount === null ? "Write a number, like 12 or 12.50." : undefined} />
        <Field label="What was it?" maxLength={120} value={f.what} onChange={put("what")} />
        <div className="form-row"><Field label="Group" maxLength={40} list="groups" value={f.group} onChange={put("group")} /><Field label="Day" type="date" value={f.day} onChange={put("day")} error={f.day ? undefined : "Choose a day."} /></div><datalist id="groups">{groups.map((g) => <option key={g} value={g} />)}</datalist>
      </form>
    </Sheet>
  );
}

function Bring({ onClose, onRows }: { onClose: () => void; onRows: (r: D.Row[]) => void }) {
  const [text, setText] = useState(""), r = text.trim() ? D.readCsv(text, () => newId()) : null;
  return (
    <Sheet title="Bring a spreadsheet" onClose={onClose} actions={<Button kind="primary" disabled={!r?.rows.length} onClick={() => onRows(r!.rows)}>{r?.rows.length ? `Add ${r.rows.length}` : "Add"}</Button>}>
      <div className="form"><p>In your spreadsheet, choose <strong>Save as CSV</strong>. The first line names the columns: day, amount, what, group. The file stays on this device.</p>
        <label className="btn btn-quiet photo-btn"><Upload size={18} aria-hidden="true" /> Choose a file<input type="file" accept=".csv,text/csv,text/plain" onChange={(e) => void e.target.files?.[0]?.text().then(setText)} /></label>
        <Field as="textarea" label="Or paste it here" rows={5} placeholder={"day,amount,what,group\n2026-05-04,89,Lamp,Lights"} value={text} onChange={(e) => setText(e.target.value)} />
        {r ? <p role="status">{r.error ?? `${r.rows.length} ready to add.${r.bad.length ? ` ${r.bad.length} couldn't be read: line ${r.bad.slice(0, 5).join(", ")}${r.bad.length > 5 ? " and more" : ""}.` : ""}`}</p> : null}</div>
    </Sheet>
  );
}
