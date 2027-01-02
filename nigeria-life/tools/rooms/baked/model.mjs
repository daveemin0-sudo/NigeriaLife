// model.mjs : a free model (glTF) as plain triangles for models.py, lighter if asked. node model.mjs <in.gltf|glb> <outdir> <name> [triangles]
import { writeFileSync, mkdirSync } from 'node:fs';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dequantize, flatten, join, prune, simplify, unpartition, weld, unweld } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptSimplifier } from 'meshoptimizer';
const [file, dir, name, want] = process.argv.slice(2);
await MeshoptDecoder.ready; await MeshoptSimplifier.ready;
const doc = await new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder }).read(file);
await doc.transform(dequantize(), flatten(), prune());
const count = () => doc.getRoot().listMeshes().flatMap((m) => m.listPrimitives()).reduce((n, p) => n + (p.getIndices()?.getCount() ?? p.getAttribute('POSITION').getCount()) / 3, 0);
const was = count();
if (want && was > +want) await doc.transform(weld(), simplify({ simplifier: MeshoptSimplifier, ratio: +want / was, error: 0.02 }));
await doc.transform(unweld());
mkdirSync(dir, { recursive: true });
const parts = [], mats = doc.getRoot().listMaterials();
for (const n of doc.getRoot().listNodes()) {
  const mesh = n.getMesh(); if (!mesh) continue;
  const m = n.getWorldMatrix();
  for (const p of mesh.listPrimitives()) {
    const [P, N, U] = ['POSITION', 'NORMAL', 'TEXCOORD_0'].map((k) => p.getAttribute(k)), c = P.getCount(), out = new Float32Array(c * 8), v = [0, 0, 0], q = [0, 0, 0], u = [0, 0];
    for (let i = 0; i < c; i++) {
      P.getElement(i, v); N.getElement(i, q); if (U) U.getElement(i, u);
      const [x, y, z] = v, [a, b, d] = q; out.set([m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]], i * 8);
      const w = [m[0] * a + m[4] * b + m[8] * d, m[1] * a + m[5] * b + m[9] * d, m[2] * a + m[6] * b + m[10] * d], l = Math.hypot(...w) || 1; out.set([...w.map((s) => s / l), ...u], i * 8 + 3);
    }
    const mat = p.getMaterial(), f = `${name}.${parts.length}.bin`; writeFileSync(`${dir}/${f}`, out);
    parts.push({ file: f, material: mat?.getName() ?? '', index: mats.indexOf(mat), triangles: c / 3, colour: mat?.getBaseColorFactor(), metal: mat?.getMetallicFactor(), rough: mat?.getRoughnessFactor(), alpha: mat?.getAlphaMode() });
  }
}
const pictures = {};
mats.forEach((m, i) => { const t = m.getBaseColorTexture(); if (t) { const f = `${name}.m${i}.${(t.getMimeType() ?? 'image/png').split('/')[1]}`; writeFileSync(`${dir}/${f}`, t.getImage()); pictures[i] = f; } });
writeFileSync(`${dir}/${name}.json`, JSON.stringify({ parts, pictures }));
console.log(name, was, '->', count(), parts.map((p) => `${p.material}:${p.triangles}`).join(' '), JSON.stringify(pictures));
