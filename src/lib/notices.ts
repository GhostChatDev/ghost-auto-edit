// What the bell shows. The app writes a notice itself; nothing comes from outside.
export type Notice = { id: string; title: string; text: string; at: number; read?: boolean };
export type Reminder = { id: string; title: string; text: string; at: number };
export const addNotice = (all: Notice[], n: Notice): Notice[] => (all.some((x) => x.id === n.id) ? all : [n, ...all].sort((a, b) => b.at - a.at).slice(0, 50));
export const readAll = (all: Notice[]) => all.map((n) => ({ ...n, read: true }));
export const unread = (all: Notice[]) => all.filter((n) => !n.read).length;
export const reviveNotices = (raw: unknown): Notice[] => (Array.isArray(raw) ? raw.filter((n) => n && typeof n.id === "string" && typeof n.title === "string" && typeof n.at === "number").map((n) => ({ id: n.id, title: n.title, text: String(n.text ?? ""), at: n.at, read: Boolean(n.read) })) : []);
// Reminders whose time has come. One that was missed by more than two hours is no use any more.
// A phone wants a number for each reminder, the same one every time.
export const numberOf = (id: string) => { let h = 0; for (const c of id) h = (h * 31 + c.codePointAt(0)!) | 0; return h; };
export const due = (all: Reminder[], now: number, done: string[]) => all.filter((r) => r.at <= now && r.at > now - 7_200_000 && !done.includes(r.id));
