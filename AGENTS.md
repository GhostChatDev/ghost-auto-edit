# Rules for anyone building this app (people and AI)

**This app is Ghost Auto Edit** (README.md, PRODUCT.md), built on Ghost App Kit (KIT.md). The editor is in `src/edit/`:
- `measure.ts`, `plan.ts`, `frame.ts`, `song.ts`, `result.ts` are sums without a browser. New rules for how to cut go there, with a test.
- `open.ts`, `make.ts`, `save.ts` touch the phone. Close every picture (`close()`) as soon as it is drawn: a phone has little memory.
- A film is drawn from its picture number alone: no clock, no chance. Same clips and seed, same film.
- `src/app/ghost-media.ts` talks only to Ghost Chat's own addresses, and only when the app stands in a frame there. Its messages are written down there and in ghost-chat; change both.
- `src/rescue/` runs ffmpeg in a worker of its own. ffmpeg is GPL: it stays a separate file with its licence beside it.
- No request to any address, no account, no tracking. `tests/edit-browser.test.ts` fails if the page asks for anything.
- `auto.ts` the whole edit from what is said: what goes, strong words, zooms, title, cards. Only words that were said are shown.
- `two.ts` two clips in one picture (side by side, corner, green screen), `screen.ts` finds and takes out a green or blue screen: sums without a browser; `second.ts` draws them.
- `speed.ts` how time runs in a shot, `steady.ts` takes out the shaking, `clean.ts` the noise behind a voice: sums without a browser.
- `ask.ts` reads a sentence with fixed rules: what it doesn't know it gives back, it never guesses. A new ready prompt goes into `prompts.ts`; a test reads every one of them.
- `src/voice/` the voice made of math, `src/ai/` the small models (`npm run models`), `studio/` the same editor for an AI (`npm run studio`); `src/edit/figure.ts` turns a 3D figure (GLB) into a clip, in the app and the studio; its sums are in `src/edit/moves.ts`, and a thing without moves turns once around. `studio/film3d.mjs` (the plan, the page, HyperFrames) and `studio/page/scene3d.ts` (places, camera, people) make 3D films and stories; `src/voice/feel.ts` holds the feelings of the voice: without a feeling every voice must stay the very same wave. After a change in the editor the packed copy in ghost-chat is old: `scripts/pack-auto-edit.sh` there makes it anew.
- `src/edit/music/` is a copy from GhostChatDev/ghost-coding-math-skills (`lib/`). Change it there first.
- After a change, make a film and LOOK at it. A test can't see whether a film is good.

Read PRODUCT.md and DESIGN.md first, every time. For movement, read MOTION.md too.

**Where things go:** your project is `src/app/`. `src/templates/` holds the ready templates: copy from them (`npm run new`),
don't build your project in there.
A website made in the studio (`/#/studio`) is `src/app/site.json`; change that file and the studio can still open it. Once `src/app/index.tsx` is
changed by hand, the studio won't save over it any more: tell the person before you do that. Shared parts are in `src/components`, `src/web` (websites), `src/game` (games) and `src/motion`.

**Skills:** `skills/<name>/SKILL.md` holds the steps for each kind of work. Read the one that fits before you start:
start, build-website, build-app, build-game, motion, new-style, online, admin, payments, phone-app, write-words, pictures, accessibility, speed, seo, ship, review.

1. **Small changes.** One change does one thing. Keep it under 400 lines of code (tests don't count).
2. **Tests first.** Write the test, see it fail, then make it pass. Never weaken or delete a test to get green.
3. **Logic out of screens.** Rules live in `src/app/logic.ts` (or `src/lib/` when shared) as plain functions with tests; components only show and call them.
4. **Design from tokens only** (DESIGN.md rules 1 to 10). No new colours, sizes or fonts outside the tokens.
5. **The style is chosen, not hand-edited.** Change colours in `src/catalog/styles.ts`, then `npm run pick -- --style <id>`. Never edit the `@style` block in tokens.css by hand.
6. **Every screen has its states:** empty, loading, error, full. An error says what happened and what to do next.
7. **Before you say it's done:** `npm test`, `npm run build` and `npm run check -- --mine` pass, and you looked at it at 390, 820 and 1280 px, light and dark.
8. **Plain words** on screen and in reports. Say "not checked" rather than guess.
9. **The promises in PRODUCT.md are never broken.**
10. **Ship without the kit:** set `showKit: false` in `src/app.config.ts` when the app goes live.
11. **Secrets stay out.** Never read, print, copy or commit a `.env` file (`.env.local` too), a key file (`.pem`, `.key`) or any API key or token. Secrets go in the host's settings or in `.env.local`, which git ignores. Only `.env.example` (names, no values) is saved. The test `tests/secrets.test.ts` checks this.
12. **Never write over someone's work.** `npm run new` refuses when `src/app` holds a project; use `--replace` only when the person says so.
13. **Nothing made up.** No invented reviews, customers, prices or numbers. Say what is still sample text.
