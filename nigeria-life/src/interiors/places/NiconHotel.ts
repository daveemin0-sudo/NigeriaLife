import * as THREE from 'three';
import type { Builder } from '../../world/kit/ArchKit';
import type { PlaceSpec, PlaceInterior, StationChoice } from './PlaceInterior';
import { Kit, M, signMesh } from '../airport/TerminalKit';
import { MallCrowd, MallPlayer, type CrowdSpot } from '../mall/MallCrowd';
import { realFloor, relight, diningChair, diningTable } from '../mall/MallKit';
import { addSeats, chairsRound, type Seat } from './PlaceSeats';

/**
 * Nicon Hotel by the Lekki toll gate, inside: a lobby two floors high in marble and gold, three
 * chandeliers, the long reception desk with the hotel's name behind it, the lounge of deep sofas
 * round low tables, the restaurant with its buffet and tables laid, the bar lit along the back,
 * the concierge by the door who books the airport car. Guests come and go. Every sofa and chair can
 * be sat on; a meal is ordered and brought to the table.
 */

const W = 15;
const L = 11;
const H = 6;
const TABLES: Array<[number, number]> = [[6, -4.2], [9.5, -4.2], [13, -4.2], [6, -0.6], [9.5, -0.6], [13, -0.6]];
/** The lounge: three groups of two sofas facing across a low table */
const LOUNGE: Array<[number, number]> = [[-6, 1.2], [-1.5, 1.2], [-6, 5.6]];

const need = (changes: Record<string, number>) => (backend: { modifyNeed(n: never, v: number): void }) => {
  for (const [k, v] of Object.entries(changes)) backend.modifyNeed(k as never, v);
};
const meal = (label: string, price: number, hunger: number, said: string): StationChoice => ({ label, price, note: `Hunger +${hunger} · served at a table`, sit: true, seconds: 6, effect: need({ hunger, fun: 6, social: 3 }), said });
const stay = (label: string, price: number, note: string, said: string, extra: Record<string, number>): StationChoice => ({
  label, price, note, arms: 'rest', seconds: 6, said,
  effect: (be) => { need(extra)(be as never); (be as unknown as { rest(e: number, h: number): void }).rest(100, 20); },
});

function allSeats(): Seat[] {
  const seats: Seat[] = [];
  LOUNGE.forEach(([x, z], i) => {
    for (const side of [-1, 1]) for (const t of [-0.6, 0, 0.6]) seats.push({ x: x + t, z: z + side * 1.25, yaw: side < 0 ? 0 : Math.PI, top: 0.44, group: `lounge_${i}`, forward: 0.22 });
  });
  TABLES.forEach(([x, z], i) => seats.push(...chairsRound(x, z, 1.8, 0.9, 0, `table_${i}`)));
  for (let i = 0; i < 4; i++) seats.push({ x: 7 + i * 1.3, z: -7.4, yaw: Math.PI, top: 0.72, group: 'bar' });
  return seats;
}
const SEATS = allSeats();
const CROWD_SEATS = SEATS.filter((s, i) => i % 3 === 0);
const FREE = SEATS.filter((s) => !CROWD_SEATS.includes(s));

function build(b: Builder, group: THREE.Group): void {
  const k = new Kit();
  const signs = new THREE.Group();
  const gold = new THREE.MeshStandardMaterial({ color: 0xc8a24a, metalness: 0.85, roughness: 0.3 });
  const velvet = new THREE.MeshStandardMaterial({ color: 0x14532d, roughness: 0.9 });
  const cream = new THREE.MeshStandardMaterial({ color: 0xf3ead8, roughness: 0.8 });
  // The back wall: wood and gold, the name lit over the reception
  k.box(M.woodDark, 2 * W - 0.4, H - 0.4, 0.1, 0, 0, -L + 0.05);
  for (let x = -W + 1; x < W; x += 2.5) k.box(gold, 0.06, H - 0.6, 0.04, x, 0.2, -L + 0.12);
  const name = signMesh(['NICON HOTEL'], 7, 1.0, { bg: '#1c1917', fg: '#e5c46b', density: 120 });
  name.position.set(-6.5, 3.9, -L + 0.14);
  signs.add(name);
  // The reception: a long desk of marble with a gold edge, screens, a bell, the key rack behind
  k.soft(M.floorDark, 7, 1.1, 0.9, -6.5, 0, -7.6, 0.06).box(gold, 7.1, 0.06, 1.0, -6.5, 1.1, -7.6);
  for (const x of [-8.5, -6.5, -4.5]) k.box(M.screen, 0.45, 0.3, 0.03, x, 1.15, -7.9, Math.PI);
  k.cyl(gold, 0.06, 0.08, 0.06, -5.5, 1.16, -7.4, 10);
  k.box(M.wood, 3, 1.4, 0.15, -6.5, 1.2, -L + 0.25);
  b.occupy(-10, -3, -8.05, -7.15, 1.1);
  // The lounge: deep green sofas facing across low tables of marble, a rug under each
  LOUNGE.forEach(([x, z]) => {
    k.box(cream, 4.2, 0.02, 3.8, x, 0.005, z);
    k.box(M.floorDark, 1.6, 0.42, 0.8, x, 0, z).box(gold, 1.62, 0.03, 0.82, x, 0.42, z);
    b.occupy(x - 0.8, x + 0.8, z - 0.4, z + 0.4, 0.45);
    for (const side of [-1, 1]) {
      const sz = z + side * 1.25;
      k.soft(velvet, 2.2, 0.42, 0.85, x, 0, sz, 0.1).soft(velvet, 2.2, 0.55, 0.22, x, 0.42, sz + side * 0.36, 0.08);
      for (const dx of [-1.05, 1.05]) k.soft(velvet, 0.2, 0.6, 0.85, x + dx, 0, sz, 0.06);
      b.occupy(x - 1.15, x + 1.15, sz - 0.42, sz + 0.42, 0.44);
    }
  });
  // The restaurant: tables laid with white cloths, chairs in gold, the buffet along the right wall
  for (const [x, z] of TABLES) {
    diningTable(k, x, z, 1.8, 0.9, 0, cream);
    for (const dx of [-0.45, 0.45]) k.cyl(M.solid, 0.13, 0.12, 0.015, x + dx, 0.74, z, 14);
    k.cyl(M.glass, 0.03, 0.03, 0.14, x, 0.74, z, 8);
    b.occupy(x - 0.9, x + 0.9, z - 0.45, z + 0.45, 0.76);
  }
  for (const s of SEATS.filter((s) => s.group.startsWith('table'))) {
    diningChair(k, s, velvet, gold);
    b.occupy(s.x - 0.23, s.x + 0.23, s.z - 0.22, s.z + 0.22, 0.46);
  }
  k.soft(M.solid, 0.9, 0.95, 6, W - 0.7, 0, -2.4, 0.05);
  for (let i = 0; i < 6; i++) k.cyl(M.steel, 0.28, 0.3, 0.2, W - 0.7, 0.95, -4.8 + i * 0.95, 16);
  b.occupy(W - 1.15, W, -5.4, 0.6, 1.0);
  const rest = signMesh(['THE TERRACE', 'Restaurant · Buffet'], 3.4, 0.7, { bg: '#1c1917', fg: '#e5c46b', density: 130 });
  rest.position.set(W - 0.06, 3.2, -2.4);
  rest.rotation.y = -Math.PI / 2;
  signs.add(rest);
  // The bar along the back right: lit shelves of bottles, stools at the counter
  k.soft(M.woodDark, 6, 1.1, 0.7, 9, 0, -8.2, 0.05).box(gold, 6.1, 0.05, 0.8, 9, 1.1, -8.2);
  k.box(M.lamp, 6, 1.4, 0.04, 9, 1.4, -L + 0.18);
  for (let r = 0; r < 3; r++) for (let i = 0; i < 18; i++) k.cyl([M.yellow, M.green, M.red, M.glass][(i + r) % 4], 0.04, 0.04, 0.26, 6.4 + i * 0.31, 1.45 + r * 0.45, -L + 0.3, 8);
  b.occupy(6, 12, -8.55, -7.85, 1.1);
  for (let i = 0; i < 4; i++) {
    k.cyl(gold, 0.02, 0.02, 0.7, 7 + i * 1.3, 0, -7.4, 6).cyl(velvet, 0.2, 0.2, 0.06, 7 + i * 1.3, 0.7, -7.4, 14);
  }
  // The concierge by the door, palms in brass pots, the chandeliers
  k.soft(M.floorDark, 2, 1.05, 0.7, 10.5, 0, 7.5, 0.05).box(gold, 2.05, 0.05, 0.75, 10.5, 1.05, 7.5);
  b.occupy(9.5, 11.5, 7.15, 7.85, 1.05);
  for (const [x, z] of [[-W + 1, L - 1.2], [W - 1, L - 1.2], [-1.5, -8.5]] as const) {
    k.cyl(gold, 0.32, 0.26, 0.6, x, 0, z, 16);
    for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2; k.box(i % 2 ? M.leafLight : M.leaf, 0.12, 1.1, 0.5, x + Math.sin(a) * 0.2, 0.6, z + Math.cos(a) * 0.2, a, 0.6); }
    b.occupy(x - 0.35, x + 0.35, z - 0.35, z + 0.35, 0.6);
  }
  for (const [x, z] of [[-6, 2.5], [6, -2.4], [-6, -4]] as const) {
    k.cyl(gold, 0.6, 0.3, 0.5, x, H - 1.4, z, 12);
    for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; k.cyl(M.lamp, 0.05, 0.05, 0.25, x + Math.sin(a) * 0.55, H - 1.6, z + Math.cos(a) * 0.55, 6); }
    k.cyl(gold, 0.01, 0.01, 0.9, x, H - 0.9, z, 4);
  }
  group.add(k.build('nicon lobby'), signs);
}

function attach(room: PlaceInterior): void {
  realFloor(room, 2 * W, 2 * L, M.floor, 2.4);
  relight(room, [[-6, H - 1, 2], [6, H - 1, -2], [-4, H - 1, -6]]);
  addSeats(room, FREE.filter((s) => s.group.startsWith('lounge')), { name: '🛋️ Lounge sofa', description: 'Sit in the lobby lounge.' });
  addSeats(room, FREE.filter((s) => s.group.startsWith('table')), { name: '🪑 Restaurant table', description: 'Sit at a table.' });
  addSeats(room, FREE.filter((s) => s.group === 'bar'), { name: '🍸 Bar stool', description: 'Sit at the bar.' });
  room.busySeats.push(...CROWD_SEATS.map((s) => [s.x, s.z] as [number, number]));
  const spots: CrowdSpot[] = [
    { x: -7.5, z: -6.5, yaw: Math.PI, group: 'mall', stay: [6, 12], mode: 'talk' },
    { x: -5.5, z: -6.5, yaw: Math.PI, group: 'mall', stay: [5, 10] },
    { x: 10.5, z: 8.6, yaw: Math.PI, group: 'mall', stay: [5, 10], mode: 'talk' },
    { x: 13.4, z: -2.4, yaw: Math.PI / 2, group: 'mall', stay: [5, 9] },
  ];
  const crowd = new MallCrowd({
    nodes: [[0, 9.6], [0, 4.6], [-3.6, -5.6], [3.6, -5.6], [3.6, 2.2], [11, 4.4], [11.6, -2.4]],
    links: [[0, 1], [1, 2], [1, 3], [3, 4], [1, 4], [4, 5], [5, 6], [4, 6], [0, 5]],
    doors: [0], spots,
    seats: CROWD_SEATS.map((s) => ({ x: s.x, z: s.z, yaw: s.yaw, y: Math.max(0, s.top - 0.46) })),
    shoppers: 0, walkers: 4,
    playerAt: () => MallPlayer.at(),
    origin: room.group.position,
  });
  room.group.add(crowd.group);
  room.crowds.push(crowd);
  room.ticks.push((delta) => crowd.update(delta));
}

export const NICON_HOTEL: PlaceSpec = {
  key: 'nicon-hotel',
  name: 'Nicon Hotel',
  district: 'Lekki toll gate · hotel',
  room: { width: 2 * W, length: 2 * L, height: H, floor: 0xeee7dc, wall: 0xf5efe6 },
  build,
  attach,
  staff: [
    { name: 'Adaora', title: 'Front desk', at: [-7.5, -8.6], facing: 0, outfit: 0x1c1917, gender: 'female', says: 'Welcome to Nicon Hotel.' },
    { name: 'Segun', title: 'Front desk', at: [-5.2, -8.6], facing: 0, outfit: 0x1c1917, gender: 'male', tie: true, says: 'Checking in?' },
    { name: 'Chef Kayode', title: 'The Terrace', at: [W - 0.2, -2.4], facing: -Math.PI / 2, outfit: 0xf8fafc, gender: 'male', chef: true, says: 'The buffet is fresh.' },
    { name: 'Lola', title: 'Bar', at: [9, -8.9], facing: 0, outfit: 0x1c1917, gender: 'female', says: 'What can I get you?' },
    { name: 'Mr Ebube', title: 'Concierge', at: [10.5, 6.8], facing: 0, outfit: 0x1c1917, gender: 'male', tie: true, says: 'Anything you need, sir.' },
  ],
  stations: [
    { id: 'reception', name: '🛎️ Reception', at: [-6.5, -7.6], stand: [-6.5, -6.3], who: 'Adaora', role: 'Front desk · Nicon Hotel', text: 'Good evening and welcome to Nicon Hotel! Checking in? We have deluxe rooms on the lagoon side, and the presidential suite on the top floor.', choices: [
      stay('A night in a deluxe room', 285000, 'Energy full · Health +10', 'The lagoon from your window, a bed like a cloud. You woke up new.', { health: 10, fun: 6 }),
      stay('A night in the presidential suite', 2800000, 'Energy full · Fun +30', 'The top floor, the city lit below, a butler at the door. You slept like a president.', { health: 15, fun: 30, social: 10 }),
      { label: 'Day pass to the pool and spa', price: 75000, note: 'Fun +25 · Hygiene +20', arms: 'rest', seconds: 6, effect: need({ fun: 25, hygiene: 20, energy: 10 }), said: 'Sun loungers, cold juice, a massage. Lagos who?' },
    ] },
    { id: 'restaurant', name: '🍽️ The Terrace restaurant', at: [W - 0.7, -2.4], stand: [W - 2.0, -2.4], who: 'Chef Kayode', role: 'The Terrace · Nicon Hotel', text: 'Good evening! Tonight: jollof with grilled prawns, pepper soup, suya steak and the buffet. Please, sit, we will bring it.', choices: [
      { label: 'Grilled prawns and party jollof', price: 38000, note: 'Hunger +60 · served at a table', sit: true, seconds: 6, effect: need({ hunger: 60, fun: 6, social: 3 }), said: 'Giant prawns, smoky jollof, plantain. Five stars.' },
      meal('Catfish pepper soup', 22000, 45, 'Hot, peppery, the fish soft. You sweated and smiled.'),
      meal('Suya-spiced steak and chips', 42000, 65, 'A thick steak rubbed with yaji. Correct.'),
      meal('The full buffet', 55000, 80, 'You went back three times. Nobody judged.'),
    ] },
    { id: 'bar', name: '🍸 The bar', at: [9, -8.2], stand: [9, -6.9], who: 'Lola', role: 'Bar · Nicon Hotel', text: 'Good evening! Cocktails, champagne, Chapman, cold Star. What can I get you?', choices: [
      { label: 'A signature cocktail', price: 18000, note: 'Fun +15', arms: 'eat', seconds: 3, effect: need({ fun: 15, social: 6 }), said: 'Gin, zobo and lime over ice. Smooth.' },
      { label: 'A bottle of champagne', price: 320000, note: 'Fun +30 · Social +25', arms: 'eat', seconds: 4, effect: need({ fun: 30, social: 25 }), said: 'The cork popped and the whole bar looked. Big man things.' },
      { label: 'Chapman', price: 6000, note: 'Fun +6', arms: 'eat', seconds: 3, effect: need({ fun: 6, hunger: 3 }), said: 'Hotel Chapman hits different.' },
    ] },
    { id: 'concierge', name: '🎩 Concierge', at: [10.5, 7.5], stand: [10.5, 8.8], who: 'Mr Ebube', role: 'Concierge · Nicon Hotel', text: 'Good day, sir. A car to the airport, a table somewhere, tickets for tonight? Tell me, I will arrange it.', choices: [
      { label: 'A car to the airport', note: 'A cab, paid when it comes', open: 'ride:roadside-mmia-terminal' },
      { label: 'Recommend somewhere for dinner', note: 'Advice', arms: 'rest', seconds: 1.5, said: '"Ivory Rooftop for the view, The Library for something quiet. I will call ahead."' },
    ] },
  ],
};
