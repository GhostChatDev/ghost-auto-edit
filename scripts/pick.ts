// npm run pick                      : chooses everything at random
// npm run pick -- --style ocean     : changes only the look; your name, idea and brief stay
// npm run pick -- --genre money     : a money app; the idea, style, twist and audience are chosen for you
// npm run pick -- --idea budget --style luxe --twist 3 --audience 5
// npm run pick -- --seed 42         : the same seed always gives the same pick
// npm run pick -- --dry             : only print the brief; change no file
// Writes PRODUCT.md, src/app.config.ts, the style block in src/styles/tokens.css, and the name and colours in
// index.html and public/manifest.webmanifest. To start from a ready template, use `npm run new`.
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { brief, command, pick, restyle, type Choice } from "../src/catalog/pick.ts";
import { STYLES } from "../src/catalog/styles.ts";
import { opts, writeProject } from "./write.ts";

const args = process.argv.slice(2);
const opt = opts(args);
const num = (name: string) => (opt(name) === undefined ? undefined : Number(opt(name)));
const dir = opt("dir") ?? process.cwd(); // the project folder (tests point it at a copy)
const brief_ = join(dir, "PRODUCT.md");

try {
  const c: Choice = { genre: opt("genre"), idea: opt("idea"), style: opt("style"), twist: num("twist"), audience: num("audience"), seed: num("seed") };
  const named = Object.entries(c).filter(([, v]) => v !== undefined).map(([k]) => k);
  if (named.join() === "style" && !args.includes("--dry")) {
    const style = STYLES.find((s) => s.id === c.style);
    if (!style) throw new Error(`No style “${c.style}”. Styles: ${STYLES.map((s) => s.id).join(", ")}`);
    writeProject(dir, { style });
    writeFileSync(brief_, restyle(readFileSync(brief_, "utf8"), style));
    console.log(`Look changed to ${style.name}. ${style.mood}\nYour name, idea and brief are as they were.`);
    process.exit(0);
  }
  const p = pick(c);
  const md = brief(p);
  if (args.includes("--dry")) {
    console.log(md);
    process.exit(0);
  }
  writeProject(dir, { name: p.idea.name, oneLine: p.idea.oneLine, idea: p.idea.id, style: p.style });
  writeFileSync(brief_, md);
  console.log(`${p.genre.emoji}  ${p.idea.name}: ${p.idea.oneLine}
   Style: ${p.style.name} · For: ${p.audience} · Twist: ${p.twist}

Written: PRODUCT.md, src/app.config.ts, src/styles/tokens.css, index.html, public/manifest.webmanifest
Pick this again: ${command(p)}
Next: npm run dev, then ask Ghost Code: "Read PRODUCT.md and build version 1."`);
} catch (e) {
  console.error((e as Error).message);
  process.exit(1);
}
