import { useState } from "react";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { Button, Field, Sheet } from "../components/index.ts";
import { addPage, changePage, MOST, PAGES, pageOf, shift, slug, type Design, type Extra } from "../web/design.ts";

// The pages of a website: add one, put it in order, and say what it's called and where its link is.
export function Pages({ d, at, onAt, onPut, onEdit, onRemoved }: { d: Design; at: string; onAt: (path: string) => void; onPut: (d: Design, key?: string) => void; onEdit: () => void; onRemoved: (name: string) => () => void }) {
  const [adding, setAdding] = useState(false);
  const [close] = useState(() => () => setAdding(false));
  const p = pageOf(d, at), n = p ? d.pages.indexOf(p) : -1;
  return (
    <>
      <ol className="st-list">{[{ path: "", name: "Home", place: "" }, ...d.pages].map((x, i) => (
        <li key={x.path}><button type="button" className="row-text" aria-current={x.path === at ? "page" : undefined} onClick={() => onAt(x.path)}><strong>{x.name}</strong><small>/{x.path}{x.place === "foot" ? " · link at the bottom" : x.place === "none" ? " · no link" : ""}</small></button>
          {i ? <><Button kind="ghost" icon aria-label={`Move ${x.name} up`} disabled={i === 1} onClick={() => onPut({ ...d, pages: shift(d.pages, i - 1, -1) })}><ArrowUp size={18} aria-hidden="true" /></Button><Button kind="ghost" icon aria-label={`Move ${x.name} down`} disabled={i === d.pages.length} onClick={() => onPut({ ...d, pages: shift(d.pages, i - 1, 1) })}><ArrowDown size={18} aria-hidden="true" /></Button></> : null}</li>))}</ol>
      <Button kind="primary" disabled={d.pages.length >= MOST.pages} onClick={() => setAdding(true)}><Plus size={18} aria-hidden="true" /> Add a page</Button>
      {p ? <PageFields key={`${n}${p.path}`} p={p} onPut={(c, key) => { const next = changePage(d, at, c); onPut(next, key && `page${n}${key}`); if (c.path !== undefined) onAt(next.pages[n].path); }} onEdit={onEdit} onRemove={() => { const say = onRemoved(p.name); onPut({ ...d, pages: d.pages.filter((x) => x !== p) }); onAt(""); say(); }} /> : <p className="muted">Home is your first page. Its name and description are in Details.</p>}
      {adding ? <Sheet title="Add a page" onClose={close}><ul className="st-kinds">{PAGES.map((r) => <li key={r.id}><button type="button" onClick={() => { const next = addPage(d, r.id); onPut(next.design); onAt(next.path); setAdding(false); }}><strong>{r.name}</strong><span>{r.hint}</span></button></li>)}</ul></Sheet> : null}
    </>
  );
}

function PageFields({ p, onPut, onEdit, onRemove }: { p: Extra; onPut: (c: Partial<Extra>, key?: string) => void; onEdit: () => void; onRemove: () => void }) {
  const [path, setPath] = useState(p.path);
  return (
    <div className="st-fields">
      <h3>{p.name}</h3>
      <Field label="Name in the menu" maxLength={40} value={p.name} onChange={(e) => onPut({ name: e.target.value }, "name")} />
      <Field label="Address" hint={`yoursite.com/${slug(path) || p.path}/ · links to it change along`} maxLength={36} value={path} onChange={(e) => setPath(e.target.value)} onBlur={() => { if (slug(path) && slug(path) !== p.path) onPut({ path }); else setPath(p.path); }} />
      <Field as="select" label="Link" value={p.place} onChange={(e) => onPut({ place: e.target.value as Extra["place"] })}><option value="top">In the menu at the top</option><option value="foot">At the bottom of every page</option><option value="none">No link</option></Field>
      <Field as="textarea" rows={2} label="In one line" hint="Search engines show it" maxLength={300} value={p.description} onChange={(e) => onPut({ description: e.target.value }, "description")} />
      <div className="do"><Button onClick={onEdit}>Change what's on it</Button><Button kind="ghost" onClick={onRemove}><Trash2 size={18} aria-hidden="true" /> Remove page</Button></div>
    </div>
  );
}
