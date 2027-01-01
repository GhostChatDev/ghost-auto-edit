// Opens a sound file on the device: a song for under the film, or a single sound. Reading only.
import { ALL_FORMATS, AudioBufferSink, BlobSource, Input } from "mediabunny";
import type { Tune } from "./own-song.ts";

const RATE = 44_100, MOST = 300; // seconds of it that are used
const STEP = 10, EDGE = 0.05, FULL = 32_767; // seconds turned to our rate at a time, and a little more on both sides, so that no seam is heard

// Turned to 44,100 numbers a second piece by piece, and kept as whole numbers: five minutes take 53 MB of a phone's memory.
export async function openSong(f: File, most = MOST): Promise<Tune | { why: string }> {
  const input = new Input({ source: new BlobSource(f), formats: ALL_FORMATS });
  try {
    const track = await input.getPrimaryAudioTrack();
    if (!track) return { why: "There is no sound in this file." };
    if (!(await track.canDecode())) return { why: "This phone or browser can't play this kind of sound. MP3 and WAV work nearly everywhere." };
    const first = Math.max(0, await track.getFirstTimestamp()), whole = (await track.computeDuration()) - first, long = Math.min(most, whole);
    if (!(long > 0)) return { why: "This sound is empty." };
    const n = Math.round(long * RATE), L = new Int16Array(n), R = new Int16Array(n), put = (to: Int16Array, at: number, v: number) => { if (at >= 0 && at < n) to[at] = Math.round(Math.max(-1, Math.min(1, v)) * FULL); };
    let rate = 0, top = 0, edge = 0, size = 0, base = 0, a = new Float32Array(0), b = a; // a and b hold the piece from base - edge on, in the file's own rate
    const turn = async () => {
      const off = new OfflineAudioContext(2, Math.round((STEP + 2 * EDGE) * RATE), RATE), all = off.createBuffer(2, a.length, rate), s = off.createBufferSource();
      all.copyToChannel(a, 0); all.copyToChannel(b, 1); s.buffer = all; s.connect(off.destination); s.start();
      const got = await off.startRendering(), l = got.getChannelData(0), r = got.getChannelData(1), from = Math.round(EDGE * RATE), at = Math.round((base / rate) * RATE);
      for (let i = 0; i < STEP * RATE; i++) { put(L, at + i, l[from + i]); put(R, at + i, r[from + i]); }
      a.copyWithin(0, size); b.copyWithin(0, size); a.fill(0, 2 * edge); b.fill(0, 2 * edge); base += size;
    };
    for await (const { buffer, timestamp } of new AudioBufferSink(track).buffers(first, first + long)) {
      if (!rate) { rate = buffer.sampleRate; edge = Math.round(EDGE * rate); size = STEP * rate; a = new Float32Array(size + 2 * edge); b = new Float32Array(a.length); }
      const l = buffer.getChannelData(0), r = buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : l, at = Math.round((timestamp - first) * rate);
      for (let i = 0; i < l.length; i += 7) top = Math.max(top, Math.abs(l[i]), Math.abs(r[i]));
      if (rate === RATE) { for (let i = 0; i < l.length; i++) { put(L, at + i, l[i]); put(R, at + i, r[i]); } continue; }
      for (let i = Math.max(0, -at); i < l.length;) {
        const spot = at + i - base + edge, take = Math.min(l.length - i, a.length - spot);
        if (take <= 0) { await turn(); continue; }
        if (spot >= 0) { a.set(l.subarray(i, i + take), spot); b.set(r.subarray(i, i + take), spot); }
        i += take;
      }
    }
    if (top < 0.003) return { why: "Nothing can be heard in this file." };
    if (rate !== RATE) while (base < long * rate) await turn();
    return { name: f.name, id: `${f.name}|${f.size}|${f.lastModified}`, L, R, unit: 1 / FULL, ...(whole > most + 0.5 ? { longer: true } : {}) };
  } catch { return { why: "This file can't be read as sound." }; } finally { input.dispose(); }
}
