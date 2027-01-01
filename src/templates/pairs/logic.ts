// Turn over two cards at a time and find the pairs.
export type S = { cards: string[]; up: number[]; found: number[]; tries: number };
export function start(kinds: readonly string[], rnd: () => number = Math.random): S {
  const cards = [...kinds, ...kinds];
  for (let n = cards.length - 1; n > 0; n--) { const k = Math.floor(rnd() * (n + 1)); [cards[n], cards[k]] = [cards[k], cards[n]]; }
  return { cards, up: [], found: [], tries: 0 };
}
export function turn(s: S, n: number): S {
  if (s.found.includes(n) || s.up.includes(n) || s.up.length === 2) return s;
  const up = [...s.up, n];
  if (up.length < 2) return { ...s, up };
  const same = s.cards[up[0]] === s.cards[up[1]];
  return { ...s, up: same ? [] : up, found: same ? [...s.found, ...up] : s.found, tries: s.tries + 1 };
}
export const hide = (s: S): S => (s.up.length === 2 ? { ...s, up: [] } : s);
export const won = (s: S) => s.found.length === s.cards.length;
// Fewer tries, more points: a perfect game is 100.
export const score = (s: S) => (s.found.length ? Math.round((s.found.length / s.cards.length) * 100 * Math.min(1, s.cards.length / 2 / Math.max(s.tries, 1))) : 0);
