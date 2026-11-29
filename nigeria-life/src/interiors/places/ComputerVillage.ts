import * as THREE from 'three';
import type { Item } from '../../backend/types';
import type { Builder } from '../../world/kit/ArchKit';
import type { PlaceSpec, PlaceInterior, StationChoice } from './PlaceInterior';
import { Kit, M } from '../airport/TerminalKit';
import { MallCrowd, MallPlayer, type CrowdSpot } from '../mall/MallCrowd';
import { SignSheet, GADGET_SHOPS } from '../../world/kit/SignSheet';
import { parkedCars, type Bay } from '../../world/expressway/Facades';
import { addSeats, type Seat } from './PlaceSeats';

/**
 * Computer Village, Otigba Street, walked: the street running from Ikorodu Road between plazas three
 * and four floors high, a shop every three metres with its board over it and its glass cases of
 * phones and laptops, the repairers at their tables under umbrellas on the pavements, a hawker with
 * a glass box of phones, the generator, cars parked along the kerb, and people everywhere, on the
 * pavements and in the road. Every dealer speaks first when a customer stops at the shop.
 */

const W = 22;
const L = 30;
const STREET = 4;
const WALK = 2.5;
/** The plazas' fronts (x either side), and their blocks along the street */
const FRONT = STREET + WALK;
const BLOCKS: Array<[number, number]> = [[-28, -17], [-16, -5], [-4, 7], [8, 19], [20, 27]];
/** A shop is three and a half metres along the street and three deep into the plaza */
const SHOP = 3.5;
const RECESS = 3;
/** Umbrella tables on the pavements: (side, z) */
const TABLES: Array<[number, number]> = [[-1, -22], [-1, -10], [-1, 1], [-1, 13], [1, -22], [1, -9], [1, 2], [1, 14]];

const gadget = (id: string, name: string, icon: string, price: number): StationChoice => ({
  label: name, price, note: 'Into your bag', arms: 'reach', seconds: 2,
  item: { id, name, icon, price, category: 'gadget', usable: false, description: `Bought at Computer Village. ${name}.` } as Omit<Item, 'quantity'>,
  said: 'Tested in front of you, boxed, receipt written. "Make you come back o!"',
});

/** Where each shop is: its side, the middle of its front along the street */
function shops(): Array<{ side: -1 | 1; z: number; i: number }> {
  const out: Array<{ side: -1 | 1; z: number; i: number }> = [];
  let i = 0;
  for (const side of [-1, 1] as const) for (const [z0, z1] of BLOCKS) for (let z = z0 + SHOP / 2 + 0.2; z + SHOP / 2 <= z1 + 0.01; z += SHOP) out.push({ side, z, i: i++ });
  return out;
}
const SHOPS = shops();
/** The shops the player buys at: phones, laptops, audio, consoles (their places along the street) */
const PHONES = SHOPS.find((s) => s.side < 0 && s.z > -14 && s.z < -10)!;
const LAPTOPS = SHOPS.find((s) => s.side < 0 && s.z > 0 && s.z < 4)!;
const AUDIO = SHOPS.find((s) => s.side > 0 && s.z > -14 && s.z < -10)!;
const CONSOLES = SHOPS.find((s) => s.side > 0 && s.z > 9 && s.z < 13)!;
const counterAt = (s: { side: number; z: number }): [number, number] => [s.side * (FRONT + RECESS - 0.8), s.z];
const standAt = (s: { side: number; z: number }): [number, number] => [s.side * (FRONT + 0.6), s.z];
const dealerAt = (s: { side: number; z: number }): [number, number] => [s.side * (FRONT + RECESS - 0.2), s.z];

function tableSeats(): Seat[] {
  return TABLES.map(([side, z], i) => ({ x: side * (STREET + 1.3), z: z + 0.9, yaw: Math.PI, top: 0.45, group: `stool_${i}` }));
}
const SEATS = tableSeats();
const CROWD_SEATS = SEATS.filter((_, i) => i % 2 === 0);

function build(b: Builder, group: THREE.Group): void {
  const k = new Kit();
  const sheet = new SignSheet();
  // The street and its pavements
  b.ground(0x2f3136, 2 * STREET, 2 * L, 0, 0.02, 0);
  for (const side of [-1, 1]) {
    b.ground(0xa8a29e, WALK, 2 * L, side * (STREET + WALK / 2), 0.03, 0);
    b.ground(0xe5e7eb, 0.15, 2 * L, side * STREET, 0.04, 0);
  }
  for (let z = -L + 2; z < L; z += 5) b.ground(0xf1f5f9, 0.14, 2, 0, 0.03, z);
  const colours = [0xfde68a, 0xe2e8f0, 0xfecaca, 0xbfdbfe, 0xd9f99d, 0xfed7aa];
  // The plazas: their bodies behind the shops, floors above with windows and more boards
  BLOCKS.forEach(([z0, z1], bi) => {
    for (const side of [-1, 1] as const) {
      const floors = 3 + ((bi + (side > 0 ? 1 : 0)) % 2);
      const h = floors * 3.5;
      const colour = colours[(bi + (side > 0 ? 3 : 0)) % colours.length];
      const back = side * (W - 0.3);
      const inner = side * (FRONT + RECESS);
      b.box(colour, Math.abs(back - inner), h, z1 - z0, (back + inner) / 2, 0, (z0 + z1) / 2);
      // Over the shops: the upper floors come out to the front
      b.box(colour, RECESS, h - 3.4, z1 - z0, side * (FRONT + RECESS / 2), 3.4, (z0 + z1) / 2, { solid: false });
      b.box(0x52525b, RECESS + 0.2, 0.25, z1 - z0, side * (FRONT + RECESS / 2), 3.2, (z0 + z1) / 2, { solid: false });
      for (let f = 1; f < floors; f++) for (let z = z0 + 1.2; z < z1 - 0.8; z += 2.6) {
        b.box(0x1e293b, 0.08, 1.6, 1.8, side * (FRONT - 0.02), f * 3.5 + 1.1, z, { solid: false });
        if ((Math.round(z) + f + bi) % 3 === 0) {
          const [n2, s2, bg2] = GADGET_SHOPS[(Math.abs(Math.round(z)) + f * 5 + bi) % GADGET_SHOPS.length];
          sheet.add([n2, s2], bg2, '#ffffff', 2.4, 0.65, side * (FRONT - 0.06), f * 3.5 + 2.9, z, side > 0 ? -Math.PI / 2 : Math.PI / 2);
        }
      }
      b.cylinder(0x1e3a8a, 0.7, 1.5, side * (FRONT + 6), h, z0 + 3, { solid: false });
      b.occupy(Math.min(back, inner), Math.max(back, inner), z0, z1, h);
    }
  });
  // The shops: dividers, a glass case of goods at the back, a shelf on the wall, the board over the front
  for (const s of SHOPS) {
    const x0 = s.side * FRONT;
    const xb = s.side * (FRONT + RECESS);
    for (const dz of [-SHOP / 2, SHOP / 2]) {
      b.box(0xd6d3d1, RECESS, 3.3, 0.12, (x0 + xb) / 2, 0, s.z + dz);
      b.occupy(Math.min(x0, xb), Math.max(x0, xb), s.z + dz - 0.08, s.z + dz + 0.08, 3.3);
    }
    const [cx] = counterAt(s);
    b.box(0x111827, 0.55, 0.95, SHOP - 0.9, cx, 0, s.z).box(0xbfe3ff, 0.5, 0.35, SHOP - 1.0, cx, 0.95, s.z, { solid: false });
    for (let i = 0; i < 6; i++) b.box(i % 2 ? 0x22d3ee : 0x0f172a, 0.12, 0.02, 0.2, cx, 0.97, s.z - 1 + i * 0.4, { solid: false, glow: i % 2 === 1 });
    b.occupy(Math.min(cx - 0.3, cx + 0.3), Math.max(cx - 0.3, cx + 0.3), s.z - SHOP / 2 + 0.4, s.z + SHOP / 2 - 0.4, 1.3);
    b.box(0xf8fafc, 0.3, 1.6, SHOP - 0.4, xb - s.side * 0.15, 1.0, s.z, { solid: false });
    for (let i = 0; i < 8; i++) b.box([0xdc2626, 0x111827, 0x2563eb, 0xf8fafc][i % 4], 0.05, 0.25, 0.14, xb - s.side * 0.32, 1.2 + Math.floor(i / 4) * 0.5, s.z - 1.2 + (i % 4) * 0.7, { solid: false });
    const [name, sub, bg] = GADGET_SHOPS[s.i % GADGET_SHOPS.length];
    sheet.add([name, sub], bg, '#ffffff', SHOP - 0.3, 0.75, s.side * (FRONT - 0.04), 3.75, s.z, s.side > 0 ? -Math.PI / 2 : Math.PI / 2);
  }
  // Umbrellas and the repairers' tables, a stool for the customer at each
  for (const [side, z] of TABLES) {
    const x = side * (STREET + 1.3);
    k.cyl(M.metalDark, 0.03, 0.03, 2.3, x - side * 0.6, 0, z, 6);
    k.geo([M.red, M.yellow, M.green][Math.abs(Math.round(z)) % 3], new THREE.ConeGeometry(1.4, 0.5, 8), x - side * 0.6, 2.4, z);
    k.box(M.woodDark, 0.6, 0.78, 1.1, x, 0, z).box(M.screen, 0.3, 0.02, 0.2, x, 0.79, z);
    k.box(M.black, 0.2, 0.02, 0.1, x + 0.1, 0.8, z + 0.3);
    b.occupy(x - 0.32, x + 0.32, z - 0.58, z + 0.58, 0.8);
  }
  for (const s of SEATS) {
    k.cyl(M.metalDark, 0.03, 0.03, 0.42, s.x, 0, s.z, 6).cyl(M.red, 0.19, 0.19, 0.04, s.x, 0.42, s.z, 12);
  }
  // A hawker's glass box of phones, the generator, a keke parked
  k.box(M.glass, 0.6, 0.5, 0.9, -STREET - 2.1, 1.0, 21).box(M.metalDark, 0.6, 1.0, 0.9, -STREET - 2.1, 0, 21);
  b.occupy(-STREET - 2.45, -STREET - 1.75, 20.5, 21.5, 1.5);
  k.box(M.red, 1.1, 0.8, 0.7, STREET + 2.2, 0, 23).box(M.black, 1.12, 0.12, 0.72, STREET + 2.2, 0.8, 23);
  b.occupy(STREET + 1.6, STREET + 2.8, 22.6, 23.4, 0.9);
  // Banners and bunting over the street
  for (let z = -22; z <= 22; z += 11) for (let i = 0; i < 9; i++) b.box([0xdc2626, 0xfacc15, 0x16a34a, 0x2563eb][i % 4], 0.5, 0.4, 0.05, -STREET + 0.4 + i * (2 * STREET - 0.8) / 8, 6.3 - Math.abs(i - 4) * 0.1, z, { solid: false });
  sheet.add(['OTIGBA STREET', 'Computer Village · Ikeja'], '#1d4ed8', '#ffffff', 6, 1.1, 0, 7.4, -18, 0);
  group.add(k.build('otigba'));
  const signs = sheet.build('otigba signs');
  if (signs) group.add(signs);
  // Cars parked along the kerb on one side
  const cars: Bay[] = [];
  for (let z = -24; z < 24; z += 6) if (Math.abs(z - 2) > 2) cars.push({ x: STREET - 1.2, z, yaw: 0 });
  const mesh = parkedCars(cars, 4321);
  if (mesh) group.add(mesh);
  for (const c of cars) b.occupy(c.x - 0.95, c.x + 0.95, c.z - 2.3, c.z + 2.3, 1.5);
}

function attach(room: PlaceInterior): void {
  addSeats(room, SEATS.filter((s) => !CROWD_SEATS.includes(s)), { name: '🪑 Stool at the repairer\'s', description: 'Sit while your phone is fixed.' });
  room.busySeats.push(...CROWD_SEATS.map((s) => [s.x, s.z] as [number, number]));
  // People on both pavements and in the road, at the shops, at the tables
  const nodes: Array<[number, number]> = [];
  const links: Array<[number, number]> = [];
  for (const x of [-5.3, 0, 5.3]) for (let z = -26; z <= 28; z += 9) nodes.push([x, z]);
  const per = 7;
  for (let c = 0; c < 3; c++) for (let r = 0; r < per; r++) {
    const i = c * per + r;
    if (r + 1 < per) links.push([i, i + 1]);
    if (c + 1 < 3) links.push([i, i + per]);
  }
  const door = nodes.findIndex(([x, z]) => x === 0 && z === 28);
  const spots: CrowdSpot[] = [];
  SHOPS.filter((_, i) => i % 3 === 1).forEach((s) => spots.push({ x: s.side * (FRONT + 0.5), z: s.z, yaw: s.side > 0 ? Math.PI / 2 : -Math.PI / 2, group: 'mall', stay: [5, 12], mode: (s.i % 4 === 0 ? 'talk' : 'idle') }));
  for (const [side, z] of TABLES) spots.push({ x: side * (STREET + 0.4), z: z - 0.8, yaw: side > 0 ? Math.PI / 2 : -Math.PI / 2, group: 'mall', stay: [6, 12], mode: 'talk' });
  const crowd = new MallCrowd({
    nodes, links, doors: [door], spots,
    seats: CROWD_SEATS.map((s) => ({ x: s.x, z: s.z, yaw: s.yaw, y: 0 })),
    shoppers: 0, walkers: 26,
    playerAt: () => MallPlayer.at(),
    origin: room.group.position,
  });
  room.group.add(crowd.group);
  room.crowds.push(crowd);
  room.ticks.push((delta) => crowd.update(delta));
}

const facing = (s: { side: number }) => (s.side > 0 ? -Math.PI / 2 : Math.PI / 2);

export const COMPUTER_VILLAGE: PlaceSpec = {
  key: 'computer-village',
  name: 'Computer Village',
  district: 'Ikeja · Otigba Street',
  room: { width: 2 * W, length: 2 * L, height: 12, floor: 0x9ca3af, wall: 0xe5e7eb, openAir: true },
  build,
  attach,
  staff: [
    { name: 'Emeka Phones', title: 'Phone dealer', at: dealerAt(PHONES), facing: facing(PHONES), outfit: 0x2563eb, gender: 'male', says: 'Customer! Original phones, UK-used and new. Come check.' },
    { name: 'Tunde Laptops', title: 'Laptop dealer', at: dealerAt(LAPTOPS), facing: facing(LAPTOPS), outfit: 0x111827, gender: 'male', says: 'Laptops for school, for work, for gaming.' },
    { name: 'Chioma', title: 'Audio & watches', at: dealerAt(AUDIO), facing: facing(AUDIO), outfit: 0xdb2777, gender: 'female', says: 'Earbuds, headphones, smartwatches. All original.' },
    { name: 'Gamer Joe', title: 'Consoles', at: dealerAt(CONSOLES), facing: facing(CONSOLES), outfit: 0x7c3aed, gender: 'male', says: 'PS5? FIFA? I get am.' },
    { name: 'Engineer Sola', title: 'Phone repairer', at: [STREET + 2.0, -9], facing: -Math.PI / 2, outfit: 0xf59e0b, gender: 'male', says: 'Broken screen? Water damage? I go fix am now now.' },
  ],
  stations: [
    { id: 'phones', name: '📱 Emeka Phones', at: counterAt(PHONES), stand: standAt(PHONES), who: 'Emeka Phones', role: 'Phone dealer · Otigba', text: 'Customer, welcome! Which one you want? New or UK-used, I get am. Original, no be China copy.', choices: [
      gadget('ph_starter', 'Starter Android phone', '📱', 115000), gadget('ph_mid', 'Mid-range phone', '📱', 340000), gadget('ph_camera', 'Camera flagship phone', '📱', 1450000), gadget('ph_promax', 'Pro Max flagship phone', '📱', 2650000),
    ] },
    { id: 'laptops', name: '💻 Tunde Laptops', at: counterAt(LAPTOPS), stand: standAt(LAPTOPS), who: 'Tunde Laptops', role: 'Laptop dealer · Otigba', text: 'Welcome! Laptop for work, for school, for gaming? Tell me your budget, I go show you.', choices: [
      gadget('lt_student', 'Student laptop', '💻', 480000), gadget('lt_pro', 'Pro laptop', '💻', 2800000), gadget('tb_tablet', 'Tablet', '📲', 450000),
    ] },
    { id: 'audio', name: '🎧 Chioma · Audio & watches', at: counterAt(AUDIO), stand: standAt(AUDIO), who: 'Chioma', role: 'Audio & watches · Otigba', text: 'Hello! Earbuds, headphones, smartwatches: all original. Which one you wan test?', choices: [
      gadget('au_wired', 'Wired earpiece', '🎧', 4500), gadget('au_buds', 'Wireless earbuds', '🎧', 32000), gadget('au_anc', 'Noise-cancelling earbuds', '🎧', 290000), gadget('wt_band', 'Fitness band', '⌚', 32000),
    ] },
    { id: 'consoles', name: '🎮 Gamer Joe · Consoles', at: counterAt(CONSOLES), stand: standAt(CONSOLES), who: 'Gamer Joe', role: 'Consoles · Otigba', text: 'My guy! PS5, handheld, game stick: you wan play? Come test am.', choices: [
      gadget('cn_stick', 'Retro game stick', '🎮', 48000), gadget('cn_hand', 'Handheld console', '🎮', 520000), gadget('cn_next', 'Next-gen console', '🎮', 980000),
    ] },
    { id: 'repair', name: '🔧 Engineer Sola · Repairs', at: [STREET + 1.3, -9], stand: [STREET + 0.2, -9], who: 'Engineer Sola', role: 'Phone repairer · Otigba', text: 'Oga, wetin happen to your phone? Screen, battery, charging port, water? Sit down, I go fix am now now.', choices: [
      { label: 'Replace my cracked screen', price: 35000, note: 'While you wait', sit: true, arms: 'rest', seconds: 8, effect: () => {}, said: 'Twenty minutes, one tiny screwdriver, heat pad, and your screen is like new.' },
      { label: 'Change my battery', price: 18000, note: 'While you wait', sit: true, arms: 'rest', seconds: 6, effect: () => {}, said: 'New battery in. "E go last you two days now."' },
      { label: 'A power bank, 20,000 mAh', price: 25000, note: 'Into your bag', arms: 'reach', seconds: 1.8, item: { id: 'powerbank', name: 'Power bank, 20,000 mAh', icon: '🔋', price: 25000, category: 'gadget', usable: false, description: 'For when NEPA takes light.' }, said: 'Charged and tested.' },
    ] },
  ],
};
