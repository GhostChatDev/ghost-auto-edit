---
name: admin
description: "Use this when someone wants to change words, prices, shop products, blog posts, photos or form messages on the admin page (/#admin) without rebuilding."
---

# The admin page
1. Read ADMIN.md first. Never ask for a key in chat, and never read `.env.local`.
2. The person runs the SQL and adds the first admin: steps 1-6 of ONLINE.md, then `supabase/admin.sql`, then `supabase/photos.sql`, then the insert into `public.admins` with their own email.
3. Off until Supabase is connected. With nothing connected, the site works as before.
4. What can change: a studio site's words, prices, items and pictures of existing sections (no new pages); shop products; blog posts; messages (read, mark done, delete); photos.
5. Saved content is public. Put nothing private in it.
6. Flow: change, draft preview, Save. Last 20 versions can come back into the draft. "Show what was built" removes the saved version. If the service is down, visitors see the last built version.
7. No automatic rebuild: search engines and link previews read the built pages. Changed words reach them only after the new words go into the project and it is built again. A post added here lives at `/#post-name`; search engines do not read it.
8. Photos: shrunk first, need words that say what they show, at most 1 MB, WebP/JPEG/PNG (server checks). Public photos are for websites, admins only; a removed one stays in Storage (`public-photos`) until deleted. App photos are private; in code use `savePhoto`, `photoAddress`, `removePhoto` from `#src/online/photos.ts` and `<PhotoButton describe onPhoto={(src, alt) => ...} />`.
9. The payment server (`supabase/functions/pay`) reads saved prices after `npx supabase functions deploy pay`; it still decides the price itself, and takes no payment if it cannot read them.
10. Check: `npm test`. Not tested with a real Supabase or Stripe project until the person did ONLINE.md step 6.

Finish with `review`.
