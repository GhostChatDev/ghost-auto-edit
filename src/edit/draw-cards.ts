// Draws a moving card from its own clock alone (t: seconds since it came, left: seconds until it goes), so the same moment is
// always the same picture: in the app, in the studio, and in a HyperFrames page that is sought back and forth.
import { COUNT, FIRST, numberIn, type Card } from "./cards.ts";
import { onto, type Look } from "./looks.ts";
import { clamp, fit, FONT, soft, type Ink } from "./letters.ts";

type Box = { x: number; y: number; w: number; h: number };
const back = (t: number) => { const x = clamp(t) - 1; return 1 + 2.2 * x ** 3 + 1.2 * x ** 2; }; // a little too far, then home
const veil = (hex: string, much: number) => `${hex}${Math.round(clamp(much) * 255).toString(16).padStart(2, "0")}`;

// captions: they are on, so the card stays above their place. above: a face is in the middle, so the card stays over it.
export function drawCard(pen: Ink, w: number, h: number, c: Card, k: Look, t: number, left: number, captions = false, above = false) {
  const tall = h > w * 1.5, unit = Math.min(w, h), side = Math.round(w * (tall ? 0.1 : 0.08)), gone = clamp(left / 0.18), come = (wait = 0) => soft((t - wait) / k.enter);
  const area: Box = { x: side, y: h * (tall ? 0.13 : 0.08), w: w - side * 2, h: h * (tall ? (captions ? 0.53 : 0.57) : captions ? 0.66 : 0.82) };
  if (above && c.kind !== "words" && c.kind !== "count") Object.assign(area, { y: h * (tall ? 0.1 : 0.05), h: h * (tall ? 0.17 : 0.24) });
  const up = (s?: string) => (k.caps ? (s ?? "").toLocaleUpperCase() : (s ?? "")).trim(), font = (px: number) => { pen.font = `${k.weight} ${Math.round(px)}px ${k.font}, ${FONT}`; };
  const shine = (colour: string, px: number, much = 1) => { pen.shadowColor = k.glow ? colour : "transparent"; pen.shadowBlur = k.glow * px * much; };
  const write = (s: string, x: number, y: number, colour: string, e: number, px: number, glow = true) => { pen.globalAlpha = clamp(e) * gone; pen.fillStyle = colour; if (glow) shine(colour, px); pen.fillText(s, x, y + (1 - clamp(e)) * px * k.rise); pen.shadowBlur = 0; };
  const block = (b: Box, colour: string, e = 1, round = 0) => { pen.globalAlpha = gone * clamp(e); pen.fillStyle = colour; pen.beginPath(); pen.roundRect(b.x, b.y, Math.max(0, b.w), Math.max(0, b.h), Math.min(round, b.h / 2, b.w / 2)); pen.fill(); };
  const grid = (b: Box, e: number) => { if (!k.grid) return; pen.save(); pen.globalAlpha = 0.14 * gone * e; pen.strokeStyle = k.soft; pen.lineWidth = Math.max(1, unit / 700); pen.beginPath(); pen.rect(b.x, b.y, b.w, b.h); pen.clip(); pen.beginPath(); for (let x = b.x + unit / 14; x < b.x + b.w; x += unit / 14) { pen.moveTo(x, b.y); pen.lineTo(x, b.y + b.h); } for (let y = b.y + unit / 14; y < b.y + b.h; y += unit / 14) { pen.moveTo(b.x, y); pen.lineTo(b.x + b.w, y); } pen.stroke(); pen.restore(); };
  // A panel as high as what stands on it, in the middle of the area; it comes up from a little below. Too high: all of it is drawn smaller.
  const panel = (high: number, rows = area.w): Box => { const wide = Math.min(area.w, Math.max(rows + unit * 0.16, area.w * 0.42)), full = wide > area.w * 0.8; if (high > area.h) { const z = area.h / high, mid = area.y + area.h / 2; pen.translate((w / 2) * (1 - z), mid * (1 - z)); pen.scale(z, z); } const b = { x: full ? area.x : (w - wide) / 2, w: full ? area.w : wide, h: high, y: area.y + (area.h - high) / 2 + (1 - come()) * unit * 0.06 }; if (!k.grid) { pen.shadowColor = "rgba(0,0,0,.35)"; pen.shadowBlur = unit * 0.04; } block(b, veil(k.panel, 0.95), come(), unit * 0.14 * k.corner); pen.shadowBlur = 0; grid(b, come()); return b; };
  pen.save(); pen.textBaseline = "alphabetic"; pen.textAlign = "left";
  const measure = (px: number, rows: string[]) => { font(px); return Math.max(0, ...rows.map((r) => pen.measureText(r).width)); };
  const fits = (s: string, px: number, room: number, most: number) => fit(pen, s, k.weight, k.font, Math.round(px), room, most);

  // Several lines in one size: the largest that every one of them fits with.
  const alike = (all: string[], from: number, room: number, most: number): { px: number; rows: string[][] } => { for (let px = from; ; ) { const got = all.map((x) => fits(x, px, room, most)), least = Math.min(...got.map((x) => x.px)); if (least >= px || px < 8) return { px, rows: got.map((x) => x.rows) }; px = least; } };

  if (c.kind === "words") {
    const all = { x: 0, y: 0, w, h }, pace = Math.max(0.16, k.step * 2), { rows, px } = fits(up(c.text), unit * 0.15, area.w, tall ? 6 : 3), line = px * 1.12, top = area.y + (area.h - rows.length * line) / 2, space = pen.measureText(" ").width, count = rows.join(" ").split(" ").length, lit = Math.floor((t - 0.05) / pace);
    block(all, veil(k.panel, 0.66), come()); grid(all, come());
    let n = 0;
    rows.forEach((row, r) => { let x = (w - pen.measureText(row).width) / 2; for (const word of row.split(" ")) { write(word, x, top + (r + 0.82) * line, n === lit && lit < count ? k.accent : k.ink, soft((t - 0.05 - n * pace) / Math.min(0.26, k.enter)), px); x += pen.measureText(word).width + space; n++; } });
  }
  if (c.kind === "count") {
    const from = FIRST(c), n = Math.floor(t / COUNT), here = t - n * COUNT, x = w / 2, y = area.y + area.h / 2, r = unit * 0.25, last = n >= from, pop = last ? back((t - from * COUNT) / 0.3) : back(here / 0.24);
    block({ x: 0, y: 0, w, h }, veil(k.panel, 0.6), come()); pen.globalAlpha = gone;
    if (!last) {
      pen.lineWidth = unit * 0.018; pen.strokeStyle = veil(k.soft, 0.4); pen.beginPath(); pen.arc(x, y, r, 0, Math.PI * 2); pen.stroke();
      shine(k.accent, unit * 0.2); pen.strokeStyle = k.accent; pen.beginPath(); pen.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - clamp(here / COUNT))); pen.stroke(); pen.shadowBlur = 0;
    }
    const word = last ? up(c.text || "Go") : String(from - n), { rows, px } = fits(word, unit * (last ? 0.24 : 0.3), last ? area.w : r * 1.6, 2);
    pen.textAlign = "center"; pen.translate(x, y); pen.scale(pop, pop); rows.forEach((row, i) => write(row, 0, (i - (rows.length - 1) / 2) * px * 1.1 + px * 0.36, last ? k.accent : k.ink, 1, px));
  }
  if (c.kind === "name") {
    const { rows, px } = fits(up(c.text), unit * 0.07, area.w * 0.84, 2), wide = Math.max(...rows.map((r) => pen.measureText(r).width)), sub = c.sub?.trim() ? fits(c.sub.trim(), unit * 0.042, area.w * 0.84, 1) : null, small = sub ? Math.max(...sub.rows.map((r) => pen.measureText(r).width)) : 0;
    const pad = unit * 0.035, high = pad * 1.5 + rows.length * px * 1.12 + (sub ? sub.rows.length * sub.px * 1.3 : 0), b = { x: side, w: Math.max(wide, small) + pad * 2.4, h: high, y: h * (tall ? (captions ? 0.62 : 0.74) : captions ? 0.72 : 0.88) - high }, e = come();
    block({ ...b, w: b.w * e }, veil(k.panel, 0.95), 1, unit * 0.06 * k.corner); shine(k.accent, unit * 0.06); block({ ...b, w: unit * 0.012 }, k.accent, 1); pen.shadowBlur = 0;
    pen.beginPath(); pen.rect(b.x, b.y, b.w * e, b.h); pen.clip();
    font(px); rows.forEach((r, i) => write(r, b.x + pad * 1.3, b.y + pad * 0.7 + (i + 0.85) * px * 1.12, k.ink, come(k.enter * 0.45 + i * k.step), px, false));
    if (sub) { font(sub.px); sub.rows.forEach((r, i) => write(r, b.x + pad * 1.3, b.y + pad * 0.7 + rows.length * px * 1.12 + (i + 0.9) * sub.px * 1.3, k.soft, come(k.enter * 0.45 + k.step * 2), sub.px, false)); }
  }
  if (c.kind === "price") {
    const { rows, px } = fits(up(c.text), unit * 0.15, area.w * 0.8, (c.text ?? "").length > 14 ? 3 : 1), wide = Math.max(...rows.map((r) => pen.measureText(r).width)), pad = px * 0.32, high = px * (0.24 + rows.length * 1.1), sub = c.sub?.trim(), name = sub ? fits(up(sub), unit * 0.055, area.w * 0.84, 2) : null, e = back(t / Math.max(0.3, k.enter));
    const x = side, y = h * (tall ? (captions ? 0.62 : 0.72) : captions ? 0.72 : 0.86) - high, colour = onto(k.accent);
    pen.save(); pen.translate(x + (wide + pad * 2) / 2, y + high / 2); pen.rotate((-3 * Math.PI) / 180); pen.scale(Math.max(0, e), Math.max(0, e)); shine(k.accent, unit * 0.1);
    block({ x: -(wide + pad * 2) / 2, y: -high / 2, w: wide + pad * 2, h: high }, k.accent, 1, px * k.corner); pen.shadowBlur = 0; font(px); rows.forEach((row, i) => write(row, -wide / 2, (i - (rows.length - 1) / 2) * px * 1.1 + px * 0.36, colour, 1, px, false)); pen.restore();
    if (name) { font(name.px); const broad = Math.max(...name.rows.map((r) => pen.measureText(r).width)), tallness = name.rows.length * name.px * 1.2, top = y - tallness - px * 0.42, a = come(k.step * 2); block({ x, y: top - name.px * 0.28, w: (broad + name.px * 0.9) * a, h: tallness + name.px * 0.4 }, veil(k.panel, 0.95), 1, name.px * k.corner); name.rows.forEach((r, i) => write(r, x + name.px * 0.45, top + (i + 0.86) * name.px * 1.2, k.ink, come(k.step * 3), name.px, false)); }
  }
  if (c.kind === "quote") {
    const pad = unit * 0.07, room = area.w - pad * 2, { rows, px } = fits((c.text ?? "").trim(), unit * ((c.text ?? "").length < 40 ? 0.11 : 0.085), room, tall ? 7 : 4), by = c.sub?.trim() ? fits(c.sub.trim(), unit * 0.045, room, 2) : null, mark = unit * 0.1, high = pad * 2 + mark + rows.length * px * 1.2 + (by ? by.px * 1.1 + by.rows.length * by.px * 1.25 : 0), b = panel(high, Math.max(measure(px, rows), by ? measure(by.px, by.rows) : 0));
    pen.fillStyle = k.accent; pen.globalAlpha = come(0.05) * gone; shine(k.accent, unit * 0.1);
    for (const i of [0, 1]) { const x = b.x + pad + i * mark * 0.62, y = b.y + pad; pen.beginPath(); pen.arc(x + mark * 0.22, y + mark * 0.42, mark * 0.22, 0, Math.PI * 2); pen.moveTo(x, y + mark * 0.42); pen.quadraticCurveTo(x, y + mark * 0.02, x + mark * 0.4, y); pen.lineTo(x + mark * 0.4, y + mark * 0.1); pen.quadraticCurveTo(x + mark * 0.2, y + mark * 0.14, x + mark * 0.2, y + mark * 0.3); pen.fill(); } // the mark is drawn, so every font has the same
    pen.shadowBlur = 0; font(px); rows.forEach((r, i) => write(r, b.x + pad, b.y + pad + mark + (i + 0.85) * px * 1.2, k.ink, come(0.12 + i * k.step), px));
    if (by) { const y = b.y + pad + mark + rows.length * px * 1.2 + by.px * 0.55, e = come(0.2 + rows.length * k.step); block({ x: b.x + pad, y, w: unit * 0.09 * e, h: unit * 0.007 }, k.accent, 1); font(by.px); by.rows.forEach((r, i) => write(r, b.x + pad, y + by.px * 0.3 + (i + 1) * by.px * 1.25, k.soft, e, by.px, false)); }
  }
  if (c.kind === "points") {
    const pad = unit * 0.07, room = area.w - pad * 2, head = c.text?.trim() ? fits(up(c.text), unit * 0.085, room, 2) : null, items = (c.items ?? []).slice(0, 4).map((x) => fits(x, unit * 0.058, room - unit * 0.1, 2)), { px, rows } = alike((c.items ?? []).slice(0, 4), Math.min(...items.map((i) => i.px)), room - unit * 0.1, 2), gap = px * 0.5;
    const high = pad * 2 + (head ? head.rows.length * head.px * 1.15 + px * 0.5 : 0) + rows.reduce((a, r) => a + r.length * px * 1.2, 0) + gap * (rows.length - 1), b = panel(high, Math.max(head ? measure(head.px, head.rows) : 0, measure(px, rows.flat()) + unit * 0.1));
    let y = b.y + pad;
    if (head) { font(head.px); head.rows.forEach((r, i) => write(r, b.x + pad, y + (i + 0.85) * head.px * 1.15, k.ink, come(0.08 + i * k.step), head.px)); y += head.rows.length * head.px * 1.15 + px * 0.5; }
    rows.forEach((r, i) => {
      const wait = 0.3 + i * Math.max(0.22, k.step * 2.4), e = back((t - wait) / 0.3), x = b.x + pad + px * 0.42, mid = y + px * 0.58, s = px * 0.42 * Math.max(0, e);
      block({ x: x - s, y: mid - s, w: s * 2, h: s * 2 }, k.accent, t > wait ? 1 : 0, px * Math.max(k.corner, 0.05));
      pen.globalAlpha = t > wait ? gone : 0; pen.strokeStyle = onto(k.accent); pen.lineWidth = px * 0.13; pen.lineCap = pen.lineJoin = "round"; pen.beginPath(); pen.moveTo(x - s * 0.48, mid); pen.lineTo(x - s * 0.1, mid + s * 0.38); pen.lineTo(x + s * 0.5, mid - s * 0.36); pen.stroke();
      font(px); r.forEach((line, j) => write(line, b.x + pad + unit * 0.1, y + (j + 0.85) * px * 1.2, k.ink, come(wait), px, false)); y += r.length * px * 1.2 + gap;
    });
  }
  if (c.kind === "number") {
    const pad = unit * 0.07, room = area.w - pad * 2, n = numberIn(c.text ?? "")!, whole = (c.text ?? "").trim(), { px } = fits(whole, unit * 0.26, room, 1), sub = c.sub?.trim() ? fits(up(c.sub), unit * 0.06, room, 2) : null, b = panel(pad * 1.7 + px * 1.02 + (sub ? sub.rows.length * sub.px * 1.25 : 0), Math.max(measure(px, [whole]), sub ? measure(sub.px, sub.rows) : 0));
    const e = soft((t - 0.1) / 1.1), now = t > 1.2 ? whole : `${n.before}${n.at(n.value * e)}${n.after}`, land = 1 + 0.06 * Math.sin(Math.PI * clamp((t - 1.15) / 0.22));
    font(px); pen.textAlign = "center"; pen.save(); pen.translate(w / 2, b.y + pad * 0.85 + px * 0.82); pen.scale(land, land); write(now, 0, 0, k.accent, come(0.05), px); pen.restore();
    if (sub) { font(sub.px); sub.rows.forEach((r, i) => write(r, w / 2, b.y + pad * 0.85 + px * 1.02 + (i + 0.9) * sub.px * 1.25, k.ink, come(0.3 + i * k.step), sub.px, false)); }
  }
  if (c.kind === "bars") {
    const pad = unit * 0.07, room = area.w - pad * 2, head = c.text?.trim() ? fits(up(c.text), unit * 0.075, room, 2) : null, v = c.values ?? [], names = c.items ?? [], top = Math.max(...v, 1e-9), most = v.indexOf(top), gap = room * 0.05, wide = (room - gap * (v.length - 1)) / v.length, label = Math.min(unit * 0.045, ...names.map((x) => fits(x, unit * 0.045, wide, 1).px)), plot = Math.min(unit * 0.55, area.h * 0.5), say = (x: number) => x.toFixed(Number.isInteger(x) ? 0 : 1), numbers = Math.min(unit * 0.05, ...v.map((x) => fits(say(x), unit * 0.05, wide + gap * 0.6, 1).px));
    const b = panel(pad * 2 + (head ? head.rows.length * head.px * 1.15 + numbers * 0.5 : 0) + numbers * 1.4 + plot + label * 1.7);
    let y = b.y + pad;
    if (head) { font(head.px); head.rows.forEach((r, i) => write(r, b.x + pad, y + (i + 0.85) * head.px * 1.15, k.ink, come(0.08 + i * k.step), head.px)); y += head.rows.length * head.px * 1.15 + numbers * 0.5; }
    const base = y + numbers * 1.4 + plot; pen.textAlign = "center";
    v.forEach((x, i) => { const e = soft((t - 0.25 - i * Math.max(0.1, k.step)) / 0.6), high = plot * (x / top) * e, at = b.x + pad + i * (wide + gap), colour = i === most ? k.accent : k.soft; shine(colour, unit * 0.06, 0.6); block({ x: at, y: base - high, w: wide, h: high }, colour, 1, wide * 0.3 * k.corner); pen.shadowBlur = 0; font(numbers); write(e < 1 && Number.isInteger(x) ? say(Math.round(x * e)) : (x * e).toFixed(Number.isInteger(x) ? 0 : 1), at + wide / 2, base - high - numbers * 0.35, k.ink, e * 2, numbers, false); font(label); write(names[i], at + wide / 2, base + label * 1.35, k.ink, come(0.15 + i * k.step), label, false); });
    block({ x: b.x + pad, y: base, w: room, h: Math.max(2, unit * 0.004) }, k.ink, come());
  }
  pen.restore(); pen.globalAlpha = 1;
}

// Paper that flies at the closing words: always the same pieces for the same film. t: seconds since they began.
export function confetti(pen: Ink, w: number, h: number, k: Look, t: number, seed = 1) {
  const unit = Math.min(w, h), rnd = (n: number) => { const x = Math.sin(n * 127.1 + seed * 311.7) * 43758.5453; return x - Math.floor(x); }, colours = [k.accent, k.second, "#ffffff", k.ink === "#ffffff" ? "#ff5d8f" : k.ink];
  pen.save();
  for (let i = 0; i < 110; i++) {
    const left = i % 2 === 0, age = t - 0.05 - rnd(i) * 0.35;
    if (age <= 0) continue;
    const go = (0.12 + rnd(i + 500) * 1.05) * w * (left ? 1 : -1), drag = (1 - Math.exp(-age * 2.1)) / 2.1, x = (left ? -0.02 : 1.02) * w + go * drag * 2 + Math.sin(age * 3 + i) * unit * 0.015, y = h * (0.78 + rnd(i + 90) * 0.1) - h * (0.75 + rnd(i + 200) * 0.75) * drag * 1.9 + h * 0.2 * age ** 2, size = unit * (0.012 + rnd(i + 300) * 0.014), turn = age * (3 + rnd(i + 400) * 7) + i;
    if (y > h + size * 2) continue;
    pen.globalAlpha = 1; pen.fillStyle = colours[i % colours.length]; pen.setTransform(Math.cos(turn), Math.sin(turn), -Math.sin(turn) * Math.cos(turn * 1.3), Math.cos(turn) * Math.cos(turn * 1.3), x, y); pen.fillRect(-size / 2, -size, size, size * 1.9);
  }
  pen.restore(); pen.globalAlpha = 1;
}
