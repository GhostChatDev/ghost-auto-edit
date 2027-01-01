// Slide and merge on a 4 by 4 board. 0 is an empty place.
export type Board = number[];
export type Way = "left" | "right" | "up" | "down";
const N = 4;
const line = (way: Way, n: number) => Array.from({ length: N }, (_, k) => { const m = way === "right" || way === "down" ? N - 1 - k : k; return way === "left" || way === "right" ? n * N + m : m * N + n; });

export function slide(b: Board, way: Way): { board: Board; gained: number; moved: boolean } {
  const board = [...b];
  let gained = 0;
  for (let n = 0; n < N; n++) {
    const at = line(way, n), xs = at.map((k) => b[k]).filter(Boolean), out: number[] = [];
    for (let k = 0; k < xs.length; k++) if (xs[k] === xs[k + 1]) (out.push(xs[k] * 2), (gained += xs[k] * 2), k++); else out.push(xs[k]);
    at.forEach((k, m) => (board[k] = out[m] ?? 0));
  }
  return { board, gained, moved: board.some((x, k) => x !== b[k]) };
}
export function drop(b: Board, rnd: () => number = Math.random): Board {
  const free = b.flatMap((x, k) => (x ? [] : [k]));
  if (!free.length) return b;
  const k = free[Math.floor(rnd() * free.length)];
  return b.map((x, n) => (n === k ? (rnd() < 0.9 ? 2 : 4) : x));
}
export const start = (rnd?: () => number): Board => drop(drop(Array(N * N).fill(0), rnd), rnd);
export const stuck = (b: Board) => (["left", "right", "up", "down"] as Way[]).every((w) => !slide(b, w).moved);
