// The six styles: how fast it cuts, how one shot becomes the next, the colours, the words and the music. Numbers and
// names only, so the app, the AI door (studio.mjs) and HyperFrames all mean the same by "travel".
import type { Scale } from "./music/music.mjs";

export type StyleId = "promo" | "travel" | "family" | "product" | "music" | "talk";
export type Join = "cut" | "melt" | "flash" | "push" | "wipe" | "circle" | "zoom" | "whip" | "glow";
export type Feel = "drive" | "float" | "warm" | "clean" | "rush" | "soft";
export type Style = {
  name: string; says: string;
  bpm: number; block: number; // block: how many beats 15 seconds have
  ways: number[][]; // how many beats the shots last, said again until the film is full; the first that the clips can fill is taken
  slow: number; join: Join; turn: Join; land: number; // slow: seconds a shot lasts at most, on average, while a shorter film would do. turn: how a new part of the film begins, every fourth bar. land: how much too close a shot starts before it settles
  look: { tint: string; soft: number; colour: number; edge: number }; // a veil of one colour, more (+) or less (-) colour, darker edges; all 0 to 1
  words: { font: string; weight: number; caps: boolean; place: "low" | "middle"; size: number; bar: string | null };
  feel: Feel; moods: { key: string; scale: Scale; row: "drive" | "hope" | "sad" | "march" | "calm" | "float" }[];
};
const BLACK = '"Archivo Black"', GROTESK = '"Space Grotesk"', SERIF = '"Fraunces"', ROUND = '"Baloo 2"';

export const STYLES: Record<StyleId, Style> = {
  promo: {
    name: "Promo", says: "Fast and bold, for a shop or an offer", bpm: 128, block: 32, slow: 2.6, join: "cut", turn: "zoom", land: 0.05,
    ways: [[4, 2, 2], [4, 2, 2, 4, 4], [4, 2, 2, 4, 4, 4, 4, 4, 4], [4]],
    look: { tint: "#ff7a3d", soft: 0.06, colour: 0.16, edge: 0 },
    words: { font: BLACK, weight: 400, caps: true, place: "low", size: 0.125, bar: "#ffd02e" },
    feel: "drive", moods: [{ key: "c3", scale: "major", row: "hope" }, { key: "a2", scale: "minor", row: "drive" }, { key: "d3", scale: "dorian", row: "float" }],
  },
  travel: {
    name: "Travel", says: "Wide and calm, one place melts into the next", bpm: 96, block: 24, slow: 5, join: "melt", turn: "glow", land: 0,
    ways: [[4, 4, 2, 2], [4, 4, 4, 2, 2, 4, 4], [4]],
    look: { tint: "#ffb066", soft: 0.12, colour: 0.1, edge: 0.25 },
    words: { font: SERIF, weight: 600, caps: false, place: "middle", size: 0.12, bar: null },
    feel: "float", moods: [{ key: "d3", scale: "dorian", row: "float" }, { key: "c3", scale: "major", row: "calm" }, { key: "g2", scale: "major", row: "hope" }],
  },
  family: {
    name: "Family", says: "Warm and slow, for people and days you want to keep", bpm: 96, block: 24, slow: 5.5, join: "melt", turn: "glow", land: 0,
    ways: [[4], [4, 4, 8]],
    look: { tint: "#ffa04d", soft: 0.16, colour: 0.02, edge: 0.15 },
    words: { font: ROUND, weight: 700, caps: false, place: "low", size: 0.13, bar: null },
    feel: "warm", moods: [{ key: "c3", scale: "major", row: "calm" }, { key: "f2", scale: "major", row: "hope" }, { key: "g2", scale: "major", row: "float" }],
  },
  product: {
    name: "Product", says: "Clean and close, so the thing itself is seen", bpm: 128, block: 32, slow: 2.6, join: "push", turn: "circle", land: 0.02,
    ways: [[4], [4, 4, 4, 2, 2], [4, 4, 8]],
    look: { tint: "#ffffff", soft: 0, colour: 0.06, edge: 0 },
    words: { font: GROTESK, weight: 700, caps: false, place: "low", size: 0.11, bar: null },
    feel: "clean", moods: [{ key: "a2", scale: "minor", row: "float" }, { key: "c3", scale: "major", row: "calm" }, { key: "e2", scale: "minor", row: "drive" }],
  },
  music: {
    name: "Music", says: "As fast as it gets, every cut a hit", bpm: 160, block: 40, slow: 1.5, join: "flash", turn: "whip", land: 0.1,
    ways: [[2, 2, 1, 1, 2], [4, 2, 2], [4, 2, 2, 4, 4], [4]],
    look: { tint: "#7a4dff", soft: 0.1, colour: 0.28, edge: 0.3 },
    words: { font: BLACK, weight: 400, caps: true, place: "middle", size: 0.15, bar: null },
    feel: "rush", moods: [{ key: "a2", scale: "minor", row: "drive" }, { key: "f2", scale: "minor", row: "march" }, { key: "d3", scale: "minor", row: "sad" }],
  },
  talk: {
    name: "Talking", says: "Someone speaks: pauses go, the words stay", bpm: 96, block: 24, slow: 5, join: "cut", turn: "cut", land: 0,
    ways: [[4]],
    look: { tint: "#ffb27a", soft: 0.06, colour: 0.06, edge: 0.1 },
    words: { font: BLACK, weight: 400, caps: false, place: "low", size: 0.1, bar: "#ffd02e" },
    feel: "soft", moods: [{ key: "c3", scale: "major", row: "calm" }, { key: "a2", scale: "minor", row: "float" }, { key: "d3", scale: "dorian", row: "float" }],
  },
};
export const STYLE_IDS = Object.keys(STYLES) as StyleId[];
export const JOINS: Record<Join, { name: string; seconds: number }> = {
  cut: { name: "Hard cut", seconds: 0 }, melt: { name: "Melt", seconds: 0.45 }, flash: { name: "Flash", seconds: 0.2 }, push: { name: "Push", seconds: 0.3 }, wipe: { name: "Wipe", seconds: 0.4 },
  circle: { name: "Circle", seconds: 0.45 }, zoom: { name: "Zoom", seconds: 0.32 }, whip: { name: "Whip", seconds: 0.34 }, glow: { name: "Light leak", seconds: 0.6 },
};
export const JOIN_IDS = Object.keys(JOINS) as Join[];
// How this shot takes over from the one before. One kind all through, and the style's other one where a new part begins: more kinds look like a demo.
export function joinAt(p: { fps: number; bpm: number; shots: { start: number }[] }, nth: number, style: StyleId, want: Join | "style" = "style"): Join {
  if (!nth) return "cut";
  if (want !== "style") return want;
  const part = (n: number) => Math.floor(((p.shots[n].start / p.fps) * p.bpm) / 60 / 16 + 0.02);
  return part(nth) > part(nth - 1) ? STYLES[style].turn : STYLES[style].join;
}
export const LENGTHS = [15, 30, 60] as const;
