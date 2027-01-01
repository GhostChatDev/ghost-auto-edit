// Habits and their streaks. Days are "2026-05-03" text; `before(day)` gives the day before it.
export type Habit = { id: string; name: string; days: string[] };
export const MAX = 12;
export const add = (hs: Habit[], id: string, name: string): Habit[] => (name.trim() && hs.length < MAX ? [...hs, { id, name: name.trim().slice(0, 50), days: [] }] : hs);
export const toggle = (hs: Habit[], id: string, day: string): Habit[] => hs.map((h) => (h.id !== id ? h : { ...h, days: h.days.includes(day) ? h.days.filter((d) => d !== day) : [...h.days, day].sort() }));
// Days in a row up to today. Today not ticked yet doesn't break it: there is still time.
export function streak(h: Habit, today: string, before: (d: string) => string): number {
  const has = new Set(h.days);
  let d = has.has(today) ? today : before(today), n = 0;
  while (has.has(d)) (n++, (d = before(d)));
  return n;
}
export function best(h: Habit, before: (d: string) => string): number {
  const has = new Set(h.days);
  let most = 0;
  const run = new Map<string, number>();
  for (const d of [...has].sort()) {
    const n = (run.get(before(d)) ?? 0) + 1;
    run.set(d, n);
    most = Math.max(most, n);
  }
  return most;
}
export const revive = (raw: unknown): Habit[] => (Array.isArray(raw) ? raw.filter((h) => h && typeof h.id === "string" && typeof h.name === "string" && Array.isArray(h.days)).map((h) => ({ id: h.id, name: h.name, days: [...new Set((h.days as unknown[]).filter((d): d is string => typeof d === "string"))].sort() })) : []);
