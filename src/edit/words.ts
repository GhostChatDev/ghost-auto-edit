// What is said, as captions: single words with their times become short lines that are read at a glance. Sums only.
export type Word = { at: number; to: number; text: string; key?: number }; // key: a strong word, and how strong; it gets a colour
export type Line = { at: number; to: number; words: Word[] };
const MOST = 22, REST = 0.6; // letters in a line, seconds of silence that end one

export function captionLines(words: Word[], end = Infinity): Line[] {
  const out: Line[] = [];
  for (const w of words) {
    const text = w.text.trim(), l = out[out.length - 1], last = l?.words[l.words.length - 1];
    if (!text || w.at >= end) continue;
    const word: Word = { ...(w.key ? { key: w.key } : {}), at: Math.max(0, w.at), to: Math.min(end, Math.max(w.to, w.at + 0.08)), text };
    if (l && last && word.at - last.to < REST && !/[.!?…。！？]$/.test(last.text) && l.words.map((x) => x.text).join(" ").length + text.length < MOST) { l.words.push(word); l.to = word.to; } else out.push({ at: word.at, to: word.to, words: [word] });
  }
  // A line stays until the next one, or a moment longer than it was said.
  return out.map((l, i) => ({ ...l, to: Math.min(out[i + 1]?.at ?? end, l.to + 0.35) }));
}
export const lineAt = (ls: Line[], t: number): Line | undefined => ls.find((l) => t >= l.at && t < l.to);

// A line put right by hand: the same number of words keep their times, else the new ones share the line's time by their length.
export function reword(words: Word[], line: Line, text: string): Word[] {
  const first = line.words[0].at, last = line.words[line.words.length - 1], now = text.trim().split(/\s+/).filter(Boolean), inIt = (w: Word) => w.text.trim() !== "" && w.at >= first - 1e-6 && w.at <= last.at + 1e-6;
  const all = now.reduce((a, w) => a + w.length + 1, 0), long = last.to - first;
  let t = first;
  const fresh = now.length === line.words.length ? now.map((x, i) => ({ ...line.words[i], text: x })) : now.map((x) => { const at = t; t += (long * (x.length + 1)) / all; return { at, to: t, text: x }; });
  const n = words.findIndex(inIt);
  return n < 0 ? words : [...words.slice(0, n).filter((w) => !inIt(w)), ...fresh, ...words.slice(n).filter((w) => !inIt(w))];
}

// The words go with their clips when the shots are changed: each is found again where its moment of the clip is heard now.
type Cut = { fps: number; shots: { item: number; from: number; start: number; frames: number; voice?: { item: number; from: number }; speed?: string }[] };
const heard = (p: Cut) => p.shots.filter((s) => s.voice || !s.speed).map((s) => ({ ...(s.voice ?? { item: s.item, from: s.from }), at: s.start / p.fps, long: s.frames / p.fps }));
export function follow(words: Word[], was: Cut, now: Cut): Word[] {
  const old = heard(was);
  const placed = words.flatMap((w) => { const mid = (w.at + w.to) / 2, s = old.find((x) => mid >= x.at && mid < x.at + x.long); return s ? [{ w, item: s.item, t: s.from + w.at - s.at }] : []; });
  return heard(now).flatMap((s) => placed.filter((p) => { const mid = p.t + (p.w.to - p.w.at) / 2; return p.item === s.item && mid >= s.from && mid < s.from + s.long; }).map((p) => { const at = Math.max(s.at, s.at + p.t - s.from); return { ...p.w, at, to: at + p.w.to - p.w.at }; })).sort((a, b) => a.at - b.at);
}

// Is there anything in the new cut that the old one did not let hear? And of the words heard now, those from such places.
const place = (p: Cut, t: number) => { const s = heard(p).find((x) => t >= x.at && t < x.at + x.long); return s && { item: s.item, t: s.from + t - s.at }; };
const known = (was: Cut, at: { item: number; t: number }) => heard(was).some((s) => s.item === at.item && at.t >= s.from - 0.05 && at.t <= s.from + s.long + 0.05);
export const moreToHear = (was: Cut, now: Cut) => heard(now).some((s) => [0, 0.25, 0.5, 0.75, 1].some((x) => !known(was, { item: s.item, t: s.from + s.long * x })));
export const onlyNew = (words: Word[], was: Cut, now: Cut) => words.filter((w) => { const at = place(now, (w.at + w.to) / 2); return at && !known(was, at); });
