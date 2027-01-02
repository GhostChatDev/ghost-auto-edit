// The moves of a 3D figure one after the other, as one clip: which, how long, and how one becomes the next. Sums only.
export type Move = { name: string; seconds: number; loop: boolean };
export type Part = { move: number; from: number; to: number }; // move: its place in the list; seconds of the clip
export type Told = { name: string; from: number; to: number }; // what whoever plans the film is told
export const MOST_MOVES = 8;

const ROUND = /^(idle|stand|walk|run|talk)$/; // these go round and round, also when the file doesn't say so
const FIRST = ["walk", "strike", "run", "jump", "talk", "win", "cheer", "dance", "wave", "kick", "cross", "jab"], USUAL = 5; // with no wish: what shows a figure best
const LEAST = 2.4, BLEND = 0.25, REST = 0.5; // seconds

export const moveOf = (name: string, seconds: number): Move => { const plain = name.replace(/-loop$/, ""); return { name: plain, seconds, loop: plain !== name || ROUND.test(plain) }; };

// A thing (a crate, a house, a lamp) has no moves: it turns once around.
export const TURN: Move = { name: "turn", seconds: 5, loop: true };
export const isThing = (have: Move[]) => !have.some((m) => m.seconds > 0);

// A file with a 3D figure, and which moves stand in it: read from its first part alone, without opening the figure. null: it is no such file.
export const isFigure = (f: { name: string }) => /\.glb$/i.test(f.name);
export function movesIn(bytes: ArrayBuffer): Move[] | null {
  try {
    const v = new DataView(bytes);
    if (v.getUint32(0, true) !== 0x46546c67 || v.getUint32(16, true) !== 0x4e4f534a) return null;
    const j = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes, 20, v.getUint32(12, true)))) as { animations?: { name?: string; samplers: { input: number }[] }[]; accessors?: { max?: number[] }[] };
    return (j.animations ?? []).map((a, n) => moveOf(a.name ?? `move ${n + 1}`, Math.max(0, ...a.samplers.map((s) => j.accessors?.[s.input]?.max?.[0] ?? 0))));
  } catch { return null; }
}

// missing: moves that were wished for and that this figure doesn't have.
export function pick(have: Move[], want: string[] = []): { names: string[]; missing: string[] } {
  const names = have.filter((m) => m.seconds > 0).map((m) => m.name);
  if (want.length) { const all = [...new Set(want)]; return { names: all.filter((n) => names.includes(n)).slice(0, MOST_MOVES), missing: all.filter((n) => !names.includes(n)) }; }
  const first = FIRST.filter((n) => names.includes(n));
  return { names: [...first, ...names.filter((n) => !first.includes(n))].slice(0, USUAL), missing: [] };
}

// A move that goes round is shown in whole rounds. One that ends is followed by standing still, or is done again where there is no such move.
export function timeline(have: Move[], names: string[]): { parts: Part[]; told: Told[]; seconds: number } {
  const parts: Part[] = [], told: Told[] = [], idle = have.findIndex((m) => /^(idle|stand)$/.test(m.name));
  let at = 0;
  const put = (move: number, long: number) => { parts.push({ move, from: at, to: at + long }); at += long; };
  for (const name of names) {
    const move = have.findIndex((m) => m.name === name), m = have[move], from = at;
    if (m.loop) put(move, m.seconds * Math.ceil(LEAST / m.seconds - 1e-6));
    else if (idle >= 0) { put(move, m.seconds); put(idle, Math.max(REST, LEAST - m.seconds)); }
    else do put(move, m.seconds); while (at - from < LEAST - 1e-6);
    told.push({ name, from, to: at });
  }
  return { parts, told, seconds: at };
}

// What the figure does at this second: one move, or two while one melts into the next. Shares add up to 1.
export function poseAt(have: Move[], parts: Part[], t: number): { move: number; time: number; share: number }[] {
  const n = Math.max(0, parts.filter((p) => p.from <= t + 1e-9).length - 1), at = (p: Part, share: number) => { const m = have[p.move], own = Math.max(0, t - p.from); return { move: p.move, time: m.loop ? own % m.seconds : Math.min(own, m.seconds * 0.9999), share }; };
  const k = n ? Math.min(1, (t - parts[n].from) / BLEND) : 1;
  return k < 1 && parts[n - 1].move !== parts[n].move ? [at(parts[n - 1], 1 - k), at(parts[n], k)] : [at(parts[n], 1)];
}

// The eye goes back before a move that needs room, and comes closer only after it is over.
export function spotAt<S extends { from: number; to: number; far: number; middle: number }>(spots: S[], t: number): { far: number; middle: number } {
  const n = Math.max(0, spots.filter((s) => s.from <= t + 1e-9).length - 1), now = spots[n], next = spots[n + 1], before = spots[n - 1], soft = (x: number) => { const k = Math.min(1, Math.max(0, x)); return k * k * (3 - 2 * k); };
  const go = (a: S, b: S, k: number) => ({ far: a.far + (b.far - a.far) * k, middle: a.middle + (b.middle - a.middle) * k });
  if (next && next.far > now.far && t > now.to - REST) return go(now, next, soft((t - now.to + REST) / REST));
  if (before && before.far >= now.far && t < now.from + REST) return go(before, now, soft((t - now.from) / REST));
  return { far: now.far, middle: now.middle };
}
