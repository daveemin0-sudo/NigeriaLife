// far.mjs  raw-<who>.json (pose.mjs) -> riders.far.glb : everyone who rides an okada or a keke in the traffic, each a light
// shape of their own sat where they sit, colours on their corners, `_TOP` 1 on what is dyed (see RealCars.ts: ridersOf)
import fs from 'fs';
import { MeshoptSimplifier, MeshoptEncoder } from 'meshoptimizer';
import { Document, NodeIO } from '@gltf-transform/core';
import * as F from '@gltf-transform/functions';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
await MeshoptSimplifier.ready;
const WANT = { okada_man: 1300, keke_man: 1000, okada_back_m: 900, okada_back_w: 1000, keke_m: 700, keke_w: 800 };
const doc = new Document(), buf = doc.createBuffer(), scene = doc.createScene(), look = doc.createMaterial('rest');
const acc = (a, t) => doc.createAccessor().setArray(a).setType(t).setBuffer(buf);
for (const [who, want] of Object.entries(WANT)) {
  const p = [], c = [], w = [], idx = [], at = new Map();
  for (const m of JSON.parse(fs.readFileSync(`raw-${who}.json`))) {
    const map = [];
    for (let i = 0; i < m.P.length / 3; i++) {
      const q = m.P.slice(i * 3, i * 3 + 3), k = q.map((v) => Math.round(v * 2000)).join() + m.W[i];
      let j = at.get(k);
      if (j === undefined) { j = p.length / 3; at.set(k, j); p.push(...q); c.push(...m.C.slice(i * 3, i * 3 + 3)); w.push(m.W[i]); }
      map.push(j);
    }
    for (let t = 0; t < m.I.length; t += 3) { const [a, b, d] = [map[m.I[t]], map[m.I[t + 1]], map[m.I[t + 2]]]; if (a !== b && b !== d && a !== d) idx.push(a, b, d); }
  }
  const pos = new Float32Array(p), told = new Float32Array(w.flatMap((v, i) => [...c.slice(i * 3, i * 3 + 3).map((x) => Math.sqrt(Math.min(1, x))), v]));
  let [out, err] = MeshoptSimplifier.simplifyWithAttributes(new Uint32Array(idx), pos, 3, told, 4, [0.35, 0.35, 0.35, 0.5], null, want * 3, 0.08, []);
  if (out.length > want * 3 * 1.4) [out, err] = MeshoptSimplifier.simplifySloppy(new Uint32Array(idx), pos, 3, null, want * 3, 0.05);
  const n = new Float32Array(pos.length);
  for (let t = 0; t < out.length; t += 3) {
    const [a, b, d] = [out[t] * 3, out[t + 1] * 3, out[t + 2] * 3];
    const u = [0, 1, 2].map((k) => pos[b + k] - pos[a + k]), v = [0, 1, 2].map((k) => pos[d + k] - pos[a + k]);
    const r = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    for (const q of [a, b, d]) for (let k = 0; k < 3; k++) n[q + k] += r[k];
  }
  for (let i = 0; i < n.length; i += 3) { const l = Math.hypot(n[i], n[i + 1], n[i + 2]) || 1; for (let k = 0; k < 3; k++) n[i + k] /= l; }
  console.log(who, idx.length / 3, '->', out.length / 3, err.toFixed(4));
  const prim = doc.createPrimitive().setMaterial(look).setIndices(acc(new Uint32Array(out), 'SCALAR')).setAttribute('POSITION', acc(pos, 'VEC3')).setAttribute('NORMAL', acc(n, 'VEC3')).setAttribute('COLOR_0', acc(new Float32Array(c.map((v) => Math.min(1, v))), 'VEC3')).setAttribute('_TOP', acc(new Float32Array(w), 'SCALAR'));
  scene.addChild(doc.createNode(who).setMesh(doc.createMesh(who).addPrimitive(prim)));
}
await doc.transform(F.prune(), F.meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
await new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder }).write('riders.far.glb', doc);
console.log(fs.statSync('riders.far.glb').size);
