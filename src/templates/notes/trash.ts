// Private photos taken off a note are deleted online once Undo has gone. What fails is tried again next time.
import type { Note } from "./logic.ts";

const KEY = "notes:photos-to-remove";
type Box = Pick<Storage, "getItem" | "setItem">;
const read = (box: Box): string[] => {
  try {
    const v: unknown = JSON.parse(box.getItem(KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
};
const write = (box: Box, list: string[]) => {
  try { box.setItem(KEY, JSON.stringify(list)); } catch { /* no room: the file stays until the account is deleted */ }
};

export function bin(box: Box, notes: readonly Note[]) {
  const paths = notes.flatMap((n) => (n.photo && !n.photo.src.startsWith("data:") ? [n.photo.src] : []));
  if (paths.length) write(box, [...new Set([...read(box), ...paths])]);
}
// `me`: only the owner may delete, so other people's (and signed-out) entries wait.
export async function sweep(box: Box, now: () => readonly Note[], remove: (path: string) => Promise<void>, me: string) {
  for (const path of read(box)) {
    if (!path.startsWith(`${me}/`)) continue;
    if (!now().some((n) => n.photo?.src === path)) {
      try { await remove(path); } catch { continue; }
    }
    write(box, read(box).filter((x) => x !== path));
  }
}
