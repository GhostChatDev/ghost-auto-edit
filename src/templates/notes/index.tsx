import { useEffect, useRef, useState } from "react";
import { ArrowLeft, NotebookPen, Pin, PinOff, Plus, Trash2 } from "lucide-react";
import { AppShell, Badge, Button, EmptyState, Field, Row, useToast } from "#src/components/index.ts";
import { dayOf, show } from "#src/lib/dates.ts";
import { newId } from "#src/lib/stored.ts";
import { useAccount, useSaved } from "#src/online/account.ts";
import { removePhoto } from "#src/online/photos.ts";
import { bin, sweep } from "./trash.ts";
import { changeScreen } from "#src/motion/index.tsx";
import * as N from "./logic.ts";
import { NotePhoto } from "./Photo.tsx";

// Notes that open at once and save as you type. The first line is the title.
const NAME = "Quick Notes";
const SCREENS = [{ id: "all", name: "Notes", icon: NotebookPen }] as const;

export default function Notes() {
  const { value: ns, set, saved } = useSaved("notes:v1", N.revive);
  const latest = useRef(ns);
  latest.current = ns; // a photo arrives after its upload: add it to what is there by then
  const [open, setOpen] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const { say, toast } = useToast();
  const me = useAccount().who?.id, quiet = !toast;
  // Once no Undo is showing, photos that are on no note any more are deleted online.
  useEffect(() => {
    if (me && quiet) void sweep(localStorage, () => latest.current, removePhoto, me);
  }, [me, quiet, ns]);
  const n = ns.find((x) => x.id === open), found = N.find(N.tidy(ns), q);
  const write = () => { const id = newId(); set(N.save(ns, id, "", Date.now())); changeScreen(() => setOpen(id)); };
  const back = () => changeScreen(() => (set(N.tidy(ns)), setOpen(null)));
  const drop = (x: N.Note) => { const was = ns; bin(localStorage, [x]); set(ns.filter((y) => y !== x)); setOpen(null); say("Note deleted", () => set(was)); };
  const examples = () => set([["Paint for the hall\nThe green one. Two tins, not one.\nAsk about the brush too.", true], ["Books Sam mentioned\nThe one about bees\nThe long one about trains", false], ["Soup that worked\nLeeks, white beans, a lot of lemon", false]].map(([text, pinned], i) => ({ id: newId(), text, pinned, at: Date.now() - i * 864e5 }) as N.Note));
  return (
    <AppShell name={NAME} screens={SCREENS} at="all" onGo={() => undefined} saved={saved} data={ns} onDelete={() => (bin(localStorage, ns), set([]), setOpen(null))} action={<Button kind="primary" onClick={write}><Plus size={18} aria-hidden="true" /> New note</Button>}>
      {n ? (
        <>
          <h1 className="visually-hidden">{N.titleOf(n)}</h1>
          <div className="split"><Button kind="ghost" onClick={back}><ArrowLeft size={18} aria-hidden="true" /> All notes</Button><div className="do"><Button kind="ghost" icon aria-label={n.pinned ? "Unpin" : "Pin to the top"} onClick={() => set(N.pin(ns, n.id))}>{n.pinned ? <PinOff size={18} aria-hidden="true" /> : <Pin size={18} aria-hidden="true" />}</Button><Button kind="ghost" icon aria-label="Delete this note" onClick={() => drop(n)}><Trash2 size={18} aria-hidden="true" /></Button></div></div>
          <Field as="textarea" label="Note" rows={14} autoFocus value={n.text} onChange={(e) => set(N.save(ns, n.id, e.target.value, Date.now()))} hint={saved ? "Saved as you type" : undefined} />
          <NotePhoto key={n.id} photo={n.photo} onChange={(p) => { const was = n.photo; if (!p) bin(localStorage, [n]); set(N.setPhoto(latest.current, n.id, p, Date.now())); if (!p && was) say("Photo removed", () => set(N.setPhoto(latest.current, n.id, was, Date.now()))); }} />
          {saved ? null : <p role="alert" className="is-wrong">This couldn't be saved on this device. Remove a photo or an old note to make room.</p>}
        </>
      ) : (
        <>
          <h1>Notes</h1>
          {N.tidy(ns).length ? <Field label="Find a note" type="search" value={q} onChange={(e) => setQ(e.target.value)} /> : null}
          {found.length ? <ul className="rows">{found.map((x) => <Row key={x.id} title={N.titleOf(x)} note={`${show(dayOf(new Date(x.at)))}${N.restOf(x) ? ` · ${N.restOf(x)}` : ""}`} end={x.pinned ? <Badge tone="soft">Pinned</Badge> : null} onOpen={() => changeScreen(() => setOpen(x.id))} />)}</ul>
            : q ? <EmptyState title="Nothing found" text={`No note has “${q}”. Try fewer words.`} />
            : <EmptyState title="Write it down before it's gone" text="The first line becomes the title. It saves while you type." action={<div className="do"><Button kind="primary" onClick={write}>New note</Button><Button onClick={examples}>Try with examples</Button></div>} />}
        </>
      )}
      {toast}
    </AppShell>
  );
}
