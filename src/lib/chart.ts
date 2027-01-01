// Round numbers for the side of a chart, from zero (or below it) to past the highest value: 0, 50, 100...
export function ticks(max: number, min = 0): number[] {
  const top = Math.max(0, max), low = Math.min(0, min), all = top - low;
  if (!all) return [0];
  const p = 10 ** Math.floor(Math.log10(all / 3)), step = [1, 2, 2.5, 5, 10].map((x) => x * p).find((x) => all / x <= 4)!;
  const from = Math.floor(low / step), to = Math.ceil(top / step);
  return Array.from({ length: to - from + 1 }, (_, i) => Math.round((from + i) * step) || 0);
}
