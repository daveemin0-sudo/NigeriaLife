// pack.mjs : what light.py wrote, as the files the game reads. node pack.mjs <in> <room> <public>
//   public/models/rooms/lit/<room>.glb (floor, walls, pieces, ceiling: where, which way, which surface, and the light on it)
//   public/textures/rooms/<room>-{lamp,day}.webp (the light on floor, walls and ceiling), -{lamp,day}-env.webp (what is mirrored), -own.webp (its own pictures)
import { readFileSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { quantize, reorder } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';

const [from, room, out] = process.argv.slice(2);
await MeshoptEncoder.ready; await MeshoptSimplifier.ready;
const info = JSON.parse(readFileSync(`${from}/${room}.json`)), bin = readFileSync(`${from}/${room}.bin`);
const KIND = { float32: Float32Array, uint8: Uint8Array, uint32: Uint32Array };
const readRaw = ([at, n, type]) => new KIND[type](bin.buffer.slice(bin.byteOffset + at, bin.byteOffset + at + n * KIND[type].BYTES_PER_ELEMENT));
const read = readRaw;
const doc = new Document(), buffer = doc.createBuffer(), scene = doc.createScene();
const acc = (type, a, normalized = false) => doc.createAccessor().setType(type).setArray(a).setNormalized(normalized).setBuffer(buffer);
const used = new Set();
for (const g of info.groups) if (g.matter) { const m = read(g.matter); for (let i = 0; i < m.length; i += 4) used.add(m[i]); }
const layers = [...used].sort((a, b) => a - b), TILE = 1024;
let triangles = 0, corners = 0;
/** The corners the light did not need after all go again: each may shift the shape by 6 mm, or the light by a hair, no more */
function lean(g) {
  const at = read(g.position), up = read(g.normal), uv = read(g.uv), lamp = read(g.lamp), day = read(g.day), matter = read(g.matter), n = at.length / 3, each = 11, by = new Float32Array(n * each);
  for (let i = 0; i < n; i++) { const o = i * each; for (let k = 0; k < 3; k++) { by[o + k] = up[i * 3 + k]; by[o + 3 + k] = lamp[i * 3 + k] / 255; by[o + 6 + k] = day[i * 3 + k] / 255; } by[o + 9] = uv[i * 2]; by[o + 10] = uv[i * 2 + 1]; }
  const weights = [0.02, 0.02, 0.02, 0.16, 0.16, 0.16, 0.16, 0.16, 0.16, 0.06, 0.06];
  const [index] = MeshoptSimplifier.simplifyWithAttributes(read(g.index), at, 3, by, each, weights, null, 0, 0.006, ['ErrorAbsolute', 'Prune']);
  const to = new Int32Array(n).fill(-1), keep = [];
  const idx = index.map((v) => (to[v] < 0 ? (to[v] = keep.push(v) - 1) : to[v])), pick = (a, k) => { const o = new a.constructor(keep.length * k); keep.forEach((v, i) => { for (let j = 0; j < k; j++) o[i * k + j] = a[v * k + j]; }); return o; };
  return { index: idx, position: pick(at, 3), normal: pick(up, 3), uv: pick(uv, 2), lamp: pick(lamp, 3), day: pick(day, 3), matter: pick(matter, 4) };
}
for (const was of info.groups) {
  const slim = was.kind === 'lit' ? lean(was) : null, g = slim ?? was, read = (a) => (slim ? a.slice() : readRaw(a)), long = (a) => (slim ? a.length : a[1]);
  const prim = doc.createPrimitive().setIndices(acc('SCALAR', read(g.index))).setAttribute('POSITION', acc('VEC3', read(g.position))).setAttribute('NORMAL', acc('VEC3', read(g.normal)));
  triangles += long(g.index) / 3; corners += long(g.position) / 3;
  const three = (a) => { const n = a.length / 3, o = new Uint8Array(n * 4); for (let i = 0; i < n; i++) o.set([a[i * 3], a[i * 3 + 1], a[i * 3 + 2], 255], i * 4); return o; };
  if (g.uv) {
    const uv = read(g.uv), idx = read(g.index), t = new Int16Array(uv.length), k = TILE / 2; let far = 0;
    for (let i = 0; i < uv.length; i++) { far = Math.max(far, Math.abs(uv[i])); t[i] = Math.max(-32767, Math.min(32767, Math.round(uv[i] * k))); }
    if (far * k > 32767) console.log('  a picture repeats too often in', was.name, far); void idx;
    prim.setAttribute('_TILE', acc('VEC2', t));
    const m = read(g.matter); for (let i = 0; i < m.length; i += 4) m[i] = layers.indexOf(m[i]);
    prim.setAttribute('_MATTER', acc('VEC4', m));
  }
  if (g.light) { const l = read(g.light), s = new Uint16Array(l.length); for (let i = 0; i < l.length; i++) s[i] = Math.round(Math.min(1, Math.max(0, l[i])) * 65535); prim.setAttribute('_SPOT', acc('VEC2', s, true)); }
  for (const [name, key] of [['_LAMP', 'lamp'], ['_DAY', 'day'], ['_TINT', 'tint']]) if (g[key]) prim.setAttribute(name, acc('VEC4', three(read(g[key])), true));
  scene.addChild(doc.createNode(was.name).setExtras({ kind: was.kind }).setMesh(doc.createMesh(was.name).addPrimitive(prim)));
}
doc.getRoot().setExtras({ layers, probe: info.probe, size: info.size, limit: info.limit, own: info.skins });
scene.setExtras({ layers, probe: info.probe, size: info.size, limit: info.limit, own: info.skins });
await doc.transform(reorder({ encoder: MeshoptEncoder }), quantize({ quantizePosition: 14, quantizeNormal: 8 }));
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
mkdirSync(`${out}/models/rooms/lit`, { recursive: true }); mkdirSync(`${out}/textures/rooms`, { recursive: true });
await new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder }).write(`${out}/models/rooms/lit/${room}.glb`, doc);
console.log(room, 'triangles', triangles, 'corners', corners, 'surfaces', layers.join());
