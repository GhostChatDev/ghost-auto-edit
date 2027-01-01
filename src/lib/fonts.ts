// Every style's fonts, served from this app (no font site is called, so it works offline and leaks nothing).
// Only the fonts the chosen style uses are loaded. Add a font: `npm i @fontsource/<name>`, then add it here.
import { fontName, type Style } from "../catalog/styles.ts";

type Load = () => Promise<unknown>;
export const FONTS: Record<string, Record<number, Load>> = {
  "DM Sans": { 400: () => import("@fontsource/dm-sans/400.css"), 600: () => import("@fontsource/dm-sans/600.css"), 700: () => import("@fontsource/dm-sans/700.css"), 800: () => import("@fontsource/dm-sans/800.css"), 900: () => import("@fontsource/dm-sans/900.css") },
  "Manrope": { 400: () => import("@fontsource/manrope/400.css"), 600: () => import("@fontsource/manrope/600.css"), 700: () => import("@fontsource/manrope/700.css"), 800: () => import("@fontsource/manrope/800.css") },
  "Inter": { 400: () => import("@fontsource/inter/400.css"), 600: () => import("@fontsource/inter/600.css"), 700: () => import("@fontsource/inter/700.css"), 800: () => import("@fontsource/inter/800.css"), 900: () => import("@fontsource/inter/900.css") },
  "Space Grotesk": { 400: () => import("@fontsource/space-grotesk/400.css"), 600: () => import("@fontsource/space-grotesk/600.css"), 700: () => import("@fontsource/space-grotesk/700.css") },
  "Nunito": { 400: () => import("@fontsource/nunito/400.css"), 600: () => import("@fontsource/nunito/600.css"), 700: () => import("@fontsource/nunito/700.css"), 800: () => import("@fontsource/nunito/800.css"), 900: () => import("@fontsource/nunito/900.css") },
  "Fraunces": { 400: () => import("@fontsource/fraunces/400.css"), 600: () => import("@fontsource/fraunces/600.css"), 700: () => import("@fontsource/fraunces/700.css"), 800: () => import("@fontsource/fraunces/800.css"), 900: () => import("@fontsource/fraunces/900.css") },
  "Playfair Display": { 400: () => import("@fontsource/playfair-display/400.css"), 600: () => import("@fontsource/playfair-display/600.css"), 700: () => import("@fontsource/playfair-display/700.css"), 800: () => import("@fontsource/playfair-display/800.css"), 900: () => import("@fontsource/playfair-display/900.css") },
  "Plus Jakarta Sans": { 400: () => import("@fontsource/plus-jakarta-sans/400.css"), 600: () => import("@fontsource/plus-jakarta-sans/600.css"), 700: () => import("@fontsource/plus-jakarta-sans/700.css"), 800: () => import("@fontsource/plus-jakarta-sans/800.css") },
  "JetBrains Mono": { 400: () => import("@fontsource/jetbrains-mono/400.css"), 600: () => import("@fontsource/jetbrains-mono/600.css"), 700: () => import("@fontsource/jetbrains-mono/700.css"), 800: () => import("@fontsource/jetbrains-mono/800.css") },
  "IBM Plex Sans": { 400: () => import("@fontsource/ibm-plex-sans/400.css"), 600: () => import("@fontsource/ibm-plex-sans/600.css"), 700: () => import("@fontsource/ibm-plex-sans/700.css") },
  "Archivo Black": { 400: () => import("@fontsource/archivo-black/400.css") },
  "Baloo 2": { 400: () => import("@fontsource/baloo-2/400.css"), 600: () => import("@fontsource/baloo-2/600.css"), 700: () => import("@fontsource/baloo-2/700.css"), 800: () => import("@fontsource/baloo-2/800.css") },
};

// The nearest weight a font has (Archivo Black only comes in 400, for example).
const nearest = (have: Record<number, Load>, w: number) =>
  Object.keys(have).map(Number).sort((a, b) => Math.abs(a - w) - Math.abs(b - w))[0];

export function fontsFor(s: Style): Load[] {
  const want: [string, number][] = [[fontName(s.font.body), 400], [fontName(s.font.body), 600], [fontName(s.font.display), s.font.displayWeight]];
  const seen = new Set<string>();
  return want.flatMap(([name, w]) => {
    const have = FONTS[name];
    if (!have) return [];
    const k = `${name}:${nearest(have, w)}`;
    if (seen.has(k)) return [];
    seen.add(k);
    return [have[nearest(have, w)]];
  });
}

export const loadFonts = (s: Style) => Promise.all(fontsFor(s).map((l) => l().catch(() => undefined)));
