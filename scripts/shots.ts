// npm run shots                  : takes the template pictures shown in the kit and in TEMPLATES.md (src/kit/shots)
// npm run shots -- --only cafe   : one of them. Needs a build first (npm run build).
import { mkdirSync } from "node:fs";
import sharp from "sharp";
import { styleOf } from "../src/catalog/styles.ts";
import { TEMPLATES } from "../src/catalog/templates.ts";
import { fill, open, pool } from "./browser.ts";

const only = process.argv.includes("--only") ? process.argv[process.argv.indexOf("--only") + 1] : undefined;
const { url, browser, close } = await open();
mkdirSync("src/kit/shots", { recursive: true });
const W = 800, H = 600;

await pool(TEMPLATES.filter((t) => !only || t.id === only).map((t) => async () => {
  const shot = async (width: number, height: number, colorScheme: "light" | "dark") => {
    const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: t.kind === "website" ? 1 : 1.5, colorScheme, reducedMotion: "reduce", serviceWorkers: "block" });
    const page = await ctx.newPage();
    await page.goto(`${url}/#/kit/templates`);
    await page.getByRole("link", { name: `Open ${t.name}`, exact: true }).last().click(); // opens it in its own style
    await page.reload({ waitUntil: "networkidle" });
    await page.addStyleTag({ content: ".try-bar, .game > p { display: none !important }" });
    if (t.kind === "app") await fill(page);
    if (t.kind === "game") {
      const play = page.getByRole("button", { name: "Play" });
      if (await play.isVisible().catch(() => false)) { await play.click(); await page.keyboard.press("Space"); await page.waitForTimeout(t.id === "runner" ? 1900 : 1500); }
      if (t.id === "pairs") for (const n of [0, 5]) await page.locator(".pair").nth(n).click();
      if (t.id === "merge") for (let n = 0; n < 60; n++) await page.keyboard.press(["ArrowLeft", "ArrowDown", "ArrowLeft", "ArrowRight"][n % 4]);
    }
    await page.waitForTimeout(150);
    const png = await page.screenshot();
    await ctx.close();
    return png;
  };
  const out = `src/kit/shots/${t.id}.webp`;
  if (t.kind === "website") return void (await sharp(await shot(1280, 960, "light")).resize(W, H).webp({ quality: 78 }).toFile(out));
  // Apps and games: two phones, light and dark, on the style's soft colour.
  const p = styleOf(t.style).light, [w, h, r] = [300, 640, 26];
  const phone = async (scheme: "light" | "dark") => {
    const mask = Buffer.from(`<svg width="${w}" height="${h}"><rect width="${w}" height="${h}" rx="${r}"/></svg>`);
    const screen = await sharp(await shot(390, 832, scheme)).resize(w, h).composite([{ input: mask, blend: "dest-in" }]).png().toBuffer();
    const frame = Buffer.from(`<svg width="${w + 12}" height="${h + 12}"><rect x="3" y="3" width="${w + 6}" height="${h + 6}" rx="${r + 3}" fill="none" stroke="${p.ink}" stroke-width="6"/></svg>`);
    const whole = await sharp({ create: { width: w + 12, height: h + 12, channels: 4, background: "transparent" } }).composite([{ input: screen, left: 6, top: 6 }, { input: frame }]).png().toBuffer();
    return sharp(whole).extract({ left: 0, top: 0, width: w + 12, height: H - 48 }).toBuffer();
  };
  await sharp({ create: { width: W, height: H, channels: 3, background: p.accentSoft } }).composite([{ input: await phone("light"), left: 68, top: 48 }, { input: await phone("dark"), left: 420, top: 48 }]).webp({ quality: 80 }).toFile(out);
}));
await close();
console.log("Pictures saved in src/kit/shots.");
