// How clearly one colour reads on another (the WCAG contrast ratio, 1 to 21). Used by the design test and to pick
// the tick colour that sits on each style's accent.
const lum = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const ratio = (a: string, b: string) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};
// White or near-black, whichever reads better on the given colour.
export const onColour = (bg: string) => (ratio("#FFFFFF", bg) >= ratio("#111111", bg) ? "#FFFFFF" : "#111111");
