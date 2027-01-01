// The film's music, made from numbers with our own sound code (src/edit/music, from ghost-coding-math-skills): no
// recording, nothing to pay or to ask for. Every beat is known, so the cuts land on it exactly.
import { band, type Stage } from "./music/band.mjs";
import { arp, bass, keys, pad } from "./music/instruments.mjs";
import { chord, melody, near, note, ROWS, step } from "./music/music.mjs";

export const BPM = 128; // 8 bars last exactly 15 seconds
export const secondsOf = (bars: number) => (bars * 4 * 60) / BPM;

const MOODS = [
  { key: "c3", scale: "major", row: ROWS.hope, tune: arp },
  { key: "a2", scale: "minor", row: ROWS.drive, tune: keys },
  { key: "d3", scale: "dorian", row: ROWS.float, tune: arp },
] as const;

// Starts light, the drums come in with the second bar, and the last bar thins out. Same bars and seed, same song.
export function song(bars: number, seed = 1): Stage {
  const m = MOODS[(seed - 1) % MOODS.length], b = band({ bpm: BPM, bars, seed, tail: 0.5 }), root = note(m.key);
  for (let i = 0; i < bars; i++) {
    const degree = m.row[i % m.row.length], full = i > 0, last = i === bars - 1;
    for (const n of near(chord(root + 12, m.scale, degree), root + 16)) b.play("pad", pad, i * 4, 4, n, { vol: 0.15, open: 1900 });
    for (let k = 0; k < 8; k += 1) if (full || k % 4 === 0) b.play("bass", bass, i * 4 + k / 2, 0.45, step(root - 12, m.scale, degree), { vol: 0.38 });
    b.pattern("kick", i, last ? "x..............." : full ? "x...x...x...x..." : "x.......x.......", 0.6);
    if (full && !last) { b.pattern("snare", i, "....x.......x...", 0.45); b.pattern("hat", i, "..x...x...x...xo", 0.22); }
  }
  for (const n of melody({ root: root + 24, scale: m.scale, row: [...m.row], bars, seed, busy: 0.6 })) b.play("tune", m.tune, n.beat, n.beats, n.note, { vol: 0.26, pan: 0.1 });
  const st = b.done({ pad: { pump: 0.5, room: 0.3 }, bass: { pump: 0.4 }, tune: { echo: 0.16, room: 0.2 } });
  return end(st, secondsOf(bars));
}

// Exactly as long as the film, softly out over the last 0.6 seconds.
function end(st: Stage, seconds: number): Stage {
  const n = Math.round(seconds * RATE), fade = Math.round(0.6 * RATE);
  const cut = (x: Float64Array) => x.slice(0, n).map((v, i) => (i < n - fade ? v : v * ((n - i) / fade)));
  return { L: cut(st.L), R: cut(st.R) };
}
export const RATE = 44100;
