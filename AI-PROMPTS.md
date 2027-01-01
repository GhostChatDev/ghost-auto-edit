# Prompts for Ghost Chat and Ghost Code

Copy a prompt, fill in the parts in [brackets], and paste it into Ghost Chat (for ideas and choices) or Ghost Code
(for building, in this project). The kit's "Your app" tab fills in the first two for you.

## 0. Start from a ready template
> Read AGENTS.md, TEMPLATES.md and skills/start/SKILL.md. I want to make [a website / an app / a game] for [who]
> called “[name]”. The one thing people do there is [what]. Choose the nearest template and a style that suits it,
> tell me why in one line, start it with `npm run new`, then replace the sample words with mine: [your details].

**A game:** "Read skills/build-game/SKILL.md. Start from the `runner` template. The player is [who], they avoid [what], and
[one new idea]. Test the rules first, then change the drawing."

**More life:** "Read MOTION.md. Add movement to [screen]: one big moment, the rest quiet. Check it with reduce motion on."

## 1. Let the AI pick for me
> I'm building an app with the Ghost App Kit. Here are the choices: genres and ideas in IDEAS.md, styles in README.md
> ("The styles"). Ask me 3 short questions about who I am and what I struggle with each week. Then pick one idea, one
> style, one twist and who it's for, and say why in two sentences each. End with the exact command:
> `npm run pick -- --idea <id> --style <id> --twist <n> --audience <n>`

## 2. Invent new ideas in a genre
> You are a product designer. Invent 10 new app ideas in the genre “[genre]” for [who], each with this twist:
> [twist]. They must be useful every week, simple enough to build in a weekend, and different from the ideas
> already in IDEAS.md. For each idea give: a short name, one line on what it does, the one main action (the main
> button), 3 screens, what it keeps, and one optional smart touch. Then pick your favourite and say why.

## 3. Add the new ideas to the kit
> Add these ideas to `src/catalog/genres.ts` in the genre “[genre]”, in the same shape as the others (id, name,
> oneLine, main, screens, data, ai). Ids are lowercase with dashes and unique. Then run
> `npm run ideas -- --md > IDEAS.md` and `npm test`, and tell me the numbers.

## 4. Invent a new style
> Design a new style for `src/catalog/styles.ts` called “[name]”: [the mood in a few words, e.g. "autumn café,
> cinnamon and cream"]. Give it a unique id, a one-line mood, the genres it suits best, fonts from the ones in
> `src/lib/fonts.ts` (or add an @fontsource font), corners, border, shadow, and full light and dark palettes with
> every field. Run `npm test`: the design test must pass for both modes (fix any colour it names as too faint).
> Then run `npm run pick -- --style <id>` and show me the demo at /#/kit/styles.

## 5. Build version 1
> Read PRODUCT.md, DESIGN.md and AGENTS.md first. Build version 1 of “[app name]” in this project. Keep the kit's
> components (Button, Sheet, Toast, EmptyState) and the tokens in src/styles/tokens.css; don't add colours outside
> them. Start with the home screen and its main action, then the other screens. Keep data on the device. Write a
> test first for each piece of logic, then make it pass. Run `npm test` and `npm run build`, and tell me in plain
> words what works and what you couldn't check.

## 6. Add the smart touch (after version 1 works)
> Add the smart touch from PRODUCT.md ("What makes it different"). It must only suggest: the person always decides,
> and the app still works fully when it's off or offline. Put the logic in `src/app/`, with tests that don't call
> any outside service. Tell me what it costs to run and where a key would be kept (never in the app's code).

## 7. Review before shipping
> Review this app against DESIGN.md "Review before shipping" and AGENTS.md. Check 390, 820 and 1280 px, light and
> dark. List anything that scrolls sideways, is cut off, overlaps, is faint, or can't be reached by keyboard, with
> the file to fix. Then fix them, smallest first, and run `npm test` and `npm run build`.
