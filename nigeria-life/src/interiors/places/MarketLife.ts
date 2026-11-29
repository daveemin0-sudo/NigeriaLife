import * as THREE from 'three';
import type { PlaceInterior } from './PlaceInterior';
import { Kit, M } from '../airport/TerminalKit';
import { MallCrowd, MallPlayer, type CrowdSpot } from '../mall/MallCrowd';
import { SignSheet } from '../../world/kit/SignSheet';
import { relight } from '../mall/MallKit';

/**
 * Balogun's life, added to the market's room: a board over every stall with the seller's name,
 * tarpaulins strung between poles over the aisles, more stalls round the edges (cloth, shoes and
 * bags, plastics, provisions) under umbrellas, headpans and baskets, and the crowd: buyers going
 * from stall to stall, haggling, porters with loads. The sellers at their stalls speak first.
 */

/** The stalls laid out by the market's own build: their middles, and who sells there */
const STALLS: Array<[number, number, string, string, string]> = [
  [-11, -8, 'MAMA BISI', 'Pepper · Tomato · Onion', '#dc2626'], [-5, -8, 'ALHAJI SANI', 'Rice · Beans · Garri', '#16a34a'],
  [1, -8, 'IYA RASHEED', 'Yam · Plantain', '#f59e0b'], [7, -8, 'MUSA BUTCHER', 'Beef · Goat · Shaki', '#7f1d1d'],
  [-11, -1, 'MAMA EBI', 'Fish · Panla · Catfish', '#0369a1'], [-5, -1, 'MAMA NGOZI', 'Spices · Crayfish · Ogiri', '#ea580c'],
  [1, -1, 'OGA FEMI', 'Palm oil · Groundnut oil', '#ca8a04'], [7, -1, 'ALHAJA KUDI', 'Lace · Ankara · Aso-oke', '#7c3aed'],
];
/** Stalls round the edges, for the look of the market (no station) */
const EDGE: Array<[number, number, number, string, string, string]> = [
  [-15, -11.2, 0, 'SHOES & BAGS', 'Ladies · Gents', '#be185d'], [-15, -5.2, 0, 'PLASTICS', 'Buckets · Bowls · Coolers', '#0ea5e9'],
  [-15, 0.8, 0, 'PROVISIONS', 'Milk · Sugar · Noodles', '#15803d'], [14.2, -11.2, Math.PI, 'ANKARA PALACE', 'Wax · Hollandais', '#a21caf'],
  [14.2, -5.2, Math.PI, 'GELE & HEADTIE', 'Aso-oke · Damask', '#c2410c'], [14.2, 0.8, Math.PI, 'POS · TRANSFER', 'Cash out ₦200', '#1e3a8a'],
];

export function attachMarket(room: PlaceInterior): void {
  const g = room.group;
  relight(room, [[-6, 5, -3], [6, 5, 3]]);
  const k = new Kit();
  const sheet = new SignSheet();
  for (const [x, z, name, sub, bg] of STALLS) sheet.add([name, sub], bg, '#ffffff', 2.3, 0.6, x, 2.95, z + 0.6, 0);
  // Tarpaulins over the two aisles, on poles
  for (const z of [-4.6, 2.4]) {
    for (const x of [-13, -4, 5, 13]) k.cyl(M.metalDark, 0.04, 0.04, 3.4, x, 0, z, 6);
    // See-through from above, so the stalls under them still show
    k.box(new THREE.MeshStandardMaterial({ color: z < 0 ? 0x1d4ed8 : 0xea580c, roughness: 0.9, side: THREE.DoubleSide, transparent: true, opacity: 0.32, depthWrite: false }), 27, 0.03, 3.2, 0, 3.4, z, 0, 0.05);
  }
  // Edge stalls: a table under an umbrella, goods on it, a board over it
  EDGE.forEach(([x, z, yaw, name, sub, bg], i) => {
    k.box(M.woodDark, 1.2, 0.85, 2.4, x, 0, z, yaw);
    const colours = [M.red, M.yellow, M.green, M.solid, M.black];
    for (let j = 0; j < 8; j++) k.box(colours[(i + j) % colours.length], 0.3, 0.12 + (j % 3) * 0.05, 0.25, x - 0.3 + (j % 2) * 0.45, 0.86, z - 1.0 + Math.floor(j / 2) * 0.55);
    k.cyl(M.metalDark, 0.03, 0.03, 2.5, x + (yaw ? -0.7 : 0.7), 0, z, 6);
    k.geo([M.red, M.yellow, M.green][i % 3], new THREE.ConeGeometry(1.5, 0.5, 8), x + (yaw ? -0.7 : 0.7), 2.55, z);
    room.block(x, z, 0.62, 1.22, 0.9);
    sheet.add([name, sub], bg, '#ffffff', 2.2, 0.55, x + (yaw ? -0.62 : 0.62), 1.6, z, yaw ? -Math.PI / 2 : Math.PI / 2);
  });
  // Headpans and baskets of goods set down in the aisle edges
  for (let i = 0; i < 10; i++) {
    const x = -12 + i * 2.6;
    k.cyl(M.steel, 0.32, 0.22, 0.12, x, 0, 5.5, 14);
    k.geo([M.red, M.yellow, M.leaf][i % 3], new THREE.SphereGeometry(0.26, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), x, 0.12, 5.5);
  }
  g.add(k.build('market life'));
  const signs = sheet.build('market boards');
  if (signs) g.add(signs);

  // The crowd: buyers from stall to stall, porters, people at the edge stalls
  const nodes: Array<[number, number]> = [];
  const links: Array<[number, number]> = [];
  for (const x of [-13.4, -8, -2, 4, 10, 13.2]) for (const z of [11.5, 4.6, 2.4, -4.6]) nodes.push([x, z]);
  const per = 4;
  for (let c = 0; c < 6; c++) for (let r = 0; r < per; r++) {
    const i = c * per + r;
    if (r + 1 < per) links.push([i, i + 1]);
    if (c + 1 < 6) links.push([i, i + per]);
  }
  const spots: CrowdSpot[] = [];
  for (const [x, z] of STALLS) spots.push({ x: x + 0.6, z: z + 1.6, yaw: Math.PI, group: 'mall', stay: [5, 12], mode: 'talk' });
  for (const [x, z, yaw] of EDGE) spots.push({ x: x + (yaw ? -1.4 : 1.4), z, yaw: yaw ? Math.PI / 2 : -Math.PI / 2, group: 'mall', stay: [4, 10] });
  spots.push({ x: 10, z: 11.6, yaw: Math.PI, group: 'mall', stay: [6, 12], mode: 'talk' });
  const door = nodes.findIndex(([x, z]) => x === -2 && z === 11.5);
  const crowd = new MallCrowd({
    nodes, links, doors: [door], spots, seats: [],
    shoppers: 0, walkers: 18,
    playerAt: () => MallPlayer.at(),
    origin: g.position,
  });
  g.add(crowd.group);
  room.crowds.push(crowd);
  room.ticks.push((delta) => crowd.update(delta));
}
