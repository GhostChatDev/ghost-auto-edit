import { useCallback, useRef, useState } from "react";

// State that is kept on this device (localStorage). `revive` turns whatever was saved into good data, or a fresh start.
// `saved` is false when the browser won't keep it (a private window, or storage is full): say so on screen.
export const newId = () => globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;

export function useStored<T>(key: string, revive: (raw: unknown) => T) {
  const read = useRef(() => {
    try {
      return revive(JSON.parse(localStorage.getItem(key) ?? "null"));
    } catch {
      return revive(null);
    }
  }).current;
  const [value, setValue] = useState<T>(read);
  const [saved, setSaved] = useState(true);
  const set = useCallback(
    (next: T) => {
      setValue(next);
      try {
        localStorage.setItem(key, JSON.stringify(next));
        setSaved(true);
      } catch {
        setSaved(false);
      }
    },
    [key],
  );
  const again = useCallback(() => setValue(read()), [read]); // something else changed the saved copy: read it again
  return { value, set, saved, again };
}
// Keeps only the entries that have the shape you expect.
export const listOf = <T,>(raw: unknown, ok: (x: T) => boolean): T[] => (Array.isArray(raw) ? raw.filter((x): x is T => Boolean(x) && typeof x === "object" && ok(x as T)) : []);
