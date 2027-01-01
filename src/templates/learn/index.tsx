import { useState, type FormEvent } from "react";
import { Layers, Plus, X, Zap } from "lucide-react";
import { AppShell, Badge, Button, EmptyState, Field, Row, Stat, useToast } from "#src/components/index.ts";
import { addDays, today } from "#src/lib/dates.ts";
import { newId } from "#src/lib/stored.ts";
import { useSaved } from "#src/online/account.ts";
import * as C from "./logic.ts";

// Flash cards that come back just before you'd forget them.
const NAME = "Card Box";
const SCREENS = [{ id: "ask", name: "Practise", icon: Zap }, { id: "cards", name: "Cards", icon: Layers }] as const;
const WORDS = [["la lluvia", "the rain"], ["despacio", "slowly"], ["la llave", "the key"], ["todavía", "still, yet"], ["cerca", "near"]];

export default function Learn() {
  const { value: cs, set, saved } = useSaved("learn:v1", C.revive);
  const [at, go] = useState<(typeof SCREENS)[number]["id"]>("ask");
  const [up, setUp] = useState(false);
  const [f, setF] = useState({ front: "", back: "" });
  const { say, toast } = useToast();
  const day = today(), queue = C.due(cs, day), card = queue[0];
  const answer = (right: boolean) => (set(C.answer(cs, card.id, right, day, addDays)), setUp(false));
  const add = (e: FormEvent) => { e.preventDefault(); const next = C.add(cs, newId(), f.front, f.back, day); if (next !== cs) (set(next), setF({ front: "", back: "" }), say("Card added")); };
  const examples = () => set(WORDS.reduce((a, [x, y]) => C.add(a, newId(), x, y, day), cs));
  return (
    <AppShell name={NAME} screens={SCREENS} at={at} onGo={go} saved={saved} data={cs} onDelete={() => set([])}>
      {at === "ask" ? (
        <>
          <h1 className="visually-hidden">Practise</h1>
          {card ? (
            <>
              <div className="split"><strong>{queue.length === 1 ? "Last one" : `${queue.length} to go`}</strong><Badge>Box {card.box} of 5</Badge></div>
              <button type="button" key={`${card.id}${up}`} className="card flash enter" onClick={() => setUp(!up)}>{up ? card.back : card.front}<small>{up ? card.front : "Say it out loud, then tap to check"}</small></button>
              {up ? <div className="form-row"><Button onClick={() => answer(false)}>Not yet</Button><Button kind="primary" onClick={() => answer(true)}>I knew it</Button></div> : <Button kind="primary" onClick={() => setUp(true)}>Show the answer</Button>}
            </>
          ) : cs.length ? <><EmptyState title="Done for today" text="Cards come back when you're about to forget them. See you tomorrow." /><section className="card box-pad form-row"><Stat label="Cards">{cs.length}</Stat><Stat label="Known well">{C.known(cs)}</Stat></section></>
            : <EmptyState title="Nothing to practise yet" text="Add a few cards: a word and what it means, a date and what happened." action={<div className="do"><Button kind="primary" onClick={() => go("cards")}>Add cards</Button><Button onClick={examples}>Try with examples</Button></div>} />}
        </>
      ) : (
        <>
          <h1>Cards</h1>
          <form className="card box-pad" onSubmit={add}><div className="form-row"><Field label="Front" maxLength={120} placeholder="la lluvia" value={f.front} onChange={(e) => setF({ ...f, front: e.target.value })} /><Field label="Back" maxLength={200} placeholder="the rain" value={f.back} onChange={(e) => setF({ ...f, back: e.target.value })} /></div><Button kind="primary" type="submit" disabled={!f.front.trim() || !f.back.trim()}><Plus size={18} aria-hidden="true" /> Add card</Button></form>
          <ul className="rows">{cs.map((c) => <Row key={c.id} title={c.front} note={c.back} end={<><Badge>Box {c.box}</Badge><Button kind="ghost" icon aria-label={`Delete ${c.front}`} onClick={() => (set(cs.filter((x) => x !== c)), say(`${c.front} deleted`, () => set(cs)))}><X size={18} aria-hidden="true" /></Button></>} />)}</ul>
        </>
      )}
      {toast}
    </AppShell>
  );
}
