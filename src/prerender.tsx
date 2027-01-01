import { renderToString } from "react-dom/server";
import { StrictMode } from "react";
import { APP } from "./app.config.ts";
import { Problem } from "./components/Problem.tsx";
import { SiteContext, has, type TemplateModule } from "./lib/site.tsx";
import { Lost } from "./web/more.tsx";
import * as mine from "./app/index.tsx";

// Used only by the build (scripts/after-build.ts): your website's pages as real HTML, so search engines, link previews
// and slow phones get the words at once. Apps and games have no `pages`, so they are left as they are.
const Mine = mine.default;
export const name = APP.name;
export const pages = (mine as TemplateModule).pages ?? [];
export const render = (path: string) => renderToString(<StrictMode><Problem><SiteContext.Provider value={{ path }}>{has(pages, path) ? <Mine /> : <Lost name={name} />}</SiteContext.Provider></Problem></StrictMode>);
