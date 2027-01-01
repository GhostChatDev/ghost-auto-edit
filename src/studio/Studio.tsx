import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowDown, ArrowLeft, ArrowUp, Copy, Download, Moon, Plus, Redo2, Sun, Trash2, Undo2 } from "lucide-react";
import { Button, Choice, Field, Sheet, useToast } from "../components/index.ts";
import { STYLES, styleOf } from "../catalog/styles.ts";
import { TEMPLATES } from "../catalog/templates.ts";
import { show, dayOf } from "../lib/dates.ts";
import { currentTheme } from "../lib/theme.ts";
import { newId, useStored } from "../lib/stored.ts";
import * as D from "../web/design.ts";
import { fileName, keep, read, without } from "./drafts.ts";
import { SectionFields } from "./Fields.tsx";
import { Pages } from "./Pages.tsx";
import { Languages } from "./Languages.tsx";
import { STARTS, startFrom } from "./starts.ts";
import type { FromView, ToView } from "./View.tsx";
import "./studio.css";

// The website studio (/#/studio): start from a ready website, change it and watch it change, then make it your project.
const shots = import.meta.glob<string>("../kit/shots/*.webp", { eager: true, query: "?url", import: "default" });
const mine = Object.values(import.meta.glob<unknown>("../app/site.json", { eager: true, import: "default" })).map(D.revive)[0] ?? null;

export default function Studio() {
  const { value: drafts, set, saved } = useStored("studio:v1", read);
  const [open, setOpen] = useState<D.Design | null>(null);
  const { say, toast } = useToast();
  useEffect(() => { // making it your project reloads the page: say what happened after that, and go back to it
    try {
      const s = JSON.parse(sessionStorage.getItem("studio:said") ?? "null");
      sessionStorage.removeItem("studio:said");
      if (!s) return;
      setOpen(drafts.find((x) => x.design.id === s.id)?.design ?? null);
      say(s.text);
    } catch { /* nothing to say */ }
  }, []);
  const start = (t: string | null) => { const d = startFrom(t, newId()); set(keep(drafts, d, Date.now())); setOpen(d); };
  const change = (d: D.Design) => set(keep(drafts, d, Date.now()));
  if (open) return <><Editor key={open.id} first={open} saved={saved} onChange={change} onClose={() => setOpen(null)} say={say} />{toast}</>;
  const load = async (f?: File) => {
    const d = f ? D.revive(await f.text().then(JSON.parse).catch(() => null)) : null;
    if (!d) return say("That file isn't a website from the studio");
    const own = { ...d, id: newId() };
    set(keep(drafts, own, Date.now()));
    setOpen(own);
  };
  return (
    <div className="app st-start">
      <header className="topbar"><a className="wordmark" href="#/studio">Website studio</a><div className="topbar-actions"><a className="btn btn-ghost" href="#/kit"><ArrowLeft size={18} aria-hidden="true" /> The kit</a></div></header>
      <main>
        <div><h1>Make a website</h1><p className="muted">Start from a finished one. Change the words, the pictures and the look, and watch it change.</p></div>
        {!saved ? <p role="alert">This browser isn't keeping your work. Download your website before you close the page.</p> : null}
        {mine || drafts.length ? (
          <section><h2>Yours</h2><ul className="rows">
            {mine && !drafts.some((x) => x.design.id === mine.id) ? <li className="row"><button type="button" className="row-text" onClick={() => setOpen(mine)}><strong>{mine.name}</strong><small>Your project, from src/app</small></button></li> : null}
            {drafts.map((x) => <li key={x.design.id} className="row"><button type="button" className="row-text" onClick={() => setOpen(x.design)}><strong>{x.design.name}</strong><small>{show(dayOf(new Date(x.at)))} · {styleOf(x.design.style).name}{mine?.id === x.design.id ? " · your project" : ""}</small></button><Button kind="ghost" icon aria-label={`Delete ${x.design.name}`} onClick={() => (set(without(drafts, x.design.id)), say(`${x.design.name} deleted`, () => set(drafts)))}><Trash2 size={18} aria-hidden="true" /></Button></li>)}
          </ul></section>) : null}
        <section><h2>Start from</h2><ul className="st-starts">
          {STARTS.map((id) => { const t = TEMPLATES.find((x) => x.id === id)!; return <li key={id}><button type="button" className="card" onClick={() => start(id)}><img src={shots[`../kit/shots/${id}.webp`]} alt="" width={800} height={600} loading="lazy" /><strong>{t.name}</strong><span>{t.use}</span></button></li>; })}
          <li><button type="button" className="card st-blank" onClick={() => start(null)}><Plus size={32} aria-hidden="true" /><strong>An empty page</strong><span>One first screen, and the rest is yours</span></button></li>
        </ul></section>
        <section><h2>From a file</h2><p className="muted">Open a website you downloaded here before.</p><label className="btn btn-quiet st-file">Open a file<input type="file" accept="application/json,.json" onChange={(e) => (void load(e.target.files?.[0]), (e.target.value = ""))} /></label></section>
        <p className="muted">A blog, help pages, or a page for each piece of work that makes itself? Start those with <code>npm run new</code>.</p>
      </main>
      {toast}
    </div>
  );
}

const SIZES = [["390", "Phone"], ["820", "Tablet"], ["1280", "Desktop"]] as const;

function Editor({ first, saved, onChange, onClose, say }: { first: D.Design; saved: boolean; onChange: (d: D.Design) => void; onClose: () => void; say: (text: string, undo?: () => void) => void }) {
  const [p, setP] = useState(() => D.begin(first));
  const [tab, setTab] = useState<"pages" | "sections" | "look" | "details">("sections");
  const [at, setAt] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [done, setDone] = useState(false);
  const [size, setSize] = useState<"390" | "820" | "1280">(innerWidth < 900 ? "390" : "1280");
  const [theme, setTheme] = useState(currentTheme);
  const [side, setSide] = useState<"edit" | "look">("edit");
  const [page, setPage] = useState("");
  const d = D.view(p.now, page), on = D.pageOf(p.now, page), s = d.sections.find((x) => x.id === at) ?? null;
  const go = (next: D.Past) => { if (next !== p) (setP(next), onChange(next.now)); };
  const all = (next: D.Design, key?: string) => go(D.put(p, next, key)); // the whole website
  const put = (next: D.Design, key?: string) => all(D.within(p.now, page, () => next), key); // the page you see
  const left = useMemo(() => D.missing(p.now), [p.now]);
  const openPage = (path: string) => { setPage(path); setAt(null); };
  const [closeAdd, closeDone] = useState(() => [() => setAdding(false), () => setDone(false)] as const)[0];
  const head = useRef<HTMLHeadingElement>(null);
  const choose = (id: string | null) => { setAt(id); setTab("sections"); setSide("edit"); requestAnimationFrame(() => head.current?.focus()); };
  const remove = (x: D.Section) => { const was = p; put({ ...d, sections: d.sections.filter((y) => y !== x) }); setAt(null); say(`${D.KINDS[x.kind].name} removed`, () => (setP(was), onChange(was.now))); };
  return (
    <div className="st" data-side={side}>
      <header className="st-bar">
        <Button kind="ghost" onClick={onClose}><ArrowLeft size={18} aria-hidden="true" /> <span className="hide-small">All websites</span><span className="visually-hidden only-small">All websites</span></Button>
        <h1>{d.name}</h1>
        <Button kind="ghost" icon aria-label="Undo" disabled={!p.back.length} onClick={() => go(D.undo(p))}><Undo2 size={20} aria-hidden="true" /></Button>
        <Button kind="ghost" icon aria-label="Redo" disabled={!p.next.length} onClick={() => go(D.redo(p))}><Redo2 size={20} aria-hidden="true" /></Button>
        <Button kind="primary" onClick={() => setDone(true)}>Finish</Button>
      </header>
      <main>
      <div className="st-side-switch"><Choice label="Show" options={[["edit", "Change it"], ["look", "Look at it"]] as const} value={side} onChange={setSide} /></div>
      <section className="st-panel" aria-label="Change your website">
        {!saved ? <p role="alert">This browser isn't keeping your work. Download your website before you close the page.</p> : null}
        {s ? (
          <>
            <div className="split"><Button kind="ghost" onClick={() => choose(null)}><ArrowLeft size={18} aria-hidden="true" /> All sections</Button><Button kind="ghost" onClick={() => remove(s)}><Trash2 size={18} aria-hidden="true" /> Remove</Button></div>
            <h2 ref={head} tabIndex={-1}>{D.KINDS[s.kind].name}</h2>
            <SectionFields key={s.id} s={s} design={d} onPut={(c, key) => put(D.change(d, s.id, c), key && `${s.id}${key}`)} />
          </>
        ) : (
          <>
            <Choice label="Part" options={[["pages", "Pages"], ["sections", "Sections"], ["look", "Look"], ["details", "Details"]] as const} value={tab} onChange={setTab} />
            <h2 ref={head} tabIndex={-1} className="visually-hidden">{tab === "pages" ? "Pages" : tab === "sections" ? "Sections" : tab === "look" ? "Look" : "Details"}</h2>
            {tab === "pages" ? <Pages d={p.now} at={on ? page : ""} onAt={openPage} onPut={all} onEdit={() => setTab("sections")} onRemoved={(name) => { const was = p; return () => say(`${name} removed`, () => (setP(was), onChange(was.now))); }} /> : tab === "sections" ? (
              <>
                {d.pages.length ? <Field as="select" label="Page" value={on ? page : ""} onChange={(e) => openPage(e.target.value)}><option value="">Home</option>{d.pages.map((x) => <option key={x.path} value={x.path}>{x.name}</option>)}</Field> : null}
                <ol className="st-list">{d.sections.map((x, n) => { const name = x.title || x.items.map((i) => i.title).join(", ") || "Empty"; return (
                  <li key={x.id}><button type="button" className="row-text" onClick={() => choose(x.id)}><strong>{D.KINDS[x.kind].name}</strong><small>{name}</small></button>
                    <Button kind="ghost" icon aria-label={`Move ${D.KINDS[x.kind].name} up`} disabled={!n} onClick={() => put({ ...d, sections: D.shift(d.sections, n, -1) })}><ArrowUp size={18} aria-hidden="true" /></Button>
                    <Button kind="ghost" icon aria-label={`Move ${D.KINDS[x.kind].name} down`} disabled={n === d.sections.length - 1} onClick={() => put({ ...d, sections: D.shift(d.sections, n, 1) })}><ArrowDown size={18} aria-hidden="true" /></Button>
                    <Button kind="ghost" icon aria-label={`Copy ${D.KINDS[x.kind].name}`} onClick={() => put(D.copy(d, x.id))}><Copy size={18} aria-hidden="true" /></Button></li>); })}</ol>
                <Button kind="primary" disabled={d.sections.length >= D.MOST.sections} onClick={() => setAdding(true)}><Plus size={18} aria-hidden="true" /> Add a section</Button>
              </>
            ) : tab === "look" ? (
              <>
                <div className="st-styles" role="group" aria-label="Style">{STYLES.map((x) => <button key={x.id} type="button" aria-pressed={x.id === d.style} onClick={() => put({ ...d, style: x.id })}><span className="st-dots" aria-hidden="true">{[x[theme].bg, x[theme].primary, x[theme].accent].map((c, i) => <i key={i} style={{ background: c }} />)}</span>{x.name}</button>)}</div>
                <div className="field"><label htmlFor="st-colour">Your main colour</label><div className="do"><input id="st-colour" type="color" value={(d.colour ?? styleOf(d.style).light.primary).toLowerCase()} onChange={(e) => put({ ...d, colour: D.goodColour(e.target.value) }, "colour")} />{d.colour ? <Button onClick={() => put({ ...d, colour: null })}>Use the style's colour</Button> : null}</div><small>It is made a little darker or lighter where words would be hard to read.</small></div>
              </>
            ) : (
              <><div className="st-fields">
                <Field label="Name" maxLength={80} value={d.name} onChange={(e) => put({ ...d, name: e.target.value }, "name")} />
                <Field as="textarea" rows={2} label="In one line" hint="Search engines and shared links show it" maxLength={300} value={d.description} onChange={(e) => put({ ...d, description: e.target.value }, "description")} />
                <Field label="Your email" type="email" hint="Forms and orders write to it. Visitors can see it." maxLength={120} value={d.email} onChange={(e) => put({ ...d, email: e.target.value }, "email")} error={d.email && !D.goodLink(d.email).startsWith("mailto:") ? "Write it like you@example.com." : undefined} />
                <Field label="Bottom of the page" hint="Your address, opening hours or company name" maxLength={300} value={d.foot} onChange={(e) => put({ ...d, foot: e.target.value }, "foot")} />
              </div>
              <Languages d={p.now} onPut={all} /></>
            )}
          </>
        )}
      </section>
      <section className="st-look" aria-label="Your website">
        <div className="st-look-bar"><Choice label="Size" options={SIZES} value={size} onChange={setSize} /><Button kind="ghost" icon aria-label={theme === "dark" ? "Show it light" : "Show it dark"} onClick={() => setTheme(theme === "dark" ? "light" : "dark")}>{theme === "dark" ? <Sun size={20} aria-hidden="true" /> : <Moon size={20} aria-hidden="true" />}</Button></div>
        <Preview design={p.now} page={on ? page : ""} theme={theme} at={at} width={Number(size)} onPick={choose} onPage={openPage} />
      </section>
      </main>
      {adding ? <Sheet title="Add a section" onClose={closeAdd}><ul className="st-kinds">{(Object.entries(D.KINDS) as [D.Kind, (typeof D.KINDS)[D.Kind]][]).filter(([k]) => k !== "hero" || !d.sections.some((x) => x.kind === "hero")).map(([k, x]) => <li key={k}><button type="button" onClick={() => { const next = D.add(d, k); put(next); setAdding(false); choose(next.sections[next.sections.length - 1].id); }}><strong>{x.name}</strong><span>{x.hint}</span></button></li>)}</ul></Sheet> : null}
      {done ? <Finish d={p.now} left={left} onClose={closeDone} onFix={(m) => (setDone(false), setPage(m.page ?? ""), m.id ? choose(m.id) : m.page ? (setAt(null), setTab("sections"), setSide("edit")) : (setAt(null), setTab("details"), setSide("edit")))} say={say} /> : null}
    </div>
  );
}

// The website in a frame of its real width, made smaller to fit.
function Preview({ design, theme, at, page, width, onPick, onPage }: { design: D.Design; page: string; onPage: (path: string) => void; theme: "light" | "dark"; at: string | null; width: number; onPick: (id: string) => void }) {
  const frame = useRef<HTMLIFrameElement>(null), box = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState({ w: 0, h: 0 });
  const last = useRef<ToView>(null), pick = useRef({ onPick, onPage });
  useEffect(() => { pick.current = { onPick, onPage }; });
  useEffect(() => {
    last.current = { studio: 1, design, theme, at, page };
    frame.current?.contentWindow?.postMessage(last.current, location.origin);
  }, [design, theme, at, page]);
  useEffect(() => {
    const on = (e: MessageEvent<FromView>) => {
      if (e.origin !== location.origin || e.source !== frame.current?.contentWindow || e.data?.studio !== 1) return;
      if (e.data.ready) frame.current?.contentWindow?.postMessage(last.current, location.origin);
      if (e.data.pick) pick.current.onPick(e.data.pick);
      if (e.data.page !== undefined) pick.current.onPage(e.data.page);
    };
    const eye = new ResizeObserver(([x]) => setFit({ w: x.contentRect.width, h: x.contentRect.height }));
    eye.observe(box.current!);
    addEventListener("message", on);
    return () => (eye.disconnect(), removeEventListener("message", on));
  }, []);
  const k = fit.w ? Math.min(1, fit.w / width) : 1;
  return <div ref={box} className="st-frame"><iframe ref={frame} title="Preview. Press a section to change it." src={`${import.meta.env.BASE_URL}#/studio-view`} style={{ width, height: fit.h / k, transform: `scale(${k})`, marginLeft: Math.max(0, (fit.w - width * k) / 2) }} /></div>;
}

function Finish({ d, left, onClose, onFix, say }: { d: D.Design; left: ReturnType<typeof D.missing>; onClose: () => void; onFix: (m: D.Missing) => void; say: (t: string) => void }) {
  const [state, setState] = useState<{ busy?: boolean; text?: string }>({});
  const file = fileName(d.name), can = import.meta.env.DEV;
  const download = () => {
    const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(new Blob([JSON.stringify(d, null, 2)], { type: "application/json" })), download: file });
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    say(`${file} downloaded`);
  };
  const save = async () => {
    setState({ busy: true });
    const said = (text: string) => { try { sessionStorage.setItem("studio:said", JSON.stringify({ id: d.id, text })); } catch { /* it shows here instead */ } };
    try {
      said(`${d.name} is now your project. It's saved in src/app.`); // the page may reload before the answer is read
      const r = await (await fetch("/__studio/save", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(d) })).json() as { ok: boolean; text: string };
      if (!r.ok) sessionStorage.removeItem("studio:said");
      setState({ text: r.text });
    } catch {
      try { sessionStorage.removeItem("studio:said"); } catch { /* fine */ }
      setState({ text: "It couldn't be saved. Is npm run dev still running? Your website is safe here in the studio." });
    }
  };
  return (
    <Sheet title={left.length ? "Almost there" : "Ready"} onClose={onClose}>
      <div className="st-finish">
        {left.length ? <><p>You can save now and finish these later:</p><ul>{left.map((m, n) => <li key={n}><span>{m.text}</span> <Button onClick={() => onFix(m)} aria-label={`Fix: ${m.text}`}>Fix</Button></li>)}</ul></> : <p>Nothing is missing. Read it once more, out loud.</p>}
        {can ? <Button kind="primary" disabled={state.busy} onClick={() => void save()}>{state.busy ? "Saving" : "Make this my project"}</Button> : null}
        {state.text ? <p role="status">{state.text}</p> : null}
        <Button kind={can ? "quiet" : "primary"} onClick={download}><Download size={18} aria-hidden="true" /> Download it</Button>
        {!can ? <p>Then, in your project's folder: <code>npm run new -- --from {file}</code></p> : null}
      </div>
    </Sheet>
  );
}
