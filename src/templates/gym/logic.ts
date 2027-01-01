// The week's classes. Day 0 is Monday.
export type Lesson = { day: number; time: string; minutes: number; name: string; kind: string; who: string };
export const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
export const week = (all: readonly Lesson[], kind: string) => DAYS.map((name, day) => ({ name, lessons: all.filter((l) => l.day === day && (!kind || l.kind === kind)).sort((a, b) => a.time.localeCompare(b.time)) })).filter((d) => d.lessons.length);
// The next class from this moment on, also when that is next week.
export function next(all: readonly Lesson[], day: number, time: string): Lesson | null {
  const key = (l: Lesson) => ((l.day - day + 7) % 7 || (l.time > time ? 0 : 7)) * 10_000 + Number(l.time.replace(":", ""));
  return [...all].sort((a, b) => key(a) - key(b))[0] ?? null;
}
