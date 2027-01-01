import { find } from "#src/lib/find.ts";

export type Home = { id: string; name: string; street: string; area: string; how: "buy" | "rent"; price: number; rooms: number; size: number; text: string; art: "house" | "flat" | "hills"; more: string[] };
export type Look = { words: string; how: string; area: string; rooms: string; order: string };
export const ALL: Look = { words: "", how: "", area: "", rooms: "", order: "" };
export const price = (h: Home) => `€${h.price.toLocaleString("en")}${h.how === "rent" ? " a month" : ""}`;
export function look(homes: readonly Home[], l: Look): Home[] {
  const xs = find(homes, { words: l.words, text: (h) => `${h.name} ${h.street} ${h.area} ${h.text} ${h.more.join(" ")}`, only: { how: l.how, area: l.area } }).filter((h) => h.rooms >= Number(l.rooms || 0));
  // Rents and prices to buy can't be compared, so they stay apart when sorted.
  return l.order ? xs.sort((a, b) => a.how.localeCompare(b.how) || (a.price - b.price) * (l.order === "high" ? -1 : 1)) : xs;
}
