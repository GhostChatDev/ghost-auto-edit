export type Scale = "minor" | "major" | "dorian" | "phrygian" | "harmonic";
export const ROWS: Record<"drive" | "hope" | "sad" | "march" | "calm" | "float", number[]>;
export const note: (name: string) => number;
export const step: (root: number, scale: Scale, n: number) => number;
export const chord: (root: number, scale: Scale, degree: number, size?: number) => number[];
export function near(notes: number[], middle: number): number[];
export function melody(o: { root: number; scale: Scale; row: number[]; bars?: number; seed?: number; busy?: number; jump?: number }): { beat: number; beats: number; note: number }[];
