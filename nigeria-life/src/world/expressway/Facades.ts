import * as THREE from 'three';
import { signBoard, type Builder } from '../kit/ArchKit';
import { buildKitCar } from '../vehicles/KitCar';
import { bakeToGeometry } from '../../graphics/MeshBaker';
import { palm } from '../landmarks/GrandTerminal';
import { sketch } from '../kit/Sketch';
import type { Body } from '../density/CityFabric';

/**
 * What the buildings along the road are made of from outside, the way the airport was made: real
 * massing (a podium and a tower, glass between floor slabs, a crown, plant on the roof), entrance
 * canopies, car parks with their bays painted and real cars parked in them, lamps, palms along the
 * frontage, and a tall sign by the road. Positions are the world's (the plot's own coordinates).
 */

export interface Bay {
  x: number;
  z: number;
  /** The way the car's nose points */
  yaw: number;
}

/** A small repeatable random number for a seed */
const rnd = (seed: number) => {
  let n = seed | 0;
  return () => ((n = (n * 1103515245 + 12345) & 0x7fffffff) >>> 16) / 32768;
};

/** A flat of asphalt */
export function asphalt(b: Builder, x0: number, x1: number, z0: number, z1: number): void {
  b.ground(0x2f3136, Math.abs(x1 - x0), Math.abs(z1 - z0), (x0 + x1) / 2, 0.021, (z0 + z1) / 2);
}

/**
 * A row of bays along z, 2.6 m each, the cars' noses pointing `yaw` (±π/2 across the row): the lines
 * painted, and a car in about `fill` of them. Returns the bays with a car in.
 */
export function bayRow(b: Builder, x: number, z0: number, z1: number, yaw: number, fill: number, seed: number): Bay[] {
  const r = rnd(seed);
  const out: Bay[] = [];
  for (let z = z0; z <= z1 + 0.01; z += 2.6) b.ground(0xf1f5f9, 4.8, 0.1, x, 0.03, z);
  for (let z = z0 + 1.3; z < z1; z += 2.6) if (r() < fill) out.push({ x, z, yaw });
  return out;
}

/** Lamp posts with their heads lit, every `every` metres along z at x */
export function lamps(b: Builder, x: number, z0: number, z1: number, every = 16, height = 8): void {
  for (let z = z0; z <= z1; z += every) {
    b.cylinder(0x9ca3af, 0.1, height, x, 0, z, { solid: true });
    b.box(0x334155, 1.6, 0.16, 0.45, x, height, z, { solid: false });
    b.box(0xfff7d6, 1.4, 0.06, 0.38, x, height - 0.05, z, { solid: false, glow: true });
  }
}

/** Palms along z at x */
export function palms(b: Builder, x: number, z0: number, z1: number, every = 9): void {
  for (let z = z0; z <= z1; z += every) palm(b, x, z, 6.2 + ((Math.abs(z) * 7) % 3) * 0.4, z);
}

const MODELS = ['luxury_sedan', 'sedan', 'gwagon', 'hilux', 'corolla_2008', 'range_rover', 'corolla_2008', 'gwagon', 'luxury_sedan', 'sedan', 'cullinan', 'corolla_2008'];
const PAINTS = [0xf8fafc, 0x111827, 0x9ca3af, 0x1e3a8a, 0x7f1d1d, 0xe5e7eb, 0x374151, 0x14532d, 0xf8fafc, 0x111827];
const baked = new Map<string, { near: THREE.BufferGeometry; far: THREE.BufferGeometry } | null>();

/** The same shape in far fewer triangles: corners within `cell` metres of each other become one */
function coarse(g: THREE.BufferGeometry, cell: number): THREE.BufferGeometry {
  const src = g.index ? g.toNonIndexed() : g;
  const at = src.getAttribute('position');
  const spots = new Map<string, { x: number; y: number; z: number; n: number; id: number }>();
  const of: number[] = [];
  const list: Array<{ x: number; y: number; z: number; n: number; id: number }> = [];
  for (let i = 0; i < at.count; i++) {
    const [x, y, z] = [at.getX(i), at.getY(i), at.getZ(i)];
    const key = `${Math.round(x / cell)},${Math.round(y / cell)},${Math.round(z / cell)}`;
    let s = spots.get(key);
    if (!s) {
      spots.set(key, (s = { x: 0, y: 0, z: 0, n: 0, id: list.length }));
      list.push(s);
    }
    s.x += x;
    s.y += y;
    s.z += z;
    s.n += 1;
    of.push(s.id);
  }
  const keep: number[] = [];
  const seen = new Set<string>();
  for (let i = 0; i < at.count; i += 3) {
    const t = [of[i], of[i + 1], of[i + 2]];
    if (t[0] === t[1] || t[1] === t[2] || t[0] === t[2]) continue;
    const key = [...t].sort((p, q) => p - q).join();
    if (seen.has(key)) continue;
    seen.add(key);
    keep.push(i, i + 1, i + 2);
  }
  const out = new THREE.BufferGeometry();
  for (const [name, attribute] of Object.entries(src.attributes)) {
    const a = attribute as THREE.BufferAttribute;
    const array = new (a.array.constructor as Float32ArrayConstructor)(keep.length * a.itemSize);
    keep.forEach((v, k) => {
      for (let c = 0; c < a.itemSize; c++) array[k * a.itemSize + c] = a.array[v * a.itemSize + c];
      if (name !== 'position') return;
      const s = list[of[v]];
      array.set([s.x / s.n, s.y / s.n, s.z / s.n], k * 3);
    });
    out.setAttribute(name, new THREE.BufferAttribute(array, a.itemSize, a.normalized));
  }
  return out;
}

/** The cars standing in the bays: real models in their own paint, one draw for them all */
export function parkedCars(bays: Bay[], seed: number, models: string[] = MODELS, paints: number[] = PAINTS): THREE.Mesh | null {
  if (sketch.on) return null;
  const r = rnd(seed);
  const stand: Array<{ key: string; m: THREE.Matrix4 }> = [];
  const up = new THREE.Vector3(0, 1, 0);
  const one = new THREE.Vector3(1, 1, 1);
  for (const bay of bays) {
    const model = models[Math.floor(r() * models.length) % models.length];
    const paint = paints[Math.floor(r() * paints.length) % paints.length];
    const key = `${model}|${paint}`;
    if (!baked.has(key)) {
      const made = bakeToGeometry(buildKitCar(model, paint, { light: true }).group);
      const near = made?.index ? made.toNonIndexed() : made;
      baked.set(key, near && { near, far: coarse(near, 0.2) });
    }
    if (!baked.get(key)) continue;
    stand.push({ key, m: new THREE.Matrix4().compose(new THREE.Vector3(bay.x, 0, bay.z), new THREE.Quaternion().setFromAxisAngle(up, bay.yaw), one) });
  }
  if (!stand.length) return null;
  // One draw for the whole car park; a car more than a few steps off is drawn in its coarse shape
  const keys = [...new Set(stand.map((c) => c.key))];
  const shapes = keys.map((k) => baked.get(k)!);
  const mesh = new THREE.BatchedMesh(stand.length, shapes.reduce((n, g) => n + g.near.getAttribute('position').count + g.far.getAttribute('position').count, 0), 0, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.35 }));
  mesh.sortObjects = false;
  const ids = shapes.map((g) => ({ near: mesh.addGeometry(g.near), far: mesh.addGeometry(g.far) }));
  const cars = stand.map(({ key, m }) => {
    const shape = ids[keys.indexOf(key)];
    const id = mesh.addInstance(shape.far);
    mesh.setMatrixAt(id, m);
    return { id, shape, at: new THREE.Vector3().setFromMatrixPosition(m), near: false };
  });
  mesh.computeBoundingSphere();
  const from = new THREE.Vector3(Infinity, 0, 0);
  const eye = new THREE.Vector3();
  const cull = mesh.onBeforeRender;
  mesh.onBeforeRender = (renderer, scene, camera, geometry, material, group) => {
    mesh.worldToLocal(eye.setFromMatrixPosition(camera.matrixWorld));
    if (eye.distanceToSquared(from) > 9 || from.x === Infinity) {
      from.copy(eye);
      for (const car of cars) {
        const near = car.at.distanceToSquared(eye) < (car.near ? 38 * 38 : 33 * 33);
        if (near === car.near) continue;
        car.near = near;
        mesh.setGeometryIdAt(car.id, near ? car.shape.near : car.shape.far);
      }
    }
    cull.call(mesh, renderer, scene, camera, geometry, material, group);
  };
  mesh.name = 'parked cars';
  // Measured for the city plan through each car's footprint (the bays), not the box round them all
  mesh.userData.surface = true;
  mesh.castShadow = true;
  return mesh;
}

/** A parked car's footprint, for whatever keeps people and cars out of it */
export function bayFootprint(bay: Bay): { minX: number; maxX: number; minZ: number; maxZ: number } {
  const across = Math.abs(Math.sin(bay.yaw)) > 0.5;
  return across
    ? { minX: bay.x - 2.3, maxX: bay.x + 2.3, minZ: bay.z - 0.95, maxZ: bay.z + 0.95 }
    : { minX: bay.x - 0.95, maxX: bay.x + 0.95, minZ: bay.z - 2.3, maxZ: bay.z + 2.3 };
}

export interface TowerSpec {
  /** Its middle and its size on the ground (x across the plot, z along the road) */
  x: number;
  z: number;
  w: number;
  d: number;
  floors: number;
  storey?: number;
  /** The frame (slab edges, columns), the glass, a band of colour, the crown */
  frame: number;
  glass: number;
  band?: number;
  /** Fraction of windows lit at night */
  lit?: number;
  /** Which face looks to the road (+1 or -1 in x) */
  face: -1 | 1;
  /** No glass on the ground floor (a podium below carries it) */
  from?: number;
  /** Flats: a wall with a window to each room, not glass from end to end */
  flats?: boolean;
}

/**
 * A building of floors: the slab edge of each floor, glass between them on every face, slim
 * mullions, a lit window here and there, a parapet and plant on the roof. Returns its height.
 */
export function tower(b: Builder, t: TowerSpec, seed = 1): number {
  const storey = t.storey ?? 3.4;
  const h = t.floors * storey;
  const r = rnd(seed);
  const from = t.from ?? 0;
  // The body, solid; the glass and slabs dress it
  b.box(t.frame, t.w - 0.3, h, t.d - 0.3, t.x, 0, t.z);
  for (let f = from; f < t.floors; f++) {
    const y = f * storey;
    if (t.flats) {
      // A window to each room, dark by day: the photograph puts the curtain in it
      const room = (out: number, along: number, onX: boolean, n: number) => {
        for (let i = 0; i < n; i++) {
          const g = new THREE.PlaneGeometry(1.5, 1.35);
          g.rotateY(onX ? (Math.sign(out) * Math.PI) / 2 : out > 0 ? 0 : Math.PI);
          const at = -along / 2 + ((i + 0.5) * along) / n;
          b.shape(0x0a1322, g, onX ? t.x + out : t.x + at, y + 1.65, onX ? t.z + at : t.z + out);
          if (r() < (t.lit ?? 0.3)) b.box(0xfde68a, onX ? 0.04 : 1.4, 1.25, onX ? 1.4 : 0.04, onX ? t.x + out * 1.001 : t.x + at, y + 1.02, onX ? t.z + at : t.z + out * 1.001, { solid: false, glow: true, room: true });
        }
      };
      for (const side of [-1, 1]) {
        room(side * (t.w / 2 - 0.12), t.d, true, Math.max(2, Math.round(t.d / 3)));
        room(side * (t.d / 2 - 0.12), t.w, false, Math.max(2, Math.round(t.w / 3.2)));
      }
      continue;
    }
    b.box(t.frame, t.w + 0.2, 0.45, t.d + 0.2, t.x, y + storey - 0.45, t.z, { solid: false });
    // Glass on the long faces (to and from the road) and the ends
    for (const side of [-1, 1]) {
      b.box(t.glass, 0.08, storey - 0.45, t.d - 0.4, t.x + side * (t.w / 2 - 0.05), y, t.z, { solid: false, pane: true });
      b.box(t.glass, t.w - 0.4, storey - 0.45, 0.08, t.x, y, t.z + side * (t.d / 2 - 0.05), { solid: false, pane: true });
    }
    // Lit rooms on the face to the road
    const panes = Math.max(2, Math.floor(t.d / 2.4));
    for (let i = 0; i < panes; i++) if (r() < (t.lit ?? 0.3)) b.box(0xfde68a, 0.06, storey - 0.9, 1.6, t.x + t.face * (t.w / 2 + 0.01), y + 0.25, t.z - t.d / 2 + (i + 0.5) * (t.d / panes), { solid: false, glow: true, room: true });
  }
  // Mullions on the face to the road
  if (!t.flats) for (let z = t.z - t.d / 2 + 1.2; z < t.z + t.d / 2; z += 4.8) b.box(t.frame, 0.14, h - from * storey, 0.14, t.x + t.face * (t.w / 2 + 0.03), from * storey, z, { solid: false });
  if (t.band) b.box(t.band, t.w + 0.25, 0.5, t.d + 0.25, t.x, h - 1.2, t.z, { solid: false });
  // The roof: a parapet, the lift room, water tanks, AC units
  b.box(t.frame, t.w + 0.2, 0.9, t.d + 0.2, t.x, h, t.z, { solid: false });
  b.box(0xd6d3d1, t.w * 0.3, 3, t.d * 0.25, t.x, h, t.z, { solid: false });
  for (let i = 0; i < 3; i++) b.cylinder(0x1e3a8a, 0.7, 1.6, t.x - t.w * 0.25, h + 0.3, t.z - t.d * 0.3 + i * 1.8, { solid: false });
  for (let i = 0; i < 4; i++) b.box(0x9ca3af, 1, 0.8, 1, t.x + t.w * 0.25, h + 0.3, t.z - t.d * 0.3 + i * 1.6, { solid: false });
  return h + 1;
}

/** The floors a real building of each kind can have (street/real/blocks.json), and how high one floor is */
const STOREYS = { tenement: 3.2, commercial: 3.4, tower: 3.6 } as const;

/**
 * Buildings of the city's own real models shoulder to shoulder over a rectangle's front, `front` the way they look
 * (a unit step along x or z). Where the models cannot be had, plain blocks of the same size stand there. Says how high.
 */
export function block(b: Builder, at: { minX: number; maxX: number; minZ: number; maxZ: number }, front: { dx: number; dz: number }, kind: Body['kind'], floors: number, wall: number, height = floors * STOREYS[kind], named = false): number {
  const alongX = front.dz !== 0;
  const [long, deep] = alongX ? [at.maxX - at.minX, at.maxZ - at.minZ] : [at.maxZ - at.minZ, at.maxX - at.minX];
  const parts = Math.max(1, Math.round(long / 12.5));
  // No deeper than a model can be made: the rest of the plot behind it is yard
  const d = Math.min(deep, kind === 'tower' ? 17 : 14.5);
  const bodies: Body[] = [];
  for (let i = 0; i < parts; i++) {
    const [p, q] = [(long * i) / parts, (long * (i + 1)) / parts];
    bodies.push(alongX
      ? { kind, floors, height, front, minX: at.minX + p, maxX: at.minX + q, minZ: front.dz < 0 ? at.minZ : at.maxZ - d, maxZ: front.dz < 0 ? at.minZ + d : at.maxZ }
      : { kind, floors, height, front, minZ: at.minZ + p, maxZ: at.minZ + q, minX: front.dx < 0 ? at.minX : at.maxX - d, maxX: front.dx < 0 ? at.minX + d : at.maxX });
  }
  if (named) for (const h of bodies) h.named = true;
  b.body(bodies, () => b.box(wall, at.maxX - at.minX, height, at.maxZ - at.minZ, (at.minX + at.maxX) / 2, 0, (at.minZ + at.maxZ) / 2, { solid: false }));
  return height;
}

/** A tall sign by the road on two legs, lit, readable from both directions along it */
export function pylon(b: Builder, group: THREE.Group, x: number, z: number, lines: [string, string], bg: string, height = 9, width = 4.4): void {
  for (const dz of [-width * 0.35, width * 0.35]) b.box(0x334155, 0.35, height - 3, 0.35, x, 0, z + dz, { solid: true });
  b.box(0x0f172a, 0.6, 3.2, width + 0.4, x, height - 3.2, z, { solid: false });
  if (sketch.on) return;
  for (const flip of [0, Math.PI]) {
    const board = signBoard(lines, width, 2.8, bg);
    board.position.set(x + (flip ? -0.31 : 0.31), height - 1.6, z);
    board.rotation.y = Math.PI / 2 + flip;
    group.add(board);
  }
}

/** A flat canopy on slim columns, over a door or a drop-off */
export function canopy(b: Builder, x: number, z: number, w: number, d: number, h: number, colour: number, columns = true): void {
  b.box(colour, w, 0.35, d, x, h, z, { solid: false });
  b.box(0xfff7d6, w - 0.6, 0.04, d - 0.6, x, h - 0.03, z, { solid: false, glow: true });
  if (columns) for (const dx of [-w / 2 + 0.3, w / 2 - 0.3]) for (const dz of [-d / 2 + 0.3, d / 2 - 0.3]) b.box(0xe5e7eb, 0.25, h, 0.25, x + dx, 0, z + dz, { solid: true });
}

/** Big lettering on a building, lit, facing the road */
export function lettering(group: THREE.Group, x: number, y: number, z: number, faceRoad: -1 | 1, lines: string[], width: number, height: number, bg: string): void {
  if (sketch.on) return;
  const board = signBoard(lines, width, height, bg);
  board.position.set(x, y, z);
  // (the same turn the road's own signs take: a place west of the road faces east)
  board.rotation.y = faceRoad < 0 ? Math.PI / 2 : -Math.PI / 2;
  group.add(board);
}
