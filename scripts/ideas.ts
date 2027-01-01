// npm run ideas                 : every genre and style, with how many ideas each genre has
// npm run ideas -- money        : the ideas in one genre
// npm run ideas -- --md > IDEAS.md : the whole catalog as IDEAS.md (tests/catalog.test.ts checks it's up to date)
import { GENRES, TWISTS, AUDIENCES } from "../src/catalog/genres.ts";
import { STYLES } from "../src/catalog/styles.ts";

export function ideasMd(): string {
  const n = GENRES.reduce((t, g) => t + g.ideas.length, 0);
  const out = [`# ${n} app ideas people use every week`, "", `In ${GENRES.length} genres. Browse them in the kit (\`npm run dev\`, then /#/kit/ideas), list them with`, "`npm run ideas`, or let `npm run pick` choose one with a style, a twist and who it's for.", "", "This file is made from `src/catalog/genres.ts`: add ideas there, then run `npm run ideas -- --md > IDEAS.md`.", ""];
  for (const g of GENRES) {
    out.push(`## ${g.emoji} ${g.name}`, "", g.why, "", "| Idea | What it does | Main button | Screens | Smart touch (optional) |", "|---|---|---|---|---|");
    for (const x of g.ideas) out.push(`| **${x.name}** \`${x.id}\` | ${x.oneLine} | ${x.main} | ${x.screens.join(", ")} | ${x.ai ?? ""} |`);
    out.push("");
  }
  out.push("## Twists (mix one in to make an idea your own)", "", ...TWISTS.map((t, i) => `${i}. ${t}`), "", "## Who it's for", "", ...AUDIENCES.map((t, i) => `${i}. ${t}`), "");
  out.push("## What makes these useful (keep it that way)", "- **Fast:** the main action is one tap from opening the app.", "- **No account needed:** it works the moment it opens, offline, and keeps data on the device.", "- **Kind:** empty screens explain, mistakes can be undone, nothing is lost.", "- **Beautiful by default:** the style, tokens and components do the design work; stay inside them.", "");
  return out.join("\n");
}

const want = process.argv[2];
if (want === "--md") {
  process.stdout.write(ideasMd());
  process.exit(0);
}
const g = GENRES.find((x) => x.id === want);
if (want && !g) {
  console.error(`No genre “${want}”. Genres: ${GENRES.map((x) => x.id).join(", ")}`);
  process.exit(1);
}
if (g) {
  console.log(`${g.emoji}  ${g.name}: ${g.why}\n`);
  for (const x of g.ideas) console.log(`  ${x.id.padEnd(16)} ${x.name}: ${x.oneLine}${x.ai ? `\n  ${"".padEnd(16)} ✨ ${x.ai}` : ""}`);
  console.log(`\nPick one: npm run pick -- --idea ${g.ideas[0].id}`);
} else {
  console.log("Genres (npm run ideas -- <genre> lists its ideas):\n");
  for (const x of GENRES) console.log(`  ${x.emoji}  ${x.id.padEnd(14)} ${String(x.ideas.length).padStart(2)} ideas  ${x.name}`);
  console.log("\nStyles (npm run pick -- --style <id>):\n");
  for (const s of STYLES) console.log(`  ${s.id.padEnd(8)} ${s.name.padEnd(16)} ${s.mood}`);
  console.log("\nTwists (--twist <n>):");
  TWISTS.forEach((t, n) => console.log(`  ${String(n).padStart(2)}  ${t}`));
  console.log("\nAudiences (--audience <n>):");
  AUDIENCES.forEach((t, n) => console.log(`  ${String(n).padStart(2)}  ${t}`));
}
