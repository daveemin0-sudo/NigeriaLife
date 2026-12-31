import * as THREE from 'three';
import type { Body } from '../../density/CityFabric';
import { EXPRESS } from '../../expressway/layout';
import { Ground } from './RealGround';
import { blockStack, cement, goingUp, heap, rods, solid, stick, zincFence } from './BuildingWork';

/**
 * The building sites of Lagos: the plaza going up on Broad Street with the yard beside it, and, every so often along
 * the long road, a house that somebody is still building, as every street there has.
 */
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** The plaza on Broad Street (its middle), and the yard to its south where the blocks are laid */
const PLAZA = { x: 22.5, z: 54.8 };
const YARD = { x: 22.5, z: 64.3 };

/** Which houses along the long road are still going up: one in about twenty of those that face it */
export function unfinished(bodies: readonly Body[]): Set<Body> {
  const out = new Set<Body>();
  const front = EXPRESS.half + EXPRESS.walk;
  let since = 9;
  for (const b of [...bodies].sort((p, q) => p.minZ - q.minZ || p.minX - q.minX)) {
    const near = Math.min(Math.abs(b.minX), Math.abs(b.maxX));
    if (b.named || near > front + 3 || near < front - 1 || b.floors < 2 || b.floors > 4 || b.maxZ - b.minZ < 7 || b.maxX - b.minX < 6 || b.maxZ > -300) continue;
    since += 1;
    const pick = Math.abs(Math.sin(b.minZ * 12.9898 + b.minX * 78.233) * 43758.5453) % 1;
    if (since < 13 || pick > 0.35) continue;
    since = 0;
    out.add(b);
  }
  return out;
}

/** A petrol mixer on its two wheels, its drum tipped up */
function mixer(g: Ground, x: number, z: number): void {
  const drum = (a: THREE.Vector3, b: THREE.Vector3, r: number, tint: number) => stick(g, a, b, r, tint, 12, 'metal');
  drum(V(x - 0.12, 0.98, z), V(x + 0.3, 1.36, z), 0.5, 0xb8662c);
  drum(V(x + 0.3, 1.36, z), V(x + 0.62, 1.66, z), 0.36, 0xa85a26);
  drum(V(x - 0.42, 0.72, z), V(x - 0.12, 0.98, z), 0.34, 0x9c5424);
  g.piece('plain', V(x + 0.38, 1.72, z + 0.26), V(0.42, -0.02, 0).add(V(0.02, -0.02, 0)), V(0, 0, -0.52), 0x2a211a, { open: 0.4 });
  for (const e of [-0.42, 0.42]) {
    stick(g, V(x - 0.55, 0.1, z + e), V(x + 0.1, 1.1, z + e), 0.035, 0xa85a26, 4, 'metal');
    stick(g, V(x + 0.6, 0.02, z + e), V(x + 0.05, 1.1, z + e), 0.035, 0xa85a26, 4, 'metal');
    stick(g, V(x - 0.55, 0.26, z + e * 1.25 - 0.05), V(x - 0.55, 0.26, z + e * 1.25 + 0.05), 0.26, 0x1d1c1b, 12, 'plain');
  }
  solid(g, 'metal', x - 0.95, x - 0.5, 0.45, 0.95, z - 0.25, z + 0.25, 0x9c2f22);
}

function barrow(g: Ground, x: number, z: number): void {
  const [a, b, c, d] = [V(x - 0.38, 0.62, z + 0.3), V(x + 0.42, 0.62, z + 0.3), V(x + 0.42, 0.62, z - 0.3), V(x - 0.38, 0.62, z - 0.3)];
  const [p, q, r, s] = [V(x - 0.18, 0.36, z + 0.2), V(x + 0.3, 0.36, z + 0.2), V(x + 0.3, 0.36, z - 0.2), V(x - 0.18, 0.36, z - 0.2)];
  const tint = 0x6f7a72;
  for (const [k, l, m, n] of [[p, q, b, a], [q, r, c, b], [r, s, d, c], [s, p, a, d]]) {
    g.quad('metal', k, l, m, n, tint, { low: 0.5 });
    g.quad('metal', l, k, n, m, tint, { low: 0.4, open: 0.6 });
  }
  g.quad('earth', p.clone().setY(0.5), q.clone().setY(0.5), r.clone().setY(0.5), s.clone().setY(0.5), 0xc9ad7c);
  for (const e of [-0.24, 0.24]) {
    stick(g, V(x - 0.6, 0.2, z + e * 0.3), V(x + 1.05, 0.62, z + e), 0.02, 0x3f4442, 4, 'metal');
    stick(g, V(x + 0.45, 0, z + e), V(x + 0.3, 0.4, z + e), 0.018, 0x3f4442, 4, 'metal');
  }
  stick(g, V(x - 0.6, 0.2, z - 0.04), V(x - 0.6, 0.2, z + 0.04), 0.19, 0x1d1c1b, 10, 'plain');
}

function drum(g: Ground, x: number, z: number, tint = 0x2a5d8f): void {
  stick(g, V(x, 0, z), V(x, 0.88, z), 0.29, tint, 10, 'plain');
  g.piece('plain', V(x - 0.21, 0.8, z + 0.21), V(0.42, 0, 0), V(0, 0, -0.42), 0x31424a, { open: 0.6 });
}

/** All of it, in stretches of 400 m so that only the sites near the player are drawn */
export function buildSites(plots: ReadonlySet<Body>): THREE.BufferGeometry[] {
  const plaza = new Ground(true);
  // The plaza: three slabs up, walls on the first two, scaffolded to the street
  goingUp(plaza, { x0: PLAZA.x - 3.6, x1: PLAZA.x + 5.4, z0: PLAZA.z - 5.8, z1: PLAZA.z + 5.8, base: 0.16, floors: 5, floorHeight: 3.2, poured: 4, walled: 2, face: { dx: -1, dz: 0 }, seed: 11, scaffold: true, openFront: true });
  heap(plaza, 'dirtyConcrete', PLAZA.x - 6.2, PLAZA.z - 3.3, 1.75, 1.05, 0xe0bd86, 1);
  heap(plaza, 'slabs', PLAZA.x - 6.2, PLAZA.z + 3.6, 1.65, 0.95, 0x8d8f90, 2);
  mixer(plaza, PLAZA.x - 6.4, PLAZA.z + 0.4);
  barrow(plaza, PLAZA.x - 6.3, PLAZA.z - 1);
  cement(plaza, PLAZA.x - 2.4, PLAZA.z + 4.4);
  // The yard: trodden earth, stacks of block, sand, rods, planks, a drum of water, zinc down its far side
  const [x, z] = [YARD.x, YARD.z];
  plaza.flat('earth', { x, y: 0.03, z, w: 11.2, d: 7 }, 0xe0a876);
  zincFence(plaza, x + 5.55, z + 3.45, x + 5.55, z - 3.45, 2.2, 4);
  blockStack(plaza, x + 3.6, z - 2.1, 1.35, 0.9, 4);
  blockStack(plaza, x + 1.9, z - 2.7, 1.35, 0.45, 5);
  heap(plaza, 'dirtyConcrete', x + 3.9, z + 0.4, 1.0, 0.7, 0xe0bd86, 3);
  // The job board on its two posts
  for (const d of [1.25, 3.15]) stick(plaza, V(x - 5.32, 0, z + d), V(x - 5.32, 3.05, z + d), 0.045, 0x8f7a58, 6);
  drum(plaza, x + 5, z - 0.9);
  barrow(plaza, x + 0.6, z - 2.7);
  rods(plaza, x + 2.2, z + 0.4, 3.4, false);
  for (let i = 0; i < 7; i++) solid(plaza, 'planks', x - 0.6 + i * 0.03, x + 1.9 + i * 0.05, 0.03 + i * 0.05, 0.075 + i * 0.05, z - 1.35 + (i % 3) * 0.03, z - 1.1 + (i % 3) * 0.03, 0xb59d78);
  const out = [plaza.shape()];

  const parts = new Map<number, Ground>();
  for (const b of plots) {
    const key = Math.floor(b.minZ / 400);
    const g = parts.get(key) ?? new Ground(true);
    parts.set(key, g);
    const side = b.minX > 0 ? -1 : 1;
    const seed = Math.round(Math.abs(b.minZ * 3 + b.minX));
    const poured = 1 + (seed % b.floors);
    // Set back from the pavement, so that the scaffold and the heaps stand on its own ground
    const [x0, x1] = side < 0 ? [b.minX + 1.9, b.maxX - 0.3] : [b.minX + 0.3, b.maxX - 1.9];
    g.flat('earth', { x: (b.minX + b.maxX) / 2, y: 0.215, z: (b.minZ + b.maxZ) / 2, w: b.maxX - b.minX, d: b.maxZ - b.minZ }, 0xe0a876);
    goingUp(g, { x0, x1, z0: b.minZ + 0.35, z1: b.maxZ - 0.35, base: 0.35, floors: b.floors, floorHeight: 3.1, poured, walled: Math.max(0, poured - (seed % 3 ? 1 : 0)), face: { dx: side, dz: 0 }, seed, scaffold: poured > 1, openFront: false });
    const edge = side < 0 ? b.minX : b.maxX;
    heap(g, 'dirtyConcrete', edge - side * 0.85, b.minZ + 1.3, 0.8, 0.6, 0xe0bd86, seed);
    blockStack(g, edge - side * 0.75, b.maxZ - 1.3, 0.9, 0.5, 4, true);
  }
  out.push(...[...parts.values()].map((g) => g.shape()));
  return out;
}
