// What the person wants of a film. This, the clips and the cut list (plan.ts) are all a film is made from: the same
// three give the same film again. Kept as JSON by the AI door (studio.mjs).
import type { Card, CardKind } from "./cards.ts";
import type { Shape } from "./frame.ts";
import type { LookId } from "./looks.ts";
import type { Join, StyleId } from "./styles.ts";
import type { Pair } from "./two.ts";

export type Speaker = "her" | "him" | "robot";
export type Wants = {
  auto: boolean; // the whole edit is worked out from what is said (auto.ts)
  style: StyleId; shape: Shape; seconds: number;
  words: string; end: string; // big words at the start and at the end
  look: LookId; join: Join | "style"; // how everything written looks, and how the shots change; style: as the style has it
  cards: Card[]; confetti: boolean; // moving cards, each with its shot; paper that flies at the closing words
  say: string; speaker: Speaker; // the voice-over
  sound: "music" | "both" | "clips"; // both: the clips' own sound too, the music steps back when somebody speaks
  effects: boolean; captions: boolean;
  loud: -1 | 0 | 1; // the music quieter or louder than usual, next to the clips, the effects and the voice
  pace: -1 | 0 | 1; // slower or faster cuts than the style has
  speed: "" | "slow" | "ramp"; // every video in slow motion, or rushing in and out of each shot
  steady: boolean; clean: boolean; // the shaking of the hand out of the clips; the noise out from behind the voices in them
  inTurn: boolean; // the clips come in the order they were picked
  light: number; warm: number; colour: number; // -1 to 1, 0 is as the style has it; colour -1 is black and white
  out: number[]; open: number; close: number; // clips that stay out, and the one that opens or ends the film (0: the best), counted from 1
  pair: Pair | null; // two clips in one picture, through the whole film
  tune: string; // the person's own song in the place of ours, by its id; "": ours
  song: number; // another number, another song for the same cut, or another part of the person's own
  seed: number; // another number, another version
};
export const WANTS: Wants = { auto: false, style: "promo", shape: "upright", seconds: 15, words: "", end: "", look: "style", join: "style", cards: [], confetti: false, say: "", speaker: "her", sound: "music", effects: true, captions: false, loud: 0, pace: 0, speed: "", steady: false, clean: false, inTurn: false, light: 0, warm: 0, colour: 0, out: [], open: 0, close: 0, pair: null, tune: "", song: 0, seed: 1 };
// What a sentence does to the cards that are there. gone: these go (no kind: all of that shot). to: to another shot. set: other words on them, or a new one when there is none.
export type ForCards = { gone: { kind?: CardKind; shot?: number }[]; to: { kind: CardKind; shot: number }[]; set: { card: Omit<Card, "shot">; shot?: number }[] };
// What a sentence asked for, laid over what was wanted before. Cards are added to those that are there; the same kind in the same shot takes its place, and there is one countdown.
export function mixed(was: Wants, a: { wants: Partial<Wants> } & Partial<ForCards>): Wants {
  const { cards, ...rest } = a.wants, { gone = [], to = [], set = [] } = a, hit = (c: Card, x: { kind?: CardKind; shot?: number }) => (!x.kind || x.kind === c.kind) && (!x.shot || x.shot === c.shot);
  if (cards && !cards.length) return { ...was, ...rest, cards: [] };
  if (!cards && !gone.length && !to.length && !set.length) return { ...was, ...rest };
  let now = was.cards.filter((c) => !gone.some((g) => hit(c, g))).map((c) => to.reduce((x, t) => (t.kind === c.kind ? { ...x, shot: t.shot } : x), c));
  for (const { card, shot } of set) { const x = { kind: card.kind, shot }; now = now.some((c) => hit(c, x)) ? now.map((c) => (hit(c, x) ? { ...c, ...card } : c)) : [...now, { ...card, shot: shot ?? 0 }]; }
  if (cards) now = [...now.filter((c) => !cards.some((n) => n.kind === c.kind && (n.kind === "count" || (n.shot > 0 && n.shot === c.shot)))), ...cards];
  return { ...was, ...rest, cards: now };
}
