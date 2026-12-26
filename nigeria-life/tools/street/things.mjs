// things.mjs  real scanned things (chair, tyre, gate, stool, grass), cut down, their pictures on one sheet
import { createRequire } from 'module'; const req = createRequire(import.meta.url); const sharp = req('sharp'); import fs from 'fs';
import { NodeIO } from '@gltf-transform/core'; import { MeshoptSimplifier } from 'meshoptimizer';
import * as THREE from 'three';
await MeshoptSimplifier.ready; const S = './src/'; const N = 1024;
const WANT = [['plastic_monobloc_chair_01', 900, 0, 0, 256], ['old_tyre', 420, 256, 0, 256], ['large_iron_gate', 5200, 512, 0, 256], ['wooden_stool_01', 420, 768, 0, 256], ['hand_truck', 1400, 0, 256, 256], ['grass_medium_01', 700, 256, 256, 256, /tall_a|mid_b/], ['weed_plant_02', 900, 512, 256, 256, /_a_LOD0/]];
const io = new NodeIO(); const out = {}, comp = [];
for (const [id, tris, X, Y, W, only] of WANT) {
  const dir = `${S}${id}/1k/`; const f = fs.readdirSync(dir).find((q) => q.endsWith('.gltf')); const doc = await io.read(dir + f); const P = [], NN = [], UV = [], I = [];
  for (const node of doc.getRoot().listNodes()) { const me = node.getMesh(); if (!me || (only && !only.test(node.getName()))) continue; const M = new THREE.Matrix4().fromArray(node.getWorldMatrix()); const nm = new THREE.Matrix3().getNormalMatrix(M);
    const t0 = new THREE.Vector3(); if (only) M.setPosition(0, 0, 0);
    for (const pr of me.listPrimitives()) { const p = pr.getAttribute('POSITION'), n = pr.getAttribute('NORMAL'), u = pr.getAttribute('TEXCOORD_0'); const b = P.length / 3; const e = [];
      for (let i = 0; i < p.getCount(); i++) { t0.fromArray(p.getElement(i, e)).applyMatrix4(M); P.push(t0.x, t0.y, t0.z); t0.fromArray(n.getElement(i, e)).applyMatrix3(nm).normalize(); NN.push(t0.x, t0.y, t0.z); u.getElement(i, e); UV.push(e[0], e[1]); }
      for (const q of pr.getIndices().getArray()) I.push(q + b); } }
  const idx = new Uint32Array(I); const attr = new Float32Array(P.length / 3 * 5); for (let i = 0; i < P.length / 3; i++) attr.set([NN[i * 3], NN[i * 3 + 1], NN[i * 3 + 2], UV[i * 2], UV[i * 2 + 1]], i * 5);
  const target = Math.min(idx.length, tris * 3); let [s, err] = MeshoptSimplifier.simplifyWithAttributes(idx, new Float32Array(P), 3, attr, 5, [0.4, 0.4, 0.4, 1.2, 1.2], null, target, 0.2, []);
  if (s.length > target * 1.25) [s, err] = MeshoptSimplifier.simplifySloppy(s, new Float32Array(P), 3, null, target, 0.1);
  const map = new Map(), g = { p: [], n: [], uv: [], i: [] }; let lo = Infinity; for (const q of s) lo = Math.min(lo, P[q * 3 + 1]);
  for (const q of s) { if (!map.has(q)) { map.set(q, map.size); g.p.push(P[q * 3], P[q * 3 + 1] - lo, P[q * 3 + 2]); g.n.push(...NN.slice(q * 3, q * 3 + 3)); const fr = (v) => v - Math.floor(v); g.uv.push((X + 2 + fr(UV[q * 2]) * (W - 4)) / N, (Y + 2 + fr(UV[q * 2 + 1]) * (W - 4)) / N); } g.i.push(map.get(q)); }
  for (const k of ['p', 'n', 'uv']) g[k] = g[k].map((v) => +v.toFixed(5)); out[id] = g; const bb = [0, 1, 2].map((a) => { let l = 1e9, h = -1e9; for (let i = a; i < g.p.length; i += 3) { l = Math.min(l, g.p[i]); h = Math.max(h, g.p[i]); } return `${l.toFixed(2)}..${h.toFixed(2)}`; });
  console.log(id, idx.length / 3, '->', s.length / 3, err.toFixed(4), bb.join(' '));
  const tex = fs.readdirSync(dir + 'textures'); const d = tex.find((q) => /_diff_/.test(q)), a = tex.find((q) => /_alpha_/.test(q)); let im = sharp(dir + 'textures/' + d).resize(W, W, { fit: 'fill' }).removeAlpha();
  if (a) { const al = await sharp(dir + 'textures/' + a).resize(W, W, { fit: 'fill' }).greyscale().raw().toBuffer(); im = sharp(await im.raw().toBuffer(), { raw: { width: W, height: W, channels: 3 } }).joinChannel(al, { raw: { width: W, height: W, channels: 1 } }); } else im = im.ensureAlpha();
  comp.push({ input: await im.png().toBuffer(), left: X, top: Y }); }
if (fs.existsSync('out/leaves.png')) comp.push({ input: await sharp('out/leaves.png').png().toBuffer(), left: 0, top: 512 });
await sharp({ create: { width: N, height: N, channels: 4, background: { r: 60, g: 70, b: 40, alpha: 0 } } }).composite(comp).webp({ quality: 86, alphaQuality: 90 }).toFile('out/things.webp');
fs.writeFileSync('out/things.json', JSON.stringify(out)); console.log('things', fs.statSync('out/things.webp').size);
