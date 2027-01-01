import { songFor } from "./song.ts";
import type { StyleId } from "./styles.ts";

self.onmessage = (e: MessageEvent<{ style: StyleId; seconds: number; seed: number }>) => {
  const s = songFor(e.data.style, e.data.seconds, e.data.seed);
  (self as unknown as Worker).postMessage(s, [s.L.buffer, s.R.buffer]);
};
