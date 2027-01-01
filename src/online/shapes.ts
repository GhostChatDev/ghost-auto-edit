import { goodSrc, slug } from "../web/design.ts";

// What the admin page saves for a shop and a blog, and what a website accepts back. No screen code.
export type Thing = { id: string; name: string; cents: number; line: string; art: string; src?: string; alt?: string };
export type Post = { id: string; title: string; day: string; art: string; line: string; text: string[]; src?: string; alt?: string };

const rec = (v: unknown) => (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
const text = (v: unknown, most = 4000) => (typeof v === "string" ? v.slice(0, most) : "");
const photo = (o: Record<string, unknown>) => (typeof o.src === "string" && goodSrc(o.src) ? { src: o.src, alt: text(o.alt, 200) } : {});
const own = (ids: string[]) => new Set(ids).size === ids.length;

export function reviveShop(raw: unknown): { things: Thing[] } | null {
  const list = rec(raw).things;
  if (!Array.isArray(list) || list.length > 200) return null;
  const things = list.map(rec).map((o): Thing => ({ id: text(o.id, 60), name: text(o.name, 200), cents: o.cents as number, line: text(o.line, 300), art: text(o.art, 20), ...photo(o) }));
  return things.every((t) => t.id && t.name.trim() && Number.isInteger(t.cents) && t.cents >= 1) && own(things.map((t) => t.id)) ? { things } : null;
}

export function reviveBlog(raw: unknown): { posts: Post[] } | null {
  const list = rec(raw).posts;
  if (!Array.isArray(list) || !list.length || list.length > 500) return null;
  const posts = list.map(rec).map((o): Post => ({ id: text(o.id, 60), title: text(o.title, 200), day: text(o.day, 40), art: text(o.art, 20), line: text(o.line, 300), text: (Array.isArray(o.text) ? o.text : []).slice(0, 400).map((t) => text(t)), ...photo(o) }));
  return posts.every((p) => p.id && p.id === slug(p.id) && p.title.trim()) && own(posts.map((p) => p.id)) ? { posts } : null;
}

// Every picture in saved data is an object with `src` and `alt`.
const pictures = (v: unknown): { src: string; alt?: string }[] =>
  !v || typeof v !== "object" ? [] : [...(typeof (v as { src?: unknown }).src === "string" ? [v as { src: string; alt?: string }] : []), ...Object.values(v).flatMap(pictures)];
export const noWords = (data: unknown) => pictures(data).filter((p) => !p.alt?.trim()).length;

// Sends every new picture (still carried as data:) and gives back a copy of the data with their addresses.
export async function uploadPictures<T>(data: T, send: (src: string) => Promise<string>): Promise<T> {
  const copy = structuredClone(data), sent = new Map<string, string>();
  for (const p of pictures(copy)) {
    if (!p.src.startsWith("data:")) continue;
    const to = sent.get(p.src) ?? (await send(p.src));
    sent.set(p.src, to);
    p.src = to;
  }
  return copy;
}
