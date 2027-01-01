import * as THREE from 'three';
import type { Builder } from '../../world/kit/ArchKit';
import type { PlaceSpec, PlaceInterior } from './PlaceInterior';
import { Kit, M, signMesh } from '../airport/TerminalKit';
import { MallCrowd, MallPlayer, type CrowdSpot } from '../mall/MallCrowd';
import { realFloor, relight, diningChair } from '../mall/MallKit';
import { addSeats, type Seat } from './PlaceSeats';

/**
 * Chevron Nigeria's headquarters on the Lekki side, inside: a lobby two floors high in marble and
 * glass, the company's name on the wall behind the reception, the security turnstiles, a model of an
 * offshore platform under glass, the screens showing the day's production, the waiting lounge, the
 * HR office (vacancies, the graduate programme, staff housing) and the engineering floor where the
 * work is done. Only the qualified are taken on; the pay is the best in Lagos.
 */

const W = 16;
const L = 12;
const H = 7;
/** The engineers' workstations on the left, the HR office on the right */
export const DESKS: Array<[number, number]> = [[-13, -8], [-10, -8], [-13, -5], [-10, -5]];
const LOUNGE: Array<[number, number]> = [[-11, 2.5], [-11, 6]];

function allSeats(): Seat[] {
  const seats: Seat[] = [];
  LOUNGE.forEach(([x, z], i) => { for (const t of [-0.7, 0, 0.7]) seats.push({ x: x + t, z, yaw: Math.PI / 2 * 0 + (i ? Math.PI : 0), top: 0.44, group: `lounge_${i}`, forward: 0.04 }); });
  seats.push({ x: 11, z: -6.2, yaw: Math.PI, top: 0.46, group: 'hr', from: [11.7, -6.2] }, { x: 12.2, z: -6.2, yaw: Math.PI, top: 0.46, group: 'hr', from: [12.9, -6.2] });
  return seats;
}
const SEATS = allSeats();

function build(b: Builder, group: THREE.Group): void {
  const k = new Kit();
  const signs = new THREE.Group();
  const navy = new THREE.MeshStandardMaterial({ color: 0x0c4a6e, roughness: 0.35, metalness: 0.3 });
  const red = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.4 });
  // The wall behind the reception: dark stone, the name lit on it
  k.box(M.floorDark, 12, H - 0.5, 0.12, 0, 0, -L + 0.06);
  const name = signMesh(['CHEVRON NIGERIA', 'Energy for Nigeria · Lekki'], 8, 1.6, { bg: '#0c4a6e', fg: '#ffffff', density: 120, accent: '#b91c1c' });
  name.position.set(0, 4.2, -L + 0.15);
  signs.add(name);
  // Reception: a long curved-looking desk of white stone with a navy band
  k.soft(M.solid, 6, 1.1, 1.0, 0, 0, -7.4, 0.3).box(navy, 6.05, 0.18, 1.02, 0, 0.75, -7.4);
  for (const x of [-1.5, 1.5]) k.box(M.screen, 0.5, 0.32, 0.03, x, 1.15, -7.7, Math.PI);
  b.occupy(-3, 3, -7.9, -6.9, 1.1);
  // The security turnstiles across the lobby: glass gates in a row, three ways through
  for (const x of [-6.6, -3.6, 3.6, 6.6]) {
    k.box(M.metal, 0.3, 1.0, 1.2, x, 0, -2.2).box(M.glass, 0.02, 0.9, 1.0, x - 0.6, 0.1, -2.2).box(M.glass, 0.02, 0.9, 1.0, x + 0.6, 0.1, -2.2);
    b.occupy(x - 0.2, x + 0.2, -2.8, -1.6, 1.0);
  }
  k.box(M.metal, 2.6, 1.0, 1.2, -8.6, 0, -2.2).box(M.metal, 2.6, 1.0, 1.2, 8.6, 0, -2.2);
  b.occupy(-9.9, -7.3, -2.8, -1.6, 1.0);
  b.occupy(7.3, 9.9, -2.8, -1.6, 1.0);
  // The model of an offshore platform under a glass case, on a plinth
  k.box(M.floorDark, 2.2, 0.9, 2.2, 6, 0, 3.5);
  k.box(new THREE.MeshStandardMaterial({ color: 0x0369a1, roughness: 0.2 }), 2.0, 0.05, 2.0, 6, 0.9, 3.5);
  for (const [dx, dz] of [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]]) k.box(M.yellow, 0.08, 0.7, 0.08, 6 + dx, 0.95, 3.5 + dz);
  k.box(M.metalDark, 1.3, 0.3, 1.3, 6, 1.6, 3.5).box(red, 0.12, 0.9, 0.12, 6.4, 1.9, 3.2).box(M.steel, 0.5, 0.25, 0.5, 5.7, 1.9, 3.8);
  k.box(M.glass, 2.1, 1.6, 2.1, 6, 0.9, 3.5);
  b.occupy(4.9, 7.1, 2.4, 4.6, 2.5);
  // The production screens on the right wall
  for (let i = 0; i < 3; i++) {
    const screen = signMesh([['BONNY LIGHT · 24,800 bbl/d', 'AGBAMI · 112,400 bbl/d', 'ESCRAVOS GAS · 680 MMscf/d'][i], 'Safety first · 412 days without incident'], 3, 1.6, { bg: '#020617', fg: '#22c55e', density: 110 });
    screen.position.set(W - 0.06, 3.2, 4 - i * 3.4);
    screen.rotation.y = -Math.PI / 2;
    signs.add(screen);
  }
  // The waiting lounge: navy leather sofas, a low table between them
  LOUNGE.forEach(([x, z], i) => {
    k.soft(navy, 2.3, 0.42, 0.85, x, 0, z, 0.1).soft(navy, 2.3, 0.55, 0.22, x, 0.42, z + (i ? 0.36 : -0.36), 0.08);
    b.occupy(x - 1.15, x + 1.15, z - 0.42, z + 0.42, 0.44);
  });
  k.box(M.floorDark, 1.6, 0.42, 0.9, -11, 0, 4.25);
  b.occupy(-11.8, -10.2, 3.8, 4.7, 0.42);
  // The engineering floor: four workstations with two screens each, chairs
  for (const [x, z] of DESKS) {
    k.box(M.solid, 1.8, 0.05, 0.8, x, 0.74, z).box(M.metalDark, 1.7, 0.74, 0.7, x, 0, z);
    for (const dx of [-0.35, 0.35]) k.box(M.screen, 0.55, 0.36, 0.03, x + dx, 0.82, z - 0.25);
    diningChair(k, { x, z: z + 0.75, yaw: Math.PI, top: 0.48 }, M.leather, M.metalDark);
    b.occupy(x - 0.9, x + 0.9, z - 0.4, z + 0.4, 0.8);
  }
  k.box(M.glass, 0.04, 2.8, 7, -7.5, 0, -7.5);
  b.occupy(-7.55, -7.45, -11, -4, 2.8);
  const eng = signMesh(['ENGINEERING', 'Subsurface · Facilities · HSE'], 3, 0.6, { bg: '#0c4a6e', fg: '#ffffff', density: 130 });
  eng.position.set(-11.5, 3.2, -L + 0.08);
  signs.add(eng);
  // The HR office: glass, a desk, two chairs for candidates
  k.box(M.glass, 0.04, 2.8, 7, 8.5, 0, -7.5).box(M.glass, 3, 2.8, 0.04, 10, 0, -4);
  b.occupy(8.45, 8.55, -11, -4.6, 2.8);
  b.occupy(8.5, 11.5, -4.05, -3.95, 2.8);
  k.box(M.wood, 2.2, 0.05, 0.9, 11.6, 0.74, -7.4).box(M.woodDark, 2.1, 0.74, 0.8, 11.6, 0, -7.4);
  k.box(M.screen, 0.5, 0.32, 0.03, 11.2, 0.8, -7.7);
  b.occupy(10.5, 12.7, -7.85, -6.95, 0.8);
  for (const s of SEATS.filter((s) => s.group === 'hr')) { diningChair(k, s, M.leatherTan); b.occupy(s.x - 0.23, s.x + 0.23, s.z - 0.22, s.z + 0.22, 0.46); }
  const hr = signMesh(['HUMAN RESOURCES', 'Careers · Graduate programme · Staff housing'], 3.4, 0.6, { bg: '#0c4a6e', fg: '#ffffff', density: 130 });
  hr.position.set(12, 3.2, -L + 0.08);
  signs.add(hr);
  // Plants in steel planters
  for (const [x, z] of [[-W + 1, L - 1.4], [W - 1, L - 1.4], [-4, -10.5], [4, -10.5]] as const) {
    k.box(M.metalDark, 0.8, 0.7, 0.8, x, 0, z);
    for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2; k.box(i % 2 ? M.leafLight : M.leaf, 0.12, 1.2, 0.5, x + Math.sin(a) * 0.2, 0.7, z + Math.cos(a) * 0.2, a, 0.6); }
    b.occupy(x - 0.45, x + 0.45, z - 0.45, z + 0.45, 0.7);
  }
  group.add(k.build('chevron lobby'), signs);
}

function attach(room: PlaceInterior): void {
  realFloor(room, 2 * W, 2 * L, M.floor, 2.4);
  relight(room, [[-6, H - 1, 0], [6, H - 1, -4], [-11, 4, -6]]);
  addSeats(room, SEATS.filter((s) => s.group.startsWith('lounge')), { name: '🛋️ Lounge', description: 'Wait in the lobby lounge.' });
  addSeats(room, SEATS.filter((s) => s.group === 'hr'), { name: '🪑 Interview chair', description: 'Sit across from HR.' });
  const spots: CrowdSpot[] = [
    { x: -1.5, z: -6.0, yaw: Math.PI, group: 'mall', stay: [5, 10], mode: 'talk' },
    { x: 6, z: 5.2, yaw: Math.PI, group: 'mall', stay: [5, 10] },
    { x: -5.1, z: -3.6, yaw: Math.PI, group: 'mall', stay: [2, 4] },
    { x: 5.1, z: -3.6, yaw: Math.PI, group: 'mall', stay: [2, 4] },
    { x: -11.5, z: -6.3, yaw: Math.PI, group: 'mall', stay: [8, 14] },
  ];
  const crowd = new MallCrowd({
      emptyHanded: true,
    nodes: [[0, 11], [0, 5], [-5.1, -0.4], [5.1, -0.4], [-5.1, -4.2], [5.1, -4.2], [0, -5.6], [-9, 0.3], [-11.5, -3.4]],
    links: [[0, 1], [1, 2], [1, 3], [2, 4], [3, 5], [4, 6], [5, 6], [2, 7], [4, 8], [1, 7]],
    doors: [0], spots, seats: [],
    shoppers: 0, walkers: 6,
    playerAt: () => MallPlayer.at(),
    origin: room.group.position,
  });
  room.group.add(crowd.group);
  room.crowds.push(crowd);
  room.ticks.push((delta) => crowd.update(delta));
}

export const CHEVRON_HQ: PlaceSpec = {
  key: 'chevron-hq',
  name: 'Chevron Nigeria',
  district: 'Lekki · oil and gas headquarters',
  room: { width: 2 * W, length: 2 * L, height: H, floor: 0xeeeeee, wall: 0xf1f5f9 },
  build,
  attach,
  staff: [
    { name: 'Folake', title: 'Reception', at: [-1.5, -8.3], facing: 0, outfit: 0x0c4a6e, gender: 'female', says: 'Good morning, welcome to Chevron.' },
    { name: 'Mr Okon', title: 'Security', at: [-8.6, -0.8], facing: 0, outfit: 0x1f2937, gender: 'male', cap: true, says: 'Your visitor badge, please.' },
    { name: 'Mr Tunde', title: 'HR officer', at: [11.6, -8.3], facing: 0, outfit: 0x0f172a, gender: 'male', tie: true, says: 'Careers or housing?' },
  ],
  stations: [
    { id: 'reception', name: '🛎️ Reception', at: [0, -7.4], stand: [0, -6.1], who: 'Folake', role: 'Reception · Chevron Nigeria', text: 'Good morning, welcome to Chevron Nigeria. Do you have an appointment? Let me give you a visitor badge.', choices: [
      { label: 'I am here about a job', note: 'Directions', arms: 'talk', seconds: 1.5, said: '"HR is through the gates on your right. Mrs Adebayo will see you."' },
      { label: 'Take a visitor badge', note: 'Free', arms: 'reach', seconds: 1.5, item: { id: 'chevron_badge', name: 'Chevron visitor badge', icon: '🪪', price: 0, category: 'document', usable: false, description: 'A visitor badge for the Chevron headquarters.' }, said: 'A badge on a lanyard. "Wear it at all times, please."' },
    ] },
    { id: 'hr', name: '💼 Human Resources', at: [11.6, -7.4], stand: [11.6, -5.4], who: 'Mr Tunde', role: 'HR officer · Chevron Nigeria', text: 'Good day. Chevron takes on engineers: you need the Civil Engineer certificate at level 3 before Mrs Adebayo will take you on. Staff get housing in the Chevron estate and the best pay in Lagos.', choices: [
      { label: 'What do I need to be hired?', note: 'Qualifications', arms: 'talk', seconds: 2, said: '"A Civil Engineer certificate, level 3, from the Courses app. Then come back and see Mrs Adebayo."' },
      { label: 'Staff housing in the Chevron estate', note: 'Opens Property', open: 'app:property' },
      { label: 'Study for the certificate', note: 'Opens Courses', open: 'app:courses' },
    ] },
  ],
};
