import * as THREE from 'three';
import type { Builder } from '../../world/kit/ArchKit';
import { soft } from '../../world/kit/SoftKit';
import { M, signMesh } from '../airport/TerminalKit';
import { realFloor, relight } from '../mall/MallKit';
import { MallCrowd, MallPlayer, type CrowdSpot } from '../mall/MallCrowd';
import { addSeats, type Seat } from './PlaceSeats';
import type { PlaceInterior, PlaceSpec, StationChoice } from './PlaceInterior';
import { chair, pottedPlant, roundTable, serviceCounter, waitingRow } from './RoomFurniture';

/**
 * Chop Express on Obafemi Awolowo Way, inside, as the fast-food places are: the long counter with
 * its tills and the heated glass of chicken and pies, the kitchen open behind it under its hoods
 * (fryers, the jollof in its warmers, the packing table), lit menus over it all; the ice-cream bar;
 * the queue between its ropes; red booths down the wall, tables in the middle, the drinks machine,
 * and the corner where children slide into a pool of balls. Orders are brought to the table, and
 * every chair and booth is sat on.
 */

const W = 13;
const L = 11;
const H = 4;
const COUNTER_Z = -4.6;
const RED = 0xc81e1e;
const CREAM = 0xfdf3dc;
const YELLOW = 0xf5b301;
/** Booths down the left wall: their tables, two benches facing across each */
const BOOTHS = [-1.4, 1.6, 4.6];
const BOOTH_X = -10.6;
/** Tables in the middle */
const TABLES: Array<[number, number]> = [[-5.4, 0.2], [-5.4, 3.8], [4.6, 0.6], [4.6, 4.4], [8.6, 1.6]];

const need = (changes: Record<string, number>) => (backend: { modifyNeed(n: never, v: number): void }) => { for (const [k, v] of Object.entries(changes)) backend.modifyNeed(k as never, v); };
const meal = (label: string, price: number, hunger: number, said: string, fun = 4): StationChoice => ({ label, price, note: `Hunger +${hunger} · brought to your table`, sit: true, seconds: 6, effect: need({ hunger, fun }), said });

function seats(): Seat[] {
  const out: Seat[] = [];
  BOOTHS.forEach((z, i) => {
    for (const s of [-1, 1]) for (const t of [-0.34, 0.34]) out.push({ x: BOOTH_X + t, z: z + s * 0.92, yaw: s < 0 ? 0 : Math.PI, top: 0.46, group: `booth_${i}`, from: [BOOTH_X + 1.25, z + s * 0.92] });
  });
  TABLES.forEach(([x, z], i) => {
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2;
      out.push({ x: x + Math.sin(a) * 0.98, z: z + Math.cos(a) * 0.98, yaw: a + Math.PI, top: 0.46, group: `table_${i}`, from: [x + Math.sin(a) * 0.98 + Math.cos(a) * 0.72, z + Math.cos(a) * 0.98 - Math.sin(a) * 0.72] });
    }
  });
  return out;
}
const SEATS = seats();
const CROWD = SEATS.filter((_, i) => [0, 3, 5, 12, 15, 17, 21, 24, 30].includes(i));
const FREE = SEATS.filter((s) => !CROWD.includes(s));

function build(b: Builder, group: THREE.Group): void {
  const signs = new THREE.Group();
  // --- The counter: three tills, the heated glass, the tray rail, the stacks of cups
  serviceCounter(b, -0.5, COUNTER_Z, 12, RED, 0xf8fafc, 0.85, 1.02);
  b.box(YELLOW, 12.02, 0.12, 0.03, -0.5, 0.78, COUNTER_Z + 0.45, { solid: false });
  for (const x of [-5, -1.4, 2.2]) {
    b.shape(0x111827, soft(0.36, 0.28, 0.05, 0.014, 2), x, 1.28, COUNTER_Z - 0.12, { pitch: 0.25 }).box(0x38bdf8, 0.3, 0.22, 0.01, x, 1.17, COUNTER_Z - 0.08, { pitch: 0.25, glow: true, solid: false });
    b.shape(0x1f2937, soft(0.3, 0.05, 0.3, 0.014, 2), x, 1.1, COUNTER_Z - 0.16).shape(0x334155, soft(0.12, 0.04, 0.18, 0.014, 2), x + 0.36, 1.1, COUNTER_Z + 0.14);
  }
  b.shape(0xbfe3f2, soft(2.0, 0.46, 0.6, 0.03, 2), 4.3, 1.31, COUNTER_Z).box(0xffd28a, 1.9, 0.03, 0.5, 4.3, 1.1, COUNTER_Z, { glow: true, solid: false });
  for (let i = 0; i < 7; i++) b.shape([0xb45309, 0x92400e, 0xd97706][i % 3], soft(0.2, 0.12, 0.16, 0.05, 2), 3.5 + i * 0.27, 1.19, COUNTER_Z + (i % 2 ? 0.1 : -0.1));
  for (let i = 0; i < 4; i++) b.cylinder(RED, 0.05, 0.3 + i * 0.04, -3.4 + i * 0.14, 1.08, COUNTER_Z - 0.2, { sides: 12, topRadius: 0.06, solid: false });
  // --- The kitchen: fryers, warmers of jollof and fried rice, the packing table, hoods over them, the cold store
  b.shape(0xc3c8ce, soft(5.0, 0.9, 0.85, 0.02, 2), -5.2, 0.46, -10.2);
  b.occupy(-7.7, -2.7, -10.65, -9.75, 0.95);
  for (let i = 0; i < 3; i++) {
    b.box(0x111827, 0.9, 0.04, 0.6, -6.9 + i * 1.2, 0.91, -10.2, { solid: false }).box(0xd97706, 0.8, 0.02, 0.5, -6.9 + i * 1.2, 0.94, -10.2, { glow: i === 1, solid: false });
    b.box(0x9aa3ad, 0.5, 0.16, 0.34, -6.9 + i * 1.2, 1.0, -10.2, { solid: false }).box(0x374151, 0.05, 0.05, 0.4, -6.9 + i * 1.2, 1.12, -9.9, { solid: false });
  }
  b.shape(0xc3c8ce, soft(5.4, 0.85, 0.8, 0.02, 2), 2.6, 0.44, -10.2);
  b.occupy(-0.1, 5.3, -10.6, -9.8, 0.9);
  for (let i = 0; i < 5; i++) b.box(0x9aa3ad, 0.8, 0.06, 0.6, 0.6 + i * 1.0, 0.87, -10.2, { solid: false }).shape([0xea580c, 0xd97706, 0xf5deb3, 0x7c2d12, 0x3f7d20][i], soft(0.7, 0.12, 0.5, 0.05, 2), 0.6 + i * 1.0, 0.95, -10.2);
  b.shape(0xd6dade, soft(5.2, 0.5, 1.0, 0.04, 2), -5.2, 2.35, -10.3).shape(0xd6dade, soft(5.4, 0.5, 1.0, 0.04, 2), 2.6, 2.35, -10.3);
  b.shape(0xd1d5db, soft(8.4, 0.06, 0.75, 0.014, 2), -1.0, 0.9, -7.0);
  for (const x of [-5, -1, 3]) for (const z of [-7.3, -6.7]) b.cylinder(0x9ca3af, 0.03, 0.88, x, 0, z, { sides: 8, solid: false });
  b.occupy(-5.2, 3.2, -7.4, -6.6, 0.94);
  for (let i = 0; i < 6; i++) b.shape(i % 2 ? 0xfef9c3 : RED, soft(0.26, 0.24, 0.2, 0.02, 2), -4.2 + i * 0.9, 1.06, -7.0);
  b.shape(0xe5e7eb, soft(1.4, 2.1, 0.9, 0.04, 2), 7.4, 1.06, -10.1).box(0x9ca3af, 0.04, 0.8, 0.04, 7.0, 1.0, -9.62, { solid: false });
  b.occupy(6.7, 8.1, -10.6, -9.6, 2.1);
  // --- The ice-cream bar
  serviceCounter(b, 9.6, COUNTER_Z, 3.6, 0xdb2777, 0xfff7fb, 0.85, 1.0);
  for (let i = 0; i < 6; i++) b.cylinder([0xfff1cf, 0x7c2d12, 0xf9a8d4, 0xa7f3d0, 0xfde68a, 0xc4b5fd][i], 0.17, 0.05, 8.4 + i * 0.48, 1.06, COUNTER_Z, { sides: 18, solid: false });
  b.shape(0xe2e8f0, soft(0.6, 0.7, 0.5, 0.05, 2), 11.0, 1.41, COUNTER_Z - 0.1).cylinder(0x9ca3af, 0.03, 0.18, 11.0, 1.1, COUNTER_Z + 0.2, { sides: 8, solid: false });
  b.cone(0xd9a05b, 0.14, 0.4, 7.7, 1.06, COUNTER_Z + 0.2, 12, { pitch: Math.PI }).dome(0xfff1cf, 0.15, 7.7, 1.45, COUNTER_Z + 0.2);
  // --- The menus, lit, on the kitchen's back wall, and the name
  for (const [i, lines] of ([['JOLLOF & CHICKEN', '₦4,800 · with coleslaw ₦5,600'], ['BURGER & CHIPS', '₦5,200 · Spaghetti ₦4,200'], ['MEAT PIE ₦1,500', 'Doughnut ₦900 · Ice cream ₦2,500'], ['FAMILY PACK', '12 pieces and rice · ₦28,000']] as Array<[string, string]>).entries()) {
    const s = signMesh(lines, 3.1, 1.0, { bg: '#7f1313', fg: '#fff7e0', density: 130, accent: '#f5b301' });
    s.position.set(-5.0 + i * 3.25, 3.25, -L + 0.22);
    signs.add(s);
  }
  // --- The queue: posts with ropes to each till
  for (const x of [-3.2, 0.4, 4.0]) for (const z of [-3.0, -1.6]) {
    b.cylinder(0xd4af37, 0.15, 0.03, x, 0, z, { sides: 16, solid: false }).cylinder(0xd4af37, 0.025, 0.95, x, 0, z, { sides: 8, solid: false }).dome(0xd4af37, 0.045, x, 0.94, z);
    if (z === -3.0) b.box(RED, 0.04, 0.05, 1.4, x, 0.82, z + 0.7, { solid: false });
  }
  for (const x of [-3.2, 0.4, 4.0]) b.occupy(x - 0.12, x + 0.12, -3.1, -1.5, 0.95);
  // --- Booths: high red backs, a table between
  BOOTHS.forEach((z) => {
    for (const s of [-1, 1]) {
      b.shape(RED, soft(1.5, 0.32, 0.5, 0.05, 3), BOOTH_X, 0.26, z + s * 0.94).shape(0xe04545, soft(1.46, 0.1, 0.46, 0.04, 3), BOOTH_X, 0.41, z + s * 0.92);
      b.shape(RED, soft(1.5, 0.78, 0.14, 0.05, 3), BOOTH_X, 0.78, z + s * 1.22).box(CREAM, 1.5, 0.06, 0.16, BOOTH_X, 1.14, z + s * 1.22, { solid: false });
      b.occupy(BOOTH_X - 0.75, BOOTH_X + 0.75, z + s * 0.98 - 0.32, z + s * 0.98 + 0.32, 0.55);
    }
    b.shape(CREAM, soft(1.4, 0.045, 0.72, 0.018, 2), BOOTH_X, 0.735, z).cylinder(0x9ca3af, 0.05, 0.7, BOOTH_X, 0, z, { sides: 12, solid: false }).cylinder(0x6b7280, 0.24, 0.03, BOOTH_X, 0, z, { sides: 18, solid: false });
    b.occupy(BOOTH_X - 0.7, BOOTH_X + 0.7, z - 0.36, z + 0.36, 0.76);
    b.cylinder(0xdc2626, 0.035, 0.16, BOOTH_X - 0.5, 0.76, z, { sides: 8, solid: false }).cylinder(YELLOW, 0.035, 0.16, BOOTH_X - 0.4, 0.76, z + 0.08, { sides: 8, solid: false });
  });
  // --- Tables with their trays
  TABLES.forEach(([x, z]) => roundTable(b, x, z, CREAM, 4, RED));
  for (const s of CROWD) {
    // What they ordered, in front of them
    const px = s.x + Math.sin(s.yaw) * 0.62;
    const pz = s.z + Math.cos(s.yaw) * 0.62;
    b.shape(0x7f1313, soft(0.4, 0.02, 0.3, 0.008, 1), px, 0.772, pz, { yaw: s.yaw }).cylinder(0xffffff, 0.12, 0.02, px, 0.782, pz, { sides: 16, solid: false }).dome(0xea580c, 0.09, px, 0.8, pz).cylinder(RED, 0.035, 0.14, px + Math.cos(s.yaw) * 0.17, 0.782, pz - Math.sin(s.yaw) * 0.17, { sides: 10, topRadius: 0.042, solid: false });
  }
  // --- The drinks machine and the bins, the children's corner, plants, the waiting seats by the window
  b.shape(0x1f2937, soft(0.75, 1.5, 1.6, 0.04, 2), 12.4, 0.8, -1.4).box(RED, 0.02, 0.5, 1.5, 12.0, 1.0, -1.4, { solid: false });
  for (let i = 0; i < 4; i++) b.box(0xe5e7eb, 0.1, 0.1, 0.1, 11.98, 0.9, -2.0 + i * 0.4, { solid: false });
  b.occupy(12.0, 12.8, -2.2, -0.6, 1.5);
  b.shape(RED, soft(0.5, 1.05, 0.5, 0.03, 2), 12.5, 0.55, 0.6).shape(0x15803d, soft(0.5, 1.05, 0.5, 0.03, 2), 12.5, 0.55, 1.25);
  b.occupy(12.2, 12.8, 0.3, 1.6, 1.1);
  const [kx, kz] = [10.4, 7.4];
  b.shape(0x2563eb, soft(4.2, 0.03, 4.4, 0.01, 1), kx, 0.02, kz);
  for (const [x, z, w, d] of [[kx, kz - 2.2, 4.2, 0.14], [kx - 2.1, kz, 0.14, 4.4]] as const) b.shape(YELLOW, soft(w, 0.6, d, 0.06, 2), x, 0.3, z);
  b.occupy(kx - 2.2, kx - 2.0, kz - 2.2, kz + 1.2, 0.6).occupy(kx - 2.2, kx + 2.1, kz - 2.3, kz - 2.1, 0.6);
  b.box(RED, 1.1, 1.5, 1.1, kx + 1.3, 0, kz - 1.3);
  b.shape(0x22c55e, soft(0.8, 0.08, 2.5, 0.03, 2), kx + 1.3, 0.82, kz + 0.35, { pitch: 0.62 });
  for (const s of [-1, 1]) b.shape(YELLOW, soft(0.07, 0.24, 2.5, 0.03, 2), kx + 1.3 + s * 0.42, 0.92, kz + 0.35, { pitch: 0.62 });
  for (let i = 0; i < 34; i++) b.dome([RED, 0x2563eb, YELLOW, 0x22c55e, 0xdb2777][i % 5], 0.1, kx - 1.8 + ((i * 37) % 20) * 0.11, 0.03, kz + 0.2 + ((i * 53) % 18) * 0.1);
  for (const [x, z] of [[-12.2, 7.6], [-12.2, -3.6], [2.4, 9.8], [-3.0, 9.8]] as const) pottedPlant(b, x, z, RED);
  waitingRow(b, -7.4, 8.6, 5, Math.PI, YELLOW);
  chair(b, 6.2, 8.2, Math.PI / 2, RED);
  // Posters on the side walls
  for (const [i, lines] of ([['HOT. FAST. OURS.', 'Since 1998'], ['PARTY JOLLOF', 'Smoky. You know it.']] as Array<[string, string]>).entries()) {
    const s = signMesh(lines, 2.6, 1.2, { bg: '#f5b301', fg: '#7f1313', density: 130, accent: '#c81e1e' });
    s.position.set(-W + 0.14, 2.0, 0.2 + i * 3.1);
    s.rotation.y = Math.PI / 2;
    signs.add(s);
  }
  group.add(signs);
}

function attach(room: PlaceInterior): void {
  realFloor(room, 2 * W, 2 * L, M.terrazzo, 1.2);
  relight(room, [[-6, H - 0.6, 1], [5, H - 0.6, 1], [0, H - 0.6, -7]]);
  for (const g of [...new Set(FREE.map((s) => s.group))]) addSeats(room, FREE.filter((s) => s.group === g), { name: g.startsWith('booth') ? '🛋️ A booth' : '🪑 A table', description: 'Sit down.' });
  room.busySeats.push(...CROWD.map((s) => [s.x, s.z] as [number, number]));
  const spots: CrowdSpot[] = [
    { x: -5, z: -3.5, yaw: Math.PI, group: 'shop', till: [-5, -2.2], stay: [6, 10], mode: 'talk', node: 2 },
    { x: -1.4, z: -3.5, yaw: Math.PI, group: 'shop', till: [-1.4, -2.2], stay: [6, 10], mode: 'talk', node: 3 },
    { x: 9.6, z: -3.4, yaw: Math.PI, group: 'mall', stay: [6, 10] },
    { x: 11.4, z: -1.4, yaw: Math.PI / 2, group: 'mall', stay: [3, 6] },
    { x: 7.6, z: 6.6, yaw: Math.PI / 2, group: 'mall', stay: [6, 12] },
  ];
  const crowd = new MallCrowd({
    nodes: [[0, 9.2], [0, 5.0], [-5, -2.2], [-1.4, -2.2], [0, -0.4], [7.0, -2.0], [10.6, -2.4], [7.0, 5.2], [-8.4, 5.0]],
    links: [[0, 1], [1, 4], [4, 3], [3, 2], [4, 5], [5, 6], [1, 7], [1, 8], [8, 2]],
    doors: [0], spots,
    seats: CROWD.map((s) => ({ x: s.x, z: s.z, yaw: s.yaw })),
    shoppers: 4, walkers: 3,
    playerAt: () => MallPlayer.at(),
    origin: room.group.position,
  });
  room.group.add(crowd.group);
  room.crowds.push(crowd);
  room.ticks.push((delta) => crowd.update(delta));
  // The children's corner: down the slide
  room.addCard({
    id: 'place_chop-express_slide', name: '🛝 The slide', description: 'For children. Nobody is looking.', at: [11.7, 7.0], stand: [11.7, 9.3],
    label: () => '🛝 Go down the slide',
    run: (host) => {
      const done = host.director.perform({
        id: 'down the slide', actor: host.actor, point: room.at(11.7, 9.3), target: room.at(11.7, 6.2), animation: { arms: 'wave' }, seconds: 2.4, effectAt: 0.8, ifStuck: 'snap',
        effect: () => {
          host.backend.modifyNeed('fun', 8);
          host.say('🛝 A small boy: "Uncle, it is my turn!"', 'success');
          return true;
        },
      });
      if (!done.ok && done.reason) host.say(done.reason, 'info');
    },
  });
}

const item = (id: string, name: string, icon: string, price: number, boost: number): NonNullable<StationChoice['item']> => ({ id, name, icon, price, category: 'food', usable: true, description: name, energyRestore: boost });

export const CHOP_EXPRESS: PlaceSpec = {
  key: 'chop-express',
  name: 'Chop Express',
  district: 'Ikeja · fast food',
  room: { width: 2 * W, length: 2 * L, height: H, floor: 0xf8f4ea, wall: 0xfdf6e3 },
  build,
  attach,
  staff: [
    { name: 'Server Kemi', title: 'Till 1', at: [-1.4, -5.6], facing: 0, outfit: RED, gender: 'female', says: 'Welcome to Chop Express! What can I get you?' },
    { name: 'Tobi', title: 'Till 2', at: [-5, -5.6], facing: 0, outfit: RED, gender: 'male', says: 'Next customer, please!' },
    { name: 'Fryer Boy', title: 'Kitchen', at: [-5.6, -9.2], facing: Math.PI, outfit: 0xf97316, gender: 'male', chef: true, says: 'Chicken dey hot!' },
    { name: 'Ngozi', title: 'Ice-cream bar', at: [9.6, -5.5], facing: 0, outfit: 0xdb2777, gender: 'female', says: 'Vanilla, chocolate or strawberry?' },
    { name: 'Mr Friday', title: 'Floor staff', at: [-2.4, 6.6], facing: 0.6, outfit: 0x64748b, gender: 'male', says: 'This table is clean, please sit.' },
  ],
  stations: [
    { id: 'counter', name: '🍗 Order', at: [-1.4, COUNTER_Z], stand: [-1.4, COUNTER_Z + 1.1], who: 'Server Kemi', role: 'Chop Express', text: 'Good day, welcome to Chop Express! Eat in or takeaway?', choices: [
      meal('Jollof rice and chicken', 4800, 55, 'Smoky jollof and a big chicken thigh, the skin still crackling.'),
      meal('Burger and chips', 5200, 48, 'Two hands for the burger, then the chips one by one.', 6),
      meal('Spaghetti and turkey', 4200, 46, 'Hot spaghetti, spicy turkey.'),
      { label: 'A meat pie to go', price: 1500, note: 'Into your bag', arms: 'reach', seconds: 2, item: item('meatpie', 'Meat pie', '🥧', 1500, 12), said: 'Hot meat pie in a paper bag.' },
      { label: 'The family pack to go', price: 28000, note: 'Into your bag', arms: 'reach', seconds: 2.5, item: item('chop_family', 'Chop Express family pack', '🍱', 28000, 60), said: 'Twelve pieces, two big rices, coleslaw. The bag is heavy.' },
    ] },
    { id: 'icecream', name: '🍦 The ice-cream bar', at: [9.6, COUNTER_Z], stand: [9.6, COUNTER_Z + 1.1], who: 'Ngozi', role: 'Ice-cream bar', text: 'Cone or cup? What flavour?', choices: [
      { label: 'Vanilla with chocolate sauce', price: 2500, note: 'Fun +10 · Hunger +8', arms: 'eat', seconds: 4, effect: need({ fun: 10, hunger: 8 }), said: 'Cold, sweet, and gone too fast.' },
      { label: 'Three scoops in a cup', price: 3800, note: 'Fun +14 · Hunger +12', arms: 'eat', seconds: 4, effect: need({ fun: 14, hunger: 12 }), said: 'Strawberry, chocolate, vanilla. You finished it all.' },
    ] },
    { id: 'drinks', name: '🥤 The drinks machine', at: [12.4, -1.4], stand: [11.4, -1.4], who: 'Drinks', role: 'Chop Express', text: 'Press and hold.', choices: [
      { label: 'A cold Coke', price: 900, note: 'Fun +4', arms: 'eat', seconds: 3, effect: need({ fun: 4, hunger: 2 }), said: 'Ice to the top, then Coke.' },
      { label: 'Chilled orange', price: 900, note: 'Hunger +4', arms: 'eat', seconds: 3, effect: need({ hunger: 4, fun: 3 }), said: 'Cold orange. Sharp.' },
    ] },
  ],
};
