---
name: accessibility
description: "Make sure everyone can use it: keyboard, screen reader, contrast, touch size. Use when building anything new, or when someone can't use something."
---

# For everyone

`npm run check` finds part of the problems. Do the rest by hand:

1. Put the mouse away. Tab through it: you always see where you are, the order makes sense, Escape closes what opened, and focus comes back.
2. Real elements: `button` does something, `a` goes somewhere, inputs have a label you can see. `Field`, `Sheet` and `Button` do this already.
3. One `h1` per page; headings in order; icon buttons have `aria-label`, and it contains the words on the button.
4. Never only colour: add a word, an icon or a line.
5. Make text 200% bigger: nothing is cut off.
6. What changes by itself is said out loud: `role="status"`.
7. Turn on the screen reader of a phone (VoiceOver, TalkBack) and do the main thing with eyes closed. Didn't? Say "not checked".
