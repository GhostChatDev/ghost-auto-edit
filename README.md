# Ghost App Kit

A template for making **websites, apps and games**. A website studio, 27 finished projects to start from, 12 complete styles, movement, a game kit,
89 app ideas, and skills that tell your AI how to build each kind. Pick one, give it your name, and change it.

![The kit's template gallery](design/screens/kit-templates.png)

## Start
1. On GitHub, press **Use this template** and make your own repository. (Don't see the button? Settings, then tick **Template repository**.)
2. You need [Node](https://nodejs.org) 22.12 or newer. In your project's folder:

```bash
npm install
```

```bash
npm run dev
```

3. Open the address it prints and add `/#/kit`. Try the templates and the styles there.
4. Start yours:

```bash
npm run new -- --template cafe --name "My Café" --style warm
```

Your project is now in `src/app/`. The command never writes over work that is already there.

## The templates
| Websites | Apps | Games |
|---|---|---|
| `cafe` café, bakery | `lists` checklists | `runner` endless runner |
| `restaurant` menu and table requests | `booking` appointments | `bricks` paddle and ball |
| `homes` real estate, with search | `dashboard` your numbers, charts | `stars` catch and dodge |
| `gym` classes and prices | `chat` private rooms | `merge` number puzzle |
| `shop` small shop, basket | `budget` money | `pairs` memory |
| `portfolio` artist, designer | `habits` daily habits | |
| `event` festival, party | `focus` timer | |
| `service` local business | `notes` notes | |
| `launch` app or product page | `recipes` recipes, cook mode | |
| `blog` blog, magazine | `learn` flash cards | |
| `docs` help pages | `planner` week plan | |

Pictures of all of them, and what to change first: [TEMPLATES.md](TEMPLATES.md)

![Websites, apps and games](design/screens/templates.png)

## The website studio
Make a website without code. Run `npm run dev` and open `/#/studio`.

![The website studio](design/screens/studio.png)

1. Start from one of six finished websites, or an empty page.
2. Add pages: about, services, contact, privacy and more. The menu makes itself.
3. Press a section in the picture to change its words, buttons and pictures. Add sections, move them, undo anything.
4. Choose one of 12 styles and your own main colour. Look at it as a phone, a tablet or a desktop, light or dark.
5. Press **Finish**. It tells you what is still missing, then **Make this my project** saves it in `src/app/`.

You can also download it, and use the file in any copy of this kit:

```bash
npm run new -- --from my-site.json
```

There are 20 kinds of section, from a price list to reviews, a video and a photo slider. Apps, games, blogs and help pages start with `npm run new -- --template`.

## Accounts, data online and forms
Connect a [Supabase](https://supabase.com) project and apps get sign in, forgot password and the same data on every device, people can chat in private rooms, and contact forms really send. Without it, everything keeps working on the device. The steps: [ONLINE.md](ONLINE.md). Try the screens at `/#/kit/online`.

## App screens
Welcome steps, search with filters, a calendar, chat, notices with reminders, photos and charts are ready to use. Try them at `/#/kit/screens`.

![Ready app screens](design/screens/kit-screens.png)

## Payments
A **Buy** button with a payment link in the studio, or a basket people pay with a card, both with Stripe. Until you connect it, the shop takes orders by email. The steps: [PAY.md](PAY.md)

## In the App Store and Google Play
One command makes the Android and iPhone projects from yours, with your icon:

```bash
npm run phone -- --id com.yourname.app
```

You finish in Android Studio, or in Xcode on a Mac. What you need and what to check: [SHIP.md](SHIP.md)

## Build it with Ghost Code
Connect your new repository and say what you want:

> Read AGENTS.md and skills/start/SKILL.md. I want a website for my bakery, called Hearth.

It reads the rules, picks a template and a style, and builds. More prompts: [AI-PROMPTS.md](AI-PROMPTS.md)

## Change the look
```bash
npm run pick -- --style ocean
```

Only the look changes: your screens, words and data stay.

## The styles

| Style | `id` | Mood |
|---|---|---|
| Warm Editorial | `warm` | Cream paper, deep teal, coral ticks. Calm and bookish. |
| Clean Minimal | `clean` | White space, one blue, nothing extra. Fast and clear. |
| Midnight Neon | `neon` | Dark first, electric violet and cyan glow. Night-time energy. |
| Playful Pastel | `pastel` | Soft candy colours, round shapes, friendly bounce. |
| Bold Brutalist | `bold` | Black outlines, hard shadows, loud yellow. Confident and fun. |
| Earthy Calm | `nature` | Moss greens, clay and linen, a classic serif. Slow and grounded. |
| Luxe Mono | `luxe` | Ivory and ink with a thin gold line. Quiet and premium. |
| Soft Glass | `glass` | Airy blue-violet and frosted cards. Modern and light. |
| Retro Terminal | `retro` | Monospace, phosphor green on near-black. Hacker cosy. |
| Pro Dashboard | `pro` | Slate and indigo, tight spacing, numbers first. Serious work. |
| Sunny Kids | `sunny` | Sunshine yellow, sky blue, chunky rounded type. Happy and safe. |
| Fresh Ocean | `ocean` | Sea-glass teals and sandy whites. Fresh, open, outdoorsy. |

![The demo app in six styles](design/screens/demo-styles.png)

## No idea yet?
Press **Surprise me** in the kit, or:

```bash
npm run pick
```

It chooses one of 89 ideas in 17 genres, a style, a twist and who it's for, and writes PRODUCT.md. Choose part of it yourself with
`npm run pick -- --genre money`; add `--dry` to only look. All ideas: [IDEAS.md](IDEAS.md)

## What's inside
| Place | What it is |
|---|---|
| `src/app/` | **Your project** |
| `src/templates/` | The 27 templates |
| `src/online/`, `supabase/` | Accounts, saved data, chat, forms and payments, and the server side of them |
| `src/studio/` | The website studio |
| `src/web/`, `src/game/`, `src/components/`, `src/motion/` | Website sections, the game kit, app parts, movement |
| `src/catalog/` | The styles, ideas and the list of templates |
| `skills/` | How to build each kind of thing, step by step, for your AI |
| `tests/` | Rules of every app and game, readable colours, no secrets |

| Guide | For |
|---|---|
| [TOOLS.md](TOOLS.md) | Every tool and command, and what to add when you need more |
| [DESIGN.md](DESIGN.md), [STYLES.md](STYLES.md), [MOTION.md](MOTION.md) | The look, the colours, the movement |
| [AGENTS.md](AGENTS.md), [PRODUCT.md](PRODUCT.md) | The rules, and what you are making |
| [ONLINE.md](ONLINE.md) | Accounts, data on every device, forms that send |
| [PAY.md](PAY.md) | A Buy button, a basket with card payments |
| [PLAN.md](PLAN.md) | What comes next |
| [SHIP.md](SHIP.md) | Going online, and on phones |

## Before you ship
Set `showKit: false` in `src/app.config.ts`, then:

```bash
npm test
```

```bash
npm run build
```

```bash
npm run check -- --mine
```

The finished files are in `dist/`. The first time, `check` needs its browser: `npx playwright install chromium`. The whole list is in [SHIP.md](SHIP.md).

## Built in
- Light and dark in every style, with every text colour checked by a test.
- Opens without a connection after the first visit. Can be put on a phone's home screen.
- Websites are real HTML pages with titles and link previews, also without JavaScript.
- Apps keep data on the device, with Undo, "Save a copy" and "Delete everything".
- Games work with keys, fingers and a gamepad (canvas games), with pause, sound and a best score.
- Works with a keyboard, and stays still for people who ask for less motion.
- Calls no other site, except the service you connect yourself.

## Keys and secrets
Never put an API key in the code. Put it in your host's settings, or in `.env.local` on your own computer (git ignores it). Names only go in `.env.example`. `npm test` fails if a key is found.
