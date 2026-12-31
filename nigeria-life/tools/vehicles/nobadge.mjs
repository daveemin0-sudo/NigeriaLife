// nobadge.mjs: takes a maker's badge off a car's nose. Run from a folder with @gltf-transform and meshoptimizer.
//   node nobadge.mjs model.glb  minY maxY   (the loose piece in the middle of the nose between those heights)
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';

const [, , file, lowest, highest] = process.argv;
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const doc = await io.read(file);
let off = 0;
for (const node of doc.getRoot().listNodes()) for (const prim of node.getMesh()?.listPrimitives() ?? []) {
  const w = node.getWorldMatrix();
  const at = prim.getAttribute('POSITION');
  const index = prim.getIndices();
  const inBadge = (i) => {
    const v = at.getElement(i, []);
    const [x, y, z] = [0, 1, 2].map((r) => v[0] * w[r] + v[1] * w[4 + r] + v[2] * w[8 + r] + w[12 + r]);
    return Math.abs(x) < 0.09 && y > +lowest && y < +highest && z > 2;
  };
  const keep = [];
  for (let t = 0; t < index.getCount(); t += 3) {
    const tri = [0, 1, 2].map((j) => index.getScalar(t + j));
    if (tri.every(inBadge)) off += 1;
    else keep.push(...tri);
  }
  if (keep.length < index.getCount()) prim.setIndices(doc.createAccessor().setType('SCALAR').setArray(new Uint16Array(keep)).setBuffer(index.getBuffer()));
}
await doc.transform(prune());
await io.write(file, doc);
console.log(file, off, 'triangles off');
