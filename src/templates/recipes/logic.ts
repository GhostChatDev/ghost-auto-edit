// Recipes: written as plain lines, scaled for more or fewer people.
export type Recipe = { id: string; name: string; serves: number; things: string[]; steps: string[] };
export const linesOf = (t: string) => t.split("\n").map((l) => l.trim()).filter(Boolean);
const nice = (n: number) => {
  const whole = Math.floor(n + 1e-9), part = n - whole;
  const f = ([[0.25, "¼"], [0.5, "½"], [0.75, "¾"], [1 / 3, "⅓"], [2 / 3, "⅔"]] as const).find(([v]) => Math.abs(part - v) < 0.02);
  return f ? `${whole || ""}${f[1]}` : String(Math.round(n * 10) / 10);
};
// "200 g flour" for 4, cooked for 6, is "300 g flour". A line without a number at the start stays as it is.
export function scale(line: string, from: number, to: number): string {
  const m = line.match(/^(?:(\d+)\s+)?(\d+)\/(\d+)|^(\d+(?:[.,]\d+)?)/);
  if (!m || from === to) return line;
  const n = m[3] ? Number(m[1] ?? 0) + Number(m[2]) / Number(m[3]) : Number(m[4].replace(",", "."));
  return Number.isFinite(n) ? nice((n * to) / from) + line.slice(m[0].length) : line;
}
export const good = (r: Omit<Recipe, "id">) => Boolean(r.name.trim() && r.things.length && r.steps.length);
export const revive = (raw: unknown): Recipe[] => (Array.isArray(raw) ? raw.filter((r) => r && typeof r.id === "string" && typeof r.name === "string" && r.serves >= 1 && [r.things, r.steps].every((x) => Array.isArray(x) && x.every((y: unknown) => typeof y === "string"))) : []);
