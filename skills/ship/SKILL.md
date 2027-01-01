---
name: ship
description: "Put it online or on a phone. Use when someone says publish, launch, deploy, go live or put it in the app store."
---

# Ship

In a store? Skill `phone-app`. Taking money? Skill `payments`.

Read SHIP.md and go through it in order. In short:

1. `showKit: false` in `src/app.config.ts`. No sample text left (search `src/app` for "Sample" and "example.com").
2. `npm test`, `npm run build`, `npm run check -- --mine`. All clean.
3. Ask the person before anything goes public, costs money or needs an account. They sign in, not you.
4. Never put a key in the code. Everything in a website can be read by visitors, so a secret needs a server.
5. After it is online: open it on a real phone, do the main thing, go offline and open it again.
6. Say what was checked, and what was not.
