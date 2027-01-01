// Writes a project's name, words and look into its files. Shared by `npm run pick` and `npm run new`.
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { withStyle } from "../src/catalog/css.ts";
import type { Style } from "../src/catalog/styles.ts";

export const opts = (args: string[]) => (name: string) => {
  const n = args.indexOf(`--${name}`);
  return n >= 0 ? args[n + 1] : undefined;
};
const esc = (s: string) => s.replace(/[&<>"]/g, (ch) => `&#${ch.charCodeAt(0)};`);
// A name for under the icon: whole words, 12 letters at most when that's possible.
export const shortName = (name: string) => name.split(" ").reduce((a, w) => (a && `${a} ${w}`.length > 12 ? a : a ? `${a} ${w}` : w), "").slice(0, 14);

// Is src/app still the starter (or empty)? Then nothing is lost by writing a project there.
export function isStarter(dir: string): boolean {
  const app = join(dir, "src/app");
  return !existsSync(join(app, "index.tsx")) || (readdirSync(app).length === 1 && /^export \{ default \} from "#src\/templates\/lists\/index\.tsx";$/m.test(readFileSync(join(app, "index.tsx"), "utf8")));
}

export type Project = { name?: string; oneLine?: string; idea?: string; template?: string; style: Style };

export function writeProject(dir: string, p: Project) {
  const edit = (file: string, change: (s: string) => string) => writeFileSync(join(dir, file), change(readFileSync(join(dir, file), "utf8")));
  const set = (s: string, key: string, v?: string) => (v === undefined ? s : s.replace(new RegExp(`^  ${key}: ".*",$`, "m"), () => `  ${key}: ${JSON.stringify(v)},`));
  const { style } = p;
  edit("src/app.config.ts", (s) => set(set(set(set(s, "name", p.name), "idea", p.idea), "style", style.id), "template", p.template));
  edit("src/styles/tokens.css", (s) => withStyle(s, style));
  edit("index.html", (s) => {
    let h = s;
    if (p.name) h = h.replace(/<title>.*?<\/title>/, () => `<title>${esc(p.name!)}</title>`);
    if (p.oneLine) h = h.replace(/(<meta name="description" content=")[^"]*/, (_, a) => a + esc(p.oneLine!));
    for (const mode of ["light", "dark"] as const) h = h.replace(new RegExp(`(<meta name="theme-color" content=")[^"]*(" media="\\(prefers-color-scheme: ${mode}\\)")`), (_, a, b) => a + style[mode].bg + b);
    return h;
  });
  edit("public/manifest.webmanifest", (s) => {
    const m = JSON.parse(s);
    if (p.name) Object.assign(m, { name: p.name, short_name: shortName(p.name) });
    if (p.oneLine) m.description = p.oneLine;
    Object.assign(m, { background_color: style.light.bg, theme_color: style.light.primary });
    return JSON.stringify(m, null, 2) + "\n";
  });
}
