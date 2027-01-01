// A website in more than one language. The main words stay where they are; each other language keeps a list of
// "main words -> its words", so moving sections around loses nothing, and changed words show up as missing again.
import type { Design, Section } from "./design.ts";

export type Lang = { code: string; words: Record<string, string> };
// code, its own name. Add one here to offer it.
export const LANGUAGES: [string, string][] = [["en", "English"], ["es", "Español"], ["fr", "Français"], ["de", "Deutsch"], ["it", "Italiano"], ["pt", "Português"], ["nl", "Nederlands"], ["sv", "Svenska"], ["pl", "Polski"], ["tr", "Türkçe"], ["fil", "Filipino"], ["id", "Bahasa Indonesia"], ["vi", "Tiếng Việt"], ["hi", "हिन्दी"], ["zh", "中文"], ["ja", "日本語"], ["ko", "한국어"], ["ar", "العربية"], ["he", "עברית"], ["fa", "فارسی"], ["ur", "اردو"]];
export const isLanguage = (code: unknown): code is string => LANGUAGES.some(([c]) => c === code);
export const nameOf = (code: string) => LANGUAGES.find(([c]) => c === code)?.[1] ?? code;
export const dirOf = (code: string) => (["ar", "he", "fa", "ur"].includes(code) ? "rtl" : "ltr");
export const mainOf = (d: Design) => d.lang ?? "en";

// Words the website says by itself (forms and buttons). They are translated like your own.
const BUILT_IN = ["Skip to the content", "Language", "Main", "More", "Owner sign in"];
const FORM = ["Your name", "Your email", "Your message", "Sending", "Thank you, it's sent", "We'll answer at", "It didn't send. Try again, or write to", "Your email app should have opened with the message. If it didn't, write to", "Write your name, so we know who to answer.", "Write your full email, like sam@example.com.", "Write a few words about what you need."];
const FOR: Partial<Record<Section["kind"], string[]>> = {
  contact: [...FORM, "Send", "Message"],
  newsletter: ["Your email", "Keep me posted", "Sending", "Thank you. We'll write to", "Only for our news. Write to us and we take you off the list.", "It didn't send. Try again, or write to", "Your email app should have opened. Send that message and you're on the list.", "Write your full email, like sam@example.com.", "Please keep me posted at"],
  plans: ["Choose"], goods: ["Buy", "Order", "I'd like to order", "How many:", "My address:"], video: ["Play the video", "Video", "Opens", "Plays from"], map: ["Open the map"], slides: ["Photos", "Back", "Next"],
};

// Monday first. 1 January 2001 was a Monday.
const days = (code: string, weekday: "long" | "short") => Array.from({ length: 7 }, (_, i) => new Intl.DateTimeFormat(code, { weekday, timeZone: "UTC" }).format(Date.UTC(2001, 0, 1 + i)));
const plain = (s: string) => s.trim().toLowerCase().replace(/\.$/, "");
const capital = (s: string) => s.charAt(0).toLocaleUpperCase() + s.slice(1);
// "Monday" or "Tue – Fri", written in `from`. A short name alone ("Sun") may be another word, so it needs a range.
function day(value: string, code: string, from: string): string | undefined {
  const parts = value.trim().split(/(\s*[–—-]\s*)/);
  if (parts.length !== 1 && parts.length !== 3) return;
  const out = parts.map((part, n) => {
    if (n === 1) return part;
    for (const weekday of parts.length === 1 ? (["long"] as const) : (["long", "short"] as const)) {
      const i = days(from, weekday).map(plain).indexOf(plain(part));
      if (i >= 0) return capital(days(code, weekday)[i]);
    }
  });
  return out.every((p) => p !== undefined) ? out.join("") : undefined;
}

// Reads "€3.50", "17:00" or a day name and writes it the way the language does. Anything else is left as typed.
export function local(value: string, code: string, from = "en"): string {
  const named = code === from ? undefined : day(value, code, from);
  if (named) return named;
  const money = value.trim().match(/^([€$£])\s?(\d+(?:\.\d{1,2})?)$/);
  if (money) {
    const whole = !money[2].includes(".");
    return new Intl.NumberFormat(code, { style: "currency", currency: money[1] === "€" ? "EUR" : money[1] === "$" ? "USD" : "GBP", currencyDisplay: "narrowSymbol", ...(whole ? { minimumFractionDigits: 0, maximumFractionDigits: 0 } : {}) }).format(Number(money[2]));
  }
  const time = value.trim().match(/^([01]?\d|2[0-3]):([0-5]\d)$/);
  if (time) return new Intl.DateTimeFormat(code, { hour: "numeric", minute: "2-digit", timeZone: "UTC" }).format(Date.UTC(2000, 0, 1, Number(time[1]), Number(time[2])));
  return value;
}

// Goes through every word a visitor can read and every link, and returns a copy.
function walk(d: Design, w: (s: string) => string, link: (to: string) => string): Design {
  const sections = (xs: Section[]) => xs.map((s) => ({
    ...s, menu: w(s.menu), title: w(s.title), text: w(s.text), button: w(s.button), button2: w(s.button2), to: link(s.to), to2: link(s.to2),
    picture: s.picture && { ...s.picture, alt: w(s.picture.alt) },
    items: s.items.map((i) => ({ ...i, title: w(i.title), price: w(i.price), text: w(i.text), picture: i.picture && { ...i.picture, alt: w(i.picture.alt) } })),
  }));
  return { ...d, description: w(d.description), foot: w(d.foot), sections: sections(d.sections), pages: d.pages.map((p) => ({ ...p, name: w(p.name), description: w(p.description), sections: sections(p.sections) })) };
}

// Every phrase that needs translating into `code`, once each. Plain numbers, prices and times are written by
// themselves. The main language only needs the website's own words, and English never needs those.
export function wordsOf(d: Design, code: string): string[] {
  const found = new Set<string>();
  const add = (s: string) => { if (/\p{L}/u.test(s)) found.add(s); return s; };
  if (code !== mainOf(d)) walk(d, (s) => (local(s, code, mainOf(d)) === s ? add(s) : s), (to) => to);
  if (code !== "en") {
    BUILT_IN.forEach(add);
    for (const s of [d.sections, ...d.pages.map((p) => p.sections)].flat()) FOR[s.kind]?.forEach(add);
  }
  return [...found];
}
// The words typed for a language. The main language's are kept apart (`own`), for each one that was ever main.
export const wordsIn = (d: Design, code: string): Record<string, string> => (code === mainOf(d) ? d.own?.[code] : d.langs?.find((l) => l.code === code)?.words) ?? {};
// The languages with words to type: the main one when it isn't English, then the added ones.
export const toTranslate = (d: Design): string[] => [...(mainOf(d) === "en" ? [] : [mainOf(d)]), ...(d.langs ?? []).map((l) => l.code)];
export const missingWords = (d: Design, code: string) => {
  const words = wordsIn(d, code);
  return wordsOf(d, code).filter((s) => !words[s]?.trim());
};
// A language with translations typed can't become the main one: they would be lost. Remove it first.
export const canBeMain = (d: Design, code: string) => !d.langs?.some((l) => l.code === code && Object.keys(l.words).length);

// ---- Changes the studio makes ------------------------------------------------------------------------------------
const withLangs = (d: Design, langs: Lang[]): Design => { const { langs: _, ...rest } = d; return langs.length ? { ...rest, langs } : rest; };
export const addLanguage = (d: Design, code: string): Design =>
  !isLanguage(code) || code === mainOf(d) || d.langs?.some((l) => l.code === code) || d.pages.some((p) => p.path === code) ? d : withLangs(d, [...(d.langs ?? []), { code, words: {} }]);
export const removeLanguage = (d: Design, code: string): Design => withLangs(d, (d.langs ?? []).filter((l) => l.code !== code));
export const setMain = (d: Design, code: string): Design => (isLanguage(code) && canBeMain(d, code) ? { ...removeLanguage(d, code), lang: code } : d);
const put = (old: Record<string, string>, word: string, value: string) => {
  const { [word]: _, ...words } = old;
  return value ? { ...words, [word]: value } : words;
};
export const setWord = (d: Design, code: string, word: string, value: string): Design =>
  code === mainOf(d)
    ? { ...d, own: { ...d.own, [code]: put(wordsIn(d, code), word, value) } }
    : withLangs(d, (d.langs ?? []).map((l) => (l.code === code ? { code, words: put(l.words, word, value) } : l)));

// "" is the first page. The main language has no prefix: /about/ and /fr/about/.
export const addressOf = (d: Design, code: string, page: string) => `/${[code === mainOf(d) ? "" : code, page].filter(Boolean).map((x) => `${x}/`).join("")}`;
export function whereIn(d: Design, path: string): { code: string; page: string } {
  const [first = "", ...rest] = path.split("/").filter(Boolean);
  return d.langs?.some((l) => l.code === first) ? { code: first, page: rest.join("/") } : { code: mainOf(d), page: [first, ...rest].filter(Boolean).join("/") };
}
export function translate(d: Design, code: string): Design {
  const words = d.langs?.find((l) => l.code === code)?.words;
  if (!words) return d; // the main language stays exactly as typed
  const w = (s: string) => words[s]?.trim() || local(s, code, mainOf(d));
  return walk(d, w, (to) => (/^\/([a-z0-9-]+\/)?$/.test(to) ? `/${code}${to}` : to));
}
