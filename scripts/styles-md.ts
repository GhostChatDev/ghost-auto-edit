// npm run styles -- --md > STYLES.md : the 12 styles as a document (for places that take documents, not code files).
import { STYLES, fontName } from "../src/catalog/styles.ts";
import { GENRES } from "../src/catalog/genres.ts";

const out = ["# The styles", "", `${STYLES.length} complete looks, each with light and dark colours. Pick one, then use ONLY its colours, fonts and corners (as CSS variables, see DESIGN.md). Every text colour here passes the readability check (4.5:1).`, ""];
for (const s of STYLES) {
  out.push(`## ${s.name} (\`${s.id}\`)`, "", s.mood, "", `- Best for: ${s.bestFor.map((g) => GENRES.find((x) => x.id === g)?.name).join(", ")}`, `- Fonts: ${fontName(s.font.body)} for text, ${fontName(s.font.display)} ${s.font.displayWeight} for headings${s.font.upper ? " (in capitals)" : ""}`, `- Corners: ${s.radius.join(" / ")} px (small, medium, large) · Borders: ${s.border} px · Shadow: ${s.shadow}`, "", "| Token | Light | Dark | Used for |", "|---|---|---|---|");
  const use: Record<string, string> = { bg: "page", surface: "cards, sheets", raised: "quiet buttons, wells", ink: "text", muted: "secondary text", border: "lines", primary: "the main button", primaryText: "primary colour as text, focus ring", onPrimary: "label on the main button", accent: "small marks: ticks, dots", accentSoft: "soft highlights", soft: "quiet fills, progress", danger: "delete, errors" };
  for (const k of Object.keys(s.light) as (keyof typeof s.light)[]) out.push(`| ${k} | ${s.light[k]} | ${s.dark[k]} | ${use[k]} |`);
  out.push("");
}
process.stdout.write(out.join("\n"));
