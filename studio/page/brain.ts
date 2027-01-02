// The part of the editor that needs no browser: reading a sentence, the ready prompts, the styles.
export { ask } from "#src/edit/ask.ts";
export { FIXES, PROMPTS } from "#src/edit/prompts.ts";
export { CARD_KINDS, CARDS } from "#src/edit/cards.ts";
export { LOOK_IDS, LOOKS, lookOf } from "#src/edit/looks.ts";
export { JOIN_IDS, JOINS, LENGTHS, STYLES, STYLE_IDS } from "#src/edit/styles.ts";
export { HOW_IDS, PLACES } from "#src/edit/two.ts";
export { mixed, WANTS } from "#src/edit/wants.ts";
export { cardsOf, endAt, titleFor } from "#src/edit/track.ts";
export { captionLines } from "#src/edit/words.ts";
export { fontOf, lostIn, page, SETUP } from "#src/edit/hyperframes.ts";
