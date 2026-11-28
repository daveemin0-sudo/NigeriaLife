import * as THREE from 'three';
import type { Item } from '../../backend/types';
import type { Builder } from '../../world/kit/ArchKit';
import type { PlaceSpec, PlaceInterior, StationChoice } from './PlaceInterior';
import { Kit, M, signMesh, contactShade, mergeFloorDecals } from '../airport/TerminalKit';
import { GoodsMesh, stockRun } from '../mall/Goods';
import { MallCrowd, MallPlayer, type CrowdSpot } from '../mall/MallCrowd';
import { relight } from '../mall/MallKit';
import { addSeats, type Seat } from './PlaceSeats';

/**
 * Amala Shitta, Surulere, inside: the hot counter along the back with its coolers of amala and
 * pots of ewedu, gbegiri and stew, the assorted meat in its tray, the open kitchen behind where the
 * amala is turned with the omorogun over the gas, the cashier with her POS and the account number
 * on the wall, the basin and kettle to wash your hands before you eat, white and red plastic
 * tables and chairs under the ceiling fans, the drinks fridge and the football on the TV. The
 * place is full: people eating with their hands, takeaway customers on the queue. Every chair can
 * be sat on; a plate is ordered and paid for at the counter, carried to the table and eaten there.
 */

const W = 11;
const L = 9;
const H = 4.2;
/** The hot counter along the back, and the kitchen behind it */
const COUNTER = { x0: -7, x1: 5, z: -5.5 };
const CASHIER: [number, number] = [6.8, -5.3];
/** Plastic tables (0.9 m square), four chairs each */
const TABLES: Array<[number, number]> = [];
for (const z of [-0.8, 2.6, 6.0]) for (const x of [-8.0, -4.6, 3.2, 6.6]) TABLES.push([x, z]);
/** The table a date is taken to (Spark) */
const DATE_TABLE: [number, number] = [3.2, 2.6];

const need = (changes: Record<string, number>) => (backend: { modifyNeed(n: never, v: number): void }) => {
  for (const [k, v] of Object.entries(changes)) backend.modifyNeed(k as never, v);
};
const item = (id: string, name: string, icon: string, price: number, energyRestore?: number): Omit<Item, 'quantity'> => ({
  id, name, icon, price, category: 'food', usable: true, description: `From Amala Shitta, Surulere. ${name}.`, energyRestore,
});
const plate = (label: string, price: number, hunger: number, said: string, fun = 5): StationChoice => ({ label, price, note: `Hunger +${hunger} · eat at a table`, sit: true, seconds: 6, effect: need({ hunger, fun }), said });
const drink = (label: string, price: number, said: string): StationChoice => ({ label, price, note: 'A cold drink', arms: 'eat', seconds: 3, effect: need({ hunger: 4, energy: 5 }), said });

/** Four chairs round each table, each sat down on from beside it */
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
const atDateTable = (s: Seat) => Math.abs(s.x - DATE_TABLE[0]) < 1 && Math.abs(s.z - DATE_TABLE[1]) < 1;
/** About one chair in three has someone eating on it */
const CROWD_SEATS = SEATS.filter((s, i) => !atDateTable(s) && (i % 3 === 0 || i % 7 === 2));
const FREE_SEATS = SEATS.filter((s) => !CROWD_SEATS.includes(s));

// --- What it is made of ----------------------------------------------------------------------------

function canvasMaterial(name: string, size: number, draw: (g: CanvasRenderingContext2D, n: number) => void, repeat: [number, number], options: THREE.MeshStandardMaterialParameters = {}): THREE.MeshStandardMaterial {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d')!, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat[0], repeat[1]);
  tex.anisotropy = 4;
  const m = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.4, ...options });
  m.name = name;
  return m;
}

/** Glazed wall tiles, white with a green band, square, grouted */
function wallTiles(length: number): THREE.MeshStandardMaterial {
  return canvasMaterial('wall tiles', 256, (g, n) => {
    g.fillStyle = '#f4f4f0';
    g.fillRect(0, 0, n, n);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      g.fillStyle = j === 0 ? '#1f7a4a' : i % 2 === j % 2 ? '#f7f7f3' : '#ecebe6';
      g.fillRect(i * 64 + 2, j * 64 + 2, 60, 60);
    }
    g.fillStyle = 'rgba(255,255,255,0.35)';
    for (let i = 0; i < 4; i++) g.fillRect(i * 64 + 6, 6, 10, n - 12);
  }, [length / 1.2, 1], { roughness: 0.25 });
}

function floorTiles(): THREE.MeshStandardMaterial {
  return canvasMaterial('floor tiles', 256, (g, n) => {
    g.fillStyle = '#8f8a82';
    g.fillRect(0, 0, n, n);
    const shades = ['#d9cfbf', '#d3c8b7', '#ddd3c4', '#cfc4b2'];
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
      g.fillStyle = shades[(i + j * 2) % 4];
      g.fillRect(i * 128 + 2, j * 128 + 2, 124, 124);
      for (let s = 0; s < 60; s++) {
        g.fillStyle = `rgba(90,70,50,${0.05 + (s % 5) * 0.02})`;
        g.fillRect(i * 128 + 4 + ((s * 37) % 118), j * 128 + 4 + ((s * 53) % 118), 3, 3);
      }
    }
  }, [1, 1], { roughness: 0.55 });
}

const PLASTIC_WHITE = new THREE.MeshStandardMaterial({ color: 0xf3f3ef, roughness: 0.35 });
const PLASTIC_RED = new THREE.MeshStandardMaterial({ color: 0xc81e1e, roughness: 0.38 });
const AMALA = new THREE.MeshStandardMaterial({ color: 0x3a2a22, roughness: 0.8 });
const EWEDU = new THREE.MeshStandardMaterial({ color: 0x3f6212, roughness: 0.6 });
const GBEGIRI = new THREE.MeshStandardMaterial({ color: 0xd59a2a, roughness: 0.6 });
const STEW = new THREE.MeshStandardMaterial({ color: 0xb42318, roughness: 0.5 });
const MEAT = new THREE.MeshStandardMaterial({ color: 0x6b3518, roughness: 0.7 });
const FLAME = new THREE.MeshBasicMaterial({ color: 0x60a5fa, toneMapped: false });

/** A Nigerian plastic chair: splayed legs, a seat, a slatted back, facing yaw */
function plasticChair(k: Kit, s: Seat, mat: THREE.Material): void {
  const fx = Math.sin(s.yaw);
  const fz = Math.cos(s.yaw);
  const c = Math.cos(s.yaw);
  const sn = Math.sin(s.yaw);
  const at = (lx: number, lz: number): [number, number] => [s.x + c * lx + fx * lz, s.z - sn * lx + fz * lz];
  for (const [lx, lz] of [[-0.2, 0.18], [0.2, 0.18], [-0.21, -0.2], [0.21, -0.2]]) {
    const [x, z] = at(lx, lz);
    k.box(mat, 0.05, 0.43, 0.05, x, 0, z, s.yaw, lz > 0 ? 0.08 : -0.08);
  }
  k.soft(mat, 0.46, 0.04, 0.44, s.x, 0.41, s.z, 0.05, s.yaw);
  const [bx, bz] = at(0, -0.22);
  k.box(mat, 0.44, 0.08, 0.04, bx, 0.8, bz, s.yaw, -0.12);
  for (const lx of [-0.15, -0.05, 0.05, 0.15]) {
    const [x, z] = at(lx, -0.21);
    k.box(mat, 0.045, 0.36, 0.03, x, 0.45, z, s.yaw, -0.12);
  }
}

/** A plate of amala, ewedu and gbegiri with meat, in front of a seat at the table */
function servedPlate(k: Kit, s: Seat): void {
  const x = s.x + Math.sin(s.yaw) * 0.42;
  const z = s.z + Math.cos(s.yaw) * 0.42;
  k.cyl(M.solid, 0.15, 0.13, 0.025, x, 0.745, z, 16);
  k.cyl(GBEGIRI, 0.12, 0.12, 0.012, x, 0.77, z, 14);
  k.cyl(EWEDU, 0.07, 0.09, 0.014, x + 0.04, 0.776, z - 0.03, 12);
  k.geo(AMALA, new THREE.SphereGeometry(0.075, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), x - 0.03, 0.772, z + 0.02);
  k.box(MEAT, 0.05, 0.035, 0.04, x + 0.07, 0.78, z + 0.05, 0.4);
  k.box(MEAT, 0.045, 0.03, 0.05, x - 0.08, 0.78, z - 0.05, 1.1);
  // A small bowl of water beside it, for the fingers
  k.cyl(M.steel, 0.06, 0.05, 0.05, x + Math.cos(s.yaw) * 0.22, 0.745, z - Math.sin(s.yaw) * 0.22, 12);
}

function build(b: Builder, group: THREE.Group): void {
  const k = new Kit();
  const signs = new THREE.Group();
  signs.name = 'buka signs';
  const goods = new GoodsMesh();

  // --- The hot counter: glass-fronted, steel top, coolers and pots, the assorted tray ---
  const cx = (COUNTER.x0 + COUNTER.x1) / 2;
  const clen = COUNTER.x1 - COUNTER.x0;
  k.soft(M.solid, clen, 0.95, 0.85, cx, 0, COUNTER.z, 0.05);
  k.box(M.green, clen, 0.18, 0.02, cx, 0.6, COUNTER.z + 0.43);
  k.box(M.steel, clen + 0.1, 0.04, 0.95, cx, 0.95, COUNTER.z);
  k.box(M.glass, clen, 0.38, 0.02, cx, 0.99, COUNTER.z + 0.42);
  b.occupy(COUNTER.x0, COUNTER.x1, COUNTER.z - 0.45, COUNTER.z + 0.45, 1.0);
  const pots: Array<[THREE.Material, THREE.Material, number]> = [
    [new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.4 }), AMALA, 0.32], [new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.4 }), AMALA, 0.32],
    [M.steel, EWEDU, 0.28], [M.steel, GBEGIRI, 0.28], [M.steel, STEW, 0.28], [M.steel, EWEDU, 0.26], [M.steel, GBEGIRI, 0.26],
  ];
  pots.forEach(([body, food, r], i) => {
    const x = COUNTER.x0 + 0.7 + i * 1.25;
    k.cyl(body, r, r * 0.92, 0.42, x, 0.97, COUNTER.z - 0.08, 18);
    k.cyl(food, r - 0.03, r - 0.03, 0.02, x, 1.37, COUNTER.z - 0.08, 18);
    if (food === AMALA) for (let m = 0; m < 3; m++) k.geo(AMALA, new THREE.SphereGeometry(0.09, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2), x - 0.1 + m * 0.1, 1.38, COUNTER.z - 0.1 + (m % 2) * 0.08);
    k.box(M.steel, 0.05, 0.02, 0.36, x + r * 0.6, 1.4, COUNTER.z - 0.05, 0.4);
  });
  // The assorted: beef, shaki, ponmo, fish in a steel tray, the stack of plates and bowls
  const tx = COUNTER.x1 - 1.8;
  k.box(M.steel, 1.2, 0.1, 0.5, tx, 0.97, COUNTER.z - 0.08);
  for (let i = 0; i < 18; i++) k.box(i % 4 === 3 ? new THREE.MeshStandardMaterial({ color: 0xe7d3a8, roughness: 0.6 }) : MEAT, 0.1, 0.05, 0.08, tx - 0.5 + (i % 6) * 0.2, 1.07, COUNTER.z - 0.22 + Math.floor(i / 6) * 0.15, i * 0.7);
  for (let i = 0; i < 8; i++) k.cyl(M.solid, 0.14, 0.12, 0.02, COUNTER.x1 - 0.55, 0.99 + i * 0.022, COUNTER.z - 0.05, 16);
  // The menu, painted on a board over the counter
  const menu = signMesh(['AMALA SHITTA', 'Amala · Ewedu · Gbegiri · Assorted · Goat meat · Fish · Ponmo · Shaki', 'Plate ₦4,500 · Goat meat ₦6,000 · Takeaway ₦4,500'], 9, 1.5, { bg: '#14532d', fg: '#fde68a', density: 110, accent: '#facc15' });
  menu.position.set(cx, 3.05, -L + 0.08);
  signs.add(menu);

  // --- The kitchen behind: gas rings under the big pots, the omorogun in the amala, gas bottles, the water drum ---
  k.box(M.steel, 9, 0.9, 0.7, -2.5, 0, -L + 0.45);
  b.occupy(-7, 2, -L, -L + 0.85, 0.9);
  for (const [x, z] of [[-5, -8.1], [-2, -8.1]] as const) {
    k.box(M.black, 0.9, 0.5, 0.9, x, 0, z);
    k.geo(FLAME, new THREE.TorusGeometry(0.22, 0.03, 6, 20).rotateX(Math.PI / 2), x, 0.52, z);
    k.cyl(M.metalDark, 0.48, 0.42, 0.55, x, 0.55, z, 20);
    k.cyl(AMALA, 0.44, 0.44, 0.02, x, 1.05, z, 20);
    b.occupy(x - 0.5, x + 0.5, z - 0.5, z + 0.5, 1.1);
  }
  for (const [x, colour] of [[1.2, 0x15803d], [1.8, 0x1d4ed8]] as const) {
    const mat = new THREE.MeshStandardMaterial({ color: colour, roughness: 0.35, metalness: 0.3 });
    k.cyl(mat, 0.17, 0.17, 0.7, x, 0, -8.3, 14);
    k.geo(mat, new THREE.SphereGeometry(0.17, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), x, 0.7, -8.3);
  }
  k.cyl(new THREE.MeshStandardMaterial({ color: 0x1e40af, roughness: 0.5 }), 0.32, 0.32, 0.9, 3.4, 0, -8.3, 18);
  b.occupy(0.9, 3.8, -8.7, -7.9, 0.9);
  for (const x of [-6.2, -3.5, -0.8]) {
    k.box(M.wood, 1.6, 0.03, 0.3, x, 2.0, -L + 0.2);
    for (let i = 0; i < 4; i++) k.cyl(M.solid, 0.12, 0.1, 0.08, x - 0.5 + i * 0.33, 2.03, -L + 0.2, 12);
  }

  // --- The cashier: a desk, the POS, the account number on the wall ---
  k.soft(M.woodDark, 1.7, 1.0, 0.75, CASHIER[0], 0, CASHIER[1], 0.05);
  k.box(M.black, 0.12, 0.05, 0.2, CASHIER[0] - 0.3, 1.0, CASHIER[1]);
  k.box(M.screen, 0.1, 0.02, 0.08, CASHIER[0] - 0.3, 1.05, CASHIER[1] + 0.02);
  b.occupy(CASHIER[0] - 0.85, CASHIER[0] + 0.85, CASHIER[1] - 0.38, CASHIER[1] + 0.38, 1.0);
  const pay = signMesh(['PAY HERE · TRANSFER / POS / CASH', 'Shitta Foods Ltd · 0123456789'], 2.6, 0.7, { bg: '#facc15', fg: '#111827', density: 120 });
  pay.position.set(CASHIER[0], 2.4, -L + 0.08);
  signs.add(pay);

  // --- The hand-wash basin and its kettle, by the left wall ---
  k.box(M.metalDark, 0.5, 0.75, 0.5, -W + 0.4, 0, -2.5).cyl(M.steel, 0.26, 0.2, 0.14, -W + 0.4, 0.75, -2.5, 16);
  k.cyl(new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.3 }), 0.1, 0.12, 0.22, -W + 0.4, 0.89, -2.25, 12);
  k.box(new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.4 }), 0.08, 0.04, 0.06, -W + 0.3, 0.9, -2.75);
  b.occupy(-W, -W + 0.7, -2.8, -2.2, 0.9);
  const wash = signMesh(['WASH YOUR HANDS', 'before you chop'], 1.4, 0.45, { bg: '#0369a1', fg: '#ffffff', density: 140 });
  wash.position.set(-W + 0.06, 1.8, -2.5);
  wash.rotation.y = Math.PI / 2;
  signs.add(wash);

  // --- The drinks fridge, glass-fronted, and the TV on the wall with the football ---
  k.box(M.metalDark, 0.8, 2.0, 1.2, W - 0.45, 0, -2.5);
  k.box(M.lamp, 0.02, 1.6, 1.0, W - 0.86, 0.25, -2.5);
  stockRun(goods, [['cola', 'orange'], ['malt', 'water'], ['lemon', 'cola'], ['malt', 'juice']], [0.3, 0.7, 1.1, 1.5], [W - 0.62, -1.95], 1.1, -Math.PI / 2, 0.3);
  k.box(M.glass, 0.02, 1.8, 1.1, W - 0.87, 0.15, -2.5);
  b.occupy(W - 0.9, W, -3.1, -1.9, 2.0);
  k.box(M.black, 0.08, 0.75, 1.3, W - 0.06, 1.9, 3.2);
  const pitch = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.66), new THREE.MeshBasicMaterial({ color: 0x15803d, toneMapped: false }));
  pitch.position.set(W - 0.11, 2.27, 3.2);
  pitch.rotation.y = -Math.PI / 2;
  signs.add(pitch);
  for (const dz of [-0.4, 0, 0.4]) k.box(M.lamp, 0.01, 0.01, 0.01 + Math.abs(dz) * 0.2, W - 0.12, 2.27, 3.2 + dz);

  // --- Tables and plastic chairs, plates on the tables where people are eating ---
  TABLES.forEach(([x, z], i) => {
    const mat = i % 3 === 1 ? PLASTIC_RED : PLASTIC_WHITE;
    k.soft(mat, 0.9, 0.04, 0.9, x, 0.7, z, 0.04);
    for (const [dx, dz] of [[-0.38, -0.38], [0.38, -0.38], [-0.38, 0.38], [0.38, 0.38]]) k.box(mat, 0.05, 0.7, 0.05, x + dx, 0, z + dz);
    b.occupy(x - 0.45, x + 0.45, z - 0.45, z + 0.45, 0.74);
    group.add(contactShade(1.8, 1.8, x, z, 0.28));
  });
  SEATS.forEach((s, i) => {
    plasticChair(k, s, Math.floor(i / 4) % 3 === 1 ? PLASTIC_RED : PLASTIC_WHITE);
    b.occupy(s.x - 0.22, s.x + 0.22, s.z - 0.22, s.z + 0.22, 0.45);
  });
  for (const s of CROWD_SEATS) servedPlate(k, s);

  // --- Ceiling fans (turning: see attach), a strip light, the walls tiled to shoulder height ---
  const fans = new THREE.Group();
  fans.name = 'ceiling fans';
  for (const [x, z] of [[-6.3, 0.9], [-6.3, 4.6], [4.9, 0.9], [4.9, 4.6]] as const) {
    const fan = new Kit();
    fan.cyl(M.metalDark, 0.02, 0.02, 0.5, 0, -0.5, 0, 6).cyl(M.solid, 0.12, 0.1, 0.12, 0, -0.6, 0, 12);
    for (let i = 0; i < 3; i++) fan.box(M.wood, 0.55, 0.015, 0.12, Math.cos((i * 2 * Math.PI) / 3) * 0.36, -0.55, Math.sin((i * 2 * Math.PI) / 3) * 0.36, -(i * 2 * Math.PI) / 3);
    const f = fan.build('fan');
    f.position.set(x, H, z);
    fans.add(f);
  }
  group.add(fans);
  for (const [len, x, z, yaw] of [[2 * W, 0, -L + 0.03, 0], [2 * L, -W + 0.03, 0, Math.PI / 2], [2 * L, W - 0.03, 0, -Math.PI / 2]] as const) {
    const dado = new THREE.Mesh(new THREE.PlaneGeometry(len, 1.5), wallTiles(len));
    dado.position.set(x, 0.75, z);
    dado.rotation.y = yaw;
    const holder = new THREE.Group();
    holder.name = `tiled wall ${x},${z}`;
    holder.add(dado);
    group.add(holder);
  }
  group.add(k.build('amala shitta'), goods.build('buka drinks'), signs);
}

function attach(room: PlaceInterior): void {
  const g = room.group;
  const floor = g.getObjectByName('interior_floor_mesh') as THREE.Mesh | undefined;
  if (floor) {
    const geo = floor.geometry as THREE.BufferGeometry;
    const uv = geo.getAttribute('uv') as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * 2 * W) / 1.2, (uv.getY(i) * 2 * L) / 1.2);
    uv.needsUpdate = true;
    floor.material = floorTiles();
  }
  relight(room, [[-5, H - 0.6, 1], [5, H - 0.6, 1], [0, H - 0.6, -6]]);
  mergeFloorDecals(g);
  // The fans turn; the omorogun goes round in the pot
  const fans = g.getObjectByName('ceiling fans');
  const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 1.2, 6), M.wood);
  stick.rotation.z = 0.5;
  const turner = new THREE.Group();
  turner.position.set(-2, 1.1, -8.1);
  stick.position.set(0.18, 0.35, 0);
  turner.add(stick);
  g.add(turner);
  let t = 0;
  room.ticks.push((delta) => {
    t += delta;
    fans?.children.forEach((f, i) => { f.rotation.y += delta * (7 + i * 0.4); });
    turner.rotation.y = t * 2.4;
  });

  addSeats(room, FREE_SEATS, { name: '🪑 Table', description: 'Sit down at a table.' });
  room.busySeats.push(...CROWD_SEATS.map((s) => [s.x, s.z] as [number, number]));

  // Who is in: people eating, takeaway customers on the queue, someone washing their hands
  const nodes: Array<[number, number]> = [[0, 8.2], [0, 4.2], [-0.6, -3.4], [-9.6, -3.4], [9.4, -3.4], [-6.3, -3.4], [1.6, 4.2], [-9.6, 1.0]];
  const links: Array<[number, number]> = [[0, 1], [1, 2], [2, 5], [5, 3], [2, 4], [1, 6], [3, 7]];
  const spots: CrowdSpot[] = [
    { x: -2.6, z: -3.0, yaw: Math.PI, group: 'shop', stay: [3, 6] },
    { x: 1.0, z: -3.0, yaw: Math.PI, group: 'shop', stay: [3, 6] },
    { x: -2.2, z: -4.55, yaw: Math.PI, group: 'shop', till: [-2.2, -3.4], stay: [6, 10], mode: 'talk', node: 2 },
    { x: 2.0, z: -4.55, yaw: Math.PI, group: 'shop', till: [2.0, -3.4], stay: [6, 10], mode: 'talk', node: 2 },
    { x: -9.9, z: -2.5, yaw: -Math.PI / 2, group: 'mall', stay: [4, 8] },
    { x: 9.2, z: -1.4, yaw: Math.PI / 2, group: 'mall', stay: [3, 6] },
    { x: 9.4, z: 3.2, yaw: Math.PI / 2, group: 'mall', stay: [8, 16], mode: 'talk' },
  ];
  const crowd = new MallCrowd({
    nodes, links, doors: [0], spots,
    seats: CROWD_SEATS.map((s) => ({ x: s.x, z: s.z, yaw: s.yaw, y: 0 })),
    shoppers: 4, walkers: 2,
    playerAt: () => MallPlayer.at(),
    origin: g.position,
  });
  g.add(crowd.group);
  room.crowds.push(crowd);
  room.ticks.push((delta) => crowd.update(delta));
}

export const AMALA_SHITTA: PlaceSpec = {
  key: 'amala-shitta',
  name: 'Amala Shitta',
  district: 'Surulere · buka',
  room: { width: 2 * W, length: 2 * L, height: H, floor: 0xd9cfbf, wall: 0xf5f0e6 },
  build,
  attach,
  staff: [
    { name: 'Iya Shitta', title: 'Owner', at: [0, -6.5], facing: 0, outfit: 0x15803d, gender: 'female', chef: true, says: 'Sit down! Amala dey hot, gbegiri dey sweet!' },
    { name: 'Bisi', title: 'Server', at: [-4, -6.5], facing: 0, outfit: 0x15803d, gender: 'female', chef: true, says: 'Ewedu or gbegiri? Or both?' },
    { name: 'Kemi', title: 'Cashier', at: [CASHIER[0], CASHIER[1] - 0.9], facing: 0, outfit: 0xfacc15, gender: 'female', says: 'Transfer or POS?' },
    { name: 'Boy Ade', title: 'Server', at: [-1.2, 1.2], facing: Math.PI, outfit: 0xfacc15, gender: 'male', says: 'Table or takeaway?' },
  ],
  stations: [
    { id: 'counter', name: '🍲 Order at the counter', at: [0, COUNTER.z], stand: [0, COUNTER.z + 1.25], who: 'Iya Shitta', role: 'Amala Shitta · Surulere', text: 'Ehen, my customer! Wetin I go give you? Amala dey hot, ewedu fresh, gbegiri sweet. Assorted, goat meat, fish, ponmo: e dey.', choices: [
      plate('Amala, ewedu, gbegiri and assorted meat', 4500, 65, 'Hot amala, soft and black, gbegiri and ewedu over it, assorted on top. You licked your fingers.', 6),
      plate('Amala with goat meat in pepper sauce', 6000, 70, 'Goat meat in pepper sauce over amala. The pepper reached your ears. Correct!'),
      plate('Amala and ewedu with fresh fish', 5500, 65, 'Fresh fish, soft, in stew, with ewedu. Sweet.'),
      plate('Amala with ponmo and shaki', 5000, 62, 'Ponmo and shaki, chewy and peppery, with gbegiri.'),
      { label: 'Takeaway pack of amala for later', price: 4500, note: 'Into your bag', arms: 'reach', seconds: 1.8, item: item('buka_takeaway', 'Takeaway amala & ewedu', '🥡', 4500, 20), said: 'Packed in nylon and foil, still hot.' },
    ] },
    { id: 'cashier', name: '💳 Kemi at the cashier', at: [CASHIER[0], CASHIER[1]], stand: [CASHIER[0], CASHIER[1] + 1.15], who: 'Kemi', role: 'Cashier · Amala Shitta', text: 'Good afternoon! Na here you go pay: transfer, POS or cash. You wan pay for somebody?', choices: [
      { label: 'Pay for the plate of the man on the queue', price: 4500, note: 'Social +8', arms: 'reach', seconds: 2, effect: need({ social: 8 }), said: '"God bless you, my brother!" He shook your hand twice.' },
      { label: 'Buy the security man a plate', price: 4500, note: 'Social +6', arms: 'reach', seconds: 2, effect: need({ social: 6 }), said: 'Kemi waved him in. "Your oga don pay for you!"' },
    ] },
    { id: 'wash', name: '🚰 Wash your hands', at: [-W + 0.4, -2.5], stand: [-W + 1.5, -2.5], who: 'Basin and kettle', role: 'Before you chop', text: 'A basin, a kettle of water, a bar of soap. Amala is eaten with the hand.', choices: [
      { label: 'Wash your hands', note: 'Hygiene +6', arms: 'reach', seconds: 3, effect: need({ hygiene: 6 }), said: 'Water from the kettle, soap, rinse. Ready to chop.' },
    ] },
    { id: 'fridge', name: '🥤 Drinks fridge', at: [W - 0.45, -2.5], stand: [W - 1.6, -2.5], who: 'Drinks fridge', role: 'Cold cold', text: 'Coke, Fanta, malt, water, zobo: cold.', choices: [
      drink('A cold Coke', 600, 'Ice cold. The first sip after amala!'),
      drink('Chilled zobo with ginger', 800, 'Cold zobo with a ginger kick.'),
      drink('A bottle of malt', 700, 'Sweet, cold malt.'),
      drink('Bottled water', 300, 'Cold water. You needed it after that pepper.'),
    ] },
  ],
};
