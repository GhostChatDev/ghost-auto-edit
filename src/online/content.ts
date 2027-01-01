import { useEffect, useState } from "react";
import { ONLINE, hasAccounts } from "./config.ts";
import { fetchLive } from "./fetch-live.ts";

// The frame on the admin page that shows a draft has this name. Only that frame reads drafts.
export const DRAFT_FRAME = "admin-draft";
export const draftKey = (name: string) => `draft:${name}`;

// What a website shows: what was built into it, then what the admin saved. `name` is "site", "shop" or "blog".
// A template says what can be changed with: export const editable: Editable = { key, built, revive }.
export type Editable = { key: "site" | "shop" | "blog"; built: unknown; revive: (raw: unknown) => unknown };

export function useLive<T>(name: string, built: T, revive: (raw: unknown) => T | null, on = true): T {
  const [live, setLive] = useState<T | null>(null);
  const [check] = useState(() => revive);
  useEffect(() => {
    if (!on) return;
    let gone = false;
    if (window.name === DRAFT_FRAME) {
      const read = () => { try { setLive(check(JSON.parse(sessionStorage.getItem(draftKey(name)) ?? "null"))); } catch { setLive(null); } };
      read();
      addEventListener("storage", read);
      return () => removeEventListener("storage", read);
    }
    if (hasAccounts) void fetchLive(name, check, ONLINE).then((x) => !gone && x !== null && setLive(x));
    return () => { gone = true; };
  }, [name, on, check]);
  return on && live !== null ? live : built;
}
