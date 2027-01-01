import { STYLES } from "../catalog/styles.ts";
import { videoOf } from "./outside.ts";
import { isLanguage, missingWords, nameOf, toTranslate, type Lang } from "./languages.ts";
import { PAGES } from "./pages.ts";

export { PAGES };

// A website as plain data: what the studio edits, and what <Built> (built.tsx) draws. It is saved as src/app/site.json.
export type Art = { art: string; src?: string; alt: string };
export type Item = { title: string; price: string; text: string; picture: Art | null; pay?: string };
export type Tone = "plain" | "soft" | "sage" | "main" | "ink";
export type Kind = "hero" | "words" | "prices" | "steps" | "points" | "plans" | "questions" | "gallery" | "goods" | "times" | "strip" | "contact" | "text" | "reviews" | "team" | "logos" | "video" | "map" | "newsletter" | "slides";
export type Section = { id: string; kind: Kind; tone: Tone; layout: string; menu: string; title: string; text: string; button: string; to: string; button2: string; to2: string; picture: Art | null; items: Item[] };
export type Design = { version: 1; id: string; template: string; name: string; description: string; email: string; foot: string; style: string; colour: string | null; sections: Section[]; pages: Extra[]; lang?: string; langs?: Lang[]; own?: Record<string, Record<string, string>> };
// `sections` is the first page. Every other page has its own address (/about/) and a link at the top, at the foot, or nowhere.
export type Extra = { path: string; name: string; description: string; place: "top" | "foot" | "none"; sections: Section[] };

type Part = "title" | "text" | "long" | "place" | "video" | "picture" | "button" | "button2" | "tone" | "layout" | "menu" | "items";
type About = { name: string; hint: string; has: Part[]; item?: { name: string; title: string; price?: string; text?: string; long?: boolean; picture?: boolean; pay?: boolean } };
// What each section is called, which parts it has, and what its list holds. The editor is made from this.
export const KINDS: Record<Kind, About> = {
  hero: { name: "First screen", hint: "What it is, for whom, and one button", has: ["title", "text", "button", "button2", "picture", "layout", "tone"] },
  words: { name: "Words and a picture", hint: "A short story beside a picture", has: ["title", "text", "picture", "button", "tone", "menu"] },
  prices: { name: "Price list", hint: "A menu, prices or opening hours", has: ["title", "text", "items", "tone", "menu"], item: { name: "Line", title: "Name", price: "Price or time", text: "Small note" } },
  steps: { name: "Steps", hint: "How it works, in order", has: ["title", "text", "items", "tone", "menu"], item: { name: "Step", title: "Step", text: "What happens", long: true } },
  points: { name: "Reasons", hint: "What it does, one line each", has: ["title", "text", "items", "tone", "menu"], item: { name: "Reason", title: "In a few words", text: "One more sentence", long: true } },
  plans: { name: "Tickets or plans", hint: "Two or three choices with a price", has: ["title", "text", "items", "button", "tone", "menu"], item: { name: "Choice", title: "Name", price: "Price", text: "What you get, one on each line", long: true } },
  questions: { name: "Questions", hint: "Real questions, short answers", has: ["title", "text", "items", "tone", "menu"], item: { name: "Question", title: "Question", text: "Answer", long: true } },
  gallery: { name: "Gallery", hint: "Your work, in pictures", has: ["title", "text", "items", "tone", "menu"], item: { name: "Picture", title: "Name", text: "Small note", picture: true } },
  goods: { name: "Things to buy", hint: "Products with a price; people pay with a card or order by email", has: ["title", "text", "items", "button", "tone", "menu"], item: { name: "Product", title: "Name", price: "Price", text: "One line", picture: true, pay: true } },
  times: { name: "Programme", hint: "What happens when", has: ["title", "text", "items", "tone", "menu"], item: { name: "Time", title: "What", price: "Time", text: "Small note" } },
  strip: { name: "Moving row", hint: "Names or words passing by", has: ["items", "tone"], item: { name: "Word", title: "Word" } },
  text: { name: "Long text", hint: "To read: a story, privacy, terms", has: ["title", "long", "tone", "menu"] },
  reviews: { name: "Reviews", hint: "What real customers said, with their OK", has: ["title", "text", "items", "tone", "menu"], item: { name: "Review", title: "Who said it", price: "Where or when", text: "What they said", long: true } },
  team: { name: "People", hint: "Who visitors will meet", has: ["title", "text", "items", "tone", "menu"], item: { name: "Person", title: "Name", price: "What they do", text: "One line about them", picture: true } },
  logos: { name: "Logos", hint: "Who you really work with, with their OK", has: ["title", "items", "tone"], item: { name: "Logo", title: "Name", picture: true } },
  video: { name: "Video", hint: "Your own file, YouTube or Vimeo. YouTube and Vimeo open on their own site", has: ["title", "text", "video", "picture", "tone", "menu"] },
  map: { name: "Where to find us", hint: "Your address, with a button to the map", has: ["title", "place", "picture", "tone", "menu"] },
  newsletter: { name: "Newsletter", hint: "People leave their email to hear from you", has: ["title", "text", "button", "tone", "menu"] },
  slides: { name: "Photo slider", hint: "Pictures to swipe through", has: ["title", "text", "items", "tone", "menu"], item: { name: "Photo", title: "What it shows", picture: true } },
  contact: { name: "Contact form", hint: "Visitors write to you", has: ["title", "text", "button", "tone", "menu"] },
};
export const TONES: [Tone, string][] = [["plain", "Plain"], ["soft", "Soft"], ["sage", "Calm"], ["main", "Main colour"], ["ink", "Dark"]];
export const LAYOUTS: [string, string][] = [["split", "Side by side"], ["poster", "Over the picture"], ["type", "Big words"], ["under", "Picture below"]];
export const MOST = { sections: 24, items: 40, text: 4000, long: 20000, pages: 20 };

// ---- Always good data -------------------------------------------------------------------------------------------
const text = (v: unknown, most = MOST.text) => (typeof v === "string" ? v.slice(0, most) : "");
const rec = (v: unknown) => (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
// Pictures come from the kit's drawings, from this project (pictures/...), are carried inside the design itself, or
// are public photos added on the admin page (ADMIN.md).
const UPLOADED = /^(https:\/\/[a-z0-9.-]+|http:\/\/(localhost|127\.0\.0\.1)(:\d+)?)\/storage\/v1\/object\/public\/public-photos\/[a-z0-9-]+\.(webp|png|jpg)$/;
export const goodSrc = (s: string) => /^data:image\/(webp|png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(s) || /^pictures\/[a-z0-9-]+\.(webp|png|jpg)$/.test(s) || UPLOADED.test(s);
// The address a browser loads a picture from. `base` is where the website lives.
export const srcOf = (src: string, base: string) => (/^(data:|https?:)/.test(src) ? src : base + src);
export function picture(v: unknown): Art | null {
  const o = rec(v), src = typeof o.src === "string" && goodSrc(o.src) ? o.src : undefined;
  if (!src && typeof o.art !== "string") return null;
  return { art: text(o.art, 20), ...(src ? { src } : {}), alt: text(o.alt, 200) };
}
// Where a button may go: a place on the page, a web address, an email or a phone number. Never a script.
export function goodLink(to: string): string {
  const t = to.trim();
  if (/^\/([a-z0-9-]+\/)?$/.test(t)) return t; // a page of this website
  if (/^#[a-z0-9-]+$/i.test(t) || /^(https?:\/\/|mailto:|tel:)\S+$/i.test(t)) return t;
  if (/^[^\s@/:]+@[^\s@/:]+\.[a-z]{2,}$/i.test(t)) return `mailto:${t}`;
  if (/^\+?[\d\s()-]{5,}$/.test(t)) return `tel:${t.replace(/[^\d+]/g, "")}`;
  if (/^[a-z0-9-]+(\.[a-z0-9-]+)+(\/\S*)?$/i.test(t)) return `https://${t}`;
  return "";
}
export const item = (v: unknown = {}): Item => { const o = rec(v), pay = text(o.pay, 500); return { title: text(o.title), price: text(o.price, 60), text: text(o.text), picture: picture(o.picture), ...(pay ? { pay } : {}) }; };
// Where people pay for one product: a payment link from Stripe or another service. Only a safe web address.
export const goodPay = (to = "") => (/^https:\/\/[^\s/]+\/\S+$/i.test(to.trim()) ? to.trim() : "");
export function section(kind: Kind, id: string, v: unknown = {}): Section {
  const o = rec(v);
  return {
    id, kind, tone: TONES.some(([t]) => t === o.tone) ? (o.tone as Tone) : "plain", layout: LAYOUTS.some(([l]) => l === o.layout) ? String(o.layout) : "split",
    menu: text(o.menu, 40), title: text(o.title), text: text(o.text, KINDS[kind].has.includes("long") ? MOST.long : MOST.text), button: text(o.button, 60), to: text(o.to, 500), button2: text(o.button2, 60), to2: text(o.to2, 500),
    picture: picture(o.picture), items: (Array.isArray(o.items) ? o.items : []).slice(0, MOST.items).map(item),
  };
}
export const goodColour = (v: unknown): string | null => (typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v) ? v.toUpperCase() : null);
// Turns anything (an old file, a broken one) into a design, or null when it isn't one.
export function revive(v: unknown): Design | null {
  const o = rec(v);
  if (o.version !== 1 || !Array.isArray(o.sections)) return null;
  const sections = parts(o.sections), paths: string[] = [];
  const pages = (Array.isArray(o.pages) ? o.pages : []).slice(0, MOST.pages).map(rec).filter((p) => Array.isArray(p.sections)).map((p): Extra => {
    const path = freePath(paths, text(p.path, 40) || text(p.name, 40));
    paths.push(path);
    return { path, name: text(p.name, 40).trim() || "Page", description: text(p.description, 300), place: p.place === "foot" || p.place === "none" ? p.place : "top", sections: parts(p.sections as unknown[]) };
  });
  const lang = isLanguage(o.lang) ? o.lang : undefined, seen = [lang ?? "en", ...paths];
  const langs = (Array.isArray(o.langs) ? o.langs : []).map(rec).flatMap((l): Lang[] => {
    if (!isLanguage(l.code) || seen.includes(l.code)) return [];
    seen.push(l.code);
    const words = Object.entries(rec(l.words)).filter((e): e is [string, string] => typeof e[1] === "string").map(([k, v]) => [k, v.slice(0, MOST.long)]);
    return [{ code: l.code, words: Object.fromEntries(words) }];
  });
  const wordList = (x: unknown) => Object.fromEntries(Object.entries(rec(x)).filter((e): e is [string, string] => typeof e[1] === "string").map(([k, v]) => [k, v.slice(0, MOST.long)]));
  const own = Object.fromEntries(Object.entries(rec(o.own)).filter(([c]) => isLanguage(c)).map(([c, x]) => [c, wordList(x)]));
  return { ...(Object.keys(own).length ? { own } : {}), version: 1, id: text(o.id, 60) || "site", template: text(o.template, 20) || "cafe", name: text(o.name, 80).trim() || "My website", description: text(o.description, 300), email: text(o.email, 120), foot: text(o.foot, 300), style: STYLES.some((s) => s.id === o.style) ? String(o.style) : STYLES[0].id, colour: goodColour(o.colour), sections, pages, ...(lang ? { lang } : {}), ...(langs.length ? { langs } : {}) };
}
function parts(raw: unknown[]): Section[] {
  const seen = new Set<string>();
  return raw.filter((s) => Object.hasOwn(KINDS, String(rec(s).kind))).slice(0, MOST.sections).map((s) => {
    const { kind, id } = rec(s) as { kind: Kind; id: unknown };
    const keep = typeof id === "string" && /^[a-z][a-z0-9-]{0,40}$/.test(id) && id !== "content" && id !== "root" && !seen.has(id) ? id : freeId([...seen], kind);
    seen.add(keep);
    return section(kind, keep, s);
  });
}

// ---- Changes ----------------------------------------------------------------------------------------------------
export function freeId(ids: string[], kind: string) { let n = 1; while (ids.includes(`${kind}-${n}`)) n++; return `${kind}-${n}`; }
export const change = (d: Design, id: string, c: Partial<Section>): Design => ({ ...d, sections: d.sections.map((s) => (s.id === id ? { ...s, ...c } : s)) });
export const drop = <T,>(xs: T[], at: number) => xs.filter((_, n) => n !== at);
export function shift<T>(xs: T[], at: number, by: -1 | 1): T[] {
  const to = at + by;
  if (to < 0 || to >= xs.length) return xs;
  const out = [...xs];
  [out[at], out[to]] = [out[to], out[at]];
  return out;
}
// Puts a new section after another one (or at the end), with words that say what goes there.
export function add(d: Design, kind: Kind, after?: string): Design {
  if (d.sections.length >= MOST.sections) return d;
  const k = KINDS[kind], n = (d.sections.findIndex((s) => s.id === after) + 1) || d.sections.length;
  const some = k.item && kind !== "reviews" && kind !== "logos" ? [1, 2, 3].map((i) => item({ title: `${k.item!.name} ${i}`, price: k.item!.price ? (kind === "times" ? `${17 + i}:00` : "€10") : "", text: k.item!.text ? "Write one line here" : "", picture: k.item!.picture ? { art: ["lamp", "cup", "vase"][i - 1], alt: "" } : null })) : []; // reviews and logos start empty: they must be real
  const s = section(kind, freeId(d.sections.map((x) => x.id), kind), { title: k.has.includes("title") ? k.name : "", text: kind === "words" || kind === "hero" ? "Write two or three sentences here." : kind === "text" ? "## A heading\n\nWrite here. An empty line starts a new paragraph." : kind === "map" ? "[Your street and number]\n[Your town]" : "", button: kind === "contact" ? "Send" : kind === "newsletter" ? "Keep me posted" : kind === "goods" ? "Order by email" : "", picture: k.has.includes("picture") ? { art: "hills", alt: "" } : null, tone: kind === "strip" ? "main" : "plain", items: some });
  return { ...d, sections: [...d.sections.slice(0, n), s, ...d.sections.slice(n)] };
}
export function copy(d: Design, id: string): Design {
  const n = d.sections.findIndex((s) => s.id === id);
  if (n < 0 || d.sections.length >= MOST.sections) return d;
  const s = { ...structuredClone(d.sections[n]), id: freeId(d.sections.map((x) => x.id), d.sections[n].kind), menu: "" };
  return { ...d, sections: [...d.sections.slice(0, n + 1), s, ...d.sections.slice(n + 1)] };
}
// ---- Pages ------------------------------------------------------------------------------------------------------
export const slug = (v: string) => v.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 36);
const TAKEN = ["", "assets", "pictures", "404"]; // folders the finished website uses itself
function freePath(paths: string[], wish: string) { const w = slug(wish) || "page"; let p = TAKEN.includes(w) ? `${w}-page` : w, n = 2; while (paths.includes(p)) p = `${w}-${n++}`; return p; }
const codes = (d: Design) => d.langs?.map((l) => l.code) ?? []; // a language's address is taken
export const pageOf = (d: Design, path: string) => d.pages.find((p) => p.path === path);
// The design as one page sees it, and a change to one page only. "" is the first page. Every rule above works on both.
export const view = (d: Design, path: string): Design => ({ ...d, sections: pageOf(d, path)?.sections ?? d.sections });
export function within(d: Design, path: string, f: (d: Design) => Design): Design {
  const next = f(view(d, path));
  return pageOf(d, path) ? { ...next, sections: d.sections, pages: next.pages.map((p) => (p.path === path ? { ...p, sections: next.sections } : p)) } : next;
}
export function addPage(d: Design, ready: string): { design: Design; path: string } {
  const r = PAGES.find((p) => p.id === ready) ?? PAGES[PAGES.length - 1];
  if (d.pages.length >= MOST.pages) return { design: d, path: "" };
  const name = r.id === "empty" ? "New page" : r.name, path = freePath([...d.pages.map((p) => p.path), ...codes(d)], name);
  const sections = parts(r.sections).map((s) => (KINDS[s.kind].item && s.kind === "team" && !s.items.length ? { ...s, items: [item({ title: "[Name]", price: "[What they do]" })] } : s));
  return { design: { ...d, pages: [...d.pages, { path, name, description: "", place: r.place, sections }] }, path };
}
export function changePage(d: Design, path: string, c: Partial<Extra>): Design {
  const to = c.path === undefined ? path : freePath([...d.pages.filter((p) => p.path !== path).map((p) => p.path), ...codes(d)], c.path);
  const link = (l: string) => (l === `/${path}/` ? `/${to}/` : l), all = (xs: Section[]) => (to === path ? xs : xs.map((s) => ({ ...s, to: link(s.to), to2: link(s.to2) })));
  return { ...d, sections: all(d.sections), pages: d.pages.map((p) => ({ ...p, ...(p.path === path ? { ...c, path: to } : {}), sections: all((p.path === path && c.sections) || p.sections) })) };
}

// What is still missing, in words, before it goes online. Each says which page and section it is about.
export type Missing = { id?: string; page?: string; text: string };
export function missing(d: Design): Missing[] {
  const out: Missing[] = [], every = [d.sections, ...d.pages.map((p) => p.sections)].flat();
  if (every.some((s) => ["contact", "goods", "newsletter"].includes(s.kind)) && (!goodLink(d.email).startsWith("mailto:") || /@example\./.test(d.email))) out.push({ text: "Put your real email in Details: the form writes to it." });
  if (!d.description.trim()) out.push({ text: "Write one line about your website in Details. Search engines show it." });
  for (const page of ["", ...d.pages.map((p) => p.path)]) onePage(d, page, out);
  for (const code of toTranslate(d)) {
    const n = missingWords(d, code).length;
    if (n) out.push({ text: `${n} ${n === 1 ? "word still needs" : "words still need"} translating into ${nameOf(code)}.` });
  }
  return out;
}
function onePage(d: Design, page: string, out: Missing[]) {
  const { sections } = view(d, page), on = pageOf(d, page), at = on ? ` (page ${on.name})` : "";
  const say = (text: string, id?: string) => out.push({ ...(id ? { id } : {}), ...(page ? { page } : {}), text: text + at });
  const goes = (to: string) => Boolean(goodLink(to)) && !/example\./.test(to) && (to.startsWith("#") ? sections.some((s) => `#${s.id}` === to) : !to.startsWith("/") || to === "/" || d.pages.some((p) => `/${p.path}/` === to));
  const tops = sections.filter((s) => s.kind === "hero").length;
  if (tops > 1 || (!tops && sections[0]?.kind !== "text")) say("Use exactly one First screen: it holds the main heading.");
  for (const s of sections) {
    const has = (p: Part) => KINDS[s.kind].has.includes(p), name = s.title || KINDS[s.kind].name;
    for (const [b, to] of [["button", "to"], ["button2", "to2"]] as const)
      if (has(b) && !["contact", "goods", "newsletter"].includes(s.kind) && s[b] && !goes(s[to])) say(`“${s[b]}” in “${name}” doesn't go anywhere yet.`, s.id);
    if (s.picture?.src && has("picture") && !s.picture.alt.trim()) say(`Say what the picture in “${name}” shows, for people who can't see it.`, s.id);
    if (has("title") && !s.title.trim() && s.kind !== "logos") say(`“${KINDS[s.kind].name}” has no heading.`, s.id);
    if (["reviews", "logos"].includes(s.kind) && !s.items.length) say(`“${name}” is empty, so nobody sees it. Add real ones, or remove it.`, s.id);
    for (const i of s.items) if (i.pay && (!goodPay(i.pay) || /stripe\.com\/test_/.test(i.pay))) say(goodPay(i.pay) ? `The payment link of “${i.title}” is a test: nobody pays with it.` : `The payment link of “${i.title}” isn't right. Copy it again from Stripe.`, s.id);
    if (s.kind === "video" && !videoOf(s.to)) say(`“${name}” has no video yet.`, s.id);
    const gap = [s.title, s.text, ...s.items.flatMap((i) => [i.title, i.price, i.text])].join("\n").match(/\[[^\]\n]{2,}\]/);
    if (gap) say(`Fill in ${gap[0].length > 60 ? `${gap[0].slice(0, 57)}...]` : gap[0]} in “${name}”.`, s.id);
  }
}

// ---- Undo -------------------------------------------------------------------------------------------------------
export type Past = { now: Design; back: Design[]; next: Design[]; key: string };
export const begin = (now: Design): Past => ({ now, back: [], next: [], key: "" });
// Typing in one field counts as one step (`key` names the field); everything else is a step of its own.
export const put = (p: Past, now: Design, key = ""): Past => (now === p.now ? p : key && key === p.key ? { ...p, now, next: [] } : { now, back: [...p.back, p.now].slice(-100), next: [], key });
export const undo = (p: Past): Past => (p.back.length ? { now: p.back[p.back.length - 1], back: p.back.slice(0, -1), next: [p.now, ...p.next], key: "" } : p);
export const redo = (p: Past): Past => (p.next.length ? { now: p.next[0], back: [...p.back, p.now], next: p.next.slice(1), key: "" } : p);
