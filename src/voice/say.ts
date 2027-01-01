// One word to sounds: the list first, then the word without its ending, then two known words in one, then the rules.
import { bySpelling, isVowel } from "./letters.ts";
import { list } from "./words.ts";

const quiet = (s: string) => s.replace(/'/g, ","); // the second half of a double word has the weaker stress
const silent = (s: string) => s !== "" && "ptkfTsSC".includes(s.slice(-1));
const hiss = (s: string) => "szSZCJ".includes(s.slice(-1));
const withS = (s: string) => s + (hiss(s) ? "Iz" : silent(s) ? "s" : "z");
const withEd = (s: string) => s + (/[td]$/.test(s) ? "Id" : silent(s) ? "t" : "d");

// The word a form was made from: making - make, running - run, tried - try, hoped - hope.
function root(stem: string): string {
  const has = (w: string) => list().has(w);
  if (has(stem)) return stem;
  if (has(`${stem}e`)) return `${stem}e`;
  const twice = /([bdgmnprt])\1$/.test(stem) || /(^|[^aeiou])[aeiou]ll$/.test(stem) && has(stem.slice(0, -1));
  if (twice) return stem.slice(0, -1);
  if (/[^aeiou]i$/.test(stem)) return `${stem.slice(0, -1)}y`;
  if (/([cvuz]|[aeiou]s|[rnl]s|[adr]g|[^aeiou]id|[^aeiou][iu]c|[^aeiou]l|ang|eng|[^e]at|th)$/.test(stem) && !/(ss|zz|[rlwz]l|ou|eat|oat|[eo]at|nth|rth|fth|eeth|oth)$/.test(stem)) return `${stem}e`;
  if (/^[^aeiou]*(qu)?[aeiou][bdgklmnprt]$/.test(stem) || /[^aeiou][aiu][dklmnprt]$/.test(stem) && !/(er|en|on|it|et|el|om|al|an|in)$/.test(stem)) return `${stem}e`;
  return stem;
}
// Endings that leave the stress where it was.
const ENDS: [string, string][] = [["fully", "f@li"], ["ness", "n@s"], ["ment", "m@nt"], ["less", "l@s"], ["ful", "f@l"], ["ship", "S,Ip"], ["ward", "wRd"], ["wise", "w,Yz"], ["able", "@b@l"], ["ly", "li"], ["er", "R"], ["ers", "Rz"], ["est", "Ist"], ["ish", "IS"], ["y", "i"]];
const STARTS: [string, string][] = [["under", ",VndR"], ["over", ",ovR"], ["un", ",Vn"], ["re", "ri"], ["pre", "pri"], ["non", "nAn"], ["mis", "mIs"], ["dis", "dIs"], ["out", "Wt"]];

function form(w: string, deep: number): string | null {
  let m: RegExpExecArray | null;
  if ((m = /^(.{2,})'s?$/.exec(w))) return withS(look(m[1], deep + 1));
  if (/[^s]s$/.test(w) && !/(ous|us|is|[^o]as)$/.test(w) && w.length > 3) {
    const a = w.slice(0, -1);
    if (/ies$/.test(w) && w.length > 4) return withS(look(`${w.slice(0, -3)}y`, deep + 1));
    if (/(s|x|z|ch|sh|o)es$/.test(w) && !list().has(a) && !/(([aeiou]|[rn])(s|ch)|[aiou]z|oe)es$/.test(w) || list().has(w.slice(0, -2)) && !list().has(a)) return withS(look(w.slice(0, -2), deep + 1));
    return withS(look(a, deep + 1));
  }
  if (/[^e]ed$/.test(w) && /[aeiouy].*ed$/.test(w) && w.length > 4) return withEd(look(root(w.slice(0, -2)), deep + 1));
  if ((m = /^(.*[aeiouy].*)ing$/.exec(w)) && m[1].length > 1) return `${look(root(m[1]), deep + 1)}IN`;
  for (const [end, sound] of ENDS) {
    if (!w.endsWith(end) || w.length < end.length + 3) continue;
    const stem = w.slice(0, -end.length), base = /^(er|ers|est|y|ish|able)$/.test(end) ? root(stem) : /[^aeiou]i$/.test(stem) ? `${stem.slice(0, -1)}y` : stem;
    if (!list().has(base)) { if (end === "ly" && /[^aeiou]b$/.test(stem) || !/^(ness|less|ful|fully|ly|ment)$/.test(end) || !/[aeiouy]/.test(stem)) continue; }
    const s = look(base, deep + 1);
    return end === "ly" && s.endsWith("l") ? `${s}i` : s + sound;
  }
  return null;
}
// Two words of the list in one: workshop, sunrise, ghostchat. The longest first half wins.
export function halves(w: string): [string, string] | null {
  for (let i = w.length - 3; i >= 3; i--) { const a = w.slice(0, i), b = w.slice(i); if (list().has(a) && (list().has(b) || /s$/.test(b) && b.length > 4 && list().has(b.slice(0, -1)))) return [a, b]; }
  return null;
}
function look(w: string, deep = 0): string {
  const known = list().get(w); if (known) return known;
  if (deep < 4) {
    const two = halves(w); if (two) return look(two[0], deep + 1) + quiet(look(two[1], deep + 1));
    const f = form(w, deep); if (f) return f;
    for (const [start, sound] of STARTS) { const rest = w.slice(start.length); if (w.startsWith(start) && rest.length > 2 && (list().has(rest) || form(rest, 3) && list().has(rest.replace(/(s|ed|ing|able)$/, "")))) return sound + look(rest, deep + 1); }
  }
  return bySpelling(w);
}
// Letters one by one: TV, mp4, DIY.
const NAMES: Record<string, string> = { a: "'e", b: "b'i", c: "s'i", d: "d'i", e: "'i", f: "'Ef", g: "J'i", h: "'eC", i: "'Y", j: "J'e", k: "k'e", l: "'El", m: "'Em", n: "'En", o: "'o", p: "p'i", q: "kj'u", r: "'Ar", s: "'Es", t: "t'i", u: "j'u", v: "v'i", w: "d'Vb@lj,u", x: "'Eks", y: "w'Y", z: "z'i" };
export const letter = (c: string) => NAMES[c] ?? "";

// Small letters a to z and ' only. Never empty for a word with a letter in it.
export function say(w: string): string {
  const s = look(w);
  if (![...s].some(isVowel)) return [...w].map(letter).join("");
  return s.includes("'") ? s : s.replace(/,/, "'");
}
