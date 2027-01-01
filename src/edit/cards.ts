// Moving cards over the film: who it is, a quote, a price, points, a countdown, a number, a small chart, words one by one.
// Each belongs to a shot and goes along when that shot moves. When each is seen is worked out here; drawing is in draw-cards.ts.
// The kinds come from our own Ghost Video Lab. Tests: tests/edit-cards.test.ts
import type { Plan } from "./plan.ts";

export type CardKind = "words" | "name" | "quote" | "points" | "price" | "count" | "number" | "bars";
// text: the main line. sub: the smaller one (a role, who said it, what it costs, what is counted). items: points, or the bars' names; values: the bars.
export type Card = { kind: CardKind; shot: number; text?: string; sub?: string; items?: string[]; values?: number[]; from?: number; seconds?: number };
export type Placed = { card: Card; at: number; to: number };
export const CARDS: Record<CardKind, { name: string; says: string; text: string; sub?: string; items?: string }> = {
  words: { name: "Words", says: "One after the other, on the beat", text: "Made by hand" },
  name: { name: "Name", says: "Who or what this is, on a strap", text: "Ana Cruz", sub: "Baker" },
  price: { name: "Price", says: "A tag with the price", text: "$12", sub: "Blue mug" },
  quote: { name: "Quote", says: "What somebody said", text: "Best bread in town", sub: "Ben, a customer" },
  points: { name: "Points", says: "Up to four, one by one", text: "Why this bag", items: "Light, Strong, Dry inside" },
  number: { name: "Number", says: "Counts up to it", text: "1,200", sub: "happy customers" },
  count: { name: "Countdown", says: "3, 2, 1", text: "Go" },
  bars: { name: "Bars", says: "A small chart that grows", text: "Orders a day", items: "Mon 3, Tue 5, Wed 9" },
};
export const CARD_KINDS = Object.keys(CARDS) as CardKind[];
export const MOST_CARDS = 12;

export const FIRST = (c: Card) => Math.min(9, Math.max(1, Math.round(c.from ?? 3))); // a countdown's first number
const wordsIn = (c: Card) => [c.text, c.sub, ...(c.items ?? [])].join(" ").split(/\s+/).filter(Boolean).length;
// How long it takes to see it come in and read it once.
export const readTime = (c: Card) => (c.kind === "count" ? FIRST(c) * COUNT + 0.8 : Math.min(7, Math.max(1.6, 0.9 + wordsIn(c) * 0.28 + (c.items?.length ?? 0) * 0.25)));
export const COUNT = 0.7; // seconds for each number of a countdown
const SHORTEST = 1.2;

// "Mon 3, Tue 5" are two bars; "Light, Strong" are two points.
export const split = (t: string) => t.split(/\s*(?:[,;•\n]|\s\|\s)\s*/).map((x) => x.trim()).filter(Boolean);
export function barsOf(t: string): Pick<Card, "items" | "values"> | null {
  const rows = split(t.replace(/(\d),(?=\d{3}\b)/g, "$1")).map((x) => /^(.*?)[\s:=]*(-?\d+(?:\.\d+)?)\s*%?$/.exec(x));
  return rows.length >= 2 && rows.every((m) => m && m[1].trim() && +m[2] >= 0) ? { items: rows.map((m) => m![1].trim()), values: rows.map((m) => +m![2]) } : null;
}
// The number in a text and how it is written: 1,200.50 in thousands, 12,50 with a decimal comma. at: the same writing for another value, as it counts up.
export const numberIn = (t: string): { before: string; value: number; after: string; at: (v: number) => string } | null => {
  const m = /^(\D*?)(\d{1,3}(?:,\d{3})+(?:\.\d+)?(?!\d)|\d+(?:[.,]\d+)?)(.*)$/s.exec(t.trim());
  if (!m) return null;
  const big = /,\d{3}(?!\d)/.test(m[2]) && /^[1-9]/.test(m[2]), plain = big ? m[2].replace(/,/g, "") : m[2].replace(",", "."), places = (plain.split(".")[1] ?? "").length;
  return { before: m[1], value: Number(plain), after: m[3], at: (v) => { const s = big ? v.toLocaleString("en-US", { minimumFractionDigits: places, maximumFractionDigits: places }) : v.toFixed(places); return !big && m[2].includes(",") ? s.replace(".", ",") : s; } };
};

// What is wrong with a card, in words, or nothing.
export function wrongCard(c: Card): string | null {
  const name = CARDS[c.kind].name.toLowerCase();
  if (c.kind === "bars") return !c.values?.length || c.values.length !== c.items?.length ? "The bars need names and numbers, like “Mon 3, Tue 5”." : c.values.length > 6 ? "Six bars are the most." : null;
  if (c.kind === "points") return !c.items?.length ? "The points need words, like “Light, Strong”." : c.items.length > 4 ? "Four points are the most." : null;
  if (c.kind === "number") return numberIn(c.text ?? "") ? null : "The number card needs a number.";
  return c.kind === "count" || c.text?.trim() ? null : `The ${name} card has no words yet.`;
}

// A card without a shot gets one: where such a card usually stands in a film, and no two in the same shot while there is room.
const USUAL: Record<CardKind, number> = { count: 0, name: 0.12, words: 0.3, points: 0.38, bars: 0.42, quote: 0.5, number: 0.5, price: 0.66 };
export function homes(cards: Card[], p: Plan, o: { after?: number; before?: number } = {}): Card[] {
  const from = o.after ?? 0, end = Math.min(p.seconds, o.before ?? Infinity), used = new Set(cards.map((c) => c.shot)), at = (n: number) => p.shots[n].start / p.fps;
  return cards.map((c) => {
    if (c.shot) return c;
    const want = from + (end - from) * USUAL[c.kind], all = p.shots.map((_, n) => n).sort((a, b) => Math.abs(at(a) - want) - Math.abs(at(b) - want)), fits = all.filter((n) => end - Math.max(at(n), from) >= Math.min(readTime(c), (end - from) * 0.4) && p.shots[n].start + p.shots[n].frames > from * p.fps);
    const n = fits.find((x) => !used.has(x + 1)) ?? fits[0] ?? all[0];
    used.add(n + 1);
    return { ...c, shot: n + 1 };
  });
}

// When every card is seen. It starts with its shot, after the title, one at a time, and stays until it can be read.
export function placeCards(cards: Card[], p: Plan, o: { after?: number; before?: number } = {}): { placed: Placed[]; notes: string[] } {
  const notes: string[] = [], placed: Placed[] = [], from = o.after ?? 0, end = Math.min(p.seconds, o.before ?? Infinity);
  for (const c of [...cards].sort((a, b) => a.shot - b.shot)) {
    const s = p.shots[c.shot - 1], what = `${CARDS[c.kind].name} card`, wrong = wrongCard(c);
    if (wrong) { notes.push(wrong); continue; }
    if (!s) { notes.push(`${what}: there is no shot ${c.shot}, so it isn't shown.`); continue; }
    const last = placed[placed.length - 1], start = s.start / p.fps, need = c.seconds ?? Math.max(readTime(c), c.kind === "name" ? 0 : Math.min(s.frames / p.fps, 4));
    // The card before gives way once it could be read; until then this one waits.
    let at = Math.max(start, from);
    if (last && last.to > at) { const enough = last.at + Math.max(SHORTEST, last.card.seconds ?? readTime(last.card)); if (enough <= at) last.to = at; else at = last.to = Math.min(last.to, enough); }
    const room = end - at;
    if (room < Math.min(need, c.kind === "count" ? need : SHORTEST) - 0.01) { notes.push(`${what}: no time is left for it at shot ${c.shot}. Put it on an earlier shot.`); continue; }
    placed.push({ card: c, at, to: Math.min(end, at + need) });
  }
  return { placed, notes };
}
export const cardAt = (l: Placed[], t: number) => l.find((x) => t >= x.at && t < x.to);

// The cards in a film that was cut anew: each goes to the shot that shows the same clip, the nearest in time; else it gets a new home.
// seen: the cards that were in the old cut; one that is new means the new cut with its number.
export function refit(cards: Card[], was: Plan, now: Plan, seen: Card[] = cards): Card[] {
  return cards.map((c) => {
    const s = was.shots[c.shot - 1];
    if (!s || !seen.some((x) => x.kind === c.kind && x.shot === c.shot)) return c;
    const at = s.start / was.frames, same = now.shots.map((x, n) => ({ n, far: Math.abs(x.start / now.frames - at), is: x.item === s.item })).filter((x) => x.is).sort((a, b) => a.far - b.far)[0];
    return { ...c, shot: same ? same.n + 1 : 0 };
  });
}

// The cards after the shots were changed. now: for each old number the new one, 0 when the shot went out. One without a shot gets its home later.
export const moveCards = (cards: Card[], now: (shot: number) => number): Card[] => cards.flatMap((c) => { const shot = c.shot && now(c.shot); if (!c.shot) return [c]; return shot ? [{ ...c, shot }] : []; });
