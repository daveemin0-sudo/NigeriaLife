import * as THREE from 'three';
import { AssetManager } from '../../assets/AssetManager';
import { assetUrl } from '../../assets/assetUrl';

/** The parts of a shaped file (tools/kit.mjs) by name, as plain triangles with their colours. The file keeps its numbers small: made whole ones before they are moved */
export async function partsOf(file: string): Promise<Map<string, THREE.BufferGeometry>> {
  const out = new Map<string, THREE.BufferGeometry>();
  const gltf = await AssetManager.getInstance().loadGLTF(assetUrl(`models/${file}.glb`));
  gltf?.scene.updateMatrixWorld(true);
  gltf?.scene.traverse((o: THREE.Object3D) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const g = new THREE.BufferGeometry();
    for (const key of ['position', 'normal', 'color']) {
      const from = m.geometry.attributes[key];
      const plain = new Float32Array(from.count * 3);
      for (let i = 0; i < from.count; i++) for (let c = 0; c < 3; c++) plain[i * 3 + c] = from.getComponent(i, c);
      g.setAttribute(key, new THREE.BufferAttribute(plain, 3));
    }
    g.setIndex(m.geometry.index);
    out.set(m.name || o.parent?.name || '', g.applyMatrix4(m.matrixWorld).toNonIndexed());
  });
  return out;
}
