// A green or blue screen behind a person: finds its colour and takes it out. Sums on dots, no AI. Tests: tests/edit-two.test.ts
type Dots = Uint8Array | Uint8ClampedArray;
export type Colour = [number, number, number];
// How much more green (or blue) a dot is than anything else.
const more = (d: Dots, i: number, c: 1 | 2) => d[i + c] - Math.max(d[i], d[i + 3 - c]);

// The colour along the top and the upper sides, when one screen colour fills most of it. null: no screen.
export function screenOf(d: Dots, w: number, h: number): Colour | null {
  const rim: number[] = [], deep = Math.max(1, Math.round(h * 0.06)), wide = Math.max(1, Math.round(w * 0.06));
  for (let y = 0; y < h * 0.7; y++) for (let x = 0; x < w; x++) if (y < deep || x < wide || x >= w - wide) rim.push((y * w + x) * 4);
  for (const c of [1, 2] as const) {
    const on = rim.filter((i) => more(d, i, c) > 38 && more(d, i, c) > d[i + c] * 0.38);
    if (on.length < rim.length * 0.5) continue;
    const mid = (k: number) => on.map((i) => d[i + k]).sort((a, b) => a - b)[on.length >> 1];
    return [mid(0), mid(1), mid(2)];
  }
  return null;
}
// Of several pictures of a clip: it has a screen when most of them have one.
export function screenIn(all: (Colour | null)[]): Colour | undefined {
  const on = all.filter((c) => c !== null);
  if (!on.length || on.length * 2 < all.length) return;
  const mid = (k: number) => on.map((c) => c[k]).sort((a, b) => a - b)[on.length >> 1];
  return [mid(0), mid(1), mid(2)];
}

const FROM = 0.14, TO = 0.5; // this share of the screen's own colour: still the person; all screen
// Takes the screen out of the dots, in place. Edges become half clear and lose the green that shone on them; creases and
// shadows on the screen go too, because only how green a dot is counts, not how light.
export function cutOut(d: Dots, key: Colour) {
  const c = key[1] >= key[2] ? 1 : 2, o = 3 - c, full = Math.max(1, key[c] - Math.max(key[0], key[o]));
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i], b = d[i + o], top = r > b ? r : b, much = d[i + c] - top;
    if (much <= 0) continue;
    const share = much / full;
    if (share >= TO) { d[i + 3] = 0; continue; }
    if (share > FROM) {
      const k = (share - FROM) / (TO - FROM), gone = k * k * (3 - 2 * k), a = 1 - gone;
      d[i + 3] = Math.round(255 * a);
    }
    // No green shine on skin and hair, and no dark line round them: what the screen gave to an edge is taken out of it again.
    const s = share * Math.min(1, share / FROM), back = (v: number, k: number) => (v - s * k) / (1 - s), r2 = back(r, key[0]), b2 = back(b, key[o]);
    d[i] = r2; d[i + o] = b2; d[i + c] = Math.min(Math.max(r2, b2), Math.max(top, back(d[i + c], key[c])));
  }
}
