import * as THREE from 'three';

/**
 * What street lamps do to a street after dark, without a single light in the scene: a soft round
 * glow about each lamp head, and the pool of light under it on the road and on the pavement beside
 * it. All the glows of a city are one mesh of points, all its pools another, so a street of lamps is
 * two draw calls. The clock sets how strongly they show (see Roads.setLampIntensityForHour); by day
 * they are not drawn at all.
 */

export interface LampSpot {
  /** The lamp's head */
  x: number;
  y: number;
  z: number;
}

/** Ground a pool can fall on: a flat rectangle at a height */
export interface GroundPatch {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  y: number;
}

let spot: THREE.Texture | null = null;
/** A round soft spot, bright in the middle and gone at the edge */
export function softSpot(): THREE.Texture | null {
  if (spot || typeof document === 'undefined') return spot;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const g = canvas.getContext('2d');
  if (!g) return null;
  const round = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  round.addColorStop(0, 'rgba(255,255,255,1)');
  round.addColorStop(0.45, 'rgba(255,255,255,0.55)');
  round.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = round;
  g.fillRect(0, 0, 64, 64);
  spot = new THREE.CanvasTexture(canvas);
  spot.colorSpace = THREE.SRGBColorSpace;
  return spot;
}

/** The pools under the lamps, as one mesh: each a square of the soft spot, cut to the ground it falls on */
export function lampPools(lamps: readonly LampSpot[], radius: number, ground: readonly GroundPatch[], material: THREE.Material): THREE.Mesh | null {
  const position: number[] = [];
  const uv: number[] = [];
  for (const lamp of lamps) {
    for (const g of ground) {
      const x0 = Math.max(g.minX, lamp.x - radius);
      const x1 = Math.min(g.maxX, lamp.x + radius);
      const z0 = Math.max(g.minZ, lamp.z - radius);
      const z1 = Math.min(g.maxZ, lamp.z + radius);
      if (x1 - x0 < 0.05 || z1 - z0 < 0.05) continue;
      for (const [x, z] of [[x0, z0], [x0, z1], [x1, z1], [x0, z0], [x1, z1], [x1, z0]]) {
        position.push(x, g.y, z);
        uv.push(0.5 + (x - lamp.x) / (2 * radius), 0.5 + (z - lamp.z) / (2 * radius));
      }
    }
  }
  if (position.length === 0) return null;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(position.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'lamp pools';
  mesh.renderOrder = 1;
  mesh.visible = false;
  mesh.userData.scattered = true;
  return mesh;
}

let last = -1;
let shown: Array<{ object: THREE.Object3D; material: THREE.Material & { opacity: number }; full: number }> = [];

/** Joins something that glows after dark to the street lamps' clock: `full` is its opacity in the depth of night */
export function lightAtNight(object: THREE.Object3D, material: THREE.Material & { opacity: number }, full: number): void {
  // A city built after dark (the first visit to Abuja) joins the night it is built in
  object.visible = last > 0.01;
  material.opacity = Math.max(0, last) * full;
  shown.push({ object, material, full });
}

let dark = 0;
/** How dark it is out, as a uniform: for a shader that lights something by lamps of its own */
export const darkUniform: THREE.IUniform<number> = { value: 0 };
let own: Array<{ object: THREE.Object3D; show: (level: number) => void }> = [];
/** Joins something that is lit off its own generator, which a power cut does not reach */
export function lightOnGenerator(object: THREE.Object3D, material: THREE.Material & { opacity: number }, full: number): void {
  const show = (level: number) => {
    object.visible = level > 0.01;
    material.opacity = level * full;
  };
  show(dark);
  own.push({ object, show });
}
/** How dark it is out: 0 by day, 1 at night, power cut or no */
export const darkness = (): number => dark;
export function setDarkness(level: number): void {
  if (level === dark) return;
  darkUniform.value = dark = level;
  for (const { show } of own) show(level);
}
/** What glows in `root` is put away for good: it leaves the lamps' clock, which would else hold on to it */
export function forgetAtNight(root: THREE.Object3D): void {
  const gone = new Set<THREE.Object3D>();
  root.traverse((o) => void gone.add(o));
  shown = shown.filter((s) => !gone.has(s.object));
  own = own.filter((s) => !gone.has(s.object));
}

/** 0 by day, 1 through the night, between the two at dusk and dawn; 0 in a power cut */
export function setNightGlow(level: number): void {
  if (Math.abs(level - last) < 0.004 && (level > 0) === (last > 0)) return;
  last = level;
  for (const s of shown) {
    s.object.visible = level > 0.01;
    s.material.opacity = level * s.full;
  }
}

/** The glows about a set of lamps (or lanterns): `size` metres across, in one colour */
export function lampHalos(lamps: readonly LampSpot[], size: number, color: number, full = 0.62, join = lightAtNight): THREE.Points {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(lamps.flatMap((l) => [l.x, l.y, l.z]), 3));
  const material = new THREE.PointsMaterial({
    color, size, map: softSpot(), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const points = new THREE.Points(geometry, material);
  points.name = 'lamp glows';
  join(points, material, full);
  return points;
}

/** A material for pools of lamp light in a city of its own (Lagos's is on Roads, which the power cuts reach) */
export function poolMaterial(color = 0xffd9a0): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({
    color, map: softSpot(), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
  });
}
