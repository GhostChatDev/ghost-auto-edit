import { useCallback, useEffect, useMemo, useState, type CSSProperties } from "react";
import { ArrowLeft, Check, Copy, Dices, Download, Moon, Search, Sparkles, Sun } from "lucide-react";
import { Button } from "../components/Button.tsx";
import { EmptyState } from "../components/EmptyState.tsx";
import { Toast } from "../components/Toast.tsx";
import { APP } from "../app.config.ts";
import { shapeOf, varsOf, type Mode } from "../catalog/css.ts";
import { AUDIENCES, GENRES, TWISTS } from "../catalog/genres.ts";
import { brief, buildPrompt, command, ideasPrompt, newSeed, pick, type Choice, type Pick } from "../catalog/pick.ts";
import { STYLES, fontName, styleOf, type Style } from "../catalog/styles.ts";
import { TEMPLATES } from "../catalog/templates.ts";
import { loadFonts } from "../lib/fonts.ts";
import { currentTheme, previewStyle, setTheme, shownStyle } from "../lib/theme.ts";
import { Screens } from "./Screens.tsx";
import { Online } from "./Online.tsx";
import { Motion } from "./Motion.tsx";
import { Templates } from "./Templates.tsx";
import "./kit.css";

// The kit: try every style, browse the app ideas, or let "Surprise me" choose, then copy your app's brief.
// It is a separate bundle (main.tsx loads it only at /#/kit) and goes away when APP.showKit is false.

type Tab = "templates" | "styles" | "motion" | "ideas" | "screens" | "online" | "app";
const TABS: [Tab, string][] = [["templates", `Templates (${TEMPLATES.length})`], ["styles", `Styles (${STYLES.length})`], ["motion", "Movement"], ["screens", "App screens"], ["online", "Accounts & forms"], ["ideas", `Ideas (${GENRES.reduce((n, g) => n + g.ideas.length, 0)})`], ["app", "Your app"]];
const KEY = "kit:pick";
const tabOf = (): Tab => (location.hash.split("/")[2] as Tab) || "templates";

function firstChoice(): Choice {
  try {
    const c = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (c) return (pick(c), c);
  } catch {
    /* a stale or broken pick: start again */
  }
  return { idea: APP.idea, style: APP.style, seed: 1 };
}

// Choose again until something changes (a genre with few styles may need a few tries).
function differ(now: Pick, make: () => Pick, same: (p: Pick) => boolean): Pick {
  for (let n = 0; n < 12; n++) {
    const p = make();
    if (!same(p)) return p;
  }
  return now;
}
const other = (len: number, now: number) => (now + 1 + Math.floor(Math.random() * (len - 1))) % len;

export default function Kit() {
  const [tab, setTab] = useState<Tab>(tabOf);
  const [choice, setChoice] = useState<Choice>(firstChoice);
  const [mode, setMode] = useState<Mode>(currentTheme);
  const [shown, setShown] = useState<Style>(shownStyle);
  const [note, setNote] = useState<string | null>(null);
  const p = useMemo(() => pick(choice), [choice]);

  useEffect(() => {
    const on = () => setTab(tabOf());
    addEventListener("hashchange", on);
    void Promise.all(STYLES.map(loadFonts)); // every card shows its own fonts
    return () => removeEventListener("hashchange", on);
  }, []);
  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(p.ids));
    } catch {
      /* not remembered: fine */
    }
  }, [p]);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [tab]);

  const go = (t: Tab) => (location.hash = `#/kit/${t}`);
  const set = (next: Pick) => setChoice({ ...next.ids, seed: next.seed });
  const tryStyle = (s: Style) => (previewStyle(s), setShown(s));
  const chooseStyle = (s: Style) => (set(pick({ ...p.ids, style: s.id })), tryStyle(s));
  const surprise = () => {
    const next = pick({ seed: newSeed() });
    set(next);
    tryStyle(next.style);
    go("app");
    setNote(`Surprise: ${next.idea.name} in ${next.style.name}`);
  };
  const flip = () => {
    const t = mode === "dark" ? "light" : "dark";
    setTheme(t);
    setMode(t);
  };
  const copy = async (text: string, what: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setNote(`${what} copied`);
    } catch {
      setNote("Couldn't copy here: select the text and copy it");
    }
  };
  const closeNote = useCallback(() => setNote(null), []);

  return (
    <div className="app kit">
      <header className="topbar">
        <a className="wordmark" href="#/kit" aria-label="App Kit, home">
          App Kit<span aria-hidden="true">.</span>
        </a>
        <div className="topbar-actions">
          <a className="btn btn-ghost" href="#/" aria-label={`Open ${APP.name}, the demo app`}>
            <ArrowLeft size={18} aria-hidden="true" /> <span className="hide-small">{APP.name}</span>
          </a>
          <Button kind="ghost" icon aria-label={mode === "dark" ? "Light mode" : "Dark mode"} onClick={flip}>
            {mode === "dark" ? <Sun size={20} aria-hidden="true" /> : <Moon size={20} aria-hidden="true" />}
          </Button>
          <Button kind="primary" onClick={surprise}>
            <Dices size={18} aria-hidden="true" /> Surprise me
          </Button>
        </div>
      </header>

      <nav className="tabs" aria-label="Kit">
        {TABS.map(([t, label]) => (
          <a key={t} href={`#/kit/${t}`} className={`tab${t === tab ? " is-on" : ""}`} aria-current={t === tab ? "page" : undefined}>
            {label}
          </a>
        ))}
        <a href="#/studio" className="tab">Website studio</a>
      </nav>

      <main className="kit-main">
        {tab === "templates" ? <Templates onOpen={tryStyle} onCopy={copy} /> : null}
        {tab === "screens" ? <Screens /> : null}
        {tab === "online" ? <Online /> : null}
        {tab === "motion" ? <Motion onCopy={copy} /> : null}
        {tab === "styles" ? <Styles mode={mode} chosen={p.style} shown={shown} onChoose={chooseStyle} onReset={() => tryStyle(styleOf(APP.style))} /> : null}
        {tab === "ideas" ? <Ideas chosen={p.idea.id} onChoose={(id) => (set(pick({ ...p.ids, genre: undefined, idea: id })), go("app"))} /> : null}
        {tab === "app" ? (
          <YourApp
            p={p}
            onPick={(c) => set(pick({ ...p.ids, ...c }))}
            onAgain={(what) => {
              const keep = { style: p.ids.style, twist: p.ids.twist, audience: p.ids.audience };
              const next =
                what === "genre" ? pick({ ...keep, genre: GENRES[other(GENRES.length, GENRES.indexOf(p.genre))].id })
                : what === "idea" ? differ(p, () => pick({ ...keep, genre: p.genre.id, seed: newSeed() }), (x) => x.idea.id === p.idea.id)
                : differ(p, () => pick({ idea: p.idea.id, twist: p.ids.twist, audience: p.ids.audience, seed: newSeed() }), (x) => x.style.id === p.style.id);
              set(next);
              if (what === "style") tryStyle(next.style);
            }}
            onTry={() => tryStyle(p.style)}
            shown={shown}
            onCopy={copy}
            go={go}
          />
        ) : null}
      </main>
      {note ? <Toast text={note} onDone={closeNote} ms={3000} /> : null}
    </div>
  );
}

// One style's variables, scoped to an element: the card shows that style, whatever the page uses.
const scoped = (s: Style, mode: Mode) => ({ ...shapeOf(s), ...varsOf(s, mode) }) as CSSProperties;

function Styles({ mode, chosen, shown, onChoose, onReset }: { mode: Mode; chosen: Style; shown: Style; onChoose: (s: Style) => void; onReset: () => void }) {
  const mine = styleOf(APP.style);
  return (
    <>
      <div className="kit-intro">
        <div>
          <h1>Pick a look</h1>
          <p className="muted">
            {STYLES.length} complete styles, each with light and dark. Tap one to try it on the whole kit and on {APP.name}. Every colour passes the readability check.
          </p>
        </div>
        {shown.id !== mine.id ? (
          <Button onClick={onReset}>Back to {mine.name}</Button>
        ) : null}
      </div>
      <ul className="style-grid">
        {STYLES.map((s) => {
          const on = s.id === chosen.id;
          return (
            <li key={s.id}>
              <article className={`style-card${on ? " is-on" : ""}`} style={scoped(s, mode)} aria-label={s.name}>
                <div className="sc-head">
                  <span className="sc-aa" aria-hidden="true">Aa</span>
                  <span className="sc-swatches" aria-hidden="true">
                    {(["primary", "accent", "soft", "raised"] as const).map((k) => (
                      <i key={k} style={{ background: s[mode][k] }} />
                    ))}
                  </span>
                </div>
                <h2>{s.name}</h2>
                <p className="sc-mood">{s.mood}</p>
                <div className="sc-mini" aria-hidden="true">
                  <span className="sc-row is-done"><span className="box"><Check size={14} /></span>Water the plants</span>
                  <span className="sc-row"><span className="box" />Call Sam back</span>
                  <span className="sc-bar"><span /></span>
                </div>
                <p className="sc-meta">
                  {fontName(s.font.display)} · {s.bestFor.map((g) => GENRES.find((x) => x.id === g)?.name).join(", ")}
                </p>
                <Button kind={on ? "primary" : "quiet"} aria-pressed={on} onClick={() => onChoose(s)}>
                  {on ? <><Check size={18} aria-hidden="true" /> Chosen</> : "Use this style"}
                </Button>
              </article>
            </li>
          );
        })}
      </ul>
    </>
  );
}

function Ideas({ chosen, onChoose }: { chosen: string; onChoose: (id: string) => void }) {
  const [genre, setGenre] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const words = q.trim().toLowerCase();
  const shown = GENRES.filter((g) => !genre || g.id === genre)
    .map((g) => ({ g, ideas: g.ideas.filter((x) => !words || `${x.name} ${x.oneLine} ${x.ai ?? ""}`.toLowerCase().includes(words)) }))
    .filter((x) => x.ideas.length);
  return (
    <>
      <div className="kit-intro">
        <div>
          <h1>Pick an idea</h1>
          <p className="muted">Apps people use every week, in {GENRES.length} genres. Each has its main button, its screens, and an optional smart touch.</p>
        </div>
      </div>
      <div className="idea-tools">
        <div className="searchbox">
          <Search size={18} aria-hidden="true" />
          <input className="input" type="search" placeholder="Search ideas" aria-label="Search ideas" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <div className="chips" role="group" aria-label="Genre">
          <button type="button" className="chip" aria-pressed={!genre} onClick={() => setGenre(null)}>All</button>
          {GENRES.map((g) => (
            <button key={g.id} type="button" className="chip" aria-pressed={genre === g.id} onClick={() => setGenre(genre === g.id ? null : g.id)}>
              <span aria-hidden="true">{g.emoji}</span> {g.name}
            </button>
          ))}
        </div>
      </div>
      {!shown.length ? <EmptyState title="No idea matches" text={`Nothing has “${q.trim()}”. Try another word, or let Surprise me choose.`} /> : null}
      {shown.map(({ g, ideas }) => (
        <section key={g.id} className="genre" aria-labelledby={`g-${g.id}`}>
          <h2 id={`g-${g.id}`}>
            <span aria-hidden="true">{g.emoji}</span> {g.name}
          </h2>
          <p className="muted">{g.why}</p>
          <ul className="idea-grid">
            {ideas.map((x) => {
              const on = x.id === chosen;
              return (
                <li key={x.id}>
                  <article className={`card idea${on ? " is-on" : ""}`} aria-label={x.name}>
                    <h3>{x.name}</h3>
                    <p>{x.oneLine}</p>
                    <p className="idea-meta">
                      <b>Main button:</b> {x.main}
                      <br />
                      <b>Screens:</b> {x.screens.join(" · ")}
                    </p>
                    {x.ai ? (
                      <p className="idea-ai">
                        <Sparkles size={16} aria-hidden="true" /> {x.ai}
                      </p>
                    ) : null}
                    <Button kind={on ? "primary" : "quiet"} aria-pressed={on} onClick={() => onChoose(x.id)}>
                      {on ? <><Check size={18} aria-hidden="true" /> Chosen</> : "Build this one"}
                    </Button>
                  </article>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </>
  );
}

function YourApp(props: {
  p: Pick; shown: Style; go: (t: Tab) => void; onTry: () => void;
  onPick: (c: Choice) => void; onAgain: (what: "genre" | "idea" | "style") => void; onCopy: (text: string, what: string) => void;
}) {
  const { p, onAgain, onCopy } = props;
  const md = useMemo(() => brief(p), [p]);
  const download = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([md], { type: "text/markdown" }));
    a.download = "PRODUCT.md";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  const again = (what: "genre" | "idea" | "style", label: string) => (
    <Button kind="ghost" icon aria-label={`Pick another ${label}`} title={`Pick another ${label}`} onClick={() => onAgain(what)}>
      <Dices size={18} aria-hidden="true" />
    </Button>
  );
  return (
    <div className="your-app">
      <section className="card kit-hero" style={scoped(p.style, currentTheme())} aria-labelledby="app-name">
        <p className="eyebrow">
          <span aria-hidden="true">{p.genre.emoji}</span> {p.genre.name} · for {p.audience}
        </p>
        <h1 id="app-name">{p.idea.name}</h1>
        <p className="kit-hero-line">{p.idea.oneLine}</p>
        <p className="kit-hero-twist">
          <Sparkles size={16} aria-hidden="true" /> Twist: {p.twist}
        </p>
        <div className="kit-hero-actions">
          <Button kind="primary">{p.idea.main}</Button>
          {props.shown.id !== p.style.id ? <Button onClick={props.onTry}>Try {p.style.name} everywhere</Button> : null}
        </div>
      </section>

      <section className="card picks" aria-labelledby="picks-title">
        <h2 id="picks-title">Your picks</h2>
        <p className="muted">Change any one; the dice pick another at random.</p>
        <dl>
          <div>
            <dt>Genre</dt>
            <dd>{p.genre.name} <span>{again("genre", "genre")}<Button kind="ghost" onClick={() => props.go("ideas")}>Browse</Button></span></dd>
          </div>
          <div>
            <dt>Idea</dt>
            <dd>{p.idea.name} <span>{again("idea", "idea")}<Button kind="ghost" onClick={() => props.go("ideas")}>Browse</Button></span></dd>
          </div>
          <div>
            <dt>Style</dt>
            <dd>{p.style.name} <span>{again("style", "style")}<Button kind="ghost" onClick={() => props.go("styles")}>Browse</Button></span></dd>
          </div>
          <div>
            <dt><label htmlFor="pick-twist">Twist</label></dt>
            <dd>
              <select id="pick-twist" className="input" value={p.ids.twist} onChange={(e) => props.onPick({ twist: Number(e.target.value) })}>
                {TWISTS.map((t, n) => <option key={t} value={n}>{t}</option>)}
              </select>
            </dd>
          </div>
          <div>
            <dt><label htmlFor="pick-audience">For</label></dt>
            <dd>
              <select id="pick-audience" className="input" value={p.ids.audience} onChange={(e) => props.onPick({ audience: Number(e.target.value) })}>
                {AUDIENCES.map((t, n) => <option key={t} value={n}>{t}</option>)}
              </select>
            </dd>
          </div>
        </dl>
      </section>

      <section className="card steps" aria-labelledby="steps-title">
        <h2 id="steps-title">Make it yours</h2>
        <ol>
          <li>
            In this project folder, run:
            <div className="kit-code">
              <code>{command(p)}</code>
              <Button kind="ghost" icon aria-label="Copy the command" onClick={() => onCopy(command(p), "Command")}><Copy size={18} aria-hidden="true" /></Button>
            </div>
            It writes PRODUCT.md, your colours and fonts (tokens.css) and your app's name.
          </li>
          <li>
            Ask Ghost Code to build it:
            <div className="kit-code">
              <code>{buildPrompt(p).split("\n")[0]} …</code>
              <Button kind="ghost" icon aria-label="Copy the build prompt" onClick={() => onCopy(buildPrompt(p), "Build prompt")}><Copy size={18} aria-hidden="true" /></Button>
            </div>
          </li>
          <li>
            Want more ideas like this? Ask Ghost Chat for ten new ones:
            <div className="kit-code">
              <code>{ideasPrompt(p).split("\n")[0]} …</code>
              <Button kind="ghost" icon aria-label="Copy the ideas prompt" onClick={() => onCopy(ideasPrompt(p), "Ideas prompt")}><Copy size={18} aria-hidden="true" /></Button>
            </div>
          </li>
        </ol>
      </section>

      <section className="card brief" aria-labelledby="brief-title">
        <div className="brief-head">
          <h2 id="brief-title">PRODUCT.md</h2>
          <span>
            <Button onClick={() => onCopy(md, "PRODUCT.md")}><Copy size={18} aria-hidden="true" /> Copy</Button>
            <Button onClick={download}><Download size={18} aria-hidden="true" /> Download</Button>
          </span>
        </div>
        <pre tabIndex={0} aria-label="PRODUCT.md, your app's brief">{md}</pre>
      </section>
    </div>
  );
}
