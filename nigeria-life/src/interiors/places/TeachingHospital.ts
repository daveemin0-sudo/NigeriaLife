import * as THREE from 'three';
import type { Item } from '../../backend/types';
import type { Builder } from '../../world/kit/ArchKit';
import type { PlaceSpec, PlaceInterior, StationChoice, StaffSpec } from './PlaceInterior';
import { Kit, M, signMesh, contactShade, mergeFloorDecals, WAYFINDING } from '../airport/TerminalKit';
import { GoodsMesh, stockRun } from '../mall/Goods';
import { MallCrowd, MallPlayer, type CrowdSpot } from '../mall/MallCrowd';
import { realFloor, relight } from '../mall/MallKit';
import { addSeats, type Seat } from './PlaceSeats';

/**
 * A Nigerian teaching hospital's A&E and outpatients, inside: rows of steel seats where patients
 * wait with their cards, the records desk, the laboratory window for the malaria test, the triage
 * nurse with the blood pressure machine, two consulting rooms (desk, couch, sink, the X-ray light
 * box), the ward of beds with drips and curtains, the pharmacy window, wheelchairs and a stretcher,
 * the water dispenser. Nurses walk the floor; the seats are full. Every seat and the beds' edges
 * can be sat on.
 */

const W = 15;
const L = 11;
const H = 4.5;
/** The waiting seats: rows of six joined steel seats, facing the triage desk */
const ROW_Z = [5.2, 6.9, 8.6];
const BLOCKS = [-3.4, 3.4];
const SEAT_GAP = 0.62;
/** The consulting rooms (their middles along x), across the back left */
const ROOMS = [-12, -6];
/** The ward's beds (their middles along x), heads to the back wall */
const BEDS = [4.2, 7.2, 10.2, 13.2];
const BED_Z = -9.4;

const need = (changes: Record<string, number>) => (backend: { modifyNeed(n: never, v: number): void }) => {
  for (const [k, v] of Object.entries(changes)) backend.modifyNeed(k as never, v);
};
const medicine = (id: string, name: string, price: number, description: string): Omit<Item, 'quantity'> => ({ id, name, icon: '💊', price, category: 'medicine', usable: true, description });
const buy = (label: string, price: number, it: Omit<Item, 'quantity'>, said: string): StationChoice => ({ label, price, note: 'Into your bag', item: it, said, arms: 'reach', seconds: 1.8 });

/** Every seat: the waiting rows, a chair in each consulting room, the edge of every bed */
function allSeats(): Seat[] {
  const seats: Seat[] = [];
  ROW_Z.forEach((z, r) => BLOCKS.forEach((bx, b) => {
    for (let i = 0; i < 6; i++) seats.push({ x: bx + (i - 2.5) * SEAT_GAP, z, yaw: Math.PI, top: 0.46, group: `wait_${r}_${b}` });
  }));
  ROOMS.forEach((x, i) => seats.push({ x: x + 0.6, z: -7.7, yaw: Math.PI, top: 0.46, group: `room_${i}`, from: [x + 1.3, -7.7] }));
  BEDS.forEach((x, i) => seats.push({ x: x + 0.3, z: BED_Z + 0.3, yaw: Math.PI / 2, top: 0.62, group: `bed_${i}`, from: [x + 1.35, BED_Z + 0.3] }));
  return seats;
}
const SEATS = allSeats();
const CROWD_SEATS = SEATS.filter((s, i) => (s.group.startsWith('wait') && (i % 5 === 0 || i % 5 === 2 || i % 7 === 3)) || s.group === 'bed_0');
// (two of the beds have patients lying in them)
const FREE_SEATS = SEATS.filter((s) => !CROWD_SEATS.includes(s) && s.group !== 'bed_1' && s.group !== 'bed_3');

const SHEET = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.8 });
const BLANKET = new THREE.MeshStandardMaterial({ color: 0x3b82f6, roughness: 0.85 });
const CURTAIN = new THREE.MeshStandardMaterial({ color: 0x7dd3fc, roughness: 0.9, transparent: true, opacity: 0.85, side: THREE.DoubleSide });
const SCRUB = new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.6 });

function build(b: Builder, group: THREE.Group, accent: string): void {
  const k = new Kit();
  const signs = new THREE.Group();
  signs.name = 'hospital signs';
  const goods = new GoodsMesh();
  const sign = (lines: string[], w: number, h: number, x: number, y: number, z: number, yaw = 0, style = WAYFINDING) => {
    const s = signMesh(lines, w, h, style);
    s.position.set(x, y, z);
    s.rotation.y = yaw;
    signs.add(s);
  };
  const hospitalStyle = { bg: '#0f766e', fg: '#ffffff', density: 120 };

  // --- The waiting area: rows of perforated steel seats on beams ---
  ROW_Z.forEach((z) => BLOCKS.forEach((bx) => {
    const len = 6 * SEAT_GAP;
    k.box(M.metalDark, len, 0.06, 0.08, bx, 0.36, z);
    for (const lx of [-len / 2 + 0.2, len / 2 - 0.2]) k.box(M.metalDark, 0.06, 0.36, 0.5, bx + lx, 0, z);
    for (let i = 0; i < 6; i++) {
      const x = bx + (i - 2.5) * SEAT_GAP;
      k.soft(M.metal, 0.52, 0.05, 0.46, x, 0.41, z, 0.04);
      k.box(M.metal, 0.5, 0.42, 0.04, x, 0.5, z + 0.24, 0, 0.12);
    }
    b.occupy(bx - len / 2, bx + len / 2, z - 0.1, z + 0.3, 0.46);
  }));
  sign(['A&E · OUTPATIENTS', 'Have your hospital card ready'], 5.5, 0.9, 0, 3.6, -L + 0.06);

  // --- Records: a counter, the shelves of patients' folders behind ---
  k.soft(M.woodDark, 3, 1.05, 0.75, -11.5, 0, 4.5, 0.05).box(M.solid, 3.1, 0.04, 0.85, -11.5, 1.05, 4.5);
  b.occupy(-13, -10, 4.1, 4.9, 1.05);
  k.box(M.metalDark, 3.2, 2.0, 0.4, -11.5, 0, 2.6);
  for (let r = 0; r < 4; r++) for (let i = 0; i < 14; i++) k.box([M.yellow, M.green, M.red, M.solid][(r + i) % 4], 0.04, 0.32, 0.3, -12.9 + i * 0.2, 0.15 + r * 0.46, 2.6);
  b.occupy(-13.1, -9.9, 2.4, 2.8, 2.0);
  sign(['RECORDS', 'Cards · Folders'], 2.2, 0.55, -11.5, 2.75, 2.38, 0, hospitalStyle);

  // --- The laboratory window ---
  k.soft(M.solid, 3, 1.05, 0.75, -11.5, 0, -1.6, 0.05).box(M.glass, 3, 1.1, 0.03, -11.5, 1.05, -1.6);
  k.box(M.black, 0.2, 0.35, 0.2, -12.3, 1.05, -1.8).box(M.steel, 0.5, 0.25, 0.35, -10.8, 1.05, -1.8);
  for (let i = 0; i < 8; i++) k.cyl(i % 2 ? M.red : M.yellow, 0.02, 0.02, 0.1, -11.6 + i * 0.07, 1.06, -1.65, 6);
  b.occupy(-13, -10, -2, -1.2, 1.05);
  sign(['LABORATORY', 'Malaria · Blood count · Typhoid'], 2.8, 0.6, -11.5, 2.75, -2.1, 0, hospitalStyle);

  // --- Triage: the nurse's desk, the blood pressure machine, the scale ---
  k.soft(M.solid, 3.2, 1.0, 0.8, 0, 0, 0.5, 0.08).box(new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.5 }), 3.2, 0.15, 0.02, 0, 0.75, 0.91);
  k.box(M.metalDark, 0.3, 0.25, 0.25, -0.9, 1.0, 0.4).box(M.screen, 0.24, 0.16, 0.02, -0.9, 1.07, 0.54);
  k.box(M.black, 0.4, 0.05, 0.25, 0.5, 1.0, 0.45);
  k.box(M.steel, 0.4, 0.06, 0.4, 2.4, 0, 0.6).box(M.metalDark, 0.05, 1.2, 0.05, 2.4, 0.06, 0.42);
  b.occupy(-1.6, 1.6, 0.1, 0.9, 1.0);
  sign(['TRIAGE', 'Vitals first, then the doctor'], 2.4, 0.55, 0, 2.6, -0.1, 0, hospitalStyle);

  // --- The consulting rooms: partitions, a desk and chairs, the couch, the sink, the light box ---
  for (const [i, x] of ROOMS.entries()) {
    const x0 = x - 3;
    const x1 = x + 3;
    // The front wall with a doorway, and the wall between the rooms
    for (const [a, c] of [[x0, x - 0.7], [x + 0.7, x1]] as const) {
      k.box(M.plaster, c - a, 2.6, 0.12, (a + c) / 2, 0, -4);
      b.occupy(a, c, -4.1, -3.9, 2.6);
    }
    k.box(M.plaster, 0.12, 2.6, L - 4, x1, 0, (-L - 4) / 2);
    b.occupy(x1 - 0.06, x1 + 0.06, -L, -4, 2.6);
    k.box(new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.6 }), 1.4, 0.4, 0.13, x, 2.2, -4);
    // The doctor's desk and the two chairs
    k.box(M.wood, 1.5, 0.05, 0.75, x, 0.72, -8.6);
    for (const dx of [-0.68, 0.68]) k.box(M.metalDark, 0.05, 0.72, 0.7, x + dx, 0, -8.6);
    k.box(M.screen, 0.45, 0.3, 0.03, x - 0.3, 0.77, -8.85).box(M.solid, 0.3, 0.02, 0.4, x + 0.3, 0.77, -8.5);
    b.occupy(x - 0.75, x + 0.75, -8.98, -8.22, 0.77);
    k.soft(M.leather, 0.5, 0.08, 0.48, x, 0.42, -9.5, 0.05).box(M.leather, 0.5, 0.5, 0.06, x, 0.5, -9.78).cyl(M.metalDark, 0.03, 0.03, 0.42, x, 0, -9.5, 6);
    k.soft(M.leatherTan, 0.48, 0.07, 0.46, x + 0.6, 0.39, -7.7, 0.05).box(M.leatherTan, 0.46, 0.45, 0.05, x + 0.6, 0.46, -7.48);
    for (const [lx, lz] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]]) k.box(M.chrome, 0.03, 0.39, 0.03, x + 0.6 + lx, 0, -7.7 + lz);
    b.occupy(x + 0.36, x + 0.84, -7.94, -7.46, 0.46);
    // The examination couch with its paper roll, and a curtain on a rail beside it
    k.soft(SHEET, 0.75, 0.12, 1.9, x0 + 0.7, 0.62, -8.2, 0.05).box(M.metalDark, 0.7, 0.62, 1.8, x0 + 0.7, 0, -8.2);
    k.box(M.solid, 0.6, 0.01, 1.6, x0 + 0.7, 0.745, -8.2);
    b.occupy(x0 + 0.3, x0 + 1.1, -9.15, -7.25, 0.75);
    k.box(M.steel, 0.03, 0.03, 2.2, x0 + 1.4, 2.3, -8.2);
    k.box(CURTAIN, 0.02, 1.9, 1.2, x0 + 1.4, 0.4, -9.0);
    // The sink, the light box with an X-ray on it, a poster
    k.box(M.solid, 0.55, 0.85, 0.45, x1 - 0.5, 0, -10.6).box(M.steel, 0.4, 0.05, 0.3, x1 - 0.5, 0.85, -10.6);
    b.occupy(x1 - 0.8, x1 - 0.2, -11, -10.3, 0.9);
    k.box(M.lamp, 0.9, 0.7, 0.04, x, 1.6, -L + 0.05);
    k.box(M.black, 0.55, 0.5, 0.01, x, 1.7, -L + 0.08);
    sign([i === 0 ? 'CONSULTING ROOM 1' : 'CONSULTING ROOM 2'], 2, 0.4, x, 2.85, -3.92, 0, hospitalStyle);
  }

  // --- The ward: beds with rails, sheets and blue blankets, drips, lockers, curtains between ---
  for (const [i, x] of BEDS.entries()) {
    k.box(M.metalDark, 0.95, 0.45, 2.0, x, 0.1, BED_Z).box(M.chrome, 1.0, 0.04, 2.05, x, 0.55, BED_Z);
    k.soft(SHEET, 0.92, 0.12, 1.95, x, 0.5, BED_Z, 0.06);
    k.soft(BLANKET, 0.94, 0.05, 1.2, x, 0.6, BED_Z + 0.35, 0.03);
    k.soft(SHEET, 0.6, 0.12, 0.35, x, 0.62, BED_Z - 0.75, 0.06);
    k.box(M.chrome, 1.0, 0.7, 0.04, x, 0.3, BED_Z - 1.0).box(M.chrome, 1.0, 0.45, 0.04, x, 0.3, BED_Z + 1.0);
    for (const dz of [-0.85, 0.85]) for (const dx of [-0.42, 0.42]) k.cyl(M.rubber, 0.05, 0.05, 0.1, x + dx, 0, BED_Z + dz, 8);
    b.occupy(x - 0.5, x + 0.5, BED_Z - 1.05, BED_Z + 1.05, 0.62);
    // The drip on its stand at the head, the locker beside
    k.cyl(M.chrome, 0.015, 0.015, 1.9, x - 0.7, 0, BED_Z - 0.8, 6).cyl(M.chrome, 0.2, 0.2, 0.02, x - 0.7, 0, BED_Z - 0.8, 10);
    if (i % 2 === 0) k.box(new THREE.MeshStandardMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.8 }), 0.12, 0.2, 0.06, x - 0.7, 1.65, BED_Z - 0.8);
    k.box(M.solid, 0.45, 0.8, 0.45, x + 0.85, 0, BED_Z - 0.75);
    b.occupy(x + 0.6, x + 1.1, BED_Z - 1.0, BED_Z - 0.5, 0.8);
    if (i < BEDS.length - 1) k.box(CURTAIN, 0.02, 1.9, 2.0, x + 1.5, 0.35, BED_Z);
  }
  k.box(M.steel, 12, 0.03, 0.03, 8.7, 2.3, BED_Z + 1.1);
  sign(['WARD', 'Visiting hours 4 – 6 pm'], 2.6, 0.6, 8.7, 3.2, -L + 0.06, 0, hospitalStyle);
  // The nurses' station facing the ward
  k.soft(M.solid, 2.6, 1.0, 0.7, 8.7, 0, -5.4, 0.06).box(M.screen, 0.4, 0.28, 0.03, 8.2, 1.0, -5.55);
  for (let i = 0; i < 6; i++) k.box(M.yellow, 0.22, 0.02, 0.3, 9 + (i % 3) * 0.25, 1.0, -5.3 - Math.floor(i / 3) * 0.05);
  b.occupy(7.4, 10, -5.75, -5.05, 1.0);

  // --- The pharmacy: a counter under glass, shelves of medicine behind ---
  k.soft(M.solid, 5, 1.05, 0.75, 12.4, 0, 2.6, 0.05).box(M.glass, 5, 1.3, 0.03, 12.4, 1.05, 2.95);
  k.box(new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.5 }), 5, 0.15, 0.02, 12.4, 0.8, 2.99);
  b.occupy(9.9, 14.9, 2.2, 3.0, 1.05);
  k.box(M.solid, 5, 2.2, 0.4, 12.4, 0, 0.6);
  stockRun(goods, [['toothpaste', 'soap'], ['milkPowder', 'custard'], ['lotion', 'hairCream'], ['soapGreen', 'toothpaste'], ['tissue', 'diapers']], [0.2, 0.62, 1.04, 1.46, 1.88], [10.1, 0.85], 4.6, 0, 0.3);
  b.occupy(9.9, 14.9, 0.4, 0.8, 2.2);
  sign(['✚ PHARMACY'], 2.4, 0.55, 12.4, 2.75, 3.0, 0, { bg: '#16a34a', fg: '#ffffff', density: 130 });

  // --- Wheelchairs and a stretcher, the water dispenser, sanitiser, wall ACs ---
  for (const x of [-1.2, -2.1]) {
    k.soft(M.leather, 0.45, 0.06, 0.42, x, 0.45, 9.9, 0.04).box(M.leather, 0.45, 0.45, 0.05, x, 0.5, 10.12);
    for (const s of [-0.26, 0.26]) k.cyl(M.metalDark, 0.28, 0.28, 0.03, x + s, 0.28, 10.0, 16, 0, Math.PI / 2);
    b.occupy(x - 0.3, x + 0.3, 9.6, 10.3, 0.9);
  }
  k.box(M.metalDark, 0.6, 0.7, 1.9, 13.6, 0, 8.2).soft(SHEET, 0.6, 0.1, 1.9, 13.6, 0.7, 8.2, 0.05);
  b.occupy(13.3, 13.9, 7.2, 9.2, 0.8);
  k.box(M.solid, 0.32, 1.05, 0.32, 6.0, 0, 10.4).cyl(new THREE.MeshStandardMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.7 }), 0.14, 0.14, 0.45, 6.0, 1.05, 10.4, 12);
  b.occupy(5.8, 6.2, 10.2, 10.6, 1.4);
  k.box(M.solid, 0.25, 1.1, 0.25, 1.7, 0, 10.3).box(M.green, 0.15, 0.18, 0.12, 1.7, 1.1, 10.3);
  for (const [x, z, yaw] of [[-W + 0.15, 0, Math.PI / 2], [W - 0.15, -1, -Math.PI / 2], [-6, -L + 0.15, 0]] as const) k.box(M.solid, 1.0, 0.32, 0.25, x, 3.4, z, yaw);
  sign([`${accent === '#dc2626' ? 'NO SMOKING · NO HAWKING' : 'NO SMOKING'}`], 1.8, 0.4, -W + 0.06, 2.2, 7, Math.PI / 2, { bg: '#b91c1c', fg: '#ffffff', density: 130 });

  group.add(k.build('hospital'), goods.build('pharmacy shelves'), signs);
  for (const x of BLOCKS) for (const z of ROW_Z) group.add(contactShade(4.2, 0.9, x, z, 0.25));
  // Patients lying in two of the beds, under the blanket (one baked shape: a body, a head on the pillow)
  const body = new Kit();
  for (const x of [BEDS[1], BEDS[3]]) {
    body.soft(BLANKET, 0.5, 0.22, 1.25, x, 0.6, BED_Z + 0.3, 0.1);
    body.geo(new THREE.MeshStandardMaterial({ color: 0x5c3a28, roughness: 0.7 }), new THREE.SphereGeometry(0.11, 12, 8), x, 0.82, BED_Z - 0.62);
    body.geo(SCRUB, new THREE.SphereGeometry(0.13, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), x, 0.66, BED_Z - 0.38);
  }
  group.add(body.build('patients in bed'));
}

function attach(room: PlaceInterior): void {
  const g = room.group;
  realFloor(room, 2 * W, 2 * L, M.terrazzo, 2);
  relight(room, [[-6, H - 0.6, 4], [6, H - 0.6, 4], [-8, H - 0.6, -7], [8, H - 0.6, -7]]);
  mergeFloorDecals(g);
  addSeats(room, FREE_SEATS.filter((s) => s.group.startsWith('wait')), { name: '🪑 Waiting seats', description: 'Sit and wait to be called.' });
  addSeats(room, FREE_SEATS.filter((s) => s.group.startsWith('bed')), { name: '🛏️ Ward bed', description: 'Sit on the edge of the bed.' });
  room.busySeats.push(...CROWD_SEATS.map((s) => [s.x, s.z] as [number, number]));

  // Patients waiting, nurses going between the ward and triage, someone at the pharmacy and the lab
  const nodes: Array<[number, number]> = [[0, 10.2], [0, 3.4], [-6.6, 3.4], [-8.6, 0.6], [-8.6, -2.9], [-2.6, 1.0], [0, -2.4], [-6, -3.0], [-12, -3.0], [6.6, 3.4], [6.6, -2.6], [5.8, -6.6], [11.5, -6.6], [12.2, 4.2]];
  const links: Array<[number, number]> = [[0, 1], [1, 2], [2, 3], [3, 4], [1, 5], [5, 6], [6, 7], [7, 8], [4, 8], [1, 9], [9, 10], [6, 10], [10, 11], [11, 12], [9, 13]];
  const spots: CrowdSpot[] = [
    { x: 12.4, z: 3.55, yaw: Math.PI, group: 'shop', till: [12.4, 4.6], stay: [6, 10], mode: 'talk' },
    { x: -11.5, z: 5.3, yaw: Math.PI, group: 'shop', till: [-11.5, 6.3], stay: [5, 9], mode: 'talk' },
    { x: -11.5, z: -0.85, yaw: Math.PI, group: 'shop', till: [-11.5, 0.2], stay: [5, 9], mode: 'talk' },
    { x: 0.4, z: 1.45, yaw: Math.PI, group: 'shop', stay: [5, 9], mode: 'talk' },
    { x: 5.4, z: -8.6, yaw: -Math.PI / 2, group: 'mall', stay: [6, 12] },
    { x: 11.4, z: -8.6, yaw: -Math.PI / 2, group: 'mall', stay: [6, 12] },
    { x: 8.7, z: -4.6, yaw: Math.PI, group: 'mall', stay: [5, 10], mode: 'talk' },
    { x: -6, z: -5.2, yaw: Math.PI, group: 'mall', stay: [4, 8] },
  ];
  const crowd = new MallCrowd({
    nodes, links, doors: [0], spots,
    seats: CROWD_SEATS.map((s) => ({ x: s.x, z: s.z, yaw: s.yaw, y: Math.max(0, s.top - 0.46) })),
    shoppers: 4, walkers: 3,
    playerAt: () => MallPlayer.at(),
    origin: g.position,
  });
  g.add(crowd.group);
  room.crowds.push(crowd);
  room.ticks.push((delta) => crowd.update(delta));
}

export interface HospitalStaff {
  nurse: string;
  doctor: string;
  specialist: string;
  pharmacist: string;
  records: string;
  lab: string;
}

/** A teaching hospital: the same building, its own name, people and prices */
export function teachingHospital(opts: { key: string; name: string; district: string; sub: string; accent: string; staff: HospitalStaff; fee: number; streetId?: string }): PlaceSpec {
  const { staff: s, fee } = opts;
  const people: StaffSpec[] = [
    { name: s.nurse, title: 'Triage nurse', at: [0, -0.35], facing: 0, outfit: 0x0f766e, gender: 'female', says: 'Your card, please. Let me take your vitals.' },
    { name: s.doctor, title: 'Consultant', at: [ROOMS[0], -9.5], facing: 0, outfit: 0xf8fafc, gender: 'male', says: 'Come in. Sit down. Tell me what hurts.' },
    { name: s.specialist, title: 'Specialist', at: [ROOMS[1], -9.5], facing: 0, outfit: 0xf8fafc, gender: 'female', says: 'Good afternoon. What brings you in?' },
    { name: s.pharmacist, title: 'Pharmacist', at: [12.4, 1.45], facing: 0, outfit: 0xf8fafc, gender: 'male', says: 'Prescription, please.' },
    { name: s.records, title: 'Records officer', at: [-11.5, 3.6], facing: 0, outfit: 0x1e3a8a, gender: 'female', says: 'Your hospital number?' },
    { name: s.lab, title: 'Lab scientist', at: [-11.5, -2.5], facing: 0, outfit: 0xf8fafc, gender: 'male', says: 'Sit, give me your finger.' },
  ];
  return {
    key: opts.key,
    name: opts.name,
    district: opts.district,
    streetId: opts.streetId,
    room: { width: 2 * W, length: 2 * L, height: H, floor: 0xe5e7eb, wall: 0xeef6f4 },
    sign: { text: opts.name.toUpperCase(), sub: opts.sub, bg: opts.accent },
    build: (b, group) => build(b, group, opts.accent),
    attach,
    staff: people,
    stations: [
      { id: 'records', name: '🗂️ Records', at: [-11.5, 4.5], stand: [-11.5, 5.7], who: s.records, role: `Records · ${opts.name}`, text: 'Good day! New patient or old? Your hospital card, please. If you don\'t have one, we will open a folder for you.', choices: [
        { label: 'Settle my emergency bill', bill: true, note: 'Paid here', arms: 'reach', seconds: 2.5, said: 'You count out the money and hand it over. A receipt, stamped. "Thank you. Take care of yourself."' },
        { label: 'Open a folder and get a hospital card', price: 2000, note: 'Into your bag', arms: 'reach', seconds: 2, item: { id: `${opts.key}_card`, name: `${opts.name} hospital card`, icon: '🪪', price: 2000, category: 'document', usable: false, description: `Your patient card at ${opts.name}.` }, said: 'Your name in the big book, a folder with a number, and the card in your hand.' },
        { label: 'Ask how long the wait is', note: 'Directions', arms: 'rest', seconds: 1.5, said: '"Not long today. Triage first, then the doctor will call your number."' },
      ] },
      { id: 'triage', name: '🩺 Triage nurse', at: [0, 0.5], stand: [0, 1.7], who: s.nurse, role: `Triage · ${opts.name}`, text: 'Good day! Sit, let me check your BP, your temperature and your weight before the doctor sees you.', choices: [
        { label: 'Check my vitals', note: 'Free', arms: 'reach', seconds: 4, effect: need({ health: 2 }), said: '"BP 120 over 80, temperature 36.8. You are fine. Go and wait for the doctor."' },
      ] },
      { id: 'clinic', name: '🩺 See the doctor', at: [ROOMS[0], -8.6], stand: [ROOMS[0] + 1.3, -7.0], who: s.doctor, role: `Consultant · ${opts.name}`, text: 'Come in, sit down. Tell me: since when? Fever? Headache? Let me check you.', choices: [
        { label: 'Consultation and treatment', price: fee, note: 'Health +30', sit: true, seconds: 6, effect: need({ health: 30 }), said: 'The doctor listened, checked your chest and eyes, and wrote a prescription. "Go to the pharmacy."' },
        { label: 'Full check-up with tests', price: fee * 3, note: 'Health +45', sit: true, seconds: 8, effect: need({ health: 45 }), said: 'Blood test, urine test, a full check. "You are strong. Eat well and rest."' },
      ] },
      { id: 'specialist', name: '👩‍⚕️ See the specialist', at: [ROOMS[1], -8.6], stand: [ROOMS[1] + 1.3, -7.0], who: s.specialist, role: `Specialist · ${opts.name}`, text: 'Good afternoon. Your referral? Sit down and let me look at you properly.', choices: [
        { label: 'Specialist consultation', price: fee * 2, note: 'Health +40', sit: true, seconds: 7, effect: need({ health: 40 }), said: 'A careful hour. "Come back in two weeks."' },
      ] },
      { id: 'lab', name: '🧪 Laboratory', at: [-11.5, -1.6], stand: [-11.5, -0.4], who: s.lab, role: `Laboratory · ${opts.name}`, text: 'Good day. Which test? Malaria parasite, full blood count, typhoid? Sit, give me your finger.', choices: [
        { label: 'Malaria test (MP)', price: 3000, note: 'Results in minutes', arms: 'reach', seconds: 4, effect: need({ health: 2 }), said: 'A prick on the finger, a slide under the microscope. "Malaria plus. Go and see the doctor."' },
        { label: 'Full blood count', price: 6500, note: 'Health +3', arms: 'reach', seconds: 5, effect: need({ health: 3 }), said: 'A tube of blood, a plaster. "Your blood is good."' },
      ] },
      { id: 'pharmacy', name: '💊 Pharmacy', at: [12.4, 2.6], stand: [12.4, 3.8], who: s.pharmacist, role: `Pharmacy · ${opts.name}`, text: 'Good day. Prescription, please. If you have none, I can give you something small for pain or fever.', choices: [
        buy('Malaria treatment', 6500, medicine('malaria_pack', 'Malaria treatment pack', 6500, 'Three days of tablets. Finish the dose.'), '"Three days, morning and night. Finish the dose."'),
        buy('Paracetamol', 1000, medicine('paracetamol', 'Paracetamol', 1000, 'For headache and fever.'), 'A strip of paracetamol.'),
        buy('Antibiotics course', 8500, medicine('antibiotics', 'Antibiotics course', 8500, 'Seven days. Finish them.'), '"Seven days. Don\'t stop when you feel better."'),
        buy('Multivitamins', 3500, medicine('multivitamin', 'Multivitamins', 3500, 'One a day.'), 'One a day, after food.'),
      ] },
      { id: 'ward', name: '🛏️ Admission', at: [BEDS[2], BED_Z], stand: [BEDS[2] + 1.35, BED_Z + 1.4], who: s.nurse, role: `Ward · ${opts.name}`, text: 'The doctor says you should stay the night. We have a bed for you.', choices: [
        { label: 'Be admitted overnight', price: fee * 3, note: 'Health +80, Energy full', sit: true, seconds: 8, effect: (be) => { need({ health: 80 })(be as never); (be as unknown as { rest(e: number, h: number): void }).rest(100, 20); }, said: 'A drip, a good night\'s rest, the nurse checking you every two hours. You walk out strong.' },
      ] },
    ],
  };
}
