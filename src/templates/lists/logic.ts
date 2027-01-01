// The example app's data and every change to it, as plain functions: no screen code here, so each rule is tested
// (tests/lists.test.ts). Replace this file with your own app's data when you build something else.

export type Item = { id: string; text: string; done: boolean; at: number };
export type List = { id: string; name: string; items: Item[]; at: number };
export type State = { version: 1; lists: List[]; open: string | null };

export const MAX_NAME = 60;
export const MAX_ITEM = 200;

const newId = () => (globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`).slice(0, 36);
const clean = (s: string, max: number) => s.replace(/\s+/g, " ").trim().slice(0, max);

export const empty = (): State => ({ version: 1, lists: [], open: null });

// Two lists to look around with.
export function examples(): State {
  let s = empty();
  for (const [name, ...items] of [["Weekend bag", "Rain jacket", "Phone charger", "The good socks", "Tickets"], ["Shopping", "Leeks", "White beans", "Four lemons"]]) {
    s = addList(s, name);
    for (const t of items) s = addItem(s, s.open!, t);
  }
  const l = s.lists[0];
  return toggleItem({ ...s, open: l.id }, l.id, l.items[1].id);
}

export function addList(s: State, name: string, id = newId()): State {
  const n = clean(name, MAX_NAME);
  if (!n) return s;
  return { ...s, lists: [...s.lists, { id, name: n, items: [], at: Date.now() }], open: id };
}

export function renameList(s: State, id: string, name: string): State {
  const n = clean(name, MAX_NAME);
  return n ? { ...s, lists: s.lists.map((l) => (l.id === id ? { ...l, name: n } : l)) } : s;
}

// Removing a list opens the one next to it, so the screen is never left on nothing when there is something.
export function removeList(s: State, id: string): State {
  const i = s.lists.findIndex((l) => l.id === id);
  if (i < 0) return s;
  const lists = s.lists.filter((l) => l.id !== id);
  const open = s.open === id ? (lists[Math.min(i, lists.length - 1)]?.id ?? null) : s.open;
  return { ...s, lists, open };
}

const onList = (s: State, id: string, f: (l: List) => List): State => ({ ...s, lists: s.lists.map((l) => (l.id === id ? f(l) : l)) });

export function addItem(s: State, listId: string, text: string, id = newId()): State {
  const t = clean(text, MAX_ITEM);
  return t ? onList(s, listId, (l) => ({ ...l, items: [...l.items, { id, text: t, done: false, at: Date.now() }] })) : s;
}
export const toggleItem = (s: State, listId: string, id: string): State => onList(s, listId, (l) => ({ ...l, items: l.items.map((x) => (x.id === id ? { ...x, done: !x.done } : x)) }));
export const removeItem = (s: State, listId: string, id: string): State => onList(s, listId, (l) => ({ ...l, items: l.items.filter((x) => x.id !== id) }));
export const clearDone = (s: State, listId: string): State => onList(s, listId, (l) => ({ ...l, items: l.items.filter((x) => !x.done) }));

// To do first, then done; each in the order it was added.
export const sorted = (items: Item[]) => [...items.filter((x) => !x.done), ...items.filter((x) => x.done)];
export const progress = (l: List) => ({ done: l.items.filter((x) => x.done).length, total: l.items.length });

// Search across every list, by words in any order, case and accents ignored.
const fold = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
export function search(s: State, q: string): { list: List; item: Item }[] {
  const words = fold(q).split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  return s.lists.flatMap((list) => list.items.filter((item) => words.every((w) => fold(item.text).includes(w))).map((item) => ({ list, item })));
}

// What was saved, read back safely: anything unreadable or of another shape starts empty instead of breaking the app.
export function revive(raw: unknown): State {
  const v = raw as Partial<State> | null;
  if (!v || v.version !== 1 || !Array.isArray(v.lists)) return empty();
  const lists = v.lists
    .filter((l): l is List => Boolean(l) && typeof l.id === "string" && typeof l.name === "string" && Array.isArray(l.items))
    .map((l) => ({ ...l, items: l.items.filter((x) => x && typeof x.id === "string" && typeof x.text === "string").map((x) => ({ ...x, done: Boolean(x.done) })) }));
  const open = lists.some((l) => l.id === v.open) ? (v.open as string) : (lists[0]?.id ?? null);
  return { version: 1, lists, open };
}
