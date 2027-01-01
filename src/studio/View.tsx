import { useEffect, useState } from "react";
import { cssOf } from "../catalog/css.ts";
import { styleOf } from "../catalog/styles.ts";
import { loadFonts } from "../lib/fonts.ts";
import { revive, type Design } from "../web/design.ts";
import { SiteContext, tidy } from "../lib/site.tsx";
import { Built } from "../web/built.tsx";
import { EmptyState } from "../components/EmptyState.tsx";

// What the studio's preview shows: the website itself, in a frame of its own so phone and desktop sizes are real.
// It gets the design from the studio by message, saves nothing, and tells the studio which section was pressed.
export type ToView = { studio: 1; design: Design; theme: "light" | "dark"; at: string | null; page: string };
export type FromView = { studio: 1; ready?: true; pick?: string; page?: string };

export default function View() {
  const [design, setDesign] = useState<Design | null>(null);
  const [page, setPage] = useState("");
  const [at, setAt] = useState<string | null>(null);
  useEffect(() => {
    const tag = document.head.appendChild(document.createElement("style"));
    const on = (e: MessageEvent<ToView>) => {
      if (e.origin !== location.origin || e.source !== parent || e.data?.studio !== 1) return;
      const d = revive(e.data.design);
      if (!d) return;
      const s = styleOf(d.style);
      document.getElementById("style-preview")?.remove();
      tag.textContent = cssOf(s, "html[data-style]");
      Object.assign(document.documentElement.dataset, { style: s.id, theme: e.data.theme });
      void loadFonts(s);
      setDesign(d);
      setAt(e.data.at);
      setPage(e.data.page);
    };
    // Links and buttons don't go anywhere here: pressing something chooses its section to edit.
    const press = (e: Event) => {
      const el = e.target as Element, part = el.closest<HTMLElement>("[data-part]")?.dataset.part;
      const link = el.closest("a")?.getAttribute("href");
      if (el.closest("a, button[type=submit]")) e.preventDefault();
      if (link?.startsWith("/") && !part) return parent.postMessage({ studio: 1, page: link.slice(import.meta.env.BASE_URL.length).replace(/\/$/, "") } satisfies FromView, location.origin); // the menu opens that page
      if (part) parent.postMessage({ studio: 1, pick: part } satisfies FromView, location.origin);
    };
    const stop = (e: Event) => (e.preventDefault(), e.stopPropagation());
    addEventListener("message", on);
    document.addEventListener("click", press, true);
    document.addEventListener("submit", stop, true);
    parent.postMessage({ studio: 1, ready: true } satisfies FromView, location.origin);
    return () => (removeEventListener("message", on), document.removeEventListener("click", press, true), document.removeEventListener("submit", stop, true), tag.remove());
  }, []);
  useEffect(() => {
    if (at) document.querySelector(`[data-part="${at}"]`)?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [at]);
  useEffect(() => { scrollTo(0, 0); }, [page]);
  if (!design) return parent === window ? <main><h1 className="visually-hidden">Preview</h1><EmptyState title="Open the studio" text="This page only shows what you make there." action={<a className="btn btn-primary" href="#/studio">Go to the studio</a>} /></main> : <main role="status"><span className="visually-hidden">Loading</span></main>;
  return <>{at ? <style>{`[data-part="${at}"] { outline: 3px solid var(--focus); outline-offset: -3px; }`}</style> : null}<SiteContext.Provider value={{ path: tidy(page) }}><Built key={page} design={design} live={false} /></SiteContext.Provider></>;
}
