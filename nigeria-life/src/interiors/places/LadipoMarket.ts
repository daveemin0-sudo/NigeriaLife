import * as THREE from 'three';
import type { Item } from '../../backend/types';
import type { Builder } from '../../world/kit/ArchKit';
import type { PlaceSpec, PlaceInterior, StationChoice } from './PlaceInterior';
import { MallCrowd, MallPlayer, type CrowdSpot } from '../mall/MallCrowd';
import { SignSheet } from '../../world/kit/SignSheet';
import { TRADES, lightLadipo, standLadipo, type Put, type Trade } from '../../world/kit/LadipoShops';
import { seededRandom } from '../../graphics/MeshBaker';
import { sketch } from '../../world/kit/Sketch';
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

/** The lane's ground: trodden earth, black where oil has been let out on it, with the grit and the wheel marks over that */
function oiledEarth(): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d')!;
  const rand = seededRandom(77);
  g.fillStyle = '#6a5b48';
  g.fillRect(0, 0, 512, 512);
  // (drawn over the edges too, so that it repeats without a seam)
  const blot = (x: number, y: number, r: number, ink: string) => {
    for (const ox of [-512, 0, 512]) for (const oy of [-512, 0, 512]) {
      if (x + ox + r < 0 || x + ox - r > 512 || y + oy + r < 0 || y + oy - r > 512) continue;
      const q = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r);
      q.addColorStop(0, ink);
      q.addColorStop(1, ink.replace(/[\d.]+\)$/, '0)'));
      g.fillStyle = q;
      g.fillRect(x + ox - r, y + oy - r, 2 * r, 2 * r);
    }
  };
  for (let i = 0; i < 70; i++) blot(rand() * 512, rand() * 512, 40 + rand() * 90, rand() < 0.6 ? 'rgba(34,28,23,0.34)' : 'rgba(138,118,90,0.28)');
  for (let i = 0; i < 44; i++) blot(rand() * 512, rand() * 512, 8 + rand() * 34, 'rgba(16,14,13,0.7)');
  for (let i = 0; i < 2600; i++) { g.fillStyle = rand() < 0.5 ? 'rgba(150,134,110,0.45)' : 'rgba(24,20,17,0.5)'; g.fillRect(rand() * 512, rand() * 512, 1 + rand() * 2.4, 1 + rand() * 2.4); }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(W / 4, L / 4);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function build(b: Builder, group: THREE.Group): void {
  const sheet = new SignSheet();
  // Black earth, oil let out on it for thirty years
  const earth = new THREE.Mesh(new THREE.PlaneGeometry(2 * W, 2 * L).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: oiledEarth(), roughness: 0.96 }));
  earth.position.y = 0.02;
  earth.name = 'market earth';
  earth.receiveShadow = true;
  earth.userData.surface = true;
  group.add(earth);
  const puts: Put[] = [];
  /** A lockup at `i` down one side, its boards, and the ground it takes up to the goods out at its front */
  const shop = (side: -1 | 1, i: number, trade: Trade, board = 0) => {
    const z = U0 + i * SHOP_W + SHOP_W / 2;
    puts.push({ thing: trade, x: side * (LANE + 0.9), z, yaw: -side * Math.PI / 2, wide: SHOP_W });
    const [name, sub, colour] = TRADES[trade][board % TRADES[trade].length];
    sheet.add([name, sub], colour, '#ffffff', SHOP_W - 0.5, 0.72, side * (LANE - 0.84), 3.32, z, -side * Math.PI / 2);
    b.occupy(Math.min(side * LANE, side * W), Math.max(side * LANE, side * W), z - SHOP_W / 2, z + SHOP_W / 2, 3.2);
  };
  // West side: ten shops, Alhaji's the fourth; east side the same but for the mechanics' bay in the middle, Ifeanyi's tyres the third
  (['lamps', 'gearboxes', 'tyres', 'lamps', 'oils', 'panels', 'engines', 'exhausts', 'electrics', 'gearboxes'] as const).forEach((t, i) => shop(-1, i, i === 3 ? 'electrics' : t, i === 3 ? 0 : i));
  (['engines', 'exhausts', 'tyres', 'panels', 'engines', 'oils'] as const).forEach((t, i) => shop(1, i, t, i === 2 ? 1 : i));
  (['panels', 'engines'] as const).forEach((t, i) => shop(1, 8 + i, t, i + 1));
  // The mechanics' bay: one car with its engine on the hoist behind it, one stripped to the shell on blocks
  const bays: Bay[] = [{ x: LANE + 3.2, z: BAY_Z[0], yaw: -Math.PI / 2 }];
  b.occupy(LANE + 0.9, LANE + 5.5, BAY_Z[0] - 0.95, BAY_Z[0] + 0.95, 1.5);
  puts.push({ thing: 'shell', x: LANE + 3.2, z: BAY_Z[1], yaw: -Math.PI / 2, tint: 0x6f8fb4 }, { thing: 'hoist', x: LANE + 5, z: 9, yaw: 0 });
  b.occupy(LANE + 1, LANE + 5.4, BAY_Z[1] - 0.95, BAY_Z[1] + 0.95, 1.4);
  b.occupy(LANE + 3.7, LANE + 6.3, 8.1, 9.9, 2.4);
  b.occupy(LANE + DEEP + 0.5, W, 4, 14, 3.4);
  sheet.add(['OGA MECHANIC', 'Engine · Gearbox · Suspension'], '#1e40af', '#ffffff', 4.6, 0.75, LANE + 6.6, 3.1, 9, -Math.PI / 2);
  // The vulcaniser at the mouth of the lane: his compressor on its tank, tyres in a heap, one on the rim stand
  b.tube(0xa3271c, 0.24, 0.24, 1.0, -LANE + 0.9, 0.5, L - 5, { sides: 14 }).box(0x2b2d30, 0.34, 0.3, 0.3, -LANE + 0.9, 0.74, L - 5, { solid: false }).cylinder(0x3f4246, 0.16, 0.06, -LANE + 1.12, 0.85, L - 5, { sides: 12, solid: false, pitch: Math.PI / 2 });
  puts.push({ thing: 'heap', x: -LANE + 0.6, z: L - 2.6, yaw: 1 });
  b.occupy(-LANE + 0.2, -LANE + 2.1, L - 5.4, L - 4.6, 0.9).occupy(-LANE - 0.5, -LANE + 1.7, L - 3.6, L - 1.5, 0.8);
  // Behind the shops: the next rows of the market, walls and zinc going on
  for (const side of [-1, 1]) {
    b.box(0xa89c88, 2, 3.2, 2 * L, side * (W - 1), 0, 0);
    for (let z = -L; z < L; z += 4) b.box([0x8d8a81, 0x7a4a30, 0x9c9486, 0x8b6f55][Math.abs(z / 4) % 4], 2.6, 0.06, 4.1, side * (W - 1.1), 3.3 + (Math.abs(z / 4) % 2) * 0.05, z + 2, { solid: false });
  }
  // The lane ends at the next row's shops, standing across it
  (['oils', 'tyres', 'lamps'] as const).forEach((t, i) => {
    const x = (i - 1) * SHOP_W;
    puts.push({ thing: t, x, z: -L + 0.5, yaw: 0, wide: SHOP_W });
    const [name, sub, colour] = TRADES[t][i === 1 ? 0 : TRADES[t].length - 1];
    sheet.add([name, sub], colour, '#ffffff', SHOP_W - 0.5, 0.72, x, 3.32, -L + 2.24, 0);
  });
  b.occupy(-LANE, LANE, -L, -L + 1.4, 3.2);
  if (!sketch.on) void standLadipo(group, puts);
  lightLadipo(group, puts, [{ minX: -LANE - 0.9, maxX: LANE + 0.9, minZ: -L + 0.5, maxZ: L, y: 0.045 }]);
  const signs = sheet.build('ladipo signs');
  if (signs) group.add(signs);
  // Cars waiting along the west edge of the lane, and the one in the bay
  const parked: Bay[] = [];
  for (let z = -16; z <= 20; z += 12) parked.push({ x: -LANE + 1.1, z, yaw: 0 });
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
