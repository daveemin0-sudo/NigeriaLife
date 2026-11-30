/**
 * Estate compound outdoors: pool deck, fountain, loungers, umbrella, outdoor set, fire pit.
 * Pool basin/water use building kit geometry (allowed). Furniture is licensed GLBs only.
 */
import * as THREE from 'three';
import { AssetManager } from '../../assets/AssetManager';
import { assetUrl } from '../../assets/assetUrl';
import { Builder } from '../../world/kit/ArchKit';

const DECOR: Array<{
  glb: string;
  size: { x: number; y: number; z: number };
  /** Local compound (u,v) offset from pool centre */
  u: number;
  v: number;
  yaw?: number;
}> = [
  { glb: 'models/decor/fountain.glb', size: { x: 1.1, y: 1.3, z: 1.1 }, u: -3.2, v: 2.4 },
  { glb: 'models/decor/pool_lounger.glb', size: { x: 0.65, y: 0.8, z: 1.8 }, u: 2.6, v: -0.2, yaw: Math.PI / 2 },
  { glb: 'models/decor/pool_lounger.glb', size: { x: 0.65, y: 0.8, z: 1.8 }, u: 2.6, v: 1.4, yaw: Math.PI / 2 },
  { glb: 'models/decor/beach_umbrella.glb', size: { x: 1.6, y: 2.0, z: 1.6 }, u: 3.4, v: 0.6 },
  { glb: 'models/decor/outdoor_set.glb', size: { x: 2.0, y: 0.8, z: 1.5 }, u: -2.8, v: -1.8, yaw: -0.3 },
  { glb: 'models/decor/fire_pit.glb', size: { x: 1.0, y: 0.5, z: 1.0 }, u: -1.2, v: -2.6 },
];

const shared = new Map<string, THREE.Object3D>();

async function loadGlb(path: string): Promise<THREE.Object3D | null> {
  if (shared.has(path)) return shared.get(path)!.clone(true);
  const gltf = await AssetManager.getInstance().loadGLTF(assetUrl(path));
  if (!gltf?.scene) return null;
  shared.set(path, gltf.scene);
  return gltf.scene.clone(true);
}

function fit(root: THREE.Object3D, size: { x: number; y: number; z: number }): void {
  root.position.set(0, 0, 0);
  root.rotation.set(0, 0, 0);
  root.scale.set(1, 1, 1);
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  const s = new THREE.Vector3();
  box.getSize(s);
  if (s.x < 1e-4 || s.y < 1e-4 || s.z < 1e-4) return;
  const scale = Math.min(size.x / s.x, size.y / s.y, size.z / s.z);
  root.scale.setScalar(scale);
  root.updateMatrixWorld(true);
  const fitted = new THREE.Box3().setFromObject(root);
  const c = new THREE.Vector3();
  fitted.getCenter(c);
  root.position.x -= c.x;
  root.position.z -= c.z;
  root.position.y -= fitted.min.y;
}

/**
 * Pool deck + outdoor furniture for a grand compound (plot width ≥ 18 m).
 * `at(u,v)` maps compound-local coords to world; `group` receives the meshes.
 */
export function dressEstateOutdoor(
  group: THREE.Group,
  at: (u: number, v: number) => { x: number; z: number },
  poolU: number,
  poolV: number,
  alongX: boolean,
): void {
  const b = new Builder();
  const yaw = alongX ? 0 : -Math.PI / 2;
  const p = at(poolU, poolV);

  // Deck (building geometry)
  b.box(0xb7aea2, 7.2, 0.12, 5.0, p.x, 0.02, p.z, { yaw });
  // Pool basin
  b.box(0x6b7280, 4.6, 0.55, 2.6, p.x, 0.08, p.z, { yaw });
  // Water plane (allowed)
  const water = new THREE.Mesh(
    new THREE.PlaneGeometry(4.2, 2.2),
    new THREE.MeshStandardMaterial({
      color: 0x0e7490,
      roughness: 0.15,
      metalness: 0.2,
      transparent: true,
      opacity: 0.82,
    }),
  );
  water.rotation.x = -Math.PI / 2;
  water.rotation.z = yaw;
  water.position.set(p.x, 0.42, p.z);
  water.name = 'estate pool water';
  water.receiveShadow = true;

  const deck = b.build('estate pool deck', { roughness: 0.85 });
  group.add(deck);
  group.add(water);

  // Falling water: emissive strips on the fountain after it loads (simple cascade cue)
  const outdoor = new THREE.Group();
  outdoor.name = 'estate outdoor furniture';
  group.add(outdoor);

  for (const piece of DECOR) {
    const spot = at(poolU + piece.u, poolV + piece.v);
    void loadGlb(piece.glb).then((scene) => {
      if (!scene) return;
      fit(scene, piece.size);
      const holder = new THREE.Group();
      holder.add(scene);
      holder.position.set(spot.x, 0.08, spot.z);
      holder.rotation.y = yaw + (piece.yaw ?? 0);
      outdoor.add(holder);
      if (piece.glb.includes('fountain')) {
        const fall = new THREE.Mesh(
          new THREE.CylinderGeometry(0.04, 0.08, 0.55, 8),
          new THREE.MeshStandardMaterial({
            color: 0x67e8f9,
            transparent: true,
            opacity: 0.55,
            emissive: 0x22d3ee,
            emissiveIntensity: 0.35,
            roughness: 0.2,
          }),
        );
        fall.position.set(0, 0.9, 0);
        fall.name = 'fountain water fall';
        holder.add(fall);
      }
    });
  }
}
