// Reads a .glb as numbers: its nodes, shapes and movements (nothing in it is run)
import fs from 'node:fs';
import * as THREE from 'three';
const TYPES = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };
const SIZES = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
export function readGlb(file) {
  const b = fs.readFileSync(file);
  const n = b.readUInt32LE(12);
  const json = JSON.parse(b.subarray(20, 20 + n));
  const bin = b.subarray(28 + n);
  const get = (i) => {
    const a = json.accessors[i], v = json.bufferViews[a.bufferView], T = TYPES[a.componentType], c = SIZES[a.type];
    const start = (v.byteOffset ?? 0) + (a.byteOffset ?? 0), step = v.byteStride ?? T.BYTES_PER_ELEMENT * c;
    const out = new (a.normalized ? Float32Array : T)(a.count * c), top = a.normalized ? { 5120: 127, 5121: 255, 5122: 32767, 5123: 65535 }[a.componentType] : 1;
    const view = new DataView(bin.buffer, bin.byteOffset + start);
    const read = { 5120: 'getInt8', 5121: 'getUint8', 5122: 'getInt16', 5123: 'getUint16', 5125: 'getUint32', 5126: 'getFloat32' }[a.componentType];
    for (let k = 0; k < a.count; k++) for (let j = 0; j < c; j++) out[k * c + j] = view[read](k * step + j * T.BYTES_PER_ELEMENT, true) / top;
    return out;
  };
  const image = (i) => { const v = json.bufferViews[json.images[i].bufferView]; return { data: bin.subarray(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength), type: json.images[i].mimeType }; };
  /** The nodes as a tree of three.js objects, moved but never drawn */
  const nodes = json.nodes.map((x) => {
    const o = new THREE.Object3D();
    o.name = x.name ?? '';
    if (x.matrix) new THREE.Matrix4().fromArray(x.matrix).decompose(o.position, o.quaternion, o.scale);
    if (x.translation) o.position.fromArray(x.translation);
    if (x.rotation) o.quaternion.fromArray(x.rotation);
    if (x.scale) o.scale.fromArray(x.scale);
    return o;
  });
  json.nodes.forEach((x, i) => (x.children ?? []).forEach((c) => nodes[i].add(nodes[c])));
  const roots = nodes.filter((o) => !o.parent);
  const update = () => roots.forEach((o) => o.updateMatrixWorld(true));
  update();
  const clips = (json.animations ?? []).map((a) => {
    const tracks = a.channels.map((c) => {
      const s = a.samplers[c.sampler], times = get(s.input), values = get(s.output), path = c.target.path;
      const K = path === 'rotation' ? THREE.QuaternionLinearInterpolant : THREE.LinearInterpolant;
      return { node: nodes[c.target.node], path, times, at: new K(times, values, path === 'rotation' ? 4 : 3) };
    });
    return { name: a.name, seconds: Math.max(...tracks.map((t) => t.times[t.times.length - 1])), pose: (t) => { for (const k of tracks) { const v = k.at.evaluate(t); if (k.path === 'rotation') k.node.quaternion.set(v[0], v[1], v[2], v[3]).normalize(); else if (k.path === 'translation') k.node.position.set(v[0], v[1], v[2]); else k.node.scale.set(v[0], v[1], v[2]); } update(); } };
  });
  return { json, get, image, nodes, roots, clips };
}
