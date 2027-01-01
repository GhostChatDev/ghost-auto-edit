// Brings the handbook into studio/handbook: the skills about editing, motion, titles and sound from our own ghost-skills, the
// craft pages of HyperFrames, and two motion skills by Emil Kowalski. Every file is copied unchanged, with where it comes
// from and its licence. Needs the three repositories side by side, so it is run by hand and its result is kept here:
//   npm run handbook -- <folder of ghost-skills> <folder of hyperframes> <folder of sqillsfordesigners>
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

const [ours, hyper, emil] = process.argv.slice(2), to = join(import.meta.dirname, "../studio/handbook");
if (!ours || !hyper || !emil) { console.error("Say the three folders: ghost-skills, hyperframes, sqillsfordesigners."); process.exit(2); }
const OURS = [
  "2-video/edit-phone-footage", "2-video/short-video-people-finish", "2-video/ads-and-product-videos", "2-video/storyboard-and-shots", "2-video/music-video-and-beat-cuts", "2-video/film-look-and-colour",
  "3-motion/motion-basics", "3-motion/titles-and-text-motion", "3-motion/logo-motion-and-loops", "3-motion/animejs-motion", "4-explainer-videos-by-code/explainer-script", "4-explainer-videos-by-code/charts-and-maps-that-move",
  "5-sound-and-voice/sound-effects-and-mix", "5-sound-and-voice/voice-over-and-captions", "5-sound-and-voice/one-look-for-a-whole-project",
];
const HYPER = ["motion-doctrine", "seam-craft", "cut-the-curve", "captions-overlay", "oversized-cursor"], PAGES = ["format", "story", "film", "look", "motion", "captions", "overlays", "sound", "review"], EMIL = ["choreograph", "animation-vocabulary"];
const commit = (d: string) => execFileSync("git", ["-C", d, "log", "-1", "--format=%H"], { encoding: "utf8" }).trim();
const head = (f: string) => { const m = /^---\n([\s\S]*?)\n---/.exec(readFileSync(f, "utf8"))?.[1] ?? "", d = /^description:\s*(?:[>|]-?\s*\n)?([\s\S]*?)(?=\n\S+:|$)/m.exec(m)?.[1] ?? ""; return d.replace(/\s+/g, " ").replace(/^["']|["']$/g, "").trim(); };
const short = (t: string) => { const one = t.split(/(?<=[.!?]) (?=[A-Z])/)[0]; return one.length > 190 ? `${one.slice(0, 187).replace(/\s\S*$/, "")}...` : one; };

rmSync(to, { recursive: true, force: true }); mkdirSync(to, { recursive: true });
const rows: Record<string, string[]> = { ours: [], hyper: [], emil: [] };
const take = (from: string, kind: string) => { const name = from.split("/").pop()!; cpSync(from, join(to, name), { recursive: true, filter: (f) => !/__pycache__|\.pyc$|\.test\./.test(f) }); rows[kind].push(`- \`${name}\`: ${short(head(join(from, "SKILL.md")))}`); };
for (const s of OURS) take(join(ours, "skills", s), "ours");
for (const s of HYPER) take(join(hyper, ".claude/skills", s), "hyper");
for (const s of EMIL) take(join(emil, "skills", s), "emil");
for (const p of PAGES) { const f = join(to, "hyperframes", `${p}.md`); mkdirSync(dirname(f), { recursive: true }); cpSync(join(hyper, "skills/hyperframes/references", `${p}.md`), f); }

// What can be added to a HyperFrames project with one command: the name, and what it is.
type Part = { name: string; type: string; title?: string; description?: string; tags?: string[] };
const parts = ["blocks", "components"].flatMap((k) => readdirSync(join(hyper, "registry", k)).flatMap((n) => { const f = join(hyper, "registry", k, n, "registry-item.json"); if (!existsSync(f)) return []; const d = JSON.parse(readFileSync(f, "utf8")) as Part; return [[d.name, k === "blocks" ? "block" : "component", short((d.description ?? d.title ?? "").replace(/\s+/g, " ")), (d.tags ?? []).join(" ")]]; }));
writeFileSync(join(to, "parts.json"), `[\n${parts.map((p) => JSON.stringify(p)).join(",\n")}\n]\n`);
mkdirSync(join(to, "licences"));
for (const [n, d] of [["ghost-skills", ours], ["hyperframes", hyper], ["emil-kowalski", emil]]) cpSync(join(d, "LICENSE"), join(to, "licences", `${n}.txt`));
writeFileSync(join(to, "INDEX.md"), `# Handbook

Read one or two that fit the step in front of you, not all. In the studio: \`handbook {"read":"motion-basics"}\`.

## Editing, motion, titles, sound (our own)

${rows.ours.join("\n")}

## Craft from HyperFrames, for a film that went to a HyperFrames project

- \`hyperframes\`: nine pages (${PAGES.join(", ")}): the format a project must keep, then one page for each part of the work. Read \`format\` first.
${rows.hyper.join("\n")}

## Motion, by Emil Kowalski

${rows.emil.join("\n")}

## Ready parts for a HyperFrames project

${parts.length} blocks and components: transitions, captions, charts, titles, devices, backgrounds. \`handbook {"parts":"transition"}\` finds them by word;
\`npx hyperframes add <name>\` puts one into the project.
`);
writeFileSync(join(to, "SOURCES.md"), `# Where the handbook comes from

Every file is copied unchanged by \`scripts/handbook.ts\`; only INDEX.md, this page and the list parts.json were written for this studio.

| What | From | Licence |
|---|---|---|
| ${OURS.map((s) => s.split("/")[1]).join(", ")} | our own ghost-skills, commit ${commit(ours).slice(0, 12)} | MIT, licences/ghost-skills.txt |
| hyperframes (nine pages), ${HYPER.join(", ")}, the names in parts.json | [HyperFrames](https://github.com/heygen-com/hyperframes) by HeyGen, commit ${commit(hyper).slice(0, 12)} | Apache-2.0, licences/hyperframes.txt |
| ${EMIL.join(", ")} | [Emil Kowalski's skills](https://github.com/emilkowalski/skills), commit ${commit(emil).slice(0, 12)} | MIT, licences/emil-kowalski.txt |

These pages name other skills and tools here and there. What is not in this folder is not needed: HyperFrames' own full set comes with \`npx skills add heygen-com/hyperframes\`.
`);
console.log(`${rows.ours.length + rows.hyper.length + rows.emil.length + 1} skills, ${parts.length} parts`);
