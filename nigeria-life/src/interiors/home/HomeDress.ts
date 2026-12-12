/**
 * Plan-key dressing for Nigerian home interiors: clutter, signage, and zone props
 * without moving furniture spots or station anchors.
 */
import * as THREE from 'three';
import { Builder, signBoard } from '../../world/kit/ArchKit';
import type { HomePlan, PlanRoom } from '../../housing/HomePlan';
import type { HomeStandard } from '../../housing/HomeStandard';
import { board } from '../buka/BukaDressing';

export interface DressFootprint {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  height: number;
}

export interface HomeDressResult {
  group: THREE.Group;
  footprints: DressFootprint[];
}

const SACHET = 0x38bdf8;
const CRATE = 0xd97706;
const WOOD = 0x78350f;
const PLASTIC = 0xdc2626;
const TEAL = 0x0f766e;

function roomCentre(r: PlanRoom): { x: number; z: number } {
  return { x: (r.minX + r.maxX) / 2, z: (r.minZ + r.maxZ) / 2 };
}

function sachetCrate(b: Builder, x: number, z: number): void {
  b.box(CRATE, 0.55, 0.42, 0.38, x, 0, z, { solid: false });
  for (let i = 0; i < 6; i++) {
    b.box(SACHET, 0.08, 0.22, 0.14, x - 0.18 + (i % 3) * 0.18, 0.43, z - 0.08 + Math.floor(i / 3) * 0.16, { solid: false });
  }
}

function shoeMat(b: Builder, x: number, z: number): void {
  b.box(0x57534e, 0.75, 0.02, 0.45, x, 0.01, z, { solid: false });
  for (const [sx, sz] of [[-0.22, 0.08], [0.05, -0.06], [0.28, 0.05]] as const) {
    b.box(0x1c1917, 0.22, 0.08, 0.32, x + sx, 0.05, z + sz, { solid: false });
  }
}

function prepaidMeter(b: Builder, x: number, z: number, yaw = 0): void {
  b.box(0xf8fafc, 0.35, 0.55, 0.14, x, 0.28, z, { yaw, solid: false });
  b.box(0xfacc15, 0.28, 0.18, 0.04, x, 0.52, z + (yaw ? 0.06 : 0.06), { glow: true, yaw, solid: false });
  b.box(0x1e293b, 0.22, 0.14, 0.02, x, 0.38, z + (yaw ? 0.07 : 0.07), { solid: false, yaw });
}

function wallCalendar(b: Builder, x: number, z: number, yaw = 0): void {
  b.box(0xfef3c7, 0.38, 0.52, 0.03, x, 1.45, z, { yaw, solid: false });
  b.box(0xdc2626, 0.32, 0.08, 0.02, x, 1.62, z + 0.02, { yaw, solid: false });
}

function kitchenProps(b: Builder, room: PlanRoom, basic: boolean): void {
  const { x } = roomCentre(room);
  const backZ = room.minZ + 0.55;
  b.box(WOOD, 0.9, 0.55, 0.32, room.minX + 1.1, 0, backZ, { solid: false });
  for (let i = 0; i < 3; i++) b.cylinder(PLASTIC, 0.12, 0.16, room.minX + 0.7 + i * 0.22, 0.56, backZ - 0.35, { solid: false });
  b.box(0x57534e, 0.38, 0.55, 0.38, room.maxX - 0.85, 0, backZ + 0.2, { solid: false });
  if (basic) {
    b.cylinder(0x1e293b, 0.16, 0.42, room.maxX - 0.85, 0.21, backZ + 0.2, { solid: false });
    b.box(0xf97316, 0.12, 0.08, 0.12, room.maxX - 0.85, 0.48, backZ + 0.2, { glow: true, solid: false });
  } else {
    b.box(0x94a3b8, 0.42, 0.08, 0.32, x, 0.92, room.maxZ - 0.55, { solid: false });
    for (let i = 0; i < 4; i++) b.box([0xdc2626, 0x16a34a, 0xfacc15, 0x7c3aed][i], 0.08, 0.14, 0.08, room.maxX - 1.2, 1.02, backZ + 0.35 + i * 0.14, { solid: false });
  }
}

function parlourProps(b: Builder, room: PlanRoom, plan: HomePlan, standard: HomeStandard): void {
  const hw = plan.width / 2;
  const basic = standard === 'basic';
  shoeMat(b, plan.entrance.x - 0.9, plan.frontZ - 0.85);
  prepaidMeter(b, plan.entrance.x + 1.55, plan.frontZ - 0.25);
  const leftX = room.minX + 0.35;
  wallCalendar(b, leftX, (room.minZ + room.maxZ) / 2, Math.PI / 2);
  sachetCrate(b, room.maxX - 0.95, room.minZ + 1.0);
  b.box(TEAL, 0.42, 0.85, 0.22, room.minX + 0.85, 0, room.maxZ - 1.1, { solid: false });
  b.box(0x15803d, 0.35, 0.08, 0.35, room.minX + 0.85, 0.86, room.maxZ - 1.1, { solid: false });
  if (!basic) {
    b.box(0x1c1917, 1.1, 0.45, 0.32, room.maxX - 1.6, 0, room.maxZ - 0.85, { solid: false });
    b.occupy(room.maxX - 2.15, room.maxX - 1.05, room.maxZ - 1.05, room.maxZ - 0.65, 0.5);
    b.cylinder(0x44403c, 0.22, 1.0, room.minX + 1.5, 0, room.minZ + 1.8, { sides: 12, solid: false });
  }
  if (standard === 'luxury') {
    b.box(0xd4af37, 0.65, 0.12, 0.4, -hw + 0.5, 2.35, room.maxZ - 0.25, { solid: false });
    b.box(0xf8fafc, 0.55, 0.42, 0.08, room.maxX - 2.2, 0.21, room.minZ + 1.4, { solid: false });
  }
}

function bedroomProps(b: Builder, room: PlanRoom, standard: HomeStandard): void {
  const sideX = room.minX + 0.55;
  const backZ = room.minZ + 0.7;
  b.box(WOOD, 0.55, 1.75, 0.38, sideX, 0, backZ);
  b.occupy(sideX - 0.3, sideX + 0.3, backZ - 0.22, backZ + 0.22, 1.8);
  for (let i = 0; i < 4; i++) b.box([0x1d4ed8, 0x7c3aed, 0x0f766e, 0xfacc15][i], 0.38, 0.02, 0.28, sideX, 0.55 + i * 0.38, backZ + 0.02, { solid: false });
  b.box(0xf8fafc, 0.42, 0.08, 0.35, room.maxX - 0.75, 0.52, room.maxZ - 0.65, { solid: false });
  if (standard !== 'basic') {
    b.box(0x57534e, 0.38, 0.55, 0.28, room.maxX - 0.75, 0, room.maxZ - 0.65, { solid: false });
    b.box(0x1c1917, 0.32, 0.06, 0.22, room.maxX - 0.75, 0.56, room.maxZ - 0.65, { solid: false });
  }
}

function bathroomProps(b: Builder, room: PlanRoom): void {
  const { x } = roomCentre(room);
  b.box(0xf8fafc, 0.52, 0.85, 0.22, room.maxX - 0.45, 0, room.minZ + 0.55, { solid: false });
  for (let i = 0; i < 3; i++) b.box([0x38bdf8, 0xf472b6, 0x86efac][i], 0.1, 0.22, 0.1, room.maxX - 0.55, 0.64 + i * 0.2, room.minZ + 0.55, { solid: false });
  b.box(0xe2e8f0, 0.35, 0.02, 0.55, x, 0.01, room.maxZ - 0.35, { solid: false });
}

function corridorProps(b: Builder, room: PlanRoom): void {
  b.box(WOOD, 1.8, 0.04, 0.75, roomCentre(room).x, 0.01, room.minZ + 0.55, { solid: false });
  for (const side of [-1, 1]) {
    b.box(0x1c1917, 0.22, 0.08, 0.32, room.minX + 0.35, 0.05, roomCentre(room).z + side * 0.65, { solid: false });
    b.box(0x1c1917, 0.22, 0.08, 0.32, room.maxX - 0.35, 0.05, roomCentre(room).z + side * 0.65, { solid: false });
  }
}

function welcomeSign(group: THREE.Group, plan: HomePlan): void {
  const board = signBoard(['WELCOME', 'NEPA • PREPAID'], 1.1, 0.42, '#0f172a', '#facc15');
  board.position.set(plan.entrance.x - 1.35, 1.65, plan.frontZ - 0.22);
  board.rotation.y = Math.PI;
  group.add(board);
}

function dressZones(b: Builder, plan: HomePlan, standard: HomeStandard): void {
  for (const room of plan.rooms) {
    if (room.kind === 'parlour' || room.kind === 'studio') parlourProps(b, room, plan, standard);
    else if (room.kind === 'kitchen') kitchenProps(b, room, standard === 'basic');
    else if (room.kind === 'bedroom') bedroomProps(b, room, standard);
    else if (room.kind === 'bathroom' || room.kind === 'ensuite') bathroomProps(b, room);
    else if (room.kind === 'corridor') corridorProps(b, room);
  }
}

function dressSelfContain(b: Builder, plan: HomePlan, standard: HomeStandard, extra: THREE.Object3D[]): void {
  const studio = plan.rooms.find((r) => r.kind === 'studio');
  if (studio) parlourProps(b, studio, plan, standard);
  const bath = plan.rooms.find((r) => r.kind === 'bathroom');
  if (bath) bathroomProps(b, bath);
  b.box(WOOD, 0.85, 0.55, 0.32, plan.spots.cooker.x + 0.5, 0, plan.spots.cooker.z, { solid: false });
  sachetCrate(b, studio ? studio.minX + 1.0 : -3, studio ? studio.maxZ - 0.9 : 2);
  if (studio) livedIn(b, plan, studio, extra);
}

/**
 * A room somebody lives in, not a showroom: clothes drying on a line along the wall, a standing mirror and
 * the shoes under it, the Ghana-must-go bag and the suitcase by the bed, the rechargeable lamp on its stool,
 * rice and yams and oil by the kitchen, buckets and bowls by the drum, curtains at the windows, and on the
 * back wall a poster, the family photo and a blessing.
 * All of it in the corners and along the walls, clear of the doors, the walk in and every station.
 */
function livedIn(b: Builder, plan: HomePlan, room: PlanRoom, extra: THREE.Object3D[]): void {
  const left = room.minX + 0.12;
  const back = room.minZ + 0.12;
  const front = room.maxZ;
  const right = room.maxX;
  // The clothes line along the left wall, near the front: a rope between two nails, the washing pegged on it
  // (The television stands against this wall nearer the back: the line and the rack stay in front of it)
  const lineZ0 = front - 2.45;
  const lineZ1 = front - 1.05;
  b.box(0xe7e5e4, 0.02, 0.02, lineZ1 - lineZ0, left + 0.25, 1.95, (lineZ0 + lineZ1) / 2, { solid: false });
  const washing = [0x2563eb, 0xfacc15, 0xdc2626, 0x16a34a];
  washing.forEach((c, i) => {
    const z = lineZ0 + 0.2 + i * ((lineZ1 - lineZ0 - 0.4) / (washing.length - 1));
    const long = i % 3 === 1;
    b.box(c, 0.03, long ? 0.75 : 0.5, 0.38, left + 0.25, 1.95 - (long ? 0.75 : 0.5), z, { solid: false });
  });
  // A standing mirror and the shoe rack under the line
  b.box(0x5b3a1e, 0.08, 1.6, 0.6, left + 0.18, 0, front - 0.45);
  b.box(0xcbd5e1, 0.02, 1.4, 0.5, left + 0.23, 0.1, front - 0.45, { solid: false });
  b.box(0x78350f, 0.32, 0.45, 1.1, left + 0.2, 0, front - 1.45);
  for (let i = 0; i < 4; i++) b.box([0x1c1917, 0x7c2d12, 0xf8fafc, 0x1e3a8a][i], 0.22, 0.08, 0.26, left + 0.2, 0.46, front - 1.85 + i * 0.27, { solid: false });
  // By the bed: the striped Ghana-must-go bag and a suitcase, the rechargeable lamp on a stool
  const bed = plan.spots.bed;
  const bagX = Math.min(right - 0.5, bed.x - 1.5);
  const bagZ = Math.min(front - 0.6, bed.z + 1.7);
  b.box(0xdbeafe, 0.7, 0.45, 0.4, bagX, 0, bagZ);
  for (let k = 0; k < 4; k++) b.box(k % 2 ? 0x1d4ed8 : 0xdc2626, 0.71, 0.05, 0.41, bagX, 0.06 + k * 0.1, bagZ, { solid: false });
  b.box(0x334155, 0.45, 0.65, 0.25, bagX + 0.65, 0, bagZ + 0.05);
  b.cylinder(0x78350f, 0.17, 0.45, bagX - 0.65, 0, bagZ - 0.1, { sides: 12 });
  b.box(0xf8fafc, 0.12, 0.2, 0.12, bagX - 0.65, 0.45, bagZ - 0.1, { glow: true, solid: false });
  // By the kitchen: a bag of rice, yam tubers, a keg of groundnut oil
  const cook = plan.spots.cooker;
  // (between the end of the counter and the cooker, and in front of them)
  const kx = cook.x - 0.6;
  b.box(0xf5f5f4, 0.36, 0.55, 0.28, kx, 0, cook.z + 0.12, { solid: false });
  b.box(0x16a34a, 0.26, 0.12, 0.02, kx, 0.3, cook.z + 0.27, { solid: false });
  for (let i = 0; i < 3; i++) b.box(0x7c4a23, 0.36, 0.11, 0.11, kx, 0.055, cook.z + 0.5 + i * 0.12, { yaw: 0.2 * i, solid: false });
  b.box(0xfde047, 0.2, 0.36, 0.2, kx + 0.3, 0, cook.z + 0.62, { solid: false });
  // By the drum: two buckets and a bowl
  const drum = plan.spots.drum;
  b.cylinder(0x2563eb, 0.17, 0.32, drum.x - 0.75, 0, drum.z + 0.1, { sides: 12, solid: false });
  b.cylinder(0x16a34a, 0.15, 0.28, drum.x - 0.75, 0, drum.z + 0.5, { sides: 12, solid: false });
  b.cylinder(0xf97316, 0.2, 0.08, drum.x - 0.35, 0, drum.z + 0.55, { sides: 14, solid: false });
  // Curtains each side of the windows on the walls that are seen (the back and the left)
  for (const w of plan.windows ?? []) {
    if (w.wall === 'back') for (const side of [-1, 1]) b.box(0xb45309, 0.38, 1.7, 0.04, w.at + side * 0.85, 0.75, back + 0.06, { solid: false });
    if (w.wall === 'left') for (const side of [-1, 1]) b.box(0xb45309, 0.04, 1.7, 0.38, left + 0.06, 0.75, w.at + side * 0.85, { solid: false });
  }
  // On the back wall: a Super Eagles poster, the family photo, a blessing over the door side
  const wallZ = back + 0.03;
  const eagles = board(0.6, 0.85, 220, (g, W, H) => {
    g.fillStyle = '#15803d';
    g.fillRect(0, 0, W, H);
    g.fillStyle = '#f8fafc';
    g.fillRect(W / 3, 0, W / 3, H);
    g.fillStyle = '#111827';
    g.font = '800 30px "Righteous", system-ui';
    g.textAlign = 'center';
    g.fillText('SUPER', W / 2, H * 0.44);
    g.fillText('EAGLES', W / 2, H * 0.56);
  });
  eagles.position.set(cook.x + 2.05, 1.9, wallZ);
  extra.push(eagles);
  const photo = board(0.55, 0.42, 220, (g, W, H) => {
    g.fillStyle = '#78350f';
    g.fillRect(0, 0, W, H);
    g.fillStyle = '#fef3c7';
    g.fillRect(12, 12, W - 24, H - 24);
    const sky = g.createLinearGradient(0, 12, 0, H - 12);
    sky.addColorStop(0, '#93c5fd');
    sky.addColorStop(1, '#fde68a');
    g.fillStyle = sky;
    g.fillRect(18, 18, W - 36, H - 36);
    for (const [x, c, hgt] of [[60, '#7c2d12', 70], [100, '#1d4ed8', 82], [140, '#be185d', 74], [175, '#15803d', 58]] as const) {
      g.fillStyle = '#5b3a1e';
      g.beginPath();
      g.arc(x, H - 30 - hgt, 10, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = c;
      g.fillRect(x - 12, H - 28 - hgt + 10, 24, hgt - 6);
    }
  });
  photo.position.set(cook.x + 2.05, 1.25, wallZ);
  extra.push(photo);
  const blessing = board(0.95, 0.3, 300, (g, W, H) => {
    g.fillStyle = '#1e3a8a';
    g.fillRect(0, 0, W, H);
    g.fillStyle = '#fde047';
    g.font = '800 26px "Righteous", system-ui';
    g.textAlign = 'center';
    g.fillText('GOD BLESS THIS HOME', W / 2, H / 2 + 9);
  });
  blessing.position.set(room.minX + 2.2, 2.55, wallZ);
  extra.push(blessing);
}

function dressRoomParlour(b: Builder, plan: HomePlan, standard: HomeStandard): void {
  dressZones(b, plan, standard);
}

function dressFlat(b: Builder, plan: HomePlan, standard: HomeStandard): void {
  dressZones(b, plan, standard);
}

function dressHouse(b: Builder, plan: HomePlan, standard: HomeStandard): void {
  dressZones(b, plan, standard);
  if (plan.carport) {
    const hw = plan.width / 2;
    b.box(0x57534e, 0.35, 0.55, 0.32, hw + 3.8, 0, 0.6, { solid: false });
    b.box(0x1c1917, 0.22, 0.08, 0.42, hw + 3.5, 0.05, -0.45, { solid: false });
    b.cylinder(0xf97316, 0.18, 0.35, hw + 4.2, 0.18, -0.5, { solid: false });
  }
}

function dressDuplex(b: Builder, plan: HomePlan, standard: HomeStandard): void {
  dressHouse(b, plan, standard);
  const stair = plan.stairs;
  if (stair) {
    b.box(WOOD, 0.45, 0.12, 1.8, (stair.x0 + stair.x1) / 2, 0.06, stair.minZ - 0.35, { solid: false });
    const railPosts = 4;
    for (let i = 0; i < railPosts; i++) {
      const t = i / (railPosts - 1);
      const px = stair.x0 + (stair.x1 - stair.x0) * t;
      b.box(0x44403c, 0.06, 0.95, 0.06, px, 0, stair.maxZ + 0.55, { solid: false });
    }
    b.box(0x44403c, stair.x1 - stair.x0 + 0.1, 0.05, 0.05, (stair.x0 + stair.x1) / 2, 0.92, stair.maxZ + 0.55, { solid: false });
  }
}

export function buildHomeDressing(plan: HomePlan, standard: HomeStandard): HomeDressResult {
  const b = new Builder();
  const key = plan.key;
  const extra: THREE.Object3D[] = [];
  if (key.startsWith('self-contain')) dressSelfContain(b, plan, standard, extra);
  else if (key.startsWith('room-parlour')) dressRoomParlour(b, plan, standard);
  else if (key.includes(':2s')) dressDuplex(b, plan, standard);
  else if (plan.brief.kind === 'house') dressHouse(b, plan, standard);
  else dressFlat(b, plan, standard);
  const group = b.build('home dressing', { roughness: 0.82 });
  group.name = 'home_clutter';
  for (const piece of extra) group.add(piece);
  welcomeSign(group, plan);
  group.traverse((child) => {
    if (child instanceof THREE.Mesh && child.material instanceof THREE.MeshBasicMaterial) child.userData.surface = true;
  });
  return { group, footprints: [...b.footprints] };
}

/** Upstairs clutter for duplex plans (bedrooms / landing only). */
export function buildHomeDressingUpper(plan: HomePlan, standard: HomeStandard): HomeDressResult {
  const up = plan.upper;
  if (!up) return { group: new THREE.Group(), footprints: [] };
  const b = new Builder();
  for (const room of up.rooms) {
    if (room.kind === 'bedroom') bedroomProps(b, room, standard);
    else if (room.kind === 'bathroom' || room.kind === 'ensuite') bathroomProps(b, room);
    else if (room.kind === 'corridor') corridorProps(b, room);
    else if (room.kind === 'parlour') {
      b.box(TEAL, 0.55, 0.75, 0.28, room.minX + 1.0, 0, room.minZ + 1.0, { solid: false });
      wallCalendar(b, room.maxX - 0.35, roomCentre(room).z, -Math.PI / 2);
    }
  }
  const group = b.build('home dressing upper', { roughness: 0.82 });
  group.name = 'home_clutter_upper';
  return { group, footprints: [...b.footprints] };
}