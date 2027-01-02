// "Edit it for me": from what is said, word by word, the whole edit is worked out. Ums, stutters and failed takes go, the
// strong words are found, and from them come the zooms, the title at the start and the cards. Rules and sums, nothing is
// asked anywhere and nothing is made up: every word on the screen was said. Tests: tests/edit-auto.test.ts
import { numberIn, type Card } from "./cards.ts";
import { hum, speech, TICK } from "./hear.ts";
import type { Item, Plan, Span } from "./plan.ts";
import type { Wants } from "./wants.ts";
import { follow, type Word } from "./words.ts";

export const AUTO: Partial<Wants> = { auto: true, style: "talk", seconds: 60, captions: true, clean: true, steady: true, effects: true };
const plain = (t: string) => t.toLowerCase().replace(/[’`]/g, "'").replace(/[^\p{L}\p{N}'$€£₱%]/gu, ""), ends = (t: string) => /[.!?…。！？]["”')]?$/.test(t.trim()), rests = (t: string) => /[.!?…。！？,;:-]["”')]?$/.test(t.trim());
const UM = /^(?:u+h*m+|u+h+|o{2,}h*|e+r+m*|h+m+|a+h+m+|e+h*m+|m+h+m*)$/, TWICE = new Set("very really so no yes bye go ha had that many much far never long blah knock".split(" ")); // said twice on purpose

// The words that stay. A start that is said again goes: "So today I, so today I'll show you". It has to come back whole: "I want to win, I want to learn" stays.
export function kept(words: Word[]): Word[] {
  const all = words.filter((w) => w.text.trim() && !UM.test(plain(w.text))), t = all.map((w) => plain(w.text)), gone = new Set<number>();
  for (let i = 0; i < all.length; i++) {
    if (gone.has(i)) continue;
    for (let n = Math.min(24, Math.floor((all.length - i) / 2)); n >= 1; n--) {
      const j = i + n, same = (k: number) => t[i + k] === t[j + k], cut = (k: number) => t[i + k].length > 1 && t[j + k].startsWith(t[i + k]), pause = all[j].at - all[j - 1].to;
      let good = 0;
      for (let k = 0; k < n; k++) if (same(k) || (k === n - 1 && n > 1 && cut(k))) good++;
      const again = n >= 7 ? good >= n - 1 && same(0) && same(1) : n >= 3 ? good === n && (pause > 0.12 || !ends(all[j - 1].text)) : n === 2 ? good === 2 && !rests(all[j - 1].text) : good === 1 && !TWICE.has(t[i]) && !rests(all[i].text) && /\p{L}/u.test(t[i]);
      if (again) { for (let k = i; k < j; k++) gone.add(k); break; }
    }
  }
  return all.filter((_, i) => !gone.has(i));
}

// Where the clip is used: where a kept word is said, with a little air, cut at the quietest moment nearby and never into a word.
const REST = 0.45, BEFORE = 0.06, AFTER = 0.14;
export function spansOf(words: Word[], stay: Word[], seconds: number, levels: number[] = []): Span[] {
  const out: { a: number; b: number; last: Word }[] = [], all = words.filter((w) => w.text.trim()), still = new Set(stay);
  const quiet = (from: number, to: number, like: number) => { let best = Math.min(to, Math.max(from, like)), low = Infinity; if (levels.length) for (let n = Math.ceil(from / TICK); (n + 0.5) * TICK <= to; n++) { const v = (levels[n] ?? 0) + Math.abs((n + 0.5) * TICK - like) * 0.02; if (v < low) { low = v; best = (n + 0.5) * TICK; } } return best; };
  for (const [i, w] of all.entries()) {
    if (!still.has(w)) continue;
    const l = out[out.length - 1], before = all[i - 1], after = all[i + 1], alone = !l || l.last !== before || w.at - before.to > REST;
    if (alone) out.push({ a: quiet(Math.max(0, before ? Math.min(before.to, w.at) : 0, w.at - 0.3), w.at, w.at - BEFORE), b: 0, last: w });
    const s = out[out.length - 1];
    s.last = w; s.b = quiet(w.to, Math.min(seconds, after ? Math.max(after.at, w.to) : seconds, w.to + 0.4), w.to + AFTER);
  }
  return out.filter((s) => s.b - s.a >= 0.2).map(({ a, b }, i, x): Span => [i ? Math.max(a, x[i - 1].b) : a, b]);
}

// The listener may give two words as one (" only $12."), or a word with its space: each becomes its own, with its share of the time.
export const single = (words: Word[]): Word[] => words.flatMap((w) => { const parts = w.text.trim().split(/\s+/).filter(Boolean), all = parts.join("").length; let n = 0; return parts.map((text) => { const at = w.at + ((w.to - w.at) * n) / all; n += text.length; return { at, to: w.at + ((w.to - w.at) * n) / all, text }; }); });

// How long a word takes to say, roughly: its syllables; a number by its figures.
const takes = (t: string) => { const w = plain(t), n = w.replace(/[^1-9]/g, "").length, money = /[$€£₱%]/.test(w) ? 0.35 : 0; return /\d/.test(w) ? 0.2 + n * 0.25 + money : 0.1 + 0.15 * Math.max(1, (w.match(/[aeiouyáéíóúüàèìòùäöâêîôû]+/g) ?? [w.slice(0, Math.ceil(w.length / 3))]).length) + 0.012 * w.length; };
// Listeners put words beside their sound, stretch them over a pause, or leave an um out of the text. So all words are laid on all
// islands of sound at once, in their order: each island, or a few close together, gets the words that fill it best and are near it. An island no word
// fits, an um or a cough, stays empty, and then it is cut out.
export function onSound(words: Word[], levels: number[], flux: number[] = []): Word[] {
  const zones = speech(levels, { pause: 0.06, shortest: 0.05 }), W = words.length, Z = zones.length;
  if (Z < 2 || !W) return words;
  const hums = zones.map((z) => hum(z, flux)), ums = words.map((w) => UM.test(plain(w.text)));
  const raw = words.map((w) => takes(w.text)), pace = Math.min(1.6, Math.max(0.6, zones.reduce((t, [a, b]) => t + b - a, 0) / raw.reduce((x, y) => x + y, 0))), long = raw.map((x) => x * pace), mid = words.map((w) => (w.at + w.to) / 2);
  const cost = Array.from({ length: Z + 1 }, () => new Float64Array(W + 1).fill(Infinity)), from = Array.from({ length: Z + 1 }, () => new Int32Array(W + 1)), begun = Array.from({ length: Z + 1 }, () => new Int32Array(W + 1));
  cost[0][0] = 0;
  const better = (z: number, j: number, c: number, e: number, i: number) => { if (c < cost[e][j]) { cost[e][j] = c; from[e][j] = i; begun[e][j] = z; } };
  for (let z = 0; z < Z; z++) for (let i = 0; i <= W; i++) {
    const c = cost[z][i], a = zones[z][0];
    if (c === Infinity) continue;
    const gap = z && i ? a - zones[z - 1][1] : 0, torn = i && !rests(words[i - 1].text) ? (gap > 0.35 ? 1 : gap > 0.15 ? 0.35 : 0) : 0; // people rest at a comma or a full stop, not in the middle
    better(z, i, hums[z] ? c : c + 0.25 + Math.min(1, (zones[z][1] - a) * 1.5) + Math.max(0, zones[z][1] - a - 0.6) * 5, z + 1, i);
    for (let e = z; e < Z && (e === z || zones[e][0] - zones[e - 1][1] < 0.16); e++) {
      const b = zones[e][1], d = b - a, odd = hums.slice(z, e + 1).some(Boolean) ? 1.5 : 0; // words on an um: hardly
      for (let j = i, sum = 0, away = 0, run = 0; j < W; j++) {
        if (j > i) run += ends(words[j - 1].text) ? 0.6 : rests(words[j - 1].text) ? 0.25 : 0; // and they don't run on after one
        if (mid[j] < a - 4 && j === i) break;
        away += Math.min(1, Math.max(0, Math.abs(Math.min(b, a + sum + long[j] / 2) - mid[j]) - 0.15)); sum += long[j];
        if (mid[j] > b + 4 || sum > d * 2.5 + 1) break;
        better(z, j + 1, c + 0.15 + ((sum - d) / (0.08 + 0.14 * d)) ** 2 + away * 0.5 + torn + run + (ums[i] && j === i ? 0 : odd), e + 1, i);
      }
    }
  }
  if (cost[Z][W] === Infinity) return words;
  const out = words.map((w) => ({ ...w }));
  for (let z = Z, j = W; z > 0; ) {
    const i = from[z][j], a = zones[begun[z][j]][0], b = zones[z - 1][1], all = long.slice(i, j).reduce((x, y) => x + y, 0);
    // Where the listener was right its times stay; the words between share what is left.
    const like = (n: number) => a + ((b - a) * long.slice(i, n).reduce((x, y) => x + y, 0)) / all, right = (n: number) => words[n].at >= a - 0.1 && words[n].to <= b + 0.1 && Math.abs(words[n].at - like(n)) < 0.25;
    for (let n = i, t = a; n < j; ) {
      if (right(n)) { out[n].at = Math.max(t, words[n].at); t = out[n].to = Math.max(out[n].at + 0.05, Math.min(b, words[n].to)); n++; continue; }
      let m = n;
      while (m < j && !right(m)) m++;
      const end = m < j ? Math.max(t, words[m].at) : b, some = long.slice(n, m).reduce((x, y) => x + y, 0), room = end - t;
      for (; n < m; n++) { const part = (room * long[n]) / some; out[n].at = t; t = out[n].to = t + part; }
    }
    if (j > i) { out[i].at = Math.min(out[i].at, a + 0.05); out[j - 1].to = Math.max(out[j - 1].to, b - 0.05); } // the island belongs to its words, to its edges
    z = begun[z][j]; j = i;
  }
  return out;
}

// How much a word is worth: numbers and prices, words that promise or warn, long words, and those said louder than the rest.
const SMALL = new Set("the a an and or but so if then than of to in on at by for from with as is are was were be been being it its it's this that these those i i'm i'll i've you you're your we we're our they their he she his her my me us them not do does did don't have has had will would can could should just like what when where who how why which there here very really about into out up down over some any all more most much many also because well okay ok yeah hey hi hello going gonna get got let let's know think thing things want today".split(" "));
const POWER = /^(?:free|new|best|worst|never|always|stop|secret|secrets|mistake|mistakes|money|love|hate|easy|easiest|fast|fastest|biggest|only|nobody|everybody|everyone|first|last|warning|wrong|truth|real|finally|instantly|forever|impossible|amazing|crazy|huge|perfect|sale|discount|save|win|lose|dead|danger|dangerous|important|proof|simple|problem|handmade)$/;
export const worth = (w: Word) => { const t = plain(w.text); return /\d/.test(t) ? 3 : POWER.test(t) ? 2.5 : SMALL.has(t) || t.length < 4 ? 0 : Math.min(1.6, 0.4 + t.length * 0.13); };
// loud: how much louder than usual each was said, where that is known. At most one in about five words is marked, and never two side by side.
export function marked(words: Word[], loud: (w: Word) => number = () => 0): Word[] {
  const points = words.map((w) => { const v = worth(w); return v ? v + Math.max(-0.5, Math.min(0.6, loud(w))) : 0; }), on = new Set<number>();
  for (const i of points.map((_, n) => n).sort((a, b) => points[b] - points[a] || a - b)) { if (points[i] < 1.3 || on.size >= Math.max(1, words.length / 5)) break; if (![i - 2, i - 1, i + 1, i + 2].some((n) => on.has(n))) on.add(i); }
  return words.map((w, i) => (on.has(i) ? { ...w, key: points[i] } : w));
}
// The same clips, with only what stays in them, and their words marked.
export function tidy(items: Item[]): Item[] {
  return items.map((i) => {
    if (!i.words?.length) return i;
    const levels = i.levels ?? [], heard = onSound(i.words, levels, i.flux), mean = (w: Word) => { const x = levels.slice(Math.floor(w.at / TICK), Math.ceil(w.to / TICK) + 1); return x.length ? 20 * Math.log10(Math.max(1e-5, Math.max(...x))) : 0; }, stay = kept(heard), usual = stay.reduce((a, w) => a + mean(w), 0) / Math.max(1, stay.length), keys = marked(stay, (w) => (mean(w) - usual) / 6);
    return { ...i, words: keys, speech: spansOf(heard, stay, i.seconds, levels) };
  });
}

// What is heard in this cut: every word where its moment of its clip went.
export function placed(items: Item[], p: Plan): Word[] {
  let at = 0;
  const words: Word[] = [], shots = items.map((i) => { const start = at; words.push(...(i.words ?? []).map((w) => ({ ...w, at: w.at + start / p.fps, to: w.to + start / p.fps }))); const frames = Math.ceil((i.seconds + 1) * p.fps); at += frames; return { item: i.id, from: 0, start, frames }; });
  return follow(words, { fps: p.fps, shots }, p);
}
// A film that had to stop in the middle of a sentence stops after the one before.
export function whole(p: Plan, said: Word[], cut: boolean): Plan {
  const last = said.filter((w) => ends(w.text)).pop();
  if (!cut || !last || last === said[said.length - 1] || last.to < p.seconds * 0.6) return p;
  const frames = Math.min(p.frames, Math.round((last.to + 0.3) * p.fps)), shots = p.shots.filter((s) => frames - s.start >= 6).map((s) => ({ ...s, frames: Math.min(s.frames, frames - s.start) })), l = shots[shots.length - 1];
  return { ...p, shots, frames: l.start + l.frames, seconds: (l.start + l.frames) / p.fps };
}
// The strongest word of a shot pulls the picture closer until its sentence is over. Not in every shot, and never right at a cut.
const APART = 3, LONGEST = 2.4;
export function punched(p: Plan, said: Word[]): Plan {
  let last = -APART;
  return { ...p, shots: p.shots.map((s) => {
    const a = s.start / p.fps, b = a + s.frames / p.fps, w = s.voice || s.speed ? undefined : said.filter((x) => x.key && x.at > a + 0.5 && x.at < b - 0.5 && x.at - last >= APART).sort((x, y) => y.key! - x.key!)[0];
    if (!w) return s;
    const stop = said.find((x) => x.at >= w.at && ends(x.text))?.to ?? b;
    last = w.at;
    return { ...s, punch: [Math.round((w.at - a) * 100) / 100, Math.round((Math.min(b, Math.max(w.at + 1, Math.min(stop + 0.1, w.at + LONGEST))) - a) * 100) / 100] as Span };
  }) };
}

// The title at the start: the strongest short sentence that is really said, a question before all.
const HELLO = /^(?:so|and|but|well|okay|ok|now|hey|hi|hello|guys|everyone|everybody|look|listen|because)[,!.]?\s+/i;
export function hook(said: Word[]): string {
  const list: Word[][] = [[]];
  for (const w of said) { list[list.length - 1].push(w); if (ends(w.text)) list.push([]); }
  const some = list.filter((s) => s.length && ends(s[s.length - 1].text)).flatMap((s, n) => {
    let t = s.map((w) => w.text.trim()).join(" ");
    while (HELLO.test(t)) t = t.replace(HELLO, "");
    const many = t.split(/\s+/).length, ask = /\?$/.test(t);
    return many < 3 || many > 8 || t.length > 48 || /^(?:my name|i'm|i am|welcome|thank|good (?:morning|evening|day)|subscribe|follow)/i.test(t) ? [] : [{ t, v: (ask ? 3 : 0) + s.reduce((a, w) => a + worth(w), 0) / Math.sqrt(many) - n * 0.25 }];
  }).sort((a, b) => b.v - a.v);
  const t = some[0]?.t.replace(/[.,;:]$/, "") ?? "";
  return t && t[0].toLocaleUpperCase() + t.slice(1);
}
// Was this title taken from what is said in these clips? Then another version may take another.
export const ours = (title: string, items: Item[]) => { const t = (s: string) => s.split(/\s+/).map(plain).join(" ").trim(); return Boolean(t(title)) && ` ${t(tidy(items).flatMap((i) => i.words ?? []).map((w) => w.text).join(" "))} `.includes(` ${t(title)} `); };

// A card for a price or a number that is said in these clips: worked out here, so another cut may have others. The person's own cards stay.
const figures = (t = "") => t.replace(/[^\d]/g, "");
export const ownCards = (cards: Card[], items: Item[]): Card[] => { const all = new Set(tidy(items).flatMap((i) => i.words ?? []).map((w) => figures(w.text))); return cards.filter((c) => !((c.kind === "price" || (c.kind === "number" && c.sub !== undefined) || (c.kind === "number" && /%$/.test(c.text ?? ""))) && all.has(figures(c.text)))); };

// Prices and big numbers that are said are shown too, two at most, and not while the title is there.
const COIN: Record<string, string> = { dollar: "$", dollars: "$", bucks: "$", euro: "€", euros: "€", pounds: "£", peso: "₱", pesos: "₱" };
export function said2cards(said: Word[], p: Plan, after: number): Card[] {
  const out: Card[] = [];
  let last = -9;
  for (const [i, w] of said.entries()) {
    const t = w.text.replace(/[.,!?;:]+$/, "").trim(), next = said[i + 1] && !rests(w.text) ? said[i + 1].text.replace(/[^\p{L}\p{N}%]/gu, "") : "", shot = p.shots.findIndex((s) => w.at >= s.start / p.fps && w.at < (s.start + s.frames) / p.fps) + 1;
    if (out.length > 1 || !shot || w.at < after || w.at - last < 5 || !/^[$€£₱]?\d[\d,.]*%?$/.test(t)) continue;
    const coin = /^[$€£₱]/.test(t) ? t : COIN[next.toLowerCase()] ? COIN[next.toLowerCase()] + t : "", part = /%$/.test(t) ? t : /^(?:percent|%)$/i.test(next) ? `${t}%` : "", n = numberIn(t)?.value ?? 0;
    if (!coin && !part && (n < 10 || (n > 1900 && n < 2100) || !next || SMALL.has(next.toLowerCase()))) continue;
    if (out.some((c) => c.shot === shot)) continue;
    out.push(coin ? { kind: "price", shot, text: coin } : part ? { kind: "number", shot, text: part } : { kind: "number", shot, text: t, sub: next });
    last = w.at;
  }
  return out;
}
