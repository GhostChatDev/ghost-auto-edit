import { useEffect, useRef, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "#src/components/Button.tsx";
import { Field } from "#src/components/parts.tsx";
import { barsOf, CARD_KINDS, CARDS, MOST_CARDS, split, wrongCard, type Card, type CardKind } from "#src/edit/cards.ts";

// The moving cards, by hand. A new one comes with an example in it, so it can be seen at once. shots: how many the film has, 0 before there is one.
export function Cards({ cards, set, shots = 0 }: { cards: Card[]; set: (c: Card[]) => void; shots?: number }) {
  const box = useRef<HTMLDivElement>(null), full = cards.length >= MOST_CARDS;
  const put = (n: number, c: Card) => set(cards.map((x, i) => (i === n ? c : x)));
  const add = (kind: CardKind) => { const k = CARDS[kind]; set([...cards, { kind, shot: 0, text: k.text, ...(k.sub ? { sub: k.sub } : {}), ...(k.items ? read(kind, k.items) : {}) }]); };
  return (
    <div className="ae-cards" ref={box} tabIndex={-1}>
      {cards.length ? <ol>{cards.map((c, n) => <One key={n} c={c} n={n} shots={shots} put={(x) => put(n, x)} out={() => { set(cards.filter((_, i) => i !== n)); box.current?.focus({ preventScroll: true }); }} />)}</ol> : <p className="muted">A name, a price, a quote: each comes in with its shot and goes again by itself.</p>}
      <div className="ae-ready" role="group" aria-label="Add a card">{CARD_KINDS.map((k) => <button key={k} type="button" disabled={full} title={CARDS[k].says} onClick={() => add(k)}><Plus size={15} aria-hidden="true" /> {CARDS[k].name}</button>)}</div>
      {full ? <p className="muted">{MOST_CARDS} cards are the most.</p> : null}
    </div>
  );
}

const read = (kind: CardKind, t: string): Pick<Card, "items" | "values"> => (kind === "bars" ? barsOf(t) ?? { items: [], values: [] } : { items: split(t) });
const shown = (c: Card) => (c.items ?? []).map((x, i) => (c.values ? `${x} ${c.values[i]}` : x)).join(", ");
const LABELS: Partial<Record<CardKind, [string, string]>> = { name: ["Name", "Who that is"], price: ["Price", "For what"], quote: ["What was said", "Who said it"], number: ["Number", "Of what"], count: ["Last word", ""] };

function One({ c, n, shots, put, out }: { c: Card; n: number; shots: number; put: (c: Card) => void; out: () => void }) {
  const k = CARDS[c.kind], [main, small] = LABELS[c.kind] ?? ["Words", ""], list = shown(c), [typed, setTyped] = useState(list);
  // What is being typed stays as it is; only another list from outside takes its place.
  useEffect(() => { setTyped((t) => (shown({ ...c, ...read(c.kind, t) }) === list ? t : list)); }, [list, c.kind]);
  return (
    <li>
      <div><strong>{k.name}</strong><Button kind="ghost" icon aria-label={`Take out card ${n + 1}, ${k.name}`} onClick={out}><Trash2 size={18} aria-hidden="true" /></Button></div>
      <Field label={main} maxLength={120} value={c.text ?? ""} onChange={(e) => put({ ...c, text: e.target.value })} />
      {small ? <Field label={small} maxLength={80} value={c.sub ?? ""} onChange={(e) => put({ ...c, sub: e.target.value })} /> : null}
      {k.items ? <Field label={c.kind === "bars" ? "Names and numbers" : "Points"} maxLength={200} placeholder={k.items} value={typed} onChange={(e) => { setTyped(e.target.value); put({ ...c, ...read(c.kind, e.target.value) }); }} /> : null}
      {c.kind === "count" ? <Field as="select" label="Counts from" value={String(c.from ?? 3)} onChange={(e) => put({ ...c, from: Number(e.target.value) })}>{[3, 5, 9].concat([3, 5, 9].includes(c.from ?? 3) ? [] : [c.from!]).map((x) => <option key={x} value={x}>{x}</option>)}</Field> : null}
      <Field as="select" label="Where" value={String(c.shot)} onChange={(e) => put({ ...c, shot: Number(e.target.value) })}><option value="0">Where it fits</option>{Array.from({ length: Math.max(shots || 12, c.shot) }, (_, i) => <option key={i} value={i + 1}>Shot {i + 1}</option>)}</Field>
      {wrongCard(c) ? <p className="ae-wrong">{wrongCard(c)}</p> : null}
    </li>
  );
}
