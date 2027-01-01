---
name: seo
description: "Help people find a website and make its links look good when shared. Use for titles, descriptions, previews, sitemap and search engines."
---

# Being found

1. Each page in `pages` has its own title (under 60 characters, the specific thing first) and description (under 155, what you get there).
2. Build with the real address, so previews, sitemap and canonical links are right: `SITE_URL=https://example.com npm run build`
3. `public/share.png` is the picture shown when someone shares a link (1200 by 630). Make a real one.
4. One `h1`; words people would search for in the headings; links that say where they go.
5. Real answers beat tricks. No hidden text, no pages made only for search engines.
6. Check: open `dist/index.html` as text. The words are in it.
