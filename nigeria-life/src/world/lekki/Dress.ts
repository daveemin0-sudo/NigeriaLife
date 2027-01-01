import * as THREE from 'three';
import type { Builder } from '../kit/ArchKit';
import { seededRandom } from '../../graphics/MeshBaker';
import { TAKES, partsOfPut, type RoadPut, type RoadThing } from '../kit/RoadsideModels';
import type { Rect } from '../plan/CityPlan';
import type { GridRoad } from '../plan/GridRoads';
import { overlaps, type Town, type Yard } from '../quarters/Grow';
import { LEKKI, LEKKI_AREAS, LENGTH, NARROWS, areaAt, isMain } from './LekkiLayout';
import { POLES, poleAt } from './Poles';
import type { AreaThings } from './AreaLooks';

/**
 * What fills the road to Epe between its buildings, as it does the real one: kiosks and POS umbrellas before the
 * shops, plant sellers, block makers and settees put out on any open plot, a water tank, shelters where the buses
 * stop, danfos and kekes waiting at a corner, the poles and their wires from end to end, and out past the towns
 * tall grass and bush. All of it behind the pavement, which stays clear. Planned with its length, after the houses.
 */
const EDGE = LEKKI.half + LEKKI.walk;

/** What sets up in an area, the likeliest more than once: on the paved ground before the shops, and on an open plot */
const BEFORE: Record<string, RoadThing[]> = { smart: ['pos'], town: ['kiosk', 'steel', 'pos', 'kiosk', 'pos', 'steel'], country: ['kiosk', 'plantain', 'yam', 'plantain'] };
const PLOT: Record<string, RoadThing[]> = { smart: ['nursery', 'sofas', 'nursery', 'sand'], town: ['blocks', 'sand', 'tank', 'nursery', 'sofas', 'blocks'], country: ['blocks', 'nursery', 'sand', 'blocks'] };
const KIOSKS = [0x8fb4d6, 0xe7c66a, 0xa9cfa0, 0xe3a08c, 0xffffff, 0xd9b08c];
const STEEL = [0x3f8f5f, 0x3a6ea8, 0xc9553f, 0xd8a53a, 0x7d8a94];
const OWNERS: Partial<Record<RoadThing, string>> = { kiosk: 'Wooden shop', steel: 'Container shop', pos: 'POS stand', nursery: 'Plants for sale', blocks: 'Block maker’s yard', sand: 'Heap of sand', sofas: 'Settees for sale', tank: 'Water tank', shelter: 'Bus shelter', plantain: 'Market stall', yam: 'Market stall' };
const TALL: Partial<Record<RoadThing, number>> = { kiosk: 2.4, steel: 2.5, tank: 5, shelter: 2.7, sofas: 2.6, sand: 1.2 };

export interface Dressing {
  puts: RoadPut[];
  /** Buses and kekes waiting for passengers */
  waiting: Yard[];
  poles: Array<{ x: number; z: number; transformer: boolean }>;
  /** The big advert over the road: where its pole stands, and on which side */
  board: { x: number; z: number; side: 1 | -1 } | null;
}

const POLE_Z = LEKKI.z - EDGE + 0.22;

export function dress(i: number, roads: readonly GridRoad[], town: Town, things: AreaThings, closed: readonly Rect[], gardens: readonly Rect[], free: (r: Rect) => boolean): Dressing {
  const [x0, x1] = [LEKKI.from + i * LENGTH, LEKKI.from + (i + 1) * LENGTH];
  const area = areaAt((x0 + x1) / 2);
  const rand = seededRandom(5200 + i);
  const out: Dressing = { puts: [], waiting: [], poles: [], board: null };
  for (let k = 0; k < POLES; k++) {
    const x = poleAt(i, k);
    if (x !== null && area.id !== 'refinery') out.poles.push({ x, z: POLE_Z, transformer: (i * POLES + k) % 4 === 1 });
  }
  if (area.id === 'refinery' || area.id === 'toll') return out;
  const kind = area.built < 0.3 ? 'country' : (area.smart ?? 0) >= 0.45 ? 'smart' : 'town';
  const cars = (town.yards as Yard[]).map((y): Rect => ({ minX: y.x - 2.3, maxX: y.x + 2.3, minZ: y.z - 2.3, maxZ: y.z + 2.3 }));
  const taken: Rect[] = [...closed, ...things.keepOut, ...things.solids.map((s) => s.r), ...town.bodies, ...town.mouths, ...gardens, ...cars, ...things.lakes];
  // (and nothing in front of a pole)
  for (const { x } of out.poles) taken.push({ minX: x - 0.25, maxX: x + 0.25, minZ: POLE_Z - 0.7, maxZ: POLE_Z + 0.2 });
  const set = (thing: RoadThing, x: number, z: number, yaw: number, pad: number, tint?: number): boolean => {
    const [w, d] = TAKES[thing as keyof typeof TAKES];
    const turned = Math.abs(Math.sin(yaw)) > 0.7;
    const [a, b] = turned ? [d, w] : [w, d];
    const r: Rect = { minX: x - a / 2, maxX: x + a / 2, minZ: z - b / 2, maxZ: z + b / 2 };
    if (r.minX < x0 + 3 || r.maxX > x1 - 3 || !free(r) || taken.some((t) => overlaps(t, r, pad))) return false;
    taken.push(r);
    things.solids.push({ owner: OWNERS[thing] ?? 'Roadside', r, height: TALL[thing] ?? 1 });
    things.noTrees.push({ minX: r.minX - 0.6, maxX: r.maxX + 0.6, minZ: r.minZ - 0.6, maxZ: r.maxZ + 0.6 });
    const put: RoadPut = { thing, x, z, yaw, tint };
    out.puts.push(put);
    for (const part of partsOfPut(put)) things.solids.push({ owner: OWNERS[thing] ?? 'Roadside', ...part });
    return true;
  };
  const main = roads.find(isMain)!;
  const corners = roads.filter((r) => r.axis === 'z' && !isMain(r));
  const market = things.stalls.length > 0;
  // A hoarding to most lengths, now on one side and now on the other, its head out over the traffic
  if (i % 3 !== 2 && x0 > NARROWS.to) {
    const side = i % 2 ? 1 : -1;
    const z = LEKKI.z + side * (EDGE + 1.1);
    for (let u = x0 + 60 + rand() * 60, k = 0; k < 12 && !out.board; k++, u += 9) {
      const r: Rect = { minX: u - 1, maxX: u + 1, minZ: z - 1, maxZ: z + 1 };
      if (u > x1 - 20 || LEKKI_AREAS.some((a) => Math.abs(a.from + 6 - u) < 24) || taken.some((t) => overlaps(t, r, 0.3))) continue;
      taken.push(r);
      things.noTrees.push({ minX: u - 3, maxX: u + 3, minZ: z - 3, maxZ: z + 3 });
      things.solids.push({ owner: 'Hoarding', r: { minX: u - 0.45, maxX: u + 0.45, minZ: z - 0.45, maxZ: z + 0.45 }, height: 12 });
      out.board = { x: u, z, side };
    }
  }
  for (const s of [-1, 1] as const) {
    // (by the toll gate the lagoon is right behind the northern pavement)
    if (x1 <= NARROWS.to + 1 && s < 0) continue;
    const z = (d: number) => LEKKI.z + s * (main.halfRoad + main.walk + d);
    const toRoad = s > 0 ? Math.PI : 0;
    // A shelter before the corner, for the traffic on this side, and who waits there for passengers
    for (const c of corners.slice(0, 1)) {
      const at = c.fixed - s * (c.halfRoad + c.walk + 9);
      if (!market && set('shelter', at, z(1.05), toRoad, 0.2)) out.puts[out.puts.length - 1].tint = 0xffffff;
      if (area.built > 0.5 && !area.estate) for (let k = 0; k < 3; k++) {
        const u = c.fixed + s * (c.halfRoad + c.walk + 6 + k * 5.6);
        const r: Rect = { minX: u - 2.6, maxX: u + 2.6, minZ: z(2.2) - 1.05, maxZ: z(2.2) + 1.05 };
        if (rand() < 0.25 || r.minX < x0 + 3 || r.maxX > x1 - 3 || !free(r) || taken.some((t) => overlaps(t, r, 0.15))) continue;
        taken.push(r);
        things.noTrees.push(r);
        things.solids.push({ owner: 'Parked car', r, height: 2 });
        out.waiting.push({ x: u, z: z(2.2), yaw: (s * Math.PI) / 2 });
      }
    }
    if (market) continue;
    // (never the same as the last one, of its own kind nor of the other row's: `said` is what stands along this side so far)
    const said: Array<{ u: number; thing: RoadThing }> = [];
    const pick = (list: RoadThing[], u: number) => {
      const near = said.filter((t) => Math.abs(t.u - u) < 45).map((t) => t.thing);
      const other = list.filter((t) => !near.includes(t));
      return other.length ? other[Math.floor(rand() * other.length)] : null;
    };
    // Before the shops, a few to a length
    for (let u = x0 + 8 + rand() * 16; u < x1 - 8; u += (kind === 'smart' ? 44 : kind === 'town' ? 40 : 76) * (0.6 + rand() * 0.9)) {
      const shop = town.bodies.find((b) => u > b.minX - 1 && u < b.maxX + 1 && Math.abs((s > 0 ? b.minZ : b.maxZ) - z(5)) < 4);
      // (an open plot is for what needs the room)
      if (!shop && kind !== 'country') continue;
      // Beside the door of the shop behind it, not before it
      const door = shop ? (shop.minX + shop.maxX) / 2 : 0;
      const at = shop && Math.abs(u - door) < 3.2 ? door + (u < door ? -3.2 : 3.2) : u;
      const thing = pick(BEFORE[kind], at);
      if (thing && set(thing, at, z(thing === 'pos' ? 1.2 : 2.15), toRoad, thing === 'pos' ? 0.5 : 0.35, thing === 'kiosk' ? pick2(KIOSKS, rand) : thing === 'steel' ? pick2(STEEL, rand) : undefined)) said.push({ u: at, thing });
    }
    // On the open plots between them
    let n = 0;
    for (let u = x0 + 10 + rand() * 12; u < x1 - 8 && n < (kind === 'country' ? 2 : 3); u += 9 + rand() * 14) {
      const thing = pick(PLOT[kind], u);
      if (!thing || !set(thing, u, z(3 + rand() * 2.2), toRoad + (rand() - 0.5) * 0.12, 0.8)) continue;
      said.push({ u, thing });
      n++;
    }
  }
  // Tall grass and bush where nobody mows: thick behind the pavement out in the country, and along the shores everywhere
  const wild = kind === 'country' || area.estate;
  const grow = (x: number, z: number, bush: number) => {
    const r: Rect = { minX: x - 0.5, maxX: x + 0.5, minZ: z - 0.5, maxZ: z + 0.5 };
    if (!free(r) || taken.some((t) => overlaps(t, r, 0.6))) return;
    if (rand() < bush) town.trees.push({ tree: { kind: 'almond', x: 0, z: 0, size: 0.16 + rand() * 0.2, low: true }, at: new THREE.Vector3(x, 0, z) });
    else for (let k = 0, m = 2 + Math.floor(rand() * 3); k < m; k++) out.puts.push({ thing: 'grass', x: x + (rand() - 0.5) * 1.6, z: z + (rand() - 0.5) * 1.6, yaw: rand() * 6.3, size: 0.75 + rand() ** 1.5 * 1.15 });
  };
  if (wild) for (const s of [-1, 1]) for (let u = x0 + 2; u < x1 - 2; u += area.estate ? 5 : 2.4) grow(u + rand() * 3, LEKKI.z + s * (EDGE + (area.estate ? 9 : 1.4) + rand() ** 1.7 * 46), 0.3);
  // (thickest where the sand begins)
  for (let u = x0 + 3; u < x1 - 3; u += 4.5) grow(u + rand() * 6, 697 - rand() ** 1.6 * 68, 0.34);
  return out;
}
const pick2 = (list: number[], rand: () => number): number => list[Math.floor(rand() * list.length)];

/** The poles of a length and the wires they carry, on to the first pole of the next */
export function drawPoles(b: Builder, i: number, poles: Dressing['poles']): void {
  const HIGH = 9.2;
  for (const { x, z, transformer } of poles) {
    b.cylinder(0x9b958a, 0.15, HIGH, x, 0, z, { topRadius: 0.1, sides: 7, solid: false });
    b.box(0x5f5a52, 0.1, 0.1, 1.5, x, HIGH - 0.35, z, { solid: false });
    for (const dz of [-0.68, 0, 0.68]) b.cylinder(0x6d3b2a, 0.045, 0.16, x, HIGH - 0.25, z + dz, { sides: 5, solid: false });
    if (transformer) b.box(0x6f7b80, 0.9, 0.95, 0.72, x + 0.65, 5.6, z, { solid: false }).box(0x59646a, 1.1, 0.08, 0.9, x + 0.65, 5.52, z, { solid: false });
  }
  const on = poles.length ? poleAt(i + 1, 0) : null;
  const at = [...poles.map((p) => p.x), ...(on !== null && areaAt(on).id !== 'refinery' ? [on] : [])];
  for (let k = 0; k + 1 < at.length; k++) for (const dz of [-0.68, 0, 0.68]) {
    const [a, c] = [at[k], at[k + 1]];
    const sag = (t: number) => HIGH - 0.1 - 4 * t * (1 - t) * 0.7;
    for (let n = 0; n < 5; n++) {
      const [t, u] = [n / 5, (n + 1) / 5];
      const [dx, dy] = [(c - a) / 5, sag(u) - sag(t)];
      b.box(0x16181b, Math.hypot(dx, dy) + 0.02, 0.035, 0.035, a + (c - a) * ((t + u) / 2), (sag(t) + sag(u)) / 2 - 0.0175, POLE_Z + dz, { roll: Math.atan2(dy, dx), solid: false });
    }
  }
}
