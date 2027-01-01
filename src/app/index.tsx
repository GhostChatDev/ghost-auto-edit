import { useEffect, useRef, useState } from "react";
import { Clapperboard, Copy, Download, Film as FilmIcon, Plus, Shuffle, Square, Undo2, X } from "lucide-react";
// Straight from their files: the parts' index would also bring the account service, which this app has no use for.
import { Button } from "#src/components/Button.tsx";
import { Meter } from "#src/components/parts.tsx";
import { useToast } from "#src/components/Toast.tsx";
import { ask, type Asked } from "#src/edit/ask.ts";
import type { Film, Step } from "#src/edit/make.ts";
import { mixed, type Wants } from "#src/edit/wants.ts";
import { isBad, open, type Bad, type Clip } from "#src/edit/open.ts";
import { FIXES, PROMPTS } from "#src/edit/prompts.ts";
import { asText, rows, type Result } from "#src/edit/result.ts";
import { saveFilm } from "#src/edit/save.ts";
import { Ask } from "./Ask.tsx";
import { examples } from "./examples.ts";
import { hearsHere } from "./helpers.ts";
import { Captions } from "./Captions.tsx";
import { Cards } from "./Cards.tsx";
import { Setup } from "./Setup.tsx";
import { Shots } from "./Shots.tsx";
import { Strip } from "./Strip.tsx";
import { useFilm } from "./useFilm.ts";
import "./fonts.ts";
import "./app.css";

// Pick photos and videos, say what you want or don't, press one button, get a film. Everything happens on the device.
const NAME = "Ghost Auto Edit";
const MOST = 20;
const SAYS: Record<Step, string> = { look: "Looking for the best moments", music: "Writing the music", film: "Cutting your film", check: "Playing it back to check" };
type Prompted = { was: Wants; did: Partial<Wants> } | null;
const plainly = (k: keyof Wants, v: unknown) => JSON.stringify(v, (key, x) => (k === "cards" && key === "shot" ? 0 : x)); // where a card went by itself is nobody's choice
const withoutPrompt = (now: Wants, p: Prompted): Wants => (p ? { ...now, ...Object.fromEntries((Object.keys(p.did) as (keyof Wants)[]).filter((k) => plainly(k, now[k]) === plainly(k, p.did[k])).map((k) => [k, p.was[k]])) } : now);

export default function AutoEdit() {
  const [clips, setClips] = useState<Clip[]>([]), [bad, setBad] = useState<Bad[]>([]), [opening, setOpening] = useState(0), [saving, setSaving] = useState(false), [hears, setHears] = useState(false);
  const [text, setText] = useState(""), [read, setRead] = useState<Asked | null>(null), [fix, setFix] = useState(""), [fixed, setFixed] = useState<Asked | null>(null);
  const f = useFilm(clips), { at, wants } = f, done = f.done;
  const busy = useRef(false), next = useRef(1), used = useRef(""), set = useRef<Prompted>(null), head = useRef<HTMLHeadingElement>(null);
  const { say, toast } = useToast();
  useEffect(() => { void hearsHere().then(setHears); }, []);
  const was = useRef(at.kind);
  useEffect(() => { if (was.current !== at.kind) head.current?.focus({ preventScroll: true }); was.current = at.kind; }, [at.kind]); // the button that was pressed is gone

  // One at a time: a second tap while files are opening does nothing.
  const add = async (from: File[] | (() => Promise<File[]>)) => {
    if (busy.current) return;
    busy.current = true;
    setOpening(Array.isArray(from) ? from.length : 5);
    try { await take(Array.isArray(from) ? from : await from()); } catch { f.setWrong("The pictures couldn't be opened here. Try your own."); } finally { busy.current = false; setOpening(0); }
  };
  const take = async (files: File[]) => {
    const room = Math.max(0, MOST - clips.length), some = files.slice(0, room);
    if (files.length > room) say(`${MOST} is the most for one film. The rest stayed out.`);
    setBad([]); f.setWrong("");
    for (const [n, file] of some.entries()) {
      setOpening(some.length - n);
      const c = await open(file, next.current++);
      if (isBad(c)) setBad((b) => [...b, c]); else setClips((cs) => [...cs, c]);
    }
  };
  const drop = (c: Clip) => {
    const n = clips.indexOf(c) + 1, after = (x: number) => (x === n ? 0 : x > n ? x - 1 : x);
    c.close(); setClips((cs) => cs.filter((x) => x !== c));
    f.renumber(after); // the numbers go along, also in the prompt that was read
    setRead((r) => r && { ...r, changes: r.changes.flatMap((x) => { const k = "clip" in x ? after(x.clip) : 1; return !k ? [] : ["clip" in x ? { ...x, clip: k } : x]; }) });
  };

  // The prompt sets the choices below it. What was typed and not yet used is used when the film is made.
  // Another prompt takes back what the one before set, as long as nobody chose something else by hand since.
  const use = (t: string) => {
    const a = ask(t), plain = withoutPrompt(wants, set.current), now = mixed(plain, a);
    set.current = { was: plain, did: { ...a.wants, ...(now.cards !== plain.cards ? { cards: now.cards } : {}) } };
    used.current = t; setText(t); setRead(a); f.set(now);
    return { a, now };
  };
  const first = () => { const { a, now } = text !== used.current ? use(text) : { a: read, now: wants }; setFix(""); setFixed(null); void f.first(now, a); };
  const mend = () => {
    const a = ask(fix);
    setFixed(a);
    if (!a.did.length) { f.setWrong(fix.trim() ? "" : "Type what to change, or tap a ready prompt."); return; }
    void f.again(mixed(wants, a), a);
  };
  const save = async (film: Film) => {
    setSaving(true);
    const r = await saveFilm(film.blob, `auto-edit-${film.wants.seed}.mp4`);
    setSaving(false);
    if (r !== "closed") say(r === "saved" ? "Your film is on its way to this device." : "This page isn't allowed to save files. Open the app in Safari or Chrome.");
  };
  const copy = (r: Result) => navigator.clipboard.writeText(asText(r, navigator.userAgent)).then(() => say("Copied."), () => say("Copying didn't work here. A screenshot is fine too."));

  const picker = (label: string, main: boolean) => (
    <label className={`btn ${main ? "btn-primary" : "btn-quiet"} ae-pick`}>
      {main ? <FilmIcon size={18} aria-hidden="true" /> : <Plus size={18} aria-hidden="true" />} {label}
      <input type="file" accept="image/*,video/*" multiple disabled={opening > 0} onChange={(e) => { const got = [...(e.target.files ?? [])]; e.target.value = ""; if (got.length) void add(got); }} />
    </label>
  );
  const working = at.kind === "work", early = working && (at.step === "look" || at.step === "music"), empty = !clips.length && !opening, shape = done ? done.film.wants.shape : wants.shape;
  const wont = bad.length && at.kind === "pick" ? <div className="ae-wrong" role="alert"><ul>{bad.map((b) => <li key={b.id}><strong>{b.name}</strong> {b.why}</li>)}</ul></div> : null;
  return (
    <div className="app">
      <header className="topbar"><span className="wordmark">{NAME}<span aria-hidden="true">.</span></span></header>
      <main className={`ae is-${at.kind}`}>
        <section className="ae-stage" aria-label="Your film">
          <canvas ref={f.canvas} className={`ae-film is-${shape}`} hidden={!working || early} aria-hidden="true" />
          {early ? <div className={`ae-film is-${shape} ae-wall`} aria-hidden="true">{clips.slice(0, 9).map((c) => <img key={c.id} src={c.thumb} alt="" />)}</div> : null}
          {done ? <video key={done.url} className={`ae-film is-${shape}`} src={done.url} controls playsInline loop autoPlay /> : null}
          {at.kind === "pick" ? (empty ? <Strip /> : <ul className="ae-grid">{clips.map((c, n) => <li key={c.id}><img src={c.thumb} alt={`${c.kind}: ${c.name}`} /><span className="ae-long">{n + 1}{c.kind === "video" ? `, ${Math.max(1, Math.round(c.seconds))} s` : ""}</span><button type="button" aria-label={`Take out ${c.name}`} onClick={() => drop(c)}><X size={18} aria-hidden="true" /></button></li>)}{opening ? <li className="ae-opening"><span role="status">Opening {opening}</span></li> : null}</ul>) : null}
        </section>

        <section className="ae-side">
          {at.kind === "pick" && empty ? <>
            <h1 ref={head} tabIndex={-1}>Your clips in. A film out.</h1>
            <p>Pick about five photos and videos. The app finds the best moments, cuts them on the beat and adds music.</p>
            <div className="do">{picker("Pick photos and videos", true)}<Button kind="ghost" onClick={() => void add(examples)}>Try with examples</Button></div>
            <p className="muted">They stay on this device. Nothing is uploaded.</p>
          </> : null}
          {at.kind === "pick" && !empty ? <>
            <h1 ref={head} tabIndex={-1}>{clips.length} {clips.length === 1 ? "clip" : "clips"} ready</h1>
            <div className="do"><Button kind="primary" disabled={!clips.length || opening > 0} onClick={first}><Clapperboard size={18} aria-hidden="true" /> Make my film</Button>{picker("Add more", false)}{f.held ? <Button kind="ghost" onClick={f.resume}><Undo2 size={18} aria-hidden="true" /> Back to my film</Button> : null}</div>
            {f.wrong ? <p className="ae-wrong" role="alert">{f.wrong}</p> : null}
            {wont}
            <Ask label="Say what you want" hint='Promo for Reels, 15 seconds. Start with "Big sale today".' value={text} onChange={setText} ready={PROMPTS} onReady={(t) => void use(t)} read={read}>
              {text.trim() && text !== used.current ? <div className="do"><Button onClick={() => use(text)}>Use this prompt</Button></div> : null}
            </Ask>
            <Setup wants={wants} set={f.set} hears={hears} />
          </> : null}
          {working ? <>
            <h1 ref={head} tabIndex={-1} aria-live="polite">{at.step === "music" && wants.captions ? "Writing the music and the captions" : SAYS[at.step]}</h1>
            <Meter label="Done" value={Math.round(overall(at.step, at.part) * 100)} max={100} />
            <p className="muted">Keep this page open until it's done.</p>
            <div className="do"><Button onClick={f.stop}><Square size={16} aria-hidden="true" /> Stop</Button></div>
          </> : null}
          {done && f.plan ? <>
            <h1 ref={head} tabIndex={-1}>Your film is ready</h1>
            {done.film.plan.seconds < Math.min(15, done.film.wants.seconds) - 1 && done.film.wants.style !== "talk" ? <p>It is {Math.round(done.film.plan.seconds)} seconds long. More or longer clips make it longer.</p> : null}
            {done.film.left ? <p>{done.film.left === 1 ? "One clip isn't" : `${done.film.left} clips aren't`} in it: nearly the same as another, too short, or there was no room left.</p> : null}
            {done.film.quiet ? <p>{hears || done.film.wants.say ? "Nobody was heard, so there are no captions." : "Captions need a voice-over here: type one and make the film again."}</p> : null}
            {done.film.notes.map((n) => <p key={n} className="ae-wrong">{n}</p>)}
            <div className="do"><Button kind={f.changed ? "quiet" : "primary"} disabled={saving} onClick={() => void save(done.film)}><Download size={18} aria-hidden="true" /> {saving ? "Saving" : "Save"}</Button><Button disabled={f.changed} onClick={() => void f.again({ ...wants, seed: wants.seed + 1 })}><Shuffle size={18} aria-hidden="true" /> Another version</Button>{f.before ? <Button kind="ghost" onClick={f.back}><Undo2 size={18} aria-hidden="true" /> The one before</Button> : null}<Button kind="ghost" onClick={f.pick}>Clips and style</Button></div>
            <Ask label="Change something" hint="Another moment for shot 3" value={fix} onChange={setFix} ready={FIXES} onReady={(t) => { setFix(t); setFixed(null); }} read={fixed} error={f.wrong}>
              <div className="do"><Button onClick={mend}>Change it</Button></div>
            </Ask>
            <section className="ae-cut" aria-label="Shots"><h2>Shots</h2>
              {f.changed ? <div className="do ae-pending"><Button kind="primary" onClick={() => void f.again(wants)}><Clapperboard size={18} aria-hidden="true" /> Make the changes</Button><Button kind="ghost" onClick={f.forget}>Forget them</Button></div> : <p className="muted">Tap a shot to change it.</p>}
              <Shots plan={f.plan} clips={clips} onChange={f.edit} />
              <details className="ae-more" open={wants.cards.length > 0}><summary>Moving cards</summary><Cards cards={wants.cards} set={(cards) => f.set({ cards })} shots={f.plan.shots.length} /></details>
              {done.film.wants.captions && f.words.length ? <Captions words={f.words} onLine={f.reline} /> : null}
            </section>
            <details className="ae-more"><summary>About this film</summary><section className="ae-result" aria-label="Test result"><dl>{rows(done.result).map(([a, b]) => <div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}</dl><Button onClick={() => void copy(done.result)}><Copy size={16} aria-hidden="true" /> Copy the result</Button></section></details>
          </> : null}
          {empty ? wont : null}
          {f.wrong && empty ? <p className="ae-wrong" role="alert">{f.wrong}</p> : null}
        </section>
      </main>
      {toast}
    </div>
  );
}

// Most of the time goes into the film itself.
const SHARE: Record<Step, [number, number]> = { look: [0, 0.2], music: [0.2, 0.05], film: [0.25, 0.7], check: [0.95, 0.05] };
const overall = (s: Step, part: number) => SHARE[s][0] + SHARE[s][1] * part;
