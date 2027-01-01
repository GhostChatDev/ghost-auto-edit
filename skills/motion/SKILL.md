---
name: motion
description: "Add or fix movement and animation. Use when something should animate, feel alive, feel smoother, or moves too much."
---

# Movement

Read MOTION.md. Then:

1. Say what the movement tells the person: something arrived, changed, worked, or went wrong. If it tells nothing, leave it out.
2. Use a ready one from `#src/motion/index.tsx`, or a class (`enter`, `pop`, `shake`). See them all at `/#/kit/motion`.
3. Speeds and curves are tokens (`--fast --calm --enter --ease --spring --rise`). Never write a number of your own: the style decides.
4. Move only `transform`, `opacity` and `clip-path`. Never width, height, top or left.
5. One big moment per screen. Not every block needs `Reveal`.
6. Check with "reduce motion" on: everything is there, nothing moves, and no meaning is lost.
