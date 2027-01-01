// Reads a sentence about a film and says exactly what it changes: no AI, only words it knows, so the same sentence always
// does the same. What it didn't understand is given back, never guessed. Tests: tests/edit-ask.test.ts
import type { Change } from "./change.ts";
import { STYLES, type StyleId } from "./styles.ts";
import type { Wants } from "./wants.ts";

export type Asked = { wants: Partial<Wants>; changes: Change[]; again: boolean; song: boolean; out: number[]; did: string[]; unsure: string[] }; // changes: shots by the number they have in the film as it is, whatever else the sentence moves. again: another version; song: another song, the same cut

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
const NEVER = /\b(?:don't|dont|do not|doesn't|not|never|without|no|stop|avoid|isn't)(?: (?!but\b)[\w'@-]+){0,4} $/; // right before a match, in the same part of the sentence
const FILLER = /^(?:make|makes|made|it|its|a|an|the|please|pls|video|film|movie|reel|edit|and|with|for|my|this|these|of|to|in|on|at|i|want|would|like|then|also|be|put|add|use|using|more|very|so|that|is|are|me|can|you|from|all|style|look|looks|give|have|some|bit|little|into|as|clips?|photos?|pictures?|but|now|just|new|sound|by|or|them|there|words?|text|seconds?|long)$/;

const spare = (part: string) => part.trim().split(/\s+/).filter((w) => w && !FILLER.test(w.replace(/[^\p{L}\d]/gu, "")) && /[\p{L}\d]/u.test(w)).join(" "); // what nobody has understood
const LIST = "((?:#?\\d+(?: ?(?:to|-|through|until) ?#?\\d+)?(?:,| and|,? &)? ?)+)"; // 2, 4 and 6 to 8
const listed = (t: string) => [...new Set([...t.matchAll(/(\d+)(?: ?(?:to|-|through|until) ?#?(\d+))?/g)].flatMap(([, a, b]) => Array.from({ length: Math.min(200, Math.max(1, +(b ?? a) - +a + 1)) }, (_, i) => +a + i)))];

export function ask(sentence: string): Asked {
  const a: Asked = { wants: {}, changes: [], again: false, song: false, out: [], did: [], unsure: [] }, held: string[] = [];
  // What stands in quotes is taken word for word; in the sentence a mark stays in its place.
  let s = sentence.replace(/[“”„«»]/g, '"').replace(/[‘’]/g, "'").replace(/"([^"]*)"|(?<=^|[\s:])'([^']{2,}?)'(?=$|[\s.,;!])/g, (_, x, y) => ` @${held.push((x ?? y).trim()) - 1}@ `);
  s = ` ${s.toLowerCase().replace(/[–—]/g, "-").replace(/\s+/g, " ")} `;
  NUMBERS.forEach((w, i) => { s = s.replace(new RegExp(`\\b(${SHOT}|${CLIP}) ${w}\\b`, "g"), `$1 ${i}`).replace(new RegExp(`\\b${w} (seconds?|secs?|minutes?)\\b`, "g"), `${i} $1`); });
  ORDER.forEach((w, i) => { s = s.replace(new RegExp(`\\b(?:the )?${w} (${SHOT}|${CLIP})\\b`, "g"), `$1 ${i}`); });
  const Q = "@(\\d+)@", want = (w: Partial<Wants>, did: string) => { Object.assign(a.wants, w); a.did.push(did); }, op = (c: Change, did: string) => { a.changes.push(c); a.did.push(did); };
  // "Don't", "not" or "never" a few words before: then it is not done. Those words stay in the sentence and are given back as not understood.
  const on = (re: string, job: (m: string[]) => void | false) => { s = s.replace(new RegExp(`(?<![\\w@])(?:${re})(?![\\w@]|'s\\b)`, "g"), (...m) => { const at = m[m.length - 2] as number, all = m[m.length - 1] as string; return NEVER.test(all.slice(0, at)) || job(m.slice(0, -2).map((x) => x ?? "")) === false ? m[0] : " ; "; }); };
  s = s.replace(/\b(?:don't|do not|dont) forget\b/g, " ").replace(/\b(no|without) ((?:the |any )?\w+(?: \w+)?),? n?or ((?:the |any )?\w+)/g, "$1 $2 ; $1 $3");

  // Words in quotes: who says or shows them is the word before.
  on(`(?:voice ?-?over|narrat(?:e|ion|or)|say(?:s|ing)?|speak|read(?: out)?)(?: (?:the|with|that|words|text|aloud|this))*:? ${Q}`, (m) => want({ say: held[+m[1]] }, `Voice-over: “${held[+m[1]]}”`));
  on(`(?:(?:add|put|write|and|then) )?(?:end(?:ing|s)?|clos(?:e|ing)|finish|outro|last)(?: (?:it|words?|text|title|card|with|on|the|words|saying))*:? ${Q}|${Q} at the end`, (m) => { const t = held[+(m[1] || m[2])]; want({ end: t }, `At the end: “${t}”`); });
  on(`(?:(?:add|put|write|with|show|change) )?(?:the )?(?:title|words?|text|headline|start(?:s|ing)?|opening|intro|caption)(?: (?:it|words?|text|title|card|with|on|at|to|the|start|saying|that says))*:? ${Q}|${Q} at the (?:start|beginning)`, (m) => { const t = held[+(m[1] || m[2])]; want({ words: t }, `At the start: “${t}”`); });
  on(`no (?:title|words|text)|(?:remove|take out) the (?:title|words|text)`, () => want({ words: "", end: "" }, "No words"));
  on(`no (?:voice ?-?over|narrat(?:ion|or))|(?:remove|take out) the voice ?-?over`, () => want({ say: "" }, "No voice-over"));

  // One shot, exactly.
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

  // The whole film. First what is too much of something: the opposite is wanted.
  on(`(?:(?:a (?:bit|little)|much|way|far|still) )?(?:too|less|not (?:so|that|as|too|very)) (bright|light|dark|fast|quick|slow|calm|warm|yellow|orange|cold|cool|blue|colou?rful|vivid|colou?red)(?:er)?`, (m) => {
    const w = m[1];
    if (/bright|light/.test(w)) want({ light: -0.6 }, "Darker"); else if (w === "dark") want({ light: 0.6 }, "Brighter"); else if (/fast|quick/.test(w)) want({ pace: -1 }, "Slower cuts"); else if (/slow|calm/.test(w)) want({ pace: 1 }, "Faster cuts");
    else if (/warm|yellow|orange/.test(w)) want({ warm: -0.7 }, "Cooler colours"); else if (/cold|cool|blue/.test(w)) want({ warm: 0.7 }, "Warmer colours"); else want({ colour: -0.45 }, "Less colour");
  });
  on(`(?:no|without|turn off|remove|take out|mute)(?: the)?(?: any)? (?:background )?music|only (?:the )?(?:clips'?|original|own|real) (?:sound|audio)`, () => want({ sound: "clips" }, "No music, only the clips' own sound"));
  on(`(?:keep|with|use|leave|hear|turn on)(?: (?:the|my|our|their|original|own|clips?'?s?|real|video|what|people))* (?:sounds?|audio|voices?|say)|both sounds`, () => want({ sound: "both" }, "The clips' own sound stays, over the music"));
  on(`without(?: the)?(?: clips?'?s?| original| own)? sound of (?:the|my) clips|without (?:the )?(?:clips?'?s?|original) sound|mute(?: the| my| all)?(?: clips?| videos?| sound| original sound)?|only (?:the )?music|no (?:clip|original|video) (?:sound|audio)`, () => want({ sound: "music" }, "Only music"));
  on(`(?:no|without|turn off|remove)(?: the)? (?:sound )?(?:effects|sfx|whoosh(?:es)?)`, () => want({ effects: false }, "No sound effects"));
  on(`(?:with |add |turn on )?(?:the )?(?:sound )?(?:effects|sfx)`, () => want({ effects: true }, "With sound effects"));
  on(`(?:no|without|turn off|remove)(?: the)? (?:captions|subtitles?)`, () => want({ captions: false }, "No captions"));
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
  const alone = (m: string, all: string, at: number) => { const a0 = Math.max(...[...all.slice(0, at).matchAll(/[;,.!?\n]+| and | but /g)].map((x) => x.index + x[0].length), 0), b0 = /[;,.!?\n]| and | but /.exec(all.slice(at + m.length))?.index ?? all.length; return !spare(all.slice(a0, at)) && !spare(all.slice(at + m.length, at + m.length + b0)); };
  s = s.replace(new RegExp(`(?<![\\w@])(?:(?:no longer than|not (?:more|longer) than|at most|up to|max(?:imum)?(?: of)?|about|around) )?(?:(\\d+) ?-?(?:seconds?|secs?|s)|(?:an? |one |1 )?(?:full )?minute)(?: long)?(?![\\w@])`, "g"), (m: string, n: string | undefined, at: number, all: string) => {
    if (!alone(m, all, at) || NEVER.test(all.slice(0, at))) return m;
    const to = n === undefined ? 60 : +n <= 20 ? 15 : +n <= 40 ? 30 : 60;
    want({ seconds: to }, `Up to ${to} seconds${n === undefined || to === +n ? "" : ` (${n} isn't one of the lengths)`}`);
    return " ; ";
  });

  for (const x of s.matchAll(/@(\d+)@/g)) { const t = held[+x[1]]; if (a.wants.words === undefined && !NEVER.test(s.slice(0, x.index))) want({ words: t }, `At the start: “${t}”`); else a.unsure.push(`“${t}”`); }
  for (const part of s.replace(/@\d+@/g, " ").split(/[;,.!?\n]+/)) { const left = spare(part); if (left) a.unsure.push(left); }
  a.did = [...new Set(a.did)];
  return a;
}
