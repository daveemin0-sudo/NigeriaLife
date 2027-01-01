import * as THREE from 'three';
import { Builder, signBoard } from '../kit/ArchKit';
import { seededRandom } from '../../graphics/MeshBaker';
import { gable } from '../expressway/PlaceParts';
import { STALLS, partsOfPut, type RoadPut } from '../kit/RoadsideModels';
import type { Rect } from '../plan/CityPlan';
import type { GridRoad } from '../plan/GridRoads';
import { overlaps } from '../quarters/Grow';
import { LEKKI, LEKKI_BEACH, LENGTH, areaAt, isMain, lengthOf } from './LekkiLayout';
import { polesOf } from './Poles';
import { MARKET_SPOTS, type MarketSpot } from './Markets';

/**
 * What each place along the road to Epe is known by, so that a driver can tell one from the next: the markets
 * at Ajah and Sangotedo, the gates of the estates, Lakowe's lakes, the sheds of the Free Zone, the huts on the
 * beach at Eleko, and the refinery's tanks. Planned with the length they stand in, before its houses are.
 */
export interface AreaThings {
  /** Ground nothing else is built on */
  keepOut: Rect[];
  /** And where only no tree may stand */
  noTrees: Rect[];
  /** Ground paved before the sheds, and the dropped kerbs to it */
  paved: Rect[];
  mouths: Rect[];
  solids: Array<{ owner: string; r: Rect; height: number; structure?: boolean }>;
  /** Drawn when somebody comes near, and put away again */
  things: Array<{ x: number; z: number; make: () => THREE.Object3D[] }>;
  /** Water inside the land */
  lakes: Rect[];
  /** Stalls, kiosks and beach huts, drawn together (kit/RoadsideModels) */
  stalls: RoadPut[];
}

const EDGE = LEKKI.half + LEKKI.walk;
const around = (x: number, z: number, w: number, d = w): Rect => ({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2 });

/** `closed`: the ground of the places, sites and streets there */
export function areaThings(i: number, roads: readonly GridRoad[], closed: readonly Rect[]): AreaThings {
  const [x0, x1] = [LEKKI.from + i * LENGTH, LEKKI.from + (i + 1) * LENGTH];
  const area = areaAt((x0 + x1) / 2);
  const out: AreaThings = { keepOut: [], noTrees: [], paved: [], mouths: [], solids: [], things: [], lakes: [], stalls: [] };
  const free = (r: Rect, pad = 1) => r.minX > x0 + 3 && r.maxX < x1 - 3 && ![...closed, ...out.keepOut].some((t) => overlaps(t, r, pad));
  const spots = MARKET_SPOTS.filter((s) => s.x >= x0 && s.x < x1);
  if (spots.length) market(out, spots, i);
  if (area.estate) for (const road of roads) if (!isMain(road) && road.axis === 'z') for (const s of [-1, 1] as const) {
    if (s < 0 ? road.from < LEKKI.z - 40 : road.to > LEKKI.z + 40) estateGate(out, road, s, area.name);
  }
  if (area.id === 'lakowe' && !roads.some((r) => !isMain(r))) {
    // The lakes of the golf resort, a pair of them to a length, palms round them
    for (const [z, w, d, dx] of [[215, 120, 62, -34], [420, 150, 70, 28]]) {
      const r = around((x0 + x1) / 2 + dx, z, w, d);
      if (!free(r, 6)) continue;
      out.keepOut.push({ minX: r.minX - 3, maxX: r.maxX + 3, minZ: r.minZ - 3, maxZ: r.maxZ + 3 });
      out.lakes.push(r);
      out.solids.push({ owner: 'Lakowe lake', r, height: 1 });
    }
  }
  if (area.id === 'free-zone') sheds(out, x0, x1, free, i);
  if (area.id === 'eleko') for (const road of roads) if (road.id === 'eleko') beach(out, road, x0, x1);
  if (area.id === 'refinery') refinery(out, x0, x1, free);
  return out;
}

/** Tables under umbrellas with tomatoes, yams, plantain, sacks of grain and clothes, and wooden and steel shops between them */
function market(out: AreaThings, spots: readonly MarketSpot[], seed: number): void {
  const rand = seededRandom(seed * 91);
  spots.forEach((s, k) => {
    const r = s.kind === 'kiosk' ? around(s.x, s.z, 2.6, 2.1) : around(s.x, s.z, 1.7, 0.95);
    out.solids.push({ owner: s.kind === 'kiosk' ? 'Wooden shop' : 'Market stall', r, height: s.kind === 'kiosk' ? 2.3 : 1 });
    out.noTrees.push(around(s.x, s.z, 4.6, 4.4));
    const wood = rand() < 0.6;
    const thing = s.kind === 'kiosk' ? (wood ? 'kiosk' as const : 'steel' as const) : STALLS[(k + Math.floor(rand() * 2)) % STALLS.length];
    const paints = wood ? [0x8fb4d6, 0xe7c66a, 0xa9cfa0, 0xe3a08c, 0xffffff] : [0x3f8f5f, 0x3a6ea8, 0xc9553f, 0xd8a53a];
    const put: RoadPut = { thing, x: s.x, z: s.z, yaw: s.yaw, tint: s.kind === 'kiosk' ? paints[Math.floor(rand() * paints.length)] : undefined };
    out.stalls.push(put);
    for (const part of partsOfPut(put)) out.solids.push({ owner: 'Market stall', ...part });
  });
}

/** The way into an estate: two pillars and a beam over the street with its name, the guards' post, the bar up */
function estateGate(out: AreaThings, road: GridRoad, s: 1 | -1, name: string): void {
  const z = LEKKI.z + s * (EDGE + 11);
  const X = road.fixed;
  const side = road.halfRoad + road.walk + 0.9;
  const post = around(X + side + 2.3, z, 2.8, 3.2);
  for (const e of [-1, 1]) out.solids.push({ owner: `Gate of ${name}`, r: around(X + e * side, z, 1.3, 1.3), height: 6.4 });
  out.solids.push({ owner: 'Guards’ post', r: post, height: 2.9 });
  out.keepOut.push({ minX: X - side - 1.6, maxX: X + side + 4.6, minZ: z - 3, maxZ: z + 3 });
  out.things.push({ x: X, z, make: () => {
    const b = new Builder();
    for (const e of [-1, 1]) {
      b.box(0xe8e2d4, 1.3, 6.1, 1.3, X + e * side, 0, z, { solid: false }).box(0x7c5a3a, 1.42, 1.1, 1.42, X + e * side, 0, z, { solid: false }).box(0xcfc7b4, 1.6, 0.25, 1.6, X + e * side, 6.1, z, { solid: false });
      b.box(0xfff1c9, 0.3, 0.4, 0.3, X + e * side, 6.35, z, { glow: true, solid: false });
      // The wall of the estate, away from it on either side
      b.box(0xe0d9c8, 3, 2.4, 0.28, X + e * (side + (e > 0 ? 5.2 : 2.1)), 0, z, { solid: false });
    }
    b.box(0xe8e2d4, side * 2 + 1.3, 1.5, 0.9, X, 4.7, z, { solid: false }).box(0x166534, side * 2 + 1.5, 0.14, 1.05, X, 6.2, z, { solid: false });
    // The post
    const px = (post.minX + post.maxX) / 2;
    b.box(0xf4f1ea, 2.6, 2.6, 3, px, 0, z, { solid: false }).box(0x166534, 3.3, 0.16, 3.8, px, 2.6, z, { solid: false }).box(0x1e293b, 0.05, 1, 2, post.minX + 0.08, 1.1, z, { pane: true, solid: false });
    // The bar on each side of the street, up
    for (const e of [-1, 1]) {
      const at = X + e * (road.halfRoad + 0.5);
      b.box(0x9ca3af, 0.3, 1, 0.3, at, 0, z + s * 1.7, { solid: false });
      for (let k = 0; k < 7; k++) b.box(k % 2 ? 0xf8fafc : 0xdc2626, 0.09, 0.56, 0.09, at - e * k * 0.09, 0.95 + k * 0.54, z + s * 1.7, { roll: e * 0.16, solid: false });
    }
    const boards = [-1, 1].map((e) => {
      const board = signBoard([name.toUpperCase()], side * 1.5, 1.15, '#14532d', '#fef9c3');
      board.position.set(X, 5.45, z + e * 0.47);
      board.rotation.y = e > 0 ? 0 : Math.PI;
      return board;
    });
    return [b.build(`gate of ${name}`, { kept: true }), ...boards];
  } });
}

/** Long steel sheds behind a yard, roller doors along the front, containers stacked beside them */
function sheds(out: AreaThings, x0: number, x1: number, free: (r: Rect, pad?: number) => boolean, seed: number): void {
  const rand = seededRandom(7100 + seed);
  for (const s of [-1, 1] as const) for (let u = x0 + 8 + rand() * 14; u < x1 - 50; u += 66 + rand() * 12) {
    const [wide, deep, high] = [44, 26, 8.4];
    const zf = LEKKI.z + s * (EDGE + 17);
    const z = zf + (s * deep) / 2;
    const shed = around(u + wide / 2, z, wide, deep);
    const yard: Rect = { minX: u - 1, maxX: u + wide + 9, minZ: Math.min(zf, LEKKI.z + s * EDGE), maxZ: Math.max(zf, LEKKI.z + s * EDGE) };
    if (!free({ minX: yard.minX, maxX: yard.maxX, minZ: Math.min(shed.minZ, yard.minZ), maxZ: Math.max(shed.maxZ, yard.maxZ) }, -0.05)) continue;
    const stack = around(u + wide + 5, z, 5.4, 13);
    out.keepOut.push({ minX: yard.minX, maxX: yard.maxX, minZ: Math.min(shed.minZ, yard.minZ) - 1, maxZ: Math.max(shed.maxZ, yard.maxZ) + 1 });
    for (let a = yard.minX; a < yard.maxX - 1; a += 12) out.paved.push({ ...yard, minX: a, maxX: Math.min(a + 12, yard.maxX) });
    const door = u + wide / 2;
    // (the way in goes past the power pole, not through it)
    const pole = s < 0 ? polesOf(lengthOf(x0 + 1)).find((p) => Math.abs(p - door) < 5) : undefined;
    const way = pole === undefined ? door : pole + (pole < door ? 5 : -5);
    out.mouths.push({ minX: way - 4, maxX: way + 4, minZ: s > 0 ? LEKKI.z + LEKKI.half - 0.5 : LEKKI.z - EDGE - 4, maxZ: s > 0 ? LEKKI.z + EDGE + 4 : LEKKI.z - LEKKI.half + 0.5 });
    out.solids.push({ owner: 'Warehouse', r: shed, height: high, structure: true }, { owner: 'Containers', r: stack, height: 5.2, structure: true });
    const [wall, trim] = [[0xd7dce0, 0x1d4ed8], [0xc9d3c4, 0x166534], [0xe4ddce, 0xb45309], [0xcfd6dd, 0x991b1b]][Math.floor(rand() * 4)];
    const roll = rand();
    out.things.push({ x: door, z, make: () => {
      const b = new Builder();
      b.box(wall, wide, high - 2.4, deep, door, 0, z, { solid: false });
      gable(b, 0xaab2b9, wall, door, high - 2.4, z, wide, deep, 2.6, 'x', 0.5);
      b.box(trim, wide + 0.1, 0.7, deep + 0.1, door, high - 3.1, z, { solid: false }).box(0x8b8478, wide + 0.12, 0.9, deep + 0.12, door, 0, z, { solid: false });
      // The ribs of the sheets, the roller doors, a lamp over each
      for (let x = u + 1; x < u + wide; x += 2.2) b.box(wall, 0.1, high - 4, 0.06, x, 0.9, zf - s * 0.02, { solid: false });
      for (const dx of [-14, 0, 14]) {
        b.box(0x6b7680, 6.4, 4.4, 0.16, door + dx, 0, zf - s * 0.06, { solid: false }).box(trim, 7, 0.35, 0.3, door + dx, 4.4, zf - s * 0.1, { solid: false });
        for (let y = 0.35; y < 4.3; y += 0.42) b.box(0x59636c, 6.3, 0.05, 0.04, door + dx, y, zf - s * 0.16, { solid: false });
      }
      // Containers, two by two
      const paint = [0x9a3412, 0x1e40af, 0x166534, 0xb45309, 0x7f1d1d, 0x475569];
      for (let k = 0; k < 4; k++) if (k < 2 || roll > (k - 1) * 0.3) {
        const [cx, cy, cz] = [stack.minX + 1.25 + (k % 2) * 2.7, Math.floor(k / 2) * 2.6, z];
        const hex = paint[Math.floor(roll * 60 + k * 5) % 6];
        b.box(hex, 2.44, 2.55, 12.2, cx, cy, cz, { solid: false });
        for (let q = -5.8; q < 6; q += 0.8) for (const e of [-1, 1]) b.box(hex, 0.05, 2.2, 0.3, cx + e * 1.23, cy + 0.15, cz + q, { solid: false });
      }
      return [b.build('warehouse', { kept: true })];
    } });
  }
}

/** At the end of Eleko Beach Road: thatched huts with their tables, and umbrellas down on the sand */
function beach(out: AreaThings, road: GridRoad, x0: number, x1: number): void {
  const X = road.fixed;
  const huts: Array<[number, number]> = [];
  for (const s of [-1, 1]) for (let k = 0; k < 4; k++) huts.push([X + s * (15 + k * 11), 690 + (k % 2) * 4]);
  const shades: Array<[number, number]> = [];
  for (let x = X - 62; x <= X + 62; x += 9.4) shades.push([x + Math.sin(x) * 2, 716 + Math.cos(x * 3) * 6]);
  out.keepOut.push({ minX: Math.max(x0 + 3, X - 66), maxX: Math.min(x1 - 3, X + 66), minZ: 676, maxZ: LEKKI_BEACH.from });
  huts.forEach(([x, z], k) => out.stalls.push({ thing: 'hut', x, z, yaw: k * 1.3 }));
  shades.forEach(([x, z], k) => out.stalls.push({ thing: 'sunbeds', x, z, yaw: Math.sin(k * 5) * 0.2, tint: [0xffffff, 0xffd9c9, 0xd9f0d9][k % 3] }));
  for (const p of out.stalls) for (const part of partsOfPut(p)) out.solids.push({ owner: p.thing === 'hut' ? 'Beach hut' : 'Sunbeds', ...part });
  out.things.push({ x: X, z: 696, make: () => {
    const b = new Builder();
    const board = signBoard(['ELEKO BEACH', 'Coconut · Suya · Horse rides'], 6.4, 1.6, '#0369a1');
    for (const e of [-3, 3]) b.box(0x7a5c38, 0.16, 3.6, 0.16, X + 11 + e, 0, 683, { solid: false });
    b.box(0x7a5c38, 6.6, 1.8, 0.08, X + 11, 1.9, 683.06, { solid: false });
    board.position.set(X + 11, 2.8, 683);
    board.rotation.y = Math.PI;
    return [b.build('eleko beach', { kept: true }), board];
  } });
  for (const e of [-3, 3]) out.solids.push({ owner: 'Sign on the beach', r: around(X + 11 + e, 683, 0.2), height: 3.6 });
}

/** The refinery fills the end of the road on both sides: tanks in rows, columns and pipes, the flares, a long wall */
function refinery(out: AreaThings, x0: number, x1: number, free: (r: Rect, pad?: number) => boolean): void {
  const wall = (minX: number, maxX: number, s: 1 | -1) => {
    const z = LEKKI.z + s * (EDGE + 2.2);
    const r = { minX, maxX, minZ: z - 0.15, maxZ: z + 0.15 };
    if (!free({ ...r, minX: Math.max(minX, x0 + 3.1), maxX: Math.min(maxX, x1 - 3.1) }, 0)) return;
    out.solids.push({ owner: 'Wall of the refinery', r, height: 2.8 });
    out.things.push({ x: (minX + maxX) / 2, z, make: () => {
      const b = new Builder();
      b.box(0xd8d5cc, maxX - minX, 2.5, 0.22, (minX + maxX) / 2, 0, z, { solid: false }).box(0x9a958a, maxX - minX, 0.12, 0.34, (minX + maxX) / 2, 2.5, z, { solid: false });
      for (let x = minX + 0.2; x < maxX; x += 5) b.box(0xbfbab0, 0.4, 2.75, 0.4, x, 0, z, { solid: false });
      return [b.build('wall of the refinery', { kept: true })];
    } });
  };
  // (whole from one end of the length to the other, but where a place stands)
  for (const s of [-1, 1] as const) for (let x = x0; x < x1 - 1; x += LENGTH / 11) wall(x, x + LENGTH / 11, s);
  const tank = (x: number, z: number, radius: number, high: number) => {
    const r = around(x, z, radius * 2);
    if (!free(r, 3)) return;
    out.keepOut.push(r);
    out.solids.push({ owner: 'Storage tank', r, height: high, structure: true });
    out.things.push({ x, z, make: () => {
      const b = new Builder();
      b.cylinder(0xe7e9ea, radius, high, x, 0, z, { sides: 28, solid: false }).cylinder(0xc3c9ce, radius + 0.12, 0.35, x, high, z, { sides: 28, solid: false }).cylinder(0x8d949b, radius + 0.1, 0.8, x, 0, z, { sides: 28, solid: false });
      b.cylinder(0xd4d9dd, radius + 0.06, 0.18, x, high * 0.55, z, { sides: 28, solid: false });
      // The stair that winds up it, and the rail round the top
      for (let k = 0; k < 14; k++) {
        const a = 0.6 + k * 0.11;
        b.box(0x7b838b, 1, 0.12, radius * 0.115, x + Math.sin(a) * (radius + 0.5), 0.6 + (k * (high - 0.6)) / 13, z + Math.cos(a) * (radius + 0.5), { yaw: a + Math.PI / 2, solid: false });
      }
      for (let k = 0; k < 20; k++) b.box(0x9aa2a9, 0.07, 1, 0.07, x + Math.sin((k * Math.PI) / 10) * (radius - 0.2), high + 0.3, z + Math.cos((k * Math.PI) / 10) * (radius - 0.2), { solid: false });
      return [b.build('tank', { kept: true })];
    } });
  };
  // The works, nearest the road: columns with their galleries, furnaces with a stack each, a rack of pipes before them
  const works = (x: number, s: 1 | -1) => {
    const z = LEKKI.z + s * (EDGE + 30);
    const r = around(x, z, 40, 34);
    if (!free(r, 3)) return;
    out.keepOut.push(r);
    const columns = [[-13, -6, 1.9, 44], [-6, 4, 1.5, 56], [2, -7, 2.3, 36], [9, 5, 1.6, 50], [15, -4, 1.3, 32]].map(([dx, dz, w, h]) => [dx, dz * s, w, h]);
    for (const [dx, dz, w, h] of columns) out.solids.push({ owner: 'Refinery column', r: around(x + dx, z + dz, w * 2), height: h, structure: true });
    out.solids.push({ owner: 'Refinery furnace', r: around(x - 2, z + s * 12, 24, 7), height: 13, structure: true }, { owner: 'Pipe rack', r: around(x, z - s * 14, 40, 3), height: 6 });
    out.things.push({ x, z, make: () => {
      const b = new Builder();
      for (const [dx, dz, w, h] of columns) {
        b.cylinder(0xc9ced2, w, h, x + dx, 0, z + dz, { sides: 14, solid: false }).dome(0xc9ced2, w, x + dx, h, z + dz, { solid: false });
        for (let y = 8; y < h; y += 9) b.cylinder(0x6b7280, w + 0.9, 0.16, x + dx, y, z + dz, { sides: 12, solid: false }).cylinder(0xeab308, w + 0.9, 0.08, x + dx, y + 1, z + dz, { sides: 12, solid: false });
        b.cylinder(0x9aa2a9, 0.22, h - 3, x + dx + w + 0.35, 0, z + dz, { sides: 7, solid: false });
      }
      b.box(0xaab1b7, 24, 10, 7, x - 2, 3, z + s * 12, { solid: false });
      for (const dx of [-10, -2, 6]) {
        b.cylinder(0xbfc5ca, 1.1, 24, x + dx, 13, z + s * 12, { sides: 12, solid: false }).cylinder(0xb91c1c, 1.14, 2.2, x + dx, 33, z + s * 12, { sides: 12, solid: false });
        for (const dz of [-3, 3]) for (const e of [-3.5, 3.5]) b.box(0x7b838b, 0.4, 3, 0.4, x + dx + e, 0, z + s * 12 + dz, { solid: false });
      }
      for (let dx = -19; dx <= 19; dx += 7.6) for (const dz of [-1.2, 1.2]) b.box(0x7b838b, 0.35, 6, 0.35, x + dx, 0, z - s * 14 + dz, { solid: false });
      for (const y of [3.4, 5.6]) for (let k = -2; k <= 2; k++) b.box([0xb8bec4, 0xe5e7eb, 0x9a6b3f, 0xb8bec4, 0x5f8f6a][k + 2], 40, 0.36, 0.36, x, y, z - s * 14 + k * 0.52, { solid: false });
      return [b.build('refinery works', { kept: true })];
    } });
  };
  for (const s of [-1, 1] as const) for (let x = x0 + 26; x < x1 - 22; x += 74) works(x, s);
  for (const z of [66, 112, 158, 204]) for (let x = x0 + 24; x < x1 - 18; x += 45) tank(x, z, 16, 14);
  for (const z of [430, 478, 526, 574]) for (let x = x0 + 24; x < x1 - 18; x += 45) tank(x, z, 16, 14);
  // A flare each end of it
  const [fx, fz] = [x0 + 60, 640];
  if (free(around(fx, fz, 8), 1)) {
    out.solids.push({ owner: 'Flare', r: around(fx, fz, 2.4), height: 80, structure: true });
    out.keepOut.push(around(fx, fz, 8));
    out.things.push({ x: fx, z: fz, make: () => {
      const b = new Builder();
      for (let k = 0; k < 8; k++) b.cylinder(k % 2 ? 0xf1f5f9 : 0xb91c1c, 0.95 - k * 0.05, 10, fx, k * 10, fz, { sides: 10, solid: false });
      b.cone(0xf97316, 2.6, 9, fx, 80, fz, 8, { glow: true }).cone(0xfde047, 1.4, 5.5, fx, 80, fz, 8, { glow: true });
      return [b.build('flare', { kept: true })];
    } });
  }
}
