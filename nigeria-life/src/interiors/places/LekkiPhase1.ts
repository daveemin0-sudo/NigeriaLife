import * as THREE from 'three';
import type { Builder } from '../../world/kit/ArchKit';
import type { PlaceSpec, PlaceInterior } from './PlaceInterior';
import { Kit, M, signMesh } from '../airport/TerminalKit';
import { realFloor, relight, diningChair, planter } from '../mall/MallKit';
import { addSeats, type Seat } from './PlaceSeats';

/**
 * Lekki Phase 1, inside the gate: the estate office. The residents' association desk on the left
 * (gate passes, the estate dues, the rules), the property agent's desk on the right (houses and
 * terraces to rent and buy), the big model of the estate on its table in the middle with the
 * duplexes, the roads and the lagoon, the map on the wall, the sofas by the window.
 */

const W = 12;
const L = 9;
const H = 3.4;

function allSeats(): Seat[] {
  const seats: Seat[] = [];
  // The third place on the sofa is taken (see regulars)
  for (const t of [-0.8, 0]) seats.push({ x: 6 + t, z: 6.6, yaw: Math.PI, top: 0.44, group: 'sofa', forward: 0.22 });
  for (const t of [-0.8, 0, 0.8]) seats.push({ x: -8.6, z: 5 + t, yaw: Math.PI / 2, top: 0.44, group: 'corner', forward: 0.22 }, { x: -4.6, z: 5 + t, yaw: -Math.PI / 2, top: 0.44, group: 'corner', forward: 0.22 });
  seats.push({ x: -6.4, z: -4.3, yaw: Math.PI, top: 0.46, group: 'association', from: [-5.6, -4.3] });
  seats.push({ x: 6.2, z: -4.3, yaw: Math.PI, top: 0.46, group: 'agent', from: [7, -4.3] }, { x: 7.4, z: -4.3, yaw: Math.PI, top: 0.46, group: 'agent', from: [8.2, -4.3] });
  return seats;
}
const SEATS = allSeats();

function build(b: Builder, group: THREE.Group): void {
  const k = new Kit();
  const signs = new THREE.Group();
  const navy = new THREE.MeshStandardMaterial({ color: 0x1e3a5f, roughness: 0.5 });
  const sofa = new THREE.MeshStandardMaterial({ color: 0xcfc6b8, roughness: 0.9 });
  // The name and the estate map on the back wall
  const name = signMesh(['LEKKI PHASE 1', 'Estate office · Residents\' association · Sales & lettings'], 6, 1.1, { bg: '#1e3a5f', fg: '#ffffff', density: 120, accent: '#16a34a' });
  name.position.set(0, 2.6, -L + 0.06);
  signs.add(name);
  const map = signMesh(['ESTATE MAP', 'Admiralty Way · Fola Osibo · Freedom Way · Admiralty Circle'], 3.6, 1.2, { bg: '#ecfccb', fg: '#14532d', density: 120, accent: '#0ea5e9' });
  map.position.set(0, 1.3, -L + 0.06);
  signs.add(map);
  // The residents' association desk (left) and the agent's desk (right)
  for (const x of [-6.4, 6.8]) {
    k.box(M.wood, 2.4, 0.05, 1.0, x, 0.74, -5.4).box(M.woodDark, 2.3, 0.74, 0.9, x, 0, -5.4);
    k.box(M.screen, 0.5, 0.32, 0.03, x - 0.4, 0.8, -5.75);
    b.occupy(x - 1.2, x + 1.2, -5.9, -4.9, 0.8);
  }
  for (const s of SEATS.filter((s) => s.group === 'association' || s.group === 'agent')) { diningChair(k, s, M.leatherTan); b.occupy(s.x - 0.23, s.x + 0.23, s.z - 0.22, s.z + 0.22, 0.46); }
  const rules = signMesh(['ESTATE RULES', 'No okada · No hawking · Gate closes 12 midnight'], 2.6, 1.1, { bg: '#f8fafc', fg: '#0f172a', density: 130, accent: '#1e3a5f' });
  rules.position.set(-6.4, 1.9, -L + 0.06);
  signs.add(rules);
  for (let i = 0; i < 3; i++) {
    const plan = signMesh([['4-BED TERRACE', '5-BED DETACHED', 'PLOT, 600 m²'][i], ['₦12m a year · ₦280m', '₦25m a year · ₦650m', '₦450m'][i]], 1.6, 1.1, { bg: '#f8fafc', fg: '#0f172a', density: 140, accent: '#16a34a' });
    plan.position.set(4.6 + i * 1.9, 1.9, -L + 0.06);
    signs.add(plan);
  }
  // The model of the estate: green board, grey roads, white duplexes with red roofs, blue lagoon
  k.box(M.woodDark, 4.4, 0.85, 2.8, 0, 0, 0);
  k.box(M.green, 4.3, 0.04, 2.7, 0, 0.85, 0);
  k.box(new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.2 }), 4.3, 0.05, 0.5, 0, 0.86, -1.1);
  for (const z of [-0.3, 0.7]) k.box(M.metalDark, 4.2, 0.05, 0.18, 0, 0.87, z);
  k.box(M.metalDark, 0.18, 0.05, 1.6, 0, 0.87, 0.2);
  for (let i = 0; i < 12; i++) {
    const x = -1.8 + (i % 6) * 0.72;
    const z = i < 6 ? 0.2 : 1.15;
    k.box(M.solid, 0.32, 0.2, 0.26, x, 0.88, z).box(M.red, 0.34, 0.06, 0.28, x, 1.08, z);
  }
  k.box(M.glass, 4.35, 0.5, 2.75, 0, 0.9, 0);
  b.occupy(-2.25, 2.25, -1.45, 1.45, 1.4);
  // The sofas by the front window (to the side of the door), a low table, plants
  k.soft(sofa, 2.6, 0.42, 0.9, 6, 0, 6.6, 0.1).soft(sofa, 2.6, 0.55, 0.22, 6, 0.42, 6.95, 0.08);
  b.occupy(4.7, 7.3, 6.15, 7.1, 0.44);
  k.box(M.glassShelf, 1.4, 0.04, 0.7, 6, 0.4, 5.3).box(M.chrome, 1.3, 0.4, 0.05, 6, 0, 5.3);
  b.occupy(5.3, 6.7, 4.95, 5.65, 0.42);
  // The residents' corner across from it: two sofas face to face, a low table
  k.soft(sofa, 0.9, 0.42, 2.6, -8.6, 0, 5, 0.1).soft(sofa, 0.22, 0.55, 2.6, -8.95, 0.42, 5, 0.08);
  k.soft(sofa, 0.9, 0.42, 2.6, -4.6, 0, 5, 0.1).soft(sofa, 0.22, 0.55, 2.6, -4.25, 0.42, 5, 0.08);
  b.occupy(-9.1, -8.15, 3.7, 6.3, 0.44);
  b.occupy(-5.05, -4.1, 3.7, 6.3, 0.44);
  k.box(M.glassShelf, 0.7, 0.04, 1.4, -6.6, 0.4, 5).box(M.chrome, 0.05, 0.4, 1.3, -6.6, 0, 5);
  b.occupy(-6.95, -6.25, 4.3, 5.7, 0.42);
  k.box(navy, 5.6, 0.02, 3.4, -6.6, 0, 5);
  // Along the right wall: the brochure rack and the water dispenser
  k.box(M.woodDark, 0.35, 1.7, 1.6, W - 0.25, 0, 1);
  for (let r = 0; r < 3; r++) for (let i = 0; i < 4; i++) k.box(i % 2 ? M.solid : M.green, 0.04, 0.32, 0.26, W - 0.45, 0.45 + r * 0.45, 0.45 + i * 0.37);
  b.occupy(W - 0.5, W, 0.2, 1.8, 1.7);
  k.box(M.solid, 0.4, 1.05, 0.4, W - 0.3, 0, 3).soft(M.glass, 0.3, 0.4, 0.3, W - 0.3, 1.05, 3, 0.1);
  b.occupy(W - 0.55, W, 2.75, 3.25, 1.4);
  for (const [x, z] of [[3.6, 7.6], [8.6, 7.6], [-2.6, 7.6], [-10.9, 7.6], [-10.9, -3], [10.9, -2]] as const) {
    planter(k, x, z, 0.9, 0.9);
    b.occupy(x - 0.45, x + 0.45, z - 0.45, z + 0.45, 2.2);
  }
  k.box(navy, 3.4, 0.02, 2.4, 6, 0, 5.8);
  group.add(k.build('lekki estate office'), signs);
}

function attach(room: PlaceInterior): void {
  realFloor(room, 2 * W, 2 * L, M.terrazzo, 1.4);
  relight(room, [[-5, H - 0.4, -2], [5, H - 0.4, -2]]);
  addSeats(room, SEATS.filter((s) => s.group === 'sofa'), { name: '🛋️ Sofa', description: 'Sit and wait.' });
  addSeats(room, SEATS.filter((s) => s.group === 'corner'), { name: '🛋️ Residents\' corner', description: 'Sit with the residents.' });
  addSeats(room, SEATS.filter((s) => s.group === 'association'), { name: '🪑 Association desk', description: 'Sit across from the estate secretary.' });
  addSeats(room, SEATS.filter((s) => s.group === 'agent'), { name: '🪑 Agent\'s desk', description: 'Sit across from the agent.' });
}

export const LEKKI_PHASE_1: PlaceSpec = {
  key: 'lekki-phase-1',
  name: 'Lekki Phase 1',
  district: 'Lekki · estate office',
  room: { width: 2 * W, length: 2 * L, height: H, floor: 0xd6c3a1, wall: 0xf5f1ea },
  build,
  attach,
  regulars: [
    { at: [6.8, 6.65], facing: Math.PI, outfit: 0x7c3aed, gender: 'female', sit: true },
  ],
  staff: [
    { name: 'Mr Nwosu', title: 'Estate secretary', at: [-6.4, -6.4], facing: 0, outfit: 0x1e3a5f, gender: 'male', says: 'Good day. Residents\' association: passes, dues and rules.' },
    { name: 'Miss Oyin', title: 'Property agent', at: [6.8, -6.4], facing: 0, outfit: 0x16a34a, gender: 'female', says: 'Lekki Phase 1, the best address on this side. Rent or buy?' },
  ],
  stations: [
    { id: 'agent', name: '🏡 Property agent', at: [6.8, -5.4], stand: [6.8, -3.4], who: 'Miss Oyin', role: 'Sales & lettings · Lekki Phase 1', text: 'Terraces, detached duplexes and the odd plot: Admiralty Way, Fola Osibo, all inside the gate. Rent or buy?', choices: [
      { label: 'See the houses to rent or buy', note: 'Opens Property', open: 'app:property' },
      { label: 'Ask about the area', note: 'Information', arms: 'talk', seconds: 2, said: '"Restaurants on Admiralty Way, the Circle Mall, the beach at the end of the road. And the gate is manned day and night."' },
    ] },
    { id: 'association', name: '📋 Residents\' association', at: [-6.4, -5.4], stand: [-6.4, -3.4], who: 'Mr Nwosu', role: 'Estate secretary · Lekki Phase 1', text: 'The Lekki Phase 1 Residents\' Association. Gate stickers, visitors\' passes, the security levy and the rules of the estate.', choices: [
      { label: 'Ask about the estate dues', note: 'Information', arms: 'talk', seconds: 2, said: '"₦250,000 a year for every house: security, the gates, the street lights and the drains."' },
      { label: 'Ask about the rules', note: 'Information', arms: 'talk', seconds: 2, said: '"No okada inside, no hawkers, no loud parties after midnight. Visitors sign in at the gate."' },
    ] },
  ],
};
