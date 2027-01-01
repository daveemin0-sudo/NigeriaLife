import * as THREE from 'three';
import type { PlaceInterior } from './PlaceInterior';
import { Kit, M } from '../airport/TerminalKit';
import { MallCrowd, MallPlayer, type CrowdSpot } from '../mall/MallCrowd';
import { MARKET_HEAPS } from './PlaceFittings';
import { SignSheet } from '../../world/kit/SignSheet';
import { relight } from '../mall/MallKit';

/**
 * Balogun's life, added to the market's room: a board over every stall with the seller's name,
 * more stalls round the edges (cloth, shoes and bags, plastics, provisions), and the crowd: buyers going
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
  [-14.9, -11, 0, 'SHOES & BAGS', 'Ladies · Gents', '#be185d'], [-14.9, -5.2, 0, 'PLASTICS', 'Buckets · Bowls · Coolers', '#0ea5e9'],
  [-14.9, 0.8, 0, 'PROVISIONS', 'Milk · Sugar · Noodles', '#15803d'], [14.4, -11, Math.PI, 'ANKARA PALACE', 'Wax · Hollandais', '#a21caf'],
  [14.4, -5.2, Math.PI, 'GELE & HEADTIE', 'Aso-oke · Damask', '#c2410c'], [14.4, 0.8, Math.PI, 'POS · TRANSFER', 'Cash out ₦200', '#1e3a8a'],
];

export function attachMarket(room: PlaceInterior): void {
  const g = room.group;
  relight(room, [[-6, 5, -3], [6, 5, 3]]);
  const k = new Kit();
  const sheet = new SignSheet();
  for (const [x, z, name, sub, bg] of STALLS) sheet.add([name, sub], bg, '#ffffff', 2.3, 0.6, x, 2.72, z + 1.03, 0);
  // Edge stalls: a table under an umbrella, goods on it, a board over it
  EDGE.forEach(([x, z, yaw, name, sub, bg], i) => {
    k.box(M.woodDark, 1.2, 0.85, 2.4, x, 0, z, yaw);
    const colours = [M.red, M.yellow, M.green, M.solid, M.black];
    for (let j = 0; j < 8; j++) k.box(colours[(i + j) % colours.length], 0.3, 0.12 + (j % 3) * 0.05, 0.25, x - 0.3 + (j % 2) * 0.45, 0.86, z - 1.0 + Math.floor(j / 2) * 0.55);
    k.cyl(M.metalDark, 0.03, 0.03, 2.5, x + (yaw ? -0.7 : 0.7), 0, z, 6);
    k.geo([M.red, M.yellow, M.green][i % 3], new THREE.ConeGeometry(1.5, 0.5, 8), x + (yaw ? -0.7 : 0.7), 2.55, z);
    room.block(x, z, 0.62, 1.22, 0.9);
    sheet.add([name, sub], bg, '#ffffff', 2.2, 0.55, x + (yaw ? -1.03 : 1.03), 2.72, z, yaw ? -Math.PI / 2 : Math.PI / 2);
  });
  // (and the coolers set out before the plastics stall)
  room.block(-13.95, -5.2, 0.2, 1.1, 0.45);
  for (const [x, z] of MARKET_HEAPS) room.block(x, z, 0.4, 1.1, 0.98);
  const plain = k.build('market life');
  g.add(plain);
  room.standIns.push(plain);
  const signs = sheet.build('market boards');
  if (signs) g.add(signs);

  // The crowd: buyers from stall to stall, porters, people at the edge stalls
  const nodes: Array<[number, number]> = [];
  const links: Array<[number, number]> = [];
  // (the last way down the hall keeps off the goat pen's rails at the front, and the wholesaler behind)
  for (const x of [-13.4, -8, -2, 4, 10, 13.2]) for (const z of [11.8, 4.6, 2.4, -4.6]) nodes.push([x === 13.2 ? (z > 3 ? 14.1 : 11.9) : x, z]);
  const per = 4;
  for (let c = 0; c < 6; c++) for (let r = 0; r < per; r++) {
    const i = c * per + r;
    // No way through the coop or the pen
    if (r + 1 < per && !(r === 0 && (c === 3 || c === 4))) links.push([i, i + 1]);
    if (c + 1 < 6) links.push([i, i + per]);
  }
  const spots: CrowdSpot[] = [];
  for (const [x, z] of STALLS) spots.push({ x: x + 0.6, z: z + 1.6, yaw: Math.PI, group: 'mall', stay: [5, 12], mode: 'talk' });
  for (const [x, z, yaw] of EDGE) spots.push({ x: x + (yaw ? -1.4 : z === -5.2 ? 1.6 : 1.4), z, yaw: yaw ? Math.PI / 2 : -Math.PI / 2, group: 'mall', stay: [4, 10] });
  spots.push({ x: 8.3, z: 10.8, yaw: Math.PI, group: 'mall', stay: [6, 12], mode: 'talk' });
  const door = nodes.findIndex(([x, z]) => x === -2 && z === 11.8);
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
