import { merge, same } from "./merge.ts";

// Keeps one saved thing the same on the device and in the account. The device always works on its own copy.
export type Saves = {
  get(app: string): Promise<{ data: unknown; rev: number } | null>;
  add(app: string, data: unknown): Promise<boolean>; // false: another device was first
  set(app: string, data: unknown, rev: number): Promise<boolean>; // false: it changed since `rev`
};
export type Box = Pick<Storage, "getItem" | "setItem" | "removeItem">;
type Meta = { owner: string; base?: unknown }; // whose it is, and what the device and the account had last time
export const metaKey = (key: string) => `${key}:account`;

export function parse(s: string | null): unknown {
  try {
    return s === null ? null : JSON.parse(s);
  } catch {
    return null;
  }
}

// Someone else signs in on this device: the first person's copy is put aside, never mixed in.
function changePerson(box: Box, key: string, who: string) {
  const old = parse(box.getItem(metaKey(key))) as Meta | null;
  if (!old || old.owner === who) return false;
  box.setItem(`${key}@${old.owner}`, JSON.stringify({ value: parse(box.getItem(key)), meta: old }));
  const kept = parse(box.getItem(`${key}@${who}`)) as { value: unknown; meta: Meta } | null;
  if (kept) {
    box.setItem(key, JSON.stringify(kept.value));
    box.setItem(metaKey(key), JSON.stringify(kept.meta));
    box.removeItem(`${key}@${who}`);
  } else {
    box.removeItem(key);
    box.removeItem(metaKey(key));
  }
  return true;
}

// Gives true when the device's copy changed, so the screen must read it again. Throws when the account can't be reached.
export async function sync({ box, key, who, saves, revive }: { box: Box; key: string; who: string; saves: Saves; revive: (raw: unknown) => unknown }): Promise<boolean> {
  let changed = changePerson(box, key, who);
  for (let n = 0; n < 5; n++) {
    const raw = box.getItem(key), mine = raw === null ? undefined : revive(parse(raw));
    const meta = parse(box.getItem(metaKey(key))) as Meta | null;
    const row = await saves.get(key);
    if (!row && mine === undefined) return box.setItem(metaKey(key), JSON.stringify({ owner: who })), changed; // nothing yet, but this place is theirs now
    const all = !row ? mine : mine === undefined ? row.data : merge(meta?.base, mine, row.data);
    if (!row ? !(await saves.add(key, all)) : !same(all, row.data) && !(await saves.set(key, all, row.rev))) continue; // another device was quicker: again
    // While we waited the person may have changed something. No waiting from here on, so nothing slips in between.
    const base = revive(all), late = box.getItem(key), now = late === null ? undefined : revive(parse(late));
    const next = mine === undefined && now === undefined ? base : revive(merge(mine, now, base));
    if (!same(next, now)) (box.setItem(key, JSON.stringify(next)), (changed = true));
    box.setItem(metaKey(key), JSON.stringify({ owner: who, base } satisfies Meta)); // last: if the device is full, we only merge again
    if (same(next, base)) return changed;
  }
  return changed;
}

// Signing out and leaving nothing behind, or forgetting an account that no longer exists.
export const forget = (box: Box, key: string, andData: boolean) => (box.removeItem(metaKey(key)), andData && box.removeItem(key));
