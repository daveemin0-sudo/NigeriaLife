import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * A room built of boxes (walls, skirting, panels, joints, the folds of a curtain) is hundreds of
 * separate things for the renderer to draw, each costing a phone as much as a sofa. Everything in
 * a room that never moves and looks alike is joined into one: same look, same textures, one draw.
 *
 * Left as they are: whatever matches `keep` by name (and all inside it), furniture models
 * ("real:" pieces), see-through things, skinned or instanced meshes, and anything hidden.
 * Returns how many separate things were joined.
 */
/** A copy in plain numbers: models packed small (16-bit positions scaled by their node) would be cut off when moved */
function unpacked(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  const g = geometry.clone();
  for (const name of Object.keys(g.attributes)) {
    const a = g.attributes[name] as THREE.BufferAttribute | THREE.InterleavedBufferAttribute;
    if (a.array instanceof Float32Array && !a.normalized && !(a as THREE.InterleavedBufferAttribute).isInterleavedBufferAttribute) continue;
    const plain = new Float32Array(a.count * a.itemSize);
    for (let i = 0; i < a.count; i++) for (let k = 0; k < a.itemSize; k++) plain[i * a.itemSize + k] = a.getComponent(i, k);
    g.setAttribute(name, new THREE.BufferAttribute(plain, a.itemSize));
  }
  return g;
}

/** Placed by a mirroring transform (models often are): turned the right way out again once moved */
function placed(geometry: THREE.BufferGeometry, matrix: THREE.Matrix4): THREE.BufferGeometry {
  const g = unpacked(geometry).applyMatrix4(matrix);
  // All with an index, so the joined and the plain can go together
  if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]);
  if (matrix.determinant() >= 0) return g;
  const index = g.index!;
  for (let i = 0; i + 2 < index.count; i += 3) {
    const b = index.getX(i + 1);
    index.setX(i + 1, index.getX(i + 2));
    index.setX(i + 2, b);
  }
  const tangent = g.attributes.tangent;
  if (tangent && tangent.itemSize === 4) for (let i = 0; i < tangent.count; i++) tangent.setW(i, -tangent.getW(i));
  return g;
}

export function mergeStatic(group: THREE.Object3D, keep: RegExp): number {
  group.updateWorldMatrix(true, true);
  const inverse = new THREE.Matrix4().copy(group.matrixWorld).invert();
  const buckets = new Map<string, { material: THREE.Material; meshes: THREE.Mesh[] }>();

  const lookOf = (m: THREE.MeshStandardMaterial): string => [
    m.type, m.color?.getHex(), m.emissive?.getHex(), m.emissiveIntensity, m.roughness, m.metalness,
    m.map?.uuid, m.normalMap?.uuid, m.normalScale?.x, m.roughnessMap?.uuid, m.metalnessMap?.uuid, m.aoMap?.uuid,
    m.emissiveMap?.uuid, m.side, m.vertexColors, m.flatShading, m.envMapIntensity, m.alphaTest, m.polygonOffset,
    m.customProgramCacheKey(), m.fog, m.toneMapped,
  ].join('|');
  const shapeOf = (g: THREE.BufferGeometry): string =>
    Object.keys(g.attributes).sort().map((k) => k + g.attributes[k].itemSize).join(',');

  const visit = (o: THREE.Object3D): void => {
    if (o !== group && (keep.test(o.name) || o.name.startsWith('real:') || !o.visible)) return;
    const mesh = o as THREE.Mesh;
    if (mesh.isMesh && !(mesh as THREE.SkinnedMesh).isSkinnedMesh && !(mesh as THREE.InstancedMesh).isInstancedMesh
      && !Array.isArray(mesh.material) && !mesh.material.transparent && !mesh.geometry.morphAttributes.position) {
      const key = lookOf(mesh.material as THREE.MeshStandardMaterial) + '#' + shapeOf(mesh.geometry) + '#' + mesh.layers.mask
        + (mesh.castShadow ? 'c' : '') + (mesh.receiveShadow ? 'r' : '');
      const bucket = buckets.get(key) ?? { material: mesh.material, meshes: [] };
      bucket.meshes.push(mesh);
      buckets.set(key, bucket);
    }
    for (const child of [...o.children]) visit(child);
  };
  visit(group);

  let joined = 0;
  const local = new THREE.Matrix4();
  for (const { material, meshes } of buckets.values()) {
    if (meshes.length < 2) continue;
    const parts = meshes.map((m) => placed(m.geometry, local.multiplyMatrices(inverse, m.matrixWorld)));
    const merged = mergeGeometries(parts, false);
    for (const p of parts) p.dispose();
    if (!merged) continue;
    const one = new THREE.Mesh(merged, material);
    one.name = `joined ${meshes[0].name || 'part'}`;
    one.castShadow = meshes[0].castShadow;
    one.receiveShadow = meshes[0].receiveShadow;
    one.layers.mask = meshes[0].layers.mask;
    one.renderOrder = meshes[0].renderOrder;
    for (const m of meshes) m.removeFromParent();
    group.add(one);
    joined += meshes.length;
  }
  return joined;
}
