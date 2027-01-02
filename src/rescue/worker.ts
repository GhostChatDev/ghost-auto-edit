// Beside the page: ffmpeg itself, turning one clip into a kind that every phone opens. The clip is read piece by piece from
// where it lies, so a long one doesn't fill the memory.
type Core = { exec: (...a: string[]) => number; setLogger: (f: (m: { message: string }) => void) => void; setProgress: (f: (p: { progress: number; time: number }) => void) => void; FS: { mkdir: (p: string) => void; mount: (fs: unknown, o: object, p: string) => void; filesystems: { WORKERFS: unknown }; readFile: (p: string) => Uint8Array<ArrayBuffer> } };
export type Ask = { from: string; file: File };
export type Said = { part: number } | { bad: string } | { out: Uint8Array<ArrayBuffer> };
const say = (x: Said, give: Transferable[] = []) => (self as unknown as Worker).postMessage(x, give);
const MOST = 60; // seconds of it: this is slow work for a phone

self.onmessage = async ({ data: { from, file } }: MessageEvent<Ask>) => {
  const said: string[] = [];
  try {
    const { files } = (await (await fetch(`${from}list.json`)).json()) as { files: { name: string; sha256: string }[] }, at = (name: string) => `${from}${name}?${files.find((f) => f.name === name)!.sha256.slice(0, 8)}`;
    const { default: start } = (await import(/* @vite-ignore */ at("ffmpeg-core.js"))) as { default: (o: object) => Promise<Core> };
    const core = await start({ wasmBinary: new Uint8Array(await (await fetch(at("ffmpeg-core.wasm"))).arrayBuffer()) });
    core.setLogger(({ message }) => { said.push(message); if (said.length > 40) said.shift(); const t = /time=(\d+):(\d+):([\d.]+)/.exec(message); if (t) say({ part: Math.min(0.98, (+t[1] * 3600 + +t[2] * 60 + +t[3]) / MOST) }); });
    core.FS.mkdir("/in"); core.FS.mount(core.FS.filesystems.WORKERFS, { files: [file] }, "/in");
    const code = core.exec("-i", `/in/${file.name}`, "-t", String(MOST), "-map", "0:v:0", "-map", "0:a:0?", "-vf", "scale='min(1280,iw)':'min(1280,ih)':force_original_aspect_ratio=decrease:force_divisible_by=2,fps=30", "-pix_fmt", "yuv420p", "-c:v", "libx264", "-preset", "ultrafast", "-crf", "20", "-g", "30", "-c:a", "aac", "-b:a", "160k", "-ac", "2", "-movflags", "+faststart", "/out.mp4");
    if (code) throw new Error(said.filter((l) => /error|invalid|not found|could not/i.test(l)).pop() ?? `ffmpeg ended with ${code}`);
    const out = core.FS.readFile("/out.mp4");
    say({ out }, [out.buffer]);
  } catch (e) { say({ bad: (e as Error).message || String(e) }); }
};
