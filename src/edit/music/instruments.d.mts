import type { Instrument } from "./band.mjs";
export const bass: Instrument, pad: Instrument, lead: Instrument, arp: Instrument, keys: Instrument, bell: Instrument, string: Instrument, strings: Instrument;
export const DRUMS: Record<"kick" | "snare" | "hat" | "open" | "rim" | "crash" | "tom" | "taiko" | "bigSnare", (r: () => number) => Float64Array>;
