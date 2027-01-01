import { getService } from "./account.ts";
import { hasAccounts } from "./config.ts";

// Photos: made small on the device, then saved online. In apps each person's photos are only theirs.
const MOST = 1_000_000; // the server refuses more (supabase/photos.sql)

// At most 1600 px and 1 MB, as WebP (JPEG where the browser can't write WebP).
export async function shrink(file: Blob, side = 1600): Promise<string> {
  const img = await createImageBitmap(file);
  for (let most = side; ; most = Math.round(most * 0.75)) {
    const k = Math.min(1, most / Math.max(img.width, img.height));
    const c = Object.assign(document.createElement("canvas"), { width: Math.max(1, Math.round(img.width * k)), height: Math.max(1, Math.round(img.height * k)) });
    c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
    let src = c.toDataURL("image/webp", 0.8);
    if (!src.startsWith("data:image/webp")) src = c.toDataURL("image/jpeg", 0.8);
    if (src.length * 0.75 < MOST || most < 300) return src;
  }
}

const blobOf = async (src: string) => (await fetch(src)).blob();
const named = (photo: Blob) => `${crypto.randomUUID()}.${photo.type === "image/jpeg" ? "jpg" : photo.type.slice(6)}`;
async function signedIn() {
  if (!hasAccounts) return null;
  const s = await getService();
  return new Promise<{ s: typeof s; id: string } | null>((done) => s.watch((who) => done(who ? { s, id: who.id } : null)));
}

// For the website: only an admin may. Gives the photo's address.
export async function savePublicPhoto(src: string): Promise<string> {
  const { photos } = await getService(), photo = await blobOf(src), name = named(photo);
  await photos.add("public-photos", name, photo);
  return photos.publicAddress(name);
}
// For an app: keep what this returns, with the words that say what the photo shows. Not signed in (or nothing
// connected): you get the photo itself back, and it stays on the device.
export async function savePhoto(src: string): Promise<string> {
  const me = await signedIn();
  if (!me) return src;
  const photo = await blobOf(src), path = `${me.id}/${named(photo)}`;
  await me.s.photos.add("private-photos", path, photo);
  return path;
}
export const photoAddress = async (kept: string) => (kept.startsWith("data:") ? kept : (await getService()).photos.privateAddress(kept));
export async function removePhoto(kept: string) {
  if (!kept.startsWith("data:")) await (await getService()).photos.remove(kept);
}
