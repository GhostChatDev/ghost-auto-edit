---
name: new-style
description: "Make or change a look: colours, fonts, corners, shadows. Use when someone wants their brand colours, another style, or a new one."
---

# Make a style

1. One of the 12 fits? `npm run pick -- --style <id>` changes only the look. Done.
2. For a new one, copy the nearest in `src/catalog/styles.ts` and give it a new `id`. Begin with one brand colour and a page colour; the rest follows. Fill in light and dark. Dark is its own design, not light turned over.
3. Fonts: bundled `@fontsource` packages only, added in `src/lib/fonts.ts`. Two at most.
4. `npm test` names every pair of colours that is too faint. Fix the colour, never the test.
5. `npm run pick -- --style <id>`, then `npm run icons`, and look at it: `/#/kit/styles`.
