import { useEffect, useRef, useState } from "react";
import type { Asked } from "#src/edit/ask.ts";
import { moveCards, type Card } from "#src/edit/cards.ts";
import { byShot, changeAll, type Change } from "#src/edit/change.ts";
import { make, Trouble, type Film, type Step } from "#src/edit/make.ts";
import type { Clip } from "#src/edit/open.ts";
import type { Tune } from "#src/edit/own-song.ts";
import type { Plan } from "#src/edit/plan.ts";
import type { Result } from "#src/edit/result.ts";
import { reword, type Line, type Word } from "#src/edit/words.ts";
import type { Wants } from "#src/edit/wants.ts";
import { aacHere, helpers } from "./helpers.ts";
import { reshape } from "./heroes.ts";
import { markOf } from "./mark.ts";
import { readyBell } from "./ring.ts";
import { howOf, type Kept } from "./settings.ts";

// What the app knows: what the person wants, the film that is being made or was made, and the changes not yet in it.
export type Done = { url: string; film: Film; result: Result; quick: boolean; how: string; mended?: Mended }; // how: the settings it was made with
export type At = { kind: "pick" } | { kind: "work"; step: Step | "draw"; part: number; old: Done | null } | ({ kind: "done" } & Done);
type Mended = { words: Word[]; plan: Plan; say: string; long?: number }; // captions put right by hand, the cut they belong to, and the voice-over they write down
type Held = Done & { draft: Plan | null; lines: Word[] | null; cards: Card[]; end: string }; // the film while the clips are looked at again, with what was still waiting
const CUT: (keyof Wants)[] = ["auto", "style", "seconds", "pace", "speed", "inTurn", "out", "pair", "seed"]; // these cut the film anew; the rest leaves the shots as they are
const song = (w: Wants) => (w.sound === "clips" ? "" : w.tune); // the person's own song, where it is heard: the cuts fall on its beat
const SAID: (keyof Wants)[] = ["say", "speaker", "sound", "style"];
const same = (a: Wants, b: Wants, keys: (keyof Wants)[]) => keys.every((k) => JSON.stringify(a[k]) === JSON.stringify(b[k]));

export function useFilm(clips: Clip[], start: () => Wants, kept: Kept, tunes: Tune[]) {
  const [wants, setWants] = useState<Wants>(start), [at, setAt] = useState<At>({ kind: "pick" }), [wrong, setWrong] = useState("");
  const [draft, setDraft] = useState<Plan | null>(null), [before, setBefore] = useState<Done | null>(null);
  const [held, setHeld] = useState<Held | null>(null), [later, setLater] = useState<{ wants: Wants; cards: Card[] } | null>(null); // later: new choices, put aside while the film is looked at
  const [lines, setLines] = useState<Word[] | null>(null), forgetAll = () => { setDraft(null); setLines(null); };
  const canvas = useRef<HTMLCanvasElement>(null), control = useRef<AbortController | null>(null), urls = useRef<string[]>([]), gone = useRef(0);
  useEffect(() => () => { control.current?.abort(); urls.current.forEach((u) => URL.revokeObjectURL(u)); }, []);
  const done = at.kind === "done" ? at : null, plan = draft ?? done?.film.plan ?? null, items = () => clips.map((x) => x.item ?? { id: x.id, kind: x.kind, seconds: x.seconds, looks: [] }); // one picked just now was not looked at yet
  const set = (w: Partial<Wants>) => setWants((x) => ({ ...x, ...w }));

  const run = async (w: Wants, o: { plan?: Plan; asked?: Change[]; notes?: string[]; otherPart?: boolean } = {}) => {
    const mine = gone.current, left = () => mine !== gone.current; // the person went back to the start meanwhile: then nothing of this is shown
    const last = done, old = last ?? held, shown = draft ?? held?.draft ?? (last ?? held)?.film.plan, seen = last ? wants.cards : held?.cards, mends = last ? lines && { lines, film: last.film } : held?.lines && { lines: held.lines, film: held.film }, c = (control.current = new AbortController()), cards = wants.cards, end = wants.end, hand = Boolean(draft || held?.draft || old?.film.plan.hand);
    const bell = kept.ring ? readyBell() : null, quick = kept.quick, how = howOf(kept);
    setWants(w); setWrong(""); setAt({ kind: "work", step: "look", part: 0, old });
    window.scrollTo({ top: 0 });
    // The screen stays on; a phone drops that when the page is left for a moment, so it is asked for again on return.
    let awake: WakeLockSentinel | null | undefined;
    const stay = async () => { if (document.visibilityState === "visible") awake = await navigator.wakeLock?.request("screen").catch(() => null); };
    await stay();
    document.addEventListener("visibilitychange", stay);
    try {
      // Captions put right by hand are never lost: with a voice-over they stay as long as its words do, whoever speaks; else they go with their clips into
      // the new cut. While captions are off they wait.
      const mended: Mended | undefined = mends ? { words: mends.lines, plan: mends.film.plan, say: mends.film.wants.say, long: mends.film.spoke } : (last ?? held)?.mended;
      const fits = mended && mended.say.trim() === w.say.trim(), put = w.captions && fits ? mended : undefined, spoke = put?.long ? { words: put.words, long: put.long } : undefined, keep = put && !spoke ? { words: put.words, plan: put.plan } : undefined;
      const said = !put && o.plan && o.plan === last?.film.plan && same(w, last.film.wants, SAID) && last.film.said.length ? last.film.said : undefined;
      if (clips.some((x) => x.hero && x.hero.shape !== w.shape)) await reshape(clips, w.shape, { signal: c.signal, onPart: (part) => left() || setAt({ kind: "work", step: "draw", part, old }) });
      await aacHere();
      const film = await make({ quick, fps: kept.fps, mark: await markOf(kept), otherPart: o.otherPart, tune: tunes.find((t) => t.id === w.tune), plan: o.plan, asked: o.asked, from: shown, fromCards: seen, ...(await helpers()), clips, wants: w, said, keep, spoke, canvas: canvas.current!, signal: c.signal, onStep: (step, part) => left() || setAt({ kind: "work", step, part, old }) });
      if (left()) return;
      if (hand && !o.plan) film.notes.push("The shots are chosen anew, so the changes you made to single shots are not in this one.");
      film.notes.push(...(o.notes ?? []));
      const url = URL.createObjectURL(film.blob), keepUrls = [url, ...(old ? [old.url] : [])];
      urls.current.filter((u) => !keepUrls.includes(u)).forEach((u) => URL.revokeObjectURL(u));
      urls.current = keepUrls;
      setBefore(old); setHeld(null); setLater(null); forgetAll(); setWants(film.wants);
      bell?.ring();
      setAt({ kind: "done", url, film, quick, how, mended: put ? { words: film.said, plan: film.plan, say: w.say, long: film.spoke } : w.captions ? undefined : mended, result: { width: film.width, height: film.height, seconds: film.plan.seconds, shots: film.plan.shots.length, sound: film.sound, bytes: film.blob.size, took: film.took, wrong: film.wrong, clips: clips.map((x) => x.about) } });
    } catch (e) {
      if (left()) return;
      // A film that was there already is there again as it was, with the changes still waiting.
      if (last) setWants({ ...last.film.wants, cards, end });
      setAt(last ?? { kind: "pick" });
      if (!c.signal.aborted) setWrong(e instanceof Trouble ? e.message : `The film stopped halfway (${(e as Error).message}). Try fewer or shorter clips.`);
    } finally { bell?.close(); document.removeEventListener("visibilitychange", stay); void awake?.release().catch(() => {}); }
  };
  // Again with what is wanted now: the same shots where they can stay, a new cut where they can't.
  const again = (w: Wants, a?: Asked) => {
    const film = done?.film, next = { ...w, seed: w.seed + (a?.again ? 1 : 0), song: w.song + (a?.song ? 1 : 0) }, asked = a?.changes ?? [];
    if (!film || !plan || !same(next, film.wants, CUT) || song(next) !== song(film.wants)) {
      const lost = film ? asked.filter((c) => byShot(c)) : [];
      return run(next, { asked: asked.filter((c) => !film || !byShot(c)), notes: lost.length ? ["The film is cut anew, so its shots have new numbers. What you asked for single shots was not done: look at the new shots and say it again."] : [] });
    }
    const got = changeAll(plan, items(), asked, next.seed);
    if (got.notes.length) { setWrong(got.notes.join(" ")); return; }
    return run({ ...next, cards: moveCards(next.cards, got.now) }, { plan: asked.length ? got.plan : plan, otherPart: a?.song });
  };
  // One change in the list. Gives back which shot the tools stay with, or null when it couldn't be done.
  const edit = (c: Change, follow = -1): number | null => {
    if (!plan) return null;
    const got = changeAll(plan, items(), [c], wants.seed);
    if (got.notes.length) { setWrong(got.notes.join(" ")); return null; }
    setWrong(""); setDraft(got.plan); set({ cards: moveCards(wants.cards, got.now) });
    return Math.min(follow, got.plan.shots.length - 1);
  };
  const whole = <T extends Done>(d: T | null) => (d && d.film.plan.shots.every((s) => [s.item, ...(s.two ? [s.two.item] : [])].every((id) => clips.some((c) => c.id === id))) ? d : null); // all its clips are still there, so it can be changed too
  const newer = Boolean(held && !same(wants, { ...held.film.wants, cards: held.cards, end: held.end }, Object.keys(wants) as (keyof Wants)[])); // something else was chosen since
  const waiting = Boolean(done && !same(wants, done.film.wants, ["cards", "end"]));
  return {
    tunes: [wants, later?.wants, done?.film.wants, held?.film.wants, before?.film.wants, at.kind === "work" ? at.old?.film.wants : undefined].flatMap((w) => w?.tune || []), // the songs something here still needs
    wants, set, at, done, plan, changed: Boolean(draft || lines || waiting), words: lines ?? done?.film.said ?? [],
    reline: (l: Line, text: string) => { if (done) setLines(reword(lines ?? done.film.said, l, text)); }, before, wrong, setWrong, canvas, edit, again,
    held, fits: Boolean(whole(done)), newer, first: (w: Wants, a?: Asked | null) => { forgetAll(); return run(w, { asked: a?.changes }); },
    resume: () => { const h = held; if (h) { setLater(newer ? { wants, cards: h.cards } : null); setHeld(null); setWrong(""); setDraft(h.draft); setLines(h.lines); setWants({ ...h.film.wants, cards: h.cards, end: h.end }); setAt({ kind: "done", url: h.url, film: h.film, quick: h.quick, how: h.how, result: h.result, mended: h.mended }); } },
    forget: () => { forgetAll(); setWrong(""); if (done) set({ cards: done.film.wants.cards, end: done.film.wants.end }); }, stop: () => control.current?.abort(),
    back: () => { if (!before || !done) return; const now = done; forgetAll(); setWants(before.film.wants); setLater((l) => l && { ...l, cards: before.film.wants.cards }); setAt({ kind: "done", ...before }); setBefore(now); },
    pick: () => { if (done) setHeld({ ...done, draft, lines, cards: wants.cards, end: wants.end }); if (later) { setWants({ ...later.wants, cards: wants.cards === later.cards ? later.wants.cards : wants.cards }); setLater(null); } forgetAll(); setWrong(""); setAt({ kind: "pick" }); },
    // Out of this film and back to the start: what was being made stops, and nothing of it stays.
    leave: () => { control.current?.abort(); gone.current++; urls.current.forEach((u) => URL.revokeObjectURL(u)); urls.current = []; forgetAll(); setBefore(null); setHeld(null); setLater(null); setWrong(""); setWants(start()); setAt({ kind: "pick" }); },
    // A clip was taken out: every number after it goes down by one, also in the film that waits. after: the new number, 0 for the one that went.
    renumber: (after: (n: number) => number) => { const fix = (w: Wants): Wants => ({ ...w, out: w.out.map(after).filter(Boolean), open: after(w.open), close: after(w.close), pair: w.pair && after(w.pair.with) && (!w.pair.clip || after(w.pair.clip)) ? { ...w.pair, with: after(w.pair.with), clip: after(w.pair.clip) } : null }); const film = <T extends Done>(d: T | null) => d && { ...d, film: { ...d.film, wants: fix(d.film.wants) } }; setWants(fix); setHeld(film); setBefore(film); },
  };
}
