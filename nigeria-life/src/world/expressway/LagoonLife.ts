import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { seededRandom } from '../../graphics/MeshBaker';
import { Ground, patches, type Photo } from '../street/real/RealGround';
import { canoeHull } from './Makoko';

/**
 * What is out on the lagoon besides Makoko: the passenger ferries and the small fast boats, the sand diggers under a
 * patched sail, rafts of logs poled to the sawmills at Ebute Metta, carpets of water hyacinth, reeds along the shore,
 * egrets that fish from them and a flight of birds overhead. Every shape is made for the street's photographs.
 */
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** A round thing between two points, thick `r0` and `r1` at its ends */
function round(g: Ground, photo: Photo, a: THREE.Vector3, b: THREE.Vector3, r0: number, r1: number, tint: number, sides = 6, ends = false): void {
  const along = b.clone().sub(a);
  const side = V(along.y, -along.x, 0);
  if (side.lengthSq() < 1e-6) side.set(1, 0, 0);
  side.normalize();
  const other = along.clone().cross(side).normalize();
  const at = (i: number, r: number) => side.clone().multiplyScalar(Math.cos((i / sides) * Math.PI * 2) * r).addScaledVector(other, Math.sin((i / sides) * Math.PI * 2) * r);
  for (let i = 0; i < sides; i++) {
    const [p, q] = [a.clone().add(at(i, r0)), a.clone().add(at(i + 1, r0))];
    // (a slightly narrower end is drawn as wide as the middle of it)
    const m = (r0 + r1) / 2 / Math.max(r0, 1e-3);
    g.piece(photo, p.clone().sub(a).multiplyScalar(m).add(a), q.clone().sub(p).multiplyScalar(m), along, tint, { spin: true, low: 0.75 });
  }
  if (ends) for (const [c, r, turn] of [[a, r0, 1], [b, r1, -1]] as const) for (let i = 0; i < sides; i++) g.quad('plain', c, c.clone().add(at(turn > 0 ? i + 1 : i, r)), c.clone().add(at(turn > 0 ? i : i + 1, r)), null, 0xa07c52);
}

/** A flat board seen from both sides */
function sheet(g: Ground, photo: Photo, o: THREE.Vector3, u: THREE.Vector3, v: THREE.Vector3, tint: number, under = tint, spin = false): void {
  g.piece(photo, o, u, v, tint, { open: 0.95, spin });
  g.piece(photo, o.clone().add(u), u.clone().negate(), v, under, { open: 0.5, spin });
}

interface Lines {
  length: number;
  beam: number;
  /** Depth under the water and height of the side, amidships; how much the bow rises */
  draught: number;
  side: number;
  rise: number;
  /** Full at the stern (a boat with an engine) or pointed at both ends */
  transom: boolean;
  /** Bottom, side and the strip along the top */
  paint: [number, number, number];
  photo?: Photo;
}

/** A boat's hull: planked or moulded round its frames, its bow toward +z, floor and all */
function hull(g: Ground, { length, beam, draught, side, rise, transom, paint, photo = 'plain' }: Lines): (z: number) => { wide: number; high: number } {
  const n = 14;
  const at = (i: number) => {
    const t = i / n; // stern to bow
    const aft = transom ? 0.94 + Math.min(0.06, t * 0.3) : Math.max(0, 1 - Math.pow(1 - Math.min(1, t * 1.7), 2.6));
    const fore = Math.max(0, 1 - Math.pow(Math.max(0, (t - 0.4) / 0.6), 2.3));
    const wide = (beam / 2) * Math.max(0.02, Math.min(aft, fore));
    const lift = Math.pow(Math.max(0, (t - 0.4) / 0.6), 2.5) * rise + (transom ? 0 : Math.pow(Math.max(0, (0.4 - t) / 0.4), 2.5) * rise * 0.7);
    return { z: (t - 0.5) * length, wide, keel: -draught + lift * 0.9, chine: -draught * 0.45 + lift * 0.8, high: side + lift };
  };
  // (the floor boards stand clear of the water outside)
  const floor = (s: { chine: number }) => Math.max(0.17, s.chine + 0.12);
  for (let i = 0; i < n; i++) {
    const [a, b] = [at(i), at(i + 1)];
    for (const e of [-1, 1]) {
      const ring = (s: typeof a) => [V(0, s.keel, s.z), V(e * s.wide * 0.86, s.chine, s.z), V(e * s.wide * 0.98, s.chine + (s.high - s.chine) * 0.7, s.z), V(e * s.wide, s.high, s.z)];
      const [p, q] = [ring(a), ring(b)];
      for (let k = 0; k < 3; k++) {
        const [w, x, y, z] = e > 0 ? [q[k], p[k], p[k + 1], q[k + 1]] : [p[k], q[k], q[k + 1], p[k + 1]];
        g.quad(photo, w, x, y, z, paint[k], { low: 0.7, spin: true });
        if (k) g.quad(photo, x, w, z, y, photo === 'planks' ? 0x5d4e3e : 0xc9ccc9, { low: 0.45, open: 0.7, spin: true });
      }
    }
    // The floor inside
    g.quad(photo, V(-a.wide * 0.96, floor(a), a.z), V(-b.wide * 0.96, floor(b), b.z), V(b.wide * 0.96, floor(b), b.z), V(a.wide * 0.96, floor(a), a.z), photo === 'planks' ? 0x54483a : 0x8d9296, { open: 0.5 });
  }
  if (transom) {
    const s = at(0);
    g.piece(photo, V(s.wide, s.chine, s.z), V(-2 * s.wide, 0, 0), V(0, s.high - s.chine, 0), paint[1]);
    g.piece(photo, V(-s.wide, s.chine, s.z + 0.06), V(2 * s.wide, 0, 0), V(0, s.high - s.chine, 0), 0x9aa0a4, { open: 0.5 });
  }
  return (z) => {
    const s = at((z / length + 0.5) * n);
    return { wide: s.wide, high: s.high };
  };
}

/** Somebody seated in a life jacket, seen from the bridge: shoulders, head, the orange of it */
function passenger(g: Ground, x: number, y: number, z: number, i: number): void {
  const skin = [0x4a2e1c, 0x5e3a22, 0x3f2718, 0x6a4026][i % 4];
  const jacket = i % 6 ? 0xe8641b : 0xd9b21f;
  const [lean, turn] = [((i * 7) % 5 - 2) * 0.012, ((i * 3) % 5 - 2) * 0.02];
  round(g, 'plain', V(x, y, z), V(x + lean, y + 0.52, z), 0.2, 0.17, jacket, 6);
  round(g, 'plain', V(x + lean, y + 0.5, z), V(x + lean, y + 0.6, z), 0.07, 0.07, skin, 5);
  round(g, 'plain', V(x + lean + turn, y + 0.58, z + 0.01), V(x + lean + turn, y + 0.7, z + 0.01), 0.1, 0.1, skin, 6);
  const hair = i % 3 === 1 ? [0x8a2d5a, 0x2d5fa8, 0xc9a227][i % 3] : 0x14100e;
  round(g, 'plain', V(x + lean + turn, y + 0.7, z), V(x + lean + turn, y + 0.79, z), 0.105, 0.085, hair, 6);
  g.piece('plain', V(x + lean + turn - 0.07, y + 0.79, z + 0.07), V(0.14, 0, 0), V(0, 0, -0.14), hair);
  g.piece('plain', V(x - 0.17, y + 0.5, z + 0.12), V(0.34, 0, 0), V(0, 0.04, -0.26), jacket);
  for (const e of [-1, 1]) round(g, 'plain', V(x + e * 0.21, y + 0.45, z), V(x + e * 0.17, y + 0.1, z + 0.2), 0.05, 0.05, i % 2 ? skin : [0xe5e7eb, 0x1f3b73, 0x7c2d12][i % 3], 4);
}

/** A curved canopy on posts from z0 to z1 */
function canopy(g: Ground, z0: number, z1: number, half: number, y0: number, y1: number, tint: number): void {
  const steps = 6;
  for (let i = 0; i < steps; i++) {
    const [a, b] = [i / steps, (i + 1) / steps].map((t) => [Math.sin((t - 0.5) * Math.PI) * half, y1 + Math.cos((t - 0.5) * Math.PI) * 0.32] as const);
    g.piece('plain', V(a[0], a[1], z1), V(b[0] - a[0], b[1] - a[1], 0), V(0, 0, z0 - z1), tint, { open: 1 });
    g.piece('plain', V(a[0], a[1] - 0.03, z0), V(b[0] - a[0], b[1] - a[1], 0), V(0, 0, z1 - z0), 0xa9adab, { open: 0.45 });
  }
  const posts = Math.max(2, Math.round((z1 - z0) / 1.9));
  for (let i = 0; i <= posts; i++) for (const e of [-1, 1]) {
    const z = z0 + 0.1 + ((z1 - z0 - 0.2) * i) / posts;
    round(g, 'metal', V(e * half * 0.97, y0, z), V(e * half * 0.97, y1 + 0.02, z), 0.03, 0.03, 0xd8dadb, 4);
  }
  for (const e of [-1, 1]) for (const y of [y0 + 0.42, y1]) round(g, 'metal', V(e * half * 0.97, y, z0 + 0.1), V(e * half * 0.97, y, z1 - 0.1), 0.025, 0.025, 0xd8dadb, 4);
}

function outboard(g: Ground, x: number, z: number): void {
  round(g, 'plain', V(x, 0.62, z - 0.2), V(x, 1.18, z - 0.26), 0.2, 0.17, 0x1b1d20, 8);
  g.piece('plain', V(x - 0.17, 1.18, z - 0.09), V(0.34, 0, 0), V(0, 0, -0.34), 0x2b2e33);
  g.piece('plain', V(x + 0.18, 0.86, z - 0.415), V(-0.36, 0, 0), V(0, 0.12, 0), 0xc9ced2);
  round(g, 'metal', V(x, -0.3, z - 0.18), V(x, 0.66, z - 0.18), 0.075, 0.09, 0x3b3f45, 6);
}

/** The covered ferry that goes up and down the lagoon, full of people in orange */
export function ferry(length: number, trim: number, seed: number): THREE.BufferGeometry {
  const g = new Ground();
  const beam = length * 0.215;
  const lines = hull(g, { length, beam, draught: 0.35, side: 0.95, rise: 0.75, transom: true, paint: [0x3a3f45, 0xe9ebe8, trim] });
  const [z0, z1] = [-length * 0.36, length * 0.2];
  const half = beam / 2 - 0.05;
  canopy(g, z0, z1, half, 0.95, 2.35, 0xe4e6e2);
  // Rows of seats across it, somebody in most of them
  let i = seed;
  for (let z = z0 + 0.7; z < z1 - 0.3; z += 0.92) {
    const w = lines(z).wide * 0.86;
    sheet(g, 'plain', V(-w, 0.5, z + 0.2), V(w * 2, 0, 0), V(0, 0, -0.42), 0x32506e, 0x223448);
    sheet(g, 'plain', V(-w, 0.5, z - 0.22), V(w * 2, 0, 0), V(0, 0.42, -0.06), 0x32506e, 0x223448);
    const seats = Math.floor((w * 2) / 0.52);
    for (let k = 0; k < seats; k++) if ((i = (i * 31 + 17) % 97) % 5) passenger(g, -w + 0.3 + k * ((w * 2 - 0.6) / Math.max(1, seats - 1)), 0.52, z, i);
  }
  // The man at the wheel, behind a screen
  const wz = z1 + 0.75;
  passenger(g, 0.35, 0.72, wz, 3);
  sheet(g, 'plain', V(-half * 0.8, 0.95, wz + 0.75), V(half * 1.6, 0, 0), V(0, 0.62, -0.3), 0x5b7787, 0x5b7787);
  sheet(g, 'plain', V(-half * 0.8, 0.4, wz + 0.78), V(half * 1.6, 0, 0), V(0, 0.55, 0), 0xe4e6e2, 0x8d9296);
  // The deck forward, with a rope and a tyre over the side
  for (let k = 0; k < 4; k++) {
    const [a, b] = [wz + 0.8 + ((length / 2 - 0.4 - wz - 0.8) * k) / 4, wz + 0.8 + ((length / 2 - 0.4 - wz - 0.8) * (k + 1)) / 4];
    const [p, q] = [lines(a), lines(b)];
    g.quad('plain', V(-p.wide, p.high - 0.08, a), V(-q.wide, q.high - 0.08, b), V(q.wide, q.high - 0.08, b), V(p.wide, p.high - 0.08, a), 0xb9bdba);
  }
  for (const e of [-1, 1]) for (const z of [-length * 0.3, length * 0.02]) round(g, 'plain', V(e * (lines(z).wide + 0.02), 0.3, z - 0.12), V(e * (lines(z).wide + 0.02), 0.3, z + 0.12), 0.27, 0.27, 0x17181a, 9);
  outboard(g, -0.45, -length / 2);
  outboard(g, 0.45, -length / 2);
  round(g, 'metal', V(0, 2.65, z0 + 0.3), V(0, 3.7, z0 + 0.3), 0.025, 0.02, 0xd8dadb, 4);
  sheet(g, 'plain', V(0, 3.3, z0 + 0.28), V(0, 0, -0.55), V(0, 0.36, 0), 0x1f7a3f, 0x1f7a3f);
  return g.shape();
}

/** The small fast one, its nose up, half a dozen aboard */
export function speedboat(trim: number, seed: number): THREE.BufferGeometry {
  const g = new Ground();
  hull(g, { length: 7.2, beam: 1.95, draught: 0.22, side: 0.72, rise: 0.62, transom: true, paint: [0x3a3f45, 0xeceeec, trim] });
  canopy(g, -2.9, 0.7, 0.9, 0.72, 1.95, trim);
  for (const [k, z] of [-2.2, -1.25, -0.3].entries()) {
    sheet(g, 'plain', V(-0.78, 0.38, z + 0.18), V(1.56, 0, 0), V(0, 0, -0.38), 0x32506e, 0x223448);
    for (const x of [-0.45, 0.45]) if ((k + seed + (x > 0 ? 1 : 0)) % 4) passenger(g, x, 0.4, z, k * 2 + seed + (x > 0 ? 1 : 0));
  }
  passenger(g, 0.35, 0.45, 0.75, 7);
  sheet(g, 'plain', V(-0.72, 0.8, 1.45), V(1.44, 0, 0), V(0, 0.48, -0.28), 0x5b7787, 0x5b7787);
  outboard(g, 0, -3.6);
  return g.shape();
}

/** The sand diggers' boat: heavy planks, wet sand to the gunwales, a square sail sewn from sacks */
export function sandBoat(seed: number): THREE.BufferGeometry {
  const g = new Ground();
  const rand = seededRandom(seed);
  hull(g, { length: 11.5, beam: 2.5, draught: 0.5, side: 0.5, rise: 0.7, transom: false, paint: [0x4a3b2d, 0x6d5a46, 0x7f6a50], photo: 'planks' });
  // The sand, heaped
  const [nx, nz] = [6, 12];
  const top = (i: number, k: number) => {
    const [x, z] = [(i / nx - 0.5) * 2, (k / nz - 0.5) * 2];
    return V(x * 1.02 * Math.sqrt(1 - z * z * 0.55), 0.24 + 0.55 * (1 - x * x) * (1 - z * z) + (((i * 7 + k * 5) % 4) - 1.5) * 0.02, z * 3.2 - 0.6);
  };
  for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) {
    g.quad('earth', top(i, k + 1), top(i + 1, k + 1), top(i + 1, k), top(i, k), 0xc9ad7c, { open: 1 });
  }
  // Mast, yard and sail, bellied by the wind
  round(g, 'planks', V(0, 0, 1.7), V(0, 6.2, 1.7), 0.07, 0.05, 0x7c6248, 6);
  round(g, 'planks', V(-2.4, 5.5, 1.85), V(2.4, 6.1, 1.85), 0.05, 0.04, 0x7c6248, 5);
  const patch = [0xcfc3a6, 0xb9ab8b, 0xd8d0ba, 0x8fa3b5, 0xc7a37a, 0xe2dccb];
  const cloth = (i: number, k: number) => V((i / 5 - 0.5) * 4.6, 1.3 + (k / 5) * 4.35 + (i / 5 - 0.5) * 0.55 * (k / 5), 1.95 + Math.sin((i / 5) * Math.PI) * Math.sin((k / 5) * Math.PI) * 0.75);
  for (let i = 0; i < 5; i++) for (let k = 0; k < 5; k++) {
    const tint = patch[Math.floor(rand() * patch.length)];
    const [o, r, t, l] = [cloth(i, k), cloth(i + 1, k), cloth(i + 1, k + 1), cloth(i, k + 1)];
    g.quad('plain', o, r, t, l, tint);
    g.quad('plain', r, o, l, t, new THREE.Color(tint).multiplyScalar(0.72).getHex(), { open: 0.6 });
  }
  round(g, 'planks', V(0.8, 0.35, -2.5), V(1.7, 3.9, -4.2), 0.03, 0.03, 0x8d7354, 4);
  return g.shape();
}

/** A raft of logs, lashed side by side and end to end, awash; a hut of plank and tarpaulin on it */
export function logRaft(seed: number): THREE.BufferGeometry {
  const g = new Ground();
  const rand = seededRandom(seed);
  for (let row = 0; row < 3; row++) for (let i = 0; i < 9; i++) {
    const long = 6.6 + rand() * 1.3;
    const x = (i - 4) * 0.64 + (rand() - 0.5) * 0.06;
    const z = (row - 1) * 8.1 + (rand() - 0.5) * 0.5;
    const r = 0.27 + rand() * 0.12;
    const y = -0.12 + rand() * 0.08;
    round(g, 'planks', V(x, y, z + long / 2), V(x + (rand() - 0.5) * 0.2, y, z - long / 2), r, r * 0.86, [0x7a5f45, 0x6a5240, 0x8a6b4c, 0x5f4c3c][Math.floor(rand() * 4)], 7, true);
  }
  // Poles across that hold them, and the rope
  for (const z of [-11, -8.2, -5.2, -2.9, 0, 2.9, 5.2, 8.2, 11]) round(g, 'planks', V(-3, 0.27, z), V(3, 0.27, z + (rand() - 0.5) * 0.3), 0.06, 0.06, 0x8d7354, 5);
  const y = 0.32;
  sheet(g, 'planks', V(-1.2, y, -2.6), V(2.4, 0, 0), V(0, 0, -2.6), 0x8d8172);
  for (const [x, z, h] of [[-1.1, -2.7, 1.7], [1.1, -2.7, 1.7], [-1.1, -5.1, 1.25], [1.1, -5.1, 1.25]]) round(g, 'planks', V(x, y, z), V(x, y + h, z), 0.04, 0.04, 0x7c6248, 4);
  sheet(g, 'plain', V(-1.35, y + 1.72, -2.5), V(2.7, 0, 0), V(0, -0.47, -2.8), 0x2b5fa0, 0x1c3b62);
  sheet(g, 'planks', V(-1.1, y, -5.1), V(2.2, 0, 0), V(0, 0.8, 0), 0x74695d);
  return g.shape();
}

/** Water hyacinth in drifts: a floating mat with its round leaves standing out of it, here and there a flower */
export function hyacinth(patches: ReadonlyArray<{ x: number; z: number; r: number }>, water: number): THREE.BufferGeometry {
  const g = new Ground();
  const rand = seededRandom(404);
  const greens = [0x6f9a4c, 0x5f8a40, 0x7fa856, 0x4f7838, 0x93ab5e];
  for (const p of patches) {
    const n = 11;
    const rim = Array.from({ length: n }, () => p.r * (0.56 + rand() * 0.42));
    const at = (i: number) => V(p.x + Math.cos((i / n) * Math.PI * 2) * rim[i % n], water + 0.05, p.z - Math.sin((i / n) * Math.PI * 2) * rim[i % n]);
    for (let i = 0; i < n; i++) {
      g.quad('plain', V(p.x, water + 0.05, p.z), at(i), at(i + 1), null, 0x3a5226, { open: 0.6 });
    }
    const plants = Math.round(p.r * p.r * 4.4);
    for (let i = 0; i < plants; i++) {
      const [a, d] = [rand() * Math.PI * 2, Math.sqrt(rand()) * p.r * 0.92];
      const [x, z] = [p.x + Math.cos(a) * d, p.z + Math.sin(a) * d];
      const tint = greens[Math.floor(rand() * greens.length)];
      const turn = rand() * 2;
      for (let k = 0; k < 4; k++) {
        const w = turn + (k * Math.PI) / 2;
        const [s, c2] = [Math.sin(w), Math.cos(w)];
        const size = 0.15 + rand() * 0.1;
        const tall = 0.27 + rand() * 0.17;
        // A round leaf that comes to a point, leaning out from the middle of the plant
        const at = (across: number, up: number) => V(x + s * (0.05 + 0.18 * up) + c2 * across * size, water + 0.07 + tall * up, z + c2 * (0.05 + 0.18 * up) - s * across * size);
        g.quad('plain', at(0, 0), at(1, 0.62), at(0, 1), at(-1, 0.62), tint, { low: 0.55, open: 0.95 });
      }
      if (rand() < 0.07) round(g, 'plain', V(x, water + 0.2, z), V(x, water + 0.48, z), 0.05, 0.03, 0xa78bd0, 4);
    }
  }
  return g.shape();
}

/** How high the bank is `m` metres out from the land's edge (0 at its top): trodden sand, then a slope of mud into the water, nowhere quite straight */
function bankAt(x: number, m: number, water: number): number {
  const at = m + (Math.sin(x * 0.11) * 0.5 + Math.sin(x * 0.29 + 2) * 0.3 + Math.sin(x * 0.71 + 5) * 0.2) * Math.min(1, Math.max(0, m) * 0.6);
  const steps: Array<[number, number]> = [[0, -0.045], [1.1, -0.25], [2.4, water * 0.42], [3.8, water * 0.86], [5.4, water - 0.35], [8, water - 1.4]];
  for (let i = 1; i < steps.length; i++) {
    const [[a, h], [b, k]] = [steps[i - 1], steps[i]];
    if (at < b) return h + (k - h) * Math.max(0, (at - a) / (b - a));
  }
  return water - 1.4;
}

const MUD = new THREE.Color(0x4f4132);
const WEED = new THREE.Color(0x76744a);
/** The lagoon's bank along x from..to: `flat` metres of ground before the land's edge at z, and the slope beyond it, in the colour of its `earth` */
export function bank(from: number, to: number, z: number, out: 1 | -1, water: number, flat: number, earth = 0xd8bd8c): THREE.BufferGeometry {
  // (laid in squares, then drawn out along the shore, which needs fewer of them that way than down the slope)
  const LONG = 2.6;
  const [w, x] = [(to - from) / LONG, (from + to) / 2 / LONG];
  const down = 7.8;
  const g = new Ground();
  if (flat) g.flat('dirtyConcrete', { x, y: -0.045, z: z - (out * flat) / 2, w, d: flat }, earth, { step: 2.9, shade: (px, pz, c) => void c.multiplyScalar(0.72 + 0.5 * patches(px * LONG * 0.16, pz * 0.16)).lerp(WEED, 0.5 * Math.max(0, patches(px * LONG * 0.09 + 3, pz * 0.09) - 0.45)) });
  g.flat('dirtyConcrete', { x, y: 0, z: z + (out * down) / 2, w, d: down }, earth, {
    step: 1.3,
    shade: (px, pz, c) => {
      const wet = THREE.MathUtils.smoothstep(-bankAt(px * LONG, (pz - z) * out, water), 0.1, -water * 0.8);
      c.multiplyScalar(0.72 + 0.5 * patches(px * LONG * 0.16, pz * 0.16)).lerp(WEED, 0.7 * wet * (1 - wet) * 2).lerp(MUD, wet);
    },
  });
  const shape = g.shape();
  const [at, normal, uv] = ['position', 'normal', 'uv'].map((k) => shape.getAttribute(k) as THREE.BufferAttribute);
  const n = new THREE.Vector3();
  for (let i = 0; i < at.count; i++) {
    const [px, m] = [at.getX(i) * LONG, (at.getZ(i) - z) * out + 1e-4];
    at.setX(i, px);
    uv.setX(i, uv.getX(i) * LONG);
    if (m < 0) continue;
    const high = (dx: number, dm: number) => bankAt(px + dx, m + dm, water);
    at.setY(i, high(0, 0));
    n.set(high(-0.5, 0) - high(0.5, 0), 1, (high(0, -0.5) - high(0, 0.5)) * out).normalize();
    normal.setXYZ(i, n.x, n.y, n.z);
  }
  shape.computeBoundingSphere();
  return shape;
}

/** Fishing canoes left at their stakes out on the lagoon, their nets sunk between the poles */
export function atStakes(places: ReadonlyArray<readonly [x: number, z: number, yaw: number]>, water: number): THREE.BufferGeometry {
  const rand = seededRandom(515);
  const g = new Ground();
  const hull = canoeHull(5.6, 0.98, 0x9a8b78, 0x2f5f8f);
  const parts = places.map(([x, z, yaw]) => {
    // Its rope is on the first of a row of stakes
    for (let i = 0; i < 5; i++) {
      const s = 3.1 + i * 1.9;
      const [px, pz] = [x + Math.sin(yaw + 0.1 * i) * s, z + Math.cos(yaw + 0.1 * i) * s];
      round(g, 'planks', V(px, water - 0.5, pz), V(px + (rand() - 0.5) * 0.3, water + 0.8 + rand() * 0.9, pz + (rand() - 0.5) * 0.3), 0.045, 0.03, 0x7d6b58, 4);
    }
    return hull.clone().applyMatrix4(new THREE.Matrix4().makeRotationY(yaw).setPosition(x, water, z));
  });
  return mergeGeometries([g.shape(), ...parts], false)!;
}

/** Reeds and scrub that stand in the shallows along a shore: x from..to, at z, thick toward the water (`out`) */
export function reeds(spans: ReadonlyArray<readonly [number, number]>, z: number, out: 1 | -1, water: number): THREE.BufferGeometry {
  const g = new Ground();
  const rand = seededRandom(909);
  for (const [x0, x1] of spans) for (let x = x0; x < x1; x += 0.55 + rand() * 0.8) {
    const far = rand() * rand() * 5 + 2.6;
    const foot = Math.max(water, bankAt(x, far, water)) - 0.1;
    const tall = 1.1 + rand() * 1.5;
    const tint = [0x6d8a3c, 0x8a9a4a, 0x56752f, 0xa39a55][Math.floor(rand() * 4)];
    for (let k = 0; k < 6; k++) {
      const a = rand() * Math.PI * 2;
      const lean = 0.12 + rand() * 0.35;
      const [px, pz] = [x + Math.cos(a) * 0.22, z + out * far + Math.sin(a) * 0.22];
      const w = 0.05 + rand() * 0.04;
      const [ux, uz] = [Math.sin(a) * w, -Math.cos(a) * w];
      const h = tall * (0.7 + rand() * 0.4);
      for (const flip of [1, -1]) g.quad('plain', V(px - ux * flip, foot, pz - uz * flip), V(px + ux * flip, foot, pz + uz * flip), V(px + Math.cos(a) * lean * h, foot + h, pz + Math.sin(a) * lean * h), null, tint, { low: 0.4, open: 0.95 });
    }
  }
  return g.shape();
}

/** An egret, standing: white, long in the leg and the neck. Its feet are at the origin and it looks along +z */
export function egret(): THREE.BufferGeometry {
  const g = new Ground();
  const white = 0xf3f1ea;
  for (const e of [-1, 1]) round(g, 'plain', V(e * 0.035, 0, 0.01), V(e * 0.03, 0.27, -0.01), 0.009, 0.009, 0x24211d, 3);
  round(g, 'plain', V(0, 0.3, -0.19), V(0, 0.33, -0.04), 0.03, 0.085, white, 6);
  round(g, 'plain', V(0, 0.33, -0.05), V(0, 0.37, 0.1), 0.085, 0.045, white, 6);
  round(g, 'plain', V(0, 0.36, 0.09), V(0, 0.47, 0.06), 0.032, 0.026, white, 5);
  round(g, 'plain', V(0, 0.46, 0.06), V(0, 0.6, 0.1), 0.026, 0.024, white, 5);
  round(g, 'plain', V(0, 0.59, 0.08), V(0, 0.6, 0.16), 0.034, 0.02, white, 5);
  round(g, 'plain', V(0, 0.595, 0.155), V(0, 0.585, 0.25), 0.012, 0.004, 0xd9a520, 3);
  return g.shape();
}

/** Thin grey smoke that rises from the ovens and drifts off on the wind */
export class Smoke {
  public readonly points: THREE.Points;
  private readonly from: ReadonlyArray<{ x: number; y: number; z: number }>;
  private static readonly PUFFS = 14;

  constructor(from: ReadonlyArray<{ x: number; y: number; z: number }>) {
    this.from = from;
    const n = from.length * Smoke.PUFFS;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 4).fill(1), 4).setUsage(THREE.DynamicDrawUsage));
    const puff = document.createElement('canvas');
    puff.width = puff.height = 32;
    const c = puff.getContext('2d')!;
    const soft = c.createRadialGradient(16, 16, 0, 16, 16, 16);
    soft.addColorStop(0, 'rgba(255,255,255,0.7)');
    soft.addColorStop(0.5, 'rgba(255,255,255,0.28)');
    soft.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = soft;
    c.fillRect(0, 0, 32, 32);
    this.points = new THREE.Points(g, new THREE.PointsMaterial({ map: new THREE.CanvasTexture(puff), size: 1.9, color: 0xc4c8ca, vertexColors: true, transparent: true, depthWrite: false }));
    this.points.name = 'smoke';
    this.points.frustumCulled = false;
  }

  public update(time: number): void {
    const [at, tint] = [this.points.geometry.getAttribute('position') as THREE.BufferAttribute, this.points.geometry.getAttribute('color') as THREE.BufferAttribute];
    this.from.forEach((f, i) => {
      for (let k = 0; k < Smoke.PUFFS; k++) {
        const t = (time * 0.075 + k / Smoke.PUFFS + i * 0.37) % 1;
        const j = i * Smoke.PUFFS + k;
        at.setXYZ(j, f.x + t * t * 4.2 + Math.sin(time * 0.5 + k * 1.7 + i) * 0.35 * t, f.y + t * 5.2, f.z + t * 1.6 + Math.cos(time * 0.4 + k * 2.3) * 0.3 * t);
        tint.setW(j, Math.min(1, t * 7) * (1 - t) ** 1.4 * 0.6);
      }
    });
    at.needsUpdate = tint.needsUpdate = true;
  }
}

/** Birds in the air: a loose flight that wheels over the water, their wings beating or held */
export class Flight {
  public readonly group = new THREE.Group();
  private readonly bodies: THREE.InstancedMesh;
  private readonly wings: THREE.InstancedMesh;
  private readonly birds: Array<{ r: number; y: number; at: number; pace: number; beat: number; size: number; x: number; z: number }> = [];
  private readonly m = new THREE.Matrix4();
  private readonly turn = new THREE.Matrix4();

  constructor(count: number, middle: (i: number) => [number, number], look: { body: number; wing: number }, height: [number, number]) {
    const rand = seededRandom(313 + count);
    const body = new THREE.ConeGeometry(0.075, 0.5, 6).rotateX(Math.PI / 2);
    // One wing, reaching out along +x with its bend
    const wing = new THREE.BufferGeometry();
    wing.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.1, 0, 0, -0.1, 0.32, 0.05, 0.12, 0.32, 0.05, -0.07, 0.72, 0, -0.08], 3));
    wing.setIndex([0, 2, 1, 1, 2, 3, 2, 4, 3]);
    wing.computeVertexNormals();
    this.bodies = new THREE.InstancedMesh(body, new THREE.MeshLambertMaterial({ color: look.body }), count);
    this.wings = new THREE.InstancedMesh(wing, new THREE.MeshLambertMaterial({ color: look.wing, side: THREE.DoubleSide }), count * 2);
    for (const part of [this.bodies, this.wings]) {
      part.frustumCulled = false;
      this.group.add(part);
    }
    this.group.name = 'birds';
    for (let i = 0; i < count; i++) {
      const [x, z] = middle(i);
      this.birds.push({ x, z, r: 14 + rand() * 26, y: height[0] + rand() * (height[1] - height[0]), at: rand() * Math.PI * 2, pace: (0.16 + rand() * 0.1) * (i % 5 ? 1 : -1), beat: rand() * 6, size: 0.9 + rand() * 0.3 });
    }
  }

  public update(time: number): void {
    this.birds.forEach((b, i) => {
      const a = b.at + time * b.pace;
      const way = Math.sign(b.pace);
      const yaw = Math.atan2(-Math.sin(a) * way, Math.cos(a) * way);
      this.m.makeRotationFromEuler(BANK.set(0, yaw, -0.28 * way, 'YXZ')).scale(SIZE.setScalar(b.size));
      this.m.setPosition(b.x + Math.cos(a) * b.r, b.y + Math.sin(time * 0.4 + b.beat) * 1.6, b.z + Math.sin(a) * b.r);
      this.bodies.setMatrixAt(i, this.m);
      // They beat a while, then glide
      const flap = Math.sin(time * 0.35 + b.beat * 3) > -0.1 ? Math.sin(time * 9 + b.beat) * 0.6 : 0.14;
      for (const e of [0, 1]) {
        this.turn.makeRotationZ(e ? -flap : flap);
        if (e) this.turn.multiply(MIRROR);
        this.turn.premultiply(this.m);
        this.wings.setMatrixAt(i * 2 + e, this.turn);
      }
    });
    this.bodies.instanceMatrix.needsUpdate = true;
    this.wings.instanceMatrix.needsUpdate = true;
  }
}
const BANK = new THREE.Euler();
const SIZE = new THREE.Vector3();
const MIRROR = new THREE.Matrix4().makeScale(-1, 1, 1);
