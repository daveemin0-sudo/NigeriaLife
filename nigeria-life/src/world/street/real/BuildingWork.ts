import * as THREE from 'three';
import { seededRandom } from '../../../graphics/MeshBaker';
import { Ground, type Photo } from './RealGround';

/**
 * A building going up, as they go up in Lagos: a frame of poured concrete with its rods standing out of the top, block
 * walls filled in from the ground, a forest of crooked timber holding up the last slab, a scaffold of poles tied
 * together down the front; and round it the heaps, stacks and drums the work is done from, behind a zinc fence.
 */
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const TIMBER = [0xa8906c, 0x94795a, 0xb59d78, 0x86704f];
const CONCRETE = 0xc4c0b6;
const RUSTY = 0x7a4a30;

/** Four sides and top of an upright box (and its underside, seen from below, if asked) */
export function solid(g: Ground, photo: Photo, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, tint: number, { under = false, spin = false, open = 0.85 } = {}): void {
  const [w, h, d] = [x1 - x0, y1 - y0, z1 - z0];
  const o = { open, low: open * 0.75, spin };
  g.piece(photo, V(x0, y0, z1), V(w, 0, 0), V(0, h, 0), tint, o);
  g.piece(photo, V(x1, y0, z0), V(-w, 0, 0), V(0, h, 0), tint, o);
  g.piece(photo, V(x1, y0, z1), V(0, 0, -d), V(0, h, 0), tint, o);
  g.piece(photo, V(x0, y0, z0), V(0, 0, d), V(0, h, 0), tint, o);
  g.piece(photo, V(x0, y1, z1), V(w, 0, 0), V(0, 0, -d), tint, { open: 0.95, spin });
  if (under) g.piece(photo, V(x0, y0, z0), V(w, 0, 0), V(0, 0, d), tint, { open: 0.3, spin });
}

/** A pole from a to b */
export function stick(g: Ground, a: THREE.Vector3, b: THREE.Vector3, r: number, tint: number, sides = 4, photo: Photo = 'planks'): void {
  const along = b.clone().sub(a);
  const side = V(along.y, -along.x, 0);
  if (side.lengthSq() < 1e-8) side.set(1, 0, 0);
  side.normalize();
  const other = along.clone().cross(side).normalize();
  const at = (i: number) => side.clone().multiplyScalar(Math.cos((i / sides) * Math.PI * 2) * r).addScaledVector(other, Math.sin((i / sides) * Math.PI * 2) * r);
  for (let i = 0; i < sides; i++) {
    const [p, q] = [at(i), at(i + 1)];
    g.piece(photo, a.clone().add(p), q.sub(p), along, tint, { spin: true, low: 0.7 });
  }
}

/** A heap tipped off a lorry: sand, granite or laterite */
export function heap(g: Ground, photo: Photo, x: number, z: number, r: number, h: number, tint: number, seed = 1): void {
  const rand = seededRandom(Math.round(seed * 977 + x * 13 + z * 7));
  const n = 11;
  const lump = Array.from({ length: n }, () => 0.84 + rand() * 0.3);
  const ring = (k: number, i: number) => {
    const a = (i / n) * Math.PI * 2;
    const [reach, high] = [[1, 0], [0.62, 0.46], [0.24, 0.92]][k];
    const l = lump[i % n];
    return V(x + Math.cos(a) * r * reach * l, h * high * (k ? 0.9 + l * 0.1 : 1) + 0.015, z - Math.sin(a) * r * reach * l);
  };
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < 2; k++) g.quad(photo, ring(k, i), ring(k, i + 1), ring(k + 1, i + 1), ring(k + 1, i), tint, { open: 0.95, low: k ? 0.95 : 0.75 });
    g.quad(photo, ring(2, i), ring(2, i + 1), V(x, h, z), null, tint, { open: 1 });
  }
}

/** Sandcrete blocks stacked to dry or to use */
export function blockStack(g: Ground, x: number, z: number, w: number, d: number, courses: number, turn = false): void {
  const [hw, hd] = turn ? [d / 2, w / 2] : [w / 2, d / 2];
  solid(g, 'blocks', x - hw, x + hw, 0, courses * 0.225, z - hd, z + hd, 0xffffff);
  // (the last course only half used)
  solid(g, 'blocks', x - hw, x, courses * 0.225, (courses + 1) * 0.225, z - hd, z + hd, 0xf1efe9);
}

/** Bundles of iron rods on the ground, `long` metres, along x or z */
export function rods(g: Ground, x: number, z: number, long: number, alongX: boolean): void {
  for (let i = 0; i < 12; i++) {
    const off = ((i % 6) - 2.5) * 0.055;
    const y = 0.05 + (i > 5 ? 0.05 : 0);
    const bend = ((i * 7) % 5 - 2) * 0.02;
    const [a, b] = alongX ? [V(x - long / 2, y, z + off), V(x + long / 2, y + 0.001, z + off + bend)] : [V(x + off, y, z - long / 2), V(x + off + bend, y + 0.001, z + long / 2)];
    stick(g, a, b, 0.014, RUSTY, 3, 'plain');
  }
}

/** Cement in paper bags under a nylon */
export function cement(g: Ground, x: number, z: number, layers = 5): void {
  for (let k = 0; k < layers; k++) for (let i = 0; i < 3; i++) {
    const j = ((i * 5 + k * 3) % 4 - 1.5) * 0.02;
    solid(g, 'plain', x - 0.68 + i * 0.46 + j, x - 0.25 + i * 0.46 + j, 0.1 + k * 0.14, 0.23 + k * 0.14, z - 0.33 + j, z + 0.33 + j, k % 2 ? 0xb9ae98 : 0xc4baa4);
  }
  solid(g, 'planks', x - 0.75, x + 0.75, 0, 0.1, z - 0.4, z + 0.4, TIMBER[1]);
}

/** A fence of roofing sheets nailed to timber, from (x0, z0) to (x1, z1), its good side to the left as you go along it */
export function zincFence(g: Ground, x0: number, z0: number, x1: number, z1: number, high = 2.1, seed = 3): void {
  const rand = seededRandom(Math.round(seed * 31 + x0 * 17 + z0 * 5));
  const long = Math.hypot(x1 - x0, z1 - z0);
  const n = Math.max(1, Math.round(long / 0.85));
  const [ux, uz] = [(x1 - x0) / long, (z1 - z0) / long];
  for (let i = 0; i < n; i++) {
    const [a, b] = [(i * long) / n, ((i + 1) * long) / n + 0.02];
    const top = high + (rand() - 0.5) * 0.14;
    const photo: Photo = rand() < 0.45 ? 'rustRoof' : 'roof';
    const tint = photo === 'roof' ? [0xb7bcbd, 0xa3a9aa, 0x7f9bb0, 0x8fae93][Math.floor(rand() * 4)] : [0xa3a89c, 0x8c9389][Math.floor(rand() * 2)];
    const [p, q] = [V(x0 + ux * a, 0.03, z0 + uz * a), V(x0 + ux * b, 0.03, z0 + uz * b)];
    g.quad(photo, p, q, q.clone().setY(top), p.clone().setY(top), tint, { low: 0.55 });
    g.quad(photo, q, p, p.clone().setY(top), q.clone().setY(top), 0x9a968c, { low: 0.4, open: 0.6 });
    if (i % 3 === 0) stick(g, V(p.x - uz * -0.06, 0, p.z - ux * 0.06), V(p.x - uz * -0.06, high + 0.12, p.z - ux * 0.06), 0.045, TIMBER[i % 4]);
  }
  for (const y of [0.55, high - 0.35]) stick(g, V(x0 + uz * 0.07, y, z0 - ux * 0.07), V(x1 + uz * 0.07, y + 0.001, z1 - ux * 0.07), 0.035, TIMBER[2]);
}

export interface Work {
  /** Its walls, on the ground */
  x0: number;
  x1: number;
  z0: number;
  z1: number;
  base: number;
  floors: number;
  floorHeight: number;
  /** Slabs poured so far (the last still on its props), and floors with their walls in */
  poured: number;
  walled: number;
  /** The side that looks at the street */
  face: { dx: number; dz: number };
  seed: number;
  /** Poles down the front */
  scaffold?: boolean;
  /** Leave the ground floor on the street side open, for a way in */
  openFront?: boolean;
}

/** The frame, walls, props and scaffold of a building on the way up */
export function goingUp(g: Ground, w: Work): void {
  const rand = seededRandom(w.seed * 71 + 5);
  const [W, D] = [w.x1 - w.x0, w.z1 - w.z0];
  const [nx, nz] = [Math.max(2, Math.round(W / 3.8) + 1), Math.max(2, Math.round(D / 3.8) + 1)];
  const X = (i: number) => w.x0 + 0.16 + (i * (W - 0.32)) / (nx - 1);
  const Z = (j: number) => w.z0 + 0.16 + (j * (D - 0.32)) / (nz - 1);
  const level = (f: number) => w.base + f * w.floorHeight;
  const slab = 0.18;
  const beam = 0.32;
  // The ground slab
  solid(g, 'dirtyConcrete', w.x0 - 0.1, w.x1 + 0.1, 0, w.base, w.z0 - 0.1, w.z1 + 0.1, CONCRETE);
  for (let f = 0; f < w.poured; f++) {
    const [y0, y1] = [level(f), level(f + 1)];
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      // (inside the block the columns are only seen from an open floor)
      if (i > 0 && i < nx - 1 && j > 0 && j < nz - 1 && f < w.walled) continue;
      solid(g, 'dirtyConcrete', X(i) - 0.14, X(i) + 0.14, y0, y1 - slab, Z(j) - 0.14, Z(j) + 0.14, CONCRETE);
    }
    // The slab over it, a beam round its edge
    solid(g, 'dirtyConcrete', w.x0 - 0.02, w.x1 + 0.02, y1 - slab, y1, w.z0 - 0.02, w.z1 + 0.02, CONCRETE, { under: true });
    for (const z of [w.z0, w.z1 - 0.24]) solid(g, 'dirtyConcrete', w.x0, w.x1, y1 - slab - beam, y1 - slab, z, z + 0.24, 0xb8b4a9, { under: true });
    for (const x of [w.x0, w.x1 - 0.24]) solid(g, 'dirtyConcrete', x, x + 0.24, y1 - slab - beam, y1 - slab, w.z0, w.z1, 0xb8b4a9, { under: true });
  }
  // Block walls between the columns, with their holes for windows; some bays not done yet on the last of them
  for (let f = 0; f < Math.min(w.walled, w.poured); f++) {
    const y0 = level(f);
    const high = w.floorHeight - slab - beam;
    const last = f === w.walled - 1;
    const bay = (a: THREE.Vector3, u: THREE.Vector3, long: number, street: boolean) => {
      if (street && f === 0 && w.openFront) return;
      const up = last && rand() < 0.4 ? high * (0.25 + rand() * 0.5) : high;
      const inside = V(-u.z, 0, u.x).multiplyScalar(-0.22);
      const part = (s: number, l: number, y: number, h: number) => {
        if (l <= 0.02 || h <= 0.02) return;
        const o = a.clone().addScaledVector(u, s).setY(y0 + y);
        const run = u.clone().multiplyScalar(l);
        g.piece('blocks', o, run, V(0, h, 0), 0xffffff, { low: 0.65 });
        g.piece('blocks', o.clone().add(run).add(inside), run.clone().negate(), V(0, h, 0), 0xe6e3da, { low: 0.4, open: 0.55 });
        if (y + h < high - 0.02 || h < high) g.piece('blocks', o.clone().setY(y0 + y + h), run, inside.clone(), 0xf4f1ea, { open: 0.95 });
      };
      const gap = Math.min(1.5, long * 0.42);
      const s0 = (long - gap) / 2;
      const sill = street && f === 0 && rand() < 0.4 ? 0 : 0.95;
      if (up < high) return part(0, long, 0, up);
      part(0, s0, 0, up);
      part(s0 + gap, long - s0 - gap, 0, up);
      part(s0, gap, 0, sill);
      part(s0, gap, 2.15, up - 2.15);
      // The lintel, and the dark of the room behind
      g.piece('dirtyConcrete', a.clone().addScaledVector(u, s0 - 0.15).setY(y0 + 2.0).addScaledVector(inside, -0.03), u.clone().multiplyScalar(gap + 0.3), V(0, 0.17, 0), CONCRETE);
      g.piece('plain', a.clone().addScaledVector(u, s0).setY(y0 + sill).addScaledVector(inside, 1.4), u.clone().multiplyScalar(gap), V(0, 2.05 - sill, 0), 0x24221f, { open: 0.25 });
    };
    for (let i = 0; i + 1 < nx; i++) {
      const long = X(i + 1) - X(i);
      bay(V(X(i), 0, w.z1), V(1, 0, 0), long, w.face.dz > 0);
      bay(V(X(i + 1), 0, w.z0), V(-1, 0, 0), long, w.face.dz < 0);
    }
    for (let j = 0; j + 1 < nz; j++) {
      const long = Z(j + 1) - Z(j);
      bay(V(w.x1, 0, Z(j + 1)), V(0, 0, -1), long, w.face.dx > 0);
      bay(V(w.x0, 0, Z(j)), V(0, 0, 1), long, w.face.dx < 0);
    }
  }
  const top = level(w.poured);
  if (w.poured < w.floors || w.poured > w.walled) {
    // Rods out of the top of every column, tied with rings
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      const long = 0.7 + rand() * 0.6;
      for (const [dx, dz] of [[-0.09, -0.09], [0.09, -0.09], [-0.09, 0.09], [0.09, 0.09]]) stick(g, V(X(i) + dx, top, Z(j) + dz), V(X(i) + dx * (1.2 + rand()), top + long, Z(j) + dz * (1.2 + rand())), 0.016, RUSTY, 3, 'plain');
    }
    // The newest slab stands on props: crooked poles, a metre and a bit apart, wedged on planks
    if (w.poured > w.walled) {
      const [y0, y1] = [level(w.poured - 1), top - slab];
      for (let x = w.x0 + 0.5; x < w.x1 - 0.3; x += 1.15) for (let z = w.z0 + 0.5; z < w.z1 - 0.3; z += 1.3) {
        // (the ones in the middle nobody sees)
        const edge = Math.min(x - w.x0, w.x1 - x, z - w.z0, w.z1 - z);
        if (edge > 2.6) continue;
        stick(g, V(x + (rand() - 0.5) * 0.24, y0, z + (rand() - 0.5) * 0.24), V(x, y1, z), 0.035 + rand() * 0.014, TIMBER[Math.floor(rand() * 4)]);
      }
      // and its edge boards are still on
      for (const z of [w.z0 - 0.06, w.z1 + 0.02]) solid(g, 'planks', w.x0 - 0.06, w.x1 + 0.06, top - slab - 0.06, top + 0.08, z, z + 0.04, TIMBER[0], { spin: false });
      for (const x of [w.x0 - 0.06, w.x1 + 0.02]) solid(g, 'planks', x, x + 0.04, top - slab - 0.06, top + 0.08, w.z0 - 0.06, w.z1 + 0.06, TIMBER[0], { spin: false });
    }
  }
  if (w.scaffold) {
    // Poles tied up the street side, boards across them, a brace now and then
    const alongX = w.face.dz !== 0;
    const span = alongX ? W : D;
    const at = (s: number, off: number, y: number) => (alongX ? V(w.x0 + s, y, (w.face.dz > 0 ? w.z1 : w.z0) + w.face.dz * off) : V((w.face.dx > 0 ? w.x1 : w.x0) + w.face.dx * off, y, w.z0 + s));
    const high = top + 0.9;
    const n = Math.max(2, Math.round(span / 1.9));
    for (let i = 0; i <= n; i++) {
      const s = (i * span) / n;
      for (const off of [0.25, 1.05]) stick(g, at(s + (rand() - 0.5) * 0.14, off, 0), at(s + (rand() - 0.5) * 0.2, off + (rand() - 0.5) * 0.1, high - rand() * 0.8), 0.045, TIMBER[Math.floor(rand() * 4)]);
      for (let y = 1.75; y < high - 0.8; y += 1.75) stick(g, at(s, 0.12, y), at(s, 1.2, y + 0.001), 0.035, TIMBER[i % 4]);
    }
    for (let y = 1.8; y < high - 0.8; y += 1.75) {
      for (const off of [0.25, 1.05]) stick(g, at(-0.25, off, y + (rand() - 0.5) * 0.12), at(span + 0.25, off, y + (rand() - 0.5) * 0.12), 0.038, TIMBER[Math.floor(rand() * 4)]);
      // (boards on about half of it)
      for (let i = 0; i < n; i++) if (rand() < 0.6) {
        const [p, q] = [at((i * span) / n, 0.3, y + 0.05), at(((i + 1) * span) / n, 1.0, y + 0.05)];
        solid(g, 'planks', Math.min(p.x, q.x), Math.max(p.x, q.x), y + 0.05, y + 0.09, Math.min(p.z, q.z), Math.max(p.z, q.z), TIMBER[i % 4], { under: true, spin: alongX });
      }
      const s = rand() * (span - 2.2);
      if (rand() < 0.7) stick(g, at(s, 1.1, y - 1.6), at(s + 2.1, 1.1, y + 0.1), 0.034, TIMBER[1]);
    }
  }
}

/** What the building sites are covered in, once the photographs are there (until then they are plain) */
export const siteLook: { material: THREE.Material | null } = { material: null };

/** A piece of building work as a mesh of its own, or null before the photographs are there */
export function siteMesh(name: string, make: (g: Ground) => void): THREE.Mesh | null {
  if (!siteLook.material) return null;
  const g = new Ground(true);
  make(g);
  const mesh = new THREE.Mesh(g.shape(), siteLook.material);
  mesh.name = name;
  mesh.userData.surface = true;
  mesh.receiveShadow = true;
  return mesh;
}
