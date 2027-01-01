// Opens a sound file on the device: a song for under the film, or a single sound. Reading only.
import { ALL_FORMATS, AudioBufferSink, BlobSource, Input } from "mediabunny";
import type { Tune } from "./own-song.ts";

const RATE = 44_100, MOST = 300; // seconds of it that are used: five minutes of sound are 100 MB in a phone's memory
export async function openSong(f: File, most = MOST): Promise<Tune | { why: string }> {
  const input = new Input({ source: new BlobSource(f), formats: ALL_FORMATS });
  try {
    const track = await input.getPrimaryAudioTrack();
    if (!track) return { why: "There is no sound in this file." };
    if (!(await track.canDecode())) return { why: "This phone or browser can't play this kind of sound. MP3 and WAV work nearly everywhere." };
    const first = Math.max(0, await track.getFirstTimestamp()), long = Math.min(most, (await track.computeDuration()) - first);
    if (!(long > 0)) return { why: "This sound is empty." };
    let rate = 0, L = new Float32Array(0), R = L, top = 0;
    for await (const { buffer, timestamp } of new AudioBufferSink(track).buffers(first, first + long)) {
      if (!rate) { rate = buffer.sampleRate; L = new Float32Array(Math.ceil(long * rate)); R = new Float32Array(L.length); }
      const a = buffer.getChannelData(0), b = buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : a, at = Math.round((timestamp - first) * rate), skip = Math.max(0, -at), take = Math.min(a.length - skip, L.length - at - skip);
      if (take > 0) { L.set(a.subarray(skip, skip + take), at + skip); R.set(b.subarray(skip, skip + take), at + skip); }
      for (let i = 0; i < a.length; i += 7) top = Math.max(top, Math.abs(a[i]), Math.abs(b[i]));
    }
    if (top < 0.003) return { why: "Nothing can be heard in this file." };
    const named = { name: f.name, id: `${f.name}|${f.size}` };
    if (rate === RATE) return { ...named, L, R };
    const off = new OfflineAudioContext(2, Math.round((L.length / rate) * RATE), RATE), whole = off.createBuffer(2, L.length, rate), s = off.createBufferSource();
    whole.copyToChannel(L, 0); whole.copyToChannel(R, 1); L = R = new Float32Array(0);
    s.buffer = whole; s.connect(off.destination); s.start();
    const got = await off.startRendering();
    return { ...named, L: got.getChannelData(0), R: got.getChannelData(1) };
  } catch { return { why: "This file can't be read as sound." }; } finally { input.dispose(); }
}
