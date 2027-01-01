import { StrictMode, Suspense, lazy, useEffect, useState, type ComponentType } from "react";
import { createRoot, hydrateRoot } from "react-dom/client";
import "./styles/index.css";
import { APP } from "./app.config.ts";
import { Problem } from "./components/Problem.tsx";
import { loadFonts } from "./lib/fonts.ts";
import { fromEmail } from "./online/words.ts";
import { keepOffline } from "./lib/offline.ts";
import { SiteContext, has, tidy, type TemplateModule } from "./lib/site.tsx";
import { shownStyle } from "./lib/theme.ts";
import { Lost } from "./web/more.tsx";
import * as mine from "./app/index.tsx";

// Three places: your project (/), the kit (/#/kit) and a ready template tried full size (/#/t/<id>).
// The kit and the templates are separate bundles: your project never loads them. showKit: false turns them off.
const Kit = lazy(() => import("./kit/Kit.tsx"));
const Studio = lazy(() => import("./studio/Studio.tsx"));
const Admin = lazy(() => import("./admin/Admin.tsx")); // /#/admin, also when the kit is off (ADMIN.md)
const StudioView = lazy(() => import("./studio/View.tsx"));
const templates = import.meta.glob<TemplateModule>("./templates/*/index.tsx");
// One loader per template, made once: React throws away what a waiting component made, so it can't be made in there.
const views = Object.fromEntries(Object.entries(templates).map(([file, load]) => [file, lazy(load)])) as Record<string, ComponentType>;
const base = import.meta.env.BASE_URL.replace(/\/$/, "");
// A website's pages have no account screen, so a link from an email ("forgot password", "confirm your address") opens the
// admin page, which has one. Read once here: the service removes the link from the address after using it.
const byEmail = Boolean((mine as TemplateModule).pages) && fromEmail(location.hash);
const placeOf = () => {
  const h = APP.showKit ? location.hash : "";
  if (location.hash === "#/admin" || (byEmail && !location.hash.startsWith("#/"))) return { kind: "admin" as const };
  if (h === "#/studio-view") return { kind: "view" as const };
  if (h.startsWith("#/studio")) return { kind: "studio" as const };
  if (h.startsWith("#/kit")) return { kind: "kit" as const };
  const t = h.match(/^#\/t\/([a-z0-9-]+)(\/.*)?$/);
  if (t && templates[`./templates/${t[1]}/index.tsx`]) return { kind: "try" as const, id: t[1], path: tidy(t[2] ?? "/") };
  return { kind: "mine" as const };
};

function Try({ id, path }: { id: string; path: string }) {
  const View = views[`./templates/${id}/index.tsx`];
  useEffect(() => { window.scrollTo(0, 0); }, [id, path]);
  return (
    <SiteContext.Provider value={{ path, preview: id }}>
      <div className="try">
        <View key={id} />
        <nav className="try-bar" aria-label="Kit"><a href="#/kit/templates">Back to the kit</a></nav>
      </div>
    </SiteContext.Provider>
  );
}

function Root() {
  const [place, setPlace] = useState(placeOf);
  useEffect(() => {
    const on = () => setPlace((old) => (JSON.stringify(old) === JSON.stringify(placeOf()) ? old : placeOf()));
    addEventListener("hashchange", on);
    return () => removeEventListener("hashchange", on);
  }, []);
  const Mine = mine.default;
  if (place.kind === "mine") {
    const path = tidy(location.pathname.slice(base.length));
    return (
      <SiteContext.Provider value={{ path }}>
        {has((mine as TemplateModule).pages, path) ? <Mine /> : <Lost name={APP.name} />}
      </SiteContext.Provider>
    );
  }
  return <Suspense fallback={<div className="page-load" role="status"><span className="visually-hidden">Loading</span></div>}>{place.kind === "admin" ? <Admin /> : place.kind === "kit" ? <Kit /> : place.kind === "studio" ? <Studio /> : place.kind === "view" ? <StudioView /> : <Try id={place.id} path={place.path} />}</Suspense>;
}

void loadFonts(shownStyle());
const root = document.getElementById("root")!;
const app = <StrictMode><Problem><Root /></Problem></StrictMode>;
// A website is already written into the page by the build (scripts/after-build.ts); React then takes it over.
const known = has((mine as TemplateModule).pages, tidy(location.pathname.slice(base.length))); // some hosts send the first page for a wrong address
if (root.firstElementChild && known && placeOf().kind === "mine") hydrateRoot(root, app);
else createRoot(root).render(app);
keepOffline();
