import * as THREE from 'three';

/**
 * Where each real car's own lamps are, measured on the models (seen square on from the front and from the back):
 * the middle of the lamp, how far out and how high, its width and its height, in metres. What lights up is the
 * lamp the car already has: a patch of light lying on the body just there, never a lamp of ours stuck over it.
 */
export interface LampPlace {
  x: number;
  y: number;
  w: number;
  h: number;
}
interface CarLamps {
  head: LampPlace;
  tail: LampPlace;
  /** Front indicators of their own, where they are not in the headlamp */
  amber?: LampPlace;
}
const at = (x: number, y: number, w: number, h: number): LampPlace => ({ x, y, w, h });

export const LAMPS: Record<string, CarLamps> = {
  luxury_sedan: { head: at(0.71, 0.715, 0.36, 0.26), tail: at(0.68, 0.85, 0.33, 0.27) },
  gwagon: { head: at(0.63, 0.89, 0.22, 0.22), tail: at(0.69, 0.7, 0.26, 0.1) },
  range_rover: { head: at(0.635, 0.95, 0.32, 0.13), tail: at(0.685, 1.065, 0.21, 0.16) },
  aventador: { head: at(0.68, 0.605, 0.24, 0.15), tail: at(0.71, 0.76, 0.34, 0.08) },
  chiron: { head: at(0.595, 0.59, 0.4, 0.11), tail: at(0.465, 0.765, 0.31, 0.14) },
  porsche_911: { head: at(0.615, 0.675, 0.22, 0.22), tail: at(0.55, 0.545, 0.35, 0.1) },
  cullinan: { head: at(0.665, 0.93, 0.39, 0.14), tail: at(0.725, 0.995, 0.14, 0.26) },
  ghost: { head: at(0.7, 0.795, 0.41, 0.08), tail: at(0.68, 0.875, 0.21, 0.2) },
  accord: { head: at(0.625, 0.65, 0.38, 0.13), tail: at(0.58, 0.84, 0.45, 0.2) },
  sedan: { head: at(0.59, 0.69, 0.37, 0.13), tail: at(0.62, 0.905, 0.34, 0.17), amber: at(0.575, 0.51, 0.22, 0.07) },
  hilux: { head: at(0.525, 0.93, 0.26, 0.14), tail: at(0.63, 0.885, 0.14, 0.33) },
  danfo: { head: at(0.825, 1.045, 0.21, 0.21), tail: at(0.7, 0.79, 0.38, 0.13) },
  keke: { head: at(0.43, 0.72, 0.17, 0.17), tail: at(0.44, 0.715, 0.11, 0.105) },
  bus: { head: at(0.95, 0.98, 0.3, 0.18), tail: at(0.73, 1.11, 0.26, 0.24) },
  van: { head: at(0.725, 1.115, 0.34, 0.13), tail: at(0.805, 1.045, 0.15, 0.21) },
};

/** The part of a lamp that is the indicator (its outer third), and the part that is the reversing light (its inner third) */
export const outerPart = (p: LampPlace): LampPlace => (p.h > p.w * 1.3 ? at(p.x, p.y - p.h * 0.3, p.w, p.h * 0.34) : at(p.x + p.w * 0.33, p.y, p.w * 0.36, p.h));
export const innerPart = (p: LampPlace): LampPlace => (p.h > p.w * 1.3 ? at(p.x, p.y + p.h * 0.02, p.w, p.h * 0.26) : at(p.x - p.w * 0.33, p.y, p.w * 0.32, p.h * 0.8));

/** Lamp shapes cut from the bodies so far, by model: every car of a model shares them */
const cut = new Map<string, { shape: THREE.BufferGeometry; z: number } | null>();

/**
 * The bit of a car's body that lies under one of its lamps, a hair's breadth off it, with the lamp's picture fitted
 * to it: `side` -1 or 1, `end` 1 for the front and -1 for the back. `car` is the real model, facing +z.
 */
export function lampOn(car: THREE.Object3D, model: string, name: string, p: LampPlace, side: number, end: 1 | -1): { shape: THREE.BufferGeometry; z: number } | null {
  const key = `${model}|${name}|${side}|${end}`;
  const had = cut.get(key);
  if (had !== undefined) return had;
  const [x0, x1, y0, y1] = [side * p.x - p.w / 2, side * p.x + p.w / 2, p.y - p.h / 2, p.y + p.h / 2];
  car.updateWorldMatrix(true, true);
  const inv = car.matrixWorld.clone().invert();
  const m = new THREE.Matrix4();
  const v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const n = new THREE.Vector3();
  const e = new THREE.Vector3();
  const found: Array<{ p: number[]; z: number }> = [];
  car.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || mesh.userData.notBody || !mesh.geometry.index || /^wheel/.test(o.parent?.name ?? '')) return;
    m.multiplyMatrices(inv, mesh.matrixWorld);
    const at = mesh.geometry.getAttribute('position');
    const list = mesh.geometry.index;
    for (let i = 0; i < list.count; i += 3) {
      for (let k = 0; k < 3; k++) v[k].fromBufferAttribute(at as THREE.BufferAttribute, list.getX(i + k)).applyMatrix4(m);
      if (Math.min(v[0].x, v[1].x, v[2].x) > x1 || Math.max(v[0].x, v[1].x, v[2].x) < x0 || Math.min(v[0].y, v[1].y, v[2].y) > y1 || Math.max(v[0].y, v[1].y, v[2].y) < y0) continue;
      const z = ((v[0].z + v[1].z + v[2].z) / 3) * end;
      if (z < 0.6) continue;
      n.subVectors(v[1], v[0]).cross(e.subVectors(v[2], v[0]));
      const long = n.length();
      if (long < 1e-9 || Math.abs(n.z) / long < 0.12) continue;
      found.push({ p: v.flatMap((q) => [q.x, q.y, q.z]), z });
    }
  });
  if (!found.length) {
    cut.set(key, null);
    return null;
  }
  // What lies outermost there (behind the lens are the lamp's own insides, and the engine)
  const front = Math.max(...found.map((f) => f.z));
  const position: number[] = [];
  const uv: number[] = [];
  const normal: number[] = [];
  let z = 0;
  for (const f of found) {
    if (f.z < front - 0.42) continue;
    // (both ways round: some of the models have faces turned inward)
    const flip = (f.p[3] - f.p[0]) * (f.p[7] - f.p[1]) - (f.p[4] - f.p[1]) * (f.p[6] - f.p[0]) > 0 !== end > 0;
    for (const k of flip ? [0, 2, 1] : [0, 1, 2]) {
      const [x, y, zz] = [f.p[k * 3], f.p[k * 3 + 1], f.p[k * 3 + 2]];
      position.push(x, y, zz + end * 0.014);
      uv.push((x - x0) / (x1 - x0), (y - y0) / (y1 - y0));
      normal.push(0, 0, end);
      z += zz;
    }
  }
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  shape.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  shape.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  const made = { shape, z: z / (position.length / 3) };
  cut.set(key, made);
  return made;
}

/** A lamp lit from behind its lens: bright through the middle, gone at the edge (outside it, nothing) */
let lens: THREE.CanvasTexture | null = null;
export function lensPicture(): THREE.CanvasTexture {
  if (lens) return lens;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const image = g.createImageData(64, 64);
  for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) {
    const [u, v] = [Math.abs((x - 31.5) / 31), Math.abs((y - 31.5) / 31)];
    const r = (u ** 3.2 + v ** 3.2) ** (1 / 3.2);
    const a = r >= 0.96 ? 0 : Math.min(1, (0.96 - r) / 0.3) * (0.72 + 0.28 * (1 - r));
    image.data.set([255, 255, 255, Math.round(a * 255)], (y * 64 + x) * 4);
  }
  g.putImageData(image, 0, 0);
  lens = new THREE.CanvasTexture(c);
  lens.colorSpace = THREE.SRGBColorSpace;
  return lens;
}
