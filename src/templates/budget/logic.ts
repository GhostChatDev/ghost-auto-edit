// The budget's rules. Money is kept in cents, so sums are always exact.
export type Spend = { id: string; what: string; cents: number; group: string; day: string };
export type Group = { id: string; name: string; limit: number };
export type State = { groups: Group[]; spends: Spend[] };

export const START: Group[] = [["food", "Food", 40000], ["home", "Home", 25000], ["travel", "Getting around", 12000], ["fun", "Fun", 10000]].map(([id, name, limit]) => ({ id, name, limit }) as Group);
export const fresh = (): State => ({ groups: START, spends: [] });
// "12", "12.5", "12,50" and "€12.50" are all understood; anything else gives null.
export function cents(text: string): number | null {
  const t = text.replace(/[€$£\s]/g, "").replace(",", ".");
  if (!/^\d{1,7}(\.\d{1,2})?$/.test(t)) return null;
  const n = Math.round(Number(t) * 100);
  return n > 0 ? n : null;
}
export const money = (c: number) => `${c < 0 ? "-" : ""}€${(Math.abs(c) / 100).toFixed(2)}`;
export const monthOf = (day: string) => day.slice(0, 7);
export const inMonth = (s: State, month: string) => s.spends.filter((x) => monthOf(x.day) === month).sort((a, b) => b.day.localeCompare(a.day));
export const spentOn = (s: State, group: string, month: string) => inMonth(s, month).filter((x) => x.group === group).reduce((a, x) => a + x.cents, 0);
export function summary(s: State, month: string) {
  const limit = s.groups.reduce((a, g) => a + g.limit, 0);
  const spent = inMonth(s, month).reduce((a, x) => a + x.cents, 0);
  return { limit, spent, left: limit - spent };
}
export const add = (s: State, x: Spend): State => ({ ...s, spends: [...s.spends, x] });
export const remove = (s: State, id: string): State => ({ ...s, spends: s.spends.filter((x) => x.id !== id) });
export const setLimit = (s: State, id: string, limit: number): State => ({ ...s, groups: s.groups.map((g) => (g.id === id ? { ...g, limit } : g)) });
export function revive(raw: unknown): State {
  const v = raw as Partial<State> | null;
  const groups = Array.isArray(v?.groups) ? v.groups.filter((g) => g && typeof g.id === "string" && typeof g.name === "string" && Number.isInteger(g.limit)) : [];
  if (!groups.length) return fresh();
  const spends = Array.isArray(v?.spends) ? v.spends.filter((x) => x && typeof x.id === "string" && typeof x.what === "string" && Number.isInteger(x.cents) && typeof x.day === "string" && groups.some((g) => g.id === x.group)) : [];
  return { groups, spends };
}
