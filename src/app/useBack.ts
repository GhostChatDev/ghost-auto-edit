import { useEffect, useRef } from "react";

// The phone's own Back button or swipe goes one step back in the app, and out of it only from the start.
// For that some entries of the browser's history stand in front while the person is inside. They are added while the person taps:
// browsers jump over entries that a page adds by itself. onBack says whether the person still is inside.
const GUARDS = 8;
const depth = () => Number((history.state as { ae?: number } | null)?.ae) || 0;
const fill = () => { try { for (let n = depth() + 1; n <= GUARDS; n++) history.pushState({ ae: n }, ""); } catch { /* a page in a frame may not: then the buttons on screen do it */ } };
export function useBack(inside: boolean, onBack: () => boolean) {
  const act = useRef(onBack), within = useRef(inside), at = useRef(0), home = useRef(0); // home: until when our own way back to the start may take
  useEffect(() => { act.current = onBack; within.current = inside; });
  useEffect(() => {
    const tap = () => { if (within.current && Date.now() > home.current) { fill(); at.current = depth(); } };
    const on = () => {
      const was = at.current; at.current = depth();
      if (Date.now() < home.current) { home.current = 0; if (within.current) tap(); return; }
      if (at.current < was && act.current() && !at.current) tap();
    };
    addEventListener("popstate", on); document.addEventListener("click", tap, true);
    return () => { removeEventListener("popstate", on); document.removeEventListener("click", tap, true); };
  }, []);
  useEffect(() => {
    if (inside) { if (Date.now() > home.current) { fill(); at.current = depth(); } }
    else if (depth()) { home.current = Date.now() + 1000; history.go(-depth()); }
  }, [inside]);
}
// Closing or reloading the page asks first when something would be lost.
export function useStay(on: boolean) {
  useEffect(() => {
    if (!on) return;
    const ask = (e: BeforeUnloadEvent) => e.preventDefault();
    addEventListener("beforeunload", ask);
    return () => removeEventListener("beforeunload", ask);
  }, [on]);
}
