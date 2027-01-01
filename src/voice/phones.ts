// Words to one row of sounds, each with what the voice needs to know: stress, place in the syllable, pauses after it.
import { isVowel } from "./letters.ts";
import type { Spoken } from "./normal.ts";
import { letter, say } from "./say.ts";

// stress: 2 main, 1 weaker, 0 none. rest: a pause after this sound, in milliseconds (-1: the phrase ends without one).
export type Phone = { p: string; stress: number; word: number; begins: boolean; ends: boolean; onset: boolean; syllable: number; of: number; accent: boolean; rest: number; stop: string };

// Small words, spoken without weight. Some of them also have a shorter form.
const SMALL = new Set("a an the of to and or but for from in on at by with as is are was were be been am it its it's he she we you they i me him her us them my your our their his this that these those than so if then can could will would shall should may might must do does did has have had not no any some there here up out into over under about because when while where who what which how just".split(" "));
const SHORTER: Record<string, string> = { the: "D@", a: "@", an: "@n", and: "@nd", to: "t@", of: "@v", you: "ju", your: "jcr", our: "Ar", are: "Ar", was: "wVz", for: "fcr", from: "frVm", can: "kan" };
const HEAVY = new Set("no not any here up out over about who what how just this these those must under when where".split(" ")); // small, but clear
const ONSETS = new Set("pl pr pj bl br bj tr tw dr dw kl kr kw kj gl gr gw fl fr fj Tr Tw Sr sp st sk sm sn sl sw sf vj mj nj hj spl spr str skr skw spj skj".split(" "));

// A few words are spoken in two ways; the words beside them tell which.
function twoWays(w: string, before: string, after: string): string | null {
  const who = /^(i|we|you|they|to|who|people|can|will|would|still|now|never|always|could|and)$/.test(before);
  if (w === "live" && who && !/^(music|now|video|show|stream|on|from)$/.test(after) || w === "live" && /^(in|here|there|with)$/.test(after)) return "l'Iv";
  if (w === "close" && /^(to|by|enough|friend|friends)$/.test(after)) return "kl'os";
  if (w === "use" && /^(the|of|easy|for|in|good|no|daily|everyday)$/.test(before) && !/^(the|it|our|this|your|a)$/.test(after)) return "j'us";
  if (w === "read" && /^(have|has|had|be|was|i've|you've|already)$/.test(before)) return "r'Ed";
  if (/^(record|present|content|object|project)$/.test(w) && /^(to|we|i|you|they|can|will|us)$/.test(before)) return ({ record: "rIk'crd", present: "prIz'Ent", content: "k@nt'Ent", object: "@bJ'Ekt", project: "pr@J'Ekt" })[w] ?? null;
  return null;
}

type Said = { p: string; stress: number }[];
function soundsOf(w: string, before: string, after: string): Said {
  const small = SMALL.has(w), next = after.startsWith("=") ? letter(after[1]) : after ? say(after) : "", vowelNext = next !== "" && isVowel(next.replace(/[',]/g, "")[0]);
  let s = w[0] === "=" ? letter(w[1]) : twoWays(w, before, after) ?? (after ? SHORTER[w] : undefined) ?? say(w);
  if (vowelNext) s = w === "the" ? "Di" : w === "to" ? "tu" : s;
  s = s.replace(/@r(?![',]*[iIeEaAcoUuVR@YWO])/g, "R"); // dollars ends like bird, not like a and r
  const out: Said = []; let stress = 0;
  for (const c of s) { if (c === "'" || c === ",") { stress = c === "'" ? 2 : 1; continue; } out.push({ p: c, stress: isVowel(c) ? (small && !HEAVY.has(w) ? Math.min(stress, 0) : stress) : 0 }); if (isVowel(c)) stress = 0; }
  return out;
}

export function phones(words: Spoken[]): Phone[] {
  const flat = words.flatMap((w, i) => w.say.map((s, k) => ({ s, i, stop: k === w.say.length - 1 ? w.stop : "" }))), out: Phone[] = [];
  let since = 0; // syllables since the last rest
  for (const [n, { s, i, stop }] of flat.entries()) {
    const before = flat[n - 1]?.s ?? "", after = stop ? "" : flat[n + 1]?.s ?? "", said = soundsOf(s, before, after), heads = said.flatMap((x, k) => (isVowel(x.p) ? [k] : []));
    const start = heads.map((h, k) => { // where each syllable begins: as many consonants as a word may begin with
      if (!k) return 0;
      let from = h; while (from - 1 > heads[k - 1] && (from === h ? said[h - 1].p !== "N" : ONSETS.has(said.slice(from - 1, h).map((x) => x.p).join("")))) from--;
      return from;
    });
    for (const [k, x] of said.entries()) {
      let syl = 0; while (syl + 1 < start.length && k >= start[syl + 1]) syl++;
      const head = heads[syl] ?? 0, last = said[k - 1], next = said[k + 1]; let p = x.p;
      if (p === "l" && k > head) p = "L";
      if (p === "r" && k > head) p = "Q";
      if ((p === "t" || p === "d") && last && next && (isVowel(last.p) || last.p === "r") && isVowel(next.p) && !next.stress && said[k + 2]?.p !== "n") p = "X";
      out.push({ p, stress: said[head]?.stress ?? 0, word: i, begins: k === 0, ends: k === said.length - 1, onset: k < head, syllable: syl, of: Math.max(1, heads.length), accent: said[head]?.stress === 2, rest: 0, stop: "" });
    }
    const end = out[out.length - 1]; if (!end) continue;
    since += heads.length;
    if (stop) { end.rest = stop === "," ? 190 : 380; end.stop = stop; since = 0; }
    else if (since > 8 && flat.length - n > 3 && !SMALL.has(s) && SMALL.has(flat[n + 1].s) && /^(and|or|but|for|from|in|on|at|by|with|when|while|where|who|because|if|so|to|until|before|after)$/.test(flat[n + 1].s)) { end.rest = -1; since = 0; } // a long phrase gets a breath-like break
  }
  return out;
}
