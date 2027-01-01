// npm run icons : makes the app's icons (public/) from one drawing in your style's colours. `npm run new` does it for you.
// Have your own logo? Save it as public/favicon.svg (square), then run: npm run icons -- --keep
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { templateOf, type Kind } from "../src/catalog/templates.ts";
import { styleOf, type Style } from "../src/catalog/styles.ts";

const SHAPES: Record<Kind, (p: Style["light"]) => string> = {
  website: (p) => `<rect x="13" y="15" width="38" height="34" rx="6" fill="${p.onPrimary}"/><path d="M13 21a6 6 0 0 1 6-6h26a6 6 0 0 1 6 6v3H13Z" fill="${p.accent}"/><path d="M20 33h24M20 40h15" stroke="${p.primary}" stroke-width="4" stroke-linecap="round"/>`,
  app: (p) => `<path d="M18 22h28M18 32h28M18 42h16" stroke="${p.onPrimary}" stroke-width="5" stroke-linecap="round"/><circle cx="46" cy="42" r="6" fill="${p.accent}"/>`,
  game: (p) => `<circle cx="32" cy="32" r="18" fill="${p.accent}"/><circle cx="26" cy="29" r="3.5" fill="${p.primary}"/><circle cx="38" cy="29" r="3.5" fill="${p.primary}"/><path d="M25 38q7 6 14 0" fill="none" stroke="${p.primary}" stroke-width="3.5" stroke-linecap="round"/>`,
};
export const drawing = (style: Style, kind: Kind, corner = 16) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="${corner}" fill="${style.light.primary}"/>${SHAPES[kind](style.light)}</svg>\n`;

export async function icons(dir: string, style: Style, kind: Kind, keep = false) {
  const pub = (f: string) => join(dir, "public", f);
  if (!keep) writeFileSync(pub("favicon.svg"), drawing(style, kind));
  const full = Buffer.from(keep ? readFileSync(pub("favicon.svg")) : drawing(style, kind, 0)); // phones round the corners themselves
  const { default: sharp } = await import("sharp");
  for (const [f, size] of [["icon-192.png", 192], ["icon-512.png", 512], ["apple-touch-icon.png", 180]] as const) await sharp(full, { density: 600 }).resize(size, size).png().toFile(pub(f));
  // The picture shown when someone shares the link: the icon on the style's page colour.
  await sharp({ create: { width: 1200, height: 630, channels: 3, background: style.light.accentSoft } }).composite([{ input: await sharp(Buffer.from(keep ? full : drawing(style, kind)), { density: 900 }).resize(320, 320).png().toBuffer(), gravity: "centre" }]).png().toFile(pub("share.png"));
}

if (process.argv[1]?.endsWith("icons.ts")) {
  const { APP } = await import("../src/app.config.ts");
  await icons(process.cwd(), styleOf(APP.style), templateOf(APP.template)?.kind ?? "app", process.argv.includes("--keep"));
  console.log("Icons made: public/favicon.svg, icon-192.png, icon-512.png, apple-touch-icon.png, share.png");
}
