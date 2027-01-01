// Brings two devices together. `base` is what both had last time, so it knows what each one added, changed or removed.
// Things with an id are matched by id. When both changed the same small thing, this device's change stays.
type Obj = Record<string, unknown>;
const isObj = (x: unknown): x is Obj => typeof x === "object" && x !== null && !Array.isArray(x);
const hasId = (x: unknown): x is Obj & { id: string } => isObj(x) && typeof x.id === "string";
// A list of things with ids. One without an id (from a newer version of the app) is carried along untouched.
const isThings = (x: unknown): x is unknown[] => Array.isArray(x) && (!x.length || x.some(hasId));
const isPlain = (x: unknown): x is (string | number)[] => Array.isArray(x) && x.every((y) => typeof y === "string" || typeof y === "number") && new Set(x).size === x.length;

export function same(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((x, i) => same(x, b[i]));
  if (!isObj(a) || !isObj(b)) return false;
  const k = Object.keys(a).filter((x) => a[x] !== undefined), l = Object.keys(b).filter((x) => b[x] !== undefined);
  return k.length === l.length && k.every((x) => x in b && same(a[x], b[x]));
}

export function merge(base: unknown, mine: unknown, theirs: unknown): unknown {
  if (same(mine, theirs) || same(base, theirs)) return mine;
  if (same(base, mine)) return theirs;
  if (isThings(mine) && isThings(theirs)) return byId(Array.isArray(base) ? base : [], mine, theirs);
  if (isPlain(mine) && isPlain(theirs)) {
    const b = new Set(isPlain(base) ? base : []), m = new Set(mine), t = new Set(theirs);
    return [...mine.filter((x) => t.has(x) || !b.has(x)), ...theirs.filter((x) => !m.has(x) && !b.has(x))];
  }
  if (isObj(mine) && isObj(theirs)) {
    const b = isObj(base) ? base : {}, out: Obj = {};
    for (const k of new Set([...Object.keys(mine), ...Object.keys(theirs)])) {
      const v = merge(b[k], mine[k], theirs[k]);
      if (v !== undefined) out[k] = v;
    }
    return out;
  }
  return mine === undefined ? theirs : mine;
}

function byId(base: unknown[], mine: unknown[], theirs: unknown[]) {
  const map = (xs: unknown[]) => new Map(xs.filter(hasId).map((x) => [x.id, x]));
  const b = map(base), m = map(mine), t = map(theirs), out: unknown[] = [];
  const gone = (was: unknown, left: unknown) => was !== undefined && same(was, left); // removed there, untouched here
  for (const x of mine) {
    if (!hasId(x)) out.push(x);
    else if (t.has(x.id)) out.push(merge(b.get(x.id), x, t.get(x.id)));
    else if (!gone(b.get(x.id), x)) out.push(x);
  }
  for (const x of theirs) {
    if (!hasId(x)) out.some((y) => same(x, y)) || out.push(x);
    else if (!m.has(x.id) && !gone(b.get(x.id), x)) out.push(x);
  }
  return out;
}
