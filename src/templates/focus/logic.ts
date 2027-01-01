// The timer's rules. It remembers when it ends, not how many ticks have passed, so a sleeping phone can't slow it down.
export type Session = { id: string; what: string; minutes: number; day: string };
export type Timer = { kind: "ready"; minutes: number } | { kind: "running"; minutes: number; ends: number } | { kind: "paused"; minutes: number; left: number };
export const start = (t: Timer, now: number): Timer => ({ kind: "running", minutes: t.minutes, ends: now + (t.kind === "paused" ? t.left : t.minutes * 60_000) });
export const left = (t: Timer, now: number) => (t.kind === "running" ? Math.max(0, t.ends - now) : t.kind === "paused" ? t.left : t.minutes * 60_000);
export const pause = (t: Timer, now: number): Timer => (t.kind === "running" ? { kind: "paused", minutes: t.minutes, left: left(t, now) } : t);
export const finished = (t: Timer, now: number) => t.kind === "running" && now >= t.ends;
export const clock = (ms: number) => `${String(Math.floor(Math.ceil(ms / 1000) / 60)).padStart(2, "0")}:${String(Math.ceil(ms / 1000) % 60).padStart(2, "0")}`;
export const minutesOn = (xs: Session[], day: string) => xs.filter((x) => x.day === day).reduce((a, x) => a + x.minutes, 0);
export const spell = (m: number) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ""}`);
export const revive = (raw: unknown): Session[] => (Array.isArray(raw) ? raw.filter((x) => x && typeof x.id === "string" && typeof x.what === "string" && typeof x.day === "string" && x.minutes > 0) : []);
