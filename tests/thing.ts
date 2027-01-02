// A 3D thing without moves, as small as it can be: one box with a side in red.
export function box(): Buffer {
  const p: number[] = [], faces = [[0, 1, 1], [0, 1, -1], [1, 1, 1], [1, 1, -1], [2, 1, 1], [2, 1, -1]];
  for (const [axis, size, side] of faces) for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { const at = [0, 0, 0]; at[axis] = size * side; at[(axis + 1) % 3] = u * side; at[(axis + 2) % 3] = v; p.push(...at); }
  const bin = Buffer.from(new Float32Array(p).buffer), json = Buffer.from(JSON.stringify({ asset: { version: "2.0" }, scene: 0, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0 }], meshes: [{ primitives: [{ attributes: { POSITION: 0 }, material: 0 }] }], materials: [{ pbrMetallicRoughness: { baseColorFactor: [0.8, 0.1, 0.1, 1] } }], accessors: [{ bufferView: 0, componentType: 5126, count: p.length / 3, type: "VEC3", min: [-1, -1, -1], max: [1, 1, 1] }], bufferViews: [{ buffer: 0, byteLength: bin.length }], buffers: [{ byteLength: bin.length }] }).padEnd(1024));
  const head = Buffer.alloc(20), mid = Buffer.alloc(8);
  head.write("glTF"); [2, 28 + json.length + bin.length, json.length, 0x4e4f534a].forEach((n, i) => head.writeUInt32LE(n, 4 + i * 4)); mid.writeUInt32LE(bin.length, 0); mid.writeUInt32LE(0x004e4942, 4);
  return Buffer.concat([head, json, mid, bin]);
}
