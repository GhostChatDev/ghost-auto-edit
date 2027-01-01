// The week's tasks. A task has a day, or none ("someday").
export type Task = { id: string; text: string; day: string | null; done: boolean };
export const add = (ts: Task[], id: string, text: string, day: string | null): Task[] => (text.trim() ? [...ts, { id, text: text.trim().slice(0, 120), day, done: false }] : ts);
export const move = (ts: Task[], id: string, day: string | null) => ts.map((t) => (t.id === id ? { ...t, day } : t));
export const toggle = (ts: Task[], id: string) => ts.map((t) => (t.id === id ? { ...t, done: !t.done } : t));
export const on = (ts: Task[], day: string | null) => ts.filter((t) => t.day === day).sort((a, b) => Number(a.done) - Number(b.done));
// Not done, and its day has passed: these are brought to today, so nothing disappears into last week.
export const late = (ts: Task[], today: string) => ts.filter((t) => !t.done && t.day !== null && t.day < today);
export const bring = (ts: Task[], today: string) => ts.map((t) => (late([t], today).length ? { ...t, day: today } : t));
export const revive = (raw: unknown): Task[] => (Array.isArray(raw) ? raw.filter((t) => t && typeof t.id === "string" && typeof t.text === "string" && (t.day === null || typeof t.day === "string")).map((t) => ({ id: t.id, text: t.text, day: t.day, done: Boolean(t.done) })) : []);
