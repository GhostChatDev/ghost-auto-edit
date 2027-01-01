# The plan

Parked on 25 December 2026. Nothing below is built yet, unless its box is ticked. Work from top to bottom, one part at a time.

**The kit is a web kit and an app kit.** No game studio, no app studio, no new games. The 5 small games stay.

## Already there
27 templates (11 websites, 11 apps, 5 games), 12 styles, the website studio with many pages, app screens, accounts and saved data, forms, chat rooms, payments and phone apps. Start with [README.md](README.md); the server side is in [ONLINE.md](ONLINE.md) and [PAY.md](PAY.md), phones in [SHIP.md](SHIP.md).

## How to work on a part
- Follow [AGENTS.md](AGENTS.md): tests first, small commits, plain words, only style tokens, nothing made up, no secrets.
- Everything keeps working when no service is connected. New services are off until someone connects them.
- Database rules go in a file of their own in `supabase/`, safe to run twice, and are tested on a real Postgres (PGlite), like `tests/chat.test.ts`: the right people can, others can't, strangers can't.
- Test screens in a browser against a stand-in for the service. Never use real keys or real people's data.
- Each part ends with: tests, build and full check clean; looked at on phone, tablet and desktop, light and dark; its guide and skill written; its box ticked here. Say what was not checked.
- One pull request for each part, and only when the owner asks for it. The owner merges.

## Part 1. Admin page and photo uploads
Now, changing a price means editing the project and putting it online again.

- [x] **Who may in:** a list of admins in the database. The database decides, not only the page. The first admin is added by the owner in Supabase.
- [x] **Words, prices, products, blog posts:** change them on your own website, look at a draft, press Save. Undo to an earlier version.
- [x] **Visitors see it** without putting the site online again. If the service is down, they see the last built version.
- [x] **Messages:** read what people sent (the `letters` table), mark as done, delete.
- [x] **Photos:** add one on the admin page or in an app. Made small first (`PhotoButton` does this), saved online, with words for people who can't see it. A limit on size and kind, checked by the server.
- [x] **Private and public photos** are kept apart: photos in an app are only for their owner.
- [x] **Prices and payments:** a changed price must also reach the payment server, or the basket refuses it. Prices are still decided on the server.

Part 1 was tested with stand-ins, not yet with a real Supabase or Stripe account (that is Part 6).

Look at first: `src/web/design.ts` (the shape of a website and its always-good data), `src/studio/`, `src/online/`, `supabase/setup.sql`, `supabase/functions/pay/`.

To decide at the start: search engines read the built pages, so words changed on the admin page reach them only after the next build. Can the owner's host rebuild by itself after Save?

## Part 2. Safer chat
After part 1, because reports go to the admin page.

- [x] Block a person: you don't see each other's words
- [x] Report a message, with a reason. Admins see it and can remove the message or the person
- [x] Take someone out of a room, and keep them out
- [x] Make a new invite code; the old one stops working
- [x] Say who runs a room, and pass that on when they leave
- [x] Update the warning in ONLINE.md: chat is not for strangers until this works

Part 2 was tested with PGlite Postgres and browser stand-ins, not yet with a real Supabase project (that is Part 6).

Look at first: `supabase/chat.sql`, `src/templates/chat/`, `src/online/service.ts`.

## Part 3. Sign in with Google and Apple
- [x] Two buttons on the account screen, shown only when they are set up
- [x] Works on the web and in the phone apps
- [x] Someone who already has an account with that email keeps their things
- [x] The steps for the owner, for both companies, in ONLINE.md

Part 3 was tested with unit tests and stand-ins, not yet with real Google, Apple or Supabase developer accounts (that is Part 6).

Look at first: `src/components/AccountSheet.tsx`, `src/online/service.ts`, `src/lib/where.ts`. Check Apple's current rules about offering its sign in next to others.

## Part 4. Push messages
- [x] A message arrives when the app is closed: a new chat message, a new booking (bookings are made by the owner, not by customers, so the owner's own devices get it)
- [x] People choose what they get, and can turn it off
- [x] Nobody gets a message about a room they left or a person they blocked
- [x] The sender runs on the server, and its secret stays there
- [x] On the web too, where the browser can

Part 4 was tested with PGlite Postgres and service stand-ins, not yet with a real Supabase project, browser push service, Firebase, APNs or real phones (that is Part 6). Setup is in ONLINE.md.

Look at first: `src/lib/phone.ts`, `src/lib/notices.ts`, `scripts/phone.ts`, `public/sw.js`.

## Part 5. More languages
- [ ] One website in several languages, each page with its own address
- [ ] A switch that stays on the same page
- [ ] The right language details for search engines and screen readers
- [ ] The studio shows which words still need translating
- [ ] Days, times and money written the way each language does
- [ ] Languages that read from right to left

Look at first: `src/web/design.ts`, `src/web/built.tsx`, `src/lib/site.tsx`, `scripts/after-build.ts`. A person who speaks the language checks the words.

## Part 6. The real thing
- [ ] A real Supabase project: accounts, emails, saved data, chat, admin
- [ ] A real Stripe account: first the test card, then one real order
- [ ] A real Android phone and a real iPhone, and a screen reader
- [ ] The iPhone app built in Xcode
- [ ] A website and an app online at a real host
- [ ] Fix what this finds, then new pictures and guides

## What only the owner can do
Never share a key or password in a chat or save it in this project.

| For | Needed |
|---|---|
| Parts 1 to 4, for real | A Supabase project |
| Part 3 | Google and Apple developer accounts |
| Part 4 | A Firebase project for Android, an Apple developer account for iPhone |
| Part 5 | Someone who speaks each language |
| Part 6 | A Stripe account, real phones, a Mac with Xcode |

Everything else can be built and tested with stand-ins before these exist.

## Still open
- **Licence:** there is none yet. The owner decides before sharing the kit.
