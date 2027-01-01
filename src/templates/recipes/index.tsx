import { useState, type FormEvent } from "react";
import { ArrowLeft, CookingPot, Plus, Trash2 } from "lucide-react";
import { AppShell, Button, EmptyState, Field, Meter, Row, Sheet, Stepper, useToast } from "#src/components/index.ts";
import { newId } from "#src/lib/stored.ts";
import { useSaved } from "#src/online/account.ts";
import { changeScreen } from "#src/motion/index.tsx";
import * as R from "./logic.ts";

// Your recipes, for as many people as are coming, one big step at a time.
const NAME = "Recipe Box";
const SCREENS = [{ id: "all", name: "Recipes", icon: CookingPot }] as const;
const SOUP: R.Recipe = { id: "soup", name: "Lemon and white bean soup", serves: 4, things: ["2 leeks", "1 1/2 l stock", "500 g white beans, cooked", "1 lemon", "Olive oil and salt"], steps: ["Slice the leeks. Cook them slowly in oil for ten minutes, until they're soft.", "Add the beans and the stock. Let it simmer for fifteen minutes.", "Mash a third of it in the pot, so it gets thick.", "Add all of the lemon, juice and peel. Taste it, then add salt."] };
const EGGS: R.Recipe = { id: "eggs", name: "Eggs in tomatoes", serves: 2, things: ["400 g tomatoes", "4 eggs", "1 onion", "1/2 tsp chilli"], steps: ["Fry the onion until it's gold.", "Add tomatoes and chilli, and cook until thick.", "Make four hollows, break in the eggs, and put a lid on for five minutes."] };

export default function Recipes() {
  const { value: rs, set, saved } = useSaved("recipes:v1", R.revive);
  const [open, setOpen] = useState<string | null>(null);
  const [people, setPeople] = useState(4);
  const [step, setStep] = useState<number | null>(null);
  const [adding, setAdding] = useState(false);
  const [close] = useState(() => () => setAdding(false));
  const { say, toast } = useToast();
  const r = rs.find((x) => x.id === open);
  const look = (x: R.Recipe) => changeScreen(() => (setOpen(x.id), setPeople(x.serves), setStep(null)));
  const drop = (x: R.Recipe) => (setOpen(null), set(rs.filter((y) => y !== x)), say(`${x.name} deleted`, () => set(rs)));
  return (
    <AppShell name={NAME} screens={SCREENS} at="all" onGo={() => undefined} saved={saved} data={rs} onDelete={() => (set([]), setOpen(null))} action={<Button kind="primary" onClick={() => setAdding(true)}><Plus size={18} aria-hidden="true" /> Recipe</Button>}>
      {r && step !== null ? (
        <>
          <div className="split"><h1>{r.name}</h1><Button kind="ghost" onClick={() => setStep(null)}>Stop cooking</Button></div>
          <Meter label="Steps" value={step + 1} max={r.steps.length} />
          <section className="card box-pad"><p className="muted">Step {step + 1} of {r.steps.length}</p><p className="cook enter" key={step} aria-live="polite">{r.steps[step]}</p></section>
          <div className="split"><Button disabled={!step} onClick={() => setStep(step - 1)}>Back</Button>{step + 1 < r.steps.length ? <Button kind="primary" onClick={() => setStep(step + 1)}>Next step</Button> : <Button kind="primary" onClick={() => (setStep(null), say("Done. Enjoy it."))}>It's ready</Button>}</div>
        </>
      ) : r ? (
        <>
          <div className="split"><Button kind="ghost" onClick={() => changeScreen(() => setOpen(null))}><ArrowLeft size={18} aria-hidden="true" /> All recipes</Button><Button kind="ghost" icon aria-label="Delete this recipe" onClick={() => drop(r)}><Trash2 size={18} aria-hidden="true" /></Button></div>
          <h1>{r.name}</h1>
          <div className="split"><span>For how many?</span><Stepper label="People" value={people} max={20} onChange={setPeople} /></div>
          <section className="card box-pad"><h2>You need</h2><ul>{r.things.map((x, i) => <li key={i}>{R.scale(x, r.serves, people)}</li>)}</ul></section>
          <Button kind="primary" onClick={() => setStep(0)}>Start cooking</Button>
        </>
      ) : (
        <><h1>Recipes</h1>{rs.length ? <ul className="rows">{rs.map((x) => <Row key={x.id} title={x.name} note={`For ${x.serves} · ${x.steps.length} steps`} onOpen={() => look(x)} />)}</ul> : <EmptyState title="No recipes yet" text="Start with the one you cook most, so it's never lost again." action={<div className="do"><Button kind="primary" onClick={() => setAdding(true)}>Add a recipe</Button><Button onClick={() => set([SOUP, EGGS])}>Try with examples</Button></div>} />}</>
      )}
      {adding ? <AddRecipe onClose={close} onAdd={(x) => (set([...rs, x]), setAdding(false), look(x))} /> : null}
      {toast}
    </AppShell>
  );
}

function AddRecipe({ onClose, onAdd }: { onClose: () => void; onAdd: (r: R.Recipe) => void }) {
  const [f, setF] = useState({ name: "", things: "", steps: "" });
  const [serves, setServes] = useState(4);
  const r = { name: f.name.trim(), serves, things: R.linesOf(f.things), steps: R.linesOf(f.steps) };
  const put = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  return (
    <Sheet title="New recipe" onClose={onClose} actions={<Button kind="primary" type="submit" form="recipe" disabled={!R.good(r)}>Save</Button>}>
      <form id="recipe" className="box-pad" style={{ padding: 0 }} onSubmit={(e: FormEvent) => (e.preventDefault(), R.good(r) && onAdd({ id: newId(), ...r }))}>
        <Field label="Name" autoFocus maxLength={80} value={f.name} onChange={put("name")} />
        <div className="split"><span>For how many?</span><Stepper label="People" value={serves} max={20} onChange={setServes} /></div>
        <Field as="textarea" label="What you need" hint="One on each line, the amount first: 200 g flour" value={f.things} onChange={put("things")} />
        <Field as="textarea" label="Steps" hint="One on each line" value={f.steps} onChange={put("steps")} />
      </form>
    </Sheet>
  );
}
