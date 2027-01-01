// The film's music, made from numbers with our own sound code (src/edit/music, from ghost-coding-math-skills): no
// recording, nothing to pay or to ask for. Every beat is known, so the cuts land on it exactly.
import { band, type Stage } from "./music/band.mjs";
import { arp, bass, bell, keys, pad, string, strings } from "./music/instruments.mjs";
import { chord, melody, near, note, ROWS, step } from "./music/music.mjs";
import { STYLES, type StyleId } from "./styles.ts";

export const RATE = 44100;
export const BPM = STYLES.promo.bpm; // 8 bars last exactly 15 seconds
export const secondsOf = (bars: number, bpm = BPM) => (bars * 4 * 60) / bpm;

// Starts light, fills up with the second bar, and the last bar thins out. Same style, length and seed, same song.
export function songFor(style: StyleId, seconds: number, seed = 1): Stage {
  const { bpm, feel, moods } = STYLES[style], bars = Math.max(1, Math.ceil(seconds / secondsOf(1, bpm) - 1e-6)), m = moods[(seed - 1) % moods.length], row = ROWS[m.row], b = band({ bpm, bars, seed, tail: 0.5 }), root = note(m.key);
  const tune = (name: string, busy: number, up: number, inst: typeof keys, vol: number, from = 0) => { for (const n of melody({ root: root + up, scale: m.scale, row: [...row], bars, seed, busy })) if (n.beat >= from * 4) b.play(name, inst, n.beat, n.beats, n.note, { vol, pan: 0.1 }); };
  for (let i = 0; i < bars; i++) {
    const degree = row[i % row.length], full = i > 0 || bars < 3, last = i === bars - 1, low = step(root - 12, m.scale, degree), hands = near(chord(root + 12, m.scale, degree), root + 16), at = i * 4;
    if (feel === "drive") {
      for (const n of hands) b.play("pad", pad, at, 4, n, { vol: 0.15, open: 1900 });
      for (let k = 0; k < 8; k++) if (full || k % 4 === 0) b.play("bass", bass, at + k / 2, 0.45, low, { vol: 0.38 });
      b.pattern("kick", i, last ? "x..............." : full ? "x...x...x...x..." : "x.......x.......", 0.6);
      if (full && !last) { b.pattern("snare", i, "....x.......x...", 0.45); b.pattern("hat", i, "..x...x...x...xo", 0.22); }
    } else if (feel === "float") {
      for (const n of hands) b.play("pad", pad, at, 4, n, { vol: 0.2, open: 1500 });
      for (let k = 0; k < 8; k++) b.play("pluck", string, at + k / 2, 1, hands[[0, 1, 2, 1][k % 4]] + (k > 3 ? 12 : 0), { vol: 0.3, pan: k % 2 ? 0.35 : -0.35 });
      b.play("bass", bass, at, 3.5, low, { vol: 0.3 });
      if (full && !last) { b.pattern("kick", i, "x.........x.....", 0.45); b.pattern("rim", i, "........x.......", 0.25); b.pattern("hat", i, "..o...o...o...o.", 0.16); }
    } else if (feel === "warm") {
      for (const [k, n] of hands.entries()) { b.play("keys", keys, at + k * 0.06, 3.5, n, { vol: 0.24 }); b.play("strings", strings, at, 4, n + 12, { vol: full ? 0.07 : 0.03 }); }
      b.play("keys", keys, at, 3, low + 12, { vol: 0.24 });
      for (let k = 0; k < 4; k++) b.play("pluck", string, at + k + 0.5, 0.9, hands[k % 3], { vol: 0.2, pan: 0.3 });
      if (full && !last) b.pattern("kick", i, "x.......o.......", 0.3);
    } else if (feel === "clean") {
      for (const n of hands) for (const k of [0.5, 2.5]) b.play("stab", keys, at + k, 0.8, n, { vol: 0.16 });
      for (const k of [0.5, 1.5, 2.5, 3.5]) b.play("bass", bass, at + k, 0.4, low, { vol: 0.34 });
      b.pattern("kick", i, last ? "x..............." : "x...x...x...x...", full ? 0.5 : 0.35);
      if (full && !last) { b.pattern("rim", i, "....x.......x..o", 0.3); b.pattern("hat", i, "..x...x...x...x.", 0.2); }
    } else if (feel === "rush") {
      for (const n of hands) b.play("pad", pad, at, 4, n, { vol: 0.13, open: 2600 });
      b.play("bass", bass, at, 1.4, low, { vol: 0.42 }); b.play("bass", bass, at + 2.5, 1.2, low, { vol: 0.4 });
      if (full) for (let k = 0; k < 16; k++) b.play("run", arp, at + k / 4, 0.22, hands[k % 3] + 12, { vol: 0.1, pan: k % 2 ? 0.5 : -0.5 });
      b.pattern("kick", i, last ? "x..............." : "x.........x.....", 0.65);
      if (!last) { b.pattern("snare", i, "....x.......x...", 0.5); b.pattern("hat", i, "x.x.x.x.x.x.x.xo", 0.18); }
    } else { // soft: under a voice, so no tune
      for (const [k, n] of hands.entries()) b.play("keys", keys, at + k * 0.04, 3.6, n, { vol: 0.24 });
      b.play("bass", bass, at, 2.5, low, { vol: 0.22 });
      if (full && !last) { b.pattern("kick", i, "x.......o.x.....", 0.3); b.pattern("rim", i, "....x.......x...", 0.16); b.pattern("hat", i, "o.o.o.o.o.o.o.o.", 0.1); }
    }
  }
  if (feel === "drive") tune("tune", 0.6, 24, m.scale === "minor" ? keys : arp, 0.26);
  if (feel === "float") tune("tune", 0.35, 24, bell, 0.16, 1);
  if (feel === "warm") tune("tune", 0.45, 24, bell, 0.13, 1);
  if (feel === "clean") tune("tune", 0.3, 24, keys, 0.2, 1);
  if (feel === "rush") tune("tune", 0.7, 24, arp, 0.2, 1);
  const st = b.done({ pad: { pump: feel === "float" ? 0 : 0.5, room: 0.3 }, bass: { pump: feel === "float" || feel === "soft" ? 0 : 0.4 }, stab: { room: 0.2, pump: 0.3 }, run: { pump: 0.4 }, pluck: { room: 0.25, echo: 0.12 }, keys: { room: 0.2 }, tune: { echo: 0.16, room: 0.2 } });
  return end(st, seconds);
}
export const song = (bars: number, seed = 1): Stage => songFor("promo", secondsOf(bars), seed);

// Exactly as long as the film, softly out over the last 0.6 seconds.
function end(st: Stage, seconds: number): Stage {
  const n = Math.round(seconds * RATE), fade = Math.round(0.6 * RATE);
  const cut = (x: Float64Array) => Float64Array.from({ length: n }, (_, i) => (x[i] ?? 0) * (i < n - fade ? 1 : (n - i) / fade));
  return { L: cut(st.L), R: cut(st.R) };
}
