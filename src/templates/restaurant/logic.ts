import { addDays, show, toDate } from "#src/lib/dates.ts";
import type { Letter } from "#src/web/letter.ts";

// When you can sit down. Monday first; null is closed. Times are the first and last moment to arrive.
export const OPEN: ([from: string, to: string] | null)[] = [null, null, ["18:00", "21:30"], ["18:00", "21:30"], ["18:00", "22:00"], ["12:00", "22:00"], ["12:00", "20:00"]];
export const MOST = 8, AHEAD = 60; // people at one table; how many days ahead people can ask
export const openOn = (day: string) => OPEN[(toDate(day).getDay() + 6) % 7];
const mins = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
export const times = (day: string): string[] => { const o = openOn(day); return o ? Array.from({ length: (mins(o[1]) - mins(o[0])) / 30 + 1 }, (_, i) => mins(o[0]) + i * 30).map((m) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`) : []; };
export const canAsk = (day: string, today: string) => day > today && day <= addDays(today, AHEAD) && Boolean(openOn(day));
export const nextOpen = (today: string) => { let d = addDays(today, 1); while (!canAsk(d, today)) d = addDays(d, 1); return d; };
export type Ask = { name: string; email: string; day: string; time: string; people: number; note: string };
export const ask = (a: Ask): Letter => ({ name: a.name, email: a.email, message: `Table for ${a.people}, ${show(a.day, { weekday: "long", day: "numeric", month: "long" })} at ${a.time}.${a.note.trim() ? `\n${a.note.trim()}` : ""}` });
