import { useEffect, useRef, useState } from "react";
import { ask, type Asked } from "#src/edit/ask.ts";
import { change, changeAll, type Change } from "#src/edit/change.ts";
import { make, Trouble, type Film, type Step } from "#src/edit/make.ts";
import type { Clip } from "#src/edit/open.ts";
import type { Plan } from "#src/edit/plan.ts";
import type { Result } from "#src/edit/result.ts";
import { reword, type Line, type Word } from "#src/edit/words.ts";
import { WANTS, type Wants } from "#src/edit/wants.ts";
import { helpers } from "./helpers.ts";

// What the app knows: what the person wants, the film that is being made or was made, and the changes not yet in it.
export type Done = { url: string; film: Film; result: Result; mine?: boolean }; // mine: its captions were put right by hand
export type At = { kind: "pick" } | { kind: "work"; step: Step; part: number } | ({ kind: "done" } & Done);
const CUT: (keyof Wants)[] = ["style", "seconds", "pace", "inTurn", "out", "seed"]; // these cut the film anew; the rest leaves the shots as they are
const SAID: (keyof Wants)[] = ["say", "speaker", "sound", "style"];
const same = (a: Wants, b: Wants, keys: (keyof Wants)[]) => keys.every((k) => JSON.stringify(a[k]) === JSON.stringify(b[k]));

export function useFilm(clips: Clip[]) {
  const [wants, setWants] = useState<Wants>(WANTS), [at, setAt] = useState<At>({ kind: "pick" }), [wrong, setWrong] = useState("");
  const [draft, setDraft] = useState<Plan | null>(null), [before, setBefore] = useState<Done | null>(null);
  const [held, setHeld] = useState<Done | null>(null);
  const [lines, setLines] = useState<Word[] | null>(null), forgetAll = () => { setDraft(null); setLines(null); };
  const canvas = useRef<HTMLCanvasElement>(null), control = useRef<AbortController | null>(null), urls = useRef<string[]>([]);
  useEffect(() => () => { control.current?.abort(); urls.current.forEach((u) => URL.revokeObjectURL(u)); }, []);
  const done = at.kind === "done" ? at : null, plan = draft ?? done?.film.plan ?? null;
  const set = (w: Partial<Wants>) => setWants((x) => ({ ...x, ...w }));

  const run = async (w: Wants, o: { plan?: Plan; asked?: Change[] } = {}) => {
    const last = done, old = last ?? whole(held), c = (control.current = new AbortController());
    setWants(w); setWrong(""); setAt({ kind: "work", step: "look", part: 0 });
    window.scrollTo({ top: 0 });
    // The screen stays on; a phone drops that when the page is left for a moment, so it is asked for again on return.
    let awake: WakeLockSentinel | null | undefined;
    const stay = async () => { if (document.visibilityState === "visible") awake = await navigator.wakeLock?.request("screen").catch(() => null); };
    await stay();
    document.addEventListener("visibilitychange", stay);
    try {
      // Captions put right by hand are never lost: with a voice-over they stay as long as its words do, else they go with their clips into the new cut.
      const hand = last && (lines || last.mine) && w.captions ? lines ?? last.film.said : null, spoken = Boolean(w.say.trim()), mine = Boolean(hand) && (spoken ? same(w, last!.film.wants, ["say", "speaker"]) : !last!.film.wants.say.trim());
      const said = mine && spoken ? hand! : !mine && o.plan && o.plan === last?.film.plan && same(w, last.film.wants, SAID) && last.film.said.length ? last.film.said : undefined;
      const keep = mine && !spoken ? { words: hand!, plan: last!.film.plan } : undefined, waiting = Boolean(draft) && !o.plan;
      const film = await make({ ...o, ...(await helpers()), clips, wants: w, said, keep, canvas: canvas.current!, signal: c.signal, onStep: (step, part) => setAt({ kind: "work", step, part }) });
      if (waiting) film.notes.push("The shots are chosen anew, so the changes you made by hand are not in this one.");
      const url = URL.createObjectURL(film.blob), keepUrls = [url, ...(old ? [old.url] : [])];
      urls.current.filter((u) => !keepUrls.includes(u)).forEach((u) => URL.revokeObjectURL(u));
      urls.current = keepUrls;
      setBefore(old); setHeld(null); forgetAll();
      setAt({ kind: "done", url, film, mine, result: { width: film.width, height: film.height, seconds: film.plan.seconds, shots: film.plan.shots.length, sound: film.sound, bytes: film.blob.size, took: film.took, wrong: film.wrong, clips: clips.map((x) => x.about) } });
    } catch (e) {
      // A film that was there already is there again as it was, with the changes still waiting.
      if (last) setWants(last.film.wants);
      setAt(last ?? { kind: "pick" });
      if (!c.signal.aborted) setWrong(e instanceof Trouble ? e.message : `The film stopped halfway (${(e as Error).message}). Try fewer or shorter clips.`);
    } finally { document.removeEventListener("visibilitychange", stay); void awake?.release().catch(() => {}); }
  };
  // Again with what is wanted now: the same shots where they can stay, a new cut where they can't.
  const again = (w: Wants, a?: Asked) => {
    const film = done?.film, next = { ...w, seed: w.seed + (a?.again ? 1 : 0), song: w.song + (a?.song ? 1 : 0) };
    if (!film || !plan || !same(next, film.wants, CUT)) return run(next, { asked: a?.changes });
    const got = changeAll(plan, clips.map((x) => x.item!), a?.changes ?? [], next.seed);
    if (got.notes.length) { setWrong(got.notes.join(" ")); return; }
    return run(next, { plan: a?.changes.length ? got.plan : plan });
  };
  // One change in the list. Gives back which shot the tools stay with, or null when it couldn't be done.
  const edit = (c: Change, follow = -1): number | null => {
    if (!plan) return null;
    const got = change(plan, clips.map((x) => x.item!), c, wants.seed);
    if (typeof got === "string") { setWrong(got); return null; }
    setWrong(""); setDraft(got);
    return Math.min(follow, got.shots.length - 1);
  };
  const whole = (d: Done | null) => (d && d.film.plan.shots.every((s) => clips.some((c) => c.id === s.item)) ? d : null); // all its clips are still there, so it can be changed too
  return {
    wants, set, at, done, plan, changed: Boolean(draft || lines), words: lines ?? done?.film.said ?? [],
    reline: (l: Line, text: string) => { if (done) setLines(reword(lines ?? done.film.said, l, text)); }, before, wrong, setWrong, canvas, edit, again, read: ask,
    held: whole(held), first: (w: Wants, a?: Asked | null) => { forgetAll(); return run(w, { asked: a?.changes }); },
    resume: () => { const h = whole(held); if (h) { setHeld(null); setWrong(""); setWants(h.film.wants); setAt({ kind: "done", ...h }); } },
    forget: () => { forgetAll(); setWrong(""); }, stop: () => control.current?.abort(),
    back: () => { if (!before || !done) return; const now = done; forgetAll(); setWants(before.film.wants); setAt({ kind: "done", ...before }); setBefore(now); },
    pick: () => { forgetAll(); setHeld(done); setBefore(null); setWrong(""); setAt({ kind: "pick" }); },
  };
}
