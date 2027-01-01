import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Dish } from './BukaMenu';
import { assemble, plain, type Put } from '../real/RoomKit';

export const TABLE_RADIUS = 1.05;
export const TABLE_TOP = 0.8;
export const CHAIR_DISTANCE = 1.45;
export const SEAT_HEIGHT = 0.5;

/** A plate of food that visibly goes down as it is eaten. */
export interface Meal {
  group: THREE.Group;
  /** 1 = a full plate, 0 = empty */
  setRemaining: (fraction: number) => void;
  dispose: () => void;
}

/** A heap with an uneven skin, `grain` how much; the darker where it is steeper */
function heap(r: number, h: number, colour: number, grain: number, x = 0, z = 0): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(1, 18, 7, 0, Math.PI * 2, 0, Math.PI / 2);
  const at = g.getAttribute('position');
  for (let i = 0; i < at.count; i++) {
    const [px, py, pz] = [at.getX(i), at.getY(i), at.getZ(i)];
    const n = 1 + grain * (Math.sin(px * 23 + pz * 9) * 0.5 + Math.sin(pz * 31 - px * 7) * 0.5);
    at.setXYZ(i, px * r * n + x, py * h * n, pz * r * n + z);
  }
  return tinted(g, colour, grain * 1.6);
}
function tinted(from: THREE.BufferGeometry, colour: number, uneven = 0): THREE.BufferGeometry {
  const g = from.index ? from.toNonIndexed() : from;
  g.deleteAttribute('uv');
  g.computeVertexNormals();
  const c = new THREE.Color(colour);
  const n = g.getAttribute('position').count;
  const all = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const k = 1 + uneven * (((Math.floor(i / 3) * 7919) % 13) / 13 - 0.5); all.set([c.r * k, c.g * k, c.b * k], i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(all, 3));
  return g;
}
const lump = (w: number, h: number, d: number, colour: number, x: number, y: number, z: number, turn = 0) => tinted(new THREE.SphereGeometry(0.5, 8, 5).scale(w, h, d).rotateY(turn).translate(x, y, z), colour, 0.25);
const plateShape = () => tinted(new THREE.LatheGeometry([[0, 0], [0.15, 0], [0.17, 0.01], [0.245, 0.032], [0.25, 0.038], [0.165, 0.02], [0.15, 0.016], [0, 0.016]].map(([x, y]) => new THREE.Vector2(x, y)), 24), 0xf3f3ef);

/** What is on the plate, the last thing eaten first: the heap in three sizes, then the pieces round it */
function courses(look: Dish['look']): { heaps: THREE.BufferGeometry[]; pieces: THREE.BufferGeometry[] } {
  const three = (r: number, h: number, colour: number, grain: number, x: number, z: number) => [0.6, 0.82, 1].map((k) => heap(r * k, h * (0.4 + 0.6 * k * k), colour, grain, x, z));
  if (look === 'rice_orange' || look === 'rice_yellow') {
    const orange = look === 'rice_orange';
    const meat = orange ? 0x6a2c10 : 0x5a3216;
    const leg = mergeGeometries([lump(0.13, 0.065, 0.08, meat, 0.1, 0.045, -0.08, 0.5), tinted(new THREE.CylinderGeometry(0.009, 0.012, 0.09, 6).rotateZ(Math.PI / 2).rotateY(0.5).translate(0.18, 0.05, -0.125), 0xe8d6b4)]);
    const dodo = [0, 1, 2].map((i) => lump(0.085, 0.018, 0.045, i % 2 ? 0xd98a1c : 0xc8701a, 0.12 - i * 0.05, 0.026 + i * 0.006, 0.09 + i * 0.025, -0.5 + i * 0.4));
    const extra = orange ? [] : [lump(0.02, 0.02, 0.02, 0x3a8a2e, -0.08, 0.085, 0.03), lump(0.02, 0.02, 0.02, 0xc43a1c, -0.02, 0.09, -0.04), lump(0.022, 0.018, 0.02, 0x3a8a2e, -0.03, 0.088, 0.04)];
    return { heaps: three(0.125, 0.08, orange ? 0xcf5214 : 0xe0b434, 0.09, -0.04, 0), pieces: [leg, ...dodo, ...extra] };
  }
  if (look === 'swallow_dark' || look === 'swallow_yellow') {
    const dark = look === 'swallow_dark';
    const soup = mergeGeometries([heap(0.085, 0.022, dark ? 0x3c5a14 : 0xa84a12, 0.12, 0.085, 0), lump(0.02, 0.01, 0.02, 0xd8801a, 0.06, 0.036, 0.03), lump(0.024, 0.01, 0.016, 0x4f7a1e, 0.1, 0.036, -0.02)]);
    return { heaps: three(0.085, 0.085, dark ? 0x4a3c34 : 0xe3c566, 0.012, -0.08, 0.01), pieces: [soup, lump(0.06, 0.045, 0.05, 0x4a2410, 0.1, 0.05, -0.025, 0.6), lump(0.05, 0.04, 0.05, 0x54290f, 0.06, 0.048, 0.045, -0.3)] };
  }
  // Suya: sticks of meat, onion and tomato
  const sticks = [0, 1, 2, 3].map((i) => mergeGeometries([
    tinted(new THREE.CylinderGeometry(0.0035, 0.0035, 0.34, 5).rotateZ(Math.PI / 2).translate(0, 0.03 + (i % 2) * 0.008, -0.09 + i * 0.06), 0xcaa66a),
    ...[0, 1, 2, 3, 4].map((j) => lump(0.05, 0.024, 0.042, j % 2 ? 0x6a2a12 : 0x7c3416, -0.09 + j * 0.044, 0.03 + (i % 2) * 0.008, -0.09 + i * 0.06, j)),
  ]));
  return { heaps: [], pieces: [...sticks, lump(0.06, 0.012, 0.06, 0xe4c8dc, -0.11, 0.024, 0.13), lump(0.055, 0.014, 0.055, 0xc8321c, 0.12, 0.024, -0.13)] };
}

const served = new Map<string, THREE.BufferGeometry>();
/** A plate with so many of its things left, made once for every plate like it */
function plateOf(look: Dish['look'], left: number, all: ReturnType<typeof courses>): THREE.BufferGeometry {
  const key = `${look}:${left}`;
  let g = served.get(key);
  if (!g) {
    const inHeap = Math.min(all.heaps.length, left);
    const on = [...(inHeap ? [all.heaps[inHeap - 1]] : []), ...all.pieces.slice(0, left - inHeap)].map((p) => p.clone().translate(0, 0.012, 0));
    served.set(key, (g = mergeGeometries([plateShape(), ...on])));
  }
  return g;
}

export function createMeal(dish: Dish): Meal {
  const group = new THREE.Group();
  group.name = `meal_${dish.id}`;
  const all = courses(dish.look);
  const total = all.heaps.length + all.pieces.length;
  const mesh = new THREE.Mesh(plateOf(dish.look, total, all), plain);
  group.add(mesh);
  return {
    group,
    // Side pieces go first, then the heap goes down in thirds
    setRemaining(fraction: number) { mesh.geometry = plateOf(dish.look, Math.round(Math.max(0, Math.min(1, fraction)) * total), all); },
    dispose() { group.removeFromParent(); },
  };
}

/** A round table under its oilcloth with four plastic chairs that people can actually sit on. Chairs sit on the X and Z axes. */
export function buildBukaTable(parts: Map<string, THREE.BufferGeometry>, colour: string): THREE.Group {
  const chairs = [0, 1, 2, 3].map((i): Put => {
    const angle = (i * Math.PI) / 2;
    return [colour, Math.cos(angle) * CHAIR_DISTANCE, Math.sin(angle) * CHAIR_DISTANCE, Math.atan2(-Math.cos(angle), -Math.sin(angle)), 0, [1.08, 1.11, 1.08]];
  });
  return assemble(parts, 'buka table', [['oilcloth', 0, 0], ...chairs]);
}
