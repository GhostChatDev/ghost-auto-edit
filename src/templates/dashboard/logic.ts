import { addDays, toDate, weekOf } from "#src/lib/dates.ts";

// Numbers with a day and a group, and what they add up to. Amounts are kept in hundredths, so sums are exact.
export type Row = { id: string; day: string; what: string; group: string; amount: number };
export type State = { unit: string; rows: Row[] };
export type Period = "30" | "90" | "365";
export const between = (rows: Row[], from: string, to: string) => rows.filter((r) => r.day >= from && r.day <= to);
export const sum = (rows: Row[]) => rows.reduce((a, r) => a + r.amount, 0);
export const say = (n: number, unit: string) => { const t = (Math.abs(n) / 100).toLocaleString("en", { minimumFractionDigits: n % 100 ? 2 : 0, maximumFractionDigits: 2 }); return `${n < 0 ? "-" : ""}${/^[€$£]$/.test(unit) ? unit + t : `${t}${unit ? ` ${unit}` : ""}`}`; };
// This period, and the same number of days before it to compare with.
export function overview(rows: Row[], period: Period, today: string) {
  const n = Number(period), from = addDays(today, 1 - n), now = between(rows, from, today), before = between(rows, addDays(from, -n), addDays(from, -1));
  const total = sum(now), was = sum(before);
  return { from, now, total, count: now.length, each: now.length ? Math.round(total / now.length) : 0, change: was > 0 ? Math.round(((total - was) / was) * 100) : null };
}
// One point for each day, week or month, also when nothing happened then: a gap is a zero, not a missing point.
export function line(rows: Row[], period: Period, today: string): { day: string; amount: number }[] {
  const from = addDays(today, 1 - Number(period)), key = (d: string) => (period === "30" ? d : period === "90" ? weekOf(d)[0] : `${d.slice(0, 7)}-01`);
  const at = new Map<string, number>();
  for (let d = from; d <= today; d = addDays(d, 1)) at.set(key(d), at.get(key(d)) ?? 0);
  for (const r of between(rows, from, today)) at.set(key(r.day), at.get(key(r.day))! + r.amount);
  return [...at].map(([day, amount]) => ({ day, amount }));
}
export function groups(rows: Row[], most = 6): { name: string; amount: number }[] {
  const m = new Map<string, number>();
  for (const r of rows) m.set(r.group || "Other", (m.get(r.group || "Other") ?? 0) + r.amount);
  const all = [...m].map(([name, amount]) => ({ name, amount })).sort((a, b) => b.amount - a.amount);
  if (all.length <= most) return all;
  const rest = all.filter((g, i) => i >= most - 1 || g.name === "Other");
  return [...all.filter((g) => !rest.includes(g)), { name: "Other", amount: rest.reduce((a, g) => a + g.amount, 0) }];
}
// "1,234.50", "1.234,50", "€12", "-3": the last of . and , is the decimal sign when one or two digits follow it.
export function amountOf(t: string): number | null {
  const s = t.replace(/[^\d.,-]/g, ""), m = s.match(/^(-?)([\d.,]*?)(?:[.,](\d{1,2}))?$/);
  if (!m || !/\d/.test(s)) return null;
  const whole = m[2].replace(/[.,]/g, "");
  return whole.length > 12 ? null : (m[1] ? -1 : 1) * (Number(whole || "0") * 100 + Number((m[3] ?? "").padEnd(2, "0")));
}
export function dayFrom(t: string): string | null {
  const s = t.trim(), iso = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/), eu = s.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/);
  const [y, m, d] = iso ? [iso[1], iso[2], iso[3]] : eu ? [eu[3], eu[2], eu[1]] : ["", "", ""];
  const out = `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`, real = y ? toDate(out) : null;
  return real && real.getMonth() + 1 === Number(m) && real.getDate() === Number(d) ? out : null;
}
function cells(text: string): string[][] {
  const head = text.slice(0, text.indexOf("\n") + 1 || undefined), mark = [";", "\t", ","].sort((a, b) => head.split(b).length - head.split(a).length)[0];
  const out: string[][] = [[""]];
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i], row = out[out.length - 1];
    if (c === '"') { if (quoted && text[i + 1] === '"') (row[row.length - 1] += '"', i++); else quoted = !quoted; }
    else if (c === mark && !quoted) row.push("");
    else if (c === "\n" && !quoted) out.push([""]);
    else if (c !== "\r" || quoted) row[row.length - 1] += c;
  }
  return out.filter((r) => r.some((x) => x.trim()));
}
// Reads a spreadsheet saved as CSV. The first line names the columns: day (or date), amount, and if you like what and group.
export function readCsv(text: string, id: (n: number) => string): { rows: Row[]; bad: number[]; error?: string } {
  const [head = [], ...body] = cells(text.replace(/^\uFEFF/, "")), names = head.map((h) => h.trim().toLowerCase());
  const col = (...xs: string[]) => names.findIndex((n) => xs.includes(n));
  const d = col("day", "date"), a = col("amount", "total", "price", "value"), w = col("what", "name", "description", "item"), g = col("group", "category", "type");
  if (d < 0 || a < 0) return { rows: [], bad: [], error: "The first line must name the columns, with at least “day” and “amount”." };
  const rows: Row[] = [], bad: number[] = [];
  body.forEach((c, i) => {
    const day = dayFrom(c[d] ?? ""), amount = amountOf(c[a] ?? "");
    if (!day || amount === null) bad.push(i + 2);
    else rows.push({ id: id(i), day, amount, what: (c[w] ?? "").trim().slice(0, 120), group: (c[g] ?? "").trim().slice(0, 40) });
  });
  return { rows, bad };
}
export function revive(raw: unknown): State {
  const v = (raw && typeof raw === "object" ? raw : {}) as Partial<State>;
  return { unit: typeof v.unit === "string" ? v.unit.slice(0, 12) : "€", rows: (Array.isArray(v.rows) ? v.rows : []).filter((r) => r && typeof r.id === "string" && dayFrom(String(r.day)) === r.day && Number.isInteger(r.amount)).map((r) => ({ id: r.id, day: r.day, amount: r.amount, what: String(r.what ?? ""), group: String(r.group ?? "") })) };
}
// Sample numbers to look at, the same every time.
export const examples = (today: string): Row[] => Array.from({ length: 220 }, (_, i) => { const g = (i * 7) % 10, kind = g < 4 ? 0 : g < 7 ? 1 : g < 9 ? 2 : 3; return { id: `sample-${i}`, day: addDays(today, -Math.floor((i * i) / 180) - (i % 3)), what: ["Lamp", "Cup", "Vase", "Repair"][kind], group: ["Lights", "Kitchen", "Living room", "Service"][kind], amount: [8900, 2200, 4600, 3500][kind] + ((i * 37) % 9) * 100 }; });
