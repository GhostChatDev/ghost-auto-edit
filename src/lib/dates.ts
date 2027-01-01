// Days as plain text ("2026-05-03") in the person's own time zone, so a day never shifts when it's saved and read back.
export const dayOf = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const today = () => dayOf(new Date());
export const toDate = (day: string) => {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(y, m - 1, d, 12); // noon: a clock change can't move it to another day
};
export const addDays = (day: string, n: number) => {
  const d = toDate(day);
  d.setDate(d.getDate() + n);
  return dayOf(d);
};
// The seven days of the week a day is in, Monday first.
export const weekOf = (day: string) => {
  const start = addDays(day, -((toDate(day).getDay() + 6) % 7));
  return Array.from({ length: 7 }, (_, n) => addDays(start, n));
};
export const show = (day: string, o: Intl.DateTimeFormatOptions = { weekday: "short", day: "numeric", month: "short" }) => toDate(day).toLocaleDateString(undefined, o);
