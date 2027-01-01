// Turns a style into CSS variables: the names src/styles/*.css use. One place, so the kit's live preview, each style
// card in the gallery and the tokens.css that `npm run pick` writes always match.
import { onColour } from "./contrast.ts";
import type { Style } from "./styles.ts";

export type Mode = "light" | "dark";

export function varsOf(s: Style, mode: Mode): Record<string, string> {
  const p = s[mode];
  const shadow = {
    soft: mode === "light" ? `0 1px 2px ${p.ink}12, 0 8px 24px ${p.ink}0f` : "0 1px 2px #0006, 0 10px 30px #0005",
    hard: `4px 4px 0 ${p.border}`,
    glow: mode === "light" ? `0 0 0 1px ${p.primary}22, 0 10px 30px ${p.primary}2e` : `0 0 0 1px ${p.primary}55, 0 0 32px ${p.primary}4d`,
    none: "none",
  }[s.shadow];
  return {
    "--bg": p.bg, "--surface": p.surface, "--surface-raised": p.raised, "--ink": p.ink, "--muted": p.muted, "--border": p.border,
    "--primary": p.primary, "--primary-text": p.primaryText, "--on-primary": p.onPrimary,
    "--accent": p.accent, "--on-accent": onColour(p.accent), "--accent-soft": p.accentSoft, "--sage": p.soft, "--danger": p.danger,
    "--focus": p.primaryText, "--shadow": shadow, "--btn-shadow": s.shadow === "hard" ? `2px 2px 0 ${p.border}` : "none",
  };
}

// How each kind of style moves: a press, a sheet, something arriving, how far it travels, the curve, and the curve for
// moments of joy (a tick, a win). Screens use the variables, so a style changes the movement as well as the colours.
export const MOTIONS = {
  calm: { fast: 160, calm: 280, enter: 640, rise: 18, ease: "cubic-bezier(0.2, 0.7, 0.2, 1)", spring: "cubic-bezier(0.3, 1.25, 0.5, 1)" },
  snappy: { fast: 100, calm: 180, enter: 360, rise: 14, ease: "cubic-bezier(0.1, 0.9, 0.2, 1)", spring: "cubic-bezier(0.2, 1.4, 0.4, 1)" },
  bouncy: { fast: 160, calm: 300, enter: 560, rise: 26, ease: "cubic-bezier(0.25, 1.1, 0.4, 1)", spring: "cubic-bezier(0.3, 1.8, 0.5, 1)" },
  still: { fast: 60, calm: 100, enter: 160, rise: 0, ease: "steps(4, end)", spring: "steps(3, end)" },
} as const;

export function shapeOf(s: Style): Record<string, string> {
  const m = MOTIONS[s.motion];
  return {
    "--font-body": s.font.body, "--font-display": s.font.display, "--display-weight": String(s.font.displayWeight),
    "--display-case": s.font.upper ? "uppercase" : "none", "--display-spacing": s.font.upper ? "0.02em" : "-0.01em",
    "--radius-sm": `${s.radius[0]}px`, "--radius-md": `${s.radius[1]}px`, "--radius-lg": `${s.radius[2]}px`, "--border-w": `${s.border}px`,
    "--fast": `${m.fast}ms`, "--calm": `${m.calm}ms`, "--enter": `${m.enter}ms`, "--rise": `${m.rise}px`, "--ease": m.ease, "--spring": m.spring,
  };
}

const block = (sel: string, v: Record<string, string>) => `${sel} {\n${Object.entries(v).map(([k, x]) => `  ${k}: ${x};`).join("\n")}\n}`;

// `prefix` raises the rules above tokens.css (the kit's live preview uses html[data-style]).
export function cssOf(s: Style, prefix = "html"): string {
  return [
    `/* Style: ${s.name} (${s.id}). ${s.mood} */`,
    block(prefix === "html" ? ":root" : prefix, shapeOf(s)),
    block(`${prefix}[data-theme="light"]`, { "color-scheme": "light", ...varsOf(s, "light") }),
    block(`${prefix}[data-theme="dark"]`, { "color-scheme": "dark", ...varsOf(s, "dark") }),
  ].join("\n");
}

export const BEGIN = "/* @style:begin (written by `npm run pick`; change the style there or in src/catalog/styles.ts) */";
export const END = "/* @style:end */";
export const withStyle = (tokens: string, s: Style) => {
  const a = tokens.indexOf(BEGIN), b = tokens.indexOf(END);
  if (a < 0 || b < a) throw new Error("tokens.css has no @style:begin / @style:end block");
  return tokens.slice(0, a) + BEGIN + "\n" + cssOf(s) + "\n" + tokens.slice(b);
};
