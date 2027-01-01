// Things from other websites. Nothing is loaded until the visitor presses: before that no other site knows they are here.
export type Video = { from: string; open?: string; file?: string }; // open: on its own website; file: plays in the page
export function videoOf(address: string): Video | null {
  if (/^videos\/[\w-]+\.(mp4|webm)$/i.test(address.trim())) return { from: "", file: address.trim() }; // your own file, in public/videos
  let u: URL;
  try {
    u = new URL(/^https?:\/\//i.test(address.trim()) ? address.trim() : `https://${address.trim()}`);
  } catch {
    return null;
  }
  const host = u.hostname.replace(/^(www|m)\./, "");
  const you = host === "youtu.be" ? u.pathname.slice(1) : host === "youtube.com" ? (u.searchParams.get("v") ?? u.pathname.match(/^\/(?:shorts|embed|live)\/([\w-]+)/)?.[1] ?? "") : "";
  if (/^[\w-]{11}$/.test(you)) return { from: "YouTube", open: `https://www.youtube.com/watch?v=${you}` };
  const vim = host === "vimeo.com" ? u.pathname.match(/^\/(\d+)/)?.[1] : undefined;
  if (vim) return { from: "Vimeo", open: `https://vimeo.com/${vim}` };
  return u.protocol === "https:" && /\.(mp4|webm)$/i.test(u.pathname) ? { from: host, file: u.href } : null;
}
// Opens in the visitor's own maps app or in a new tab.
export const mapOf = (place: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place.replace(/\s+/g, " ").trim())}`;
