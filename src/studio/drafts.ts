import { revive, type Design } from "../web/design.ts";
import { listOf } from "../lib/stored.ts";

// The websites you are working on in the studio, newest first, kept on this device.
export type Draft = { design: Design; at: number };
export const read = (raw: unknown): Draft[] => listOf<{ design: unknown; at: number }>(raw, () => true).flatMap((x) => { const design = revive(x.design); return design ? [{ design, at: Number(x.at) || 0 }] : []; });
export const keep = (all: Draft[], design: Design, at: number): Draft[] => [{ design, at }, ...all.filter((x) => x.design.id !== design.id)];
export const without = (all: Draft[], id: string) => all.filter((x) => x.design.id !== id);
export const fileName = (name: string) => `${name.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "website"}.json`;
