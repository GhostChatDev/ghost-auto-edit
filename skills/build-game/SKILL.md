---
name: build-game
description: "Build or change a game made with this kit: rules, controls, feel, levels, sound, score. Use for runners, puzzles, memory, arcade and any small browser game."
---

# Build a game

1. **The one move.** Say in a sentence what the player does again and again. Make that fun with plain boxes before anything else.
2. **Rules** in `src/app/logic.ts`: `start()` and `step(state, input, dt)`, no drawing and no clock of their own. Test them by letting code play: a player who does nothing loses, a good player gets far, nothing leaves the board. Pass in the random function, so a test can repeat a game.
3. **Moving games:** `CanvasGame` from `#src/game/index.tsx` gives equal steps on every screen, keys, touch, gamepad, pause, sound, best score. You write `rules` with `draw`. Colours come from the style (`c.primary`).
4. **Board and card games:** `GameFrame` with ordinary buttons (see the `merge` and `pairs` templates): they work with a keyboard and a screen reader by themselves.
5. **Feel:** keep every number that matters in `FEEL` and change one at a time. Forgive the player: a press a little early or late still counts, and what hurts is smaller than it looks.
6. **Every game has:** how to play in one line, start, pause, game over with the score, play again in one press, sound that can be turned off, and controls for both keys and fingers.
7. Sounds are made in code (`note`, `chime`, `lose`). Music or sound files need a licence that allows it: write it in CREDITS.md.

Needs 3D or physics with many bodies? See "Add when you need it" in TOOLS.md.
Finish with `review`, and ask the person to play it on their phone.
