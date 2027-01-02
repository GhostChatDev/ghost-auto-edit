// A clip this phone or browser can't open (an old camera's AVI, a WMV, a strange codec) goes through ffmpeg, on the device.
// Only where the app was built with it (npm run ffmpeg), and only then is it fetched.
import type { Said } from "./worker.ts";

const home = () => new URL(`${import.meta.env.BASE_URL}ffmpeg/`, document.baseURI).href;
let known: Promise<boolean> | undefined;
export const canRescue = (): Promise<boolean> => (known ??= (async () => {
  if (!/^https?:/.test(document.baseURI)) return false;
  try { const r = await fetch(`${home()}list.json`); return r.ok && Array.isArray((await r.json().catch(() => null))?.files); } catch { known = undefined; return false; }
})());

/** The same clip as an MP4, its first minute. Throws in plain words. */
export async function rescue(file: File, o: { onPart?: (part: number) => void; signal?: AbortSignal } = {}): Promise<File> {
  const { default: address } = await import("./worker.ts?worker&url"); // from a piece of this page, as the small AI (src/ai/run.ts): then the page's rule holds for it too
  const url = URL.createObjectURL(new Blob([`import ${JSON.stringify(new URL(address, document.baseURI).href)};postMessage({hello:1})`], { type: "text/javascript" })), w = new Worker(url, { type: "module" });
  try {
    await new Promise<void>((ok, no) => { w.onmessage = () => ok(); w.onerror = () => no(new Error("ffmpeg couldn't start here.")); });
    const bytes = await new Promise<Uint8Array<ArrayBuffer>>((ok, no) => {
      o.signal?.throwIfAborted(); o.signal?.addEventListener("abort", () => no(o.signal!.reason));
      w.onerror = () => no(new Error("ffmpeg stopped. The clip may be too large for this phone."));
      w.onmessage = ({ data }: MessageEvent<Said>) => { if ("part" in data) o.onPart?.(data.part); else if ("bad" in data) no(new Error(data.bad)); else ok(data.out); };
      w.postMessage({ from: home(), file: new File([file], `clip${/\.\w+$/.exec(file.name)?.[0] ?? ""}`) });
    });
    return new File([bytes], file.name.replace(/\.\w+$/, "") + ".mp4", { type: "video/mp4" });
  } finally { w.terminate(); URL.revokeObjectURL(url); }
}
