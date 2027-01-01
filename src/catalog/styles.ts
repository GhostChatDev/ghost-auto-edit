// The styles: each one a complete look (colours for light and dark, fonts, corners, shadows). Pick one in the kit's
// gallery, with `npm run pick -- --style <id>`, or let "Surprise me" choose. tests/design.test.ts checks that every
// text colour reads clearly in every style, light and dark.

export type Palette = {
  bg: string; surface: string; raised: string; ink: string; muted: string; border: string;
  primary: string; primaryText: string; onPrimary: string; accent: string; accentSoft: string; soft: string; danger: string;
};
export type Style = {
  id: string; name: string; mood: string; bestFor: string[]; // genre ids it suits best
  font: { body: string; display: string; displayWeight: number; mono?: boolean; upper?: boolean };
  radius: [number, number, number]; // small, medium, large (px)
  border: number; // card and button border width (px)
  shadow: "soft" | "hard" | "glow" | "none";
  motion: "calm" | "snappy" | "bouncy" | "still"; // how it moves (src/catalog/css.ts, MOTIONS)
  light: Palette; dark: Palette;
};

const SANS = "ui-sans-serif, system-ui, -apple-system, 'Segoe UI', sans-serif";
const SERIF = "ui-serif, Georgia, 'Times New Roman', serif";
const MONO = "ui-monospace, 'SF Mono', Menlo, Consolas, monospace";

export const STYLES: Style[] = [
  {
    id: "warm", name: "Warm Editorial", mood: "Cream paper, deep teal, coral ticks. Calm and bookish.", bestFor: ["learning", "home", "productivity", "food"],
    font: { body: `'DM Sans', ${SANS}`, display: `'Manrope', ${SANS}`, displayWeight: 800 }, radius: [10, 16, 22], border: 1, shadow: "soft", motion: "calm",
    light: { bg: "#F7F2E7", surface: "#FAF6EE", raised: "#EFE9DC", ink: "#2D3130", muted: "#6B6862", border: "#DDD5C6", primary: "#0C7F73", primaryText: "#0A6C62", onPrimary: "#FFFFFF", accent: "#E65C4F", accentSoft: "#FBE3DF", soft: "#A3C9C4", danger: "#B53A29" },
    dark: { bg: "#1B1F1E", surface: "#242928", raised: "#2C3231", ink: "#F1EDE4", muted: "#B5B0A6", border: "#3E4644", primary: "#0C7F73", primaryText: "#5FC4B6", onPrimary: "#FFFFFF", accent: "#E65C4F", accentSoft: "#3A2422", soft: "#2F5A55", danger: "#F08A7C" },
  },
  {
    id: "clean", name: "Clean Minimal", mood: "White space, one blue, nothing extra. Fast and clear.", bestFor: ["productivity", "work", "utilities", "money"],
    font: { body: `'Inter', ${SANS}`, display: `'Inter', ${SANS}`, displayWeight: 700 }, radius: [8, 12, 16], border: 1, shadow: "soft", motion: "snappy",
    light: { bg: "#FFFFFF", surface: "#FFFFFF", raised: "#F3F4F6", ink: "#111827", muted: "#5B6472", border: "#E5E7EB", primary: "#2563EB", primaryText: "#1D4ED8", onPrimary: "#FFFFFF", accent: "#2563EB", accentSoft: "#DBEAFE", soft: "#E0E7FF", danger: "#B91C1C" },
    dark: { bg: "#0B0D12", surface: "#14171F", raised: "#1D212B", ink: "#F3F4F6", muted: "#A1A8B5", border: "#2A2F3A", primary: "#2563EB", primaryText: "#7AA2FF", onPrimary: "#FFFFFF", accent: "#60A5FA", accentSoft: "#172554", soft: "#1E293B", danger: "#F87171" },
  },
  {
    id: "neon", name: "Midnight Neon", mood: "Dark first, electric violet and cyan glow. Night-time energy.", bestFor: ["entertainment", "social", "creative", "fitness"],
    font: { body: `'Space Grotesk', ${SANS}`, display: `'Space Grotesk', ${SANS}`, displayWeight: 700 }, radius: [12, 16, 24], border: 1, shadow: "glow", motion: "snappy",
    light: { bg: "#F4F2FF", surface: "#FFFFFF", raised: "#ECE8FF", ink: "#16112E", muted: "#5E5880", border: "#DCD5FA", primary: "#6D28D9", primaryText: "#5B21B6", onPrimary: "#FFFFFF", accent: "#0891B2", accentSoft: "#CFFAFE", soft: "#E9D5FF", danger: "#BE123C" },
    dark: { bg: "#0A0718", surface: "#141029", raised: "#1D1738", ink: "#F2EEFF", muted: "#ABA3CF", border: "#2E2654", primary: "#7C3AED", primaryText: "#C4B5FD", onPrimary: "#FFFFFF", accent: "#22D3EE", accentSoft: "#083344", soft: "#2E1065", danger: "#FB7185" },
  },
  {
    id: "pastel", name: "Playful Pastel", mood: "Soft candy colours, round shapes, friendly bounce.", bestFor: ["kids", "pets", "home", "social"],
    font: { body: `'Nunito', ${SANS}`, display: `'Nunito', ${SANS}`, displayWeight: 900 }, radius: [14, 22, 30], border: 2, shadow: "soft", motion: "bouncy",
    light: { bg: "#FFF7FB", surface: "#FFFFFF", raised: "#FDECF5", ink: "#3B2340", muted: "#76607A", border: "#F6D5E7", primary: "#C0367D", primaryText: "#A8296B", onPrimary: "#FFFFFF", accent: "#7C5CFC", accentSoft: "#EDE7FF", soft: "#C7F0E3", danger: "#C0262D" },
    dark: { bg: "#1E1520", surface: "#2A1E2D", raised: "#352638", ink: "#FBEFF8", muted: "#C7B1C8", border: "#4A3550", primary: "#C0367D", primaryText: "#F59AC9", onPrimary: "#FFFFFF", accent: "#A792FF", accentSoft: "#2E2452", soft: "#1F4A40", danger: "#FF8A8F" },
  },
  {
    id: "bold", name: "Bold Brutalist", mood: "Black outlines, hard shadows, loud yellow. Confident and fun.", bestFor: ["creative", "events", "shopping", "entertainment"],
    font: { body: `'Space Grotesk', ${SANS}`, display: `'Archivo Black', 'Space Grotesk', ${SANS}`, displayWeight: 400, upper: true }, radius: [0, 0, 0], border: 2, shadow: "hard", motion: "snappy",
    light: { bg: "#FFFBEA", surface: "#FFFFFF", raised: "#FFF1B8", ink: "#000000", muted: "#4A4A4A", border: "#000000", primary: "#000000", primaryText: "#000000", onPrimary: "#FFE14D", accent: "#FF5A1F", accentSoft: "#FFE14D", soft: "#B8F2E6", danger: "#C81E1E" },
    dark: { bg: "#111111", surface: "#1A1A1A", raised: "#262626", ink: "#FFFFFF", muted: "#BDBDBD", border: "#FFFFFF", primary: "#FFE14D", primaryText: "#FFE14D", onPrimary: "#000000", accent: "#FF7A45", accentSoft: "#3D3000", soft: "#0F3D35", danger: "#FF8080" },
  },
  {
    id: "nature", name: "Earthy Calm", mood: "Moss greens, clay and linen, a classic serif. Slow and grounded.", bestFor: ["health", "food", "pets", "travel"],
    font: { body: `'Inter', ${SANS}`, display: `'Fraunces', ${SERIF}`, displayWeight: 700 }, radius: [10, 14, 20], border: 1, shadow: "soft", motion: "calm",
    light: { bg: "#F4F1EA", surface: "#FBFAF6", raised: "#E9E4D8", ink: "#26302A", muted: "#5C675E", border: "#D9D3C4", primary: "#3F6B4E", primaryText: "#355C42", onPrimary: "#FFFFFF", accent: "#B5563A", accentSoft: "#F3DDD3", soft: "#C9D8C0", danger: "#A63A2A" },
    dark: { bg: "#161B17", surface: "#1F2620", raised: "#283028", ink: "#EEF0E8", muted: "#ADB5A9", border: "#38423A", primary: "#457A58", primaryText: "#9CC9A9", onPrimary: "#FFFFFF", accent: "#D9825F", accentSoft: "#3A241B", soft: "#2C3F30", danger: "#F09A85" },
  },
  {
    id: "luxe", name: "Luxe Mono", mood: "Ivory and ink with a thin gold line. Quiet and premium.", bestFor: ["money", "shopping", "work", "events"],
    font: { body: `'Inter', ${SANS}`, display: `'Playfair Display', ${SERIF}`, displayWeight: 700 }, radius: [2, 4, 8], border: 1, shadow: "none", motion: "calm",
    light: { bg: "#FAF8F3", surface: "#FFFFFF", raised: "#F1EDE4", ink: "#141414", muted: "#5C5953", border: "#E2DCCF", primary: "#141414", primaryText: "#141414", onPrimary: "#F5E7C1", accent: "#8C6A1F", accentSoft: "#F3E9D0", soft: "#ECE6D8", danger: "#9B2C2C" },
    dark: { bg: "#0E0E0D", surface: "#171716", raised: "#21201E", ink: "#F3EFE6", muted: "#B3AC9F", border: "#34322D", primary: "#D4B26A", primaryText: "#D4B26A", onPrimary: "#141414", accent: "#D4B26A", accentSoft: "#2E2615", soft: "#26241F", danger: "#F19999" },
  },
  {
    id: "glass", name: "Soft Glass", mood: "Airy blue-violet gradients and frosted cards. Modern and light.", bestFor: ["utilities", "health", "travel", "productivity"],
    font: { body: `'Plus Jakarta Sans', ${SANS}`, display: `'Plus Jakarta Sans', ${SANS}`, displayWeight: 800 }, radius: [14, 20, 28], border: 1, shadow: "soft", motion: "calm",
    light: { bg: "#EEF2FF", surface: "#FFFFFF", raised: "#E6EBFF", ink: "#1B1F3B", muted: "#555B80", border: "#D6DDFB", primary: "#4F46E5", primaryText: "#4338CA", onPrimary: "#FFFFFF", accent: "#DB2777", accentSoft: "#FCE7F3", soft: "#C7D2FE", danger: "#BE123C" },
    dark: { bg: "#0D1024", surface: "#161A36", raised: "#1F2446", ink: "#EEF0FF", muted: "#A7ACD6", border: "#2C3260", primary: "#5B54F0", primaryText: "#A5B4FC", onPrimary: "#FFFFFF", accent: "#F472B6", accentSoft: "#3B0F2A", soft: "#262B5C", danger: "#FB7185" },
  },
  {
    id: "retro", name: "Retro Terminal", mood: "Monospace, phosphor green on near-black. Hacker cosy.", bestFor: ["utilities", "work", "learning", "entertainment"],
    font: { body: `'JetBrains Mono', ${MONO}`, display: `'JetBrains Mono', ${MONO}`, displayWeight: 800, mono: true, upper: true }, radius: [2, 4, 6], border: 1, shadow: "none", motion: "still",
    light: { bg: "#F2F5EC", surface: "#FAFCF6", raised: "#E4EAD8", ink: "#1A2414", muted: "#4F5C46", border: "#C9D3B8", primary: "#2F6B1F", primaryText: "#2A5F1C", onPrimary: "#FFFFFF", accent: "#A35200", accentSoft: "#F6E3CC", soft: "#D3E6C4", danger: "#A3261A" },
    dark: { bg: "#0A0F08", surface: "#10170D", raised: "#172113", ink: "#C8F7B0", muted: "#86B573", border: "#24361C", primary: "#3FA329", primaryText: "#7CE35F", onPrimary: "#04140A", accent: "#FFB454", accentSoft: "#2E1E06", soft: "#16301A", danger: "#FF8A7A" },
  },
  {
    id: "pro", name: "Pro Dashboard", mood: "Slate and indigo, tight spacing, numbers first. Serious work.", bestFor: ["work", "money", "fitness", "utilities"],
    font: { body: `'IBM Plex Sans', ${SANS}`, display: `'IBM Plex Sans', ${SANS}`, displayWeight: 700 }, radius: [6, 8, 12], border: 1, shadow: "soft", motion: "snappy",
    light: { bg: "#F6F7F9", surface: "#FFFFFF", raised: "#EEF0F4", ink: "#0F172A", muted: "#536075", border: "#DDE2EA", primary: "#4338CA", primaryText: "#3730A3", onPrimary: "#FFFFFF", accent: "#059669", accentSoft: "#D1FAE5", soft: "#E0E7FF", danger: "#B91C1C" },
    dark: { bg: "#0B1120", surface: "#111827", raised: "#1A2233", ink: "#E5E9F0", muted: "#97A3B6", border: "#263043", primary: "#4F46E5", primaryText: "#A5B4FC", onPrimary: "#FFFFFF", accent: "#34D399", accentSoft: "#05291E", soft: "#1E2A4A", danger: "#F87171" },
  },
  {
    id: "sunny", name: "Sunny Kids", mood: "Sunshine yellow, sky blue, chunky rounded type. Happy and safe.", bestFor: ["kids", "learning", "pets", "events"],
    font: { body: `'Nunito', ${SANS}`, display: `'Baloo 2', 'Nunito', ${SANS}`, displayWeight: 800 }, radius: [16, 24, 32], border: 3, shadow: "hard", motion: "bouncy",
    light: { bg: "#FFF8E1", surface: "#FFFFFF", raised: "#FFEFB8", ink: "#1F2A44", muted: "#56607A", border: "#1F2A44", primary: "#1565C0", primaryText: "#0D4F9C", onPrimary: "#FFFFFF", accent: "#E8590C", accentSoft: "#FFE3CC", soft: "#B3E5FC", danger: "#C62828" },
    dark: { bg: "#13182A", surface: "#1C2338", raised: "#262E48", ink: "#FFF8E1", muted: "#C3C8D9", border: "#FFD54F", primary: "#1A6FCC", primaryText: "#8EC5FF", onPrimary: "#FFFFFF", accent: "#FF9248", accentSoft: "#3D2210", soft: "#16324A", danger: "#FF8A80" },
  },
  {
    id: "ocean", name: "Fresh Ocean", mood: "Sea-glass teals and sandy whites. Fresh, open, outdoorsy.", bestFor: ["travel", "fitness", "health", "food"],
    font: { body: `'Plus Jakarta Sans', ${SANS}`, display: `'Manrope', ${SANS}`, displayWeight: 800 }, radius: [12, 18, 26], border: 1, shadow: "soft", motion: "calm",
    light: { bg: "#F1F8F8", surface: "#FFFFFF", raised: "#E1F0F0", ink: "#0E2A33", muted: "#4C6770", border: "#CFE3E4", primary: "#0E7490", primaryText: "#0B6079", onPrimary: "#FFFFFF", accent: "#D9662F", accentSoft: "#FDE6D8", soft: "#BFE6E8", danger: "#B42318" },
    dark: { bg: "#08191E", surface: "#0F242B", raised: "#163039", ink: "#E6F6F7", muted: "#9DBCC3", border: "#21424C", primary: "#0E7490", primaryText: "#67D4EA", onPrimary: "#FFFFFF", accent: "#F59263", accentSoft: "#3A1F12", soft: "#123A44", danger: "#FF907A" },
  },
];

// A font stack's first named font: "'DM Sans', ui-sans-serif" -> "DM Sans".
export const fontName = (stack: string) => stack.match(/'([^']+)'/)?.[1] ?? stack.split(",")[0];

export const styleOf = (id: string | null | undefined) => STYLES.find((s) => s.id === id) ?? STYLES[0];
