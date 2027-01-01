# Ghost Auto Edit

One thing at a time, for a set time.

Kind: app · Started from: `focus` · Style: Midnight Neon

## Who it's for
A work or study timer. Write here who will use yours, and what they come to do.

## The one thing it does best
**Start.** It is the main button and always easy to reach. Everything else is secondary.

## Parts
- Timer
- This week

## What it keeps
What the person adds, on their own device (localStorage). Settings has “Save a copy” and “Delete everything”.

## Look and feel
Style: **Midnight Neon** (`neon`): Dark first, electric violet and cyan glow. Night-time energy.
Fonts: Space Grotesk for text, Space Grotesk for headings. Light and dark modes both included.
How it moves comes from the style too (MOTION.md).

## Make it yours
- [ ] Replace the sample words, prices and pictures in `src/app/index.tsx` (The minutes are in index.tsx).
- [ ] Use it for a day and note what is in the way.
- [ ] Set `showKit: false` in `src/app.config.ts` before you ship.

## Promises (never break these)
- Nothing leaves the device unless the person asks.
- Nothing is deleted without Undo or a question first.
- If something can't be saved or sent, say so plainly; never pretend.

Made with the Ghost App Kit: `npm run new -- --template focus --style neon`
