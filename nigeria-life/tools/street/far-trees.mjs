// far-trees.mjs in.glb out.glb   adds a light shape of each tree trunk to the models, for trees far off
// (run where @gltf-transform/core, @gltf-transform/extensions and meshoptimizer are installed)
import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions'; import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
const [, , from, to] = process.argv; await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const doc = await io.read(from); const root = doc.getRoot(); const scene = root.listScenes()[0]; const buffer = root.listBuffers()[0];
for (const [name, share] of [['main_palm', 0.3], ['main_tree', 0.16]]) {
  const node = root.listNodes().find((n) => n.getName() === name); const prim = node.getMesh().listPrimitives()[0];
  const P = prim.getAttribute('POSITION'); const n = P.getCount(); const at = new Float32Array(n * 3); const e = []; for (let i = 0; i < n; i++) { P.getElement(i, e); at.set(e, i * 3); }
  const index = Uint32Array.from(prim.getIndices().getArray()); const goal = Math.floor((index.length * share) / 3) * 3;
  const [few, error] = MeshoptSimplifier.simplifySloppy(index, at, 3, null, goal, 1);
  // Only the corners still used
  const map = new Map(); const order = []; const idx = Uint16Array.from(few, (v) => { if (!map.has(v)) { map.set(v, order.length); order.push(v); } return map.get(v); });
  const p2 = doc.createPrimitive(); for (const s of prim.listSemantics()) { const a = prim.getAttribute(s); const size = a.getElementSize(); const arr = new (a.getArray().constructor)(order.length * size); order.forEach((v, i) => { for (let k = 0; k < size; k++) arr[i * size + k] = a.getArray()[v * size + k]; }); p2.setAttribute(s, doc.createAccessor().setType(a.getType()).setArray(arr).setNormalized(a.getNormalized()).setBuffer(buffer)); }
  p2.setIndices(doc.createAccessor().setType('SCALAR').setArray(idx).setBuffer(buffer)); if (prim.getMaterial()) p2.setMaterial(prim.getMaterial());
  scene.addChild(doc.createNode(`${name}_far`).setMesh(doc.createMesh(`${name}_far`).addPrimitive(p2)).setScale(node.getScale()).setTranslation(node.getTranslation()).setRotation(node.getRotation()));
  console.log(name, index.length / 3, few.length / 3, error);
}
await io.write(to, doc);
