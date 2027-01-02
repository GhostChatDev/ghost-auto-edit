import type { Mark } from "#src/edit/mark.ts";
import type { Kept } from "./settings.ts";

const SIDE = 320; // dots: as large as it is ever drawn
async function pictureFrom(address: string): Promise<HTMLImageElement> { const i = new Image(); i.src = address; await i.decode(); return i; }
/** The person's logo, small enough to be kept with the settings. Throws when it is no picture. */
export async function logoOf(f: File): Promise<string> {
  const url = URL.createObjectURL(f);
  try {
    const i = await pictureFrom(url), s = Math.min(1, SIDE / Math.max(i.naturalWidth, i.naturalHeight)), c = Object.assign(document.createElement("canvas"), { width: Math.max(1, Math.round(i.naturalWidth * s)), height: Math.max(1, Math.round(i.naturalHeight * s)) });
    c.getContext("2d")!.drawImage(i, 0, 0, c.width, c.height);
    return c.toDataURL("image/png");
  } finally { URL.revokeObjectURL(url); }
}
export async function markOf(k: Kept): Promise<Mark | undefined> {
  if (!k.mark.trim() && !k.logo) return undefined;
  return { text: k.mark, place: k.markAt, picture: k.logo ? await pictureFrom(k.logo).then((i) => createImageBitmap(i)).catch(() => undefined) : undefined };
}
