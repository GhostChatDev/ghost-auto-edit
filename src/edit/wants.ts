// What the person wants of a film. This, the clips and the cut list (plan.ts) are all a film is made from: the same
// three give the same film again. Kept as JSON by the AI door (studio.mjs).
import type { Shape } from "./frame.ts";
import type { StyleId } from "./styles.ts";

export type Speaker = "her" | "him" | "robot";
export type Wants = {
  style: StyleId; shape: Shape; seconds: number;
  words: string; end: string; // big words at the start and at the end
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
export const WANTS: Wants = { style: "promo", shape: "upright", seconds: 15, words: "", end: "", say: "", speaker: "her", sound: "music", effects: true, captions: false, pace: 0, inTurn: false, light: 0, warm: 0, colour: 0, out: [], open: 0, close: 0, song: 0, seed: 1 };
