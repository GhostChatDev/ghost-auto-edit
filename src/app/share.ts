import type { Wants } from "#src/edit/wants.ts";

// The words under a post: what the film says itself, then what the person wants under every one of them.
export function postOf(w: Pick<Wants, "words" | "end">, always: string): string {
  const lines = [w.words, w.end, always].map((x) => x.trim()).filter(Boolean);
  return lines.filter((x, i) => lines.findIndex((y) => y.toLowerCase() === x.toLowerCase()) === i).join("\n");
}
const fileOf = (film: Blob, name: string) => new File([film], name, { type: "video/mp4" });
export const canShare = (film: Blob, name: string): boolean => { try { return Boolean(navigator.canShare?.({ files: [fileOf(film, name)] })); } catch { return false; } };
// The film alone: with words beside it several apps drop the film. The words are copied instead.
export async function shareFilm(film: Blob, name: string): Promise<"shared" | "closed" | "failed"> {
  try { await navigator.share({ files: [fileOf(film, name)] }); return "shared"; } catch (e) { return (e as Error).name === "AbortError" ? "closed" : "failed"; }
}
