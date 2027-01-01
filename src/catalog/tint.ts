import { ratio } from "./contrast.ts";
import type { Style } from "./styles.ts";

const mix = (a: string, b: string, k: number) => `#${[1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - k) + parseInt(b.slice(i, i + 2), 16) * k).toString(16).padStart(2, "0")).join("")}`.toUpperCase();
// Moves a colour towards black or white, only as far as it must to be readable.
function until(c: string, to: string, ok: (c: string) => boolean) { for (let k = 0; k <= 1; k += 0.04) if (ok(mix(c, to, k))) return mix(c, to, k); return to; }
const label = (c: string) => (ratio("#FFFFFF", c) >= 4.5 ? "#FFFFFF" : "#111111");
// The main colour for one mode: the button, the words on it, and the colour as text, all readable on this style's pages.
export function tint(colour: string, s: Style, mode: "light" | "dark") {
  const p = s[mode], far = mode === "light" ? "#000000" : "#FFFFFF";
  const primary = until(colour, far, (c) => ratio(label(c), c) >= 4.5 && ratio(c, p.bg) >= 3 && ratio(c, p.surface) >= 3);
  const asText = until(primary, far, (c) => [p.bg, p.surface, p.raised, p.accentSoft, p.soft].every((b) => ratio(c, b) >= 4.5));
  return { "--primary": primary, "--on-primary": label(primary), "--primary-text": asText, "--focus": asText };
}
export function tintCss(colour: string | null, s: Style): string {
  if (!colour) return "";
  return (["light", "dark"] as const).map((m) => `html[data-theme="${m}"] .site { ${Object.entries(tint(colour, s, m)).map(([k, v]) => `${k}: ${v};`).join(" ")} }`).join("\n");
}
