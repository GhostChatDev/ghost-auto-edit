import { useEffect, useRef, useState } from "react";
import { Clapperboard, Copy, Download, Film as FilmIcon, Plus, Shuffle, Square, X } from "lucide-react";
// Straight from their files: the parts' index would also bring the account service, which this app has no use for.
import { Button } from "#src/components/Button.tsx";
import { Choice, Field, Meter } from "#src/components/parts.tsx";
import { useToast } from "#src/components/Toast.tsx";
import { isBad, open, type Bad, type Clip } from "#src/edit/open.ts";
import type { Shape } from "#src/edit/frame.ts";
import { make, Trouble, type Film, type Step } from "#src/edit/make.ts";
import { asText, rows, type Result } from "#src/edit/result.ts";
import { saveFilm } from "#src/edit/save.ts";
import { examples } from "./examples.ts";
import "./app.css";

// Pick photos and videos, press one button, get a film. Everything happens on the device.
const NAME = "Ghost Auto Edit";
const MOST = 20;
const SHAPES = [["upright", "Upright"], ["square", "Square"], ["wide", "Wide"]] as const;
const SAYS: Record<Step, string> = { look: "Looking for the best moments", music: "Writing the music", film: "Cutting your film", check: "Playing it back to check" };
type At = { kind: "pick" } | { kind: "work"; step: Step; part: number } | { kind: "done"; url: string; film: Film; result: Result };

export default function AutoEdit() {
  const [clips, setClips] = useState<Clip[]>([]), [bad, setBad] = useState<Bad[]>([]), [opening, setOpening] = useState(0);
  const [shape, setShape] = useState<Shape>("upright"), [words, setWords] = useState(""), [at, setAt] = useState<At>({ kind: "pick" }), [wrong, setWrong] = useState(""), [saving, setSaving] = useState(false);
  const busy = useRef(false), seed = useRef(1), next = useRef(1), canvas = useRef<HTMLCanvasElement>(null), stop = useRef<AbortController | null>(null), head = useRef<HTMLHeadingElement>(null);
  const { say, toast } = useToast();
  useEffect(() => () => stop.current?.abort(), []);
  useEffect(() => { if (at.kind === "done") { const { url } = at; return () => URL.revokeObjectURL(url); } }, [at]);
  const was = useRef(at.kind);
  useEffect(() => { if (was.current !== at.kind) head.current?.focus({ preventScroll: true }); was.current = at.kind; }, [at.kind]); // the button that was pressed is gone

  // One at a time: a second tap while files are opening does nothing.
  const add = async (from: File[] | (() => Promise<File[]>)) => {
    if (busy.current) return;
    busy.current = true;
    setOpening(Array.isArray(from) ? from.length : 5);
    try { await take(Array.isArray(from) ? from : await from()); } catch { setWrong("The pictures couldn't be opened here. Try your own."); } finally { busy.current = false; setOpening(0); }
  };
  const take = async (files: File[]) => {
    const room = Math.max(0, MOST - clips.length), some = files.slice(0, room);
    if (files.length > room) say(`${MOST} is the most for one film. The rest stayed out.`);
    setBad([]); setWrong("");
    for (const [n, f] of some.entries()) {
      setOpening(some.length - n);
      const c = await open(f, next.current++);
      if (isBad(c)) setBad((b) => [...b, c]); else setClips((cs) => [...cs, c]);
    }
  };
  const drop = (c: Clip) => { c.close(); setClips((cs) => cs.filter((x) => x !== c)); };
  const go = async (again = false) => {
    seed.current = again ? seed.current + 1 : seed.current;
    const control = (stop.current = new AbortController());
    setWrong(""); setAt({ kind: "work", step: "look", part: 0 });
    window.scrollTo({ top: 0 });
    // The screen stays on; a phone drops that when the page is left for a moment, so it is asked for again on return.
    let awake: WakeLockSentinel | null | undefined;
    const stay = async () => { if (document.visibilityState === "visible") awake = await navigator.wakeLock?.request("screen").catch(() => null); };
    await stay();
    document.addEventListener("visibilitychange", stay);
    try {
      const font = getComputedStyle(document.body).fontFamily;
      await document.fonts.load(`700 60px ${font}`, words || "A").catch(() => []);
      const film = await make({ clips, shape, words, seed: seed.current, canvas: canvas.current!, font, signal: control.signal, onStep: (step, part) => setAt({ kind: "work", step, part }) });
      const result: Result = { width: film.width, height: film.height, seconds: film.plan.seconds, shots: film.plan.shots.length, sound: film.sound, bytes: film.blob.size, took: film.took, wrong: film.wrong, clips: clips.map((c) => c.about) };
      setAt({ kind: "done", url: URL.createObjectURL(film.blob), film, result });
    } catch (e) {
      setAt({ kind: "pick" });
      if (!control.signal.aborted) setWrong(e instanceof Trouble ? e.message : `The film stopped halfway (${(e as Error).message}). Try fewer or shorter clips.`);
    } finally { document.removeEventListener("visibilitychange", stay); void awake?.release().catch(() => {}); }
  };
  const save = async (film: Film) => {
    setSaving(true);
    const r = await saveFilm(film.blob, `auto-edit-${seed.current}.mp4`);
    setSaving(false);
    if (r !== "closed") say(r === "saved" ? "Your film is on its way to this device." : "This page isn't allowed to save files. Open the app in Safari or Chrome.");
  };
  const copy = (r: Result) => navigator.clipboard.writeText(asText(r, navigator.userAgent)).then(() => say("Copied."), () => say("Copying didn't work here. A screenshot is fine too."));

  const picker = (label: string, main: boolean) => (
    <label className={`btn ${main ? "btn-primary" : "btn-quiet"} ae-pick`}>
      {main ? <FilmIcon size={18} aria-hidden="true" /> : <Plus size={18} aria-hidden="true" />} {label}
      <input type="file" accept="image/*,video/*" multiple disabled={opening > 0} onChange={(e) => { const f = [...(e.target.files ?? [])]; e.target.value = ""; if (f.length) void add(f); }} />
    </label>
  );
  const working = at.kind === "work", empty = !clips.length && !opening;
  return (
    <div className="app">
      <header className="topbar"><span className="wordmark">{NAME}<span aria-hidden="true">.</span></span></header>
      <main className="ae">
        <section className="ae-stage" aria-label="Your film">
          <canvas ref={canvas} className={`ae-film is-${shape}`} hidden={!working || at.step === "look" || at.step === "music"} aria-hidden="true" />
          {working && (at.step === "look" || at.step === "music") ? <div className={`ae-film is-${shape} ae-wall`} aria-hidden="true">{clips.slice(0, 9).map((c) => <img key={c.id} src={c.thumb} alt="" />)}</div> : null}
          {at.kind === "done" ? <video className={`ae-film is-${shape}`} src={at.url} controls playsInline loop autoPlay /> : null}
          {at.kind === "pick" ? (empty ? <Strip /> : <ul className="ae-grid">{clips.map((c) => <li key={c.id}><img src={c.thumb} alt={`${c.kind}: ${c.name}`} />{c.kind === "video" ? <span className="ae-long">{Math.max(1, Math.round(c.seconds))} s</span> : null}<button type="button" aria-label={`Take out ${c.name}`} onClick={() => drop(c)}><X size={18} aria-hidden="true" /></button></li>)}{opening ? <li className="ae-opening" role="status"><span>Opening {opening}</span></li> : null}</ul>) : null}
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
            <Choice label="Shape of the film" options={SHAPES} value={shape} onChange={setShape} />
            <Field label="Words at the start" hint="You can leave this empty." maxLength={60} placeholder="A day by the sea" value={words} onChange={(e) => setWords(e.target.value)} />
            <div className="do"><Button kind="primary" disabled={!clips.length || opening > 0} onClick={() => void go()}><Clapperboard size={18} aria-hidden="true" /> Make my film</Button>{picker("Add more", false)}</div>
          </> : null}
          {working ? <>
            <h1 ref={head} tabIndex={-1} aria-live="polite">{SAYS[at.step]}</h1>
            <Meter label="Done" value={Math.round(overall(at.step, at.part) * 100)} max={100} />
            <p className="muted">Keep this page open until it's done.</p>
            <div className="do"><Button onClick={() => stop.current?.abort()}><Square size={16} aria-hidden="true" /> Stop</Button></div>
          </> : null}
          {at.kind === "done" ? <>
            <h1 ref={head} tabIndex={-1}>Your film is ready</h1>
            {at.film.plan.bars < 8 ? <p>It is {Math.round(at.film.plan.seconds)} seconds long, because there wasn't enough for 15. More or longer clips make it longer.</p> : null}
            {at.film.left ? <p>{at.film.left === 1 ? "One clip isn't" : `${at.film.left} clips aren't`} in it: nearly the same as another, too short, or there was no room left.</p> : null}
            <div className="do"><Button kind="primary" disabled={saving} onClick={() => void save(at.film)}><Download size={18} aria-hidden="true" /> {saving ? "Saving" : "Save"}</Button><Button onClick={() => void go(true)}><Shuffle size={18} aria-hidden="true" /> Another version</Button><Button kind="ghost" onClick={() => setAt({ kind: "pick" })}>Change clips</Button></div>
            <section className="ae-result" aria-label="Test result"><h2>Test result</h2><dl>{rows(at.result).map(([a, b]) => <div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}</dl><Button onClick={() => void copy(at.result)}><Copy size={16} aria-hidden="true" /> Copy the result</Button></section>
          </> : null}
          {wrong ? <p className="ae-wrong" role="alert">{wrong}</p> : null}
          {bad.length && at.kind === "pick" ? <div className="ae-wrong" role="alert"><ul>{bad.map((b) => <li key={b.id}><strong>{b.name}</strong> {b.why}</li>)}</ul></div> : null}
        </section>
      </main>
      {toast}
    </div>
  );
}

// Most of the time goes into the film itself.
const SHARE: Record<Step, [number, number]> = { look: [0, 0.2], music: [0.2, 0.05], film: [0.25, 0.7], check: [0.95, 0.05] };
const overall = (s: Step, part: number) => SHARE[s][0] + SHARE[s][1] * part;

// The drawing on the first screen: loose clips on the left become one film on the right, its cuts standing on the beat.
function Strip() {
  return (
    <svg className="ae-strip" viewBox="0 0 320 300" aria-hidden="true">
      <g stroke="var(--ink)" strokeWidth="3" strokeLinejoin="round">
        <rect x="26" y="34" width="86" height="60" rx="9" fill="var(--primary)" transform="rotate(-9 69 64)" />
        <rect x="18" y="118" width="62" height="86" rx="9" fill="var(--accent)" transform="rotate(6 49 161)" />
        <rect x="70" y="196" width="86" height="60" rx="9" fill="var(--sage)" transform="rotate(-5 113 226)" />
        <rect x="176" y="22" width="122" height="216" rx="18" fill="var(--surface)" />
      </g>
      <path d="M52 76l16-22 13 15 9-9 12 16z" fill="var(--on-primary)" opacity=".85" />
      <circle cx="49" cy="150" r="13" fill="var(--on-accent)" opacity=".8" /><path d="M29 190c4-22 36-22 40 0z" fill="var(--on-accent)" opacity=".8" />
      <path d="M104 212l22 14-22 14z" fill="var(--ink)" />
      <rect x="188" y="34" width="98" height="66" rx="8" fill="var(--primary)" /><rect x="188" y="106" width="98" height="52" rx="8" fill="var(--accent)" /><rect x="188" y="164" width="98" height="62" rx="8" fill="var(--sage)" />
      <path d="M118 128h38m-12-12 12 12-12 12" fill="none" stroke="var(--ink)" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      <g fill="var(--accent)">{[10, 22, 14, 30, 12, 24, 16, 34, 12, 22, 14, 28].map((h, i) => <rect key={i} x={178 + i * 10} y={288 - h} width="5" height={h} rx="2.5" />)}</g>
    </svg>
  );
}
