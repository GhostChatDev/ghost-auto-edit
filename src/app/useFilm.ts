import { useEffect, useRef, useState } from "react";
import { ask, type Asked } from "#src/edit/ask.ts";
import { change, type Change } from "#src/edit/change.ts";
import { make, Trouble, type Film, type Step } from "#src/edit/make.ts";
import type { Clip } from "#src/edit/open.ts";
import type { Plan } from "#src/edit/plan.ts";
import type { Result } from "#src/edit/result.ts";
import { follow, reword, type Line, type Word } from "#src/edit/words.ts";
import { WANTS, type Wants } from "#src/edit/wants.ts";
import { helpers } from "./helpers.ts";

// What the app knows: what the person wants, the film that is being made or was made, and the changes not yet in it.
export type Done = { url: string; film: Film; result: Result; mine?: boolean }; // mine: its captions were put right by hand
export type At = { kind: "pick" } | { kind: "work"; step: Step; part: number } | ({ kind: "done" } & Done);
const CUT: (keyof Wants)[] = ["style", "seconds", "pace", "inTurn", "seed"]; // these cut the film anew; the rest leaves the shots as they are
const SAID: (keyof Wants)[] = ["say", "sound", "style"];
const same = (a: Wants, b: Wants, keys: (keyof Wants)[]) => keys.every((k) => a[k] === b[k]);

export function useFilm(clips: Clip[]) {
  const [wants, setWants] = useState<Wants>(WANTS), [at, setAt] = useState<At>({ kind: "pick" }), [wrong, setWrong] = useState("");
  const [draft, setDraft] = useState<Plan | null>(null), [before, setBefore] = useState<Done | null>(null);
  const [lines, setLines] = useState<Word[] | null>(null), forgetAll = () => { setDraft(null); setLines(null); };
  const canvas = useRef<HTMLCanvasElement>(null), control = useRef<AbortController | null>(null), urls = useRef<string[]>([]);
  useEffect(() => () => { control.current?.abort(); urls.current.forEach((u) => URL.revokeObjectURL(u)); }, []);
  const done = at.kind === "done" ? at : null, plan = draft ?? done?.film.plan ?? null;
  const set = (w: Partial<Wants>) => setWants((x) => ({ ...x, ...w }));

  const run = async (w: Wants, o: { plan?: Plan; out?: number[]; changes?: Change[] } = {}) => {
    const last = done, c = (control.current = new AbortController());
    setWants(w); setWrong(""); setAt({ kind: "work", step: "look", part: 0 });
    window.scrollTo({ top: 0 });
    // The screen stays on; a phone drops that when the page is left for a moment, so it is asked for again on return.
    let awake: WakeLockSentinel | null | undefined;
    const stay = async () => { if (document.visibilityState === "visible") awake = await navigator.wakeLock?.request("screen").catch(() => null); };
    await stay();
    document.addEventListener("visibilitychange", stay);
    try {
      const mine = Boolean(lines || last?.mine) && Boolean(o.plan) && w.captions && same(w, last!.film.wants, SAID);
      const keep = mine ? (w.say.trim() ? lines ?? last!.film.said : follow(lines ?? last!.film.said, last!.film.plan, o.plan!)) : o.plan && o.plan === last?.film.plan && same(w, last.film.wants, SAID) && last.film.said.length ? last.film.said : undefined; // the same words at the same time
      const film = await make({ ...o, ...(await helpers()), clips, wants: w, said: keep, canvas: canvas.current!, signal: c.signal, onStep: (step, part) => setAt({ kind: "work", step, part }) });
      const url = URL.createObjectURL(film.blob), keepUrls = [url, ...(last ? [last.url] : [])];
      urls.current.filter((u) => !keepUrls.includes(u)).forEach((u) => URL.revokeObjectURL(u));
      urls.current = keepUrls;
      setBefore(last); forgetAll();
      setAt({ kind: "done", url, film, mine, result: { width: film.width, height: film.height, seconds: film.plan.seconds, shots: film.plan.shots.length, sound: film.sound, bytes: film.blob.size, took: film.took, wrong: film.wrong, clips: clips.map((x) => x.about) } });
    } catch (e) {
      // A film that was there already is there again, with the changes still waiting.
      setAt(last ?? { kind: "pick" });
      if (!c.signal.aborted) setWrong(e instanceof Trouble ? e.message : `The film stopped halfway (${(e as Error).message}). Try fewer or shorter clips.`);
    } finally { document.removeEventListener("visibilitychange", stay); void awake?.release().catch(() => {}); }
  };
  // Again with what is wanted now: the same shots where they can stay, a new cut where they can't.
  const again = (w: Wants, a?: Asked) => {
    const film = done?.film, next = a?.again ? { ...w, seed: w.seed + 1 } : w;
    let p = film && !a?.out.length && same(next, film.wants, CUT) ? plan : null;
    if (!p) return run(next, { out: a?.out, changes: a?.changes });
    for (const c of a?.changes ?? []) { const got = change(p, clips.map((x) => x.item!), c, next.seed); if (typeof got === "string") { setWrong(got); return; } p = got; }
    return run(next, { plan: p });
  };
  // One change in the list. Gives back which shot the tools stay with, or null when it couldn't be done.
  const edit = (c: Change, follow = -1): number | null => {
    if (!plan) return null;
    const got = change(plan, clips.map((x) => x.item!), c, wants.seed);
    if (typeof got === "string") { setWrong(got); return null; }
    setWrong(""); setDraft(got);
    return Math.min(follow, got.shots.length - 1);
  };
  return {
    wants, set, at, done, plan, changed: Boolean(draft || lines), words: lines ?? done?.film.said ?? [],
    reline: (l: Line, text: string) => { if (done) setLines(reword(lines ?? done.film.said, l, text)); }, before, wrong, setWrong, canvas, edit, again, read: ask,
    first: (w: Wants, a?: Asked | null) => { setBefore(null); forgetAll(); return run(w, { out: a?.out, changes: a?.changes }); },
    forget: () => { forgetAll(); setWrong(""); }, stop: () => control.current?.abort(),
    back: () => { if (!before || !done) return; const now = done; forgetAll(); setWants(before.film.wants); setAt({ kind: "done", ...before }); setBefore(now); },
    pick: () => { forgetAll(); setBefore(null); setWrong(""); setAt({ kind: "pick" }); },
  };
}
