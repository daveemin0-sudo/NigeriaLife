import * as THREE from 'three';
import { Builder, signBoard } from '../world/kit/ArchKit';
import type { Obstruction, Rect } from '../world/plan/CityPlan';
import type { TownBuilding } from '../world/kit/Townscape';
import { PH_CREEK, PH_ROADS } from '../world/plan/GridRoads';
import { fillFrontages, type District } from './BlockFiller';
import { PORT_HARCOURT_BUILDINGS } from './Townscapes';
import type { AbujaPlace as CityPlace } from './AbujaDistricts';

/**
 * Port Harcourt beyond Aba Road's first stretch: the Garden City's districts and its known places.
 * The leafy GRA with its villas; Rumuokoro and Diobu, close-built and busy; D-Line and Old
 * Township with their shops; Mile 1 Market on Ikwerre Road; Port Harcourt Mall on Azikiwe Road;
 * Pleasure Park and its big wheel; Government House (the Brick House); and across the creek
 * Trans-Amadi, the industrial layout, its warehouses and tank farm, with the waterfront jetty on
 * the bank. North is -z (the airport is to the north-west); the creek runs down the east side.
 */

const WHITE = 0xf8fafc;
const CREAM = 0xf5f0e6;
const STONE = 0xd6d3d1;
const SAND = 0xe8d9b5;
const SAGE = 0xc7d2b8;
const SKY = 0xcfe3f1;
const ROSE = 0xe9c7c0;
const TERRACOTTA = 0xd9a066;
const OCHRE = 0xe3b25f;
const GREY = 0x9ca3af;

/** Where nothing ordinary is built: Aba Road's first stretch, the airport, the creek, the landmarks */
export const PH_KEEP_OUT: Rect[] = [
  { minX: -56, maxX: 52, minZ: -142, maxZ: 142 },
  { minX: -168, maxX: -58, minZ: -168, maxZ: -68 },
  { minX: -92, maxX: -6, minZ: -88, maxZ: -68 },
  { minX: PH_CREEK.minX - 3, maxX: PH_CREEK.maxX + 3, minZ: PH_CREEK.from, maxZ: PH_CREEK.to },
  // The landmarks' ground
  { minX: -270, maxX: -152, minZ: 184, maxZ: 272 },
  { minX: -238, maxX: -122, minZ: 384, maxZ: 436 },
  { minX: -516, maxX: -304, minZ: 186, maxZ: 374 },
  { minX: -412, maxX: -328, minZ: -194, maxZ: -134 },
  { minX: 79, maxX: 116, minZ: 222, maxZ: 358 },
  { minX: 316, maxX: 414, minZ: 30, maxZ: 150 },
  { minX: 180, maxX: 260, minZ: 20, maxZ: 60 }, // Police command + Federal Passport Office
  { minX: -172, maxX: -66, minZ: 26, maxZ: 54 }, // Forces Avenue: Hotel Presidential, the lounge, the soup house
  { minX: -172, maxX: -64, minZ: -56, maxZ: 13 }, // Isaac Boro Park
];

const D = (name: string, rect: Rect, kinds: District['kinds'], colours: number[], trims: number[], setback: [number, number], gap: [number, number]): District => ({ name, rect, kinds, colours, trims, setback, gap });

/** Garden-city greens + creek teal + industrial rust — PH should not read as Abuja limestone */
const LEAF = 0xdce7d4;
const CREEK = 0x0f766e;
const RUST = 0x9a3412;
const SLATE = 0x64748b;

const DISTRICTS: District[] = [
  D('GRA Phase 2', { minX: -272, maxX: -12, minZ: -192, maxZ: 172 }, [
    { kind: 'duplex', weight: 4, width: [14, 18], depth: [12, 15] },
    { kind: 'house', weight: 2, width: [13, 16], depth: [11, 14] },
    { kind: 'bungalow', weight: 1.5, width: [12, 15], depth: [11, 13] },
  ], [WHITE, CREAM, LEAF, SAGE, SAND], [0x14532d, CREEK, 0x7c2d12], [7, 12], [10, 16]),
  D('Rumuokoro', { minX: -532, maxX: -288, minZ: -192, maxZ: 172 }, [
    { kind: 'house', weight: 3, width: [11, 13], depth: [10, 12] },
    { kind: 'shops', weight: 3, width: [12, 18], depth: [11, 13] },
    { kind: 'flats', weight: 1.5, width: [14, 18], depth: [12, 15], floors: [2, 4] },
  ], [OCHRE, TERRACOTTA, SAND, ROSE, CREAM, SAGE, 0xeab308], [0x7c2d12, 0x475569, 0x15803d, CREEK], [2, 5], [3, 6]),
  D('Rumuola', { minX: -532, maxX: 520, minZ: -262, maxZ: -208 }, [
    { kind: 'shops', weight: 3, width: [12, 20], depth: [11, 14] },
    { kind: 'flats', weight: 2, width: [14, 20], depth: [12, 16], floors: [3, 4] },
    { kind: 'office', weight: 1, width: [14, 18], depth: [12, 16], floors: [2, 4] },
  ], [SAND, OCHRE, CREAM, STONE, TERRACOTTA], [0x475569, 0x7f1d1d, CREEK], [3, 6], [4, 8]),
  D('D-Line', { minX: -272, maxX: -12, minZ: 188, maxZ: 372 }, [
    { kind: 'shops', weight: 4, width: [12, 22], depth: [11, 15] },
    { kind: 'office', weight: 2, width: [14, 20], depth: [14, 18], floors: [3, 6] },
    { kind: 'bank', weight: 0.8, width: [12, 16], depth: [12, 16], floors: [3, 5] },
    { kind: 'hotel', weight: 0.5, width: [16, 22], depth: [16, 20], floors: [5, 8] },
    { kind: 'flats', weight: 1.5, width: [14, 20], depth: [12, 16], floors: [3, 5] },
  ], [SAND, CREAM, STONE, SKY, ROSE, OCHRE], [0x475569, 0x15803d, 0x7f1d1d, CREEK, 0x0c4a6e], [2, 5], [3, 7]),
  D('Diobu', { minX: -532, maxX: -288, minZ: 388, maxZ: 542 }, [
    { kind: 'house', weight: 3, width: [10, 12], depth: [10, 12] },
    { kind: 'flats', weight: 2, width: [12, 16], depth: [12, 14], floors: [2, 4] },
    { kind: 'shops', weight: 2, width: [10, 16], depth: [10, 12] },
  ], [OCHRE, TERRACOTTA, SAND, ROSE, SAGE, 0xb45309], [0x7c2d12, 0x475569, RUST], [2, 4], [2, 5]),
  D('Old Township', { minX: -272, maxX: -12, minZ: 388, maxZ: 542 }, [
    { kind: 'shops', weight: 4, width: [10, 18], depth: [10, 14] },
    { kind: 'flats', weight: 2, width: [12, 18], depth: [12, 16], floors: [2, 4] },
    { kind: 'market', weight: 0.6, width: [10, 14], depth: [14, 16] },
  ], [OCHRE, SAND, CREAM, TERRACOTTA, STONE, LEAF], [CREEK, 0x15803d, 0x475569, 0x7c2d12], [2, 4], [2, 5]),
  D('Aba Road', { minX: 12, maxX: 50, minZ: 142, maxZ: 542 }, [
    { kind: 'shops', weight: 3, width: [12, 18], depth: [11, 14] },
    { kind: 'office', weight: 2, width: [14, 20], depth: [12, 16], floors: [3, 6] },
    { kind: 'bank', weight: 0.8, width: [12, 16], depth: [12, 14], floors: [3, 4] },
  ], [SAND, STONE, SKY, CREAM, OCHRE], [0x475569, CREEK, 0x0c4a6e], [2, 5], [3, 6]),
  D('Aba Road west', { minX: -50, maxX: -12, minZ: 142, maxZ: 542 }, [
    { kind: 'shops', weight: 3, width: [12, 18], depth: [11, 14] },
    { kind: 'flats', weight: 1.5, width: [14, 18], depth: [12, 14], floors: [3, 5] },
  ], [SAND, OCHRE, CREAM, TERRACOTTA], [0x475569, 0x7f1d1d, CREEK], [2, 5], [3, 6]),
  D('Trans-Amadi', { minX: 82, maxX: 522, minZ: -262, maxZ: 542 }, [
    { kind: 'market', weight: 3, width: [24, 36], depth: [18, 24] },
    { kind: 'office', weight: 2, width: [16, 24], depth: [14, 18], floors: [2, 5] },
    { kind: 'shops', weight: 1, width: [14, 22], depth: [12, 16] },
  ], [GREY, SLATE, STONE, 0xcbd5e1, 0x57534e, 0x78716c], [0x1e3a5f, 0x334155, RUST, CREEK], [6, 12], [8, 14]),
];

/** Fingerprint for e2e / audits: garden + industrial + creek teal vs Abuja civic limestone */
export function phIdentity(): { districts: number; colours: number[]; kinds: string[]; tightSetbacks: number; hasIndustrial: boolean } {
  const colours = [...new Set(DISTRICTS.flatMap((d) => d.colours))];
  const kinds = [...new Set(DISTRICTS.flatMap((d) => d.kinds.map((k) => k.kind)))].sort();
  const tightSetbacks = DISTRICTS.filter((d) => d.setback[1] <= 6).length;
  const hasIndustrial = DISTRICTS.some((d) => d.name === 'Trans-Amadi');
  return { districts: DISTRICTS.length, colours, kinds, tightSetbacks, hasIndustrial };
}

/** The ordinary buildings of Port Harcourt beyond its first stretch, along its roads */
export function phBuildings(): TownBuilding[] {
  return fillFrontages(PH_ROADS, DISTRICTS, PH_KEEP_OUT, 6270, PORT_HARCOURT_BUILDINGS);
}

export interface PhLandmarks {
  group: THREE.Group;
  obstructions: Obstruction[];
  places: CityPlace[];
}

function sign(group: THREE.Group, lines: string[], w: number, h: number, x: number, y: number, z: number, yaw: number, bg = '#0f172a', ink = '#f8fafc'): void {
  const s = signBoard(lines, w, h, bg, ink);
  s.position.set(x, y, z);
  s.rotation.y = yaw;
  group.add(s);
}

const placeDoors: Array<{ name: string; x: number; z: number }> = [];

export function buildPhLandmarks(): PhLandmarks {
  const group = new THREE.Group();
  group.name = 'Port Harcourt landmarks';
  const b = new Builder();
  const lit = new Builder();
  const places: CityPlace[] = [];
  const extra: Obstruction[] = [];

  // --- Mile 1 Market: rows of sheds under rusted zinc, umbrellas along the road, the gate
  {
    const cx = -211;
    const cz = 228;
    for (const dz of [-18, 0, 18]) {
      b.box(0xc8b48a, 96, 3.6, 12, cx, 0, cz + dz, { solid: true });
      b.box(0x9a7b5c, 98, 0.25, 7, cx, 4.2, cz + dz - 3.1, { pitch: 0.28 }).box(0xa1866a, 98, 0.25, 7, cx, 4.2, cz + dz + 3.1, { pitch: -0.28 });
    }
    const umbrellas = [0xdc2626, 0xfacc15, 0x2563eb, 0x16a34a, 0xf97316];
    for (let i = 0; i < 16; i++) lit.cylinder(0x57534e, 0.05, 2.1, cx - 45 + i * 6, 0, cz - 32).cone(umbrellas[i % 5], 1.6, 0.7, cx - 45 + i * 6, 2.1, cz - 32, 8);
    b.box(0x0b7a43, 1.2, 7, 1.2, cx - 8, 0, cz - 35, { solid: true }).box(0x0b7a43, 1.2, 7, 1.2, cx + 8, 0, cz - 35, { solid: true }).box(0x0b7a43, 18, 1.6, 1.4, cx, 6, cz - 35);
    sign(group, ['MILE ONE MARKET'], 14, 1.4, cx, 6.1, cz - 35.8, Math.PI, '#14532d', '#fde68a');
    places.push({ key: 'mile-one-market', name: 'Mile 1 Market', category: 'Market', description: 'Periwinkle, crayfish, plantain, fabric: the great market of Diobu.', door: { x: cx, z: cz - 35 }, stand: { x: cx, z: cz - 39 }, inside: true });
  }

  // --- Port Harcourt Mall, Azikiwe Road
  {
    const cx = -180;
    const cz = 409;
    b.box(WHITE, 100, 12, 32, cx, 0, cz, { solid: true });
    lit.windows(20, 2, 96, 1, 10, cx, cz - 16.06, Math.PI, 'glass');
    b.box(0x0c4a6e, 102, 1.4, 33, cx, 12, cz);
    sign(group, ['PORT HARCOURT MALL'], 22, 2.2, cx, 9.4, cz - 16.3, Math.PI, '#0c4a6e', '#ffffff');
    places.push({ key: 'ph-mall', name: 'Port Harcourt Mall', category: 'Mall', description: 'Shoprite, the food court and the cinema, on Azikiwe Road.', door: { x: cx, z: cz - 16.5 }, stand: { x: cx, z: cz - 20 }, inside: true });
  }

  // --- Pleasure Park: lawns, the big wheel, the gate on Olu Obasanjo Road
  {
    const cx = -410;
    const cz = 280;
    b.ground(0x5aa83f, 200, 170, cx, 0.02, cz);
    b.ground(0xe7e5e4, 6, 170, cx, 0.03, cz).ground(0xe7e5e4, 200, 6, cx, 0.03, cz);
    // The big wheel: a ring of spokes on two A-frames, cabins round its rim
    const wx = cx + 50;
    const wz = cz + 30;
    for (const dz of [-2.5, 2.5]) for (const s of [-1, 1]) b.box(0x64748b, 0.6, 22, 0.6, wx + s * 5, 0, wz + dz, { roll: s * 0.22, solid: true });
    const rim = 16;
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const x = wx + Math.cos(a) * rim;
      const y = 21 + Math.sin(a) * rim;
      b.box(0xf8fafc, 0.25, rim, 0.25, wx + Math.cos(a) * rim / 2, 21 + Math.sin(a) * rim / 2 - rim / 2, wz, { roll: a - Math.PI / 2 });
      lit.box([0xdc2626, 0xfacc15, 0x2563eb, 0x16a34a][i % 4], 1.6, 1.4, 1.6, x, y - 1.4, wz, { glow: true });
    }
    b.cylinder(0xf8fafc, 1.2, 1.4, wx, 20.3, wz, { sides: 12 });
    // Benches, a kiosk, the gate
    for (let i = 0; i < 10; i++) b.box(0x78350f, 2.2, 0.45, 0.6, cx - 80 + i * 16, 0, cz + (i % 2 ? 5 : -5));
    b.box(0xfacc15, 6, 3, 4, cx - 40, 0, cz - 50, { solid: true });
    b.box(0x16a34a, 1, 6, 1, cx - 9, 0, cz - 83, { solid: true }).box(0x16a34a, 1, 6, 1, cx + 9, 0, cz - 83, { solid: true }).box(0x16a34a, 20, 1.4, 1.2, cx, 5, cz - 83);
    sign(group, ['PLEASURE PARK'], 14, 1.4, cx, 5.1, cz - 83.7, Math.PI, '#14532d', '#fde68a');
    places.push({ key: 'pleasure-park', name: 'Pleasure Park', category: 'Park', description: 'The big wheel, the lawns and the Sunday crowd.', door: { x: cx, z: cz - 82 }, stand: { x: cx, z: cz - 86 }, inside: true });
  }

  // --- Government House, the Brick House, on Rumuola Road
  {
    const cx = -370;
    const cz = -164;
    b.box(0xb45309, 70, 14, 30, cx, 0, cz, { solid: true });
    b.box(0x92400e, 72, 1, 32, cx, 14, cz);
    lit.windows(14, 3, 64, 2, 11, cx, cz - 15.06, Math.PI);
    for (let x = cx - 12; x <= cx + 12; x += 4) b.cylinder(WHITE, 0.6, 12, x, 0, cz - 18, { sides: 10, solid: true });
    b.box(WHITE, 30, 1.2, 6, cx, 12, cz - 18);
    for (const x of [cx - 26, cx + 26]) {
      b.cylinder(0xe5e7eb, 0.12, 14, x, 0, cz - 24, { sides: 8, solid: true });
      for (let i = 0; i < 3; i++) b.box(i === 1 ? WHITE : 0x0b7a43, 1.1, 1.9, 0.04, x + 0.65 + i * 1.1, 11.7, cz - 24);
    }
    sign(group, ['GOVERNMENT HOUSE', 'RIVERS STATE'], 16, 1.8, cx, 13.4, cz - 15.3, Math.PI, '#7c2d12', '#fde68a');
    places.push({ key: 'rivers-govt-house', name: 'Rivers State Government House', category: 'Government', description: 'The Brick House: the governor\'s office, petitions and appointments.', door: { x: cx, z: cz - 15 }, stand: { x: cx, z: cz - 26 }, inside: true });
  }

  // --- UPTH, the teaching hospital: a real ward in Port Harcourt, not a ride to Lagos
  {
    const cx = 120;
    const cz = -40;
    b.box(0xf8fafc, 70, 14, 28, cx, 0, cz, { solid: true });
    b.box(0x0e7490, 70, 2, 28, cx, 14, cz);
    lit.windows(16, 3, 64, 2, 10, cx, cz - 14.06, Math.PI, 'glass');
    b.box(0x0e7490, 2.2, 7, 0.25, cx + 22, 5, cz - 14.3).box(0x0e7490, 7, 2.2, 0.25, cx + 22, 7.4, cz - 14.3);
    sign(group, ['UPTH', 'TEACHING HOSPITAL'], 18, 1.8, cx - 8, 12.2, cz - 14.4, Math.PI, '#0e7490', '#ffffff');
    places.push({ key: 'upth', name: 'University of Port Harcourt Teaching Hospital', category: 'Hospital', description: 'Emergency, the wards and the pharmacy. Port Harcourt, not Lagos.', door: { x: cx, z: cz - 14 }, stand: { x: cx, z: -65 }, inside: true });
  }

  // --- Rivers State Police Command
  {
    const cx = 200;
    const cz = 40;
    b.box(0x14532d, 32, 9, 16, cx, 0, cz, { solid: true });
    lit.windows(6, 2, 26, 2, 6, cx, cz - 8.06, Math.PI);
    sign(group, ['RIVERS STATE', 'POLICE COMMAND'], 14, 1.6, cx, 7.4, cz - 8.2, Math.PI, '#14532d', '#fde68a');
    places.push({ key: 'ph-police', name: 'Rivers State Police Command', category: 'Police', description: 'Reports, a character certificate and the cells. Port Harcourt, not Lagos.', door: { x: cx, z: cz - 8 }, stand: { x: 200, z: 20 }, inside: true });
  }

  // --- Federal Passport Office, near the police command on Azikiwe Road
  {
    const cx = 240;
    const cz = 40;
    b.box(0x166534, 26, 9, 14, cx, 0, cz, { solid: true });
    lit.windows(5, 2, 20, 2, 5, cx, cz - 7.06, Math.PI);
    sign(group, ['FEDERAL PASSPORT OFFICE'], 15, 1.3, cx, 7.4, cz - 7.3, Math.PI, '#166534', '#ffffff');
    places.push({ key: 'ph-passport', name: 'Federal Passport Office, Port Harcourt', category: 'Immigration', description: 'Biometrics and Nigerian passport collection in Old GRA. Needed for domestic flights from PHC.', door: { x: cx, z: cz - 7 }, stand: { x: cx, z: cz - 11 }, inside: true });
  }

  // --- Forces Avenue, GRA Phase 2: the hotel, the lounge and the soup house on the north side,
  // Isaac Boro Park across the street. Fronts face the avenue (z=20); stands on its pavement.
  {
    const front = 28;
    // Hotel Presidential: a tall white block, a portico, the flags
    {
      const cx = -150;
      b.box(WHITE, 30, 24, 20, cx, 0, front + 10, { solid: true });
      b.box(0x0f766e, 31, 1.2, 21, cx, 24, front + 10);
      lit.windows(9, 6, 28, 3, 20, cx, front - 0.06, Math.PI);
      b.box(WHITE, 12, 0.8, 5, cx, 4.2, front - 2.5);
      for (const x of [-5, 5]) b.cylinder(WHITE, 0.35, 4.2, cx + x, 0, front - 4.6, { sides: 10, solid: true });
      for (const x of [-10, -8.6, -7.2]) {
        b.cylinder(0xe5e7eb, 0.08, 8, cx + x, 0, front - 5, { sides: 6, solid: true });
        for (let i = 0; i < 3; i++) b.box(i === 1 ? WHITE : 0x0b7a43, 0.5, 0.9, 0.03, cx + x + 0.28 + i * 0.5 - 0.5, 7, front - 5);
      }
      sign(group, ['HOTEL PRESIDENTIAL'], 14, 1.6, cx, 5.6, front - 0.3, Math.PI, '#0f766e', '#fde68a');
      places.push({ key: 'ph-presidential-town-hotel', name: 'Hotel Presidential', category: 'Hotel', description: 'The grand old hotel of the Garden City: rooms with key cards, the pool bar, the buffet.', door: { x: cx, z: front - 1 }, stand: { x: cx, z: 24.8 }, inside: true });
    }
    // The lounge: dark glass, a neon line, the rope at the door
    {
      const cx = -112;
      b.box(0x111827, 18, 9, 14, cx, 0, front + 7, { solid: true });
      b.box(0xf8fafc, 20, 0.8, 16, cx, 9, front + 7);
      lit.box(0x22d3ee, 18.2, 0.25, 0.1, cx, 7.2, front - 0.08, { glow: true });
      lit.windows(5, 2, 16, 2, 6, cx, front - 0.06, Math.PI, 'glass');
      sign(group, ['GARDEN CITY LOUNGE'], 12, 1.3, cx, 5.4, front - 0.3, Math.PI, '#0f172a', '#67e8f9');
      places.push({ key: 'garden-city-lounge', name: 'Garden City Lounge', category: 'Club', description: 'GRA\'s late-night lounge: the DJ, the booths, Rivers money on the floor.', door: { x: cx, z: front - 1 }, stand: { x: cx, z: 24.8 }, inside: true });
    }
    // The soup house: a low building, a striped awning, pots smoking at the side
    {
      const cx = -84;
      b.box(TERRACOTTA, 16, 5, 12, cx, 0, front + 6, { solid: true });
      b.box(0x7c2d12, 17, 0.5, 13, cx, 5, front + 6);
      for (let i = 0; i < 8; i++) b.box(i % 2 ? 0xfacc15 : 0x0f766e, 2, 0.12, 2.4, cx - 7 + i * 2, 3.4, front - 1.1, { pitch: -0.3 });
      lit.windows(3, 1, 14, 1.4, 2.6, cx, front - 0.06, Math.PI);
      sign(group, ['MAMA IBINABO\'S', 'FISHERMAN SOUP'], 10, 1.4, cx, 4.1, front - 0.3, Math.PI, '#7c2d12', '#fde68a');
      places.push({ key: 'mama-ibinabo', name: 'Mama Ibinabo\'s Kitchen', category: 'Restaurant', description: 'Fisherman soup, native soup with periwinkle, bole and fish. Port Harcourt on a plate.', door: { x: cx, z: front - 1 }, stand: { x: cx, z: 24.8 }, inside: true });
    }
    // Isaac Boro Park: lawns, a path, the hero's statue on its plinth, the gate on the avenue
    {
      const cx = -118;
      const cz = -20;
      b.ground(0x5aa83f, 100, 62, cx, 0.02, cz);
      b.ground(0xe7e5e4, 5, 62, cx, 0.03, cz).ground(0xe7e5e4, 100, 5, cx, 0.03, cz);
      b.box(STONE, 4, 1.6, 4, cx, 0, cz, { solid: true });
      b.box(0x57534e, 1.1, 2.6, 0.7, cx, 1.6, cz).dome(0x57534e, 0.4, cx, 4.2, cz);
      for (let i = 0; i < 8; i++) b.box(0x78350f, 2.2, 0.45, 0.6, cx - 40 + i * 11, 0, cz + (i % 2 ? 6 : -6));
      b.box(0x16a34a, 1, 5, 1, cx - 7, 0, 11.5, { solid: true }).box(0x16a34a, 1, 5, 1, cx + 7, 0, 11.5, { solid: true }).box(0x16a34a, 15, 1.2, 1, cx, 4.2, 11.5);
      sign(group, ['ISAAC BORO PARK'], 11, 1.2, cx, 4.3, 12.1, 0, '#14532d', '#fde68a');
      places.push({ key: 'isaac-boro-park', name: 'Isaac Boro Park', category: 'Park', description: 'The Garden City\'s park, named for the hero of the creeks: lawns, his statue, the evening walkers.', door: { x: cx, z: 12 }, stand: { x: cx, z: 15.2 }, inside: true });
    }
  }

  // --- The waterfront: a promenade on the creek's east bank, a jetty out over the water, boats at it
  {
    const cx = 97;
    const cz = 290;
    b.ground(0xd6d3d1, 34, 130, cx, 0.03, cz);
    b.box(0x92400e, 22, 0.4, 5, PH_CREEK.maxX - 9, 0.15, cz);
    for (let i = 0; i < 4; i++) b.cylinder(0x57534e, 0.18, 1.2, PH_CREEK.maxX - 18 + i * 5, -0.6, cz + 2.6);
    for (const [dz, colour] of [[-7, 0x2563eb], [7, 0xdc2626], [14, 0xf8fafc]] as Array<[number, number]>) {
      b.box(colour, 7, 0.8, 2.4, PH_CREEK.maxX - 14, 0, cz + dz).box(WHITE, 2.6, 1, 1.8, PH_CREEK.maxX - 13, 0.8, cz + dz);
    }
    for (let i = 0; i < 8; i++) b.box(0x78350f, 2.2, 0.45, 0.6, cx + 6, 0, cz - 56 + i * 15);
    sign(group, ['PORT HARCOURT WATERFRONT'], 18, 1.6, cx + 12, 3.4, cz, -Math.PI / 2, '#0c4a6e', '#ffffff');
    b.box(0x334155, 0.3, 3.4, 0.3, cx + 12, 0, cz - 9, { solid: true }).box(0x334155, 0.3, 3.4, 0.3, cx + 12, 0, cz + 9, { solid: true });
    places.push({ key: 'waterfront', name: 'Port Harcourt Waterfront', category: 'Landmark', description: 'Boats to the islands, fresh fish off the jetty, the breeze off the creek.', door: { x: PH_CREEK.maxX + 3, z: cz }, stand: { x: PH_CREEK.maxX + 6, z: cz }, inside: false });
  }

  // --- Trans-Amadi tank farm: white tanks behind a fence, pipes between them
  {
    const cx = 365;
    const cz = 90;
    for (let i = 0; i < 6; i++) {
      const x = cx - 30 + (i % 3) * 30;
      const z = cz - 22 + Math.floor(i / 3) * 44;
      b.cylinder(0xf1f5f9, 11, 13, x, 0, z, { sides: 24, solid: true }).cylinder(0xe2e8f0, 11.3, 0.5, x, 13, z, { sides: 24 });
      b.box(0x0c4a6e, 1, 1, 22, x, 13.5, z);
    }
    b.box(0x94a3b8, 90, 1.2, 0.8, cx, 3, cz).box(0x94a3b8, 0.8, 1.2, 80, cx, 3.6, cz);
    sign(group, ['TRANS-AMADI TANK FARM'], 16, 1.6, cx - 46, 4, cz, -Math.PI / 2, '#334155', '#facc15');
  }

  // The creek, the whole length of the city, crossed only by the bridges
  {
    const water = new THREE.Mesh(new THREE.PlaneGeometry(PH_CREEK.maxX - PH_CREEK.minX, PH_CREEK.to - PH_CREEK.from), new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.12, metalness: 0.3 }));
    water.rotation.x = -Math.PI / 2;
    water.position.set((PH_CREEK.minX + PH_CREEK.maxX) / 2, 0.004, (PH_CREEK.from + PH_CREEK.to) / 2);
    water.name = 'Port Harcourt creek';
    group.add(water);
    const bridges = PH_ROADS.filter((r) => r.axis === 'x' && r.from < PH_CREEK.minX && r.to > PH_CREEK.maxX);
    let from = PH_CREEK.from;
    for (const road of [...bridges].sort((a, c) => a.fixed - c.fixed)) {
      const half = road.halfRoad + road.walk;
      extra.push({ owner: 'The creek', structure: false, height: 2, minX: PH_CREEK.minX, maxX: PH_CREEK.maxX, minZ: from, maxZ: road.fixed - half });
      from = road.fixed + half;
      // The bridge: a concrete edge each side, and a rail along each pavement over the water
      for (const s of [-1, 1]) {
        b.box(0xa8a29e, PH_CREEK.maxX - PH_CREEK.minX + 2, 0.9, 0.6, (PH_CREEK.minX + PH_CREEK.maxX) / 2, -0.6, road.fixed + s * (half + 0.3));
        b.box(0xe5e7eb, PH_CREEK.maxX - PH_CREEK.minX + 2, 1.1, 0.18, (PH_CREEK.minX + PH_CREEK.maxX) / 2, 0.3, road.fixed + s * (half - 0.1), { solid: true });
      }
    }
    extra.push({ owner: 'The creek', structure: false, height: 2, minX: PH_CREEK.minX, maxX: PH_CREEK.maxX, minZ: from, maxZ: PH_CREEK.to });
  }

  group.add(b.build('Port Harcourt landmarks', { roughness: 0.6 }), lit.build('Port Harcourt landmarks lit', { roughness: 0.3 }));
  placeDoors.length = 0;
  for (const p of places) placeDoors.push({ name: p.name, x: p.stand.x, z: p.stand.z });
  return { group, obstructions: [...b.obstructions('Port Harcourt landmark', 0, 0), ...lit.obstructions('Port Harcourt landmark', 0, 0), ...extra], places };
}

/** The districts by name and the middle of each, for finding one */
export const PH_AREAS = DISTRICTS.filter((d, i, all) => all.findIndex((o) => o.name === d.name) === i).map(({ name, rect }) => ({ name, x: (rect.minX + rect.maxX) / 2, z: (rect.minZ + rect.maxZ) / 2 }));

/** Where in Port Harcourt a point is, for the corner of the screen */
export function phWhere(x: number, z: number): { name: string; sub: string } {
  const gap = (r: Rect) => Math.hypot(Math.max(r.minX - x, 0, x - r.maxX), Math.max(r.minZ - z, 0, z - r.maxZ));
  const nearest = [...DISTRICTS].sort((a, c) => gap(a.rect) - gap(c.rect))[0];
  const district = x > -56 && x < 52 && z > -142 && z < 142 ? 'Aba Road' : x > PH_CREEK.minX && x < PH_CREEK.maxX ? 'The creek' : nearest && gap(nearest.rect) < 40 ? nearest.name : 'Port Harcourt';
  const at = placeDoors.find((p) => Math.hypot(p.x - x, p.z - z) < 22);
  if (at) return { name: at.name, sub: `${district} · Port Harcourt` };
  const road = PH_ROADS.find((r) => {
    const across = r.axis === 'z' ? x - r.fixed : z - r.fixed;
    const along = r.axis === 'z' ? z : x;
    return Math.abs(across) <= r.halfRoad + r.walk + 2 && along >= Math.min(r.from, r.to) - 2 && along <= Math.max(r.from, r.to) + 2;
  });
  if (road) return { name: road.name, sub: `${district} · Port Harcourt` };
  return { name: district, sub: 'Port Harcourt' };
}
