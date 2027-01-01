// Written text to spoken words: numbers, prices, dates, times, short forms, web addresses. Every written word keeps
// its own text, so that captions show what the person wrote while the voice says what it means.
import { halves } from "./say.ts";
import { list } from "./words.ts";

// say: small letters, or "=x" for the name of one letter. stop: what follows, "" nothing, "," a short rest, "." the end, "?" a question.
export type Spoken = { text: string; say: string[]; stop: "" | "," | "." | "?" | "!" };

const ONES = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(" ");
const TENS = "zero ten twenty thirty forty fifty sixty seventy eighty ninety".split(" ");
const MONTHS = "january february march april may june july august september october november december".split(" ");
const ORDER: Record<string, string> = { one: "first", two: "second", three: "third", five: "fifth", eight: "eighth", nine: "ninth", twelve: "twelfth" };

export function count(n: number): string[] {
  if (n < 20) return [ONES[n]];
  if (n < 100) return n % 10 ? [TENS[Math.floor(n / 10)], ONES[n % 10]] : [TENS[n / 10]];
  if (n < 1000) return [ONES[Math.floor(n / 100)], "hundred", ...(n % 100 ? ["and", ...count(n % 100)] : [])];
  for (const [size, name] of [[1e9, "billion"], [1e6, "million"], [1e3, "thousand"]] as const) if (n >= size) { const r = n % size; return [...count(Math.floor(n / size)), name, ...(r ? [...(r < 100 ? ["and"] : []), ...count(r)] : [])]; }
  return [];
}
const digits = (s: string) => [...s].map((d) => (d === "0" ? "zero" : ONES[+d]));
function year(n: number): string[] {
  const a = Math.floor(n / 100), b = n % 100;
  if (n >= 2000 && n < 2010 || n % 1000 === 0) return count(n);
  return b === 0 ? [...count(a), "hundred"] : [...count(a), ...(b < 10 ? ["oh", ONES[b]] : count(b))];
}
const nth = (w: string[]) => { const l = w[w.length - 1]; return [...w.slice(0, -1), ORDER[l] ?? (l.endsWith("y") ? `${l.slice(0, -1)}ieth` : `${l}th`)]; };
// "1,250" or "3.5" or "007". A number alone between 1100 and 2099 is read as a year.
function amount(s: string, asYear = false): string[] {
  const [whole, part] = s.replace(/,(?=\d{3})/g, "").split(/[.,]/);
  if (whole.length > 12 || /^0\d/.test(whole)) return digits(whole);
  const n = Number(whole || "0");
  if (part) return [...count(n), "point", ...digits(part)];
  return asYear && /^\d{4}$/.test(s) && n >= 1100 && n < 2100 ? year(n) : count(n);
}
const COINS: Record<string, [string, string, string, string]> = { $: ["dollar", "dollars", "cent", "cents"], "€": ["euro", "euros", "cent", "cents"], "£": ["pound", "pounds", "penny", "pence"], "¥": ["yen", "yen", "sen", "sen"], "₹": ["rupee", "rupees", "paisa", "paisa"] };
const BIG: Record<string, string> = { k: "thousand", m: "million", mn: "million", b: "billion", bn: "billion" };
function price(sign: string, s: string, big = ""): string[] {
  const c = COINS[sign], [whole, cents] = s.replace(/[,.](?=\d{3}(\D|$))/g, "").split(/[.,]/), n = Number(whole || "0");
  if (big) return [...amount(s), BIG[big.toLowerCase()], c[1]];
  const few = cents ? Number(cents.padEnd(2, "0").slice(0, 2)) : 0;
  return [...(n || !few ? [...count(n), n === 1 ? c[0] : c[1]] : []), ...(n && few ? ["and"] : []), ...(few ? [...count(few), few === 1 ? c[2] : c[3]] : [])];
}
const clock = (h: string, m: string) => [...count(+h), ...(+m === 0 ? [] : +m < 10 ? ["oh", ONES[+m]] : count(+m))];

const UNITS: Record<string, string> = { km: "kilometers", m: "meters", cm: "centimeters", mm: "millimeters", kg: "kilograms", g: "grams", mg: "milligrams", lb: "pounds", lbs: "pounds", oz: "ounces", ml: "milliliters", l: "liters", ft: "feet", mi: "miles", mph: "miles per hour", kmh: "kilometers per hour", gb: "gigabytes", mb: "megabytes", tb: "terabytes", hr: "hours", hrs: "hours", h: "hours", min: "minutes", mins: "minutes", sec: "seconds", secs: "seconds", s: "seconds", x: "times", "°": "degrees", "°c": "degrees celsius", "°f": "degrees fahrenheit", am: "=a =m", pm: "=p =m", "a.m": "=a =m", "p.m": "=p =m", k: "thousand", d: "=d", "%": "percent" };
const SHORT: Record<string, string> = { mr: "mister", mrs: "missus", ms: "miz", dr: "doctor", vs: "versus", etc: "et cetera", "e.g": "for example", "i.e": "that is", approx: "approximately", "w/": "with", "w/o": "without", "&": "and", "+": "plus", "=": "equals", "@": "at", "%": "percent", "#": "number", "a.m": "=a =m", "p.m": "=p =m", pm: "=p =m", asap: "=a =s =a =p", ok: "=o =k", tv: "=t =v", ltd: "limited", inc: "incorporated", co: "company", dept: "department", ave: "avenue", blvd: "boulevard", jan: "january", feb: "february", apr: "april", aug: "august", sept: "september", sep: "september", oct: "october", nov: "november", dec: "december", mon: "monday", tue: "tuesday", tues: "tuesday", wed: "wednesday", thu: "thursday", thurs: "thursday", fri: "friday" };
const DOTTED = new Set("ltd inc co dept ave jan feb apr aug sept sep oct nov dec mon tue tues wed thu thurs fri".split(" ")); // only with a full stop, a capital or beside a number
const SPELL = new Set("ai uk eu usa us it tv pdf ceo diy faq vip dj bbq gps usb led lcd cd dvd id ad hd suv atm pr hr ui ux api url html css seo sms pc nyc la dc bc gbp usd eur mp kb rsvp fyi ios nft ar vr qr cv phd mba gmo spf uv ufo nba nfl fbi cia bmw bts kfc".split(" "));
const spell = (s: string) => [...s].map((c) => (/\d/.test(c) ? ONES[+c] : `=${c}`));

function letters(raw: string, shout: boolean): string[] {
  const low = raw.toLowerCase(), caps = raw.length > 1 && raw === raw.toUpperCase();
  if (caps && SPELL.has(low) && (!shout || !/^(us|it|id|la|ad|ar)$/.test(low))) return spell(low);
  if (list().has(low)) return [low];
  if (caps && !shout && raw.length <= 3) return spell(low);
  if (!/[aeiouy]/.test(low)) return low.length < 6 ? spell(low) : [low];
  const humps = raw.match(/[A-Z]?[a-z']+|[A-Z]+(?![a-z])/g);
  if (humps && humps.length > 1 && humps.join("") === raw && humps.every((h) => h.length > 1)) return humps.flatMap((h) => letters(h, shout));
  return [low];
}
const address = (s: string): string[] => s.replace(/^https?:\/\//i, "").replace(/\/$/, "").split(/([./@_-])/).filter(Boolean).flatMap((p) => p === "." ? ["dot"] : p === "/" ? ["slash"] : p === "@" ? ["at"] : p === "-" ? ["dash"] : p === "_" ? ["underscore"] : /^www$/i.test(p) ? ["=w", "=w", "=w"] : /^\d+$/.test(p) ? amount(p) : /^(io|ai|tv|uk|de|fr|es|us|eu|me|co)$/i.test(p) && p !== "me" ? spell(p.toLowerCase()) : (halves(p.toLowerCase()) ?? p.split(/(\d+)/).filter(Boolean).flatMap((q) => (/\d/.test(q) ? amount(q) : letters(q, false)))));

// One written word without the signs around it.
function read(w: string, before: string, after: string, shout: boolean): string[] {
  let m: RegExpExecArray | null; const low = w.toLowerCase(), month = (x: string) => MONTHS.some((n) => n === x || x.length > 2 && n.startsWith(x.replace(/\.$/, "")));
  if (/^(https?:\/\/|www\.)/i.test(w) || /^[\w.-]+@[\w-]+\.\w+/.test(w) || /^[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,6}(\/\S*)?$/i.test(w) && /[a-z]{2}/i.test(w.split(".")[0]) && !/^\d/.test(w)) return address(w);
  if ((m = /^([$€£¥₹])(\d[\d,.]*)(k|m|mn|bn|b)?$/i.exec(w))) return price(m[1], m[2], m[3]);
  if ((m = /^(\d[\d,.]*)([$€£¥₹])$/.exec(w))) return price(m[2], m[1]);
  if ((m = /^(\d{1,2}):(\d\d)(am|pm)?$/i.exec(w))) return [...clock(m[1], m[2]), ...(m[3] ? spell(m[3].toLowerCase()) : +m[2] || /^[ap]\.?m/i.test(after) ? [] : ["o'clock"])];
  if ((m = /^(\d{1,2})[/.](\d{1,2})[/.](\d{2,4})$/.exec(w))) { let [a, b] = [+m[1], +m[2]]; if (w.includes(".") || a > 12) [a, b] = [b, a]; if (a && a <= 12) return [MONTHS[a - 1], ...nth(count(b)), ...(m[3].length === 4 ? year(+m[3]) : count(+m[3]))]; }
  if (w === "24/7") return ["twenty", "four", "seven"];
  if (w === "1/2" || w === "½") return ["half"];
  if ((m = /^(\d+)(st|nd|rd|th)$/i.exec(w))) return nth(count(+m[1]));
  if ((m = /^['’]?(\d{2,4})s$/.exec(w))) { const y = +m[1] > 999 ? year(+m[1]) : count(+m[1]), l = y[y.length - 1]; return [...y.slice(0, -1), l.endsWith("y") ? `${l.slice(0, -1)}ies` : `${l}s`]; }
  if (/^[+(]?\d[\d()-]*-[\d()-]*\d$/.test(w) && w.replace(/\D/g, "").length > 6) return digits(w.replace(/\D/g, ""));
  if ((m = /^#(\d+)$/.exec(w))) return ["number", ...count(+m[1])];
  if ((m = /^([$€£]?)(\d[\d,.]*)\+$/.exec(w))) return [...(m[1] ? price(m[1], m[2]) : amount(m[2])), "plus"];
  if ((m = /^(\d)K$/.exec(w))) return [ONES[+m[1]], "=k"]; // 4K is a picture, 10k is a number
  if ((m = /^(\d[\d,.]*)([a-z.%°]+)$/i.exec(w)) && UNITS[m[2].toLowerCase()]) { const u = UNITS[m[2].toLowerCase()]; return [...amount(m[1]), ...(m[1] === "1" && !/^(degrees|=)/.test(u) ? u.replace(/s\b/, "").replace(/^feet/, "foot") : u).split(" ")]; }
  if (/^\d[\d,]*(\.\d+)?$/.test(w)) return month(before) && +w < 32 && !/^\d+[%]/.test(after) ? nth(count(+w)) : amount(w, !/^(dollars|euros|pounds|people|customers|percent|photos|videos|miles|meters|km|kg)\b/i.test(after));
  if (/\d/.test(before) && UNITS[low] && !/^(d|x|s|k)$/.test(low)) return (before === "1" && !/^(degrees|=)/.test(UNITS[low]) ? UNITS[low].replace(/s\b/, "").replace(/^feet/, "foot") : UNITS[low]).split(" ");
  if (/^st$/i.test(w)) return [/^[A-Z]/.test(after) ? "saint" : "street"];
  if (/^no$/.test(low) && /^\d/.test(after) && /^N/.test(w)) return ["number"];
  if (SHORT[low] && (!DOTTED.has(low) || /\d/.test(before + after))) return SHORT[low].split(" ");
  if ((m = /^([#@])(.+)$/.exec(w))) return [m[1] === "#" ? "hashtag" : "at", ...read(m[2], "", "", shout)];
  if (/[^a-z']/i.test(w)) return w.split(/([-–—/&+.]|\d+(?:[.,]\d+)?)/).filter(Boolean).flatMap((p, i, all) => /^[-–—.]$/.test(p) ? (/\d$/.test(all[i - 1] ?? "") && /^\d/.test(all[i + 1] ?? "") ? ["to"] : []) : p === "/" ? [/\d/.test(all[i - 1] ?? "") ? "a" : "or"] : p === "&" ? ["and"] : p === "+" ? ["plus"] : /\d/.test(p) ? amount(p, all.length > 1 && /^\d{4}$/.test(p)) : p === "$" ? ["dollars"] : letters(p.replace(/[^a-z']/gi, ""), shout)).filter(Boolean);
  return letters(w, shout);
}

export function spoken(text: string): Spoken[] {
  const clean = text.slice(0, 400).normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[‘’ʼ`]/g, "'").replace(/ß/g, "ss").replace(/…/g, "...").replace(/[øØ]/g, "o").replace(/[æÆ]/g, "ae");
  const all = clean.match(/\S+|\n+/g) ?? [], caps = clean.replace(/[^A-Za-z]/g, ""), shout = caps.length > 8 && caps.replace(/[a-z]/g, "").length > caps.length * 0.7, out: Spoken[] = [];
  const bare = (s: string) => s.replace(/^[^\w$€£¥₹#@½']+|[^\w%°+$€£¥₹½']+$/g, "").replace(/^'(?!\d\ds)|'$/g, "");
  for (const [i, raw] of all.entries()) {
    const last = out[out.length - 1];
    if (raw[0] === "\n") { if (last && !last.stop) last.stop = "."; continue; }
    const w = bare(raw) || (/^[&+=@%]$/.test(raw) ? raw : ""), say = w ? read(w, bare(all[i - 1] ?? "").toLowerCase(), bare(all[i + 1] ?? ""), shout).filter((s) => /[a-z]/.test(s)) : [];
    const abbr = SHORT[w.toLowerCase()] && !DOTTED.has(w.toLowerCase()) || /^(st|no)$/i.test(w) || /^[a-z](\.[a-z])+$/i.test(w), end = raw.replace(/["')\]]+$/, "");
    const stop = /[?]!*$/.test(end) ? "?" : /!$/.test(end) ? "!" : /\.$/.test(end) ? (abbr && i < all.length - 1 && !/^[A-Z]/.test(all[i + 1]) || /^(mr|mrs|ms|dr|st)$/i.test(w) ? "" : ".") : /[,;:)\u2013\u2014-]$/.test(raw) ? "," : "";
    if (!say.length) { if (last && stop && !last.stop) last.stop = stop; continue; }
    if (/^[("\u201c\[]/.test(raw) && last && !last.stop && raw[0] === "(") last.stop = ",";
    out.push({ text: raw, say, stop });
  }
  if (out.length && !/[.?!]/.test(out[out.length - 1].stop)) out[out.length - 1].stop = ".";
  return out;
}
