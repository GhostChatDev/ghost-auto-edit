// Flash cards in five boxes. Right: the card moves up and waits longer. Wrong: back to box one, and asked again soon.
export type Card = { id: string; front: string; back: string; box: number; due: string };
export const WAIT = [0, 1, 3, 7, 21]; // days before a card in box 1..5 comes back
export const due = (cs: Card[], day: string) => cs.filter((c) => c.due <= day).sort((a, b) => a.box - b.box || a.due.localeCompare(b.due));
export function answer(cs: Card[], id: string, right: boolean, day: string, later: (day: string, n: number) => string): Card[] {
  return cs.map((c) => {
    if (c.id !== id) return c;
    const box = right ? Math.min(5, c.box + 1) : 1;
    return { ...c, box, due: right ? later(day, WAIT[box - 1]) : day };
  });
}
export const known = (cs: Card[]) => cs.filter((c) => c.box >= 4).length;
export const add = (cs: Card[], id: string, front: string, back: string, day: string): Card[] => (front.trim() && back.trim() ? [...cs, { id, front: front.trim(), back: back.trim(), box: 1, due: day }] : cs);
export const revive = (raw: unknown): Card[] => (Array.isArray(raw) ? raw.filter((c) => c && [c.id, c.front, c.back, c.due].every((x) => typeof x === "string") && c.box >= 1 && c.box <= 5) : []);
