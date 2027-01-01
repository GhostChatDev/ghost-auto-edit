// npm run check                  : opens every page in a real browser, on a phone, a tablet and a desktop, light and dark
// npm run check -- --only cafe   : one template · npm run check -- --mine : only your project
// It looks for: errors, sideways scrolling, buttons too small for a finger, and what axe-core finds (contrast, labels...).
// It needs a build first (npm run build). It does not replace trying your app on a real phone and with a screen reader.
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { loadEnv } from "vite";
import { APP } from "../src/app.config.ts";
import { TEMPLATES } from "../src/catalog/templates.ts";
import { cssOf } from "../src/catalog/css.ts";
import { styleOf } from "../src/catalog/styles.ts";
import { fill, open, pool, ready } from "./browser.ts";

const args = process.argv.slice(2), only = args.includes("--only") ? args[args.indexOf("--only") + 1] : undefined;
const axe = readFileSync(createRequire(import.meta.url).resolve("axe-core/axe.min.js"), "utf8");
const home = loadEnv("production", process.cwd(), "VITE_").VITE_SUPABASE_URL?.trim().replace(/\/+$/, "");
const { url, browser, close } = await open();

type Place = { name: string; path: string; full?: boolean; style?: string; press?: string; frame?: boolean; then?: string };
const places: Place[] = only ? [] : [{ name: "your project", path: "/" }, { name: "your project, with content", path: "/", full: true }];
if (APP.showKit && !args.includes("--mine")) {
  if (!only) for (const t of ["templates", "styles", "motion", "screens", "online", "ideas", "app"]) places.push({ name: `kit: ${t}`, path: `/#/kit/${t}` });
  if (!only) places.push({ name: "studio", path: "/#/studio" }, { name: "studio, editing", path: "/#/studio", press: "Morning Tide", frame: true }, { name: "studio, pages", path: "/#/studio", press: "Morning Tide", frame: true, then: "Pages" }, { name: "account screens", path: "/#/kit/online", press: "Try the account screens" });
  for (const t of TEMPLATES) if (!only || only === t.id) {
    places.push({ name: t.id, path: `/#/t/${t.id}`, style: t.style }); // each one in its own style
    if (t.kind === "app") places.push({ name: `${t.id}, with content`, path: `/#/t/${t.id}`, full: true, style: t.style });
  }
}
// Every other page of a website, found by following its own links once.
const scout = await browser.newPage();
for (const p of [...places]) if (!p.full && !p.name.startsWith("kit")) {
  await scout.goto("about:blank");
  await scout.goto(url + p.path, { waitUntil: "load" });
  await ready(scout);
  const links = await scout.$$eval("main a[href], nav a[href]", (as) => as.map((a) => a.getAttribute("href")!));
  const mine = p.path === "/" ? /^\/[a-z0-9/-]+\/$/ : new RegExp(`^${p.path.slice(1)}/.+`);
  for (const l of new Set(links)) if (mine.test(l)) places.push({ name: `${p.name} ${l.split("/").filter(Boolean).slice(p.path === "/" ? 0 : 3).join("/")}`, path: l.startsWith("#") ? `/${l}` : l, style: p.style });
}
await scout.close();

const wrong: string[] = [];
const jobs = places.flatMap((p) => [390, 820, 1280].flatMap((width) => (["light", "dark"] as const).map((colorScheme) => async () => {
  const at = `${p.name} · ${width} px · ${colorScheme}`;
  const ctx = await browser.newContext({ viewport: { width, height: 844 }, colorScheme, reducedMotion: "reduce", serviceWorkers: "block" });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => wrong.push(`${at}: error: ${e.message}`));
  page.on("console", (m) => m.type() === "error" && wrong.push(`${at}: console: ${m.text()}`));
  page.on("request", (r) => /^https?:/.test(r.url()) && !r.url().startsWith(url) && !(home && r.url().startsWith(home)) && wrong.push(`${at}: asks another site: ${r.url()}`));
  if (home) await ctx.route(`${home}/**`, (r) => r.fulfill({ json: {} })); // your own service: allowed, but never really asked
  if (p.style) await ctx.addInitScript(([id, css]) => localStorage.setItem("app:style-preview", JSON.stringify({ id, css })), [p.style, cssOf(styleOf(p.style), "html[data-style]")]);
  await page.goto(url + p.path, { waitUntil: "load" });
  await ready(page);
  if (p.full) await fill(page);
  if (p.press) { await page.getByRole("button", { name: p.press }).click(); if (p.frame) await page.frameLocator("iframe").locator("h1").waitFor(); if (p.then) await page.getByRole("button", { name: p.then, exact: true }).click(); }
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  if (wide > 0) wrong.push(`${at}: scrolls sideways by ${wide} px`);
  const small = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>("button, select, input:not([type=hidden]), summary, a.btn, nav a, header a")].filter((el) => {
    const r = el.getBoundingClientRect(), s = getComputedStyle(el);
    return r.width && s.visibility !== "hidden" && !el.classList.contains("skip") && (r.height < 43.5 || r.width < 24);
  }).map((el) => `${el.tagName.toLowerCase()} “${(el.textContent || el.getAttribute("aria-label") || "").trim().slice(0, 30)}” (${Math.round(el.getBoundingClientRect().height)} px)`));
  if (small.length) wrong.push(`${at}: too small for a finger: ${[...new Set(small)].slice(0, 4).join(", ")}`);
  await page.evaluate(axe);
  const found = await page.evaluate(async () => (await (window as unknown as { axe: { run: (o: object) => Promise<{ violations: { id: string; impact: string; nodes: { target: string[] }[] }[] }> } }).axe.run({ resultTypes: ["violations"] })).violations.map((v) => `${v.id} (${v.impact}): ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(", ")}`));
  for (const f of found) wrong.push(`${at}: ${f}`);
  await ctx.close();
})));
await pool(jobs, 5);
await close();
const unique = [...new Set(wrong)];
console.log(unique.length ? unique.join("\n") : "Nothing wrong found.");
console.log(`\nLooked at ${places.length} pages in ${jobs.length} ways. Not checked: real phones, screen readers, slow connections.`);
process.exit(unique.length ? 1 : 0);
