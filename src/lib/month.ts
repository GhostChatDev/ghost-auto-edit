import { addDays, dayOf, toDate, weekOf } from "./dates.ts";

// The days a month's page shows: whole weeks, Monday first. A month is written "2026-05".
export const monthOf = (day: string) => day.slice(0, 7);
export const moveMonth = (month: string, by: number) => { const d = toDate(`${month}-01`); d.setMonth(d.getMonth() + by); return monthOf(dayOf(d)); };
export function monthDays(month: string): string[] {
  const out: string[] = [], next = moveMonth(month, 1);
  for (let w = weekOf(`${month}-01`); !out.length || monthOf(w[0]) === month; w = weekOf(addDays(w[6], 1))) out.push(...w);
  return monthOf(out[out.length - 7]) === next ? out.slice(0, -7) : out;
}
// Where a key takes you in the calendar, or null when it isn't one of its keys.
export function stepDay(day: string, key: string): string | null {
  const by = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[key];
  if (by) return addDays(day, by);
  if (key === "Home") return weekOf(day)[0];
  if (key === "End") return weekOf(day)[6];
  if (key !== "PageUp" && key !== "PageDown") return null;
  const m = moveMonth(monthOf(day), key === "PageUp" ? -1 : 1), last = addDays(`${moveMonth(m, 1)}-01`, -1);
  return `${m}-${day.slice(8)}` > last ? last : `${m}-${day.slice(8)}`;
}
