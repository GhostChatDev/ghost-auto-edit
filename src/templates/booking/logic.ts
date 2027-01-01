import { toDate } from "#src/lib/dates.ts";
import type { Reminder } from "#src/lib/notices.ts";

// The appointment book. Times are minutes after midnight, prices are whole cents.
export type Service = { id: string; name: string; minutes: number; cents: number };
export type Booking = { id: string; who: string; phone: string; service: string; day: string; start: number; minutes: number; note: string };
export type Hours = ([from: number, to: number] | null)[]; // Monday first; null is closed
export type State = { services: Service[]; hours: Hours; bookings: Booking[] };
export const START: State = {
  services: [{ id: "short", name: "Short visit", minutes: 30, cents: 3000 }, { id: "long", name: "Long visit", minutes: 60, cents: 5500 }],
  hours: [...Array.from({ length: 5 }, () => [540, 1020] as [number, number]), [600, 840], null],
  bookings: [],
};
export const clock = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
export const minutesOf = (t: string) => { const m = t.match(/^([01]\d|2[0-3]):([0-5]\d)$/); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };
export const openOn = (s: State, day: string) => s.hours[(toDate(day).getDay() + 6) % 7] ?? null;
export const on = (s: State, day: string) => s.bookings.filter((b) => b.day === day).sort((a, b) => a.start - b.start);
const hits = (b: Booking, start: number, minutes: number) => start < b.start + b.minutes && b.start < start + minutes;
// Every start time that still fits: inside opening hours, not over another booking, and not in the past. `skip` is the one being moved.
export function free(s: State, day: string, minutes: number, now?: { day: string; minute: number }, skip?: string): number[] {
  const open = openOn(s, day), out: number[] = [];
  if (!open || (now && day < now.day)) return out;
  const others = on(s, day).filter((b) => b.id !== skip);
  for (let t = open[0]; t + minutes <= open[1]; t += 15) if (!(now && day === now.day && t <= now.minute) && !others.some((b) => hits(b, t, minutes))) out.push(t);
  return out;
}
// Adds or moves a booking. Gives the same state back when the time isn't free any more, so two people never get one chair.
export function book(s: State, b: Booking): State {
  if (!b.who.trim() || !free(s, b.day, b.minutes, undefined, b.id).includes(b.start)) return s;
  return { ...s, bookings: [...s.bookings.filter((x) => x.id !== b.id), { ...b, who: b.who.trim() }] };
}
export const cancel = (s: State, id: string): State => ({ ...s, bookings: s.bookings.filter((b) => b.id !== id) });
export const at = (b: Booking) => { const d = toDate(b.day); d.setHours(Math.floor(b.start / 60), b.start % 60, 0, 0); return d.getTime(); };
export const reminders = (s: State, now: number): Reminder[] => s.bookings.filter((b) => at(b) > now - 7_200_000).sort((a, b) => at(a) - at(b)).slice(0, 50).map((b) => ({ id: `${b.id}:${b.day}:${b.start}`, title: `${b.who} at ${clock(b.start)}`, text: s.services.find((x) => x.id === b.service)?.name ?? "", at: at(b) - 30 * 60_000 }));
export function revive(raw: unknown): State {
  const v = (raw && typeof raw === "object" ? raw : {}) as Partial<State>;
  const services = (Array.isArray(v.services) ? v.services : []).filter((x) => x && typeof x.id === "string" && typeof x.name === "string" && x.minutes >= 5 && x.minutes <= 720 && Number.isInteger(x.cents));
  const hours = Array.isArray(v.hours) && v.hours.length === 7 ? v.hours.map((h) => (Array.isArray(h) && h[0] >= 0 && h[0] < h[1] && h[1] <= 1440 ? ([h[0], h[1]] as [number, number]) : null)) : START.hours;
  const bookings = (Array.isArray(v.bookings) ? v.bookings : []).filter((b) => b && [b.id, b.who, b.service, b.day].every((x) => typeof x === "string") && Number.isInteger(b.start) && b.minutes > 0).map((b) => ({ ...b, phone: String(b.phone ?? ""), note: String(b.note ?? "") }));
  return { services: services.length ? services : START.services, hours, bookings };
}
