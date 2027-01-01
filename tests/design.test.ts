// The design is checked by code, not by eye (DESIGN.md, "Rules"): in every style, light and dark, every text colour
// on every background it sits on reads clearly (WCAG AA: 4.5 for text, 3 for large marks and the focus ring).
// Change a colour in src/catalog/styles.ts and this test says at once if it got too faint.
import { test } from "node:test";
import assert from "node:assert/strict";
import { ratio } from "../src/catalog/contrast.ts";
import { STYLES, type Palette } from "../src/catalog/styles.ts";


// [text, background, the least it needs]
const PAIRS: [keyof Palette, keyof Palette, number][] = [
  ["ink", "bg", 4.5], ["ink", "surface", 4.5], ["ink", "raised", 4.5],
  ["muted", "bg", 4.5], ["muted", "surface", 4.5], ["muted", "raised", 4.5],
  ["primaryText", "bg", 4.5], ["primaryText", "surface", 4.5],
  ["onPrimary", "primary", 4.5],
  ["danger", "surface", 4.5], ["danger", "bg", 4.5], ["danger", "raised", 4.5],
  ["ink", "accentSoft", 4.5], ["ink", "soft", 4.5], // highlighted rows and selected text
  ["accent", "surface", 3], ["accent", "bg", 3], // tick boxes and small marks: not body text
  ["primaryText", "bg", 3], // the focus ring is drawn in primaryText
];

for (const s of STYLES) {
  for (const mode of ["light", "dark"] as const) {
    test(`${s.name}, ${mode}: every text colour reads clearly on its background`, () => {
      const p = s[mode];
      for (const [k, v] of Object.entries(p)) assert.match(v, /^#[0-9a-f]{6}$/i, `${s.id} ${mode}: ${k} is a 6-digit colour`);
      for (const [fg, bg, least] of PAIRS) {
        const r = ratio(p[fg], p[bg]);
        assert.ok(r >= least, `${s.id} ${mode}: ${fg} on ${bg} is ${r.toFixed(2)}:1, needs ${least}:1`);
      }
    });
  }
}

test("styles: 12 or more, each with a unique id, a mood, and genres it suits", () => {
  assert.ok(STYLES.length >= 12);
  assert.equal(new Set(STYLES.map((s) => s.id)).size, STYLES.length);
  for (const s of STYLES) assert.ok(s.name && s.mood && s.bestFor.length, s.id);
});

test("the tick on each style's accent colour reads clearly (3:1, a large mark)", async () => {
  const { varsOf } = await import("../src/catalog/css.ts");
  for (const s of STYLES)
    for (const mode of ["light", "dark"] as const) {
      const v = varsOf(s, mode);
      assert.ok(ratio(v["--on-accent"], v["--accent"]) >= 3, `${s.id} ${mode}: tick on accent`);
    }
});

test("tokens.css holds exactly your app's style (src/app.config.ts), as `npm run pick` writes it", async () => {
  const { readFileSync } = await import("node:fs");
  const { withStyle } = await import("../src/catalog/css.ts");
  const { APP } = await import("../src/app.config.ts");
  const { styleOf } = await import("../src/catalog/styles.ts");
  const tokens = readFileSync(new URL("../src/styles/tokens.css", import.meta.url), "utf8");
  assert.ok(STYLES.some((s) => s.id === APP.style), `APP.style “${APP.style}” is a style`);
  assert.equal(tokens, withStyle(tokens, styleOf(APP.style)), "run `npm run pick -- --style <id>` to rewrite tokens.css");
});
