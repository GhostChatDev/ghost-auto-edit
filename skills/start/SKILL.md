---
name: start
description: "Start a new website, app or game from this kit. Use when someone says make me a site, an app or a game, or when src/app still holds the starter."
---

# Start a project

1. Read AGENTS.md and TEMPLATES.md. Run `npm run doctor`; fix what it says is missing.
2. Find out three things from what the person already said: what it is (website, app or game), its name, and the one thing people do there. Ask only for what is missing and can't be guessed.
3. Choose the nearest template and a style that suits the subject (STYLES.md). Say which and why in one line.
4. `npm run new -- --template <id> --name "<name>" --style <id>`
   It refuses when `src/app` already holds work. Never add `--replace` unless the person says that work can go.
5. Fill in PRODUCT.md: who it is for, version 1, and what is **not** in it.
6. Go on with `build-website`, `build-app` or `build-game`.

Nothing fits? Take the nearest kind and keep its frame: `Site`, `AppShell` or `CanvasGame`.
