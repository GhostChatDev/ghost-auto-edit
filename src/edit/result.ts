// The result of a try, as plain text the person can copy. It stays on the device unless they paste it somewhere: the
// clips' own names are left out.
import type { Step } from "./make.ts";

export type Result = { width: number; height: number; seconds: number; shots: number; sound: string | null; bytes: number; took: Record<Step, number>; wrong: string[]; clips: string[] };
const s = (n: number) => `${n.toFixed(1)} s`;

export const rows = (r: Result): [string, string][] => [
  ["Film", `${s(r.seconds)}, ${r.width} x ${r.height}, ${r.shots} shots, ${(r.bytes / 1e6).toFixed(1)} MB`],
  ["Sound", r.sound === "aac" ? "AAC, plays everywhere" : r.sound === "opus" ? "Opus, some apps play it silent" : "None: this browser can't write sound"],
  ["Time to make", `${s(r.took.look + r.took.music + r.took.film + r.took.check)} (looking ${s(r.took.look)}, music ${s(r.took.music)}, film ${s(r.took.film)}, checking ${s(r.took.check)})`],
  ["Checks", r.wrong.length ? r.wrong.join("; ") : "All passed"],
];
export const asText = (r: Result, browser: string) => ["Ghost Auto Edit, phone test 1", ...rows(r).map(([a, b]) => `${a}: ${b}`), `Clips: ${r.clips.join(" | ")}`, `Browser: ${browser}`].join("\n");
