// How everything written looks: the style's own way, or one of six looks for the whole film. The colours and the idea of
// each come from our own Ghost Video Lab. Names and numbers only, so the app, the studio and HyperFrames mean the same.
import { STYLES, type StyleId } from "./styles.ts";

export type LookId = "style" | "neon" | "paper" | "blueprint" | "keynote" | "editorial" | "sports";
export type Look = {
  name: string; says: string;
  panel: string; ink: string; soft: string; accent: string; second: string; // the card, its letters, quieter letters, two colours that stand out
  font: string; weight: number; caps: boolean; size: number; bar: string | null; on: string; // the title: letters on a bar, or without one
  glow: number; corner: number; enter: number; step: number; rise: number; grid: boolean; // glow and corner as a part of the letters' size; seconds to come in, and between two; how far it rises
};
const INTER = '"Inter"', BOOK = '"Source Serif 4"';
export const LOOKS: Record<Exclude<LookId, "style">, Look> = {
  neon: { name: "Neon", says: "Black, two colours that glow", panel: "#07080c", ink: "#e8f6ff", soft: "#8aa0b5", accent: "#39ffb0", second: "#ffb020", font: INTER, weight: 800, caps: false, size: 0.115, bar: null, on: "#e8f6ff", glow: 0.4, corner: 0.1, enter: 0.5, step: 0.11, rise: 0.4, grid: true },
  paper: { name: "Paper cut", says: "Warm paper, red and amber, hard edges", panel: "#f3e9dc", ink: "#1d1a17", soft: "#6e6258", accent: "#d6402b", second: "#f2a541", font: INTER, weight: 800, caps: false, size: 0.115, bar: "#f3e9dc", on: "#1d1a17", glow: 0, corner: 0, enter: 0.34, step: 0.09, rise: 0.7, grid: false },
  blueprint: { name: "Blueprint", says: "Navy and white lines, like a plan", panel: "#0e2a4f", ink: "#f4f8ff", soft: "#9db4d3", accent: "#6fd3ff", second: "#ffffff", font: INTER, weight: 800, caps: false, size: 0.105, bar: "#0e2a4f", on: "#f4f8ff", glow: 0, corner: 0, enter: 0.6, step: 0.13, rise: 0.2, grid: true },
  keynote: { name: "Keynote", says: "White, black letters, one warm colour", panel: "#ffffff", ink: "#111111", soft: "#6b6b6b", accent: "#ff4f2e", second: "#ff4f2e", font: INTER, weight: 800, caps: false, size: 0.11, bar: "#ffffff", on: "#111111", glow: 0, corner: 0.28, enter: 0.55, step: 0.12, rise: 0.35, grid: false },
  editorial: { name: "Magazine", says: "Cream paper and book letters, calm", panel: "#fbf6ee", ink: "#2b2118", soft: "#75665a", accent: "#b5472f", second: "#5b8e7d", font: BOOK, weight: 700, caps: false, size: 0.12, bar: null, on: "#ffffff", glow: 0, corner: 0, enter: 0.7, step: 0.14, rise: 0.25, grid: false },
  sports: { name: "Sports", says: "Black, heavy letters, signal yellow", panel: "#0d0d0d", ink: "#ffffff", soft: "#a9a9a9", accent: "#ffd400", second: "#ff3b30", font: INTER, weight: 800, caps: true, size: 0.125, bar: "#ffd400", on: "#0d0d0d", glow: 0, corner: 0, enter: 0.26, step: 0.06, rise: 0.8, grid: false },
};
export const LOOK_IDS = ["style", ...Object.keys(LOOKS)] as LookId[];

// The style's own look, for cards that go with its title.
const OWN: Record<StyleId, Pick<Look, "panel" | "ink" | "soft" | "accent" | "second">> = {
  promo: { panel: "#16130a", ink: "#ffffff", soft: "#c9c2ae", accent: "#ffd02e", second: "#ff7a3d" },
  travel: { panel: "#1d1a17", ink: "#fff7ec", soft: "#d8c7b0", accent: "#ffb066", second: "#8fc7c0" },
  family: { panel: "#fff6ea", ink: "#3a2418", soft: "#7a5b48", accent: "#b84a17", second: "#f4b942" },
  product: { panel: "#ffffff", ink: "#15151a", soft: "#62626e", accent: "#2f5bff", second: "#15151a" },
  music: { panel: "#120a24", ink: "#ffffff", soft: "#bcaee0", accent: "#a98bff", second: "#ff4fa3" },
  talk: { panel: "#16130a", ink: "#ffffff", soft: "#c9c2ae", accent: "#ffd02e", second: "#ff8a5c" },
};
export function lookOf(style: StyleId, look: LookId = "style"): Look {
  if (look !== "style") return LOOKS[look];
  const s = STYLES[style], w = s.words;
  return { name: s.name, says: s.says, ...OWN[style], font: w.font, weight: w.weight, caps: w.caps, size: w.size, bar: w.bar, on: w.bar ? "#16130a" : "#ffffff", glow: 0, corner: style === "family" ? 0.35 : style === "product" ? 0.2 : 0, enter: s.join === "melt" ? 0.5 : 0.28, step: s.join === "melt" ? 0.13 : 0.1, rise: 0.4, grid: false };
}
// Dark or light letters on a colour, whichever is read more easily (WCAG contrast).
const light = (hex: string) => { const [r, g, b] = [1, 3, 5].map((i) => { const c = parseInt(hex.slice(i, i + 2), 16) / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
export const contrast = (a: string, b: string) => { const [x, y] = [light(a), light(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
export const onto = (back: string) => (contrast(back, "#111111") >= contrast(back, "#ffffff") ? "#111111" : "#ffffff");
