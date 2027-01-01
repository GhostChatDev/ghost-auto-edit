---
name: build-app
description: "Build or change an app made with this kit: screens, lists, forms, saved data. Use for trackers, planners, tools and anything people open again and again."
---

# Build an app

1. **Rules first.** Put them in `src/app/logic.ts` as plain functions that take the data and give back new data. Write `tests/app.test.ts`, see it fail, make it pass. No screens yet.
2. **Saving:** `useSaved("name:v1", revive)` from `#src/online/account.ts`. `revive` takes anything (old, broken, empty) and always gives good data. Changed the shape? Teach `revive` the old one too; never throw people's data away.
3. **Screens:** `AppShell` gives the bar, the tabs, settings, "Save a copy" and "Delete everything". Up to four tabs. One main button per screen.
4. **States:** empty (what it's for, one thing to do, "Try with examples"), full, nothing found, and `saved={saved}` so the person is told when the device can't save. Data from a server also needs `Waiting` and `Trouble`.
5. **Nothing lost:** anything removed offers Undo: `say("Removed", () => set(before))`.
6. Days: use `#src/lib/dates.ts`, never add 86,400,000 (clock changes break it). Money: whole cents.

7. **Ready screens** (`#src/components/index.ts`, try them at `/#/kit/screens`): `Welcome`, `Finder` with `find()`, `Calendar`, `Thread`, `Bell` with `useNotices()`, `PhotoButton`, `LineChart`, `RankBars`. Use these before you make your own.
8. Reminders on a website only come while the page is open. Say so; in a phone app (skill `phone-app`) they always come.

Needs accounts or the same data on every device? Skill `online`. People talking to each other: start from the `chat` template. Other sharing needs its own tables and rules: say what it takes before you start.
Finish with `review`.
