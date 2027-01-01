---
name: build-website
description: "Build or change a website made with this kit: pages, sections, forms, menus. Use for landing pages, shops, portfolios, blogs, event and business sites."
---

# Build a website

- Everything is in `src/app/index.tsx`. Sections come from `#src/web/index.tsx`: `Site`, `Hero`, `Band`, `Grid`, `PriceList`, `Steps`, `Plan`, `Contact`. Pictures: `Art`, `Picture`.
- **Is there a `src/app/site.json`?** Then it was made in the studio. Change that file for words, sections, pictures and colours (its shape is in `src/web/design.ts`), so the person can go on in the studio. Only write your own `index.tsx` when the studio can't do it, and say that it ends the studio for this website.
- **More sections:** `Reviews`, `People`, `Logos`, `Video`, `FindUs`, `Newsletter`, `Slides`, `LongText`. Reviews and logos only when they are real and used with permission; never write one yourself.
- **Privacy and terms:** the studio has starting texts (`src/web/pages.ts`). Everything in [brackets] must be filled in by the person, and someone who knows their country's rules should read it.
- **A wrong address** shows "This page isn't here" by itself (404.html).
- **Pages:** add each one to `pages` (path ending in `/`, title, description) and choose what to show with `usePath()`. Links between pages use `<Go to="/about/">`, so they work in a sub-folder and in the kit. The build writes every page as real HTML.
- **First screen:** says what this is, for whom, and has one main button. Real words, no slogans that fit any company.
- **Don't make it look like every other site:** don't line up three equal cards after the first screen, don't centre everything, don't repeat a layout twice in a row. Use the hero shape that fits (`split`, `poster`, `type`, `under`).
- **Sample text:** replace all of it, or tell the person exactly what is still made up (prices, reviews, addresses). Never invent reviews, customers or numbers.
- **Forms:** `Contact` opens the visitor's own email app until a service is connected; then it really sends (skill `online`). Say which one it is now.
- **Taking money:** skill `payments`. Until it is connected, the shop orders by email. Never collect card numbers.

Finish with the skills `write-words`, `seo` and `review`.
