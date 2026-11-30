import * as THREE from 'three';
import { duvetOver, bedDuvetNear } from '../../interactions/Duvet';
import { Sequence, steps } from '../../interactions/Sequence';
import { InteractionDirector } from '../../interactions/InteractionDirector';
import type { Actor } from '../../interactions/Actor';
import { BackendService } from '../../backend/BackendService';
import { fineBasin, fineBathtub, fineBed, fineDining, fineFridge, fineLamp, fineSofa, fineToilet, fineWardrobe } from '../../housing/FineFurniture';
import { signBoard, type Builder } from '../../world/kit/ArchKit';
import { soft } from '../../world/kit/SoftKit';
import { showGameToast } from '../../ui/GameToast';
import type { PlaceHost } from '../../destinations/PlaceActions';
import { M } from '../airport/TerminalKit';
import { realFloor } from '../mall/MallKit';
import type { PlaceInterior, PlaceSpec } from './PlaceInterior';
import { HotelStay, LiftDoors, SwingDoor } from './Hotel';
import { EventClock } from './LiveEvents';
import { placeRooms } from './PlaceRooms';
import { addSeats, type Seat } from './PlaceSeats';
import { coffeeTable, loungeSofa, officeChair, plasticChair, pottedPlant } from './RoomFurniture';
import { Figure } from './Worship';

/**
 * The Nicon Hotel upstairs. A guest pays at the desk in the lobby and is given a key card; the lift
 * takes them up to the eighth floor, where their own door opens to it. A deluxe room looks over the
 * lagoon: a king bed, a lounge with a television, a desk, a marble bathroom with a bath, a shower
 * and a toilet. The presidential suite at the end of the corridor is a whole flat: a drawing room,
 * a dining table, a bar, the master bedroom and its bathroom, and a butler. The pool deck is out of
 * the lobby's garden door: to swim in, to lie beside, with its own bar. All of it is used, for as
 * long as the stay lasts (noon on the last day).
 */

export const NICON = { lobby: 'nicon-hotel', floor: 'nicon-hotel-floor', room: 'nicon-hotel-room', suite: 'nicon-hotel-suite', pool: 'nicon-hotel-pool' } as const;
export const NICON_NIGHT = 285_000;
export const NICON_SUITE_NIGHT = 2_800_000;
const POOL_PASS = 75_000;
const ROOMS = [801, 802, 803, 804, 805, 806];
const SUITE_NUMBER = 1001;
const KEY = 'nicon_key';
const PASS = 'nicon_pool_pass';
const naira = (n: number) => `₦${n.toLocaleString()}`;

/** The guest's stay at the Nicon (a room of theirs until noon on the day they leave) */
export const niconStay = new HotelStay('nl_nicon_v1', ROOMS);
const isSuite = (room: number) => room === SUITE_NUMBER;

// --- The plans ------------------------------------------------------------------------------------

type P = [number, number];
interface Layout {
  width: number;
  length: number;
  door: P;
  bed: { root: P; side: P; yaw: number; top: number; cover: number };
  tub: { at: P; stand: P; yaw: number };
  shower: { at: P; stand: P };
  toilet: { at: P; stand: P; yaw: number };
  basin: { at: P; stand: P };
  tv: { seat: P; front: P; yaw: number; at: [number, number, number]; turn: number; size: P };
  desk: { seat: P; front: P; yaw: number; tray: P; phone: P };
  minibar: { at: P; stand: P };
  wardrobe: { at: P; stand: P };
  window: { at: P; stand: P };
  /** The way the waiter comes in to the desk */
  path: P[];
  view: { x: number; y: number; z: number; w: number; h: number };
}

const DELUXE: Layout = {
  width: 13, length: 12, door: [0.2, 4.6],
  bed: { root: [-3.98, -2.6], side: [-4.3, -0.75], yaw: Math.PI / 2, top: 0.7, cover: 0x14532d },
  tub: { at: [-5.55, 3.6], stand: [-4.2, 3.6], yaw: Math.PI / 2 },
  shower: { at: [-5.5, 5.35], stand: [-4.2, 5.3] },
  toilet: { at: [-3.1, 2.15], stand: [-3.1, 3.2], yaw: 0 },
  basin: { at: [-4.4, 2.1], stand: [-4.4, 3.0] },
  tv: { seat: [2.2, -2.6], front: [3.0, -1.2], yaw: Math.PI / 2, at: [5.66, 1.3, -2.6], turn: -Math.PI / 2, size: [2.2, 1.24] },
  desk: { seat: [4.75, 2.4], front: [3.9, 2.4], yaw: Math.PI / 2, tray: [5.5, 2.4], phone: [5.6, 3.05] },
  minibar: { at: [5.9, 4.7], stand: [4.9, 4.7] },
  wardrobe: { at: [-1.85, 2.9], stand: [-0.7, 2.9] },
  window: { at: [0, -5.8], stand: [0, -4.8] },
  path: [[0.2, 4.6], [1.8, 1.2], [3.7, 1.6]],
  view: { x: 0, y: 1.7, z: -5.93, w: 11.4, h: 2.3 },
};

const PRESIDENTIAL: Layout = {
  width: 24, length: 17, door: [0, 6.6],
  bed: { root: [-9.18, -4.2], side: [-9.6, -2.2], yaw: Math.PI / 2, top: 0.7, cover: 0x7f1d1d },
  tub: { at: [-9.6, 5.1], stand: [-8.0, 5.1], yaw: Math.PI / 2 },
  shower: { at: [-11.1, 2.5], stand: [-9.9, 2.6] },
  toilet: { at: [-5.2, 2.2], stand: [-5.2, 3.2], yaw: 0 },
  basin: { at: [-7.4, 2.1], stand: [-7.4, 3.0] },
  tv: { seat: [-0.64, 1.7], front: [0.2, 0.6], yaw: Math.PI, at: [0, 1.7, -8.2], turn: 0, size: [3.2, 1.8] },
  desk: { seat: [9.6, 5.4], front: [8.6, 5.4], yaw: Math.PI / 2, tray: [10.4, 5.4], phone: [10.5, 6.1] },
  minibar: { at: [9.2, -6.6], stand: [9.2, -4.9] },
  wardrobe: { at: [-4.1, -2.0], stand: [-5.4, -2.0] },
  window: { at: [5.2, -8.2], stand: [5.2, -7.2] },
  path: [[0, 6.6], [4.2, 4.6], [8.4, 4.6]],
  view: { x: 0, y: 2.0, z: -8.43, w: 22.6, h: 2.9 },
};

const put = (parent: THREE.Object3D, piece: THREE.Object3D, x: number, z: number, yaw = 0, y = 0): void => {
  piece.position.set(x, y, z);
  piece.rotation.y = yaw;
  parent.add(piece);
};

/** Glass on a marble base: a bathroom's wall, seen over and through */
function screenWall(b: Builder, group: THREE.Group, x0: number, x1: number, z0: number, z1: number): void {
  const w = Math.max(0.12, x1 - x0);
  const d = Math.max(0.12, z1 - z0);
  const x = (x0 + x1) / 2;
  const z = (z0 + z1) / 2;
  b.box(0xe9e2d6, w, 1.0, d, x, 0, z).box(0xc8a24a, w + 0.02, 0.04, d + 0.02, x, 1.0, z, { solid: false });
  const glass = new THREE.Mesh(new THREE.BoxGeometry(w > d ? w : 0.03, 1.15, d > w ? d : 0.03), M.glass);
  glass.position.set(x, 1.62, z);
  glass.name = 'bathroom glass';
  group.add(glass);
}

function bathroom(b: Builder, group: THREE.Group, L: Layout): void {
  put(group, fineBathtub(), L.tub.at[0], L.tub.at[1], L.tub.yaw);
  b.occupy(L.tub.at[0] - 0.45, L.tub.at[0] + 0.45, L.tub.at[1] - 0.85, L.tub.at[1] + 0.85, 0.6);
  put(group, fineToilet(), L.toilet.at[0], L.toilet.at[1], L.toilet.yaw);
  b.occupy(L.toilet.at[0] - 0.25, L.toilet.at[0] + 0.25, L.toilet.at[1] - 0.35, L.toilet.at[1] + 0.3, 0.5);
  put(group, fineBasin(-0.3), L.basin.at[0], L.basin.at[1], 0);
  b.occupy(L.basin.at[0] - 0.35, L.basin.at[0] + 0.35, L.basin.at[1] - 0.3, L.basin.at[1] + 0.25, 0.9);
  // The shower: a tray, a riser with a wide head, a glass side
  const [sx, sz] = L.shower.at;
  b.shape(0xf8fafc, soft(1.2, 0.07, 1.1, 0.03, 2), sx, 0.035, sz);
  b.cylinder(0xd1d5db, 0.02, 2.1, sx - 0.5, 0.07, sz, { sides: 8, solid: false }).cylinder(0xd1d5db, 0.17, 0.03, sx - 0.2, 2.15, sz, { sides: 18, solid: false }).box(0xd1d5db, 0.4, 0.03, 0.03, sx - 0.33, 2.17, sz, { solid: false });
  const side = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.9, 0.03), M.glass);
  side.position.set(sx, 1.0, sz - 0.56);
  group.add(side);
  // Towels on a rail, and a mat
  b.box(0xc8a24a, 0.9, 0.03, 0.03, L.basin.at[0] + 1.0, 1.15, L.basin.at[1] - 0.25, { solid: false });
  b.shape(0xffffff, soft(0.5, 0.5, 0.06, 0.02, 2), L.basin.at[0] + 1.0, 0.92, L.basin.at[1] - 0.22);
  b.shape(0xe7e5e4, soft(0.9, 0.02, 0.6, 0.008, 1), L.tub.stand[0], 0.015, L.tub.stand[1]);
}

/** A bedside table with a drawer and a lamp */
function bedside(b: Builder, x: number, z: number, wood: number): void {
  b.shape(wood, soft(0.5, 0.5, 0.5, 0.03, 2), x, 0.27, z);
  b.box(0xc8a24a, 0.02, 0.02, 0.14, x + 0.26, 0.33, z, { solid: false });
  b.occupy(x - 0.25, x + 0.25, z - 0.25, z + 0.25, 0.55);
  b.cylinder(0xc8a24a, 0.09, 0.02, x, 0.52, z, { sides: 14, solid: false }).cylinder(0xc8a24a, 0.016, 0.26, x, 0.54, z, { sides: 8, solid: false });
  b.cylinder(0xfff1cf, 0.16, 0.2, x, 0.78, z, { sides: 18, topRadius: 0.11, glow: true, solid: false });
}

function curtains(b: Builder, L: Layout, colour: number): void {
  const { x, z, w, h, y } = L.view;
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) b.cylinder(i % 2 ? colour : new THREE.Color(colour).multiplyScalar(0.85).getHex(), 0.09, h + 0.35, x + s * (w / 2 - 0.15 - i * 0.14), y - h / 2 - 0.2, z + 0.16, { sides: 10, solid: false });
  b.box(0xc8a24a, w + 0.4, 0.05, 0.05, x, y + h / 2 + 0.16, z + 0.16, { solid: false });
  // Mullions between the panes
  for (let i = 1; i < 5; i++) b.box(0x2a2a2a, 0.05, h, 0.04, x - w / 2 + (i * w) / 5, y - h / 2, z + 0.04, { solid: false });
}

function buildDeluxe(b: Builder, group: THREE.Group): void {
  const L = DELUXE;
  const wood = 0x4a2f1c;
  // The bedroom: the bed against the left wall on its rug, a padded panel behind it, lamps either side
  b.shape(0xc9b48e, soft(4.6, 0.02, 4.8, 0.008, 1), -3.9, 0.012, -2.6);
  put(group, fineBed(2.1, L.bed.cover, 0xc8a24a, wood), -4.85, -2.6, Math.PI / 2);
  b.occupy(-6.1, -3.65, -3.7, -1.5, 0.8);
  for (let i = 0; i < 6; i++) b.shape(0x1f5c3a, soft(0.08, 1.3, 0.72, 0.03, 2), -6.42, 1.0, -4.65 + i * 0.82);
  bedside(b, -5.95, -4.15, wood);
  bedside(b, -5.95, -1.05, wood);
  // The lounge: a sofa and an armchair round a low table, the television on its wall
  b.shape(0x24523a, soft(4.2, 0.02, 3.8, 0.008, 1), 3.6, 0.012, -2.5);
  loungeSofa(b, 2.1, -2.6, 3, Math.PI / 2, 0x1f3d2e, 0x2f6b4c);
  loungeSofa(b, 4.0, -4.75, 1, 0, 0xc8a24a, 0xe3c987);
  coffeeTable(b, 3.8, -2.6, 0.7, 1.3, wood);
  b.shape(0xf97316, soft(0.18, 0.12, 0.18, 0.06, 2), 3.8, 0.48, -2.9).cylinder(0x15803d, 0.05, 0.22, 3.8, 0.42, -2.2, { sides: 8, solid: false });
  b.shape(wood, soft(0.55, 0.5, 2.6, 0.02, 2), 5.72, 0.28, -2.6);
  b.occupy(5.4, 6.4, -3.9, -1.3, 0.55);
  b.shape(0x0a0a0a, soft(0.06, 1.36, 2.36, 0.02, 2), 5.7, 1.3, -2.6).box(0x1c1917, 0.12, 0.16, 0.6, 5.7, 0.5, -2.6, { solid: false });
  // The desk, its chair and the telephone; the minibar; the wardrobe by the door
  b.shape(wood, soft(0.8, 0.05, 1.8, 0.02, 2), 5.75, 0.735, 2.4);
  for (const z of [1.6, 3.2]) b.box(0x2d1c10, 0.7, 0.71, 0.05, 5.75, 0, z, { solid: false });
  b.occupy(5.35, 6.2, 1.5, 3.3, 0.78);
  officeChair(b, 4.75, 2.4, Math.PI / 2, 0x3b2416);
  b.shape(0x1c1917, soft(0.2, 0.07, 0.24, 0.02, 2), 5.6, 0.79, 3.05).box(0xf8fafc, 0.24, 0.01, 0.32, 5.65, 0.76, 1.85, { solid: false });
  b.cylinder(0xc8a24a, 0.07, 0.02, 6.0, 0.76, 2.4, { sides: 12, solid: false }).cylinder(0xfff1cf, 0.12, 0.16, 6.0, 1.0, 2.4, { sides: 14, topRadius: 0.08, glow: true, solid: false }).cylinder(0xc8a24a, 0.012, 0.24, 6.0, 0.77, 2.4, { sides: 6, solid: false });
  const fridge = fineFridge();
  fridge.scale.setScalar(0.56);
  put(group, fridge, 6.0, 4.7, -Math.PI / 2);
  b.occupy(5.6, 6.4, 4.3, 5.1, 1.0);
  put(group, fineWardrobe(), -1.9, 2.9, Math.PI / 2);
  b.occupy(-2.2, -1.55, 2.0, 3.8, 2.2);
  // The bathroom behind marble and glass
  b.shape(0x8fa7b1, soft(4.2, 0.02, 4.4, 0.006, 1), -4.3, 0.012, 3.8);
  screenWall(b, group, -6.4, -2.25, 1.58, 1.7);
  screenWall(b, group, -2.3, -2.18, 1.6, 3.95);
  screenWall(b, group, -2.3, -2.18, 5.15, 5.95);
  bathroom(b, group, L);
  // A luggage stand, a plant, the light by the window
  b.shape(0x5b3a1e, soft(0.9, 0.06, 0.5, 0.02, 2), 2.6, 0.45, 5.0).shape(0x1e3a8a, soft(0.72, 0.5, 0.36, 0.06, 3), 2.6, 0.74, 5.0);
  for (const [x, z] of [[2.2, 4.8], [3.0, 4.8], [2.2, 5.2], [3.0, 5.2]]) b.cylinder(0x5b3a1e, 0.02, 0.43, x, 0, z, { sides: 6, solid: false });
  b.occupy(2.1, 3.1, 4.7, 5.3, 0.8);
  pottedPlant(b, 6.0, -5.3, 0x1f2937);
  put(group, fineLamp(), -1.6, -5.2);
  curtains(b, L, 0x14532d);
}

function buildSuite(b: Builder, group: THREE.Group): void {
  const L = PRESIDENTIAL;
  const wood = 0x3b2416;
  // The drawing room in the middle: sofas across from each other, armchairs, a marble table, the big rug
  b.shape(0x7f1d1d, soft(7.4, 0.02, 5.6, 0.008, 1), 0, 0.012, -0.4);
  b.shape(0xc8a24a, soft(7.0, 0.022, 5.2, 0.008, 1), 0, 0.013, -0.4).shape(0x8f2a2a, soft(6.7, 0.024, 4.9, 0.008, 1), 0, 0.014, -0.4);
  put(group, fineSofa(3, 0xf1e7d3, 0xfff8e7, wood), 0, 1.75, Math.PI);
  b.occupy(-1.4, 1.4, 1.3, 2.25, 0.6);
  put(group, fineSofa(1, 0x7f1d1d, 0xb45309, wood), -2.9, -0.4, Math.PI / 2);
  b.occupy(-3.4, -2.4, -1.0, 0.2, 0.6);
  put(group, fineSofa(1, 0x7f1d1d, 0xb45309, wood), 2.9, -0.4, -Math.PI / 2);
  b.occupy(2.4, 3.4, -1.0, 0.2, 0.6);
  coffeeTable(b, 0, -0.4, 2.2, 1.1, wood);
  b.cylinder(0xc8a24a, 0.16, 0.05, 0, 0.42, -0.4, { sides: 18, solid: false }).dome(0xdb2777, 0.2, 0, 0.47, -0.4);
  // The television over a long console, between the windows
  b.shape(wood, soft(4.2, 0.5, 0.5, 0.02, 2), 0, 0.28, -7.9);
  b.occupy(-2.1, 2.1, -8.2, -7.6, 0.55);
  b.shape(0x0a0a0a, soft(3.36, 1.94, 0.07, 0.02, 2), 0, 1.7, -8.28);
  // Dining for six under its own rug
  b.shape(0x1e293b, soft(4.4, 0.02, 4.0, 0.008, 1), 7.6, 0.012, 0.4);
  put(group, fineDining(6, 0x5b3a1e, 0x7f1d1d), 7.6, 0.4, 0);
  b.occupy(7.05, 8.15, -0.7, 1.5, 0.78);
  for (const z of [-0.2, 1.0]) b.cylinder(0xf8fafc, 0.13, 0.015, 7.35, 0.78, z, { sides: 16, solid: false }).cylinder(0xf8fafc, 0.13, 0.015, 7.85, 0.78, z, { sides: 16, solid: false });
  b.cylinder(0xc8a24a, 0.05, 0.3, 7.6, 0.78, 0.4, { sides: 10, solid: false }).dome(0xfacc15, 0.14, 7.6, 1.08, 0.4);
  // The bar: a counter, stools in front of it, bottles on lit shelves behind
  b.shape(0x1c1917, soft(4.4, 1.0, 0.7, 0.04, 2), 9.2, 0.55, -5.9).shape(0xc8a24a, soft(4.5, 0.06, 0.82, 0.02, 2), 9.2, 1.08, -5.9);
  b.occupy(7.0, 11.4, -6.25, -5.55, 1.1);
  for (let r = 0; r < 3; r++) {
    b.box(0x5b3a1e, 4.2, 0.05, 0.3, 9.2, 0.9 + r * 0.45, -8.15, { solid: false }).box(0xfff1cf, 4.2, 0.02, 0.02, 9.2, 0.88 + r * 0.45, -8.0, { glow: true, solid: false });
    for (let i = 0; i < 15; i++) b.cylinder([0x166534, 0x7f1d1d, 0xfacc15, 0xe0f2fe, 0x78350f][(i + r) % 5], 0.04, 0.26, 7.3 + i * 0.27, 0.95 + r * 0.45, -8.15, { sides: 8, solid: false }).cylinder(0x1c1917, 0.015, 0.1, 7.3 + i * 0.27, 1.2 + r * 0.45, -8.15, { sides: 6, solid: false });
  }
  for (let i = 0; i < 3; i++) {
    b.cylinder(0xc8a24a, 0.2, 0.02, 8.1 + i * 1.1, 0, -5.0, { sides: 16, solid: false }).cylinder(0xc8a24a, 0.03, 0.68, 8.1 + i * 1.1, 0.02, -5.0, { sides: 8, solid: false });
    b.shape(0x7f1d1d, soft(0.38, 0.08, 0.38, 0.035, 2), 8.1 + i * 1.1, 0.73, -5.0);
  }
  // The study: a partner's desk, a leather chair, shelves of books
  b.shape(wood, soft(1.0, 0.06, 2.2, 0.02, 2), 10.6, 0.75, 5.4);
  for (const z of [4.55, 6.25]) b.shape(0x2d1c10, soft(0.9, 0.7, 0.4, 0.02, 2), 10.6, 0.36, z);
  b.occupy(10.1, 11.1, 4.3, 6.5, 0.8);
  officeChair(b, 9.6, 5.4, Math.PI / 2, 0x3b2416);
  b.shape(0x1c1917, soft(0.22, 0.07, 0.24, 0.02, 2), 10.5, 0.81, 6.1).box(0xf8fafc, 0.3, 0.01, 0.4, 10.6, 0.79, 4.9, { solid: false });
  for (let r = 0; r < 4; r++) {
    b.box(wood, 0.3, 0.04, 2.6, 11.75, 0.4 + r * 0.5, 2.6, { solid: false });
    for (let i = 0; i < 22; i++) b.box([0x7f1d1d, 0x1e3a8a, 0x14532d, 0xc8a24a, 0x44403c][(i * 3 + r) % 5], 0.2, 0.28 + ((i * 7) % 4) * 0.03, 0.08, 11.75, 0.44 + r * 0.5, 1.4 + i * 0.112, { solid: false });
  }
  b.occupy(11.55, 11.95, 1.2, 4.0, 2.2);
  // The master bedroom, through its own doorway
  b.box(0xf3ede4, 0.14, 2.6, 4.6, -3.7, 0, -6.1).box(0xf3ede4, 0.14, 2.6, 1.6, -3.7, 0, -0.9);
  b.box(0xf3ede4, 8.1, 2.6, 0.14, -7.85, 0, -0.1);
  for (const [z, l] of [[-6.1, 4.6], [-0.9, 1.6]] as const) b.box(0xc8a24a, 0.18, 0.05, l, -3.7, 2.6, z, { solid: false });
  b.box(0xc8a24a, 8.1, 0.05, 0.18, -7.85, 2.6, -0.1, { solid: false });
  b.shape(0xc9b48e, soft(5.4, 0.02, 5.4, 0.008, 1), -9.0, 0.012, -4.2);
  put(group, fineBed(2.1, L.bed.cover, 0xc8a24a, wood), -10.05, -4.2, Math.PI / 2);
  b.occupy(-11.3, -8.85, -5.3, -3.1, 0.8);
  for (let i = 0; i < 7; i++) b.shape(0x8f2a2a, soft(0.08, 1.5, 0.74, 0.03, 2), -11.9, 1.1, -6.7 + i * 0.83);
  bedside(b, -11.3, -5.75, wood);
  bedside(b, -11.3, -2.65, wood);
  put(group, fineWardrobe(), -4.1, -2.0, -Math.PI / 2);
  b.occupy(-4.45, -3.8, -2.9, -1.1, 2.2);
  loungeSofa(b, -6.4, -7.2, 2, 0, 0xc8a24a, 0xe3c987);
  // The bathroom
  b.shape(0x8fa7b1, soft(8.1, 0.02, 8.2, 0.006, 1), -7.9, 0.012, 4.2);
  screenWall(b, group, -11.8, -3.7, 0.02, 0.14);
  screenWall(b, group, -3.78, -3.66, 0.1, 3.1);
  screenWall(b, group, -3.78, -3.66, 4.6, 8.2);
  bathroom(b, group, L);
  // Plants, lamps, curtains
  for (const [x, z] of [[-2.9, 5.6], [5.0, -7.4], [4.2, 7.2], [-4.6, -7.5]] as const) pottedPlant(b, x, z, 0xc8a24a);
  put(group, fineLamp(), 3.9, 2.2);
  put(group, fineLamp(), -2.9, 2.4);
  b.shape(0x5b3a1e, soft(1.8, 0.06, 0.45, 0.02, 2), 3.0, 0.8, 7.6).box(0x2d1c10, 1.6, 0.78, 0.36, 3.0, 0, 7.6).dome(0xf472b6, 0.22, 3.0, 1.1, 7.6).cylinder(0xf8fafc, 0.1, 0.28, 3.0, 0.83, 7.6, { sides: 12, solid: false });
  curtains(b, L, 0x7f1d1d);
}

function buildFloor(b: Builder): void {
  b.shape(0x14532d, soft(3.0, 0.02, 27, 0.008, 1), 0, 0.012, 0);
  for (const s of [-1, 1]) b.box(0xc8a24a, 0.07, 0.024, 27, s * 1.4, 0.012, 0, { solid: false });
  for (const z of [9.4, 3.4, -2.6, -8.6]) for (const s of [-1, 1]) {
    b.box(0xc8a24a, 0.06, 0.4, 0.14, s * 3.92, 1.75, z, { solid: false }).cylinder(0xfff1cf, 0.1, 0.22, s * 3.82, 1.95, z, { sides: 12, topRadius: 0.07, glow: true, solid: false });
  }
  // Consoles with flowers, pictures, the housekeeping trolley
  for (const [x, z] of [[-3.6, -11.4], [3.6, 11.2]] as const) {
    b.shape(0x3b2416, soft(0.5, 0.05, 1.4, 0.02, 2), x, 0.8, z).box(0x2d1c10, 0.4, 0.78, 1.2, x, 0, z);
    b.cylinder(0xf8fafc, 0.1, 0.3, x, 0.83, z, { sides: 12, solid: false }).dome(0xdb2777, 0.24, x, 1.13, z);
  }
  for (const [x, z, c] of [[-3.95, 6.4, 0x7f1d1d], [3.95, 6.4, 0x1e3a8a], [-3.95, -5.6, 0xb45309], [3.95, -5.6, 0x166534]] as const) b.box(0xc8a24a, 0.03, 0.9, 1.3, x, 1.35, z, { solid: false }).box(c, 0.04, 0.76, 1.14, x, 1.42, z, { solid: false }).box(0xfde68a, 0.05, 0.24, 0.5, x, 1.6, z, { solid: false });
  b.shape(0xe5e7eb, soft(0.7, 0.9, 1.3, 0.04, 2), 2.7, 0.55, -11.2).shape(0xffffff, soft(0.6, 0.3, 1.1, 0.06, 2), 2.7, 1.14, -11.2);
  for (const [x, z] of [[2.45, -10.7], [2.95, -10.7], [2.45, -11.7], [2.95, -11.7]]) b.cylinder(0x1f2937, 0.06, 0.1, x, 0, z, { sides: 10, solid: false });
  b.occupy(2.3, 3.1, -11.9, -10.5, 1.2);
  pottedPlant(b, -3.3, 12.6, 0xc8a24a);
}

// The pool deck: 26 by 22, the pool in its middle
const POOL = { minX: -6.5, maxX: 6.5, minZ: -5.5, maxZ: 2.5, bar: [9.5, 5.2] as P };
const LOUNGERS: P[] = [[-9.6, -4.6], [-9.6, -2.2], [-9.6, 0.2], [-9.6, 2.6], [9.6, -5.2], [9.6, -2.8], [9.6, -0.4]];
const POOL_TABLES: P[] = [[-4.5, 6.6], [4.2, 7.4]];

function buildPool(b: Builder, group: THREE.Group): void {
  // The basin is sunk: its rim, its steps, the water a metre down to the tiles
  const { minX, maxX, minZ, maxZ } = POOL;
  const cx = (minX + maxX) / 2;
  const cz = (minZ + maxZ) / 2;
  const w = maxX - minX;
  const d = maxZ - minZ;
  for (const [x, z, sx, sz] of [[cx, minZ - 0.25, w + 1, 0.5], [cx, maxZ + 0.25, w + 1, 0.5], [minX - 0.25, cz, 0.5, d], [maxX + 0.25, cz, 0.5, d]] as const) b.shape(0xe7e0d3, soft(sx, 0.16, sz, 0.05, 2), x, 0.08, z);
  for (let i = 0; i < 9; i++) b.box(i % 2 ? 0x1d4ed8 : 0x0ea5e9, 0.5, 0.02, d - 0.2, minX + 0.9 + i * 1.45, 0.02, cz, { solid: false });
  const water = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial({ color: 0x22b8e6, transparent: true, opacity: 0.72, roughness: 0.08, metalness: 0.1, depthWrite: false }));
  water.rotation.x = -Math.PI / 2;
  water.position.set(cx, 0.12, cz);
  water.name = 'pool water';
  group.add(water);
  for (const s of [-0.4, 0.4]) b.cylinder(0xd1d5db, 0.025, 0.9, maxX - 0.2, 0.1, cz + s, { sides: 8, solid: false }).box(0xd1d5db, 0.5, 0.04, 0.04, maxX + 0.05, 1.0, cz + s, { solid: false });
  // Loungers with cushions, umbrellas between them
  for (const [x, z] of LOUNGERS) {
    const away = x < 0 ? 1 : -1;
    b.shape(0x78512f, soft(1.95, 0.08, 0.7, 0.02, 2), x, 0.3, z).shape(0xffffff, soft(1.4, 0.1, 0.64, 0.04, 2), x + away * 0.25, 0.39, z);
    b.shape(0xffffff, soft(0.7, 0.1, 0.64, 0.04, 2), x - away * 0.68, 0.55, z, { roll: away * -0.6 });
    for (const lx of [-0.8, 0.8]) for (const lz of [-0.27, 0.27]) b.cylinder(0x5b3a1e, 0.03, 0.27, x + lx, 0, z + lz, { sides: 6, solid: false });
    b.occupy(x - 1, x + 1, z - 0.37, z + 0.37, 0.4);
  }
  for (const [x, z] of [[-9.6, -3.4], [-9.6, 1.4], [9.6, -4.0]] as const) {
    b.cylinder(0x78512f, 0.035, 2.3, x, 0, z, { sides: 8 });
    b.cone(0x14532d, 1.35, 0.5, x, 2.3, z, 10);
    b.shape(0x78512f, soft(0.45, 0.04, 0.45, 0.02, 2), x, 0.45, z);
  }
  // The pool bar under its thatch, and tables
  const [bx, bz] = POOL.bar;
  b.shape(0x5b3a1e, soft(3.4, 1.02, 0.7, 0.04, 2), bx, 0.55, bz).shape(0xc8a24a, soft(3.6, 0.06, 0.85, 0.02, 2), bx, 1.09, bz);
  b.occupy(bx - 1.7, bx + 1.7, bz - 0.36, bz + 0.36, 1.1);
  for (const [px, pz] of [[-1.8, -1.6], [1.8, -1.6], [-1.8, 0.8], [1.8, 0.8]]) b.cylinder(0x78512f, 0.07, 2.5, bx + px, 0, bz + pz, { sides: 8 });
  b.cone(0xb08d57, 3.2, 1.3, bx, 2.5, bz - 0.4, 12);
  for (let i = 0; i < 8; i++) b.cylinder([0xfacc15, 0x166534, 0x7f1d1d, 0xe0f2fe][i % 4], 0.045, 0.28, bx - 1.2 + i * 0.34, 1.12, bz - 0.2, { sides: 8, solid: false });
  for (const [x, z] of POOL_TABLES) {
    b.cylinder(0xf8fafc, 0.5, 0.04, x, 0.7, z, { sides: 22, solid: false }).cylinder(0x94a3b8, 0.04, 0.7, x, 0, z, { sides: 8 });
    b.occupy(x - 0.5, x + 0.5, z - 0.5, z + 0.5, 0.75);
    for (const s of [-1, 1]) plasticChair(b, x + s * 0.88, z, s < 0 ? Math.PI / 2 : -Math.PI / 2, 0xf8fafc);
  }
  // Palms, hedges, the hotel's towers behind
  for (const [x, z] of [[-11.8, -8.8], [-4, -9.4], [4, -9.4], [11.8, -8.8], [-11.8, 6.5], [12, 1.8]] as const) {
    b.cylinder(0x8a6a44, 0.16, 4.2, x, 0, z, { sides: 8, topRadius: 0.11 });
    for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; b.shape(i % 2 ? 0x2f8a3a : 0x1f6b2c, soft(1.9, 0.05, 0.34, 0.02, 1), x + Math.sin(a + Math.PI / 2) * 0.85, 4.1, z + Math.cos(a + Math.PI / 2) * 0.85, { yaw: a, roll: -0.35 }); }
  }
  for (let x = -12; x <= 12; x += 1.6) b.shape(0x2f7d3a, soft(1.5, 0.9, 0.7, 0.2, 2), x, 0.45, -10.4);
  b.occupy(-13, 13, -10.8, -10.0, 0.9);
  for (const z of [-8, -6, -4, -2, 0, 2, 4, 6]) for (const s of [-1, 1]) b.shape(0x2f7d3a, soft(0.7, 0.9, 1.9, 0.2, 2), s * 12.6, 0.45, z);
}

// --- Alive -----------------------------------------------------------------------------------------

const rooms = placeRooms;
let arriving: number | null = null;
/** For the tests */
export const NiconState: { lobby?: NiconLobby; floor?: NiconFloor; deluxe?: NiconRoom; suite?: NiconRoom } = {};

const LOBBY_LIFT = { at: [-14.72, -4.0] as P, stand: [-13.3, -4.0] as P, facing: Math.PI / 2 };
const FLOOR_LIFT = { at: [-3.94, 11.0] as P, stand: [-2.8, 11.0] as P, facing: Math.PI / 2 };
const DOORS: Array<{ room: number; x: number; z: number }> = [
  { room: 801, x: -3.95, z: 5 }, { room: 802, x: 3.95, z: 5 }, { room: 803, x: -3.95, z: -1 }, { room: 804, x: 3.95, z: -1 }, { room: 805, x: -3.95, z: -7 }, { room: 806, x: 3.95, z: -7 },
  { room: SUITE_NUMBER, x: 0, z: -13.45 },
];
const doorOf = (room: number) => DOORS.find((d) => d.room === room) ?? DOORS[0];
const frontOf = (d: { x: number; z: number }): P => (d.x === 0 ? [0, d.z + 1.2] : [d.x < 0 ? -2.8 : 2.8, d.z]);
const facingOut = (d: { x: number }): number => (d.x === 0 ? 0 : d.x < 0 ? Math.PI / 2 : -Math.PI / 2);

class NiconLobby {
  private readonly room: PlaceInterior;
  private readonly lift: LiftDoors;

  constructor(room: PlaceInterior) {
    this.room = room;
    this.lift = new LiftDoors(room.group, LOBBY_LIFT.at[0], LOBBY_LIFT.at[1], LOBBY_LIFT.facing, 'Rooms · Suites');
    room.ticks.push((delta) => this.lift.tick(delta));
    room.addCard({
      id: `place_${NICON.lobby}_checkin`, name: '🛎️ Reception', description: 'Rooms by the night, a key card to your own room.', at: [-6.5, -7.6], stand: [-6.5, -6.3],
      label: () => {
        const s = niconStay.current();
        return s ? `🛎️ Reception · your room is ${s.room}` : `🛎️ Check in · rooms from ${naira(NICON_NIGHT)}`;
      },
      run: (host) => this.desk(host),
    });
    room.addCard({
      id: `place_${NICON.lobby}_lift`, name: '🔼 Lifts', description: 'Up to the rooms, with a key card.', at: [LOBBY_LIFT.at[0] + 0.4, LOBBY_LIFT.at[1]], stand: LOBBY_LIFT.stand,
      label: () => (niconStay.current() ? `🔼 Up to ${isSuite(niconStay.current()!.room) ? 'the presidential suite' : `room ${niconStay.current()!.room}`}` : '🔼 Lifts (guests with a key card)'),
      run: (host) => this.up(host),
    });
    room.addCard({
      id: `place_${NICON.lobby}_pool`, name: '🏊 The pool deck', description: 'Through the garden door: the pool, loungers, the pool bar.', at: [-14.6, 5.0], stand: [-13.4, 5.0],
      label: () => '🏊 Out to the pool',
      run: (host) => this.toPool(host),
    });
    // The garden door, glass in gold
    const door = new THREE.Group();
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.7, 2.3), new THREE.MeshStandardMaterial({ color: 0xc8a24a, metalness: 0.8, roughness: 0.3 }));
    frame.position.set(-14.93, 1.35, 5.0);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(0.04, 2.45, 2.05), new THREE.MeshStandardMaterial({ color: 0x8fd3e8, emissive: 0x2a7fa0, emissiveIntensity: 0.35, roughness: 0.1 }));
    glass.position.set(-14.85, 1.3, 5.0);
    const sign = signBoard(['POOL · GARDEN'], 2.0, 0.36, '#1c1917', '#e5c46b');
    sign.position.set(-14.84, 2.95, 5.0);
    sign.rotation.y = Math.PI / 2;
    door.add(frame, glass, sign);
    room.group.add(door);
  }

  private receptionist(): Actor | null {
    return this.room.npcs.find((n) => n.actor.name === 'Adaora')?.actor ?? this.room.npcs[0]?.actor ?? null;
  }

  public desk(host: PlaceHost): void {
    const s = niconStay.current();
    const lapsed = niconStay.lapsed();
    const choices: Array<{ label: string; note?: string; pick: () => void }> = [];
    if (s) {
      const night = isSuite(s.room) ? NICON_SUITE_NIGHT : NICON_NIGHT;
      choices.push({ label: 'Stay another night', note: naira(night), pick: () => this.book(host, 1, night, isSuite(s.room)) });
      choices.push({ label: 'Check out', note: 'Hand the key card back', pick: () => this.checkOut(host) });
    } else {
      choices.push({ label: 'A deluxe room, tonight', note: naira(NICON_NIGHT), pick: () => this.book(host, 1, NICON_NIGHT, false) });
      choices.push({ label: 'A deluxe room, three nights', note: naira(NICON_NIGHT * 3), pick: () => this.book(host, 3, NICON_NIGHT * 3, false) });
      choices.push({ label: 'A deluxe room, a week', note: `${naira(NICON_NIGHT * 6)} · the seventh night free`, pick: () => this.book(host, 7, NICON_NIGHT * 6, false) });
      choices.push({ label: 'The presidential suite, tonight', note: `${naira(NICON_SUITE_NIGHT)} · a butler, a bar, the top floor`, pick: () => this.book(host, 1, NICON_SUITE_NIGHT, true) });
      if (lapsed) choices.push({ label: 'Hand back the old key card', note: `Room ${lapsed.room}`, pick: () => this.checkOut(host) });
    }
    if (!s) choices.push({ label: 'A day pass to the pool', note: naira(POOL_PASS), pick: () => this.poolPass(host) });
    choices.push({ label: 'Not now', pick: () => undefined });
    host.ask({
      who: 'Adaora', role: 'Front desk · Nicon Hotel',
      text: s ? `Welcome back. ${isSuite(s.room) ? 'The presidential suite' : `Room ${s.room}`} is yours until ${niconStay.until(s)}.` : 'Welcome to Nicon Hotel! Checking in? The deluxe rooms look over the lagoon; the presidential suite has the whole end of the top floor.',
      choices,
    });
  }

  private book(host: PlaceHost, nights: number, price: number, suite: boolean): void {
    const extending = !!niconStay.current();
    const desk = this.receptionist();
    const result = host.director.perform([
      { id: 'at the front desk', actor: host.actor, point: this.room.at(-6.5, -6.3), target: this.room.at(-6.5, -7.6), animation: { arms: 'talk' }, seconds: 1.6, ifStuck: 'snap' },
      {
        id: extending ? 'another night' : 'check in', actor: host.actor, animation: { arms: 'reach' }, seconds: 1.3, effectAt: 0.55,
        effect: () => {
          if (!host.backend.pay(price, `Nicon Hotel: ${suite ? 'presidential suite' : 'deluxe room'}, ${nights === 1 ? 'a night' : `${nights} nights`}`, 'SHOP_PURCHASE')) {
            host.say(`That is ${naira(price)}. You do not have enough.`, 'warning');
            return false;
          }
          const s = extending ? niconStay.extend(nights, price)! : niconStay.checkIn(nights, price, suite ? SUITE_NUMBER : undefined);
          const what = isSuite(s.room) ? 'the presidential suite' : `room ${s.room}`;
          host.backend.removeItem(KEY);
          host.backend.addItem({ id: KEY, name: isSuite(s.room) ? 'Presidential suite key card' : `Nicon room ${s.room} key card`, icon: '💳', price: 0, category: 'key', usable: false, description: `Nicon Hotel, ${what}. Until ${niconStay.until(s)}.` });
          desk?.say(extending ? `Done. ${what} until ${niconStay.until(s)}.` : `Here is your key to ${what}. The lifts are on your left.`, 3.5);
          host.say(`🛎️ ${extending ? 'Another night in' : 'Checked in to'} ${what}, until ${niconStay.until(s)}. ${extending ? '' : 'Take the lift up: your key card is in your bag.'}`, 'success');
          return true;
        },
      },
    ]);
    if (!result.ok && result.reason) host.say(result.reason, 'info');
  }

  private checkOut(host: PlaceHost): void {
    const desk = this.receptionist();
    host.director.perform({
      id: 'check out', actor: host.actor, point: this.room.at(-6.5, -6.3), target: this.room.at(-6.5, -7.6), animation: { arms: 'reach' }, seconds: 1.2, effectAt: 0.5, ifStuck: 'snap',
      effect: () => {
        niconStay.checkOut();
        host.backend.removeItem(KEY);
        desk?.say('Thank you for staying with us. Safe journey!', 3);
        host.say('🛎️ Checked out. The key card is handed back.', 'success');
        return true;
      },
    });
  }

  private poolPass(host: PlaceHost): void {
    host.director.perform({
      id: 'pool pass', actor: host.actor, point: this.room.at(-6.5, -6.3), target: this.room.at(-6.5, -7.6), animation: { arms: 'reach' }, seconds: 1.3, effectAt: 0.55, ifStuck: 'snap',
      effect: () => {
        if (!host.backend.pay(POOL_PASS, 'Nicon Hotel: pool day pass', 'SHOP_PURCHASE')) {
          host.say(`That is ${naira(POOL_PASS)}. You do not have enough.`, 'warning');
          return false;
        }
        host.backend.removeItem(PASS);
        host.backend.addItem({ id: PASS, name: 'Nicon pool day pass', icon: '🏊', price: 0, category: 'document', usable: false, description: `The pool deck at Nicon Hotel, today (day ${EventClock.now().day}).` });
        host.say('🏊 Your wristband is on. The pool is through the garden door on the left.', 'success');
        return true;
      },
    });
  }

  private toPool(host: PlaceHost): void {
    const today = `day ${EventClock.now().day})`;
    const pass = host.backend.getData().inventory.find((i) => i.id === PASS);
    if (!niconStay.current() && !(pass?.description ?? '').includes(today)) {
      host.say(pass ? 'Your day pass was for another day. Reception has new ones.' : `The pool is for guests, or with a day pass (${naira(POOL_PASS)} at reception).`, 'info');
      return;
    }
    host.director.perform({
      id: 'out to the pool', actor: host.actor, point: this.room.at(-13.4, 5.0), target: this.room.at(-14.9, 5.0), animation: { arms: 'reach' }, seconds: 0.8, effectAt: 0.8, ifStuck: 'snap',
      effect: () => {
        const pool = rooms.get(NICON.pool);
        if (pool) window.setTimeout(() => host.ride(pool.def.id, pool.at(0, 8.4), Math.PI), 60);
        return true;
      },
    });
  }

  private up(host: PlaceHost): void {
    if (!niconStay.current()) {
      host.say(niconStay.lapsed() ? 'The reader beeps red: your stay has ended. See the front desk.' : 'The lift needs a room key card. Check in at the front desk.', 'info');
      return;
    }
    if (host.director.interrupt(host.actor) === 'locked') return;
    const actor = host.actor;
    const ride = new Sequence('lift up to the rooms', [actor]).locked().add(
      steps.walk(actor, this.room.at(LOBBY_LIFT.stand[0], LOBBY_LIFT.stand[1]), { speed: 2.8, ifStuck: 'snap' }),
      steps.face(actor, this.room.at(LOBBY_LIFT.at[0], LOBBY_LIFT.at[1])),
      steps.animate(actor, { arms: 'reach' }, 0.8, [{ at: 0.6, run: () => this.lift.set(true) }]),
      steps.wait(0.6),
      steps.slide(actor, this.room.at(LOBBY_LIFT.at[0] + 0.45, LOBBY_LIFT.at[1]), 0.7, { legs: 'walk', arms: 'swing' }),
      steps.call('doors close', () => { this.lift.set(false); }),
      steps.wait(0.5),
    );
    ride.onEnd((reason) => {
      if (reason !== 'done') { this.lift.set(false); return; }
      const floor = rooms.get(NICON.floor);
      if (floor) host.ride(floor.def.id, floor.at(FLOOR_LIFT.stand[0], FLOOR_LIFT.stand[1]), FLOOR_LIFT.facing);
    });
    host.director.run(ride);
  }
}

class NiconFloor {
  private readonly room: PlaceInterior;
  private readonly lift: LiftDoors;
  public readonly doors = new Map<number, SwingDoor>();

  constructor(room: PlaceInterior) {
    this.room = room;
    this.lift = new LiftDoors(room.group, FLOOR_LIFT.at[0], FLOOR_LIFT.at[1], FLOOR_LIFT.facing, 'Lobby');
    for (const d of DOORS) this.doors.set(d.room, new SwingDoor(room.group, d.x, d.z, facingOut(d), d.room));
    room.ticks.push((delta) => { this.lift.tick(delta); for (const door of this.doors.values()) door.tick(delta); });
    for (const d of DOORS) {
      const name = isSuite(d.room) ? 'The presidential suite' : `Room ${d.room}`;
      room.addCard({
        id: `place_${NICON.floor}_room${d.room}`, name: `🚪 ${name}`, description: 'A guest room.', at: [d.x === 0 ? 0 : d.x + (d.x < 0 ? 0.4 : -0.4), d.x === 0 ? d.z + 0.4 : d.z], stand: frontOf(d),
        label: () => {
          if (niconStay.current()?.room === d.room) return `🔑 ${name}: open it with your key card`;
          if (niconStay.lapsed()?.room === d.room) return `🔒 ${name}: your stay has ended`;
          return `🔒 ${name}: knock`;
        },
        run: (host) => this.door(host, d.room),
      });
    }
    room.addCard({ id: `place_${NICON.floor}_lift`, name: '🔽 Lift', description: 'Down to the lobby.', at: [FLOOR_LIFT.at[0] + 0.4, FLOOR_LIFT.at[1]], stand: FLOOR_LIFT.stand, label: () => '🔽 Lift down to the lobby', run: (host) => this.down(host) });
    room.leadsTo = () => {
      const lobby = rooms.get(NICON.lobby);
      return lobby ? { id: lobby.def.id, spawnAt: lobby.at(LOBBY_LIFT.stand[0] + 0.6, LOBBY_LIFT.stand[1] + 1.4), spawnYaw: Math.PI / 2 } : null;
    };
  }

  private door(host: PlaceHost, number: number): void {
    const s = niconStay.current();
    const d = doorOf(number);
    const [sx, sz] = frontOf(d);
    const door = this.doors.get(number)!;
    if (s?.room !== number) {
      const mine = niconStay.lapsed()?.room === number;
      host.director.perform({
        id: mine ? 'key card refused' : 'knock on a door', actor: host.actor, point: this.room.at(sx, sz), target: this.room.at(d.x, d.z), animation: { arms: 'reach' }, seconds: 1.4, effectAt: 0.7, ifStuck: 'snap',
        effect: () => {
          if (mine) host.say('The lock blinks red. Your stay has ended: see the front desk to stay on.', 'warning');
          else host.say(['*Knock knock* … no answer.', '"Who is it? I did not order anything o!"', '"Do not disturb, please!"', '*Knock knock* … music inside, and nobody comes.'][number % 4], 'info');
          return true;
        },
      });
      return;
    }
    if (host.director.interrupt(host.actor) === 'locked') return;
    const actor = host.actor;
    const inside: P = d.x === 0 ? [0, d.z + 0.2] : [d.x + (d.x < 0 ? -0.2 : 0.2), d.z];
    const open = new Sequence('open my room', [actor]).locked().add(
      steps.walk(actor, this.room.at(sx, sz), { speed: 2.8, ifStuck: 'snap' }),
      steps.face(actor, this.room.at(d.x, d.z)),
      steps.animate(actor, { arms: 'reach' }, 0.9, [{ at: 0.6, run: () => door.open() }]),
      steps.until('door open', () => door.isOpen, 2, 'continue'),
      steps.slide(actor, this.room.at(inside[0], inside[1]), 0.8, { legs: 'walk', arms: 'swing' }),
    );
    open.onEnd((reason) => {
      door.close();
      if (reason !== 'done') return;
      const suite = isSuite(number);
      const into = rooms.get(suite ? NICON.suite : NICON.room);
      const live = suite ? NiconState.suite : NiconState.deluxe;
      if (live) live.arrive(number);
      else arriving = number;
      const L = suite ? PRESIDENTIAL : DELUXE;
      if (into) host.ride(into.def.id, into.at(L.door[0], L.door[1]), Math.PI);
    });
    host.director.run(open);
  }

  private down(host: PlaceHost): void {
    if (host.director.interrupt(host.actor) === 'locked') return;
    const actor = host.actor;
    const ride = new Sequence('lift down to the lobby', [actor]).locked().add(
      steps.walk(actor, this.room.at(FLOOR_LIFT.stand[0], FLOOR_LIFT.stand[1]), { speed: 2.8, ifStuck: 'snap' }),
      steps.face(actor, this.room.at(FLOOR_LIFT.at[0], FLOOR_LIFT.at[1])),
      steps.animate(actor, { arms: 'reach' }, 0.6, [{ at: 0.5, run: () => this.lift.set(true) }]),
      steps.wait(0.6),
      steps.slide(actor, this.room.at(FLOOR_LIFT.at[0] + 0.45, FLOOR_LIFT.at[1]), 0.7, { legs: 'walk', arms: 'swing' }),
      steps.call('doors close', () => { this.lift.set(false); }),
      steps.wait(0.4),
    );
    ride.onEnd((reason) => {
      if (reason !== 'done') { this.lift.set(false); return; }
      const lobby = rooms.get(NICON.lobby);
      if (lobby) host.ride(lobby.def.id, lobby.at(LOBBY_LIFT.stand[0], LOBBY_LIFT.stand[1]), LOBBY_LIFT.facing);
    });
    host.director.run(ride);
  }
}

const MENU = [
  { label: 'Grilled prawns and party jollof', price: 42_000, hunger: 60, fun: 8, dish: 0xea580c },
  { label: 'Catfish pepper soup and bread', price: 26_000, hunger: 45, fun: 6, dish: 0x9a3412 },
  { label: 'Suya-spiced steak and chips', price: 46_000, hunger: 65, fun: 8, dish: 0x7c2d12 },
  { label: 'Full breakfast: yam, egg sauce, tea', price: 24_000, hunger: 50, fun: 4, dish: 0xfde68a },
];

class NiconRoom {
  private readonly room: PlaceInterior;
  private readonly key: string;
  private readonly L: Layout;
  private readonly suite: boolean;
  public number = 0;
  private sleeping = false;
  private slept = 0;
  private told = false;
  private duvet: THREE.Group | null = null;
  private readonly screen: THREE.Mesh;
  private readonly view: THREE.Mesh;
  private readonly water: THREE.Mesh;
  private readonly sign = new THREE.Group();
  private viewNight: boolean | null = null;
  private waiter: Figure | null = null;
  private order: { dish: (typeof MENU)[number]; due: number; stage: 'cooking' | 'coming' | 'served' } | null = null;
  private tray: THREE.Group | null = null;
  private readonly hold = { release: (instant?: boolean) => this.getUp(instant) };

  constructor(room: PlaceInterior, key: string, L: Layout) {
    this.room = room;
    this.key = key;
    this.L = L;
    this.suite = key === NICON.suite;
    const id = (what: string) => `place_${key}_${what}`;
    realFloor(room, L.width, L.length, this.suite ? M.floor : M.wood, this.suite ? 2.2 : 0.8);
    for (const [x, z] of this.suite ? [[0, 0], [-8, -4], [8, 1], [-8, 5]] : [[-3, -2], [3, -2], [0, 3]]) {
      const light = new THREE.PointLight(0xffe2b4, 0.9, 12, 1.4);
      light.position.set(x, 2.6, z);
      room.group.add(light);
    }
    this.view = new THREE.Mesh(new THREE.PlaneGeometry(L.view.w, L.view.h), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }));
    this.view.position.set(L.view.x, L.view.y, L.view.z);
    this.view.name = 'window view';
    this.screen = signBoard(['📺 NTA · Nollywood Tonight', '"Eko Love", 8 pm'], L.tv.size[0], L.tv.size[1], '#1e1b4b', '#fde68a');
    this.screen.position.set(L.tv.at[0] + Math.sin(L.tv.turn) * 0.06, L.tv.at[1], L.tv.at[2] + Math.cos(L.tv.turn) * 0.06);
    this.screen.rotation.y = L.tv.turn;
    this.screen.visible = false;
    this.water = new THREE.Mesh(new THREE.PlaneGeometry(1.35, 0.5), new THREE.MeshStandardMaterial({ color: 0xbfe9f7, transparent: true, opacity: 0.8, roughness: 0.1 }));
    this.water.rotation.set(-Math.PI / 2, 0, L.tub.yaw);
    this.water.position.set(L.tub.at[0], 0.5, L.tub.at[1]);
    this.water.visible = false;
    room.group.add(this.view, this.screen, this.water, this.sign);

    const card = (what: string, name: string, description: string, at: P, stand: P, label: () => string, run: (host: PlaceHost) => void) => room.addCard({ id: id(what), name, description, at, stand, label, run });
    card('bed', '🛏️ The bed', 'A king bed with clean white sheets.', [L.bed.root[0] - Math.sin(L.bed.yaw) * 0.8, L.bed.root[1]], L.bed.side, () => (this.sleeping ? '🛏️ Sleeping' : '🛏️ Sleep'), (h) => this.sleep(h));
    card('tv', '📺 Television', 'Sit back and watch.', [L.tv.at[0] + Math.sin(L.tv.turn) * 0.5, L.tv.at[2] + Math.cos(L.tv.turn) * 0.5], L.tv.front, () => '📺 Watch television', (h) => this.watch(h));
    card('phone', '☎️ The room phone', 'Room service, charged to the room.', L.desk.phone, L.desk.front, () => this.phoneLabel(), (h) => this.phone(h));
    card('minibar', this.suite ? '🍸 The bar' : '🧊 Minibar', 'Cold drinks and snacks, at hotel prices.', L.minibar.at, L.minibar.stand, () => (this.suite ? '🍸 Pour a drink' : '🧊 Minibar'), (h) => this.minibar(h));
    card('bath', '🛁 The bath', 'Run it hot and lie back.', L.tub.at, L.tub.stand, () => '🛁 Have a bath', (h) => this.bath(h));
    card('shower', '🚿 The shower', 'Hot water, soft towels.', L.shower.at, L.shower.stand, () => '🚿 Take a shower', (h) => this.shower(h));
    card('toilet', '🚽 The toilet', 'In the bathroom.', L.toilet.at, L.toilet.stand, () => '🚽 Use the toilet', (h) => this.toilet(h));
    card('basin', '🧼 The basin', 'Wash your face and brush your teeth.', L.basin.at, L.basin.stand, () => '🧼 Wash and freshen up', (h) => this.wash(h));
    card('window', '🌇 The window', 'The lagoon and the bridge.', L.window.at, L.window.stand, () => '🌇 Look out over the lagoon', (h) => this.look(h));
    if (this.suite) card('butler', '🤵 The butler', 'Anything, sir or ma.', [3.6, 4.9], [3.0, 3.8], () => '🤵 Call the butler', (h) => this.butler(h));
    addSeats(room, this.seats(), { name: '🛋️ Sit down', description: 'Sit as long as you like.' });
    room.ticks.push((delta) => this.tick(delta));
    room.leadsTo = () => {
      const floor = rooms.get(NICON.floor);
      if (!floor) return null;
      const d = doorOf(this.number || niconStay.current()?.room || ROOMS[0]);
      const [x, z] = frontOf(d);
      return { id: floor.def.id, spawnAt: floor.at(x, z), spawnYaw: facingOut(d) };
    };
  }

  private seats(): Seat[] {
    const s = (x: number, z: number, yaw: number, group: string, from?: P, top = 0.46): Seat => ({ x, z, yaw, top, group, from });
    if (!this.suite) {
      return [
        ...[-0.64, 0, 0.64].map((t) => s(2.15, -2.6 + t, Math.PI / 2, 'sofa')), s(4.0, -4.7, 0, 'armchair'), s(4.75, 2.4, Math.PI / 2, 'desk', [3.95, 2.4]),
      ];
    }
    return [
      ...[-0.74, 0, 0.74].map((t) => s(t, 1.7, Math.PI, 'sofa')), s(-2.85, -0.4, Math.PI / 2, 'chair_l'), s(2.85, -0.4, -Math.PI / 2, 'chair_r'),
      ...[-0.2, 1.0].flatMap((z) => [s(6.65, z + 0.2 - 0.2, Math.PI / 2, 'dining', [6.0, z]), s(8.55, z, -Math.PI / 2, 'dining', [9.2, z])]),
      ...[0, 1, 2].map((i) => s(8.1 + i * 1.1, -5.0, Math.PI, 'bar', [8.1 + i * 1.1, -4.2], 0.77)),
      s(9.6, 5.4, Math.PI / 2, 'study', [8.7, 5.4]), s(-6.7, -7.1, 0, 'bedroom_sofa'), s(-6.1, -7.1, 0, 'bedroom_sofa'),
    ];
  }

  public arrive(number: number): void {
    this.number = number;
    this.sign.clear();
    const plate = signBoard([this.suite ? 'Presidential Suite' : `Room ${number}`, 'Welcome to Nicon Hotel'], 1.2, 0.42, '#1c1917', '#e5c46b');
    plate.position.set(this.L.width / 2 - 0.2, 1.6, this.L.length / 2 - 1.2);
    plate.rotation.y = -Math.PI / 2;
    this.sign.add(plate);
    this.paintView();
  }

  private at(p: P): THREE.Vector3 {
    return this.room.at(p[0], p[1]);
  }

  /** The lagoon through the glass: the bridge, the towers, boats by day, all of it lit at night */
  private paintView(): void {
    if (typeof document === 'undefined') return;
    const hour = EventClock.now().hour;
    const night = hour >= 19 || hour < 6;
    if (night === this.viewNight) return;
    this.viewNight = night;
    const W = 1536;
    const H = 320;
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const g = c.getContext('2d');
    if (!g) return;
    const sky = g.createLinearGradient(0, 0, 0, 190);
    sky.addColorStop(0, night ? '#060b1f' : '#4aa8ee');
    sky.addColorStop(1, night ? '#2a2f55' : '#fde3b8');
    g.fillStyle = sky;
    g.fillRect(0, 0, W, H);
    if (night) {
      g.fillStyle = '#fff';
      for (let i = 0; i < 90; i++) g.fillRect((i * 167) % W, (i * 53) % 120, 2, 2);
      g.beginPath();
      g.arc(1280, 52, 24, 0, 7);
      g.fillStyle = '#f6f1d8';
      g.fill();
    } else for (let i = 0; i < 9; i++) {
      g.fillStyle = 'rgba(255,255,255,0.7)';
      for (const [dx, r] of [[0, 18], [24, 24], [52, 17]]) { g.beginPath(); g.arc(90 + i * 175 + dx, 40 + (i % 3) * 22, r, 0, 7); g.fill(); }
    }
    const rnd = (i: number) => ((i * 9301 + 49297) % 233280) / 233280;
    for (let i = 0; i < 46; i++) {
      const x = i * 34 + rnd(i) * 10;
      const h = 30 + rnd(i + 99) * 92;
      const w = 20 + rnd(i + 7) * 16;
      g.fillStyle = night ? ['#141b2f', '#1a2238', '#10172a'][i % 3] : ['#7c8ea3', '#94a3b8', '#a9b4c2', '#8294ab'][i % 4];
      g.fillRect(x, 196 - h, w, h);
      for (let y = 200 - h; y < 190; y += 9) for (let wx = x + 3; wx < x + w - 4; wx += 6) if (rnd(Math.floor(wx * 7 + y * 13)) < (night ? 0.5 : 0.25)) { g.fillStyle = night ? '#fcd34d' : 'rgba(255,255,255,0.55)'; g.fillRect(wx, y, 3, 4); }
    }
    const sea = g.createLinearGradient(0, 196, 0, H);
    sea.addColorStop(0, night ? '#16233f' : '#5ab0cf');
    sea.addColorStop(1, night ? '#0a1226' : '#1f6f93');
    g.fillStyle = sea;
    g.fillRect(0, 196, W, H - 196);
    for (let i = 0; i < 170; i++) { g.fillStyle = night ? 'rgba(250,204,21,0.18)' : 'rgba(255,255,255,0.22)'; g.fillRect((i * 211) % W, 202 + ((i * 37) % 112), 18 + (i % 4) * 9, 2); }
    // The cable bridge
    g.strokeStyle = night ? '#fbbf24' : '#f1f5f9';
    g.fillStyle = g.strokeStyle;
    g.fillRect(0, 218, W, 5);
    for (let x = 30; x < W; x += 62) g.fillRect(x, 223, 5, 22);
    for (const px of [560, 980]) {
      g.fillRect(px - 4, 120, 8, 104);
      g.lineWidth = 1.6;
      for (let k = 1; k <= 9; k++) for (const s of [-1, 1]) { g.beginPath(); g.moveTo(px, 124 + k * 2); g.lineTo(px + s * k * 21, 219); g.stroke(); }
    }
    if (!night) for (const [bx, by] of [[220, 268], [760, 284], [1180, 262]]) { g.fillStyle = '#7c2d12'; g.beginPath(); g.moveTo(bx, by); g.lineTo(bx + 70, by); g.lineTo(bx + 58, by + 14); g.lineTo(bx + 12, by + 14); g.fill(); g.fillStyle = '#f8fafc'; g.fillRect(bx + 22, by - 14, 26, 13); }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = this.view.material as THREE.MeshBasicMaterial;
    mat.map?.dispose();
    mat.map = tex;
    mat.needsUpdate = true;
  }

  private sleep(host: PlaceHost): void {
    const player = host.actor;
    if (this.sleeping || host.director.interrupt(player) === 'locked') return;
    const { bed } = this.L;
    const lying = { legs: 'lie' as const, arms: 'rest' as const, height: bed.top };
    const lie = new Sequence('lie down in the hotel bed', [player]).add(
      steps.walk(player, this.at(bed.side), { speed: 2.4, ifStuck: 'snap' }),
      steps.face(player, this.at(bed.root)),
      steps.slide(player, this.at(bed.root), 0.5),
      steps.face(player, bed.yaw),
      steps.setPose(player, lying),
      steps.wait(0.5),
    );
    lie.onEnd((reason) => {
      if (reason !== 'done') return;
      player.yaw = bed.yaw;
      player.hold = this.hold;
      player.setScripted(true);
      player.pose = lying;
      this.sleeping = true;
      this.slept = 0;
      this.told = false;
      this.duvet?.removeFromParent();
      const feet = { x: bed.root[0], z: bed.root[1] };
      this.duvet = duvetOver(this.room.group, feet, bed.yaw, bed.top, bedDuvetNear(this.room.group, feet) ?? bed.cover);
      host.say('🛏️ Cold AC, soft sheets, the lagoon outside. You drift off.', 'info');
    });
    host.director.run(lie);
  }

  private getUp(instant?: boolean): void {
    const player = InteractionDirector.get().player;
    this.sleeping = false;
    this.duvet?.removeFromParent();
    this.duvet = null;
    if (!player) return;
    player.hold = null;
    if (instant) { player.setScripted(false); return; }
    if (this.slept > 1) showGameToast('You got up. What you rested, you keep.', 'info', 2600);
    const rise = new Sequence('get up', [player]).locked().add(steps.setPose(player, { legs: 'stand', arms: 'rest' }), steps.slide(player, this.at(this.L.bed.side), 0.5));
    if (!InteractionDirector.get().run(rise)) player.setScripted(false);
  }

  public get asleep(): boolean {
    return this.sleeping;
  }

  private watch(host: PlaceHost): void {
    const player = host.actor;
    if (host.director.interrupt(player) === 'locked') return;
    const { tv } = this.L;
    const fit = this.room.fitSeat(tv.seat[0], tv.seat[1], tv.yaw, 0.3);
    const seat: P = fit ? [fit.x, fit.z] : tv.seat;
    const show = new Sequence('watch hotel television', [player]).add(
      steps.walk(player, this.at(tv.front), { speed: 2.4, ifStuck: 'snap' }),
      steps.call('television on', () => { this.screen.visible = true; }),
      steps.face(player, tv.yaw),
      steps.slide(player, this.at(seat), 0.5),
      steps.animate(player, { legs: 'sit', arms: 'rest', height: fit?.top ?? 0.46 }, 10, [{
        at: 0.92, run: () => {
          host.backend.modifyNeed('fun', 20);
          host.backend.rest(8, 0, false);
          host.say('📺 Nollywood on the big screen, the AC humming. Proper relaxation.', 'success');
        },
      }]),
      steps.animate(player, { legs: 'stand', arms: 'rest' }, 0.3),
      steps.slide(player, this.at(tv.front), 0.4),
    );
    show.onEnd(() => { this.screen.visible = false; });
    host.director.run(show);
  }

  private phoneLabel(): string {
    if (!this.order) return '☎️ Room service';
    return this.order.stage === 'served' ? '🍽️ Eat your room service at the desk' : '☎️ Room service is on its way';
  }

  private phone(host: PlaceHost): void {
    if (this.order?.stage === 'served') { this.eat(host); return; }
    if (this.order) { host.say('The kitchen says it is on its way up.', 'info'); return; }
    host.ask({
      who: 'Room service', role: 'Nicon Hotel', text: 'Good evening, room service. What can we bring you?',
      choices: [...MENU.map((dish) => ({ label: dish.label, note: naira(dish.price), pick: () => this.callFor(host, dish) })), { label: 'Not now', pick: () => undefined }],
    });
  }

  private callFor(host: PlaceHost, dish: (typeof MENU)[number]): void {
    host.director.perform({
      id: 'call room service', actor: host.actor, point: this.at(this.L.desk.front), target: this.at(this.L.desk.phone), animation: { arms: 'talk' }, seconds: 2.2, effectAt: 0.7, ifStuck: 'snap',
      effect: () => {
        if (!host.backend.pay(dish.price, `Nicon room service: ${dish.label}`, 'FOOD_PURCHASE')) {
          host.say(`That is ${naira(dish.price)}. You do not have enough.`, 'warning');
          return false;
        }
        this.order = { dish, due: 12, stage: 'cooking' };
        host.say('☎️ "Right away. We will bring it up."', 'success');
        return true;
      },
    });
  }

  private deliver(): void {
    if (!this.order) return;
    this.order.stage = 'coming';
    const start: P = [this.L.door[0], this.L.length / 2 - 0.6];
    this.waiter ??= new Figure(this.room.group, `${this.key}-waiter`, 'Room service', { gender: 'male', username: '', outfit: 'lecturer_suit', outfitColor: 0xf8fafc, trousersColor: 0x111827, hasTie: true, hairstyle: 'short_crop' }, start, Math.PI);
    const w = this.waiter;
    w.root.visible = true;
    w.place(start[0], start[1], Math.PI);
    w.say('Knock knock! Room service!', 3);
    w.walk(this.L.path, () => {
      w.face(this.L.desk.yaw);
      w.pose('stand', 'reach');
      w.hold(0.9, () => {
        if (this.order) {
          this.putTray(this.order.dish.dish);
          this.order.stage = 'served';
        }
        w.say('Enjoy your meal!', 2.5);
        w.walk([...this.L.path.slice(0, -1).reverse(), start], () => { w.root.visible = false; }, { speed: 1.5 });
      });
    }, { arms: 'carry', speed: 1.4 });
  }

  private putTray(colour: number): void {
    this.tray?.removeFromParent();
    this.tray = new THREE.Group();
    this.tray.name = 'room service tray';
    const mesh = (geo: THREE.BufferGeometry, hex: number, x: number, y: number, z: number) => {
      const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: hex, roughness: 0.4 }));
      m.position.set(x, y, z);
      this.tray!.add(m);
    };
    mesh(soft(0.4, 0.02, 0.56, 0.008, 2), 0xd6d3d1, 0, 0.01, 0);
    mesh(new THREE.CylinderGeometry(0.15, 0.12, 0.025, 20), 0xf8fafc, 0, 0.03, -0.06);
    mesh(new THREE.SphereGeometry(0.1, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), colour, 0, 0.04, -0.06);
    mesh(new THREE.CylinderGeometry(0.035, 0.03, 0.12, 12), 0xf97316, 0.05, 0.08, 0.18);
    this.tray.position.set(this.L.desk.tray[0], 0.775, this.L.desk.tray[1]);
    this.room.group.add(this.tray);
  }

  private eat(host: PlaceHost): void {
    const order = this.order;
    const player = host.actor;
    if (!order || host.director.interrupt(player) === 'locked') return;
    const { desk } = this.L;
    const fit = this.room.fitSeat(desk.seat[0], desk.seat[1], desk.yaw, 0.2);
    const meal = new Sequence('room service meal', [player]).add(
      steps.walk(player, this.at(desk.front), { speed: 2.4, ifStuck: 'snap' }),
      steps.face(player, desk.yaw),
      steps.slide(player, this.at(fit ? [fit.x, fit.z] : desk.seat), 0.45),
      steps.animate(player, { legs: 'sit', arms: 'eat', height: fit?.top ?? 0.46 }, 7, [{
        at: 0.9, run: () => {
          host.backend.modifyNeed('hunger', order.dish.hunger);
          host.backend.modifyNeed('fun', order.dish.fun);
          this.tray?.removeFromParent();
          this.tray = null;
          this.order = null;
          host.say(`🍽️ ${order.dish.label}, hot from the kitchen. Every bite.`, 'success');
        },
      }]),
      steps.animate(player, { legs: 'stand', arms: 'rest' }, 0.3),
      steps.slide(player, this.at(desk.front), 0.4),
    );
    host.director.run(meal);
  }

  private minibar(host: PlaceHost): void {
    const items: Array<[string, number, Record<string, number>]> = this.suite
      ? [['A glass of champagne', 45_000, { fun: 20, social: 5 }], ['Cognac on ice', 38_000, { fun: 16 }], ['Chapman', 6_000, { fun: 8, hunger: 4 }], ['Bottled water', 0, { hunger: 2 }]]
      : [['A cold Chapman', 6_000, { fun: 8, hunger: 5 }], ['Malt and chin chin', 4_500, { hunger: 15, fun: 4 }], ['Bottled water', 0, { hunger: 2 }], ['A small bottle of champagne', 45_000, { fun: 20, social: 5 }]];
    host.ask({
      who: this.suite ? 'The bar' : 'Minibar', role: 'Nicon Hotel', text: 'What will it be?',
      choices: [...items.map(([label, price, need]) => ({
        label, note: price ? naira(price) : 'With the room',
        pick: () => {
          host.director.perform([
            { id: 'open the minibar', actor: host.actor, point: this.at(this.L.minibar.stand), target: this.at(this.L.minibar.at), animation: { arms: 'reach' as const }, seconds: 1.1, effectAt: 0.6, ifStuck: 'snap' as const,
              effect: () => {
                if (price && !host.backend.pay(price, `Nicon minibar: ${label}`, 'FOOD_PURCHASE')) { host.say(`That is ${naira(price)}.`, 'warning'); return false; }
                return true;
              } },
            { id: `minibar: ${label}`, actor: host.actor, animation: { arms: 'eat' as const }, seconds: 3, effectAt: 0.9,
              effect: () => {
                for (const [k, v] of Object.entries(need)) host.backend.modifyNeed(k as 'fun', v);
                host.say(`🧊 ${label}. Cold and good.`, 'success');
                return true;
              } },
          ]);
        },
      })), { label: 'Not now', pick: () => undefined }],
    });
  }

  private bath(host: PlaceHost): void {
    const actor = host.actor;
    if (host.director.interrupt(actor) === 'locked') return;
    const { tub } = this.L;
    const soak = new Sequence('hotel bath', [actor]).add(
      steps.walk(actor, this.at(tub.stand), { ifStuck: 'snap' }),
      steps.face(actor, this.at(tub.at)),
      steps.animate(actor, { arms: 'reach' }, 1.4, [{ at: 0.5, run: () => { this.water.visible = true; } }]),
      steps.slide(actor, this.at(tub.at), 0.8),
      steps.face(actor, tub.yaw),
      steps.animate(actor, { legs: 'sit', arms: 'rest', height: 0.42 }, 6, [{
        at: 0.85, run: () => {
          host.backend.takeShower();
          host.backend.rest(25, 15, false);
          host.backend.modifyNeed('fun', 8);
          host.say('🛁 Hot water to the chin. Every ache of Lagos soaked out.', 'success');
        },
      }]),
      steps.setPose(actor, { legs: 'stand', arms: 'rest' }),
      steps.slide(actor, this.at(tub.stand), 0.7),
    );
    soak.onEnd(() => { this.water.visible = false; });
    host.director.run(soak);
  }

  private shower(host: PlaceHost): void {
    const actor = host.actor;
    if (host.director.interrupt(actor) === 'locked') return;
    const { shower } = this.L;
    host.director.run(new Sequence('hotel shower', [actor]).add(
      steps.walk(actor, this.at(shower.stand), { ifStuck: 'snap' }),
      steps.face(actor, this.at(shower.at)),
      steps.slide(actor, this.at(shower.at), 0.6),
      steps.animate(actor, { arms: 'reach' }, 3.4, [{
        at: 0.75, run: () => {
          host.backend.takeShower();
          host.backend.rest(15, 8, false);
          host.say('🚿 A hot shower and a fresh towel. Hygiene full.', 'success');
        },
      }]),
      steps.slide(actor, this.at(shower.stand), 0.6),
    ));
  }

  private toilet(host: PlaceHost): void {
    const actor = host.actor;
    if (host.director.interrupt(actor) === 'locked') return;
    const { toilet } = this.L;
    host.director.run(new Sequence('hotel toilet', [actor]).add(
      steps.walk(actor, this.at(toilet.stand), { ifStuck: 'snap' }),
      steps.face(actor, toilet.yaw),
      steps.slide(actor, this.at([toilet.at[0], toilet.at[1] + 0.06]), 0.45),
      steps.setPose(actor, { legs: 'sit', arms: 'rest', height: 0.43 }),
      steps.wait(2.6),
      steps.call('relieved', () => {
        host.backend.relieveBladder();
        showGameToast('🚽 Relieved. *Flush*', 'success', 2200);
      }),
      steps.setPose(actor, { legs: 'stand', arms: 'rest' }),
      steps.slide(actor, this.at(toilet.stand), 0.45),
    ));
  }

  private wash(host: PlaceHost): void {
    host.director.perform({
      id: 'wash at the basin', actor: host.actor, point: this.at(this.L.basin.stand), target: this.at(this.L.basin.at), animation: { arms: 'reach' }, seconds: 2.4, effectAt: 0.8, ifStuck: 'snap',
      effect: () => {
        host.backend.modifyNeed('hygiene', 15);
        host.say('🧼 Face washed, teeth brushed. Fresh.', 'success');
        return true;
      },
    });
  }

  private look(host: PlaceHost): void {
    this.paintView();
    host.director.perform({
      id: 'look over the lagoon', actor: host.actor, point: this.at(this.L.window.stand), target: this.at(this.L.window.at), animation: { arms: 'rest' }, seconds: 4, effectAt: 0.9, ifStuck: 'snap',
      effect: () => {
        host.backend.modifyNeed('fun', 6);
        const hour = EventClock.now().hour;
        host.say(hour >= 19 || hour < 6 ? '🌃 The bridge lit across the black water, the Island glittering behind it.' : '🌇 The lagoon, the bridge, fishing boats, the towers in the haze.', 'success');
        return true;
      },
    });
  }

  private butler(host: PlaceHost): void {
    const butler = this.room.npcs.find((n) => n.actor.name === 'Mr Ambrose')?.actor;
    host.ask({
      who: 'Mr Ambrose', role: 'Your butler', text: 'Good day. What may I arrange?',
      choices: [
        { label: 'Press my clothes', note: 'Hygiene +20', pick: () => this.ask(host, butler, 'At once. Fresh and pressed.', () => host.backend.modifyNeed('hygiene', 20)) },
        { label: 'Bring coffee and puff-puff', note: 'Hunger +15 · Energy +10', pick: () => this.ask(host, butler, 'Piping hot, as you like it.', () => { host.backend.modifyNeed('hunger', 15); host.backend.rest(10, 0, false); }) },
        { label: 'What is on in Lagos tonight?', pick: () => this.ask(host, butler, 'The Shrine for Afrobeat, Ivory Rooftop for the view. I can call your car.', () => host.backend.modifyNeed('social', 6)) },
        { label: 'Nothing, thank you', pick: () => undefined },
      ],
    });
  }

  private ask(host: PlaceHost, butler: Actor | undefined, says: string, then: () => void): void {
    host.director.perform({
      id: 'speak to the butler', actor: host.actor, point: this.at([3.0, 3.8]), target: this.at([3.6, 4.9]), animation: { arms: 'talk' }, seconds: 1.8, effectAt: 0.7, ifStuck: 'snap',
      effect: () => {
        butler?.say(says, 3);
        then();
        return true;
      },
    });
  }

  private tick(delta: number): void {
    this.paintView();
    const player = InteractionDirector.get().player;
    if (this.sleeping && player?.hold !== this.hold) {
      this.sleeping = false;
      this.duvet?.removeFromParent();
      this.duvet = null;
    }
    if (this.sleeping) {
      this.slept += delta;
      const be = BackendService.getInstance();
      be.rest((this.suite ? 12 : 10) * delta, 5 * delta, false);
      const stats = be.getData().stats;
      if (stats.energy >= 100 && stats.health >= 100 && this.slept > 3 && !this.told) {
        this.told = true;
        be.rest(0, 0);
        showGameToast('You are fully rested. Stay in bed as long as you like, or get up when you are ready.', 'success', 4200);
      }
    }
    if (this.order?.stage === 'cooking') {
      this.order.due -= delta;
      if (this.order.due <= 0) this.deliver();
    }
    this.waiter?.tick(delta);
  }

  /** For the tests */
  public state(): Record<string, unknown> {
    return { number: this.number, sleeping: this.sleeping, order: this.order ? { stage: this.order.stage, dish: this.order.dish.label } : null, tray: !!this.tray?.parent, tv: this.screen.visible };
  }
}

/** The pool deck: swimming, lying in the sun, the pool bar */
class NiconPool {
  private readonly room: PlaceInterior;

  constructor(room: PlaceInterior) {
    this.room = room;
    const card = (what: string, name: string, description: string, at: P, stand: P, label: () => string, run: (host: PlaceHost) => void) => room.addCard({ id: `place_${NICON.pool}_${what}`, name, description, at, stand, label, run });
    card('swim', '🏊 The pool', 'Cool, blue, and nobody shouting.', [5.6, -1.5], [7.3, -1.5], () => '🏊 Swim', (h) => this.swim(h));
    LOUNGERS.forEach(([x, z], i) => card(`lounger${i}`, '🏖️ Lounger', 'A lounger by the water.', [x, z], [x + (x < 0 ? 1.4 : -1.4), z], () => '🏖️ Lie down in the sun', (h) => this.lie(h, i)));
    addSeats(room, POOL_TABLES.flatMap(([x, z], i) => [-1, 1].map((s) => ({ x: x + s * 0.88, z, yaw: s < 0 ? Math.PI / 2 : -Math.PI / 2, top: 0.46, group: `table_${i}`, from: [x + s * 0.88, z + 0.8] as P }))), { name: '🪑 Poolside table', description: 'Sit by the water.' });
    room.leadsTo = () => {
      const lobby = rooms.get(NICON.lobby);
      return lobby ? { id: lobby.def.id, spawnAt: lobby.at(-13.2, 5.0), spawnYaw: Math.PI / 2 } : null;
    };
  }

  private swim(host: PlaceHost): void {
    const actor = host.actor;
    if (host.director.interrupt(actor) === 'locked') return;
    const at = (x: number, z: number) => this.room.at(x, z);
    const root = actor.root;
    // In by the steps, the water to the chest, up and down twice, out again
    const sink = (depth: number) => steps.call('in the water', () => { root.position.y = depth; });
    const lap = (x: number, z: number) => [steps.face(actor, at(x, z)), steps.slide(actor, at(x, z), 3.0, { legs: 'walk', arms: 'swing' }), sink(-0.95)];
    const swim = new Sequence('swim', [actor]).add(
      steps.walk(actor, at(7.3, -1.5), { ifStuck: 'snap' }),
      steps.face(actor, at(5, -1.5)),
      steps.slide(actor, at(5.8, -1.5), 0.9, { legs: 'walk', arms: 'rest' }),
      sink(-0.95),
      ...lap(-5.4, -3.4), ...lap(5.2, -0.2), ...lap(-5.4, 0.6), ...lap(5.6, -1.5),
      steps.call('refreshed', () => {
        host.backend.modifyNeed('fun', 28);
        host.backend.modifyNeed('hygiene', 20);
        host.backend.addSkillExp('fitness', 1);
        host.say('🏊 Four lengths of cool blue water. You feel new.', 'success');
      }),
      sink(0),
      steps.slide(actor, at(7.3, -1.5), 1.0, { legs: 'walk', arms: 'swing' }),
    );
    swim.maxSeconds = 60;
    swim.onEnd(() => { root.position.y = 0; });
    host.director.run(swim);
  }

  private lie(host: PlaceHost, i: number): void {
    const actor = host.actor;
    if (host.director.interrupt(actor) === 'locked') return;
    const key = `nicon_lounger_${i}`;
    if (!host.director.reserve(key, actor)) { host.say('Someone has that one.', 'info'); return; }
    const [x, z] = LOUNGERS[i];
    const away = x < 0 ? 1 : -1;
    const yaw = away > 0 ? Math.PI / 2 : -Math.PI / 2;
    const stand: P = [x + away * 1.4, z];
    const lying = { legs: 'lie' as const, arms: 'rest' as const, height: 0.44 };
    const down = new Sequence('lie on a lounger', [actor]).add(
      steps.walk(actor, this.room.at(stand[0], stand[1]), { ifStuck: 'snap' }),
      steps.slide(actor, this.room.at(x + away * 0.85, z), 0.6),
      steps.face(actor, yaw),
      steps.setPose(actor, lying),
      steps.wait(0.4),
    );
    down.onEnd((reason) => {
      if (reason !== 'done') { host.director.release(key, actor); return; }
      actor.yaw = yaw;
      actor.setScripted(true);
      actor.pose = lying;
      host.backend.modifyNeed('fun', 15);
      host.backend.rest(10, 4, false);
      host.say('🏖️ Sun on your face, highlife from the bar. Get up whenever you like.', 'success');
      actor.hold = {
        release: (instant) => {
          actor.hold = null;
          host.director.release(key, actor);
          if (instant) { actor.setScripted(false); return; }
          const rise = new Sequence('get up', [actor]).locked().add(steps.setPose(actor, { legs: 'stand', arms: 'rest' }), steps.slide(actor, this.room.at(stand[0], stand[1]), 0.5));
          if (!host.director.run(rise)) actor.setScripted(false);
        },
      };
    });
    if (!host.director.run(down)) host.director.release(key, actor);
  }
}

// --- The rooms, as places ---------------------------------------------------------------------------

const need = (changes: Record<string, number>) => (backend: { modifyNeed(n: never, v: number): void }) => { for (const [k, v] of Object.entries(changes)) backend.modifyNeed(k as never, v); };

export const NICON_ROOMS: PlaceSpec[] = [
  {
    key: NICON.floor, name: 'Nicon Hotel · 8th floor', district: 'Lekki toll gate · hotel', room: { width: 8.4, length: 28, height: 3.4, floor: 0x1f3d2e, wall: 0xf5efe6 },
    sign: { text: 'EIGHTH FLOOR', sub: 'Rooms 801 to 806 · Presidential suite', bg: '#14532d' },
    door: { name: 'Stairs down to the lobby', category: 'Nicon Hotel', description: 'Down the stairs to the front desk.' },
    build: buildFloor,
    attach: (room) => { realFloor(room, 8.4, 28, M.floor, 2); NiconState.floor = new NiconFloor(room); },
    staff: [{ name: 'Mama Risi', title: 'Housekeeping', at: [1.8, -11.2], facing: -Math.PI / 2, outfit: 0x14532d, gender: 'female', says: 'Good day! Fresh towels are already in your room.' }],
    stations: [],
  },
  {
    key: NICON.room, name: 'Nicon Hotel · your room', district: 'Lekki toll gate · hotel', room: { width: DELUXE.width, length: DELUXE.length, height: 3.2, floor: 0xb48a5e, wall: 0xf3ede4 },
    door: { name: 'Room door', category: 'Nicon Hotel', description: 'Out to the corridor.' },
    build: buildDeluxe,
    attach: (room) => {
      NiconState.deluxe = new NiconRoom(room, NICON.room, DELUXE);
      NiconState.deluxe.arrive(arriving && !isSuite(arriving) ? arriving : niconStay.current()?.room ?? ROOMS[0]);
      arriving = null;
    },
    staff: [], stations: [],
  },
  {
    key: NICON.suite, name: 'Nicon Hotel · presidential suite', district: 'Lekki toll gate · hotel', room: { width: PRESIDENTIAL.width, length: PRESIDENTIAL.length, height: 3.8, floor: 0xeee7dc, wall: 0xf3ede4 },
    door: { name: 'Suite door', category: 'Nicon Hotel', description: 'Out to the corridor.' },
    build: buildSuite,
    attach: (room) => {
      NiconState.suite = new NiconRoom(room, NICON.suite, PRESIDENTIAL);
      NiconState.suite.arrive(SUITE_NUMBER);
      arriving = null;
    },
    staff: [{ name: 'Mr Ambrose', title: 'Butler', at: [3.8, 5.1], facing: Math.PI, outfit: 0x111827, gender: 'male', tie: true, says: 'At your service.' }],
    stations: [],
  },
  {
    key: NICON.pool, name: 'Nicon Hotel · the pool', district: 'Lekki toll gate · hotel', room: { width: 27, length: 22, height: 4, floor: 0xd9cdb8, wall: 0x2f7d3a, openAir: true },
    door: { name: 'Back to the lobby', category: 'Nicon Hotel', description: 'In by the garden door.' },
    build: buildPool,
    attach: (room) => {
      room.block((POOL.minX + POOL.maxX) / 2, (POOL.minZ + POOL.maxZ) / 2, (POOL.maxX - POOL.minX) / 2 + 0.3, (POOL.maxZ - POOL.minZ) / 2 + 0.3, 0.6);
      new NiconPool(room);
    },
    staff: [
      { name: 'Bisi', title: 'Pool bar', at: [POOL.bar[0], POOL.bar[1] - 0.95], facing: 0, outfit: 0x14532d, gender: 'female', says: 'Something cold by the pool?' },
      { name: 'Coach Dele', title: 'Lifeguard', at: [-7.6, 4.2], facing: Math.PI * 0.8, outfit: 0xdc2626, gender: 'male', says: 'No running on the deck o.' },
    ],
    stations: [
      { id: 'bar', name: '🍹 The pool bar', at: [POOL.bar[0], POOL.bar[1]], stand: [POOL.bar[0], POOL.bar[1] + 1.2], who: 'Bisi', role: 'Pool bar · Nicon Hotel', text: 'Chapman, cocktails, grilled fish and chips. What can I get you?', choices: [
        { label: 'Chapman with plenty ice', price: 6_000, note: 'Fun +8', arms: 'eat', seconds: 3, effect: need({ fun: 8, hunger: 3 }), said: 'Cold, sweet, bitter. By a pool. Life.' },
        { label: 'A piña colada', price: 18_000, note: 'Fun +15', arms: 'eat', seconds: 3, effect: need({ fun: 15, social: 4 }), said: 'A little umbrella in it and everything.' },
        { label: 'Grilled croaker and chips', price: 24_000, note: 'Hunger +55 · served at a table', sit: true, seconds: 6, effect: need({ hunger: 55, fun: 5 }), said: 'Whole croaker, pepper and lime. You licked your fingers.' },
      ] },
    ],
    regulars: [],
  },
];

/** The lobby's own side of it: the desk, the lifts, the garden door */
export function attachNiconLobby(room: PlaceInterior): void {
  NiconState.lobby = new NiconLobby(room);
}
