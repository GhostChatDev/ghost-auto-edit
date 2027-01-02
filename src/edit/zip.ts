// Several files as one .zip, nothing pressed together: films and photos are small already. The files stay where they lie and
// are only read through once for their check sum, so a big clip doesn't fill the memory.
const TABLE = Uint32Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
export async function crc(b: Blob, signal?: AbortSignal): Promise<number> {
  let c = 0xffffffff;
  for (let at = 0; at < b.size; at += 4 << 20) { signal?.throwIfAborted(); for (const x of new Uint8Array(await b.slice(at, at + (4 << 20)).arrayBuffer())) c = TABLE[(c ^ x) & 255] ^ (c >>> 8); }
  return (c ^ 0xffffffff) >>> 0;
}
export const MOST_ZIP = 4_000_000_000; // the old kind of .zip ends there
export async function zip(files: { name: string; data: Blob }[], signal?: AbortSignal): Promise<Blob> {
  if (files.reduce((n, f) => n + f.data.size, 0) > MOST_ZIP) throw new Error("These clips are too large for one file.");
  const out: BlobPart[] = [], end: BlobPart[] = [];
  let at = 0, long = 0;
  for (const f of files) {
    const name = new TextEncoder().encode(f.name), sum = await crc(f.data, signal), same = new Uint8Array(26), v = new DataView(same.buffer);
    v.setUint16(0, 20, true); v.setUint16(2, 0x0800, true); v.setUint16(8, 0x21, true); // letters as UTF-8; 1 January 1980, as nobody asks
    v.setUint32(10, sum, true); v.setUint32(14, f.data.size, true); v.setUint32(18, f.data.size, true); v.setUint16(22, name.length, true);
    out.push(Uint8Array.of(0x50, 0x4b, 3, 4), same, name, f.data);
    const more = new Uint8Array(14); new DataView(more.buffer).setUint32(10, at, true);
    end.push(Uint8Array.of(0x50, 0x4b, 1, 2, 20, 0), same, more, name);
    at += 30 + name.length + f.data.size; long += 46 + name.length;
  }
  const last = new Uint8Array(22), v = new DataView(last.buffer);
  last.set([0x50, 0x4b, 5, 6]); v.setUint16(8, files.length, true); v.setUint16(10, files.length, true); v.setUint32(12, long, true); v.setUint32(16, at, true);
  return new Blob([...out, ...end, last], { type: "application/zip" });
}
