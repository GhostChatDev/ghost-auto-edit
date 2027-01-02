import { useCallback, useEffect, useRef, useState } from "react";
import { Box, Clapperboard, Download, Film as FilmIcon, Images, Plus, Share2, Square, SlidersHorizontal, Undo2, WandSparkles, X } from "lucide-react";
// Straight from their files: the parts' index would also bring the account service, which this app has no use for.
import { Button } from "#src/components/Button.tsx";
import { Meter } from "#src/components/parts.tsx";
import { Sheet } from "#src/components/Sheet.tsx";
import { useToast } from "#src/components/Toast.tsx";
import { ask, type Asked } from "#src/edit/ask.ts";
import { AUTO } from "#src/edit/auto.ts";
import type { Step } from "#src/edit/make.ts";
import { mixed, type Wants } from "#src/edit/wants.ts";
import { isBad, open, type Bad, type Clip } from "#src/edit/open.ts";
import { isFigure } from "#src/edit/moves.ts";
import { openSong } from "#src/edit/open-song.ts";
import type { Tune } from "#src/edit/own-song.ts";
import { PROMPTS } from "#src/edit/prompts.ts";
import { saveFilm } from "#src/edit/save.ts";
import { STYLES } from "#src/edit/styles.ts";
import { Ask } from "./Ask.tsx";
import { examples } from "./examples.ts";
import { useGhostMedia } from "./ghost-media.ts";
import { hearsHere } from "./helpers.ts";
import { FilmStep, type Tab } from "./FilmStep.tsx";
import { openHero } from "./heroes.ts";
import { HeroSheet } from "./HeroSheet.tsx";
import { Settings } from "./Settings.tsx";
import { fileName, FRESH, startOf, useSettings, worth, type Kept } from "./settings.ts";
import { Setup } from "./Setup.tsx";
import { ShareSheet } from "./ShareSheet.tsx";
import { Strip } from "./Strip.tsx";
import { Top, type Step as Place } from "./Top.tsx";
import { useBack, useStay } from "./useBack.ts";
import { useFilm, type Done } from "./useFilm.ts";
import "./fonts.ts";
import "./app.css";

// Three steps: pick the clips, choose the style or leave it, get the film. Everything happens on the device.
// From every step there is a way back, and a way out to the start.
const NAME = "Ghost Auto Edit";
const isSong = (f: File) => f.type.startsWith("audio/") || /\.(mp3|wav|m4a|ogg|opus|flac|aac)$/i.test(f.name);
const MOST = 20;
const SHAPE = { upright: "upright", square: "square", wide: "wide" } as const;
const SAYS: Record<Step | "draw", string> = { draw: "Drawing your 3D heroes for this shape", look: "Looking for the best moments", music: "Writing the music", film: "Cutting your film", check: "Playing it back to check" };
type Prompted = { was: Wants; did: Partial<Wants> } | null;
const plainly = (k: keyof Wants, v: unknown) => JSON.stringify(v, (key, x) => (k === "cards" && key === "shot" ? 0 : x)); // where a card went by itself is nobody's choice
const withoutPrompt = (now: Wants, p: Prompted): Wants => (p ? { ...now, ...Object.fromEntries((Object.keys(p.did) as (keyof Wants)[]).filter((k) => plainly(k, now[k]) === plainly(k, p.did[k])).map((k) => [k, p.was[k]])) } : now);

export default function AutoEdit() {
  const [clips, setClips] = useState<Clip[]>([]), [how, setHow] = useState<"Drawing" | "Converting">("Drawing"), [bad, setBad] = useState<Bad[]>([]), [opening, setOpening] = useState(0), [drawing, setDrawing] = useState(""), [saving, setSaving] = useState(false), [hears, setHears] = useState(false);
  const [text, setText] = useState(""), [read, setRead] = useState<Asked | null>(null), [fix, setFix] = useState(""), [fixed, setFixed] = useState<Asked | null>(null), [tab, setTab] = useState<Tab>("say");
  const keep = useSettings(), kept = keep.value, [place, setPlace] = useState<"clips" | "style">("clips"), [sheet, setSheet] = useState<"settings" | "leave" | "hero" | "share" | null>(null), [saved, setSaved] = useState<string[]>([]);
  const [tunes, setTunes] = useState<Tune[]>([]), [tuning, setTuning] = useState({ on: false, wrong: "" });
  const f = useFilm(clips, () => startOf(kept), kept, tunes), { at, wants } = f, done = f.done;
  const busy = useRef(false), round = useRef(0), pen = useRef<AbortController | null>(null), next = useRef(1), used = useRef(""), set = useRef<Prompted>(null), head = useRef<HTMLHeadingElement>(null);
  const { say, toast } = useToast();
  useEffect(() => { void hearsHere().then(setHears); }, []);
  const here = at.kind !== "pick" ? at.kind : clips.length || f.held ? place : "start", was = useRef<string>(here);
  useEffect(() => { if (sheet) return; if (was.current !== here) { head.current?.focus({ preventScroll: true }); scrollTo({ top: 0 }); } was.current = here; }, [here, sheet]); // the button that was pressed is gone; an open sheet keeps the focus until it closes
  const url = done?.url, setKept = keep.set;
  useEffect(() => { if (url && done) setKept({ ...kept, last: worth(done.film.wants) }); }, [url]); // eslint-disable-line react-hooks/exhaustive-deps -- once for each film

  // One at a time: a second tap while files are opening does nothing.
  const add = async (from: File[] | (() => Promise<File[]>)) => {
    if (busy.current) return;
    busy.current = true;
    const mine = round.current;
    setOpening(Array.isArray(from) ? from.length : 5);
    try { const files = Array.isArray(from) ? from : await from(); if (mine === round.current) await take(files, mine); } catch { if (mine === round.current) f.setWrong("The pictures couldn't be opened here. Try your own."); } finally { if (mine === round.current) { busy.current = false; setOpening(0); } }
  };
  const take = async (files: File[], mine: number) => {
    const room = Math.max(0, MOST - clips.length), some = files.slice(0, room);
    if (files.length > room) say(`${MOST} is the most for one film. The rest stayed out.`);
    setBad([]); f.setWrong("");
    let many = clips.filter((x) => x.hero).length;
    for (const [n, file] of some.entries()) {
      setOpening(some.length - n);
      const id = next.current++;
      if (isSong(file)) { const why = await song(file); if (mine !== round.current) return; if (why) setBad((b) => [...b, { id, name: file.name, why }]); else say(`${file.name} is the song of your film now.`); continue; }
      let c: Clip | Bad;
      if (isFigure(file)) { const p = (pen.current = new AbortController()), nth = ++many; setDrawing(file.name); try { c = await openHero({ file, moves: [], shape: wants.shape, nth }, id, { signal: p.signal, onPart: (x) => { if (mine === round.current) setDrawing(`${file.name}, ${Math.round(x * 100)}%`); } }); } catch (e) { if (mine !== round.current) return; c = { id, name: file.name, why: (e as Error).message }; } finally { if (mine === round.current) setDrawing(""); } }
      else c = await open(file, id);
      // A kind of video this phone can't open goes through ffmpeg, where the app brings it along.
      if (isBad(c) && c.odd) {
        const { canRescue, rescue } = await import("#src/rescue/rescue.ts");
        if (await canRescue()) { const p = (pen.current = new AbortController()); setDrawing(file.name); setHow("Converting"); try { const got = await rescue(file, { signal: p.signal, onPart: (x) => { if (mine === round.current) setDrawing(`${file.name}, ${Math.round(x * 100)}%`); } }), now = await open(got, id); if (!isBad(now)) { c = now; if (now.seconds > 59) say(`Of ${file.name} the first minute is here. More would take this phone too long.`); } } catch { if (mine !== round.current) return; } finally { if (mine === round.current) { setDrawing(""); setHow("Drawing"); } } }
      }
      if (mine !== round.current) { if (!isBad(c)) c.close(); return; } // the person left meanwhile
      if (isBad(c)) setBad((b) => [...b, c]); else setClips((cs) => [...cs, c]);
    }
  };
  // A 3D hero: drawn into a clip in the film's shape, which takes some seconds.
  const hero = async (file: () => Promise<File>, name: string, moves: string[]) => {
    setSheet(null);
    if (busy.current) return;
    if (clips.length >= MOST) return say(`${MOST} is the most for one film.`);
    busy.current = true; setBad([]); f.setWrong(""); setOpening(1); setDrawing(name);
    const mine = round.current, c = (pen.current = new AbortController()), id = next.current++;
    try {
      const got = await openHero({ file: await file(), moves, shape: wants.shape, nth: clips.filter((x) => x.hero).length + 1 }, id, { signal: c.signal, onPart: (p) => { if (mine === round.current) setDrawing(`${name}, ${Math.round(p * 100)}%`); } });
      if (mine !== round.current) { if (!isBad(got)) got.close(); return; }
      if (isBad(got)) setBad([got]); else setClips((cs) => [...cs, got]);
    } catch (e) { if (mine === round.current) setBad([{ id, name, why: (e as Error).message }]); } finally { if (mine === round.current) { busy.current = false; setOpening(0); setDrawing(""); } }
  };
  // What was picked in Ghost Media comes in beside what is there. While a film is made or looked at, it waits for the clips.
  const media = useGhostMedia((files) => { if (working || opening) return say("Wait until this is done, then pick them again."); if (done) go("clips"); setSheet(null); void add(files); });
  // Gives back what went wrong, or nothing.
  const song = async (file: File): Promise<string | undefined> => {
    const mine = round.current;
    setTuning({ on: true, wrong: "" });
    const t = await openSong(file);
    if (mine !== round.current) return;
    setTuning({ on: false, wrong: "why" in t ? t.why : "" });
    if ("why" in t) return t.why;
    setTunes((all) => [...all.filter((x) => x.id !== t.id), t]); f.set({ tune: t.id, song: 0, ...(wants.sound === "clips" ? { sound: "both" } : {}) });
  };
  // The songs of films that can still be gone back to stay; the others give their memory back.
  const needed = f.tunes.join("\n");
  useEffect(() => setTunes((all) => (all.every((x) => needed.includes(x.id)) ? all : all.filter((x) => needed.includes(x.id)))), [needed]);
  const drop = (c: Clip) => {
    if (clips.length === 1 && !shown && !opening) return leave();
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
  // "Edit it for me": everything is set to what a talking video needs; what was typed or chosen before stays where it doesn't get in the way.
  const byItself = () => { const now = { ...wants, ...AUTO }; f.set(now); void f.first(now, read); };
  const mend = () => {
    const a = ask(fix);
    setFixed(a);
    if (!a.did.length) { f.setWrong(fix.trim() ? "" : "Type what to change, or tap a ready prompt."); return; }
    void f.again(mixed(wants, a), a);
  };
  const save = async ({ film, url }: Done) => {
    setSaving(true);
    const r = await saveFilm(film.blob, fileName(kept, film.wants.seed));
    setSaving(false);
    if (r === "saved") setSaved((s) => [...s, url]);
    if (r !== "closed") say(r === "saved" ? "Your film is on its way to this device." : "This page isn't allowed to save files. Open the app in Safari or Chrome.");
  };
  // One step back, out to the start, and along the steps. What would be lost is asked about first.
  const shown = done ?? f.held ?? (at.kind === "work" ? at.old : null), unsaved = [shown, f.before].filter((d): d is Done => d !== null && !saved.includes(d.url)); // the films that would be lost
  const working = at.kind === "work", inside = clips.length > 0 || opening > 0 || shown !== null;
  const leave = () => { round.current++; pen.current?.abort(); busy.current = false; setOpening(0); setDrawing(""); clips.forEach((c) => c.close()); f.leave(); setClips([]); setBad([]); setText(""); setRead(null); setFix(""); setFixed(null); used.current = ""; set.current = null; setSaved([]); setTunes([]); setTuning({ on: false, wrong: "" }); setTab("say"); setPlace("clips"); setSheet(null); scrollTo({ top: 0 }); };
  const out = () => { if (shown && !unsaved.length && !working && !f.changed && !f.held?.draft && !f.held?.lines) leave(); else setSheet("leave"); };
  const go = (to: Place) => {
    if (to === "film") { if (f.newer) say("This is your film as it was. Your new choices wait in Style."); return f.resume(); }
    if (done) f.pick();
    setPlace(to);
  };
  const stepBack = () => { if (sheet) setSheet(null); else if (working) f.stop(); else if (done) go("style"); else if (place === "style") setPlace("clips"); else if (inside) out(); return inside || Boolean(sheet); };
  useBack(inside || sheet !== null, stepBack);
  useStay(unsaved.length > 0 || working);
  const closeSheet = useCallback(() => setSheet(null), []);
  // Words that end every film go into this one too, unless it has its own.
  // On the start screen all of them count at once; while a film is made they wait until it is there.
  const keepThis = (k: Partial<Kept>) => { const now = { ...kept, ...k }; if (!inside) f.set(startOf(now)); else if (k.end !== undefined && wants.end === kept.end && !working) f.set({ end: k.end }); keep.set(now); };
  const endThen = useRef<string | null>(null);
  useEffect(() => {
    if (working) endThen.current = kept.end;
    else if (endThen.current !== null) { if (kept.end !== endThen.current && wants.end === endThen.current) f.set({ end: kept.end }); endThen.current = null; }
  }, [working]); // eslint-disable-line react-hooks/exhaustive-deps -- at the start and the end of the making

  const picker = (label: string, main: boolean) => (
    <label className={main ? "btn btn-primary ae-pick" : "ae-pick ae-add"}>
      {main ? <FilmIcon size={18} aria-hidden="true" /> : <Plus size={24} aria-hidden="true" />} {label}
      <input type="file" accept="image/*,video/*" multiple disabled={opening > 0} onChange={(e) => { const got = [...(e.target.files ?? [])]; e.target.value = ""; if (got.length) void add(got); }} />
    </label>
  );
  const early = working && (at.step === "draw" || at.step === "look" || at.step === "music"), empty = !inside, shape = done ? done.film.wants.shape : wants.shape;
  const wont = bad.length && at.kind === "pick" ? <div className="ae-wrong" role="alert"><ul>{bad.map((b) => <li key={b.id}><strong>{b.name}</strong> {b.why}</li>)}</ul></div> : null;
  return (
    <div className="app">
      <Top name={NAME} inside={inside} step={at.kind === "pick" ? place : "film"} can={(to) => !working && !opening && (to === "film" ? Boolean(f.held) && !tuning.on : clips.length > 0)} back={working ? "Stop and go back" : done ? "Back to the style" : place === "style" ? "Back to the clips" : "Back to the start"} onBack={stepBack} onGo={go} onSettings={() => setSheet("settings")} onLeave={out} />
      <main className={`ae is-${at.kind} at-${here}`}>
        <section className="ae-stage" aria-label="Your film">
          <canvas ref={f.canvas} className={`ae-film is-${shape}`} hidden={!working || early} aria-hidden="true" />
          {early ? <div className={`ae-film is-${shape} ae-wall`} aria-hidden="true">{clips.slice(0, 9).map((c) => <img key={c.id} src={c.thumb} alt="" />)}</div> : null}
          {done ? <video key={done.url} className={`ae-film is-${shape}`} src={done.url} controls playsInline loop autoPlay /> : null}
          {at.kind === "pick" ? (empty ? <Strip /> : <ul className="ae-grid">{clips.map((c, n) => <li key={c.id}><img src={c.thumb} alt={`${c.kind}: ${c.name}`} /><span className="ae-long">{n + 1}{c.kind === "video" ? `, ${Math.max(1, Math.round(c.seconds))} s` : ""}</span><button type="button" aria-label={`Take out ${c.name}`} onClick={() => drop(c)}><X size={18} aria-hidden="true" /></button></li>)}{!opening && clips.length < MOST && place === "clips" ? <><li>{picker("Add more", false)}</li><li><button type="button" className="ae-add ae-add-hero" onClick={() => setSheet("hero")}><Box size={24} aria-hidden="true" /> 3D hero</button></li>{media.on ? <li><button type="button" className="ae-add ae-add-hero" onClick={media.library}><Images size={24} aria-hidden="true" /> Ghost Media</button></li> : null}</> : null}{opening ? <li className="ae-opening"><span>{drawing ? <>{how} {drawing}</> : <>Opening {opening}</>}</span></li> : null}</ul>) : null}
        </section>

        <section className="ae-side">
          {at.kind === "pick" && empty ? <>
            <h1 ref={head} tabIndex={-1}>Your clips in. A film out.</h1>
            <p>Pick about five photos and videos, up to 20 minutes each. The app finds the best moments, cuts them on the beat and adds music.</p>
            <div className="do">{picker("Pick photos and videos", true)}<Button onClick={() => setSheet("hero")}><Box size={18} aria-hidden="true" /> Add a 3D hero</Button>{media.on ? <Button onClick={media.library}><Images size={18} aria-hidden="true" /> From Ghost Media</Button> : null}<Button kind="ghost" onClick={() => void add(examples)}>Try with examples</Button></div>
            <p className="muted">They stay on this device. Nothing is uploaded.</p>
          </> : null}
          {at.kind === "pick" && !empty && place === "clips" ? <>
            <h1 ref={head} tabIndex={-1}>{clips.length ? `${clips.length} ${clips.length === 1 ? "clip" : "clips"} ready` : opening ? "Opening your clips" : "No clips"}</h1>
            {clips.some((c) => c.heard) ? <section className="ae-auto" aria-label="Edit it for me">
              <h2>Somebody talks in it?</h2>
              <p>The app edits it all: pauses{hears ? ", ums and failed takes" : ""} go{hears ? "; captions, zooms and a title come" : ""}, with music and sound effects.</p>
              <div className="do"><Button kind="primary" disabled={opening > 0 || tuning.on} onClick={byItself}><WandSparkles size={18} aria-hidden="true" /> Edit it for me</Button></div>
            </section> : null}
            <p>{clips.some((c) => c.heard) ? "No talking? " : ""}Tap Make my film and the app does the rest. Or choose the style and your words first.</p>
            {f.wrong ? <p className="ae-wrong" role="alert">{f.wrong}</p> : null}
            {wont}
          </> : null}
          {at.kind === "pick" && !empty && place === "style" ? <>
            <h1 ref={head} tabIndex={-1}>How should it look?</h1>
            {f.wrong ? <p className="ae-wrong" role="alert">{f.wrong}</p> : null}
            <Ask label="Say what you want" hint='Promo for Reels, 15 seconds. Start with "Big sale today".' value={text} onChange={setText} ready={PROMPTS} onReady={(t) => void use(t)} read={read}>
              {text.trim() && text !== used.current ? <div className="do"><Button onClick={() => use(text)}>Use this prompt</Button></div> : null}
            </Ask>
            <h2 className="ae-or">Or choose</h2>
            <Setup clips={clips.length} wants={wants} set={f.set} hears={hears} song={{ name: tunes.find((t) => t.id === wants.tune)?.name ?? "", longer: Boolean(tunes.find((t) => t.id === wants.tune)?.longer), opening: tuning.on, wrong: tuning.wrong, pick: (x) => void song(x), drop: () => f.set({ tune: "" }) }} />
          </> : null}
          {working ? <>
            <h1 ref={head} tabIndex={-1} aria-live="polite">{at.step === "music" && wants.captions ? "Writing the music and the captions" : SAYS[at.step]}</h1>
            <Meter label="Done" value={Math.round(overall(at.step, at.part) * 100)} max={100} />
            <p className="muted">Keep this page open until it's done.</p>
            <div className="do"><Button onClick={f.stop}><Square size={16} aria-hidden="true" /> Stop</Button></div>
          </> : null}
          {done && f.plan ? <FilmStep f={f} done={done} clips={clips} head={head} hears={hears} kept={kept} fix={fix} setFix={setFix} fixed={fixed} setFixed={setFixed} mend={mend} say={say} tab={tab} setTab={setTab} onNew={out} /> : null}
          {empty ? wont : null}
          {f.wrong && empty ? <p className="ae-wrong" role="alert">{f.wrong}</p> : null}
        </section>
      </main>
      {at.kind === "pick" && !empty ? <div className="ae-bar" role="region" aria-label="What to do next"><p>{STYLES[wants.style].name}, {SHAPE[wants.shape]}, up to {wants.seconds} s{wants.cards.length ? `, ${wants.cards.length} ${wants.cards.length === 1 ? "card" : "cards"}` : ""}</p><div>
        {f.held ? <Button disabled={tuning.on} onClick={() => go("film")}><Undo2 size={18} aria-hidden="true" /> Back to my film</Button> : place === "clips" ? <Button disabled={opening > 0} onClick={() => setPlace("style")}><SlidersHorizontal size={18} aria-hidden="true" /> Choose style</Button> : null}
        <Button kind="primary" disabled={!clips.length || opening > 0 || tuning.on} onClick={first}><Clapperboard size={18} aria-hidden="true" /> Make my film</Button></div></div> : null}
      {done ? <div className="ae-bar" role="region" aria-label="What to do next">{f.changed && f.fits ? <><p>Your changes are not in the film yet.</p><div><Button onClick={f.forget}>Forget them</Button><Button kind="primary" onClick={() => void f.again(wants)}><Clapperboard size={18} aria-hidden="true" /> Make the changes</Button></div></>
        : <div><Button onClick={() => setSheet("share")}><Share2 size={18} aria-hidden="true" /> Share</Button><Button kind="primary" disabled={saving} onClick={() => void save(done)}><Download size={18} aria-hidden="true" /> {saving ? "Saving" : "Save"}</Button></div>}</div> : null}
      {sheet === "settings" ? <Settings kept={kept} set={keepThis} hears={hears} saved={keep.saved} onForget={() => keepThis(FRESH)} onClose={closeSheet} /> : null}
      {sheet === "share" && done ? <ShareSheet done={done} clips={clips} tunes={tunes} whole={f.fits} kept={kept} media={media.on ? media.keep : null} name={fileName(kept, done.film.wants.seed)} onSaved={() => setSaved((s) => [...s, done.url])} onSave={() => void save(done)} onClose={closeSheet} /> : null}
      {sheet === "hero" ? <HeroSheet onFiles={(files) => { setSheet(null); void add(files); }} onAdd={(file, name, moves) => void hero(file, name, moves)} onClose={closeSheet} /> : null}
      {sheet === "leave" ? <Sheet title="Leave this film?" onClose={closeSheet} actions={<><Button onClick={closeSheet}>Stay here</Button>{unsaved.length ? <Button disabled={saving} onClick={() => void save(unsaved[0])}><Download size={18} aria-hidden="true" /> Save</Button> : null}<Button kind="danger" onClick={leave}>Leave</Button></>}>
        <p>{working ? "The film being made stops. " : ""}{!shown ? "The clips you picked go from the app." : !unsaved.length ? "Your film is saved." : unsaved[0] === shown ? "Save your film first if you want to keep it." : "Your film is saved, but the one before it isn't."}{f.changed || f.held?.draft || f.held?.lines ? " Your last changes are not in it yet." : ""} Your own photos and videos stay as they are.</p>
      </Sheet> : null}
      {toast}
    </div>
  );
}

// Most of the time goes into the film itself.
const SHARE: Record<Step | "draw", [number, number]> = { draw: [0, 0], look: [0, 0.2], music: [0.2, 0.05], film: [0.25, 0.7], check: [0.95, 0.05] };
const overall = (s: Step | "draw", part: number) => SHARE[s][0] + SHARE[s][1] * part;
