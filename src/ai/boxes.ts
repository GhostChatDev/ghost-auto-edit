// From the face model's numbers to boxes. It looks at a square of 640 dots through three nets: fine, middle and wide.
// Sums only, no browser.
export const SIDE = 640;
export type Face = { x: number; y: number; w: number; h: number; sure: number };
const SURE = 0.6, SAME = 0.3;

// Blue, green, red, one after the other, as the model learned it. The rest of the square is black.
export function square(rgba: ArrayLike<number>): Float32Array {
  const n = SIDE * SIDE, out = new Float32Array(3 * n);
  for (let i = 0; i < n; i++) { out[i] = rgba[i * 4 + 2]; out[n + i] = rgba[i * 4 + 1]; out[2 * n + i] = rgba[i * 4]; }
  return out;
}
const shared = (a: Face, b: Face) => {
  const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y), both = Math.max(0, w) * Math.max(0, h);
  return both / (a.w * a.h + b.w * b.h - both);
};
// `wide`, `high`: the picture's own size inside the square, in dots.
export function boxes(got: (name: string) => ArrayLike<number>, wide: number, high: number): Face[] {
  const all: Face[] = [];
  for (const step of [8, 16, 32]) {
    const kind = got(`cls_${step}`), there = got(`obj_${step}`), box = got(`bbox_${step}`), across = SIDE / step;
    for (let i = 0; i < across * across; i++) {
      const sure = Math.sqrt(Math.min(1, Math.max(0, kind[i])) * Math.min(1, Math.max(0, there[i])));
      if (sure < SURE) continue;
      const w = Math.exp(box[i * 4 + 2]) * step, h = Math.exp(box[i * 4 + 3]) * step, x = ((i % across) + box[i * 4]) * step - w / 2, y = (Math.floor(i / across) + box[i * 4 + 1]) * step - h / 2;
      const a = Math.max(0, x / wide), b = Math.max(0, y / high);
      all.push({ x: a, y: b, w: Math.min(1, (x + w) / wide) - a, h: Math.min(1, (y + h) / high) - b, sure });
    }
  }
  // Many boxes for one face: the surest stays.
  const out: Face[] = [];
  for (const f of all.sort((a, b) => b.sure - a.sure)) if (f.w > 0 && f.h > 0 && out.every((o) => shared(o, f) < SAME)) out.push(f);
  return out;
}
