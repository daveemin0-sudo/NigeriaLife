import * as THREE from 'three';
import type { Builder } from '../../world/kit/ArchKit';
import type { PlaceSpec, PlaceInterior, StationChoice } from './PlaceInterior';
import { Kit, M, signMesh } from '../airport/TerminalKit';
import { MallCrowd, MallPlayer, type CrowdSpot } from '../mall/MallCrowd';
import { realFloor, relight } from '../mall/MallKit';
import { addSeats, type Seat } from './PlaceSeats';

/**
 * The Lagos State Police Command headquarters, inside: the charge room's counter with the desk
 * sergeant and the big diary, the complainants' bench, the notice boards ("Bail is free"), the cells
 * behind their bars with people sitting in them, the investigators' desks, the escort desk, the
 * DPO's door. Policemen about. Every bench can be sat on.
 */

const W = 13;
const L = 10;
const H = 4.2;
/** The cells, along the back left behind bars */
const CELLS = [-10.5, -6.5];
const need = (changes: Record<string, number>) => (backend: { modifyNeed(n: never, v: number): void }) => {
  for (const [k, v] of Object.entries(changes)) backend.modifyNeed(k as never, v);
};
const buy = (label: string, price: number, id: string, name: string, said: string, note: string): StationChoice => ({
  label, price, note, arms: 'reach', seconds: 2, said,
  item: { id, name, icon: '📜', price, category: 'document', usable: false, description: 'A clean police report, for jobs and visas.' },
});

/** The complainants' benches by the counter, and the bench inside each cell */
function allSeats(): Seat[] {
  const seats: Seat[] = [];
  for (const z of [3.2, 5.4]) for (let i = 0; i < 5; i++) seats.push({ x: -5.6 + i * 0.7, z, yaw: Math.PI, top: 0.46, group: `bench_${z}` });
  CELLS.forEach((x, c) => { for (let i = 0; i < 3; i++) seats.push({ x: x - 1 + i * 0.8, z: -L + 0.9, yaw: 0, top: 0.46, group: `cell_${c}` }); });
  return seats;
}
const SEATS = allSeats();
const CROWD_SEATS = SEATS.filter((s, i) => s.group.startsWith('cell') || i % 3 === 0);
const FREE = SEATS.filter((s) => !CROWD_SEATS.includes(s) && s.group.startsWith('bench'));

function build(b: Builder, group: THREE.Group): void {
  const k = new Kit();
  const signs = new THREE.Group();
  const navy = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.5 });
  const sign = (lines: string[], w: number, h: number, x: number, y: number, z: number, yaw = 0, bg = '#1e3a8a') => {
    const s = signMesh(lines, w, h, { bg, fg: '#ffffff', density: 130 });
    s.position.set(x, y, z);
    s.rotation.y = yaw;
    signs.add(s);
  };
  // The charge room counter: wood on a navy front, the diary, the phone, the sergeant's stool behind
  k.soft(navy, 7, 1.1, 0.8, -3, 0, -3.2, 0.04).box(M.woodDark, 7.1, 0.05, 0.9, -3, 1.1, -3.2);
  k.box(new THREE.MeshStandardMaterial({ color: 0xf5e6c8, roughness: 0.8 }), 0.6, 0.08, 0.45, -3.8, 1.15, -3.2).box(M.black, 0.25, 0.08, 0.2, -1.8, 1.15, -3.3);
  b.occupy(-6.5, 0.5, -3.6, -2.8, 1.1);
  sign(['CHARGE ROOM', 'Complaints · Statements · Bail'], 4, 0.8, -3, 2.9, -L + 0.06);
  sign(['BAIL IS FREE', 'Report any officer who asks you to pay'], 3.2, 0.9, 3.5, 1.9, -L + 0.06, 0, '#b91c1c');
  sign(['NIGERIA POLICE FORCE', 'Lagos State Command · Police is your friend'], 7, 0.9, 0, 3.6, -L + 0.06);
  // Notice boards and wanted posters on the left wall
  k.box(M.woodDark, 0.06, 1.3, 3.2, -W + 0.05, 1.2, 1.5);
  for (let i = 0; i < 6; i++) k.box([M.solid, M.yellow, M.solid][i % 3], 0.02, 0.4, 0.35, -W + 0.1, 1.4 + (i % 2) * 0.55, 0.4 + Math.floor(i / 2) * 1.0);
  // The complainants' benches
  for (const z of [3.2, 5.4]) {
    k.box(M.wood, 3.8, 0.06, 0.45, -4.2, 0.42, z).box(M.wood, 3.8, 0.4, 0.05, -4.2, 0.5, z + 0.22);
    for (const dx of [-1.7, 1.7]) k.box(M.metalDark, 0.05, 0.42, 0.4, -4.2 + dx, 0, z);
    b.occupy(-6.1, -2.3, z - 0.22, z + 0.3, 0.46);
  }
  // The cells along the back left: bars, a bench inside, a little window
  for (const x of CELLS) {
    for (let i = 0; i <= 14; i++) k.cyl(M.metalDark, 0.025, 0.025, 2.6, x - 1.75 + i * 0.25, 0, -L + 3.1, 6);
    k.box(M.metalDark, 3.6, 0.08, 0.08, x, 2.6, -L + 3.1).box(M.metalDark, 3.6, 0.08, 0.08, x, 1.2, -L + 3.1);
    k.box(M.plaster, 0.15, 2.8, 3, x + 1.85, 0, -L + 1.6);
    k.box(M.wood, 2.8, 0.06, 0.45, x, 0.42, -L + 0.75).box(M.metalDark, 2.8, 0.42, 0.4, x, 0, -L + 0.75);
    k.box(M.black, 0.6, 0.4, 0.05, x, 2.0, -L + 0.06);
    b.occupy(x - 1.85, x + 1.85, -L + 3.0, -L + 3.2, 2.6);
    b.occupy(x + 1.75, x + 1.95, -L, -L + 3.1, 2.8);
    b.occupy(x - 1.4, x + 1.4, -L + 0.5, -L + 1.0, 0.46);
  }
  b.occupy(-W, CELLS[0] - 1.85, -L, -L + 3.2, 2.8);
  sign(['CELLS', 'No visitors without the IPO'], 2.6, 0.5, -8.5, 2.95, -L + 3.15);
  // The investigators' desks on the right: files piled high, a typewriter still, an old computer
  for (const [x, z] of [[5.5, -5.5], [9, -5.5], [5.5, -1.5], [9, -1.5]] as const) {
    k.box(M.woodDark, 1.6, 0.05, 0.8, x, 0.74, z).box(M.metalDark, 1.5, 0.74, 0.7, x, 0, z);
    for (let i = 0; i < 4; i++) k.box([M.yellow, M.solid, M.green][i % 3], 0.35, 0.08, 0.28, x - 0.5, 0.79 + i * 0.08, z);
    k.box(M.screen, 0.4, 0.3, 0.3, x + 0.3, 0.79, z - 0.1);
    k.soft(M.leather, 0.45, 0.07, 0.45, x, 0.42, z - 0.75, 0.04).box(M.leather, 0.45, 0.45, 0.06, x, 0.48, z - 0.98);
    b.occupy(x - 0.8, x + 0.8, z - 0.4, z + 0.4, 0.8);
  }
  // The escort desk by the door, the DPO's office door, filing cabinets, the radio on the wall
  k.box(M.woodDark, 2.2, 0.05, 0.9, 7.5, 0.74, 4).box(navy, 2.1, 0.74, 0.8, 7.5, 0, 4);
  b.occupy(6.4, 8.6, 3.55, 4.45, 0.8);
  sign(['ESCORTS & CONVOYS'], 2.4, 0.45, 7.5, 2.4, 4.48, Math.PI);
  k.box(M.woodDark, 1.2, 2.3, 0.08, W - 1.5, 0, -L + 0.05);
  sign(['DPO'], 0.9, 0.35, W - 1.5, 2.55, -L + 0.12);
  for (let i = 0; i < 3; i++) k.box(M.metalDark, 0.5, 1.4, 0.6, W - 0.35, 0, -2 + i * 0.6);
  b.occupy(W - 0.65, W, -2.3, -0.3, 1.4);
  k.box(M.black, 0.3, 0.4, 0.12, -1, 2.0, -L + 0.08);
  group.add(k.build('police command'), signs);
}

function attach(room: PlaceInterior): void {
  realFloor(room, 2 * W, 2 * L, M.terrazzo, 1.6);
  relight(room, [[-4, H - 0.6, -1], [6, H - 0.6, -2]]);
  addSeats(room, FREE, { name: '🪑 Bench', description: 'Sit and wait to be called.' });
  room.busySeats.push(...CROWD_SEATS.map((s) => [s.x, s.z] as [number, number]));
  const spots: CrowdSpot[] = [
    { x: -4, z: -2.0, yaw: Math.PI, group: 'mall', stay: [6, 12], mode: 'talk' },
    { x: 7.5, z: 5.2, yaw: Math.PI, group: 'mall', stay: [5, 9], mode: 'talk' },
    { x: 7.2, z: -3.5, yaw: Math.PI, group: 'mall', stay: [6, 12] },
    { x: -8.5, z: -6.0, yaw: Math.PI, group: 'mall', stay: [6, 12], mode: 'talk' },
  ];
  const crowd = new MallCrowd({
      emptyHanded: true,
    nodes: [[0, 8.6], [0, 1.0], [-8.5, -4.6], [7.2, 1.0], [7.2, -3.5], [-4, -1.6]],
    links: [[0, 1], [1, 2], [1, 3], [3, 4], [1, 5], [2, 5]],
    doors: [0], spots,
    seats: CROWD_SEATS.map((s) => ({ x: s.x, z: s.z, yaw: s.yaw, y: 0 })),
    shoppers: 0, walkers: 4,
    playerAt: () => MallPlayer.at(),
    origin: room.group.position,
  });
  room.group.add(crowd.group);
  room.crowds.push(crowd);
  room.ticks.push((delta) => crowd.update(delta));
}

export const POLICE_COMMAND: PlaceSpec = {
  key: 'police-command',
  name: 'Lagos State Police Command',
  district: 'Ikeja · police headquarters',
  room: { width: 2 * W, length: 2 * L, height: H, floor: 0xd6d3d1, wall: 0xe8eef6 },
  build,
  attach,
  staff: [
    { name: 'Sgt. Danladi', title: 'Desk sergeant', at: [-3, -4.2], facing: 0, outfit: 0x0f172a, gender: 'male', cap: true, says: 'Yes? Wetin happen?' },
    { name: 'Inspector Bello', title: 'Escort desk', at: [7.5, 3.1], facing: 0, outfit: 0x0f172a, gender: 'male', cap: true, says: 'You need escort?' },
    { name: 'Corporal Ngozi', title: 'Investigating officer', at: [5.5, -6.4], facing: 0, outfit: 0x0f172a, gender: 'female', cap: true, says: 'Your statement, please.' },
  ],
  stations: [
    { id: 'desk', name: '👮 Charge room counter', at: [-3, -3.2], stand: [-3, -1.9], who: 'Sgt. Danladi', role: 'Desk sergeant · Charge room', text: 'Good day. Yes, wetin happen? You come report, or you come for somebody?', choices: [
      { label: 'Report a crime', note: 'Free', arms: 'talk', seconds: 3, effect: need({ social: 1 }), said: 'The sergeant writes it in the big diary: "We go look into am. Come back tomorrow."' },
      buy('Police character certificate', 3500, 'police_cert', 'Police character certificate', 'Stamped and signed. A clean report.', 'For jobs and visas'),
      { label: 'Ask about bail', note: 'Bail is free', arms: 'talk', seconds: 2, said: '"Bail is free. Bring a surety with a means of identification."' },
    ] },
    { id: 'escort', name: '🚨 Escorts & convoys', at: [7.5, 4], stand: [7.5, 5.3], who: 'Inspector Bello', role: 'Escort desk', text: 'For a big man moving round Lagos: we follow you, sirens on, and the road clears.', choices: [
      { label: 'A police escort, three days', note: '₦450,000 · a patrol van', open: 'escort:escort' },
      { label: 'A full convoy, three days', note: '₦3,600,000 · outriders, patrol van, two jeeps', open: 'escort:convoy' },
      { label: 'Dismiss / Cancel escort', note: 'Stand down active escort team', open: 'escort:cancel' },
    ] },
  ],
};
