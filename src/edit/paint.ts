// Draws on the film's picture: even light, the style's colours, how one shot becomes the next, and all words.
import { even } from "./frame.ts";
import type { Pen } from "./open.ts";
import { STYLES, type Join, type StyleId } from "./styles.ts";
import type { Wants } from "./wants.ts";
import type { Line } from "./words.ts";

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const soft = (t: number) => 1 - (1 - clamp(t)) ** 3;
export const FONT = '"Space Grotesk", system-ui, sans-serif'; // for letters the style's own font lacks
export const fontsOf = (s: StyleId) => [`${STYLES[s].words.weight} 60px ${STYLES[s].words.font}`, `700 60px ${FONT}`];

// Canvas blend modes, because a phone's Safari knows no canvas filters. light: how light this shot was filmed, 0 to 1.
export function grade(pen: Pen, w: number, h: number, style: StyleId, want: Pick<Wants, "light" | "warm" | "colour">, light: number) {
  const { look } = STYLES[style], c = pen.canvas;
  const lay = (how: GlobalCompositeOperation, much: number, what: string | CanvasImageSource | CanvasGradient) => {
    if (much < 0.01) return;
    pen.globalCompositeOperation = how; pen.globalAlpha = clamp(much);
    if (typeof what === "string" || what instanceof CanvasGradient) { pen.fillStyle = what; pen.fillRect(0, 0, w, h); } else pen.drawImage(what, 0, 0);
  };
  lay("screen", clamp((0.4 - light) * 1.5, 0, 0.45) + Math.max(0, want.light) * 0.4, c); // filmed too dark: up to the others
  lay("multiply", Math.max(0, -want.light) * 0.5, c);
  lay("soft-light", look.colour + Math.max(0, want.colour) * 0.5, c);
  lay("soft-light", look.soft, look.tint);
  lay("soft-light", Math.abs(want.warm) * 0.45, want.warm > 0 ? "#ff8a1f" : "#1f7dff");
  lay("saturation", Math.max(0, -want.colour), "#808080");
  if (look.edge) { const g = pen.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.45, w / 2, h / 2, Math.hypot(w, h) * 0.56); g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(1, `rgba(0,0,0,${look.edge})`); lay("source-over", 1, g); }
  pen.globalCompositeOperation = "source-over"; pen.globalAlpha = 1;
}

const JOIN: Record<Join, number> = { cut: 0, melt: 0.45, flash: 0.2, push: 0.3 }; // seconds
// The first moments of a shot, over its own picture. before: how the last shot ended.
export function join(pen: Pen, w: number, h: number, how: Join, before: CanvasImageSource, n: number, fps: number, frames: number, odd: boolean) {
  const last = Math.min(JOIN[how] * fps, frames * 0.5);
  if (n >= last) return;
  const p = soft((n + 1) / (last + 1));
  if (how === "melt") { pen.globalAlpha = 1 - p; pen.drawImage(before, 0, 0); }
  if (how === "push") pen.drawImage(before, odd ? -w * p : 0, odd ? 0 : -h * p);
  if (how === "flash") { pen.globalAlpha = 0.7 * (1 - p); pen.fillStyle = "#fff"; pen.fillRect(0, 0, w, h); }
  pen.globalAlpha = 1;
}

// The words broken into lines that fit: smaller until there are few enough; if even small a word is too wide, between its letters.
function fit(pen: Pen, words: string, weight: number, font: string, from: number, room: number, most: number): { rows: string[]; px: number } {
  let px = from, rows: string[] = [];
  for (const split of [false, true]) for (px = from; px >= (split ? 22 : Math.round(from * 0.45)); px -= 3) {
    pen.font = `${weight} ${px}px ${font}, ${FONT}`;
    rows = even(words, (l) => pen.measureText(l).width, room, split);
    if (rows.length <= most && rows.every((r) => pen.measureText(r).width <= room)) return { rows, px };
  }
  return { rows, px: px + 3 };
}

// Big words: at the start over the picture, at the end over a darkened one. Clear of the buttons phones lay over a video.
// t: seconds since they began, left: seconds until they are gone (Infinity: they stay).
export function big(pen: Pen, w: number, h: number, words: string, style: StyleId, t: number, left: number, closing = false) {
  const s = STYLES[style].words, tall = h > w * 1.5, side = w * 0.1, room = w - side * 2, gone = clamp(left / 0.2), middle = closing || s.place === "middle";
  const text = s.caps ? words.toLocaleUpperCase() : words, pad = s.bar && !closing ? 0.16 : 0, { rows, px } = fit(pen, text, s.weight, s.font, Math.round(Math.min(w, h) * s.size), room - Math.min(w, h) * s.size * pad * 2, 4);
  const line = px * (pad ? 1.3 : 1.12), high = rows.length * line, top = middle ? h * (tall ? 0.45 : 0.5) - high / 2 : h * (tall ? 0.74 : 0.88) - high;
  if (closing) { pen.fillStyle = `rgba(8,6,14,${0.62 * soft(t / 0.35)})`; pen.fillRect(0, 0, w, h); } else if (!pad) {
    const g = pen.createLinearGradient(0, top - px * 2, 0, middle ? top + high + px * 2 : h), dark = `rgba(0,0,0,${(middle ? 0.42 : 0.55) * gone})`;
    g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(0.45, dark); g.addColorStop(1, middle ? "rgba(0,0,0,0)" : `rgba(0,0,0,${0.3 * gone})`);
    pen.fillStyle = g; pen.fillRect(0, 0, w, h);
  }
  pen.textBaseline = "alphabetic"; pen.textAlign = "left";
  const space = pen.measureText(" ").width;
  let n = 0;
  rows.forEach((row, r) => {
    const wide = pen.measureText(row).width, y = top + (r + (pad ? 0.9 : 0.8)) * line;
    let x = middle ? (w - wide) / 2 : side + px * pad;
    if (pad) { const e = soft((t - 0.06 - r * 0.1) / 0.28); pen.globalAlpha = gone; pen.fillStyle = s.bar!; const from = Math.round(top + r * line); pen.fillRect(side, from, (wide + px * pad * 2) * e, Math.round(top + (r + 1) * line) - from); } // whole dots, or a hairline shows between two rows
    for (const word of row.split(" ")) {
      const e = soft((t - 0.1 - n++ * (closing ? 0.07 : 0.11)) / 0.26);
      pen.globalAlpha = e * gone; pen.fillStyle = pad ? "#16130a" : "#fff";
      pen.fillText(word, x, y + (1 - e) * px * 0.4);
      x += pen.measureText(word).width + space;
    }
  });
  pen.globalAlpha = 1;
}

// What is said, a line at a time; the word being said is lit.
export function caption(pen: Pen, w: number, h: number, l: Line, style: StyleId, t: number) {
  const talk = style === "talk", s = STYLES[talk ? "talk" : "product"].words, px0 = Math.round(Math.min(w, h) * (talk ? 0.08 : 0.06)), tall = h > w * 1.5, text = l.words.map((x) => x.text).join(" ");
  const { rows, px } = fit(pen, text, s.weight, s.font, px0, w * 0.8, 2), line = px * 1.2, top = h * (tall ? 0.72 : 0.9) - rows.length * line, space = pen.measureText(" ").width;
  pen.textBaseline = "alphabetic"; pen.textAlign = "left"; pen.lineJoin = "round"; pen.lineWidth = px * 0.2; pen.strokeStyle = "rgba(10,8,18,.88)";
  // A word cut between its letters is one word in two rows: the rows are walked letter by letter.
  const lit = [...l.words].reverse().find((x) => t >= x.at), before = lit ? l.words.slice(0, l.words.indexOf(lit)).reduce((a, x) => a + x.text.replace(/\s/g, "").length, 0) : -1, after = lit ? before + lit.text.replace(/\s/g, "").length : -1;
  let seen = 0;
  rows.forEach((row, r) => {
    let x = (w - pen.measureText(row).width) / 2;
    const y = top + (r + 0.85) * line;
    for (const word of row.split(" ")) {
      pen.strokeText(word, x, y);
      pen.fillStyle = seen >= before && seen < after ? "#ffd02e" : "#fff";
      pen.fillText(word, x, y);
      seen += word.length; x += pen.measureText(word).width + space;
    }
  });
}
