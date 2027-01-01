// What the person wants of a film. This, the clips and the cut list (plan.ts) are all a film is made from: the same
// three give the same film again. Kept as JSON by the AI door (studio.mjs).
import type { Card, CardKind } from "./cards.ts";
import type { Shape } from "./frame.ts";
import type { LookId } from "./looks.ts";
import type { Join, StyleId } from "./styles.ts";

export type Speaker = "her" | "him" | "robot";
export type Wants = {
  style: StyleId; shape: Shape; seconds: number;
  words: string; end: string; // big words at the start and at the end
  look: LookId; join: Join | "style"; // how everything written looks, and how the shots change; style: as the style has it
  cards: Card[]; confetti: boolean; // moving cards, each with its shot; paper that flies at the closing words
  say: string; speaker: Speaker; // the voice-over
  sound: "music" | "both" | "clips"; // both: the clips' own sound too, the music steps back when somebody speaks
  effects: boolean; captions: boolean;
  pace: -1 | 0 | 1; // slower or faster cuts than the style has
  inTurn: boolean; // the clips come in the order they were picked
  light: number; warm: number; colour: number; // -1 to 1, 0 is as the style has it; colour -1 is black and white
  out: number[]; open: number; close: number; // clips that stay out, and the one that opens or ends the film (0: the best), counted from 1
  song: number; // another number, another song for the same cut
  seed: number; // another number, another version
};
export const WANTS: Wants = { style: "promo", shape: "upright", seconds: 15, words: "", end: "", look: "style", join: "style", cards: [], confetti: false, say: "", speaker: "her", sound: "music", effects: true, captions: false, pace: 0, inTurn: false, light: 0, warm: 0, colour: 0, out: [], open: 0, close: 0, song: 0, seed: 1 };
// What a sentence asked for, laid over what was wanted before. Cards are added to those that are there; the same kind in the same shot takes its place.
export function mixed(was: Wants, a: { wants: Partial<Wants>; gone: CardKind[]; to?: { kind: CardKind; shot: number }[] }): Wants {
  const { cards, ...rest } = a.wants, to = a.to ?? [], left = was.cards.filter((c) => !a.gone.includes(c.kind)).map((c) => { const t = [...to].reverse().find((x) => x.kind === c.kind); return t ? { ...c, shot: t.shot } : c; });
  return { ...was, ...rest, cards: !cards ? (left.length === was.cards.length && !to.length ? was.cards : left) : !cards.length ? [] : [...left.filter((c) => !cards.some((n) => n.kind === c.kind && (!n.shot || n.shot === c.shot))), ...cards] };
}
