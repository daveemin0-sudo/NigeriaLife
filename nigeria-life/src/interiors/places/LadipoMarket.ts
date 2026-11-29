import * as THREE from 'three';
import type { Item } from '../../backend/types';
import type { Builder } from '../../world/kit/ArchKit';
import type { PlaceSpec, PlaceInterior, StationChoice } from './PlaceInterior';
import { MallCrowd, MallPlayer, type CrowdSpot } from '../mall/MallCrowd';
import { SignSheet } from '../../world/kit/SignSheet';
import { lockups, tyreStack, engine, bonnetUp } from '../../world/kit/AutoMarket';
import { parkedCars, type Bay } from '../../world/expressway/Facades';

/**
 * Ladipo Auto Market, Mushin, walked: the main lane between rows of lockup shops piled with tyres,
 * engines on pallets, bumpers, pipes and headlamps; the mechanics' bay where cars stand on jacks
 * with their bonnets up; the vulcaniser with his compressor; Alhaji's parts shop; the tyre seller.
 * People going in and out of the shops. Everyone at a shop speaks first.
 */

const W = 22;
const L = 28;
const LANE = 4;
const SHOP_W = 5;
const DEEP = 6;
const U0 = -L + 2;
/** The fronts of the shops on each side, worked out once for the stations */
const fronts = (side: -1 | 1): Array<[number, number]> => {
  const out: Array<[number, number]> = [];
  for (let i = 0; i < 10; i++) out.push([side * LANE, U0 + i * SHOP_W + SHOP_W / 2]);
  return out;
};
const WEST = fronts(-1);
const EAST = fronts(1);
const PARTS = WEST[3];
const TYRES = EAST[2];
/** The mechanics' bay: a gap in the east row where cars stand on jacks */
const BAY_Z = [6.2, 11.8];

const buy = (label: string, price: number, id: string, name: string, icon: string, said: string): StationChoice => ({
  label, price, note: 'Into your boot', arms: 'reach', seconds: 1.8, said,
  item: { id, name, icon, price, category: 'tool', usable: false, description: `From Ladipo market. ${name}.` } as Omit<Item, 'quantity'>,
});

function build(b: Builder, group: THREE.Group): void {
  const sheet = new SignSheet();
  b.ground(0x6b6359, 2 * LANE, 2 * L, 0, 0.02, 0);
  for (let z = -L + 3; z < L; z += 6) b.ground(0x57534e, 1.2, 0.8, ((z * 7) % 5) - 2, 0.025, z);
  const frame = (u: number, v: number): [number, number] => [v, u];
  // West side: ten shops; east side: shops but for the mechanics' bay in the middle
  lockups(b, sheet, frame, Math.PI / 2, -1, U0, 10, SHOP_W, LANE, DEEP, 0);
  lockups(b, sheet, frame, -Math.PI / 2, 1, U0, 6, SHOP_W, LANE, DEEP, 5);
  lockups(b, sheet, frame, -Math.PI / 2, 1, U0 + 8 * SHOP_W, 2, SHOP_W, LANE, DEEP, 9);
  // The mechanics' bay: two cars on jacks, bonnets up, tools about, an engine hanging from a hoist
  const bays: Bay[] = BAY_Z.map((z) => ({ x: LANE + 3.2, z, yaw: -Math.PI / 2 }));
  for (const c of bays) {
    bonnetUp(b, c.x, c.z, c.yaw);
    b.occupy(c.x - 2.3, c.x + 2.3, c.z - 0.95, c.z + 0.95, 1.5);
  }
  b.box(0x3f3f46, 0.15, 4, 0.15, LANE + 6.5, 0, 9).box(0x3f3f46, 4.2, 0.15, 0.15, LANE + 4.5, 4, 9, { solid: false });
  engine(b, LANE + 3.2, 9);
  b.box(0x9ca3af, DEEP + 1, 0.08, 2 * SHOP_W, LANE + DEEP / 2, 3.4, 9, { solid: false });
  b.occupy(LANE + DEEP - 0.5, W, 4, 14, 3.4);
  sheet.add(['OGA MECHANIC', 'Engine · Gearbox · Suspension'], '#1e40af', '#ffffff', 4.6, 0.75, LANE - 0.05, 3.65, 9, -Math.PI / 2);
  // The vulcaniser at the mouth of the lane: his compressor, a pile of tyres, a tyre on the rim stand
  b.box(0xdc2626, 0.8, 0.7, 0.6, -LANE + 0.9, 0, L - 5).cylinder(0x111111, 0.35, 0.24, -LANE + 1.8, 0.6, L - 5, { sides: 12, solid: false });
  tyreStack(b, -LANE + 0.8, L - 3.5, 6);
  b.occupy(-LANE + 0.4, -LANE + 2.2, L - 5.4, L - 4.6, 0.9);
  for (let i = 0; i < 5; i++) tyreStack(b, LANE - 0.8, -L + 6 + i * 1.0, 4 + (i % 3));
  // Behind the shops: the next rows of the market, roofs and walls going on
  for (const side of [-1, 1]) {
    b.box(0xc9bfb0, W - LANE - DEEP, 3.4, 2 * L, side * (LANE + DEEP + (W - LANE - DEEP) / 2), 0, 0);
    b.box(0x857868, W - LANE - DEEP, 0.08, 2 * L, side * (LANE + DEEP + (W - LANE - DEEP) / 2), 3.5, 0, { solid: false });
  }
  const signs = sheet.build('ladipo signs');
  if (signs) group.add(signs);
  // Cars parked along the west edge of the lane, and the two on jacks in the bay
  const parked: Bay[] = [];
  for (let z = -20; z <= 20; z += 8) parked.push({ x: -LANE + 1.1, z, yaw: 0 });
  for (const c of parked) b.occupy(c.x - 0.95, c.x + 0.95, c.z - 2.3, c.z + 2.3, 1.5);
  const cars = parkedCars([...parked, ...bays], 5351);
  if (cars) group.add(cars);
}

function attach(room: PlaceInterior): void {
  const nodes: Array<[number, number]> = [];
  const links: Array<[number, number]> = [];
  for (let z = -24; z <= 26; z += 5) nodes.push([0.6, z]);
  for (let i = 1; i < nodes.length; i++) links.push([i - 1, i]);
  const spots: CrowdSpot[] = [];
  [...WEST, ...EAST].forEach(([x, z], i) => {
    if (i % 2) return;
    spots.push({ x: x * 0.78, z, yaw: x < 0 ? -Math.PI / 2 : Math.PI / 2, group: 'mall', stay: [5, 12], mode: i % 4 === 0 ? 'talk' : 'idle' });
  });
  spots.push({ x: 2.2, z: 9, yaw: Math.PI / 2, group: 'mall', stay: [8, 16], mode: 'talk' });
  const crowd = new MallCrowd({
    nodes, links, doors: [nodes.length - 1], spots, seats: [],
    shoppers: 0, walkers: 14,
    playerAt: () => MallPlayer.at(),
    origin: room.group.position,
  });
  room.group.add(crowd.group);
  room.crowds.push(crowd);
  room.ticks.push((delta) => crowd.update(delta));
}

export const LADIPO: PlaceSpec = {
  key: 'ladipo-auto',
  name: 'Ladipo Auto Market',
  district: 'Mushin · auto parts',
  room: { width: 2 * W, length: 2 * L, height: 6, floor: 0x78716c, wall: 0xd6d3d1, openAir: true },
  build,
  attach,
  staff: [
    { name: 'Oga Mechanic', title: 'Mechanic', at: [LANE + 1.2, 9], facing: -Math.PI / 2, outfit: 0x1e40af, gender: 'male', says: 'Bring your motor. I go fix am sharp sharp.' },
    { name: 'Alhaji Parts', title: 'Parts seller', at: [PARTS[0] - 1.4, PARTS[1] + 1.2], facing: Math.PI / 2, outfit: 0xf8fafc, gender: 'male', says: 'Original or tokunbo?' },
    { name: 'Ifeanyi Tyres', title: 'Tyre seller', at: [TYRES[0] + 1.4, TYRES[1] + 1.2], facing: -Math.PI / 2, outfit: 0x111827, gender: 'male', says: 'Tyres for every rim!' },
    { name: 'Baba Vulcaniser', title: 'Vulcaniser', at: [-LANE + 1.0, L - 6.4], facing: 0, outfit: 0x78350f, gender: 'male', says: 'Flat tyre? Bring am.' },
  ],
  stations: [
    { id: 'mechanic', name: '🔧 Oga Mechanic', at: [LANE + 1.2, 9], stand: [LANE - 0.5, 9], who: 'Oga Mechanic', role: 'Mechanic · Ladipo', text: 'My oga, welcome! Wetin your motor dey do? Engine, gear, AC, suspension: bring am, I go fix am sharp sharp.', choices: [
      { label: 'Service and repair my vehicles', note: 'As good as new', open: 'repair' },
    ] },
    { id: 'parts', name: '⚙️ Alhaji Parts', at: [PARTS[0] - 1.4, PARTS[1]], stand: [PARTS[0] + 0.9, PARTS[1]], who: 'Alhaji Parts', role: 'Spare parts · Ladipo', text: 'Sannu, my customer! Original or tokunbo? Toyota, Honda, Lexus, Benz: everything dey. Wetin you need?', choices: [
      buy('A car battery', 120000, 'battery', 'Car battery', '🔋', 'Tested on the spot. "E go start first time, every time."'),
      buy('Brake pads, a set', 45000, 'brake_pads', 'Brake pads (set)', '🛑', 'Original Toyota pads, boxed.'),
      buy('A tokunbo headlamp', 65000, 'headlamp', 'Tokunbo headlamp', '💡', 'Clean, no crack. "From Belgium!"'),
      buy('Engine oil and filter', 38000, 'oil_filter', 'Engine oil & filter', '🛢️', 'Four litres and a filter in a nylon.'),
    ] },
    { id: 'tyres', name: '🛞 Ifeanyi Tyres', at: [TYRES[0] + 1.4, TYRES[1]], stand: [TYRES[0] - 0.9, TYRES[1]], who: 'Ifeanyi Tyres', role: 'Tyres · Ladipo', text: 'Customer, tyres for every rim! New or tokunbo? Fourteen, fifteen, seventeen inch?', choices: [
      buy('A new tyre', 85000, 'tyre', 'New tyre', '🛞', 'Rolled to your car.'),
      buy('Four tokunbo tyres', 180000, 'tyres_tokunbo', 'Tokunbo tyres (4)', '🛞', 'Good tread, Belgium stock. "E still get life."'),
    ] },
    { id: 'vulcaniser', name: '🛠️ Baba Vulcaniser', at: [-LANE + 0.9, L - 5], stand: [-LANE + 2.6, L - 6.2], who: 'Baba Vulcaniser', role: 'Vulcaniser · Ladipo', text: 'My pikin, flat tyre? Bring am. I go patch am, pump am, balance am.', choices: [
      { label: 'Patch and pump a tyre', price: 2500, note: 'While you wait', arms: 'rest', seconds: 5, effect: () => {}, said: 'Hot patch, compressor roaring, and the tyre is hard again.' },
    ] },
  ],
};
