// Searching and filtering a list, the same everywhere: all words must be there, in any order; accents and capitals don't matter.
export const fold = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
export function find<T>(xs: readonly T[], { words, text, only = {} }: { words: string; text: (x: T) => string; only?: Partial<Record<keyof T & string, string>> }): T[] {
  const ws = fold(words).split(/\s+/).filter(Boolean), keep = Object.entries(only).filter(([, v]) => v) as [keyof T, string][];
  return xs.filter((x) => keep.every(([k, v]) => String(x[k]) === v) && (!ws.length || ((t) => ws.every((w) => t.includes(w)))(fold(text(x)))));
}
