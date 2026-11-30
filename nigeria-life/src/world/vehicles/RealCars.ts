import * as THREE from 'three';
import { AssetManager } from '../../assets/AssetManager';
import { assetUrl } from '../../assets/assetUrl';

/**
 * Real car models (public/models/vehicles, made by tools/vehicles/build_cars.mjs; whose they are is in
 * docs/ASSETS_VEHICLES.md). A car is built from the body kit at once and dressed in its real model as
 * soon as that has come, so nothing waits for a download and a car that fails to load is still a car.
 */
interface RealCar {
  file: string;
  /** Where paint and trim share one picture: the paint's own colour in it, changed to the car's paint */
  key?: [number, number, number];
}

const REAL: Record<string, RealCar> = {
  gwagon: { file: 'gwagon' },
  luxury_sedan: { file: 'luxury_sedan' },
  range_rover: { file: 'range_rover' },
  aventador: { file: 'aventador', key: [0.9, 0.5, 0.05] },
  chiron: { file: 'chiron' },
  porsche_911: { file: 'porsche_911' },
  sports_car: { file: 'porsche_911' },
  cullinan: { file: 'cullinan', key: [0.6, 0.01, 0.01] },
  ghost: { file: 'ghost' },
  accord: { file: 'accord' },
};

export const hasRealCar = (specId: string): boolean => specId in REAL;

/** The painted material of each model in each colour, shared by every car that wears it */
const painted = new Map<string, THREE.Material>();

function paintOf(base: THREE.MeshStandardMaterial, key: string, paint: number): THREE.Material {
  const at = `${key}|${paint}`;
  let m = painted.get(at);
  if (!m) {
    const made = new THREE.MeshPhysicalMaterial({ color: paint, metalness: 0.45, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.06, side: THREE.DoubleSide });
    made.envMapIntensity = Math.max(1, base.envMapIntensity);
    made.name = 'paint';
    painted.set(at, (m = made));
  }
  return m;
}

/** A picture's paint colour changed to another, its shading and everything that is not paint left alone */
function keyedOf(base: THREE.MeshStandardMaterial, at: string, key: [number, number, number], paint: number): THREE.Material {
  let m = painted.get(at);
  if (m) return m;
  const made = base.clone();
  const tint = new THREE.Color(paint);
  const low = Math.min(...key);
  const dir = new THREE.Vector3(key[0] - low, key[1] - low, key[2] - low).normalize();
  const top = Math.max(...key);
  made.metalness = Math.max(made.metalness, 0.25);
  made.roughness = Math.min(made.roughness, 0.34);
  made.onBeforeCompile = (shader) => {
    shader.uniforms.paintTint = { value: tint };
    shader.uniforms.paintDir = { value: dir };
    shader.uniforms.paintTop = { value: top };
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 paintTint; uniform vec3 paintDir; uniform float paintTop;')
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        {
          vec3 c = diffuseColor.rgb;
          float hi = max(c.r, max(c.g, c.b)), lo = min(c.r, min(c.g, c.b));
          vec3 hue = normalize(c - lo + 1e-5);
          float isPaint = smoothstep(0.35, 0.6, (hi - lo) / max(hi, 1e-4)) * smoothstep(0.86, 0.94, dot(hue, paintDir)) * step(0.02, hi);
          diffuseColor.rgb = mix(c, paintTint * min(1.25, hi / paintTop), isPaint);
        }`,
      );
  };
  made.customProgramCacheKey = () => 'real-car-keyed';
  painted.set(at, (m = made));
  return m;
}

export interface DressedCar {
  body: THREE.Object3D;
  /** Each turns about x to roll and about y to steer */
  wheels: Array<{ object: THREE.Object3D; front: boolean }>;
}

/**
 * Puts a car's real model in place of the parts it was built from. `parts` are taken off when the model
 * has come; what was added to the group since (a driver, a sign) stays. Null if there is none.
 */
export async function dressRealCar(group: THREE.Object3D, parts: THREE.Object3D[], specId: string, paint: number): Promise<DressedCar | null> {
  const real = REAL[specId];
  if (!real) return null;
  const scene = await AssetManager.getInstance().instantiate(assetUrl(`models/vehicles/${real.file}.glb`));
  if (!scene) return null;
  const mask = (parts[0] ?? group).layers.mask;
  const wheels: DressedCar['wheels'] = [];
  let body: THREE.Object3D | null = null;
  const holder = new THREE.Group();
  holder.name = `real ${real.file}`;
  scene.updateMatrixWorld(true);
  for (const node of [...scene.children]) {
    const wheel = /^wheel_([fr])/.exec(node.name);
    if (wheel) {
      // The hub turns; the model's own placing (its size is packed into it) stays inside
      const hub = new THREE.Group();
      hub.name = node.name;
      hub.rotation.order = 'YXZ';
      const box = new THREE.Box3().setFromObject(node);
      box.getCenter(hub.position);
      node.position.sub(hub.position);
      hub.add(node);
      holder.add(hub);
      wheels.push({ object: hub, front: wheel[1] === 'f' });
    } else {
      holder.add(node);
      body ??= node;
    }
  }
  if (!body) return null;
  holder.traverse((o) => {
    o.layers.mask = mask;
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const m = mesh.material as THREE.MeshStandardMaterial;
    mesh.castShadow = m.name !== 'glass' && m.name !== 'lens';
    mesh.receiveShadow = false;
    if (m.name === 'paint') mesh.material = paintOf(m, real.file, paint);
    else if (real.key && m.map) mesh.material = keyedOf(m, `${real.file}|${m.name}|${paint}`, real.key, paint);
    if (m.name === 'glass') m.depthWrite = false;
  });
  for (const part of parts) part.removeFromParent();
  group.add(holder);
  return { body, wheels };
}
