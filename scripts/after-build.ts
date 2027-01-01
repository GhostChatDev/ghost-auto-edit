// Runs after `vite build`. A website's pages are written as real HTML (with their own title, description and link
// preview), plus sitemap.xml and robots.txt. Apps and games are left as they are.
// Set SITE_URL (your address, like https://example.com) so the sitemap and link previews can use full addresses.
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { pathToFileURL } from "node:url";

type Page = { path: string; title: string; description: string; lang?: string; dir?: string; others?: { lang: string; path: string }[] };
const esc = (s: string) => s.replace(/[&<>"]/g, (ch) => `&#${ch.charCodeAt(0)};`);

// One finished page: the built index.html with this page's words and head.
export function pageHtml(shell: string, p: Page, body: string, name: string, site?: string) {
  const url = site ? new URL(p.path.slice(1), `${site.replace(/\/$/, "")}/`).href : undefined;
  const head = [
    ["og:type", "website"], ["og:site_name", name], ["og:title", p.title], ["og:description", p.description],
    ...(url ? [["og:url", url], ["og:image", new URL("share.png", `${site!.replace(/\/$/, "")}/`).href]] : []),
  ].map(([k, v]) => `<meta property="${k}" content="${esc(v)}" />`).join("\n    ") + `\n    <meta name="twitter:card" content="summary_large_image" />${url ? `\n    <link rel="canonical" href="${esc(url)}" />` : ""}`;
  // Search engines need full addresses to link a page to its other languages, so only with SITE_URL.
  const others = site ? (p.others ?? []).map((o) => `\n    <link rel="alternate" hreflang="${esc(o.lang)}" href="${esc(new URL(o.path.slice(1), `${site.replace(/\/$/, "")}/`).href)}" />`).join("") : "";
  return (p.lang ? shell.replace(/<html lang="[^"]*"/, () => `<html lang="${esc(p.lang!)}" dir="${p.dir === "rtl" ? "rtl" : "ltr"}"`) : shell)
    .replace(/<title>.*?<\/title>/, () => `<title>${esc(p.title)}</title>\n    ${head}${others}`)
    .replace(/(<meta name="description" content=")[^"]*/, (_, a) => a + esc(p.description))
    .replace('<div id="root"></div>', () => `<div id="root">${body}</div>`);
}

if (process.argv[1]?.endsWith("after-build.ts")) {
  execFileSync(process.execPath, ["node_modules/vite/bin/vite.js", "build", "--ssr", "src/prerender.tsx", "--outDir", ".build", "--logLevel", "error"], { stdio: "inherit" });
  const { pages, render, name } = await import(pathToFileURL(join(process.cwd(), ".build/prerender.js")).href) as { pages: Page[]; render: (path: string) => string; name: string };
  rmSync(".build", { recursive: true, force: true });
  const site = process.env.SITE_URL;
  const shell = readFileSync("dist/index.html", "utf8");
  for (const p of pages) {
    const file = join("dist", p.path, "index.html");
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, pageHtml(shell, p, render(p.path), name, site));
  }
  // Hosts show this file by themselves when an address doesn't exist.
  if (pages.length) writeFileSync("dist/404.html", pageHtml(shell, { path: "/404/", title: `Page not found · ${name}`, description: "This page isn't here." }, render("/404/"), name).replace("<head>", '<head>\n    <meta name="robots" content="noindex" />'));
  writeFileSync("dist/robots.txt", `User-agent: *\nAllow: /\n${site && pages.length ? `Sitemap: ${site.replace(/\/$/, "")}/sitemap.xml\n` : ""}`);
  if (site && pages.length) writeFileSync("dist/sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages.map((p) => `  <url><loc>${esc(new URL(p.path.slice(1), `${site.replace(/\/$/, "")}/`).href)}</loc></url>`).join("\n")}\n</urlset>\n`);
  console.log(pages.length ? `${pages.length} page${pages.length > 1 ? "s" : ""} written as HTML.${site ? "" : " Set SITE_URL to also get sitemap.xml and full link previews."}` : "App or game: nothing to write as HTML.");
}
