import * as THREE from 'three';
import { seededRandom } from '../../graphics/MeshBaker';
import { addLowWay } from '../density/StreetLayout';
import { Ground, type Photo } from '../street/real/RealGround';
import type { LampSpot } from '../street/NightGlow';

/**
 * Makoko, the fishing village that stands in the lagoon beside the bridge: some two hundred houses of weathered plank
 * and rusted iron on crooked poles, shoulder to shoulder along boardwalks, with the canoes' channels between them. A
 * boardwalk comes in from the shore, goes over the channels on humps high enough for a canoe and its paddler, and joins
 * the lanes of the village and the church, so that it can all be walked.
 *
 * It is laid out in metres along the shore (x) and out from it (m), so that it follows the shore wherever that is.
 */
export interface VillagePlace {
  /** The water's level, the z of the shore, and which way z runs going out from it */
  water: number;
  shore: number;
  out: 1 | -1;
  /** Where the canoe for visitors lies: x, and how far out the jetty to it goes */
  jetty: { x: number; to: number };
}

/** How high the bench is that somebody sits on outside their door */
export const BENCH = 0.46;
/** The floor of the houses and lanes, over the water; and how high the boards are where a canoe goes under */
const FLOOR = 1.45;
const HUMP = 2.95;
/** The canoes' channels: where they run, how wide, and (where one crosses a lane) no house stands in them */
export const CHANNELS = [42, 86];
const WIDE = 4.6;
/** The boardwalks: two go out from the shore side, three run along between the houses */
const OUT_AT = [-66, -190];
const LANES = [22, 57.5, 112];
const FROM = -192;
const TO = -64;
const WALK = 1.7;
/** The church has a stretch of its own on the middle lane */
export const CHURCH = { x: -120, m: 64, w: 9, d: 7 };
/** The floating market is moored along here */
const MARKET = { x0: -138, x1: -112, m0: 78, m1: 88 };
/** Out from the shore the boards start level with the sand and come down to the lanes */
const SHORE = { flat: 6, down: 15 };

const WOOD = [0xb5a896, 0x9c8c78, 0xc4b8a5, 0x8a7964, 0xa8947a, 0x9a8f82];
/** What years of rain leave of a zinc roof */
const RUST = [0xa3a89c, 0x8c9389, 0xb0aa9c, 0x7c8580, 0x9a9f98, 0xb5a08c];
const PAINTED = [0x7fa3ab, 0x8ba381, 0xb08a72, 0xa8a16c, 0x8f93a6, 0xbdb9b0];
const CLOTHS = [0x9c3b38, 0xbf9b46, 0x41618f, 0x4a7a5b, 0xd8d3c6, 0xa65e7f, 0x6d5685, 0x8b8f94, 0xcfc4ae];
const POLE = 0x7d6b58;

/** What a wall of planks painted so looks like from a way off (the photographed wood is darker than its paint) */
const inWater = (paint: number) => new THREE.Color(paint).multiplyScalar(0.55).getHex();

const smooth = (t: number) => t * t * (3 - 2 * t);

/** Something washed, on the line: a shirt, a pair of trousers or a wrapper, by turns, seen from both sides */
function hang(g: Ground, at: (a: number, b: number, c: number) => THREE.Vector3, a: number, y: number, c: number, turn: number, wide: number, long: number, cloth: number): void {
  // (each piece by its corners along the line and down from it, drawn once each way; its foot swings out a little)
  const part = (corners: ReadonlyArray<readonly [number, number]>) => {
    const p = corners.map(([s, down]) => at(a + s * wide, y - down * long, c + 0.05 * down));
    const o = { open: 0.8, low: 0.95 };
    g.quad('plain', p[0], p[1], p[2], p[3], cloth, o);
    g.quad('plain', p[1], p[0], p[3], p[2], cloth, o);
  };
  if (turn % 3 === 0) {
    part([[0.2, 1], [0.8, 1], [0.8, 0], [0.2, 0]]);
    part([[0, 0.42], [0.2, 0.34], [0.2, 0.04], [0.06, 0.02]]);
    part([[0.8, 0.34], [1, 0.42], [0.94, 0.02], [0.8, 0.04]]);
  } else if (turn % 3 === 1) {
    part([[0.16, 0.35], [0.84, 0.35], [0.8, 0], [0.2, 0]]);
    part([[0.13, 1.25], [0.42, 1.25], [0.5, 0.35], [0.16, 0.35]]);
    part([[0.58, 1.22], [0.88, 1.22], [0.84, 0.35], [0.5, 0.35]]);
  } else {
    part([[0, 1.1], [0.52, 1.04], [0.5, 0.02], [0, 0]]);
    part([[0.52, 1.04], [1, 1.12], [1, 0], [0.5, 0.02]]);
  }
}

/** How high over the water a boardwalk going out from the shore is, `m` metres out */
function heightOut(m: number, shore: number): number {
  if (m < SHORE.flat) return shore;
  let y = FLOOR;
  if (m < SHORE.down) y = shore + (FLOOR - shore) * smooth((m - SHORE.flat) / (SHORE.down - SHORE.flat));
  for (const at of CHANNELS) {
    const off = Math.abs(m - at);
    if (off < 9) y = Math.max(y, FLOOR + (HUMP - FLOOR) * smooth(Math.min(1, (9 - off) / 6)));
  }
  return y;
}

export interface Village {
  shape: THREE.BufferGeometry[];
  /** Bulbs over doors */
  lamps: LampSpot[];
  /** Porches and corners where someone can sit or stand, and which way they look */
  spots: Array<{ x: number; y: number; z: number; yaw: number; sit: boolean }>;
  /** The lanes, for whoever walks them: from one end to the other */
  lanes: Array<{ x0: number; x1: number; z: number; y: number }>;
  /** What every house stands on, porch and all: nothing afloat comes through here */
  homes: Array<{ minX: number; maxX: number; minZ: number; maxZ: number; /** How high its floor and its ridge are, and its colour from far */ floor: number; ridge: number; colour: number }>;
  /** Canoes tied up by the houses: where, which way they lie, whose paint */
  moored: Array<{ x: number; z: number; yaw: number; which: number }>;
  /** Where fish is being smoked */
  smoke: Array<{ x: number; y: number; z: number }>;
}

export function buildVillage(place: VillagePlace): Village {
  const rand = seededRandom(1951);
  const { water, shore, out } = place;
  const Z = (m: number) => shore + out * m;
  const shoreY = -water;
  const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  const pick = <T,>(list: readonly T[]) => list[Math.floor(rand() * list.length)];
  // The village in three pieces, by how far out they are
  const pieces = [new Ground(true), new Ground(true), new Ground(true)];
  const pieceAt = (m: number) => pieces[m < CHANNELS[0] ? 0 : m < CHANNELS[1] ? 1 : 2];
  const lamps: LampSpot[] = [];
  const spots: Village['spots'] = [];
  const homes: Village['homes'] = [];
  const moored: Village['moored'] = [];
  const smoke: Village['smoke'] = [];

  /** A post, round enough: from (x0, y0, z0) up to (x1, y1, z1) */
  const pole = (g: Ground, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, r: number, tint = POLE, sides = 5) => {
    for (let i = 0; i < sides; i++) {
      const [a, b] = [(i / sides) * Math.PI * 2, ((i + 1) / sides) * Math.PI * 2];
      const [ax, az, bx, bz] = [Math.cos(a) * r, Math.sin(a) * r, Math.cos(b) * r, Math.sin(b) * r];
      g.piece('planks', v(x0 + bx, y0, z0 + bz), v(ax - bx, 0, az - bz), v(x1 - x0, y1 - y0, z1 - z0), tint, { low: 0.45, open: 0.8, spin: true });
    }
  };
  /** A box on its own directions: `u` along, `n` out of its front; a corner and three sizes */
  const slab = (g: Ground, photo: Photo, o: THREE.Vector3, u: THREE.Vector3, h: number, n: THREE.Vector3, tint: number, { spin = false, under = true, open = 0.85 } = {}) => {
    const up = v(0, h, 0);
    const [nu, nn] = [u.clone().negate(), n.clone().negate()];
    const far = o.clone().add(n);
    g.piece(photo, far, u, up, tint, { open, spin });
    g.piece(photo, o.clone().add(u), nu, up, tint, { open, spin });
    g.piece(photo, o, n, up, tint, { open, spin });
    g.piece(photo, far.clone().add(u), nn, up, tint, { open, spin });
    g.piece(photo, far.clone().add(up), u, nn, tint, { open, spin });
    if (under) g.piece(photo, o, u, n, tint, { open: 0.3, spin });
  };

  /** A house, its door toward `face` (+1: away from the shore), its near wall `m` metres out, middle at x */
  const house = (x: number, m: number, w: number, d: number, face: 1 | -1, porch: number): void => {
    const g = pieceAt(m);
    const y = water + FLOOR + (porch > 0.95 ? (rand() - 0.5) * 0.24 : (rand() - 0.35) * 0.7);
    // Along the front (left to right as you look at the door) and out of it
    const s = out * face;
    const u = v(s, 0, 0);
    const n = v(0, 0, s);
    const skew = (rand() - 0.5) * 0.05;
    u.applyAxisAngle(UP, skew);
    n.applyAxisAngle(UP, skew);
    // The front's left-hand corner at floor height
    const front = Z(m + (face > 0 ? d : 0));
    const o = v(x, y, front).addScaledVector(u, -w / 2);
    const at = (a: number, b: number, c: number) => o.clone().addScaledVector(u, a).addScaledVector(UP, b).addScaledVector(n, c);
    const U = (k: number) => u.clone().multiplyScalar(k);
    const N = (k: number) => n.clone().multiplyScalar(k);
    const grey = pick(WOOD);
    // Crooked poles down into the water, more of them than you would think it needed
    const across = Math.max(2, Math.round(w / 1.7));
    for (let i = 0; i <= across; i++) for (const c of [porch - 0.12, -d / 2, -d + 0.1]) {
      const p = at((i / across) * w, 0, c);
      pole(g, p.x + (rand() - 0.5) * 0.3, water - 0.5, p.z + (rand() - 0.5) * 0.3, p.x, y, p.z, 0.05 + rand() * 0.03, grey, c === -d / 2 ? 3 : 5);
    }
    if (rand() < 0.5) {
      const [p, q] = [at(0.1, -FLOOR + 0.25, porch - 0.12), at(w - 0.1, -0.12, porch - 0.12)];
      pole(g, p.x, p.y, p.z, q.x, q.y, q.z, 0.035, grey, 3);
    }
    homes.push({ minX: x - w / 2 - 0.15, maxX: x + w / 2 + 0.15, minZ: Math.min(front - n.z * d, front + n.z * porch), maxZ: Math.max(front - n.z * d, front + n.z * porch), floor: y, ridge: y + 2.6, colour: inWater(grey) });
    const home = homes[homes.length - 1];
    // The floor runs out in front as a porch
    slab(g, 'planks', at(-0.12, -0.1, -d), U(w + 0.24), 0.1, N(d + porch), grey);
    const two = rand() < 0.11;
    const high = (two ? 4.1 : 1.95) + rand() * 0.75;
    const paint = rand() < 0.34 ? pick(PAINTED) : grey;
    // Walls of plank, upright or lying; patched with sheets of old iron
    const iron = rand();
    let rusty = false;
    const skin = (side: number): [Photo, number, boolean] => (iron < 0.16 || (side > 0 && iron < 0.45) ? [rand() < 0.6 ? 'rustRoof' : 'roof', pick(RUST), false] : ['planks', side ? grey : paint, rand() < 0.55]);
    const wall = (from: THREE.Vector3, along: THREE.Vector3, side: number, h = high) => {
      const [photo, tint, spin] = skin(side);
      rusty = photo === 'rustRoof';
      g.piece(photo, from, along, v(0, h, 0), tint, { spin, low: 0.5, open: 0.8 });
    };
    // The front, with a dark door (a curtain drawn across, often) and a window whose shutter is propped open
    const door = 0.35 + rand() * (w - 1.7);
    const doorW = 0.78;
    const doorH = 1.72;
    g.piece('planks', at(0, 0, 0), U(door), v(0, high, 0), paint, { low: 0.5, open: 0.8 });
    g.piece('planks', at(door + doorW, 0, 0), U(w - door - doorW), v(0, high, 0), paint, { low: 0.5, open: 0.8 });
    g.piece('planks', at(door, doorH, 0), U(doorW), v(0, high - doorH, 0), paint, { open: 0.8 });
    g.piece('plain', at(door, 0, -0.12), U(doorW), v(0, doorH, 0), 0x14100c, { open: 0.3 });
    if (rand() < 0.6) g.piece('plain', at(door, 0.06, -0.05), U(doorW * (0.45 + rand() * 0.55)), v(0, doorH - 0.1, 0), pick(CLOTHS), { open: 0.7 });
    const room = door > w - door - doorW ? [0.25, door - 0.3] : [door + doorW + 0.25, w - 0.3];
    if (room[1] - room[0] > 0.8) for (const level of two ? [0.85, 2.75] : [0.85]) {
      const a = room[0] + rand() * (room[1] - room[0] - 0.72);
      g.piece('plain', at(a, level, 0.02), U(0.7), v(0, 0.58, 0), 0x17130f, { open: 0.35 });
      const [flap, down] = [at(a, level + 0.6, 0.03), N(0.42).addScaledVector(UP, -0.34)];
      g.piece('planks', flap.clone().add(U(0.7)), U(-0.7), down.clone().negate().multiplyScalar(-1), grey, { open: 0.8 });
      g.piece('planks', flap, U(0.7), down, grey, { open: 0.5 });
    }
    wall(at(w, 0, 0), N(-d), 1);
    wall(at(w, 0, -d), U(-w), 1);
    wall(at(0, 0, -d), N(d), 1);
    // Windows at the back and the sides too, some shut
    const hole = (from: THREE.Vector3, along: THREE.Vector3, off: THREE.Vector3) => {
      const o2 = from.clone().addScaledVector(off, 0.02);
      const wide = along.clone().multiplyScalar(0.62);
      if (rand() < 0.3) return void g.piece('planks', o2, wide, v(0, 0.62, 0), WOOD[2], { spin: true });
      g.piece('plain', o2, wide, v(0, 0.55, 0), 0x17130f, { open: 0.35 });
      const [hinge, flap] = [o2.clone().addScaledVector(UP, 0.58), off.clone().multiplyScalar(0.36).addScaledVector(UP, -0.36)];
      g.quad('planks', hinge.clone().add(flap), hinge.clone().add(flap).add(wide), hinge.clone().add(wide), hinge, grey, { open: 0.8 });
      g.quad('planks', hinge.clone().add(flap).add(wide), hinge.clone().add(flap), hinge, hinge.clone().add(wide), grey, { open: 0.4 });
    };
    for (const level of two ? [0.95, 2.9] : [0.95]) {
      if (rand() < 0.75) hole(at(w * (0.5 + rand() * 0.35), level, -d), u.clone().negate(), n.clone().negate());
      if (rand() < 0.45) hole(at(w, level, -d * (0.25 + rand() * 0.2)), n.clone().negate(), u);
      if (rand() < 0.45) hole(at(0, level, -d * (0.6 + rand() * 0.2)), n, u.clone().negate());
    }
    // A few steps of a ladder down to the water at the back, a canoe tied up by it
    if (porch < 0.95 || rand() < 0.35) {
      const p = porch < 0.95 ? at(w * 0.8, 0, porch) : at(w * 0.8, 0, -d);
      const way = porch < 0.95 ? n : n.clone().negate();
      for (const e of [-0.22, 0.22]) pole(g, p.x + u.x * e + way.x * 0.45, water - 0.3, p.z + way.z * 0.45 + u.z * e, p.x + u.x * e, y + 0.5, p.z + u.z * e, 0.03, grey, 4);
      for (let k = 1; k < 5; k++) {
        const t = k / 5;
        const [px, pz] = [p.x + way.x * 0.45 * (1 - t), p.z + way.z * 0.45 * (1 - t)];
        pole(g, px - u.x * 0.22, water - 0.1 + (y - water + 0.3) * t, pz - u.z * 0.22, px + u.x * 0.22, water - 0.1 + (y - water + 0.3) * t + 0.001, pz + u.z * 0.22, 0.022, grey, 3);
      }
    }
    // The roof: old iron, two slopes, never quite level; its gables are boarded
    const rise = 0.35 + rand() * 0.75;
    const lean = (rand() - 0.5) * 0.16;
    const eave = 0.3;
    const sheet: Photo = rand() < 0.72 ? 'rustRoof' : 'roof';
    home.ridge = y + high + rise * 0.6;
    if (iron < 0.45) home.colour = rusty ? 0x5e2a1e : 0x6f7472;
    else if (paint !== grey) home.colour = inWater(paint);
    const sheen = sheet === 'roof' ? pick([0xb5b2aa, 0x9f9a90, 0xc4beb0]) : pick(RUST);
    const ridge0 = at(-eave, high + rise + lean, -d / 2);
    const along = U(w + eave * 2).addScaledVector(UP, -lean * 2);
    for (const e of [1, -1]) {
      const edge = N((d / 2 + eave) * e).addScaledVector(UP, -(rise + 0.16));
      const a = e > 0 ? ridge0.clone().add(edge) : ridge0.clone().add(edge).add(along);
      g.piece(sheet, a, e > 0 ? along : along.clone().negate(), edge.clone().negate(), sheen, { open: 0.95, spin: false });
      g.piece(sheet, e > 0 ? ridge0 : ridge0.clone().add(along), e > 0 ? along : along.clone().negate(), edge, 0x6d6258, { open: 0.35 });
    }
    for (const e of [0, 1]) {
      const [p, q] = [at(e ? w : 0, high, e ? 0 : -d), at(e ? w : 0, high, e ? -d : 0)];
      g.quad('planks', p, q, p.clone().add(q).multiplyScalar(0.5).addScaledVector(UP, rise), null, grey, { open: 0.6 });
    }
    // A sheet of tarpaulin or a newer sheet over the worst of it
    if (rand() < 0.3) g.piece(rand() < 0.5 ? 'plain' : 'roof', ridge0.clone().addScaledVector(u, 0.6 + rand() * 1.2).addScaledVector(n, d / 2 - 0.1).addScaledVector(UP, -rise * 0.82), U(1.3 + rand()), N(-1.1).addScaledVector(UP, rise * 0.78), pick([0x2b5fa0, 0x2f6d86, 0xb7b3aa]), { open: 0.95 });
    // Over the porch, on two sticks
    if (porch > 0.9 && rand() < 0.55) {
      const [y0, y1] = [Math.min(high, 2.1) + 0.05, 1.82];
      for (const a of [0.1, w - 0.1]) {
        const p = at(a, 0, porch - 0.15);
        pole(g, p.x, p.y, p.z, p.x, p.y + y1, p.z, 0.035, grey, 4);
      }
      const edge = N(porch + 0.15).addScaledVector(UP, y1 - y0);
      g.piece(sheet, at(-0.15, y1, porch + 0.15), U(w + 0.3), edge.clone().negate(), sheen, { open: 0.95 });
      g.piece(sheet, at(-0.15, y0, 0), U(w + 0.3), edge, 0x6d6258, { open: 0.35 });
    }
    // What stands about on the porch
    const thing = rand();
    const q = at(door < w / 2 ? w - 0.45 : 0.45, 0, porch * 0.55);
    if (thing < 0.24) {
      // A blue drum of water
      pole(g, q.x, q.y, q.z, q.x, q.y + 0.82, q.z, 0.27, 0x2a5d8f, 9);
      g.piece('plain', v(q.x - 0.2, q.y + 0.82, q.z + 0.2), v(0.4, 0, 0), v(0, 0, -0.4), 0x1b3e60);
    } else if (thing < 0.33) {
      // An oven of beaten drum where fish is smoked, trays of it on top
      pole(g, q.x, q.y, q.z, q.x, q.y + 0.72, q.z, 0.34, 0x4b423b, 9);
      g.piece('metal', v(q.x - 0.36, q.y + 0.74, q.z + 0.36), v(0.72, 0, 0), v(0, 0, -0.72), 0x6d665d);
      for (let i = 0; i < 9; i++) pole(g, q.x - 0.24 + (i % 3) * 0.24, q.y + 0.77, q.z - 0.3 + Math.floor(i / 3) * 0.22, q.x - 0.22 + (i % 3) * 0.24, q.y + 0.78, q.z - 0.13 + Math.floor(i / 3) * 0.22, 0.045, 0x8a5a2b, 4);
      smoke.push({ x: q.x, y: q.y + 0.85, z: q.z });
    } else if (thing < 0.5) {
      // Firewood, stacked
      for (let i = 0; i < 7; i++) {
        const p = q.clone().addScaledVector(u, ((i % 4) - 1.5) * 0.13 + (i > 3 ? 0.06 : 0)).addScaledVector(UP, i > 3 ? 0.17 : 0.06);
        const e = p.clone().addScaledVector(n, -0.62);
        pole(g, p.x, p.y, p.z, e.x, e.y + 0.001, e.z, 0.055, 0x7c6248, 4);
      }
    } else if (thing < 0.64) {
      // Basins of fish and of washing, one in another
      pole(g, q.x, q.y, q.z, q.x, q.y + 0.16, q.z, 0.3, pick([0xb3262a, 0x2d5fa8, 0xe9e4d8]), 10);
      g.piece('plain', v(q.x - 0.21, q.y + 0.14, q.z + 0.21), v(0.42, 0, 0), v(0, 0, -0.42), pick([0x8d8f8c, 0x4d6470, 0xcdbfa0]));
    } else if (thing < 0.78) {
      // A net hung up to dry
      const wide = Math.min(2.2, w - 0.3);
      const at2 = (a: number, b: number) => at(0.1 + a * wide, 0.3 + b * 1.25 - Math.sin(a * Math.PI) * 0.14 * b, porch - 0.13);
      for (let i = -5; i < 9; i++) for (const e of [1, -1]) {
        // (threads that run up to the left and up to the right, each a hair wide)
        const [a0, a1] = e > 0 ? [i / 9, (i + 5) / 9] : [(i + 5) / 9, i / 9];
        const cut = (a: number) => (a - a0) / (a1 - a0);
        const [t0, t1] = [Math.max(0, Math.min(cut(0), cut(1))), Math.min(1, Math.max(cut(0), cut(1)))];
        if (t1 <= t0) continue;
        const [p, q] = [at2(a0 + (a1 - a0) * t0, t0), at2(a0 + (a1 - a0) * t1, t1)];
        g.quad('plain', p, p.clone().addScaledVector(u, 0.02), q.clone().addScaledVector(u, 0.02), q, 0x2f5a4c, { open: 0.7 });
      }
      const [l, r] = [at2(0, 1), at2(1, 1)];
      pole(g, l.x, l.y, l.z, r.x, r.y, r.z, 0.02, 0x3a6a58, 3);
    }
    // Washing on a line along the side
    if (rand() < 0.34) {
      const line = (a: number) => 1.84 - 0.3 * (a / w) * (1 - a / w);
      const c = porch + 0.03;
      for (const a of [0.08, w - 0.08]) pole(g, at(a, 0, c).x, y - 0.1, at(a, 0, c).z, at(a, 0, c).x, y + 1.9, at(a, 0, c).z, 0.03, grey, 4);
      for (let i = 0; i < 3; i++) {
        const [a0, a1] = [(i * w) / 3, ((i + 1) * w) / 3];
        const [p, q] = [at(a0, line(a0), c), at(a1, line(a1), c)];
        pole(g, p.x, p.y, p.z, q.x, q.y + 0.001, q.z, 0.01, 0xcfc8b8, 3);
      }
      for (let i = 0; i < 4; i++) {
        const [cloth, cw, ch] = [pick(CLOTHS), 0.34 + rand() * 0.3, 0.45 + rand() * 0.35];
        hang(g, at, 0.35 + i * (w / 4.4), line(0.35 + i * (w / 4.4) + cw / 2), c, i + Math.round(w * 7), cw, ch, cloth);
      }
    }
    if (rand() < 0.5) lamps.push({ x: at(door + 0.4, 0, 0.2).x, y: y + 1.95, z: at(door + 0.4, 0, 0.2).z });
    if (porch > 0.9) {
      // (nobody sits down behind a net hung up to dry)
      const sit = rand() < 0.5 && !(thing >= 0.64 && thing < 0.78);
      const a = door < w / 2 ? w * 0.68 : w * 0.3;
      // (sat back from the edge: whoever comes along the lane does not walk over their feet)
      const p = at(a, 0, sit ? porch - 0.62 : porch * 0.5);
      if (sit) {
        slab(g, 'planks', at(a - 0.36, BENCH - 0.05, porch - 0.8), U(0.72), 0.05, N(0.3), 0xa08a6c, { under: false });
        for (const e of [-0.28, 0.28]) for (const flip of [1, -1]) g.piece('planks', at(a + e, 0, porch - (flip > 0 ? 0.78 : 0.52)), N(0.26 * flip), v(0, BENCH - 0.05, 0), 0x86725a, { open: 0.6 });
      }
      spots.push({ x: p.x, y, z: p.z, yaw: Math.atan2(n.x, n.z) + (rand() - 0.5) * 0.9, sit });
    }
  };

  /** Boards laid across from (x, m) to (x, m), on poles, at the height the way has there */
  const boards = (x0: number, m0: number, x1: number, m1: number, height: (x: number, m: number) => number) => {
    const long = Math.hypot(x1 - x0, m1 - m0);
    const n = Math.max(1, Math.round(long / 2));
    const alongX = Math.abs(x1 - x0) > Math.abs(m1 - m0);
    for (let i = 0; i < n; i++) {
      const [a, b] = [i / n, (i + 1) / n];
      const [xa, ma, xb, mb] = [x0 + (x1 - x0) * a, m0 + (m1 - m0) * a, x0 + (x1 - x0) * b, m0 + (m1 - m0) * b];
      const [ya, yb] = [water + height(xa, ma), water + height(xb, mb)];
      const g = pieceAt(ma);
      const tint = [0xa89a86, 0x9f907c, 0xb0a28e][i % 3];
      const half = WALK / 2;
      const p = alongX ? v(xa, ya, Z(ma) - half) : v(xa - half, ya, Z(ma));
      const q = alongX ? v(xb - xa, yb - ya, 0) : v(0, yb - ya, Z(mb) - Z(ma));
      const side = alongX ? v(0, 0, WALK) : v(WALK, 0, 0);
      const up = new THREE.Vector3().crossVectors(side, q).y > 0;
      const base = p.clone().addScaledVector(UP, -0.09);
      g.piece('planks', p, up ? side : q, up ? q : side, tint, { open: 0.95, spin: !up });
      g.piece('planks', base, up ? q : side, up ? side : q, tint, { open: 0.3 });
      for (const e of [0, 1]) {
        const o = base.clone().addScaledVector(side, e);
        g.piece('planks', e ? o : o.clone().add(q), e ? q : q.clone().negate(), v(0, 0.09, 0), tint, { open: 0.6 });
        g.piece('planks', e ? o.clone().add(q) : o, e ? q.clone().negate() : q, v(0, 0.09, 0), tint, { open: 0.6 });
      }
      for (const e of [0.06, 0.94]) {
        const o = p.clone().addScaledVector(side, e);
        pole(g, o.x + (rand() - 0.5) * 0.2, water - 0.5, o.z + (rand() - 0.5) * 0.2, o.x, ya - 0.05, o.z, 0.055, tint);
      }
      // A rail where it climbs over a channel, or stands high over the water
      if (ma >= 0 && Math.min(ya, yb) > water + FLOOR + 0.25) for (const e of [0.03, 0.97]) {
        const o = p.clone().addScaledVector(side, e);
        pole(g, o.x, o.y, o.z, o.x, o.y + 0.95, o.z, 0.03, tint, 4);
        pole(g, o.x, o.y + 0.92, o.z, o.x + q.x, o.y + 0.92 + q.y, o.z + q.z, 0.028, tint, 4);
      }
    }
  };

  // The ways out from the shore, and the lanes between the houses
  const last = LANES[LANES.length - 1];
  OUT_AT.forEach((x, i) => {
    const start = i ? LANES[0] : -2.5;
    boards(x, start, x, last + 0.85, (_x, m) => heightOut(m, shoreY));
    const [za, zb] = [Z(start), Z(last + 0.85)];
    addLowWay(x - WALK / 2, x + WALK / 2, Math.min(za, zb), Math.max(za, zb), (_x, z) => water + heightOut((z - shore) * out, shoreY));
  });
  const lanes: Village['lanes'] = [];
  for (const m of LANES) {
    const [x0, x1] = [OUT_AT[1] - WALK / 2, OUT_AT[0] + WALK / 2];
    boards(x0, m, x1, m, () => FLOOR);
    addLowWay(x0, x1, Math.min(Z(m - WALK / 2), Z(m + WALK / 2)), Math.max(Z(m - WALK / 2), Z(m + WALK / 2)), () => water + FLOOR);
    lanes.push({ x0: x0 + 1, x1: x1 - 1, z: Z(m), y: water + FLOOR });
  }

  // Houses along both sides of every lane, and rows behind them that face the channels
  const clear = (x: number, w: number, m0: number, m1: number) => {
    if (OUT_AT.some((at) => Math.abs(x - at) < w / 2 + WALK / 2 + 0.35)) return false;
    if (CHANNELS.some((at) => m1 > at - WIDE && m0 < at + WIDE)) return false;
    if (Math.abs(x - CHURCH.x) < w / 2 + CHURCH.w / 2 + 1 && m1 > CHURCH.m - CHURCH.d / 2 - 1.5 && m0 < CHURCH.m + CHURCH.d / 2 + 1) return false;
    if (x + w / 2 > MARKET.x0 && x - w / 2 < MARKET.x1 && m1 > MARKET.m0 && m0 < MARKET.m1) return false;
    return m0 > 9;
  };
  for (const lane of LANES) for (const side of [-1, 1] as const) for (let row = 0; row < 3; row++) {
    for (let x = FROM + rand() * 2; x < TO + 8; ) {
      const w = 3.3 + rand() * 2.6;
      const d = 3.2 + rand() * 1.4;
      const porch = row === 0 ? 1 + rand() * 0.5 : 0.5 + rand() * 0.8;
      // The first row's porches touch the lane; the others back on to it and look out over the water
      const near = lane + side * (WALK / 2 + (row === 0 ? 0.04 + porch : 6.6 + (row - 1) * 5.9 + rand() * 0.4));
      const m = side > 0 ? near : near - d;
      const face = (row === 0 ? -side : side) as 1 | -1;
      const [m0, m1] = [Math.min(m, m - porch), Math.max(m + d, m + d + (face > 0 ? porch : 0))];
      if (rand() < (row === 0 ? 0.94 : 0.8 - row * 0.12) && clear(x + w / 2, w + 0.5, row === 0 ? m : m0, row === 0 ? m + d : m1)) house(x + w / 2, m, w, d, face, porch);
      x += w + 0.35 + rand() * (row ? 1.6 : 0.7);
    }
  }

  // Canoes tied up along the edges of the channels and off the back rows, clear of the houses and of the way through
  for (const at of CHANNELS) for (const e of [-1, 1]) for (let x = FROM + 4; x < TO - 6; x += 6 + rand() * 9) {
    const m = at + e * (WIDE - 0.75);
    if (OUT_AT.some((w) => Math.abs(x - w) < 4.5) || (Math.abs(x - (MARKET.x0 + MARKET.x1) / 2) < 20 && m > MARKET.m0 - 3 && m < MARKET.m1 + 2)) continue;
    if (rand() < 0.62) moored.push({ x, z: Z(m), yaw: Math.PI / 2 + (rand() - 0.5) * 0.12, which: Math.floor(rand() * 4) });
  }
  // The church: whitewashed boards, a new roof, a cross; its steps meet the middle lane
  {
    const g = pieceAt(CHURCH.m);
    const y = water + FLOOR;
    const [w, d] = [CHURCH.w, CHURCH.d];
    const s = -out;
    homes.push({ minX: CHURCH.x - w / 2, maxX: CHURCH.x + w / 2, minZ: Z(CHURCH.m) - d / 2, maxZ: Z(CHURCH.m) + d / 2, floor: water + 1.4, ridge: water + 6, colour: 0xb9b4a6 });
    const o = v(CHURCH.x - (s * w) / 2, y, Z(CHURCH.m - d / 2));
    const u = v(s * w, 0, 0);
    const n = v(0, 0, s * d);
    const white = 0xe9e5da;
    for (let i = 0; i <= 5; i++) for (const c of [0.12, -0.5, -0.98]) {
      const p = o.clone().addScaledVector(u, i / 5).addScaledVector(n, c);
      pole(g, p.x, water - 0.5, p.z, p.x, y, p.z, 0.08);
    }
    slab(g, 'planks', o.clone().addScaledVector(n, -1).addScaledVector(UP, -0.12), u, 0.12, n.clone().multiplyScalar(1.32), WOOD[0]);
    const h = 3.1;
    g.piece('planks', o, u.clone().multiplyScalar(0.4), v(0, h, 0), white, { spin: true, low: 0.55 });
    g.piece('planks', o.clone().addScaledVector(u, 0.6), u.clone().multiplyScalar(0.4), v(0, h, 0), white, { spin: true, low: 0.55 });
    g.piece('planks', o.clone().addScaledVector(u, 0.4).addScaledVector(UP, 2.2), u.clone().multiplyScalar(0.2), v(0, h - 2.2, 0), white, { spin: true });
    g.piece('plain', o.clone().addScaledVector(u, 0.4).addScaledVector(n, -0.03), u.clone().multiplyScalar(0.2), v(0, 2.2, 0), 0x1a1511, { open: 0.3 });
    g.piece('planks', o.clone().add(u), n.clone().negate(), v(0, h, 0), white, { spin: true, low: 0.55 });
    g.piece('planks', o.clone().add(u).sub(n), u.clone().negate(), v(0, h, 0), white, { spin: true, low: 0.55 });
    g.piece('planks', o.clone().sub(n), n, v(0, h, 0), white, { spin: true, low: 0.55 });
    for (const a of [0.14, 0.78]) g.piece('plain', o.clone().addScaledVector(u, a).addScaledVector(UP, 1).addScaledVector(n, 0.003), u.clone().multiplyScalar(0.1), v(0, 1.2, 0), 0x2d4f73, { open: 0.6 });
    // Its gable looks at the lane
    const top = o.clone().addScaledVector(u, 0.5).addScaledVector(UP, h + 1.7).addScaledVector(n, 0.05);
    for (const e of [-1, 1]) {
      const edge = u.clone().multiplyScalar(e * 0.54).addScaledVector(UP, -1.84);
      const back = n.clone().multiplyScalar(-1.1);
      g.piece('roof', e > 0 ? top.clone().add(edge) : top.clone().add(edge).add(back), e > 0 ? back : back.clone().negate(), edge.clone().negate(), 0x9db0bd, { open: 0.95 });
      g.piece('roof', e > 0 ? top.clone() : top.clone().add(back), e > 0 ? back : back.clone().negate(), edge, 0x6d6258, { open: 0.35 });
    }
    for (const [e, c] of [[0, 0], [1, 1]]) {
      const [p, q] = [o.clone().addScaledVector(u, e).addScaledVector(n, -c).addScaledVector(UP, h), o.clone().addScaledVector(u, 1 - e).addScaledVector(n, -c).addScaledVector(UP, h)];
      g.quad('planks', p, q, p.clone().add(q).multiplyScalar(0.5).addScaledVector(UP, 1.68), null, white, { spin: true });
    }
    const cross = top.clone().addScaledVector(n, -0.04);
    pole(g, cross.x, cross.y - 0.1, cross.z, cross.x, cross.y + 1.3, cross.z, 0.05, 0x26394f, 4);
    pole(g, cross.x - 0.35, cross.y + 0.85, cross.z, cross.x + 0.35, cross.y + 0.851, cross.z, 0.05, 0x26394f, 4);
    lamps.push({ x: CHURCH.x, y: y + 2.6, z: Z(CHURCH.m - d / 2 - 0.4) });
  }

  // The jetty from the sand to where the visitors' canoe lies, a ladder down to it, posts for its sign
  {
    const { x, to } = place.jetty;
    const g = pieces[0];
    boards(x, -6, x, to, () => shoreY);
    const foot = Z(to + 0.35);
    for (const e of [-0.25, 0.25]) pole(g, x + e, water - 0.4, foot, x + e, 0.75, Z(to), 0.035, WOOD[1], 4);
    for (let k = 0; k < 10; k++) {
      const [h, z] = [water + 0.1 + k * 0.32, foot + ((Z(to) - foot) * (k * 0.32 + 0.5)) / (0.75 - water + 0.4)];
      pole(g, x - 0.25, h, z, x + 0.25, h + 0.001, z, 0.025, WOOD[1], 3);
    }
    for (const m of [2.8, 5.2]) pole(g, x - 1.04, water - 0.5, Z(m), x - 1.04, 1.95, Z(m), 0.05, WOOD[3]);
  }

  return { shape: pieces.map((g) => g.shape()), lamps, spots, lanes, homes, moored, smoke };
}
const UP = new THREE.Vector3(0, 1, 0);

/**
 * A canoe as they are built there: long planks bent up to a point at both ends, a seat or two across, water in the
 * bottom, the paint of its owner along the top board.
 */
export function canoeHull(length: number, beam: number, paint: number, stripe: number): THREE.BufferGeometry {
  const g = new Ground();
  const half = length / 2;
  const n = 12;
  const at = (i: number) => {
    const t = (i / n) * 2 - 1;
    const wide = (beam / 2) * Math.max(0.03, 1 - Math.abs(t) ** 2.4);
    return { z: t * half, wide, low: -0.16 + 0.42 * Math.abs(t) ** 3.2, high: 0.34 + 0.42 * Math.abs(t) ** 2.8 };
  };
  const P = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  for (let i = 0; i < n; i++) {
    const [a, b] = [at(i), at(i + 1)];
    for (const e of [-1, 1]) {
      // Bottom board to the side, the side in two strakes: old wood, then the owner's paint
      const strakes: Array<[number, number, number]> = [[0, 0.62, 0x8a7862], [0.62, 1, i < 2 || i > 9 ? stripe : paint]];
      for (const [f, t, tint] of strakes) {
        const corner = (s: typeof a, k: number) => P(e * s.wide * (0.62 + 0.38 * k), s.low + (s.high - s.low) * k, s.z);
        const [p, q, r, l] = e > 0 ? [corner(b, f), corner(a, f), corner(a, t), corner(b, t)] : [corner(a, f), corner(b, f), corner(b, t), corner(a, t)];
        g.quad('planks', p, q, r, l, tint, { low: 0.6, spin: true });
        g.quad('planks', q, p, l, r, 0x7d6c58, { low: 0.4, open: 0.7, spin: true });
      }
    }
    // The boards you stand on, just above the water in the bottom
    const floor = (s: typeof a) => Math.max(0.15, s.low + 0.05);
    const w = (s: typeof a) => s.wide * 0.86;
    g.quad('planks', P(-w(a), floor(a), a.z), P(-w(b), floor(b), b.z), P(w(b), floor(b), b.z), P(w(a), floor(a), a.z), 0x6f604e, { open: 0.55 });
  }
  for (const t of [-0.62, -0.05, 0.5]) {
    const w = (beam / 2) * (1 - Math.abs(t) ** 2.4) * 0.93;
    for (const flip of [1, -1]) g.piece('planks', P(-w * flip, 0.27, t * half + 0.13), P(w * 2 * flip, 0, 0), P(0, 0, -0.26), 0x7c6b58, { spin: true });
  }
  return g.shape();
}
