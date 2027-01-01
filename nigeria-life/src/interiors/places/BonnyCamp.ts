import * as THREE from 'three';
import type { Builder } from '../../world/kit/ArchKit';
import type { PlaceSpec, PlaceInterior, StationChoice } from './PlaceInterior';
import { Kit, M, signMesh } from '../airport/TerminalKit';
import { MallCrowd, MallPlayer, type CrowdSpot } from '../mall/MallCrowd';
import { realFloor, relight } from '../mall/MallKit';
import { addSeats, type Seat } from './PlaceSeats';

/**
 * Bonny Camp, Victoria Island, inside the gate: the Mammy Market of the barracks, where soldiers
 * and their families and half of VI come to eat and drink. Mama Sergeant's pepper soup joint,
 * the beer parlour with its fridge and its television, the suya man's grill, plastic tables and
 * chairs under the zinc, and the Army's recruitment desk by the gate. Every chair can be sat on.
 */

const W = 14;
const L = 10;
const H = 4.2;
const TABLES: Array<[number, number]> = [[-6, 1], [-2.5, 1], [1, 1], [-6, 4.6], [-2.5, 4.6], [1, 4.6]];

const need = (changes: Record<string, number>) => (backend: { modifyNeed(n: never, v: number): void }) => {
  for (const [k, v] of Object.entries(changes)) backend.modifyNeed(k as never, v);
};
const meal = (label: string, price: number, hunger: number, said: string): StationChoice => ({ label, price, note: `Hunger +${hunger} · at a table`, sit: true, seconds: 6, effect: need({ hunger, fun: 5, social: 4 }), said });
const drink = (label: string, price: number, said: string, fun = 8): StationChoice => ({ label, price, note: `Fun +${fun}`, arms: 'eat', seconds: 3, effect: need({ fun, social: 4, hunger: 2 }), said });

function allSeats(): Seat[] {
  const seats: Seat[] = [];
  TABLES.forEach(([x, z], i) => {
    for (const [dx, dz, yaw, fx, fz] of [[0, -0.8, 0, 0.62, -0.8], [0, 0.8, Math.PI, -0.62, 0.8], [-0.8, 0, Math.PI / 2, -0.8, -0.62], [0.8, 0, -Math.PI / 2, 0.8, 0.62]] as const) {
      seats.push({ x: x + dx, z: z + dz, yaw, top: 0.45, group: `table_${i}`, from: [x + fx, z + fz] });
    }
  });
  return seats;
}
const SEATS = allSeats();
const CROWD_SEATS = SEATS.filter((_, i) => i % 3 === 0 || i % 5 === 1);
const FREE = SEATS.filter((s) => !CROWD_SEATS.includes(s));

function build(b: Builder, group: THREE.Group): void {
  const k = new Kit();
  const signs = new THREE.Group();
  const olive = new THREE.MeshStandardMaterial({ color: 0x4d5b2a, roughness: 0.7 });
  const white = new THREE.MeshStandardMaterial({ color: 0xf3f3ef, roughness: 0.35 });
  const red = new THREE.MeshStandardMaterial({ color: 0xc81e1e, roughness: 0.38 });
  const sign = (lines: string[], w: number, h: number, x: number, y: number, z: number, yaw: number, bg: string) => {
    const s = signMesh(lines, w, h, { bg, fg: '#ffffff', density: 130 });
    s.position.set(x, y, z);
    s.rotation.y = yaw;
    signs.add(s);
  };
  sign(['MAMMY MARKET', 'Bonny Camp · Nigerian Army'], 6, 1.0, 0, 3.3, -L + 0.06, 0, '#4d5b2a');
  // Mama Sergeant's pepper soup joint: a counter, big pots on stoves
  k.box(M.woodDark, 5, 1.0, 0.8, -8, 0, -7).box(M.steel, 5.05, 0.05, 0.85, -8, 1.0, -7);
  for (let i = 0; i < 3; i++) k.cyl(M.metalDark, 0.35, 0.3, 0.45, -9.6 + i * 1.6, 1.05, -7.1, 16).cyl(new THREE.MeshStandardMaterial({ color: 0x9a3412 }), 0.32, 0.32, 0.02, -9.6 + i * 1.6, 1.5, -7.1, 16);
  b.occupy(-10.5, -5.5, -7.4, -6.6, 1.0);
  sign(['MAMA SERGEANT', 'Pepper soup · Point and kill · Isi ewu'], 4.6, 0.7, -8, 2.6, -L + 0.06, 0, '#9a3412');
  // The beer parlour: a counter, the fridge of cold bottles, the TV on its bracket
  k.box(M.woodDark, 5, 1.1, 0.8, 7, 0, -7).box(M.floorDark, 5.05, 0.05, 0.85, 7, 1.1, -7);
  k.box(M.metalDark, 1.4, 2.0, 0.8, 10.6, 0, -9).box(M.lamp, 1.2, 1.6, 0.02, 10.6, 0.25, -8.58);
  for (let r = 0; r < 4; r++) for (let i = 0; i < 6; i++) k.cyl([M.green, M.yellow, M.red][(i + r) % 3], 0.045, 0.045, 0.26, 10.1 + i * 0.2, 0.35 + r * 0.4, -8.65, 8);
  k.box(M.glass, 1.25, 1.7, 0.02, 10.6, 0.2, -8.57);
  b.occupy(4.5, 9.5, -7.4, -6.6, 1.1);
  b.occupy(9.9, 11.3, -9.4, -8.6, 2.0);
  k.box(M.black, 1.5, 0.9, 0.08, 4.2, 2.3, -L + 0.06);
  const pitch = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.8), new THREE.MeshBasicMaterial({ color: 0x16a34a, toneMapped: false }));
  pitch.position.set(4.2, 2.75, -L + 0.11);
  group.add(pitch);
  sign(['BEER PARLOUR', 'Cold · Cold · Cold'], 3.6, 0.6, 7.8, 3.3, -L + 0.06, 0, '#166534');
  // The suya man's grill by the side, glowing
  k.box(M.metalDark, 1.2, 0.9, 2.2, W - 1.8, 0, 2).box(new THREE.MeshBasicMaterial({ color: 0xf97316 }), 1.0, 0.03, 2.0, W - 1.8, 0.92, 2);
  for (let i = 0; i < 10; i++) k.box(M.woodDark, 0.8, 0.03, 0.04, W - 1.8, 0.97, 1.1 + i * 0.2);
  b.occupy(W - 2.4, W - 1.2, 0.9, 3.1, 0.95);
  // Plastic tables and chairs under the zinc roof, on poles
  for (const [x, z] of TABLES) {
    const mat = (x + z) % 2 ? red : white;
    k.soft(mat, 0.9, 0.04, 0.9, x, 0.7, z, 0.04);
    for (const [dx, dz] of [[-0.38, -0.38], [0.38, -0.38], [-0.38, 0.38], [0.38, 0.38]]) k.box(mat, 0.05, 0.7, 0.05, x + dx, 0, z + dz);
    b.occupy(x - 0.45, x + 0.45, z - 0.45, z + 0.45, 0.74);
  }
  for (const s of SEATS) {
    const mat = (Math.round(s.x) + Math.round(s.z)) % 2 ? red : white;
    k.soft(mat, 0.46, 0.04, 0.44, s.x, 0.41, s.z, 0.05, s.yaw);
    k.box(mat, 0.44, 0.4, 0.04, s.x - Math.sin(s.yaw) * 0.22, 0.45, s.z - Math.cos(s.yaw) * 0.22, s.yaw, -0.12);
    for (const [lx, lz] of [[-0.2, 0.18], [0.2, 0.18], [-0.2, -0.2], [0.2, -0.2]]) k.box(mat, 0.05, 0.42, 0.05, s.x + Math.cos(s.yaw) * lx + Math.sin(s.yaw) * lz, 0, s.z - Math.sin(s.yaw) * lx + Math.cos(s.yaw) * lz);
    b.occupy(s.x - 0.22, s.x + 0.22, s.z - 0.22, s.z + 0.22, 0.45);
  }
  for (const [x, z] of [[-8, -1.5], [3.5, -1.5], [-8, 7], [3.5, 7]] as const) k.cyl(M.metalDark, 0.05, 0.05, H - 0.4, x, 0, z, 6);
  // The recruitment desk by the gate: olive, the flag, the poster
  k.box(olive, 2.4, 1.0, 0.8, 9, 0, 6).box(M.woodDark, 2.45, 0.05, 0.85, 9, 1.0, 6);
  b.occupy(7.8, 10.2, 5.6, 6.4, 1.0);
  for (let f = 0; f < 3; f++) k.box(f === 1 ? M.solid : M.green, 0.4, 0.8, 0.03, 8.5 + f * 0.4, 2.0, L - 0.1);
  sign(['NIGERIAN ARMY RECRUITMENT', 'Victory is from God · Join today'], 3.6, 0.7, 9, 2.6, 5.55, Math.PI, '#4d5b2a');
  group.add(k.build('mammy market'), signs);
}

function attach(room: PlaceInterior): void {
  realFloor(room, 2 * W, 2 * L, M.terrazzo, 1.4);
  relight(room, [[-4, H - 0.5, 0], [6, H - 0.5, -3]]);
  addSeats(room, FREE, { name: '🪑 Table', description: 'Sit at a table.' });
  room.busySeats.push(...CROWD_SEATS.map((s) => [s.x, s.z] as [number, number]));
  const spots: CrowdSpot[] = [
    { x: -8.5, z: -5.8, yaw: Math.PI, group: 'mall', stay: [6, 10], mode: 'talk' },
    { x: 6.5, z: -5.8, yaw: Math.PI, group: 'mall', stay: [6, 10], mode: 'talk' },
    { x: W - 3.0, z: 2, yaw: Math.PI / 2, group: 'mall', stay: [6, 10] },
    { x: 9, z: 7.3, yaw: Math.PI, group: 'mall', stay: [5, 9], mode: 'talk' },
  ];
  const crowd = new MallCrowd({
      emptyHanded: true,
    nodes: [[0, 9.2], [4.6, 2.8], [-9.6, 2.8], [-8.5, -4.6], [6.5, -4.6], [10.8, 2.8], [9, 8.2]],
    links: [[0, 1], [1, 2], [2, 3], [1, 4], [3, 4], [1, 5], [0, 6], [5, 6]],
    doors: [0], spots,
    seats: CROWD_SEATS.map((s) => ({ x: s.x, z: s.z, yaw: s.yaw, y: 0 })),
    shoppers: 0, walkers: 4,
    playerAt: () => MallPlayer.at(),
    origin: room.group.position,
  });
  room.group.add(crowd.group);
  room.crowds.push(crowd);
  room.ticks.push((delta) => crowd.update(delta));
}

export const BONNY_CAMP: PlaceSpec = {
  key: 'bonny-camp',
  name: 'Bonny Camp',
  district: 'Victoria Island · Nigerian Army barracks',
  room: { width: 2 * W, length: 2 * L, height: H, floor: 0xbdb5a8, wall: 0xe7e5e4 },
  build,
  attach,
  staff: [
    { name: 'Mama Sergeant', title: 'Pepper soup joint', at: [-8, -8.1], facing: 0, outfit: 0x4d5b2a, gender: 'female', chef: true, says: 'Sit down, pepper soup dey hot!' },
    { name: 'Corporal Dayo', title: 'Beer parlour', at: [7, -8.1], facing: 0, outfit: 0x166534, gender: 'male', says: 'Cold one?' },
    { name: 'Mallam Yusuf', title: 'Suya', at: [W - 0.75, 2], facing: -Math.PI / 2, outfit: 0xf8fafc, gender: 'male', cap: true, says: 'Suya dey!' },
    { name: 'Sergeant Musa', title: 'Army recruitment', at: [9, 6.9], facing: Math.PI, outfit: 0x4d5b2a, gender: 'male', cap: true, says: 'You want to serve your country?' },
  ],
  stations: [
    { id: 'pepper', name: '🍲 Mama Sergeant\'s pepper soup', at: [-8, -7], stand: [-8, -5.7], who: 'Mama Sergeant', role: 'Pepper soup · Mammy Market', text: 'Ehen, my pikin, welcome to Mammy Market! Goat meat pepper soup, catfish point and kill, isi ewu. Sit down, I go bring am.', choices: [
      meal('Goat meat pepper soup', 4000, 40, 'Hot, peppery, the goat meat soft. You sweated and asked for more.'),
      meal('Catfish point and kill', 9000, 60, 'You pointed at the fish, she killed it, and twenty minutes later: heaven in a bowl.'),
      meal('Isi ewu', 7000, 55, 'Goat head in palm oil sauce with utazi. Correct!'),
    ] },
    { id: 'beer', name: '🍺 Beer parlour', at: [7, -7], stand: [7, -5.7], who: 'Corporal Dayo', role: 'Beer parlour · Mammy Market', text: 'My guy, welcome! Cold beer, stout, malt, Chapman. The match is on.', choices: [
      drink('A cold beer', 1200, 'Ice cold, sweating bottle. The match got better.'),
      drink('Stout', 1300, 'Dark and strong.'),
      drink('Chapman', 1500, 'Mammy Market Chapman: strong on the Angostura.', 6),
    ] },
    { id: 'suya', name: '🍢 Mallam Yusuf\'s suya', at: [W - 1.8, 2], stand: [W - 3.1, 2], who: 'Mallam Yusuf', role: 'Suya · Mammy Market', text: 'Sannu! Beef suya, kidney, chicken. How much you want?', choices: [
      { label: 'Suya, ₦2,000 worth', price: 2000, note: 'Hunger +25', arms: 'eat', seconds: 4, effect: need({ hunger: 25, fun: 4 }), said: 'Wrapped in old newspaper with onions and yaji.' },
    ] },
    { id: 'recruit', name: '🎖️ Army recruitment', at: [9, 6], stand: [9, 4.7], who: 'Sergeant Musa', role: 'Nigerian Army recruitment', text: 'Good day! You want to serve your country? The Nigerian Army recruits once a year. Be fit, be ready.', choices: [
      { label: 'Ask how to join', note: 'Information', arms: 'talk', seconds: 2, said: '"Apply online when recruitment opens: your WAEC, your state of origin, your birth certificate. Then the screening and the depot in Zaria."' },
      { label: 'Do the fitness test for fun', note: 'Energy −15 · Fun +10', arms: 'wave', seconds: 6, effect: need({ energy: -15, fun: 10, health: 2 }), said: 'Thirty press-ups, a run round the parade ground. "Not bad, civilian!"' },
    ] },
  ],
};
