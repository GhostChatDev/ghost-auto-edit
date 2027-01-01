# The admin page

Change words, prices, products, posts, photos and messages without editing
code or putting it online again. The page is at your website address followed
by `/#/admin`. On a connected website, the **Owner sign in** link at the bottom
of each page goes there too. To hide the link from visitors, set
`ownerLink: false` in `src/app.config.ts` and bookmark the admin page. You change
things on the admin page, not on the website itself. It is off until Supabase is connected. If the service is down,
visitors see the last built version.

Saved content is public: anyone can read it, so put nothing private in it.

## What you can change

- **A website made in the studio:** words, prices, items and pictures of
  existing sections. You cannot add pages there. Words typed into the code of
  other ready templates cannot be changed on the admin page.
- **Shop products:** name, price, line and picture. Add and remove products.
- **Blog posts:** title, day, short line, text and picture. Add and remove posts.
- **Messages:** read what visitors sent, mark as done, delete.

## Connect it

**1. Do steps 1 to 6 of [ONLINE.md](ONLINE.md).**

**2. Run the admin and photo rules.** In **SQL Editor**, paste everything from
[supabase/admin.sql](supabase/admin.sql), press **Run**, then do the same with
[supabase/photos.sql](supabase/photos.sql). Both are safe to run again. If you
run [supabase/setup.sql](supabase/setup.sql) again, run `admin.sql` again too.

**3. Make yourself the first admin.** Make your account on the admin page (or
in an app), then in **SQL Editor** add yourself, with your own email:

```sql
insert into public.admins (person) select id from auth.users where email = 'alex@example.com';
```

No page can add admins. Only you, in SQL Editor, can.

## How saving works

Change something, see the draft preview, press **Save**. Visitors see it
without building again. The last 20 saved versions are kept: bring an earlier
one back into the draft, then save it again. **Show what was built** removes
the saved version, so visitors see the last built version again.

Search engines and link previews read the built pages, so changed words reach
them only after you put the new words into the project and build again.
Rebuilding your host does **not** do that by itself, because the saved words
live in the database. So there is no automatic rebuild. A blog post added on
the admin page has an address like `/#post-name`, and search engines do not
read it.

## Photos

Photos are made small first and need words that say what they show. At most
1 MB, WebP, JPEG or PNG (the server checks). **Public photos** (for a website)
can be seen by anyone with the address; only admins add them. A photo you take
out of the website stays in Storage until you delete it in Supabase
(**Storage**, `public-photos`). **Photos in apps are private:** each person
sees only their own. In code use `savePhoto`, `photoAddress` and `removePhoto`
from `#src/online/photos.ts`, and
`<PhotoButton describe onPhoto={(src, alt) => ...} />`.

## Prices and payment

See [PAY.md](PAY.md). The basket's payment server reads the saved prices too,
after you deploy the function once more:

```bash
npx supabase functions deploy pay
```

It still decides the price itself. If it cannot read them, it takes no payment.

**Not tested** with a real Supabase or Stripe project.
