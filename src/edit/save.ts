// Gives the finished film to the person. On an iPhone or iPad the share sheet opens, with "Save Video" in it; that item
// is Apple's own, so everywhere else, Android too, it is a download.
type Host = { use(name: string): Promise<{ save(o: { filename: string; data: Blob }): Promise<unknown> } | null> };
const apple = typeof navigator !== "undefined" && (/iPhone|iPad/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)); // an iPad says it is a Mac
export type Saved = "saved" | "closed" | "failed";

export async function saveFilm(blob: Blob, name: string): Promise<Saved> {
  const host = (window as unknown as { claude?: Host }).claude; // shown as a private page inside Claude: only the page's host can save
  const closed = (e: unknown) => /abort|cancel|declin|dismiss/i.test(`${(e as Error)?.name} ${(e as { code?: string })?.code} ${(e as Error)?.message}`);
  try {
    if (host?.use) {
      const d = await host.use("downloads");
      if (!d) return "failed";
      await d.save({ filename: name, data: blob });
      return "saved";
    }
    const file = new File([blob], name, { type: blob.type });
    if (apple && navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file] }); return "saved"; }
    const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: name });
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 60_000);
    return "saved";
  } catch (e) { return closed(e) ? "closed" : "failed"; }
}
