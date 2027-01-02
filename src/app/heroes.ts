import type { Shape } from "#src/edit/frame.ts";
import type { Move } from "#src/edit/moves.ts";
import { isBad, open, type Bad, type Clip } from "#src/edit/open.ts";

// The 3D heroes of Comet Kit. Ready ones come with the app (public/heroes), and the person can bring one they made there.
// A hero is drawn into an ordinary clip, in the film's shape; from then on the editor knows no difference.
export type Ready = { id: string; name: string; moves: [name: string, seconds: number][] };
const at = (file: string) => new URL(`${import.meta.env.BASE_URL}heroes/${file}`, document.baseURI).href;
export const pictureOf = (r: Ready) => at(`${r.id}.webp`);

let known: Promise<Ready[]> | undefined;
// None where the app was put up without them: then only the person's own.
export const heroesHere = (): Promise<Ready[]> => (known ??= (async () => {
  if (!/^https?:/.test(document.baseURI)) return [];
  try { const r = await fetch(at("list.json")), all: unknown = r.ok ? await r.json().catch(() => null) : null; return Array.isArray(all) ? (all as Ready[]) : []; } catch { known = undefined; return []; } // no connection: asked again next time
})());
export async function readyFile(r: Ready): Promise<File> {
  const got = await fetch(at(`${r.id}.glb`)).catch(() => null);
  if (!got?.ok) throw new Error("This hero didn't arrive. Check the connection and try again.");
  return new File([await got.arrayBuffer()], `${r.name}.glb`);
}

const NAMES: Record<string, string> = { idle: "Stand", calm: "Stand calmly", stand: "Stand", hurt: "Get hurt", hit: "Get hit", win: "Win", strike: "Strike", jab: "Quick punch", cross: "Strong punch", slash_back: "Slash back", heavy: "Heavy blow" };
export const moveName = (m: string) => NAMES[m] ?? (m[0].toUpperCase() + m.slice(1)).replaceAll("_", " ");

type Told = { onPart?: (part: number) => void; signal?: AbortSignal };
/** Never throws, but when it is stopped. The 3D part is only loaded now. */
export async function openHero(hero: NonNullable<Clip["hero"]>, id: number, o: Told = {}): Promise<Clip | Bad> {
  const name = hero.file.name.replace(/\.glb$/i, "");
  try {
    const { drawn } = await import("#src/edit/figure.ts"), f = await drawn(hero.file, hero.nth, { shape: hero.shape, moves: hero.moves }, (p) => o.onPart?.(p), o.signal), c = await open(f.file, id);
    return isBad(c) ? { ...c, name } : { ...c, name, hero, about: `3D hero, ${f.told.map((t) => t.name).join(", ")}` };
  } catch (e) { o.signal?.throwIfAborted(); return { id, name, why: (e as Error).message }; }
}

/** The film got another shape: every hero is drawn anew for it, or its head would be cut off. The moves stand where they stood, so the shots stay. */
export async function reshape(clips: Clip[], shape: Shape, o: Told = {}): Promise<void> {
  const old = clips.filter((c) => c.hero && c.hero.shape !== shape);
  for (const [n, c] of old.entries()) {
    const now = await openHero({ ...c.hero!, shape }, c.id, { signal: o.signal, onPart: (p) => o.onPart?.((n + p) / old.length) });
    if (isBad(now)) throw new Error(now.why);
    c.close(); Object.assign(c, now, { item: undefined });
  }
}
export const plays = (moves: Move[]) => moves.filter((m) => m.seconds > 0);
