// Ghost Media and this editor: Ghost Chat shows the app in a frame and hands over what the person picked in their library, and
// takes the finished film back into it. The files go from page to page inside the browser; nothing is uploaded for it and no
// sign-in is shared. Only Ghost Chat's own address is listened to. The other side: lib/auto-edit/ in Ghost Chat, docs/APP-LINK.md there.
import { useEffect, useRef, useState } from "react";

const HOMES = ["https://ghostchat.tech", "https://www.ghostchat.tech"], MOST = 20;
const near = (at: string) => /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(at); // while it is being built
export const isHome = (origin: string, mine: string) => HOMES.includes(origin) || (near(origin) && near(mine));
export type Heard = { kind: "hello" } | { kind: "clips"; files: File[] } | { kind: "kept"; ok: boolean };
// A message as it may come; null: nothing for us.
export function heard(data: unknown): Heard | null {
  const d = data as { type?: unknown; files?: unknown; ok?: unknown } | null;
  if (!d || typeof d !== "object") return null;
  if (d.type === "ghostchat:media") return { kind: "hello" };
  if (d.type === "ghostchat:kept") return { kind: "kept", ok: d.ok === true };
  if (d.type !== "ghostchat:clips" || !Array.isArray(d.files)) return null;
  const files = d.files.filter((f): f is File => f instanceof File && f.size > 0).slice(0, MOST + 1); // one more than fits, so that it is said
  return files.length ? { kind: "clips", files } : null;
}

export function useGhostMedia(onClips: (files: File[]) => void) {
  const [home, setHome] = useState(""), take = useRef(onClips), waits = useRef<((ok: boolean) => void) | null>(null);
  take.current = onClips;
  useEffect(() => {
    if (window.parent === window) return;
    const on = (e: MessageEvent) => {
      if (e.source !== window.parent || !isHome(e.origin, location.origin)) return;
      const h = heard(e.data);
      if (!h) return;
      setHome(e.origin);
      if (h.kind === "clips") take.current(h.files); else if (h.kind === "kept") { waits.current?.(h.ok); waits.current = null; }
    };
    addEventListener("message", on);
    // Nothing but "I am here": said to whoever shows this page, as not every browser tells who that is.
    window.parent.postMessage({ type: "autoedit:ready", v: 1 }, "*");
    return () => removeEventListener("message", on);
  }, []);
  const tell = (x: object) => window.parent.postMessage(x, home);
  return {
    on: Boolean(home),
    library: () => tell({ type: "autoedit:library", v: 1 }),
    keep: (film: Blob, name: string) => new Promise<boolean>((ok) => { waits.current?.(false); const t = setTimeout(() => done(false), 60_000), done = (x: boolean) => { clearTimeout(t); ok(x); }; waits.current = done; tell({ type: "autoedit:film", v: 1, film, name }); }),
  };
}
