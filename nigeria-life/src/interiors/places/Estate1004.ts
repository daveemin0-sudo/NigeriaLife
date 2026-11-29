import * as THREE from 'three';
import type { Builder } from '../../world/kit/ArchKit';
import type { PlaceSpec, PlaceInterior } from './PlaceInterior';
import { Kit, M, signMesh } from '../airport/TerminalKit';
import { realFloor, relight, diningChair, diningTable } from '../mall/MallKit';
import { addSeats, chairsRound, type Seat } from './PlaceSeats';

/**
 * 1004 Estate, Victoria Island, inside: the estate office on the ground floor of a block, the
 * agent's desk with the floor plans, and the show flat beside it (a sitting room with deep sofas
 * and a TV, a dining table, the open kitchen, the balcony doors onto the lagoon). The agent rents
 * and sells the flats; the show flat's sofas and chairs can be sat on.
 */

const W = 12;
const L = 9;
const H = 3.4;

function allSeats(): Seat[] {
  const seats: Seat[] = [];
  for (const t of [-0.8, 0, 0.8]) seats.push({ x: -6 + t, z: 1.6, yaw: Math.PI, top: 0.44, group: 'sofa', forward: 0.22 });
  for (const t of [-0.55, 0.55]) seats.push({ x: -8.7, z: -0.4 + t, yaw: Math.PI / 2, top: 0.44, group: 'sofa_side', forward: 0.22 });
  seats.push(...chairsRound(-5.5, -5.6, 1.8, 0.9, 0, 'dining'));
  seats.push({ x: 6.2, z: -2.3, yaw: Math.PI, top: 0.46, group: 'agent', from: [7, -2.3] }, { x: 7.4, z: -2.3, yaw: Math.PI, top: 0.46, group: 'agent', from: [8.2, -2.3] });
  return seats;
}
const SEATS = allSeats();

function build(b: Builder, group: THREE.Group): void {
  const k = new Kit();
  const signs = new THREE.Group();
  const sofa = new THREE.MeshStandardMaterial({ color: 0xd6cfc4, roughness: 0.9 });
  const cushion = new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.9 });
  // The partition between the office (right) and the show flat (left), its doorway
  k.box(M.plaster, 0.15, H, 6, 1.5, 0, -6).box(M.plaster, 0.15, H, 4.5, 1.5, 0, 6.75);
  b.occupy(1.42, 1.58, -L, -3, H);
  b.occupy(1.42, 1.58, 4.5, L, H);
  // The show flat: a rug, the sofas round a glass table, the TV on its wall unit
  k.box(new THREE.MeshStandardMaterial({ color: 0xe7e5e4, roughness: 1 }), 4.6, 0.02, 3.6, -6.5, 0, 0);
  k.soft(sofa, 2.6, 0.42, 0.9, -6, 0, 1.6, 0.1).soft(sofa, 2.6, 0.55, 0.22, -6, 0.42, 1.95, 0.08);
  for (const t of [-0.8, 0, 0.8]) k.soft(cushion, 0.5, 0.4, 0.12, -6 + t, 0.45, 1.8, 0.05);
  k.soft(sofa, 0.9, 0.42, 1.8, -8.7, 0, -0.4, 0.1).soft(sofa, 0.22, 0.55, 1.8, -9.05, 0.42, -0.4, 0.08);
  b.occupy(-7.3, -4.7, 1.15, 2.05, 0.44);
  b.occupy(-9.15, -8.25, -1.3, 0.5, 0.44);
  k.box(M.glassShelf, 1.4, 0.04, 0.8, -6.2, 0.4, -0.3).box(M.chrome, 1.3, 0.4, 0.05, -6.2, 0, -0.3);
  b.occupy(-6.9, -5.5, -0.7, 0.1, 0.42);
  k.box(M.woodDark, 3, 0.5, 0.45, -6.2, 0, -2.6).box(M.black, 2.2, 1.25, 0.06, -6.2, 0.9, -2.75);
  const tv = new THREE.Mesh(new THREE.PlaneGeometry(2.05, 1.12), new THREE.MeshBasicMaterial({ color: 0x0ea5e9, toneMapped: false }));
  tv.position.set(-6.2, 1.52, -2.71);
  group.add(tv);
  b.occupy(-7.7, -4.7, -2.85, -2.35, 0.5);
  // The dining table and its chairs, the open kitchen along the back wall
  diningTable(k, -5.5, -5.6, 1.8, 0.9, 0, M.woodDark);
  b.occupy(-6.4, -4.6, -6.05, -5.15, 0.76);
  for (const s of SEATS.filter((s) => s.group === 'dining')) { diningChair(k, s, sofa, M.metalDark); b.occupy(s.x - 0.23, s.x + 0.23, s.z - 0.22, s.z + 0.22, 0.46); }
  k.box(M.solid, 5, 0.9, 0.65, -8.5 + 2.5, 0, -L + 0.35).box(M.floorDark, 5.05, 0.05, 0.7, -6, 0.9, -L + 0.35);
  k.box(M.woodDark, 5, 0.7, 0.35, -6, 1.6, -L + 0.2).box(M.steel, 0.8, 1.9, 0.65, -9.8, 0, -L + 0.35);
  b.occupy(-10.2, -3.5, -L, -L + 0.7, 1.9);
  // The balcony doors along the left wall: glass, the lagoon outside
  k.box(M.glass, 0.04, 2.5, 6, -W + 0.06, 0, -1.5);
  const view = new THREE.Mesh(new THREE.PlaneGeometry(6, 2.4), new THREE.MeshBasicMaterial({ color: 0x7dd3fc, toneMapped: false }));
  view.position.set(-W + 0.03, 1.25, -1.5);
  view.rotation.y = Math.PI / 2;
  group.add(view);
  // The estate office: the agent's desk, the floor plans on the wall, the scale model of the estate
  k.box(M.wood, 2.4, 0.05, 1.0, 6.8, 0.74, -3.4).box(M.woodDark, 2.3, 0.74, 0.9, 6.8, 0, -3.4);
  k.box(M.screen, 0.5, 0.32, 0.03, 6.4, 0.8, -3.75);
  b.occupy(5.6, 8.0, -3.9, -2.9, 0.8);
  for (const s of SEATS.filter((s) => s.group === 'agent')) { diningChair(k, s, M.leatherTan); b.occupy(s.x - 0.23, s.x + 0.23, s.z - 0.22, s.z + 0.22, 0.46); }
  for (let i = 0; i < 4; i++) {
    const plan = signMesh([['2-BEDROOM', '3-BEDROOM', '4-BEDROOM', 'PENTHOUSE'][i], ['₦6.5m a year', '₦9m a year', '₦14m a year', '₦38m a year'][i]], 1.6, 1.1, { bg: '#f8fafc', fg: '#0f172a', density: 140, accent: '#0f766e' });
    plan.position.set(4 + i * 1.9, 1.9, -L + 0.06);
    signs.add(plan);
  }
  k.box(M.floorDark, 2.4, 0.85, 1.6, 7, 0, 3);
  for (let i = 0; i < 4; i++) k.box(M.solid, 0.35, 0.6 + (i % 2) * 0.3, 0.45, 6.4 + (i % 2) * 1.1, 0.85, 2.5 + Math.floor(i / 2) * 1.0);
  k.box(M.glass, 2.3, 0.9, 1.5, 7, 0.85, 3);
  b.occupy(5.8, 8.2, 2.2, 3.8, 1.75);
  const name = signMesh(['1004 ESTATE', 'Victoria Island · Sales & lettings'], 4, 0.8, { bg: '#0f766e', fg: '#ffffff', density: 130 });
  name.position.set(7, 2.8, -L + 0.06);
  signs.add(name);
  group.add(k.build('1004 office'), signs);
}

function attach(room: PlaceInterior): void {
  realFloor(room, 2 * W, 2 * L, M.wood, 1.6);
  relight(room, [[-6, H - 0.4, -1], [6, H - 0.4, -1]]);
  addSeats(room, SEATS.filter((s) => s.group.startsWith('sofa')), { name: '🛋️ Show flat sofa', description: 'Sit in the show flat.' });
  addSeats(room, SEATS.filter((s) => s.group === 'dining'), { name: '🪑 Dining table', description: 'Sit at the dining table.' });
  addSeats(room, SEATS.filter((s) => s.group === 'agent'), { name: '🪑 Agent\'s desk', description: 'Sit across from the agent.' });
}

export const ESTATE_1004: PlaceSpec = {
  key: 'estate-1004',
  name: '1004 Estate',
  district: 'Victoria Island · flats',
  room: { width: 2 * W, length: 2 * L, height: H, floor: 0xd6c3a1, wall: 0xf5f1ea },
  build,
  attach,
  staff: [
    { name: 'Mrs Bassey', title: 'Estate agent', at: [6.8, -4.4], facing: 0, outfit: 0x0f766e, gender: 'female', says: 'Welcome to 1004. Looking to rent or buy?' },
  ],
  stations: [
    { id: 'agent', name: '🏢 Estate agent', at: [6.8, -3.4], stand: [6.8, -1.6], who: 'Mrs Bassey', role: 'Sales & lettings · 1004 Estate', text: 'Welcome to 1004 Estate! Two, three and four bedrooms, and the penthouses on the top floors: 24-hour power, water, security, the pool and the gym. Rent or buy?', choices: [
      { label: 'See the flats to rent or buy', note: 'Opens Property', open: 'app:property' },
      { label: 'Ask about the service charge', note: 'Information', arms: 'talk', seconds: 2, said: '"₦1.8m a year: power, water, security, cleaning, the pool and the gym. Diesel is included."' },
    ] },
  ],
};
