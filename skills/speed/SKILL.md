---
name: speed
description: "Make it open and react faster. Use when it feels slow, the build is big, or before shipping."
---

# Speed

Aim: the biggest thing on screen within 2.5 s, an answer to a tap within 0.2 s, and a page that doesn't jump (0.1 or less).

1. Measure first: `npm run build`, `npm run preview`, then Lighthouse in the browser's developer tools (Mobile).
2. Read the sizes the build prints. A package bigger than what it saves you is not worth it.
3. Pictures: right size, WebP, `width` and `height`, lazy below the first screen.
4. Load big or rare screens later with `lazy()`, made **outside** the component.
5. Lists over about 200 rows: show part of them.
6. Measure again and report both numbers. Couldn't measure? Say so.
