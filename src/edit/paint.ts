// Draws on the film's picture: even light, the style's colours, how one shot becomes the next, and all words.
import { clamp, fit, FONT, soft } from "./letters.ts";
import { contrast, lookOf, type Look, type LookId } from "./looks.ts";
import type { Box } from "./frame.ts";
import type { Pen } from "./open.ts";
import { JOINS, STYLES, type Join, type StyleId } from "./styles.ts";
import type { Wants } from "./wants.ts";
import type { Line } from "./words.ts";

export const fontsOf = (k: Look) => [`${k.weight} 60px ${k.font}`, `700 60px ${FONT}`];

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

// The first moments of a shot, over its own picture. before: how the last shot ended. The cut falls where the movement is
// fastest, so the new shot only has to come to rest. Wipe, circle and zoom are drawn after the shaders of our Video Lab.
export function join(pen: Pen, w: number, h: number, how: Join, before: CanvasImageSource, n: number, fps: number, frames: number, odd: boolean) {
  const last = Math.min(JOINS[how].seconds * fps, frames * 0.5);
  if (n >= last) return;
  const p = soft((n + 1) / (last + 1)), gone = 1 - p, unit = Math.min(w, h), self = pen.canvas;
  if (how === "melt") { pen.globalAlpha = gone; pen.drawImage(before, 0, 0); }
  if (how === "push") pen.drawImage(before, odd ? -w * p : 0, odd ? 0 : -h * p);
  if (how === "flash") { pen.globalAlpha = 0.7 * gone; pen.fillStyle = "#fff"; pen.fillRect(0, 0, w, h); }
  if (how === "wipe" || how === "circle") {
    pen.save(); pen.beginPath();
    const lean = h * 0.18, x = -lean + (w + lean * 2) * p, r = Math.hypot(w, h) * 0.52 * p;
    if (how === "wipe") { pen.moveTo(x + lean, 0); pen.lineTo(w + lean * 2, 0); pen.lineTo(w + lean * 2, h); pen.lineTo(x - lean, h); pen.closePath(); } else { pen.rect(0, 0, w, h); pen.arc(w / 2, h / 2, r, 0, Math.PI * 2, true); }
    pen.clip("evenodd"); pen.drawImage(before, 0, 0); pen.restore();
    pen.strokeStyle = "#fff"; pen.lineWidth = unit * 0.022 * gone + 1; pen.beginPath();
    if (how === "wipe") { pen.moveTo(x + lean, 0); pen.lineTo(x - lean, h); } else pen.arc(w / 2, h / 2, r, 0, Math.PI * 2);
    pen.stroke();
  }
  if (how === "zoom") { // both pictures rush towards the eye, smeared from the middle
    for (const k of [0.1, 0.2, 0.3]) { const z = 1 + k * gone; pen.globalAlpha = 0.45 * gone; pen.drawImage(self, (w - w * z) / 2, (h - h * z) / 2, w * z, h * z); }
    for (const k of [0, 0.12, 0.24]) { const z = 1 + 0.9 * p + k; pen.globalAlpha = gone ** 2 * (k ? 0.4 : 0.9); pen.drawImage(before, (w - w * z) / 2, (h - h * z) / 2, w * z, h * z); }
  }
  if (how === "whip") { // one strip of two pictures, pulled sideways; fast is smeared
    const way = odd ? 1 : -1, x = way * w * p, smear = unit * 0.2 * gone;
    pen.drawImage(self, x - way * w, 0); pen.drawImage(before, x, 0);
    for (let i = 1; i < 6; i++) { pen.globalAlpha = 1 / (i + 1); pen.drawImage(self, way * smear * (i / 5 - 0.5), 0); }
  }
  if (how === "glow") { // warm light runs across the lens and hides the change
    pen.globalAlpha = gone ** 1.5; pen.drawImage(before, 0, 0);
    const x = w * (odd ? 1.1 - 0.9 * p : -0.1 + 0.9 * p), g = pen.createRadialGradient(x, h * 0.4, 0, x, h * 0.4, Math.max(w, h) * 0.8), a = (v: number) => (v * Math.sin(Math.PI * (0.25 + 0.75 * p))).toFixed(3);
    g.addColorStop(0, `rgba(255,236,190,${a(0.95)})`); g.addColorStop(0.3, `rgba(255,150,60,${a(0.65)})`); g.addColorStop(0.7, `rgba(210,50,40,${a(0.25)})`); g.addColorStop(1, "rgba(120,0,40,0)");
    pen.globalCompositeOperation = "screen"; pen.globalAlpha = 1; pen.fillStyle = g; pen.fillRect(0, 0, w, h); pen.globalCompositeOperation = "source-over";
  }
  pen.globalAlpha = 1;
}

// Big words: at the start over the picture, at the end over a darkened one. Clear of the buttons phones lay over a video.
// t: seconds since they began, left: seconds until they are gone (Infinity: they stay). behind: what comes between the dark and the closing words.
export function big(pen: Pen, w: number, h: number, words: string, style: StyleId, s: Look, t: number, left: number, closing = false, behind?: () => void, above = false, corner?: Box) {
  const own = STYLES[style].words, tall = h > w * 1.5, gone = clamp(left / 0.2), dressed = closing && s.name !== STYLES[style].name, middle = closing || own.place === "middle";
  const text = s.caps ? words.toLocaleUpperCase() : words, pad = s.bar && !closing ? 0.16 : 0, laid = (side: number, room: number) => {
  const { rows, px } = fit(pen, text, s.weight, s.font, Math.round(Math.min(w, h) * s.size), room - Math.min(w, h) * s.size * pad * 2, 4);
  const line = px * (pad ? 1.3 : 1.12), high = rows.length * line, top = above && !closing ? h * (tall ? 0.15 : 0.07) : middle ? h * (tall ? 0.45 : 0.5) - high / 2 : h * (tall ? 0.74 : 0.88) - high;
  return { side, room, rows, px, line, high, top };
  };
  let at = laid(w * 0.1, w * 0.8);
  if (corner && !closing && at.top < corner.y + corner.h && at.top + at.high > corner.y) { const gap = w * 0.04, left = corner.x + corner.w / 2 < w / 2, from = left ? corner.x + corner.w + gap : w * 0.06; at = laid(from, (left ? w * 0.94 : corner.x - gap) - from); } // beside the picture in the corner, not over it
  const { side, room, rows, px, line, high, top } = at;
  if (closing) { pen.globalAlpha = (dressed ? 0.86 : 0.62) * soft(t / 0.35); pen.fillStyle = dressed ? s.panel : "#08060e"; pen.fillRect(0, 0, w, h); pen.globalAlpha = 1; if (behind) { behind(); pen.font = `${s.weight} ${px}px ${s.font}, ${FONT}`; } } else if (!pad) {
    const g = pen.createLinearGradient(0, top - px * 2, 0, middle ? top + high + px * 2 : h), dark = `rgba(0,0,0,${(middle ? 0.42 : 0.55) * gone})`;
    g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(0.45, dark); g.addColorStop(1, middle ? "rgba(0,0,0,0)" : `rgba(0,0,0,${0.3 * gone})`);
    pen.fillStyle = g; pen.fillRect(0, 0, w, h);
  }
  pen.textBaseline = "alphabetic"; pen.textAlign = "left";
  const space = pen.measureText(" ").width;
  let n = 0;
  rows.forEach((row, r) => {
    const wide = pen.measureText(row).width, y = top + (r + (pad ? 0.9 : 0.8)) * line;
    let x = middle ? side + (room - wide) / 2 : side + px * pad;
    if (pad) { const e = soft((t - 0.06 - r * s.step) / s.enter); pen.globalAlpha = gone; pen.fillStyle = s.bar!; const from = Math.round(top + r * line); pen.fillRect(Math.round(x - px * pad), from, (wide + px * pad * 2) * e, Math.round(top + (r + 1) * line) - from); } // whole dots, or a hairline shows between two rows
    for (const word of row.split(" ")) {
      const e = soft((t - 0.1 - n++ * s.step) / s.enter);
      pen.globalAlpha = e * gone; pen.fillStyle = closing ? (dressed ? s.ink : "#fff") : s.on;
      if (s.glow) { pen.shadowColor = s.accent; pen.shadowBlur = s.glow * px; }
      pen.fillText(word, x, y + (1 - e) * px * s.rise); pen.shadowBlur = 0;
      x += pen.measureText(word).width + space;
    }
  });
  pen.globalAlpha = 1;
}

// What is said, a line at a time; the word being said is lit.
export function caption(pen: Pen, w: number, h: number, l: Line, style: StyleId, look: LookId, t: number) {
  const talk = style === "talk", s = lookOf(talk ? "talk" : "product", look), px0 = Math.round(Math.min(w, h) * (talk ? 0.08 : 0.06)), tall = h > w * 1.5, text = l.words.map((x) => x.text).join(" ");
  const { rows, px } = fit(pen, text, s.weight, s.font, px0, w * 0.8, 2), line = px * 1.2, top = h * (tall ? 0.72 : 0.9) - rows.length * line, space = pen.measureText(" ").width;
  pen.textBaseline = "alphabetic"; pen.textAlign = "left"; pen.lineJoin = "round"; pen.lineWidth = px * 0.2; pen.strokeStyle = "rgba(10,8,18,.88)";
  // A word cut between its letters is one word in two rows: the rows are walked letter by letter.
  const lit = [...l.words].reverse().find((x) => t >= x.at), before = lit ? l.words.slice(0, l.words.indexOf(lit)).reduce((a, x) => a + x.text.replace(/\s/g, "").length, 0) : -1, after = lit ? before + lit.text.replace(/\s/g, "").length : -1;
  const bright = look === "style" ? "#ffd02e" : [s.accent, s.second].find((c) => contrast(c, "#0a0812") > 6) ?? "#ffd02e";
  const keys = l.words.reduce<{ n: number; from: number[] }>((a, x) => { const long = x.text.replace(/\s/g, "").length; if (x.key) for (let i = 0; i < long; i++) a.from[a.n + i] = 1; a.n += long; return a; }, { n: 0, from: [] }).from, strong = look === "style" ? "#4dffa6" : bright;
  let seen = 0;
  rows.forEach((row, r) => {
    let x = (w - pen.measureText(row).width) / 2;
    const y = top + (r + 0.85) * line;
    for (const word of row.split(" ")) {
      const on = seen >= before && seen < after, wide = pen.measureText(word).width, big = on ? 1 + 0.1 * (1 - soft((t - lit!.at) / 0.16)) : 1; // the word being said jumps a little
      pen.save(); pen.translate(x + wide / 2, y - px * 0.35); pen.scale(big, big);
      pen.strokeText(word, -wide / 2, px * 0.35); pen.fillStyle = keys[seen] ? strong : on ? bright : "#fff"; pen.fillText(word, -wide / 2, px * 0.35); pen.restore();
      seen += word.length; x += pen.measureText(word).width + space;
    }
  });
}
