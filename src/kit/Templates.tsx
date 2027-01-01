import { useState } from "react";
import { ArrowRight, Copy } from "lucide-react";
import { Button } from "../components/Button.tsx";
import { STYLES, styleOf, type Style } from "../catalog/styles.ts";
import { KINDS, TEMPLATES, type Kind } from "../catalog/templates.ts";

// The ready templates: a picture, what it is for, "Open" to use the real thing, and the one command that starts it.
const shots = import.meta.glob<string>("./shots/*.webp", { eager: true, query: "?url", import: "default" });

export function Templates({ onOpen, onCopy }: { onOpen: (s: Style) => void; onCopy: (text: string, what: string) => void }) {
  const [kind, setKind] = useState<Kind | "all">("all");
  return (
    <>
      <div className="kit-intro"><div>
        <h1>Start with a template</h1>
        <p className="muted">{TEMPLATES.length} finished websites, apps and games. Open one and use it: everything works. Then start yours with one command, or change a website without code in the <a href="#/studio">website studio</a>. Everything comes in any of the {STYLES.length} styles.</p>
      </div></div>
      <div className="chips" role="group" aria-label="Kind">{([["all", "All"], ...KINDS] as [Kind | "all", string][]).map(([k, name]) => <button key={k} type="button" className="chip" aria-pressed={kind === k} onClick={() => setKind(k)}>{name} ({TEMPLATES.filter((t) => k === "all" || t.kind === k).length})</button>)}</div>
      {KINDS.filter(([k]) => kind === "all" || kind === k).map(([k, name]) => (
        <section key={k} className="genre" aria-labelledby={`k-${k}`}>
          <h2 id={`k-${k}`}>{name}</h2>
          <ul className="template-grid">{TEMPLATES.filter((t) => t.kind === k).map((t) => (
            <li key={t.id} className="card template">
              <a href={`#/t/${t.id}`} onClick={() => onOpen(styleOf(t.style))} aria-label={`Open ${t.name}`} tabIndex={-1}>{shots[`./shots/${t.id}.webp`] ? <img src={shots[`./shots/${t.id}.webp`]} alt="" width={800} height={600} loading="lazy" /> : null}</a>
              <div><h3>{t.name}</h3><p>{t.use}</p><p className="muted">Shown in {styleOf(t.style).name}</p>
                <div className="do"><a className="btn btn-primary" href={`#/t/${t.id}`} onClick={() => onOpen(styleOf(t.style))} aria-label={`Open ${t.name}`}>Open <ArrowRight size={18} aria-hidden="true" /></a><Button aria-label={`Command for ${t.name}: copy`} onClick={() => onCopy(`npm run new -- --template ${t.id}`, "Command")}><Copy size={16} aria-hidden="true" /> Command</Button></div>
              </div>
            </li>))}</ul>
        </section>))}
    </>
  );
}
