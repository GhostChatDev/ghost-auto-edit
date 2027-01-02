// The person's own mark: a small name, a small picture or both, in a corner of the whole film. Words and cards are drawn over it.
import { FONT } from "./letters.ts";
export const MARK_PLACES = ["top left", "top right", "bottom left", "bottom right"] as const;
export type MarkPlace = (typeof MARK_PLACES)[number];
export type Mark = { text: string; picture?: ImageBitmap; place: MarkPlace };

// On a tall film the apps lay their own buttons over the top tenth, the lower fifth and the right edge: it stays clear of them.
export function drawMark(pen: CanvasRenderingContext2D, w: number, h: number, m: Mark) {
  const unit = Math.min(w, h), tall = h > w * 1.5, text = m.text.trim(), px = Math.round(unit * 0.034), side = Math.round(w * 0.05), high = text ? px * 2 : px * 3.2, top = m.place.startsWith("top"), left = m.place.endsWith("left");
  const p = m.picture, s = p ? Math.min(high / p.height, (unit * 0.24) / p.width) : 0, pw = p ? p.width * s : 0, ph = p ? p.height * s : 0, gap = p && text ? px * 0.5 : 0;
  pen.save(); pen.font = `600 ${px}px ${FONT}`; pen.textBaseline = "middle"; pen.textAlign = "left";
  const most = w * 0.5, wide = Math.min(pen.measureText(text).width, most), all = pw + gap + wide, x = left ? side : w - side - all, y = top ? h * (tall ? 0.105 : 0.045) : h * (tall ? 0.775 : 0.955) - high, mid = y + high / 2;
  pen.globalAlpha = 0.88; pen.shadowColor = "rgba(0,0,0,.55)"; pen.shadowBlur = px * 0.35;
  if (p) pen.drawImage(p, x, mid - ph / 2, pw, ph);
  if (text) { pen.fillStyle = "#fff"; pen.fillText(text, x + pw + gap, mid, most); }
  pen.restore();
}
