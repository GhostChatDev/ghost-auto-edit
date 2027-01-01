// The picker: chooses a genre, an idea, a style, a twist and who it's for, then writes the app's brief (PRODUCT.md).
// Used by the kit's "Surprise me" button and by `npm run pick`. Anything you name is kept; the rest is chosen at
// random. The same seed always gives the same pick, so a pick can be shared and repeated.
import { AUDIENCES, GENRES, TWISTS, type Genre, type Idea } from "./genres.ts";
import { STYLES, fontName, type Style } from "./styles.ts";
import type { Template } from "./templates.ts";

export type Choice = { genre?: string; idea?: string; style?: string; twist?: number; audience?: number; seed?: number };
export type Pick = { genre: Genre; idea: Idea; style: Style; twist: string; audience: string; seed: number; ids: Required<Omit<Choice, "seed">> };

// A small, well-known seeded random number maker (mulberry32): the same seed gives the same numbers everywhere.
export function random(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const newSeed = () => Math.floor(Math.random() * 1_000_000);

export function pick(c: Choice = {}): Pick {
  const seed = c.seed ?? newSeed();
  const r = random(seed);
  const one = <T,>(xs: T[]) => xs[Math.floor(r() * xs.length)];
  // An idea names its genre; a style named alone leans the genre towards ones it suits.
  const fromIdea = c.idea ? GENRES.find((g) => g.ideas.some((x) => x.id === c.idea) && (!c.genre || g.id === c.genre)) : undefined;
  const wantStyle = c.style ? STYLES.find((s) => s.id === c.style) : undefined;
  if (c.genre && !GENRES.some((g) => g.id === c.genre)) throw new Error(`No genre “${c.genre}”. Genres: ${GENRES.map((g) => g.id).join(", ")}`);
  if (c.idea && !fromIdea) throw new Error(`No idea “${c.idea}”${c.genre ? ` in ${c.genre}` : ""}. Run \`npm run ideas\` to see them.`);
  if (c.style && !wantStyle) throw new Error(`No style “${c.style}”. Styles: ${STYLES.map((s) => s.id).join(", ")}`);
  const genre = fromIdea ?? GENRES.find((g) => g.id === c.genre) ?? one(wantStyle ? GENRES.filter((g) => wantStyle.bestFor.includes(g.id)) : GENRES);
  const idea = genre.ideas.find((x) => x.id === c.idea) ?? one(genre.ideas);
  // A style that suits the genre, unless you named one.
  const style = wantStyle ?? one(STYLES.filter((s) => s.bestFor.includes(genre.id))) ?? STYLES[0];
  const twist = c.twist ?? Math.floor(r() * TWISTS.length);
  const audience = c.audience ?? Math.floor(r() * AUDIENCES.length);
  if (!TWISTS[twist]) throw new Error(`Twist must be 0 to ${TWISTS.length - 1}.`);
  if (!AUDIENCES[audience]) throw new Error(`Audience must be 0 to ${AUDIENCES.length - 1}.`);
  return { genre, idea, style, twist: TWISTS[twist], audience: AUDIENCES[audience], seed, ids: { genre: genre.id, idea: idea.id, style: style.id, twist, audience } };
}

// The command that makes this exact pick again (and writes the files).
export const command = (p: Pick) => `npm run pick -- --idea ${p.ids.idea} --style ${p.ids.style} --twist ${p.ids.twist} --audience ${p.ids.audience}`;

// Every brief carries these: AGENTS.md rule 9 points to them.
export const PROMISES = `- Nothing leaves the device unless the person asks.
- Nothing is deleted without Undo or a question first.
- If something can't be saved or sent, say so plainly; never pretend.`;

// The two lines about the look, the only part of a brief that a change of style touches.
export const lookLines = (s: Style) => [`Style: **${s.name}** (\`${s.id}\`): ${s.mood}`, `Fonts: ${fontName(s.font.body)} for text, ${fontName(s.font.display)} for headings. Light and dark modes both included.`];
export const restyle = (md: string, s: Style) => {
  const [style, fonts] = lookLines(s);
  return md.replace(/^Style: \*\*.*$/m, () => style).replace(/^Fonts: .*$/m, () => fonts).replace(/· Style: [^·\n]+(?= ·|$)/m, () => `· Style: ${s.name}`).replace(/(npm run (?:pick|new) -- .*--style )[a-z0-9-]+/, (_, a) => a + s.id);
};

// The app's brief: PRODUCT.md. Ghost Code (or any coding agent) reads it at the start of every task.
export function brief(p: Pick): string {
  const { idea, genre, style } = p;
  const list = (xs: string[]) => xs.map((x) => `- ${x}`).join("\n");
  return `# ${idea.name}

${idea.oneLine}

Genre: ${genre.emoji} ${genre.name} · Style: ${style.name} · For: ${p.audience} · Twist: ${p.twist}

## Who it's for
${cap(p.audience)}. ${genre.why}

## The one thing it does best
**${idea.main}.** This is the main button on the home screen, always one tap away. Everything else is secondary.

## What makes it different
${cap(p.twist)}.${idea.ai ? `\n\nSmart touch (optional, add it last): ${idea.ai} It suggests; the person always decides, and the app works fully without it.` : ""}

## Screens
${list(idea.screens.map((s, n) => (n === 0 ? `${s} (home)` : s)))}
- Settings: light or dark, export my data, delete my data

## What it keeps
${list(idea.data)}

Kept on the device first (localStorage or IndexedDB). No account is needed to start. Export and delete are always available.

## Look and feel
${lookLines(style).join("\n")}
The colours live in \`src/styles/tokens.css\` (written by \`npm run pick\`); \`tests/design.test.ts\` checks they read clearly.

## Done means
- The main action works in under 3 taps from opening the app.
- Every screen has an empty state that says what to do first.
- Anything deleted can be undone for a few seconds.
- Works on a 390 px phone and a wide screen, with no sideways scrolling.
- Every button can be reached by keyboard and has a name a screen reader can say.
- \`npm test\` and \`npm run build\` pass.

## Not in version 1
- Accounts and sync between devices
- Payments
- Notifications from a server

## Promises (never break these)
${PROMISES}

Made with the Ghost App Kit. Pick again: \`${command(p)}\`
`;
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

// Prompts to paste into Ghost Chat (or any AI chat). The first invents new ideas around your pick; the second has
// Ghost Code build version 1 from PRODUCT.md. AI-PROMPTS.md has more.
export const ideasPrompt = (p: Pick) => `You are a product designer. Invent 10 new app ideas in the genre “${p.genre.name}” for ${p.audience}, each with this twist: ${p.twist}.
They must be useful every week, simple enough to build in a weekend, and different from these: ${p.genre.ideas.map((x) => x.name).join(", ")}.
For each idea give: a short name, one line on what it does, the one main action (the main button), 3 screens, what it keeps, and one optional smart touch.
Then pick your favourite and say why in two sentences.`;

export const buildPrompt = (p: Pick) => `Read PRODUCT.md, DESIGN.md and AGENTS.md first. Build version 1 of “${p.idea.name}” in this project.
Keep the kit's components (Button, Sheet, Toast, EmptyState) and the tokens in src/styles/tokens.css; don't add colours outside them.
Start with the home screen and its main action (“${p.idea.main}”), then the other screens. Keep data on the device.
Write a test first for each piece of logic, then make it pass. Run \`npm test\` and \`npm run build\`, and tell me in plain words what works and what you couldn't check.`;

// The brief of a project that starts from a ready template (`npm run new`).
export function templateBrief(t: Template, name: string, style: Style): string {
  const keeps = { website: "Nothing about visitors. A contact form sends only what the person typed, when they press the button.", app: "What the person adds, on their own device (localStorage). Settings has “Save a copy” and “Delete everything”.", game: "The best score and the sound setting, on the device." }[t.kind];
  return `# ${name}

${t.oneLine}

Kind: ${t.kind} · Started from: \`${t.id}\` · Style: ${style.name}

## Who it's for
${t.use}. Write here who will use yours, and what they come to do.

## The one thing it does best
**${t.main}.** It is the main button and always easy to reach. Everything else is secondary.

## Parts
${t.parts.map((x) => `- ${x}`).join("\n")}

## What it keeps
${keeps}

## Look and feel
${lookLines(style).join("\n")}
How it moves comes from the style too (MOTION.md).

## Make it yours
- [ ] Replace the sample words, prices and pictures in \`src/app/index.tsx\` (${t.edit}).
- [ ] ${t.kind === "website" ? "Put your real email, phone and links in." : t.kind === "game" ? "Play it on a phone and change one number at a time." : "Use it for a day and note what is in the way."}
- [ ] Set \`showKit: false\` in \`src/app.config.ts\` before you ship.

## Promises (never break these)
${PROMISES}

Made with the Ghost App Kit: \`npm run new -- --template ${t.id} --style ${style.id}\`
`;
}
