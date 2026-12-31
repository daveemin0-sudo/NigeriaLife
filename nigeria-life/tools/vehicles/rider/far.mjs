// far.mjs  raw.json -> okada_ride.far.glb  (one light shape, its colours on its corners)
import fs from 'fs'; const kind = process.argv[2] ?? 'okada', name = kind === 'keke' ? 'keke_man' : 'okada_ride'; 
const { MeshoptSimplifier, MeshoptEncoder } = await import('meshoptimizer'); const { Document, NodeIO } = await import('@gltf-transform/core'); const F = await import('@gltf-transform/functions'); const { ALL_EXTENSIONS } = await import('@gltf-transform/extensions');
await MeshoptSimplifier.ready; const raw = JSON.parse(fs.readFileSync(`raw-${kind}.json`)); const want = { person: kind === 'keke' ? 1300 : 1900, bike: 2100 };
const P = [], C = [], N = [], I = [];
// The bike is the light one of ../okada.mjs, in the red most of them are
if (kind === 'okada') {
  const { MeshoptDecoder } = await import('meshoptimizer'); await MeshoptDecoder.ready;
  const bike = await new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder }).read(process.argv[3] ?? 'okada.far.glb'); await bike.transform(F.dequantize());
  for (const node of bike.getRoot().listNodes()) for (const prim of node.getMesh()?.listPrimitives() ?? []) {
    const base = P.length / 3, m = node.getWorldMatrix(), [p, n, c] = ['POSITION', 'NORMAL', 'COLOR_0'].map((k) => prim.getAttribute(k)), red = prim.getMaterial()?.getName() === 'paint' ? [0.42, 0.012, 0.012] : [1, 1, 1];
    for (let i = 0; i < p.getCount(); i++) { const [x, y, z] = p.getElement(i, []); P.push(m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]); N.push(...n.getElement(i, []).slice(0, 3)); C.push(...c.getElement(i, []).slice(0, 3).map((v, k) => Math.min(1, v * red[k]))); }
    for (const i of prim.getIndices().getArray()) I.push(i + base);
  }
}
for (const set of ['person']) {
  const p = [], c = [], idx = [], at = new Map(); for (const m of raw.filter((m) => m.skin === (set === 'person'))) { const map = []; for (let i = 0; i < m.P.length / 3; i++) { const q = m.P.slice(i * 3, i * 3 + 3); const k = q.map((v) => Math.round(v * 2000)).join(); let j = at.get(k); if (j === undefined) { j = p.length / 3; at.set(k, j); p.push(...q); c.push(...m.C.slice(i * 3, i * 3 + 3)); } map.push(j); } for (let t = 0; t < m.I.length; t += 3) { const [a, b, d] = [map[m.I[t]], map[m.I[t + 1]], map[m.I[t + 2]]]; if (a !== b && b !== d && a !== d) idx.push(a, b, d); } }
  const pos = new Float32Array(p), col = new Float32Array(c.map((v) => Math.sqrt(Math.min(1, v)))); const w = set === 'person' ? 0.35 : 0.12;
  let [out, err] = MeshoptSimplifier.simplifyWithAttributes(new Uint32Array(idx), pos, 3, col, 3, [w, w, w], null, want[set] * 3, 0.08, set === 'bike' ? ['Prune'] : []); if (out.length > want[set] * 3 * 1.4) { [out, err] = MeshoptSimplifier.simplifySloppy(new Uint32Array(idx), pos, 3, null, want[set] * 3, 0.05); }
  console.log(set, idx.length / 3, '->', out.length / 3, err.toFixed(4)); const base = P.length / 3; const n = new Float32Array(pos.length); for (let t = 0; t < out.length; t += 3) { const [a, b, d] = [out[t] * 3, out[t + 1] * 3, out[t + 2] * 3]; const u = [0, 1, 2].map((k) => pos[b + k] - pos[a + k]), v = [0, 1, 2].map((k) => pos[d + k] - pos[a + k]); const r = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; for (const q of [a, b, d]) for (let k = 0; k < 3; k++) n[q + k] += r[k]; }
  P.push(...pos); C.push(...c.map((v) => Math.min(1, v))); for (let i = 0; i < n.length; i += 3) { const l = Math.hypot(n[i], n[i + 1], n[i + 2]) || 1; N.push(n[i] / l, n[i + 1] / l, n[i + 2] / l); } for (const i of out) I.push(i + base);
}
const d = new Document(); const buf = d.createBuffer(); const acc = (a, t) => d.createAccessor().setArray(a).setType(t).setBuffer(buf); const prim = d.createPrimitive().setAttribute('POSITION', acc(new Float32Array(P), 'VEC3')).setAttribute('NORMAL', acc(new Float32Array(N), 'VEC3')).setAttribute('COLOR_0', acc(new Float32Array(C), 'VEC3')).setIndices(acc(new Uint32Array(I), 'SCALAR')).setMaterial(d.createMaterial('rest'));
d.createScene().addChild(d.createNode('rest').setMesh(d.createMesh('rest').addPrimitive(prim))); await d.transform(F.prune(), F.meshopt({ encoder: MeshoptEncoder, level: 'medium' })); const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder }); await io.write(name + '.far.glb', d); console.log(fs.statSync(name + '.far.glb').size);
