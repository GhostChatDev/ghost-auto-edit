import type { RefObject } from "react";
import { Clapperboard, Copy, Plus, Shuffle, Undo2 } from "lucide-react";
import { Button } from "#src/components/Button.tsx";
import { Choice } from "#src/components/parts.tsx";
import type { Asked } from "#src/edit/ask.ts";
import type { Clip } from "#src/edit/open.ts";
import { FIXES } from "#src/edit/prompts.ts";
import { asText, rows } from "#src/edit/result.ts";
import { Ask } from "./Ask.tsx";
import { Captions } from "./Captions.tsx";
import { Cards } from "./Cards.tsx";
import { Shots } from "./Shots.tsx";
import { howOf, type Kept } from "./settings.ts";
import type { Done, useFilm } from "./useFilm.ts";

// The film is there. One way to change it at a time, in tabs; what was changed is made with the button below.
export type Tab = "say" | "shots" | "cards" | "captions";
export function FilmStep({ f, done, clips, head, hears, kept, fix, setFix, fixed, setFixed, mend, say, tab: picked, setTab, onNew }: {
  f: ReturnType<typeof useFilm>; done: Done; clips: Clip[]; head: RefObject<HTMLHeadingElement | null>; hears: boolean; kept: Kept; fix: string; setFix: (t: string) => void; fixed: Asked | null; setFixed: (a: Asked | null) => void; mend: () => void; say: (t: string) => void; tab: Tab; setTab: (t: Tab) => void; onNew: () => void;
}) {
  const { film, result } = done, written = film.wants.captions && f.words.length > 0;
  const tab = picked === "captions" && !written ? "say" : picked;
  const copy = () => navigator.clipboard.writeText(asText(result, navigator.userAgent)).then(() => say("Copied."), () => say("Copying didn't work here. A screenshot is fine too."));
  const tabs: [Tab, string][] = [["say", "Say it"], ["shots", "Shots"], ["cards", f.wants.cards.length ? `Cards (${f.wants.cards.length})` : "Cards"], ...(written ? [["captions", "Captions"] as [Tab, string]] : [])];
  return <>
    <h1 ref={head} tabIndex={-1}>Your film is ready</h1>
    {film.plan.seconds < Math.min(15, film.wants.seconds) - (film.wants.tune && film.wants.sound !== "clips" ? 3.5 : 1) && film.wants.style !== "talk" ? <p>It is {Math.round(film.plan.seconds)} seconds long. More or longer clips make it longer.</p> : null}
    {film.left ? <p>{film.left === 1 ? "One clip isn't" : `${film.left} clips aren't`} in it: nearly the same as another, too short, or there was no room left.</p> : null}
    {film.quiet ? <p>{hears || film.wants.say ? "Nobody was heard, so there are no captions." : "Captions need a voice-over here: type one and make the film again."}</p> : null}
    {film.notes.map((n) => <p key={n} className="ae-wrong">{n}</p>)}
    <div className="do">{f.fits && !f.changed ? <Button onClick={() => void f.again({ ...f.wants, seed: f.wants.seed + 1 })}><Shuffle size={18} aria-hidden="true" /> Another version</Button> : null}{f.before ? <Button onClick={f.back}><Undo2 size={18} aria-hidden="true" /> The one before</Button> : null}<Button onClick={onNew}><Plus size={18} aria-hidden="true" /> New film</Button></div>
    {!f.fits ? <p>A clip of this film was taken out. You can watch and save it, but not change it. Make my film, in Style, cuts a new one.</p> : <>
    {done.how !== howOf(kept) ? <div className="do"><Button onClick={() => void f.again(f.wants)}><Clapperboard size={18} aria-hidden="true" /> Make it again {done.quick === kept.quick ? "with the new settings" : `in ${kept.quick ? "Quick" : "Best"}`}</Button></div> : null}
    <section className="ae-cut" aria-label="Change it">
      <h2>Change it</h2>
      <Choice<Tab> label="Ways to change it" options={tabs} value={tab} onChange={setTab} />
      {f.wrong ? <p className="ae-wrong" role="alert">{f.wrong}</p> : null}
      <div hidden={tab !== "say"}>
        <Ask label="Change something" hint="Another moment for shot 3" value={fix} onChange={setFix} ready={FIXES} onReady={(t) => { setFix(t); setFixed(null); }} read={fixed}>
          <div className="do"><Button onClick={mend}>Change it</Button></div>
        </Ask>
      </div>
      <div hidden={tab !== "shots"}><p className="muted">Tap a shot to move it, make it longer or show another clip.</p><Shots plan={f.plan!} clips={clips} steady={f.wants.steady} onChange={f.edit} /></div>
      <div hidden={tab !== "cards"}><Cards cards={f.wants.cards} set={(cards) => f.set({ cards })} shots={f.plan!.shots.length} /></div>
      {written ? <div hidden={tab !== "captions"}><Captions words={f.words} onLine={f.reline} /></div> : null}
    </section></>}
    <details className="ae-more"><summary>About this film</summary><section className="ae-result" aria-label="Test result"><dl>{rows(result).map(([a, b]) => <div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}</dl><Button onClick={() => void copy()}><Copy size={16} aria-hidden="true" /> Copy the result</Button></section></details>
  </>;
}
