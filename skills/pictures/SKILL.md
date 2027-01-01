---
name: pictures
description: "Add pictures, drawings, icons, a logo or a mascot. Use when something needs an image, or the app needs its own icon."
---

# Pictures

1. **Drawn in code:** `src/components/Art.tsx` holds flat scenes made with the style's colours, so they change with the style and with dark mode. Copy one and draw your own: big simple shapes, 3 to 5 colours, `aria-hidden` unless it says something.
2. **Photos:** put them in `src/app/` and import them. WebP or AVIF, at most twice the size they're shown at, always `width`, `height` and `alt`; `loading="lazy"` below the first screen.
3. **Only pictures you may use:** the person's own, or with a licence that allows it. Write where each came from in CREDITS.md. Not a picture found by searching.
4. **Icons:** `lucide-react`, 18 to 22 px, with words next to them wherever there is room.
5. **App icon:** `npm run icons` draws one. Own logo: save it as `public/favicon.svg` (square), then `npm run icons -- --keep`.
