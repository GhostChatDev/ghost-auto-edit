# The tools

`npm install` installs everything in the first two tables. `npm run doctor` tells you what is missing.

## On your computer
| Tool | Version | Get it | Licence |
|---|---|---|---|
| Node | 22.12 or newer | [nodejs.org](https://nodejs.org) | MIT |
| git | any recent | [git-scm.com](https://git-scm.com) | GPL-2.0 |
| A browser for the checks | made for Playwright | `npx playwright install chromium` | several, free |

## In the project (npm installs them)
| Tool | Version here | What it does | Licence |
|---|---|---|---|
| react, react-dom | 19 | The screens | MIT |
| lucide-react | 0.468 | Icons | ISC |
| @fontsource/… | 5 | 12 fonts, bundled, so no font site is called | OFL-1.1 |
| @supabase/supabase-js | 2 | Accounts and data online; only loaded in apps, and only when connected | MIT |
| vite, @vitejs/plugin-react | 6, 4 | Runs and builds it | MIT |
| typescript | 5.7 | Finds mistakes before you do | Apache-2.0 |
| playwright | 1.63 | Opens a real browser for `check` and `shots` | Apache-2.0 |
| axe-core | 4.14 | Finds accessibility problems | MPL-2.0 |
| @electric-sql/pglite | 0.6 | A real Postgres for testing the database rules | Apache-2.0 |
| sharp | 0.35 | Makes the icons and pictures | Apache-2.0 |

Only react, the icons, Supabase when you connect it, and the fonts your style uses are sent to your visitors. The rest is for building.

## Made here (nothing to install)
Movement (`src/motion`), the game kit with its sounds (`src/game`), website sections (`src/web`), drawings (`src/components/Art.tsx`), working offline (`public/sw.js`), and real HTML pages (`scripts/after-build.ts`).

## The commands
| Command | What it does |
|---|---|
| `npm run dev` | Opens it while you work. The kit is at `/#/kit`, the website studio at `/#/studio` |
| `npm run new` | Lists the templates; with `--template <id>` starts one |
| `npm run new -- --from <file>` | Makes a website downloaded from the studio your project |
| `npm run pick -- --style <id>` | Changes only the look |
| `npm run ideas` | Lists app ideas |
| `npm run icons` | Makes the app icons |
| `npm test` | Checks the rules, colours, templates and secrets |
| `npm run build` | Makes the finished files in `dist/` |
| `npm run preview` | Opens the finished files |
| `npm run check` | Opens every page at 3 sizes, light and dark, and looks for problems |
| `npm run shots` | Takes the template pictures again |
| `npm run pay` | Gives your shop's products and prices to the payment server ([PAY.md](PAY.md)) |
| `npm run phone` | Makes the Android and iPhone apps, or updates them ([SHIP.md](SHIP.md)) |
| `npm run online` | Is your service connected, and can strangers read anything? |
| `npm run doctor` | Tells you what is missing |

## Add when you need it
Not installed, because most projects don't need them. Each one makes your project bigger: add it for a reason. Look at the tool's own page for its version and licence before you add it.

| You want | Tool | Command |
|---|---|---|
| Dragging, springs, long sequences | [Motion](https://motion.dev) | `npm install motion` |
| Timelines without React | [Anime.js](https://animejs.com) | `npm install animejs` |
| 3D | [three.js](https://threejs.org) | `npm install three` |
| A bigger 2D game: maps, physics, many levels | [Phaser](https://phaser.io) | `npm install phaser` |
| Your app in the App Store and Google Play | [Capacitor](https://capacitorjs.com) | see SHIP.md |
| Let your AI use the browser | [Playwright MCP](https://github.com/microsoft/playwright-mcp) | its own guide |

GSAP is well known and free to use, but it has its own licence instead of an open one: read it before you put it in a template that others will use.

## Skills for your AI
In `skills/`, each a folder with a `SKILL.md`. `.claude/skills` points to the same folder, so Claude Code finds them by itself. With another AI, say: "Read skills/build-game/SKILL.md first."

On Windows, if `.claude/skills` shows up as a small text file, copy the `skills` folder there instead.
