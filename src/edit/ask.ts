// Reads a sentence about a film and says exactly what it changes: no AI, only words it knows, so the same sentence always
// does the same. What it didn't understand is given back, never guessed. Tests: tests/edit-ask.test.ts
import { barsOf, CARDS, numberIn, split, type Card, type CardKind } from "./cards.ts";
import type { Change } from "./change.ts";
import { LOOKS, type LookId } from "./looks.ts";
import type { Speed } from "./speed.ts";
import type { How, Pair, Place } from "./two.ts";
import { JOINS, STYLES, type Join, type StyleId } from "./styles.ts";
import { AUTO } from "./auto.ts";
import type { ForCards, Wants } from "./wants.ts";

export type Asked = { wants: Partial<Wants>; changes: Change[]; again: boolean; song: boolean; out: number[]; did: string[]; unsure: string[] } & ForCards; // changes: shots by the number they have in the film as it is, whatever else the sentence moves. again: another version; song: another song, the same cut

const NUMBERS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"], ORDER = ["zeroth", "first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth", "ninth", "tenth", "eleventh", "twelfth"];
const seconds = (t: string) => { const m = /^(\d+):(\d+(?:\.\d+)?)$/.exec(t); return m ? Number(m[1]) * 60 + Number(m[2]) : Number(t); };
const N = "#?(\\d+)", T = "(\\d+:\\d+(?:\\.\\d+)?|\\d+(?:\\.\\d+)?) ?(?:s\\b|secs?\\b|seconds?\\b)?", CLIP = "(?:clip|photo|picture|video|image)", SHOT = "(?:shot|scene|cut|part)", OUT = "(?:take out|takeout|remove|delete|drop|cut out|leave out|skip|without|no)";
const STYLE_WORDS: Record<StyleId, string> = {
  talk: "(?:some(?:one|body)|a person|people|he|she|i|i'm|we) (?:is |are |am )?(?:talk|speak)(?:s|ing)?(?: (?:to|into) (?:the )?camera)?|talking(?: head)?(?: (?:style|video))?|talk style|interview|podcast|vlog|testimonial|remove (?:the )?(?:pauses|silences?)|cut (?:out )?(?:the )?(?:pauses|silences?)",
  music: "music video(?: style)?|music style|hype(?: (?:style|edit))?|party|concert",
  promo: "promo(?:tion(?:al)?)?(?: (?:style|video))?|advert(?:isement)?|ad|commercial|sales? video|offer style",
  travel: "travel(?: (?:style|video|vlog))?|trip|holiday|vacation|cinematic",
  family: "family(?: (?:style|video))?|birthday|wedding|memories|baby",
  product: "products?(?: (?:style|video|demo))?|showcase|clean style|unboxing",
};
// Turned down: "no" and "without" reach two words far, "don't", "not", "never" and their like to the end of what is said.
const NO = /\b(?:(?:without|no)(?: [\w'@-]+){0,2}|(?:remove|delete|take (?:out|away)|get rid of|(?:turn|switch) off|too many)(?: [\w'@-]+){0,3}) $/, DONT = /\b(?:not|never|stop|avoid|cannot|dont|\w+n't)\b[^;.!?\n]*$/;
const never = (before: string) => { const part = before.slice(Math.max(0, ...[...before.matchAll(/[;.!?\n]| but | just | only | instead | rather /g)].map((m) => m.index + m[0].length - 1))); return NO.test(part) || DONT.test(part); };
const FILLER = /^(?:make|makes|made|it|its|a|an|the|please|pls|video|film|movie|reel|edit|and|with|for|my|this|these|of|to|in|on|at|i|want|would|like|then|also|be|put|add|use|using|more|very|so|that|is|are|me|can|you|from|all|style|look|looks|give|have|some|bit|little|into|as|clips?|photos?|pictures?|but|now|just|new|sound|by|or|them|there|words?|text|seconds?|long|should|could|would|will|must|let|let's|cut|trim|shorten|change|set|length|keep|last|lasts?|under|than|less|total|our|only|i'd|need|create|edited|one|story|ready|here|there's|everything)$/;

const LOOK_WORDS: Record<Exclude<LookId, "style">, string> = { neon: "neon(?: tubes?| lights?)?", paper: "paper(?:[- ]?cut)?", blueprint: "blueprint", keynote: "keynote", editorial: "magazine|editorial", sports: "sports?(?: bold)?" };
const JOIN_WORDS: Record<Join, string> = { cut: "hard|plain|simple|straight", melt: "melt(?:ing)?|dissolve|cross-?fade|fade|soft", flash: "flash", push: "push|slid(?:e|ing)", wipe: "wipe", circle: "circle|iris", zoom: "zoom", whip: "whip(?:[- ]?pan)?", glow: "light[- ]?leak|glow" };
const spare = (part: string) => part.trim().split(/\s+/).filter((w) => w && !FILLER.test(w.replace(/[^\p{L}\d]/gu, "")) && /[\p{L}\d]/u.test(w)).join(" "); // what nobody has understood
const ONE = "#?\\d+(?!\\d|[:.]\\d| ?-?(?:s|secs?|seconds?|mins?|minutes?)\\b)", LIST = `(${ONE}(?: ?(?:to|-|through|until) ?${ONE})?(?:(?:, ?|,? and |,? ?& ?| )${ONE}(?: ?(?:to|-|through|until) ?${ONE})?)*)`; // 2, 4 and 6 to 8, but not the 15 of "15 seconds"
const THING = "(?:background music|music|captions?|subtitles?|(?:sound )?effects|sfx|whoosh(?:es)?|voice ?-?over|narration|titles?|cards?|confetti)", VERB = "(?:no|without|make|add|use|keep|give|put|start|end|begin|open|close|finish|take|remove|show|with|cut|turn|have|let|name|quote|count ?down|price|don't|do not|never)";
const kindOf = (t: string): CardKind => { const w = t.replace(" ", ""); return (w.startsWith("point") ? "points" : w === "countdown" ? "count" : w.startsWith("bar") || w === "chart" ? "bars" : w === "text" || w === "word" ? "words" : w) as CardKind; };
const listed = (t: string) => [...new Set([...t.matchAll(/(\d+)(?: ?(?:to|-|through|until) ?#?(\d+))?/g)].flatMap(([, a, b]) => Array.from({ length: Math.min(200, Math.max(1, +(b ?? a) - +a + 1)) }, (_, i) => +a + i)))];

// Words that are plainly meant word for word get their quotes: "price $5", "the name Ana", "points: light, strong", "text Sale on shot 3". A capital letter, a sign of money or a colon has to show it.
const BIG = "(?!(?:Shots?|Scene|Clips?|Photos?|Pictures?|Videos?|Reels?|Tik ?[Tt]ok|Instagram|YouTube|Shorts|Facebook|Neon|Paper|Blueprint|Keynote|Magazine|Sports|Music|Captions?|Confetti|No|The|And|With|In|At|On|It|I|Bigger|Smaller|Bold)\\b)\\p{Lu}[\\p{L}\\d'’&%-]*", WORDS = `${BIG}(?: (?!(?:by|from) \\p{Lu}|(?:for )?\\d+ ?-?(?:s|secs?|seconds?|minutes?)\\b|(?:on|in|at|over|to|for|from|during) (?:the |an? |my )?(?:shot|scene|part|clip|photo|start|beginning|end|[Ii]nstagram|[Rr]eels?|[Tt]ik|[Yy]ou[Tt]ube|\\$|\\d)|(?:and|with|then) (?:then |an? |the )?(?:no|add|use|end|start|make|put|show|take|remove|keep|cut|set|music|captions?|subtitles?|confetti|cards?|title|price|name|quote|points|sound|voice|slow|fast|neon|paper|sports|black|warm|bright))(?:[\\p{L}\\d'’&%-]+))*`, MONEY = "[$€£¥₱₹] ?\\d[\\d.,]*\\d|[$€£¥₱₹] ?\\d|\\d[\\d.,]* ?(?:dollars?|bucks|euros?|pounds?|pesos?|usd|eur|php|gbp)\\b", SIGN: Record<string, string> = { d: "$", b: "$", u: "$", e: "€", g: "£" };
const money = (t: string) => { const m = /^(\d[\d.,]*) ?([a-z]+)$/i.exec(t.trim()); return !m ? t.replace(" ", "") : SIGN[m[2][0].toLowerCase()] ?? (/^pound/i.test(m[2]) ? "£" : "") ? `${SIGN[m[2][0].toLowerCase()] ?? "£"}${m[1]}` : t; };
const quoted = (t: string) => t.split(/("[^"]*")/).map((part, i, all) => i % 2 ? part : (i ? part.replace(new RegExp(`^( (?:by|from) )(${WORDS})`, "u"), /\b(?:quote|testimonial|review)\b[^.!?;]*$/i.test(all[i - 2] ?? "") ? '$1"$2"' : "$&") : part)
  .replace(new RegExp(`\\b([Pp]rice(?: tag| card)?(?: (?:in|on|of|at) (?:the )?shot \\d+)?)((?: to| is| of|:)?) (?:only |just )?(${MONEY})`, "gu"), (_, a, by, b) => `${a}${by} "${money(b)}"`)
  .replace(new RegExp(`\\b(?:(?:[Tt]he |[Mm]y |[Oo]ur )?(?:shop|store|brand|business|company|caf[eé]|restaurant|bakery|app|product)(?:'s)? name)(?: is|:)? (${WORDS})`, "gu"), '"$1"')
  .replace(new RegExp(`\\b([Nn]ame(?: tag| card)?)(?: is|:)? (${WORDS})`, "gu"), '$1 "$2"')
  .replace(/\b(?:\d+ )?((?:[Bb]ullet )?[Pp]oints?|[Bb]ullets|[Cc]hecklist): ?(?! ?(?:the )?(?:shots?|scene|clips?|photos?) )([^".!?;\n]+)/g, (_, a, b) => `${a} "${b.trim()}"`)
  .replace(new RegExp(`\\b([Tt]itle|[Tt]ext|[Hh]eadline|[Ww]ords|[Ss]aying|[Ss]ays?|(?:[Ee]nd|[Ss]tart|[Oo]pen) with(?! (?:Slow|Fast|Quick|Calm|Bright|Dark|Warm|Cool|Black|Square|Upright|Wide|My|Our|Their)))(?: is)?:? (${WORDS})`, "gu"), '$1 "$2"')).join("");

export function ask(sentence: string): Asked {
  const a: Asked = { wants: {}, changes: [], again: false, song: false, out: [], gone: [], to: [], set: [], did: [], unsure: [] }, held: string[] = [];
  // What stands in quotes is taken word for word; in the sentence a mark stays in its place.
  let s = quoted(sentence.replace(/[“”„«»]/g, '"')).replace(/[‘’]/g, "'").replace(/"([^"]*)"|(?<=^|[\s:])'([^']{2,}?)'(?=$|[\s.,;!])/g, (_, x, y) => ` @${held.push((x ?? y).trim()) - 1}@ `);
  s = ` ${s.toLowerCase().replace(/[–—]/g, "-").replace(/\s+/g, " ")} `;
  NUMBERS.forEach((w, i) => { s = s.replace(new RegExp(`\\b(${SHOT}|${CLIP}) ${w}\\b`, "g"), `$1 ${i}`).replace(new RegExp(`\\b${w} (seconds?|secs?|minutes?)\\b`, "g"), `${i} $1`); });
  ORDER.forEach((w, i) => { s = s.replace(new RegExp(`(?<!\\d ?-?)\\b(?:the )?${w} (${SHOT}|${CLIP})\\b`, "g"), `$1 ${i}`); });
  const Q = "@(\\d+)@", want = (w: Partial<Wants>, did: string) => { Object.assign(a.wants, w); a.did.push(did); }, op = (c: Change, did: string) => { a.changes.push(c); a.did.push(did); };
  // "Don't", "not" or "never" a few words before: then it is not done. Those words stay in the sentence and are given back as not understood.
  const on = (re: string, job: (m: string[]) => void | false) => { s = s.replace(new RegExp(`(?<![\\w@])(?:${re})(?![\\w@]|'s\\b)`, "g"), (...m) => { const at = m[m.length - 2] as number, all = m[m.length - 1] as string; return never(all.slice(0, at)) || job(m.slice(0, -2).map((x) => x ?? "")) === false ? m[0] : " ; "; }); };
  s = s.replace(/\b(?:don't|do not|dont) forget\b/g, " ");
  // What is not wanted, in all the ways people say it, becomes a plain "no": one for each thing in a list.
  s = s.replace(new RegExp(`\\b(?:no|without|remove|delete|hide|mute|drop|kill|lose|cut out|leave out|skip|disable|get rid of|turn off|switch off|take out|take away|too many|i (?:really )?(?:hate|dislike))((?: (?:all|any|the|those|these|of|my))*) (${THING}(?:(?:, ?|,? (?:and|or|nor) )(?:the |any |no |without )*${THING})*)\\b(?! (?:of|in|on|from) (?:the )?${SHOT})`, "g"), (m, _, list: string) => { const all = list.match(new RegExp(`\\b${THING}\\b`, "g")); return all ? all.map((x) => `no ${x}`).join(" ; ") : m; });
  s = s.replace(new RegExp(`\\b(?:turn |switch |take )?(?:the )?(${THING}) (?:off|out|away|(?:is|are) not (?:needed|wanted)|(?:is|are)n't (?:needed|wanted))\\b`, "g"), "no $1 ");
  s = s.replace(new RegExp(`(?:,| and|,? and then|,? then) (?=${VERB}\\b(?! ?-?\\d))`, "g"), " ; ");
  // "Shot 2 is too long, make it 2 seconds": it is shot 2.
  s = s.replace(new RegExp(`((?:^|[;.!?\\n]) *(?:the )?((?:${SHOT}|${CLIP}) #?\\d+) (?:is|looks|feels|was|has|needs|seems|should)\\b[^;.!?\\n]*?)([,;.!?\\n]+| and) *((?:please |so |can you |could you )*)((?:make|keep|cut|trim|turn|get|hold) )(?:it|this|that)\\b`, "g"), (_m, said: string, which: string, mark: string, please: string, verb: string) => `${/^[;.!?\\n]/.test(said) ? said[0] : " "}${mark} ${please}${verb}${which}`);

  // "On shot 3 add a price": the shot goes behind, where the other sentences have it. "5 second countdown" is where it counts from.
  s = s.replace(new RegExp(`(^ |[;.!?,] ?)(?:and |then )?(?:in|on|at|for|over) (?:the )?${SHOT} ${N},? ((?:please )?(?:add|put|show|write|use)\\b(?:(?!,(?! ?@)| and (?!@)|[;.!?]|\\b${SHOT} #?\\d).)*@\\d+@(?: (?:by|from|for|of) @\\d+@)?)`, "g"), "$1$3 in shot $2");
  s = s.replace(/\b(\d{1,2}) ?-?(?:seconds?|secs?|s) count ?down\b|\bcount ?down(?: of| for)? (\d{1,2}) ?(?:seconds?|secs?|s)\b/g, (_, x, y) => `countdown from ${Math.min(9, +(x ?? y))}`);
  // "Replace the zoom transitions with fade transitions": only the second is wanted.
  s = s.replace(/\b(?:replace|change|swap) (?:the )?[a-z -]{0,24}?(?:transitions?|cuts?|look|style|design) (?:with|to|by|for|into) /g, " ");

  // Moving cards: a kind, its words in quotes, and the shot it belongs to.
  const q = (i: string) => held[+i], cards: Card[] = [], WHERE = `(?: (?:in|on|at|over|with|for|during|to) (?:the )?${SHOT} ${N})?`, Qs = `${Q}(?:(?: ?, ?and| ?,| and|,? &) ${Q})*`;
  const card = (c: Omit<Card, "shot">, at: string) => { cards.push({ ...c, shot: +at || 0 }); a.did.push(`${CARDS[c.kind].name} card: “${[c.text, c.sub, ...(c.items ?? [])].filter(Boolean).join(", ") || c.from}”${at ? `, in shot ${at}` : ""}`); };
  const ADD = "(?:(?:add|put|show|with|use|make|give me|and) )?(?:an? |the )?", AS = "(?: (?:tag|card|strap|label|saying|that says|with|of|for))*:?";
  const OFF = "(?:no|without|remove|delete|take (?:out|away)|get rid of|(?:turn|switch) off|drop|hide|lose|skip)(?: (?:the|any|my|all|that|this|those|these))*", ON = `(?: (?:in|on|at|from|of) (?:the )?${SHOT} ${N})`, KIND = "(name|quote|price|points?|count ?down|number|bars?|chart|words?|text)", gone = (kind: CardKind | undefined, shot: string) => { a.gone.push({ ...(kind ? { kind } : {}), ...(+shot ? { shot: +shot } : {}) }); a.did.push(`No ${kind ? CARDS[kind].name.toLowerCase() : "moving"} card${+shot ? ` in shot ${shot}` : ""}`); };
  on(`${OFF} ${KIND}(?: (?:card|tag|strap|list))?s?(?: ${Q}(?: (?:for|by|from) ${Q})?)?${ON}|${OFF} ${KIND} (?:card|tag|strap|list)s?(?: ${Q}(?: (?:for|by|from) ${Q})?)?|${OFF} (price|quote|name|points|count ?down|chart)s?(?: ${Q}(?: (?:for|by|from) ${Q})?)?`, (m) => gone(kindOf(m[1] || m[5] || m[8]), m[4]));
  on(`${OFF} (?:moving )?cards?${ON}`, (m) => gone(undefined, m[1]));
  on(`(?:move|put|show|bring) (?:the |my )?(name|quote|price|points?|count ?down|number|bars?|chart|words)(?: (?:card|tag|strap|list))? (?:to|in|on|at|into|over) (?:the )?${SHOT} ${N}`, (m) => { const kind = kindOf(m[1]); a.to.push({ kind, shot: +m[2] }); a.did.push(`${CARDS[kind].name} card in shot ${m[2]}`); });
  // Other words on a card: "change the price to …", "the price is …".
  const made = (kind: CardKind, text: string, sub: string): Omit<Card, "shot"> | null => { if (kind === "bars") { const b = barsOf(text); return b && { kind, ...b }; } if (kind === "points") return { kind, items: split(text).slice(0, 4) }; if (kind === "number" && !numberIn(text)) return null; const [, n, r] = (kind === "name" && /^(.*?)(?:\s*[,|]\s*|\s+-\s+)(.+)$/.exec(text)) || ["", text, sub]; return { kind, text: n, ...(r ? { sub: r } : {}) }; };
  on(`(?:(?:change|set|update|make|edit|and) )?(?:the |my )?(name|quote|price|points|number|chart)(?: (?:card|tag|strap|list))?${ON}? (?:(?:text|words) )?(?:to(?: be| say)?|into|is(?: now)?|are|should (?:be|say|read)) ${Q}(?:(?: ?, ?| (?:by|from|for|of) )${Q})?${ON}?`, (m) => { const c = made(kindOf(m[1]), q(m[3]), m[4] ? q(m[4]) : ""), shot = +(m[2] || m[5]) || undefined; if (!c) return false; a.set.push({ card: c, ...(shot ? { shot } : {}) }); a.did.push(`${CARDS[c.kind].name} card: “${[c.text, c.sub, ...(c.items ?? [])].filter(Boolean).join(", ")}”${shot ? `, in shot ${shot}` : ""}`); });
  on(`${ADD}(?:name|lower[- ]third)${AS} ${Q}(?:(?: ?,| -)? ${Q})?${WHERE}`, (m) => { const [, n, r] = /^(.*?)(?:\s*[,|]\s*|\s+-\s+)(.+)$/.exec(q(m[1])) ?? ["", q(m[1]), m[2] ? q(m[2]) : ""]; card({ kind: "name", text: n, ...(r ? { sub: r } : {}) }, m[3]); });
  on(`${ADD}(?:quote|testimonial|review)(?: (?:from|by) (?:an?|the|my|our|one)(?: of (?:my|our))?(?: [a-z]+){1,2}?)?${AS} ${Q}(?: ?,? (?:by|from|-) ${Q})?${WHERE}`, (m) => card({ kind: "quote", text: q(m[1]), ...(m[2] ? { sub: q(m[2]) } : {}) }, m[3]));
  on(`${ADD}price${AS} ${Q}(?: (?:for|of) ${Q})?${WHERE}`, (m) => card({ kind: "price", text: q(m[1]), ...(m[2] ? { sub: q(m[2]) } : {}) }, m[3]));
  on(`${ADD}(?:count ?down)(?: from (\\d)|:? (\\d)(?:[, -]+\\d)+)?(?: (?:to|with|then|and|saying) ${Q})?(?:( at the (?:start|beginning))|${WHERE})`, (m) => card({ kind: "count", from: +(m[1] || m[2]) || 3, ...(m[3] ? { text: q(m[3]) } : {}) }, m[4] ? "1" : m[5]));
  on(`${ADD}(?:number|counter|count up(?: to)?)${AS} ${Q}(?: ?,? ${Q})?${WHERE}`, (m) => { const n = numberIn(q(m[1])); if (!n) return false; const sub = m[2] ? q(m[2]) : n.after.trim().length > 2 ? n.after.trim() : ""; card({ kind: "number", text: sub && !m[2] ? q(m[1]).slice(0, q(m[1]).length - n.after.length).trim() : q(m[1]), ...(sub ? { sub } : {}) }, m[3]); });
  on(`${ADD}(?:bars?|(?:bar )?chart|graph)${AS}(?: ${Q}(?: with)?:?)? ${Q}${WHERE}`, (m) => { const b = barsOf(q(m[2])); if (!b) return false; card({ kind: "bars", ...(m[1] ? { text: q(m[1]) } : {}), ...b }, m[3]); });
  on(`${ADD}(?:points?|bullets?(?: points?)?|check ?list|list)${AS}((?: ${Q} ?:?(?= @))? ${Qs})${WHERE}`, (m) => {
    const all = [...m[1].matchAll(/@(\d+)@/g)].map((x) => q(x[1])), head = all.length > 1 && /^ @\d+@ ?:? @/.test(m[1]) ? all[0] : undefined, rest = head ? all.slice(1) : all, items = rest.length > 1 ? rest : split(rest[0]);
    card({ kind: "points", ...(head ? { text: head } : {}), items: items.slice(0, 4) }, m[m.length - 1]);
    if (items.length > 4) a.unsure.push(`four points are the most: ${items.slice(4).join(", ")}`);
  });
  on(`${SHOT} ${N}:? (?:should |must )?(?:says?|shows?|reads?|with)(?: (?:the|words?|text))* ${Q}`, (m) => card({ kind: "words", text: q(m[2]) }, m[1]));
  on(`(?:(?:add|put|write|show|with) )?(?:the )?(?:(?:words?|text|moving words) )?(?:saying )?${Q} (?:in|on|at|over) (?:the )?${SHOT} ${N}|(?:moving|animated|kinetic) (?:words?|text):? ${Q}`, (m) => card({ kind: "words", text: q(m[1] || m[3]) }, m[2]));
  if (cards.length) a.wants.cards = cards;
  on(`no cards`, () => want({ cards: [] }, "No cards"));
  on(`no confetti`, () => want({ confetti: false }, "No confetti"));
  on(`(?:with |add |and )?(?:some )?confetti(?: at the end| when (?:it|the (?:film|video)) ends)?`, () => want({ confetti: true }, "Confetti at the end"));
  on(`${OFF} (?:${Object.values(LOOK_WORDS).join("|")})(?: (?:look|style|design|theme|colou?rs|letters))`, () => want({ look: "style" }, "The style's own look"));
  for (const [id, re] of Object.entries(LOOK_WORDS) as [Exclude<LookId, "style">, string][]) on(`(?:in |with |use )?(?:an? |the )?(?:(?:${re})(?:[- ](?:look|style|design|theme|colou?rs|letters))|(?:look|design|theme):? (?:like )?(?:an? )?(?:${re}))`, () => want({ look: id }, `${LOOKS[id].name} look`));
  on(`(?:the )?(?:style's|normal|usual|default|plain) (?:look|design)|no look`, () => want({ look: "style" }, "The style's own look"));
  const CHANGE = "(?:transitions?|cuts?|changes?)";
  on(`(?:${OFF}|too many|too much|(?:less|fewer)(?: of)?(?: the)?|not so many) (?:(?:${Object.values(JOIN_WORDS).join("|")})(?:s|es)? )?(?:transitions?|changes)|(?:${OFF}|too many|less|fewer) (?:${Object.entries(JOIN_WORDS).filter(([k]) => k !== "cut").map(([, re]) => re).join("|")})(?:s|es)? cuts?`, () => want({ join: "cut" }, `${JOINS.cut.name} between the shots`));
  for (const [id, re] of Object.entries(JOIN_WORDS) as [Join, string][]) on(`(?:(?:with |use |add )?(?:${re})(?:s|es)? ${CHANGE}(?! ?#?\\d)|${CHANGE}:? (?:${re})${id === "cut" ? "|no transitions|(?:with )?hard cuts" : id === "glow" ? "|(?:with |add )?light[- ]?leaks?" : id === "whip" ? "|(?:with |add )?whip[- ]?pans?" : ""})(?: between (?:the |all )?(?:${SHOT}s|clips))?`, () => want({ join: id }, `${JOINS[id].name} between the shots`));
  on(`(?:the )?(?:style's|normal|usual|default) ${CHANGE}`, () => want({ join: "style" }, "The style's own transitions"));

  // Words in quotes: who says or shows them is the word before.
  on(`(?:voice ?-?over|narrat(?:e|ion|or)|say(?:s|ing)?|speak|read(?: out)?)(?: (?:the|with|that|words|text|aloud|this))*:? ${Q}`, (m) => want({ say: held[+m[1]] }, `Voice-over: “${held[+m[1]]}”`));
  on(`(?:(?:add|put|write|and|then) )?(?:end(?:ing|s)?|clos(?:e|ing)|finish|outro|last|pay-?off)(?: (?:it|words?|text|title|card|with|on|the|words|saying))*:? ${Q}|${Q} at the end`, (m) => { const t = held[+(m[1] || m[2])]; want({ end: t }, `At the end: “${t}”`); });
  on(`(?:(?:add|put|write|with|show|change) )?(?:the )?(?:title|hook|words?|text|headline|start(?:s|ing)?|opening|intro|caption)(?: (?:it|words?|text|title|card|with|on|at|to|the|start|saying|that says))*:? ${Q}|${Q} at the (?:start|beginning)`, (m) => { const t = held[+(m[1] || m[2])]; want({ words: t }, `At the start: “${t}”`); });
  on(`no (?:title|words|text)|(?:remove|take out) the (?:title|words|text)`, () => want({ words: "", end: "" }, "No words"));
  on(`no (?:voice ?-?over|narrat(?:ion|or))|(?:remove|take out) the voice ?-?over`, () => want({ say: "" }, "No voice-over"));

  // One shot, exactly.
  // How time runs in a shot, before "slow" and "fast" are read as the speed of the cuts.
  const WAYS: [Speed | "normal", string, string][] = [["slower", "(?:very|super|extra) slow(?:[- ]?mo(?:tion)?)?", "in very slow motion"], ["slow", "slow[- ]?mo(?:tion)?|half (?:the )?speed|slow(?:ed)? down", "in slow motion"], ["fast", "fast[- ]?(?:forward|motion)|double (?:the )?speed|time[- ]?lapse|sped up", "twice as fast"], ["ramp", "(?:speed )?ramp(?:s|ed|ing)?|velocity", "with a speed ramp"], ["back", "backwards?|in reverse|reversed?|rewind", "backwards"], ["still", "(?:a )?freeze(?: frame)?|frozen|stand(?:s|ing)? still", "standing still"], ["normal", "(?:at |in )?(?:the )?(?:normal|usual|real|original) speed", "at its own speed"]];
  const paced = (speed: Speed | "normal", says: string, shot: string) => op({ do: "speed", shot: +shot, speed }, `Shot ${shot} ${says}`);
  for (const [id, re, says] of WAYS) on(`(?:make |play |put |show |set |use |add )?(?:(?:a |the )?(?:${re})(?: (?:effect|motion))? (?:in|on|for|to|of|at) ${SHOT} ${N}|${SHOT} ${N}:? (?:is |goes |plays |runs |to |in |into |with |at )*(?:a )?(?:${re}))`, (m) => paced(id, says, m[1] || m[2]));
  on(`slow (?:down )?${SHOT} ${N}(?: down)?`, (m) => paced("slow", "in slow motion", m[1])); on(`(?:make |play )?${SHOT} ${N} (?:much |a (?:bit|little) )?(slower|faster)`, (m) => paced(m[2] === "slower" ? "slow" : "fast", m[2] === "slower" ? "in slow motion" : "twice as fast", m[1])); on(`(?:speed|fast[- ]?forward) (?:up )?${SHOT} ${N}(?: up)?`, (m) => paced("fast", "twice as fast", m[1])); on(`(?:reverse|rewind) ${SHOT} ${N}`, (m) => paced("back", "backwards", m[1])); on(`freeze ${SHOT} ${N}`, (m) => paced("still", "standing still", m[1]));
  // Two clips in one picture: in one shot, or through the whole film. Without a number it is clip 2.
  const SIDE = "(?:side[- ]by[- ]side|split[- ]?screens?|next to each other|duet)", PIP = "(?:picture[- ]in[- ]picture|pip|face ?cam|reaction(?: video)?)", GREEN = "(?:green|blue)[- ]?screen", AT = "(?:(top|upper|bottom|lower)[- ]?)?(left|right)?", CORNER = `(?:small )?in (?:the |a )?${AT} ?corner`;
  const placeOf = (v: string, h: string): { place?: Place } => (v || h ? { place: `${/^(?:bottom|lower)/.test(v) ? "bottom" : "top"} ${h || "right"}` as Place } : {}), SEEN_AS: Record<How, string> = { side: "beside", corner: "in the corner of", behind: "behind the person in" };
  const two = (how: How, clip: string, shot: string, place: { place?: Place } = {}) => op({ do: "pair", shot: +shot, clip: +clip || 2, how, ...place }, `Clip ${+clip || 2} ${SEEN_AS[how]} shot ${shot}${place.place ? `, ${place.place}` : ""}`);
  const film = (how: How, clip: string, first = "", place: { place?: Place } = {}) => { const pair: Pair = { how, with: +clip || 2, clip: +first || 0, ...place }; want({ pair }, `Clip ${pair.with} ${SEEN_AS[how]} ${pair.clip ? `clip ${pair.clip}` : "the other clips"}${place.place ? `, ${place.place}` : ""}`); };
  const IN = `(?:in|on|for|of|at) ${SHOT} ${N}`, BEHIND = "(?:behind|as (?:the |a )?background (?:of|for|in))", PUT = "(?:(?:put|use|show|add|place|make|play) )?";
  on(`(?:only one (?:clip|picture) ${IN}|${OFF} (?:${SIDE}|${PIP}|${GREEN}|second (?:clip|picture)|corner (?:clip|picture)) ${IN})`, (m) => { const n = +(m[1] || m[2]); op({ do: "single", shot: n }, `Only one picture in shot ${n}`); });
  on(`(?:${OFF}) (?:${SIDE}|${PIP}|${GREEN})`, () => want({ pair: null }, "One clip at a time"));
  on(`${PUT}${CLIP} ${N} ${BEHIND} ${SHOT} ${N}`, (m) => two("behind", m[1], m[2]));
  on(`${PUT}${GREEN} ${IN} (?:with|to|by) ${CLIP} ${N}`, (m) => two("behind", m[2], m[1]));
  on(`${PUT}${CLIP} ${N} ${CORNER} of ${SHOT} ${N}`, (m) => two("corner", m[1], m[4], placeOf(m[2], m[3])));
  on(`${PUT}${CLIP} ${N} (?:beside|next to) ${SHOT} ${N}`, (m) => two("side", m[1], m[2]));
  on(`(?:split|${PUT}(?:a )?${SIDE} ${"(?:in|on|for)"}) ${SHOT} ${N} with ${CLIP} ${N}|${SHOT} ${N} ${SIDE} with ${CLIP} ${N}`, (m) => two("side", m[2] || m[4], m[1] || m[3]));
  on(`${PUT}${CLIP} ${N} (?:behind|as (?:the |a )?background (?:of|for)) ${CLIP} ${N}`, (m) => film("behind", m[1], m[2]));
  on(`${PUT}${CLIP} ${N} (?:behind (?:me|us|him|her|them|the (?:person|speaker|man|woman|people|others?))|(?:as|for) (?:the |my |a )?(?:new )?background)`, (m) => film("behind", m[1]));
  on(`(?:replace|change|swap) (?:the |my )?(?:(?:green|blue)(?:[- ]?screen)?|background)(?: background)? (?:with|to|by|for|into) ${CLIP} ${N}`, (m) => film("behind", m[1]));
  on(`(?:with |use |add )?(?:a |the )?${GREEN}(?: effect)?(?:(?: with|:)? ${CLIP} ${N})?`, (m) => film("behind", m[1]));
  on(`${PUT}${CLIP} ${N} (?:small )?${CORNER}(?: of (?:${CLIP} ${N}|the (?:film|video|others?)))?`, (m) => film("corner", m[1], m[4], placeOf(m[2], m[3])));
  on(`${PUT}(?:clips? )?${N} (?:and|&) (?:${CLIP} )?${N} ${SIDE}`, (m) => film("side", m[2], m[1]));
  on(`${PUT}${CLIP} ${N} (?:beside|next to) ${CLIP} ${N}`, (m) => film("side", m[1], m[2]));
  on(`(?:with |use |add )?(?:an? |the )?${PIP}(?:(?: with|:)? ${CLIP} ${N})?(?: (?:in|at) (?:the )?${AT} ?corner)?`, (m) => film("corner", m[1], "", placeOf(m[2], m[3])));
  on(`(?:with |use |add |in )?(?:an? |the )?${SIDE}(?:(?: with|:)? ${CLIP} ${N})?`, (m) => film("side", m[1]));
  const STEADY = "(?:steady|stead(?:y|ier)|stabili[sz]ed?)";
  on(`(?:don't |do not |dont |no |un)${STEADY} ${SHOT} ${N}`, (m) => op({ do: "steady", shot: +m[1], on: false }, `Shot ${m[1]} stays as it was filmed`));
  on(`(?:make |keep )?(?:${STEADY} ${SHOT} ${N}|${SHOT} ${N} (?:more )?${STEADY})`, (m) => { const n = m[1] || m[2]; op({ do: "steady", shot: +n }, `The shaking goes out of shot ${n}`); });
  on(`swap ${SHOT}s? ${N} (?:and|with|&) (?:${SHOT} )?${N}`, (m) => op({ do: "swap", shot: +m[1], with: +m[2] }, `Shots ${m[1]} and ${m[2]} change places`));
  on(`(?:move|put) ${SHOT} ${N} (?:to )?(?:(?:the |at the )?(start|beginning|front|first|end|last)|(?:to )?(?:${SHOT}|place|position|number) ${N})`, (m) => { const to = m[3] ? +m[3] : /end|last/.test(m[2]) ? 999 : 1; op({ do: "move", shot: +m[1], to }, `Shot ${m[1]} goes to ${m[3] ? `place ${m[3]}` : to === 1 ? "the start" : "the end"}`); });
  on(`(?:replace|change|swap) ${SHOT} ${N} (?:with|to|by|for|into) ${CLIP} ${N}(?: (?:from|at) ${T})?`, (m) => op({ do: "clip", shot: +m[1], clip: +m[2], ...(m[3] ? { from: seconds(m[3]) } : {}) }, `Shot ${m[1]} shows clip ${m[2]}${m[3] ? ` from ${m[3]}` : ""}`));
  on(`(?:use |put |show )?${CLIP} ${N}(?: (?:from|at) ${T})? (?:in|into|for|as) ${SHOT} ${N}`, (m) => op({ do: "clip", shot: +m[3], clip: +m[1], ...(m[2] ? { from: seconds(m[2]) } : {}) }, `Shot ${m[3]} shows clip ${m[1]}${m[2] ? ` from ${m[2]}` : ""}`));
  on(`${SHOT} ${N}:? (?:to |should be |shows? |uses? |= ?)?${CLIP} ${N}(?: (?:from|at) ${T})?`, (m) => op({ do: "clip", shot: +m[1], clip: +m[2], ...(m[3] ? { from: seconds(m[3]) } : {}) }, `Shot ${m[1]} shows clip ${m[2]}${m[3] ? ` from ${m[3]}` : ""}`));
  on(`${SHOT} ${N}:? (?:starts? |should start )?(?:from|at) ${T} ?(?:to|-|until) ?${T}`, (m) => { const from = seconds(m[2]), long = seconds(m[3]) - from; if (long > 0) { op({ do: "length", shot: +m[1], seconds: long }, `Shot ${m[1]} is ${+long.toFixed(1)} s long`); op({ do: "from", shot: +m[1], from }, `Shot ${m[1]} starts at ${m[2]} of its clip`); } else a.unsure.push(m[0].trim()); });
  on(`${SHOT} ${N}:? (?:starts? |should start )?(?:from|at) ${T}`, (m) => op({ do: "from", shot: +m[1], from: seconds(m[2]) }, `Shot ${m[1]} starts at ${m[2]} of its clip`));
  on(`(?:make |hold |keep )?${SHOT} ${N} (?:to be |is |should be |by )?(?:${T} ?(longer|shorter)|(longer|shorter) by ${T})`, (m) => { const t = m[2] || m[5], up = (m[3] || m[4]) === "longer"; op({ do: "length", shot: +m[1], by: seconds(t) * (up ? 1 : -1) }, `Shot ${m[1]} is ${t} s ${up ? "longer" : "shorter"}`); });
  on(`(?:make |hold |keep )?${SHOT} ${N} (?:for |to |is |should be )?(?:last(?:s|ing)? )?${T}(?: long)?`, (m) => op({ do: "length", shot: +m[1], seconds: seconds(m[2]) }, `Shot ${m[1]} is ${m[2]} s long`));
  on(`(?:make |hold |keep )?${SHOT} ${N} (?:a (?:bit|little) |much )?(longer|shorter)`, (m) => op({ do: "length", shot: +m[1], by: m[2] === "longer" ? 1 : -1 }, `Shot ${m[1]} is ${m[2]}`));
  on(`(?:an?other|a different|a better|change the|new) (?:moment|part|take|place) (?:for|of|in) ${SHOT} ${N}|(?:change|redo|replace) ${SHOT} ${N}`, (m) => { const n = +(m[1] || m[2]); op({ do: "moment", shot: n }, `Shot ${n} shows another moment`); });
  on(`(?:no|without|remove|take out)(?: the)? (?:zoom|close-?up) (?:of|from|in|on|for) ${SHOT} ${N}|(?:remove |take out |no )?${SHOT} ${N}(?:'s)? (?:no |without )?zoom(?: out| off| away)?|${SHOT} ${N} (?:wider|further away)|zoom out(?: of| on)? ${SHOT} ${N}`, (m) => { const n = +(m[1] || m[2] || m[3] || m[4]); if (!/no|without|remove|take out|out|off|away|wider/.test(m[0])) return false; op({ do: "zoom", shot: n, zoom: 1 }, `Shot ${n} isn't closer any more`); });
  on(`(?:zoom in (?:on |to )?|zoom |closer (?:on |in )?|(?:make )?)${SHOT} ${N} (?:closer|zoomed(?: in)?|bigger|by (\\d+(?:\\.\\d+)?)%?)|(?:zoom in|zoom|closer|get closer)(?: on| in| to)? ${SHOT} ${N}`, (m) => { const n = +(m[1] || m[3]), z = m[2] ? (+m[2] > 3 ? 1 + +m[2] / 100 : +m[2]) : 1.3; op({ do: "zoom", shot: n, zoom: z }, `Shot ${n} is closer`); });
  on(`${OUT} ${SHOT}s? ${LIST}`, (m) => { for (const n of listed(m[1]).sort((x, y) => y - x)) op({ do: "out", shot: n }, `Shot ${n} goes out`); });
  on(`${OUT} ${CLIP}s? ${LIST}`, (m) => { for (const n of listed(m[1])) { a.out.push(n); want({ out: a.out }, `Clip ${n} stays out`); } });
  on(`(?:use|take|with) all(?: of)?(?: the| my)? (?:clips|photos|videos|pictures)`, () => want({ out: [] }, "All clips may be in it"));
  on(`(?:start|open|begin)(?:s|ing)? (?:it )?(?:with|on) ${CLIP} ${N}|${CLIP} ${N} (?:first|at the (?:start|beginning))`, (m) => { const n = +(m[1] || m[2]); a.wants.open = n; op({ do: "open", clip: n }, `Clip ${n} opens the film`); });
  on(`(?:end|close|finish)(?:s|ing)? (?:it )?(?:with|on) ${CLIP} ${N}|${CLIP} ${N} (?:last|at the end)`, (m) => { const n = +(m[1] || m[2]); a.wants.close = n; op({ do: "close", clip: n }, `Clip ${n} ends the film`); });
  // What is left about one shot is not for the whole film: "make shot 3 brighter" can't be done, and must not make all of it brighter.
  s = s.split(/([;,.!?\n]+| and | but )/).map((part) => { if (!new RegExp(`\\b(?:${SHOT}|${CLIP}) #?\\d`).test(part)) return part; a.unsure.push(part.trim()); return " "; }).join("");

  const THEM = "(?: (?:the|my|all|these|shaky|shaking|of|whole|clips?|videos?|shots?|film|footage|hands?|camera))*";
  on(`(?:${OFF}) (?:slow[- ]?mo(?:tion)?|speed ramps?)|(?:at )?(?:the )?(?:normal|real|original) speed`, () => want({ speed: "" }, "Everything at its own speed"));
  on(`(?:all |everything )?(?:in |with |use |add )?(?:some )?slow[- ]?mo(?:tion)?`, () => want({ speed: "slow" }, "Videos in slow motion"));
  on(`(?:with |use |add )?(?:some )?(?:speed|velocity)[- ]?(?:ramps?|ramping|edit|effects?)`, () => want({ speed: "ramp" }, "Shots rush in, slow down and rush out"));
  on(`(?:${OFF}) (?:stabili[sz](?:ing|ation|er)|steadying)|don't (?:steady|stabili[sz]e)${THEM}`, () => want({ steady: false }, "Clips as they were filmed"));
  on(`(?:make |keep )?(?:steady|stabili[sz]e|steadier|stabili[sz]ation)${THEM}|(?:${OFF}|less|fix|stop)(?: the)? (?:camera )?(?:shak(?:e|es|ing|iness)|shaky (?:camera|clips?|videos?|hands?|footage)|wobbl(?:e|ing))`, () => want({ steady: true }, "The shaking goes out of the clips"));
  on(`(?:${OFF}|less|reduce|cut)(?: the| all)?(?: background| wind| fan| street)? (?:noise|hiss|hum)(?! reduction)|(?:with |add )?noise reduction|(?:clean|clear)(?:er)?(?: up)?(?: the| my)? (?:voices?|sound|audio|speech)`, () => want({ clean: true }, "The noise goes out from behind the voices"));
  // The whole film. First what is too much of something: the opposite is wanted.
  const HOW = "(?:bright|light|dark|fast|quick|slow|calm|warm|yellow|orange|cold|cool|blue|colou?rful|vivid|colou?red)", TOO = "(?:too|less|not (?:so|that|as|too|very))";
  on(`(?:(?:a (?:bit|little)|much|way|far|still) )?${TOO} ${HOW}(?:er)?(?:(?:,|,? and|,? or) (?:${TOO} |so |that )?${HOW}(?! colou?r|\\w))*`, (m) => {
    for (const [w] of m[0].matchAll(new RegExp(`\\b${HOW}`, "g"))) {
      if (/bright|light/.test(w)) want({ light: -0.6 }, "Darker"); else if (w === "dark") want({ light: 0.6 }, "Brighter"); else if (/fast|quick/.test(w)) want({ pace: -1 }, "Slower cuts"); else if (/slow|calm/.test(w)) want({ pace: 1 }, "Faster cuts");
      else if (/warm|yellow|orange/.test(w)) want({ warm: -0.7 }, "Cooler colours"); else if (/cold|cool|blue/.test(w)) want({ warm: 0.7 }, "Warmer colours"); else want({ colour: -0.45 }, "Less colour");
    }
  });
  const MUSIC = "(?:the )?(?:background )?music", MUCH = "(?: (?:should be|is))?(?: (?:much|a (?:bit|little|lot)(?: bit)?))?";
  on(`(?:(?:make|turn|with|play|have) )?(?:the )?(quieter|softer|louder) (?:background )?music|(?:(?:make|turn) )?${MUSIC}${MUCH} (quieter|softer|louder|lower|down|up)(?! to\\b)|(?:turn (?:down|up)|lower|raise) ${MUSIC}|${MUSIC} is (?:much |a (?:bit|little) )?too (?:loud|quiet|soft)`, (m) => { const up = /louder|\bup\b|raise|too (?:quiet|soft)/.test(m[0]); want({ loud: up ? 1 : -1 }, up ? "Louder music" : "Quieter music"); });
  on(`(?:no|without|turn off|remove|take out|mute)(?: the)?(?: any)? (?:background )?music|only (?:the )?(?:clips'?|original|own|real) (?:sound|audio)`, () => want({ sound: "clips" }, "No music, only the clips' own sound"));
  on(`(?:keep|with|use|leave|hear|turn on)(?: (?:the|my|our|their|original|own|clips?'?s?|real|video|what|people))* (?:sounds?|audio|voices?|say)|both sounds`, () => want({ sound: "both" }, "The clips' own sound stays, over the music"));
  on(`without(?: the)?(?: clips?'?s?| original| own)? sound of (?:the|my) clips|without (?:the )?(?:clips?'?s?|original) sound|mute(?: the| my| all)?(?: clips?| videos?| sound| original sound)?|only (?:the )?music|no (?:clip|original|video) (?:sound|audio)`, () => want({ sound: "music" }, "Only music"));
  on(`(?:no|without|turn off|remove)(?: the)? (?:sound )?(?:effects|sfx|whoosh(?:es)?)`, () => want({ effects: false }, "No sound effects"));
  on(`(?:with |add |turn on )?(?:the )?(?:sound )?(?:effects|sfx)`, () => want({ effects: true }, "With sound effects"));
  on(`(?:no|without|turn off|remove)(?: the)? (?:captions|subtitles?)`, () => want({ captions: false }, "No captions"));
  on(`(?:please )?(?:(?:auto|automatic(?:ally)?)[- ]?edit(?: (?:it|this|my (?:video|clip|clips|talking video)|everything|this video))?|(?:edit|do) (?:it|this|this video|my (?:video|clip|clips|talking video)|everything|it all|all of it)(?: all)? (?:for me|by itself|by yourself|yourself|automatically)|edit everything|do everything)`, () => want({ ...AUTO, ...(a.wants.seconds ? { seconds: a.wants.seconds } : {}), ...(a.wants.captions === false ? { captions: false } : {}) }, "The whole edit by itself: pauses and ums out, captions, zooms, title, effects and music"));
  on(`(?:with |add |turn on |show )?(?:the )?(?:auto(?:matic)? )?(?:captions|subtitles?)`, () => want({ captions: true }, "With captions"));
  on(`(?:an? |the )?(?:robot|machine)(?:'s|ic)? voice(?:-?over)?`, () => want({ speaker: "robot" }, "A robot's voice"));
  on(`(?:an? |the )?(?:wom[ae]n|female|girl|lady)(?:'s)? voice(?:-?over)?|her voice`, () => want({ speaker: "her" }, "A woman's voice"));
  on(`(?:an? |the )?(?:m[ae]n|male|guy|boy)(?:'s)? voice(?:-?over)?|his voice`, () => want({ speaker: "him" }, "A man's voice"));
  on(`(?:an?other|different|new|change the|other)(?: piece of)? (?:music|song|track|tune)`, () => { a.song = true; a.did.push("Another song, the same cut"); });
  on(`(?:an?other|different|new|other) (?:version|cut|edit|one)|again|surprise me|try again|shuffle`, () => { a.again = true; a.did.push("Another version"); });
  on(`(?:for |on )?(?:youtube shorts?|tik ?tok|reels?|shorts?|story|stories|vertical|upright|portrait|9 ?[:x] ?16|phone)(?: format| video| shape)?`, () => want({ shape: "upright" }, "Upright"));
  on(`(?:for |on )?(?:square|1 ?[:x] ?1|instagram post|feed)(?: format| video| shape)?`, () => want({ shape: "square" }, "Square"));
  on(`(?:for |on )?(?:youtube|wide(?:screen)?|landscape|horizontal|16 ?[:x] ?9|tv|website)(?: format| video| shape)?`, () => want({ shape: "wide" }, "Wide"));
  on(`(?:in|keep)(?: the| my)?(?: same| given| picked| right)? order|in turn|chronological(?:ly)?`, () => want({ inTurn: true }, "The clips stay in your order"));
  on(`(?:best|any) (?:first|order)|mix (?:them|the clips)`, () => want({ inTurn: false }, "The best moments first"));
  on(`(?:much |a (?:bit|little) )?(?:faster|quicker|snappier|more energy|energetic|fast(?: cuts| paced)?|quick(?: cuts)?)`, () => want({ pace: 1 }, "Faster cuts"));
  on(`(?:much |a (?:bit|little) )?(?:slower|calmer|calm|slow(?: cuts| paced)?|relaxed|gentle)`, () => want({ pace: -1 }, "Slower cuts"));
  on(`black (?:and|&) white|b ?& ?w|no colou?rs?|monochrome`, () => want({ colour: -1 }, "Black and white"));
  on(`more colou?r(?:ful|s)?|colou?rful|vivid|vibrant|pop(?:ping)? colou?rs?`, () => want({ colour: 0.7 }, "More colour"));
  on(`less colou?r(?:ful|s)?|faded|muted colou?rs?`, () => want({ colour: -0.45 }, "Less colour"));
  on(`brighter|lighter|bright`, () => want({ light: 0.6 }, "Brighter"));
  on(`darker|moody`, () => want({ light: -0.6 }, "Darker"));
  on(`warmer|warm(?: colou?rs?)?|golden|sunny`, () => want({ warm: 0.7 }, "Warmer colours"));
  on(`colder|cooler|cool colou?rs?|blue(?:r| tone)?`, () => want({ warm: -0.7 }, "Cooler colours"));
  for (const [id, re] of Object.entries(STYLE_WORDS) as [StyleId, string][]) on(re, () => want({ style: id }, `${STYLES[id].name} style`));

  // So many seconds are the film's length only when that part of the sentence says nothing else.
  const SAYS = /\b(?:shots?|scenes?|parts?|clip \d|photo \d|first|last \d|after|every|each|from|pause|wait|fade|longer|shorter|intro|outro|later|earlier|before|delay|titles?|words|text|logo|captions?|music|zoom|hold|card|screen)\b/;
  const part = (m: string, all: string, at: number) => { const cuts = /[;,.!?\n]+| and | but /g, a0 = Math.max(...[...all.slice(0, at).matchAll(cuts)].map((x) => x.index + x[0].length), 0), b0 = /[;,.!?\n]| and | but /.exec(all.slice(at + m.length))?.index ?? all.length; return [all.slice(a0, at), all.slice(at + m.length, at + m.length + b0)]; };
  const MOSTLY = "(?:(?:it |this |the (?:film|video) )?(?:should|must|can|do|may|shall)(?:n't| not) (?:be |take |last )?(?:longer|more) than|no longer than|not (?:be )?(?:more|longer) than|less than|shorter than|under|below|within|at most|up to|max(?:imum)?(?: of)?|about|around) ";
  s = s.replace(new RegExp(`(?<![\\w@:.])(?:${MOSTLY})?(?:(\\d+) ?-?(?:seconds?|secs?|s)|(?:an? |one |1 )?(?:full )?minute)(?: long)?(?![\\w@])`, "g"), (m: string, n: string | undefined, at: number, all: string) => {
    const [a0, b0] = part(m, all, at);
    if (SAYS.test(a0) || SAYS.test(b0) || /^ (?:of|in|into)\b/.test(b0) || never(all.slice(0, at))) return m;
    const to = n === undefined ? 60 : +n <= 20 ? 15 : +n <= 40 ? 30 : 60;
    want({ seconds: to }, `Up to ${to} seconds${n === undefined || to === +n ? "" : ` (${n} isn't one of the lengths)`}`);
    return " "; // what else this part says is still read: "a 30 second video with no captions"
  });

  for (const x of s.matchAll(/@(\d+)@/g)) { const t = held[+x[1]]; if (a.wants.words === undefined && !never(s.slice(0, x.index)) && !/\b(?:name|quote|price|points?|count ?down|number|chart|bars?|cards?)\b[^;.!?]*$/.test(s.slice(0, x.index))) want({ words: t }, `At the start: “${t}”`); else a.unsure.push(`“${t}”`); }
  for (const part of s.replace(/@\d+@/g, " ").split(/[;,.!?\n]+/)) { const left = spare(part); if (left) a.unsure.push(left); }
  a.did = [...new Set(a.did)];
  a.changes = [...a.changes.filter((c) => c.do !== "pair"), ...a.changes.filter((c) => c.do === "pair")]; // the second clip comes when the shot has its own
  return a;
}
