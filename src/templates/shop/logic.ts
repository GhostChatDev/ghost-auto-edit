// The basket's rules, with no screen code. Money is kept in cents, so sums are always exact.
export type Product = { id: string; name: string; cents: number };
export type Basket = Record<string, number>;
export const MOST = 9;

export const put = (b: Basket, id: string, n: number): Basket => {
  const { [id]: _, ...rest } = b;
  return n > 0 ? { ...rest, [id]: Math.min(MOST, Math.floor(n)) } : rest;
};
export const count = (b: Basket) => Object.values(b).reduce((a, n) => a + n, 0);
export const lines = (b: Basket, all: Product[]) => all.filter((p) => b[p.id]).map((p) => ({ ...p, n: b[p.id], sum: p.cents * b[p.id] }));
export const total = (b: Basket, all: Product[]) => lines(b, all).reduce((a, l) => a + l.sum, 0);
export const money = (cents: number) => `€${(cents / 100).toFixed(2)}`;
export const revive = (raw: unknown): Basket => (raw && typeof raw === "object" && !Array.isArray(raw) ? Object.fromEntries(Object.entries(raw).filter(([, n]) => Number.isInteger(n) && (n as number) > 0 && (n as number) <= MOST)) as Basket : {});
export const order = (to: string, b: Basket, all: Product[]) => `mailto:${to}?subject=${encodeURIComponent("Order")}&body=${encodeURIComponent(`${lines(b, all).map((l) => `${l.n} x ${l.name}: ${money(l.sum)}`).join("\n")}\n\nTotal: ${money(total(b, all))}\n\nSend it to:\n`)}`;
