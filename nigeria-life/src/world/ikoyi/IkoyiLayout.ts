import { gridWalkRuns, type GridRoad } from '../plan/GridRoads.ts';
import type { Rect, Zone } from '../plan/CityPlan.ts';
import type { WalkRun } from '../density/CityFabric';

/**
 * Ikoyi, east of Lagos Island, and Banana Island off its north shore. Kept apart from the drawing, so the
 * city plan, the traffic, the map and the saves can know it without loading any of that. North is -z, east +x.
 *
 * As it is, at a smaller size: Awolowo Road comes in from Lagos Island to Falomo; there Alfred Rewane Road
 * runs north, Falomo Bridge south over the creek to Akin Adesola Street on Victoria Island, and Bourdillon
 * Road east, by Alexander Avenue to where the Lekki-Ikoyi Link Bridge starts. Osborne Road runs along the north, with
 * Osborne Foreshore Estate beyond it by the lagoon and one road with one gate going over the water to Banana Island;
 * Oyinkan Abayomi Drive (Queen's Drive, once) follows the lagoon in the east. Between them the quiet roads, Parkview
 * Estate, and the golf course of the Ikoyi Club.
 */
export const IKOYI_LAND = { minX: 164, maxX: 860, minZ: -640, maxZ: 160 };

/** Falomo Bridge: from Ikoyi's shore to Ozumba Mbadiwe Avenue, in line with Akin Adesola Street */
export const FALOMO_BRIDGE = { x: 260, from: 150, to: 294, shoreNorth: 160, shoreSouth: 286, half: 8, walk: 2.6, name: 'Falomo Bridge' };

const STREET = { halfRoad: 4.6, walk: 3, lanes: [2.2] as readonly number[], median: 0, lampEvery: 34 };
/** The narrow ones between them, where nobody drives through */
const INNER = { halfRoad: 3.6, walk: 2, lanes: [1.7] as readonly number[], median: 0, lampEvery: 34, traffic: false };

export const IKOYI_ROADS: GridRoad[] = [
  { id: 'awolowo-road', name: 'Awolowo Road', axis: 'x', fixed: -62, from: 119, to: 260, halfRoad: 7.2, walk: 3.4, lanes: [1.9, 5.3], median: 0, lampEvery: 32 },
  { id: 'bourdillon', name: 'Bourdillon Road', axis: 'x', fixed: -62, from: 260, to: 848, halfRoad: 7.2, walk: 3.4, lanes: [1.9, 5.3], median: 0, lampEvery: 34 },
  { id: 'rewane', name: 'Alfred Rewane Road', axis: 'z', fixed: 260, from: -604, to: 150, halfRoad: 8, walk: 3.4, lanes: [2.6, 5.9], median: 0.8, lampEvery: 34 },
  { id: 'alexander', name: 'Alexander Avenue', axis: 'z', fixed: 700, from: -560, to: -62, ...STREET },
  { id: 'gerrard', name: 'Gerrard Road', axis: 'x', fixed: -300, from: 260, to: 700, ...STREET },
  { id: 'oyinkan', name: 'Osborne Road', axis: 'x', fixed: -560, from: 260, to: 808, ...STREET },
  { id: 'queens', name: 'Oyinkan Abayomi Drive', axis: 'z', fixed: 800, from: -560, to: -62, ...STREET, traffic: false },
  { id: 'mekunwen', name: 'Mekunwen Road', axis: 'x', fixed: -430, from: 260, to: 700, ...STREET, traffic: false },
  { id: 'milverton', name: 'Milverton Road', axis: 'x', fixed: -172, from: 480, to: 700, ...STREET, traffic: false },
  { id: 'norman-williams', name: 'Norman Williams Street', axis: 'z', fixed: 200, from: -62, to: 120, ...STREET, traffic: false },
  { id: 'macdonald', name: 'MacDonald Road', axis: 'z', fixed: 760, from: -62, to: 118, ...STREET, traffic: false },
  { id: 'ilabere', name: 'Ilabere Avenue', axis: 'x', fixed: 118, from: 332, to: 768, ...STREET, traffic: false },
  { id: 'alagbon', name: 'Alagbon Close', axis: 'x', fixed: -200, from: 180, to: 260, ...STREET, traffic: false },
  { id: 'glover', name: 'Glover Road', axis: 'z', fixed: 480, from: -300, to: -62, ...STREET, traffic: false },
  { id: 'macpherson', name: 'MacPherson Avenue', axis: 'z', fixed: 420, from: -62, to: 118, ...STREET, traffic: false },
  { id: 'thompson', name: 'Thompson Avenue', axis: 'z', fixed: 590, from: -62, to: 118, ...STREET, traffic: false },
  { id: 'lugard', name: 'Lugard Avenue', axis: 'x', fixed: -365, from: 260, to: 700, ...INNER },
  { id: 'parkview', name: 'Parkview Drive', axis: 'x', fixed: -495, from: 260, to: 700, ...INNER },
  { id: 'cameron', name: 'Cameron Road', axis: 'x', fixed: -236, from: 480, to: 700, ...INNER },
  { id: 'keffi', name: 'Keffi Street', axis: 'z', fixed: 340, from: -62, to: 118, ...INNER },
  { id: 'cooper', name: 'Cooper Road', axis: 'z', fixed: 505, from: -62, to: 118, ...INNER },
  { id: 'ruxton', name: 'Ruxton Road', axis: 'z', fixed: 675, from: -62, to: 118, ...INNER },
  // Over the causeway and in at the gate (the road that was a stub off Martins Street, set down whole)
  { id: 'banana-road', name: 'Banana Island Road', axis: 'z', fixed: 516, from: -847, to: -560, halfRoad: 4.8, walk: 2.2, lanes: [2.3], median: 0, traffic: false, lampEvery: 48 },
];

/** Where the road to Banana Island went when the island went where it is: everything on it by as much */
export const BANANA_SHIFT = { x: 404, z: -796 };

/**
 * Banana Island: a band of land curved like the fruit, its two ends rounded. The middle of the curve, how
 * far out its middle line runs, half its width, and from where to where round (degrees from north, east +).
 */
export const BANANA = { x: 760, z: -760, radius: 260, half: 90, from: -70, to: 75 };
/** The causeway to it */
export const CAUSEWAY = { minX: 505, maxX: 527, minZ: -770, maxZ: -636 };
export const BANANA_GATE = { x: 516, z: -626 };

/** The golf course of the Ikoyi Club, between Alfred Rewane, Gerrard, Glover and Bourdillon Roads */
export const GOLF: Rect = { minX: 296, maxX: 444, minZ: -262, maxZ: -98 };

const rad = Math.PI / 180;
/** A spot on the island: so many degrees round, so far out from the middle line (+ to the open lagoon) */
export const bananaAt = (deg: number, out = 0): { x: number; z: number } => ({ x: BANANA.x + Math.sin(deg * rad) * (BANANA.radius + out), z: BANANA.z - Math.cos(deg * rad) * (BANANA.radius + out) });

/** How far inside the island's shore a spot is, metres (below 0 it is in the water) */
export function onBanana(x: number, z: number): number {
  const deg = Math.atan2(x - BANANA.x, BANANA.z - z) / rad;
  if (deg >= BANANA.from && deg <= BANANA.to) return BANANA.half - Math.abs(Math.hypot(x - BANANA.x, z - BANANA.z) - BANANA.radius);
  const ends = [BANANA.from, BANANA.to].map((d) => bananaAt(d));
  return BANANA.half - Math.min(...ends.map((e) => Math.hypot(x - e.x, z - e.z)));
}
/** The whole of a rectangle on the island, so far in from the shore */
export const rectOnBanana = (r: Rect, inside = 0): boolean =>
  [r.minX, (r.minX + r.maxX) / 2, r.maxX].every((x) => [r.minZ, (r.minZ + r.maxZ) / 2, r.maxZ].every((z) => onBanana(x, z) > inside));

/** The island's avenue down the middle of the curve, and how wide it is (half) */
export const AVENUE = { from: BANANA.from, to: 66, half: 4.4, name: 'Banana Island Avenue' };
/** Its closes: each leaves the avenue at (x, z) and runs along an axis to a round end */
export interface Close { name: string; axis: 'x' | 'z'; dir: 1 | -1; x: number; z: number; end: number; half: number }
const CLOSE_NAMES = ['Banana Close', 'Lagoon Crescent', 'Palm Close', 'Coral Close', 'Eko Gardens', 'Admiralty Close', 'Bourdillon Court', 'Ruxton Close', 'Lugard Close', 'Zone A Close', 'Zone B Close', 'Zone C Close', 'Zone D Close', 'Island Close', 'Heron Close', 'Pelican Close', 'Mangrove Close', 'Harbour Close'];
/** How far from the shore a close's round end keeps, and the radius of it */
export const CLOSE_END = 8.5;

export const CLOSES: Close[] = (() => {
  const out: Close[] = [];
  // Across the top of the curve they run north and south; on its two flanks east and west
  const along = (deg: number, axis: 'x' | 'z', dir: 1 | -1) => {
    const p = bananaAt(deg);
    let end = axis === 'x' ? p.x : p.z;
    const inside = (u: number) => (axis === 'x' ? onBanana(u, p.z) : onBanana(p.x, u));
    const meets = (u: number) => out.some((o) => { const [ox, oz] = o.axis === 'x' ? [o.end, o.z] : [o.x, o.end]; return Math.hypot((axis === 'x' ? u : p.x) - ox, (axis === 'x' ? p.z : u) - oz) < CLOSE_END * 2 + 5; });
    while (inside(end + dir * 2) > CLOSE_END + 5 && !meets(end + dir * 2)) end += dir * 2;
    if (Math.abs(end - (axis === 'x' ? p.x : p.z)) > 26) out.push({ name: CLOSE_NAMES[out.length % CLOSE_NAMES.length], axis, dir, x: p.x, z: p.z, end, half: 3.3 });
  };
  for (const deg of [-31, -17.5, -5, 7.5, 20.5, 34]) along(deg, 'z', -1);
  for (const deg of [-24, -4, 16, 33]) along(deg, 'z', 1);
  for (const deg of [-58, -41, 42, 56]) along(deg, 'x', deg < 0 ? -1 : 1);
  for (const deg of [-57, 55]) along(deg, 'x', deg < 0 ? 1 : -1);
  return out;
})();

/** The island's roads for a driven car (it keeps to them like any road): the avenue as a run of short pieces, the closes and their round ends */
export function estateRoads(): Zone[] {
  const road = (id: string, street: string, axis: 'x' | 'z', r: Rect, lane: number): Zone => ({ id: `estate:${id}`, kind: 'carriageway', street, axis, clear: 3.2, lanes: [lane], ...r });
  const out: Zone[] = [];
  const step = 3 / BANANA.radius / rad;
  for (let d = AVENUE.from, i = 0; d <= AVENUE.to; d += step, i++) {
    const p = bananaAt(d);
    const h = AVENUE.half - 0.5;
    out.push(road(`avenue-${i}`, AVENUE.name, Math.abs(d) > 45 ? 'z' : 'x', { minX: p.x - h, maxX: p.x + h, minZ: p.z - h, maxZ: p.z + h }, 2.1));
  }
  for (const c of CLOSES.map((c) => ({ ...c, id: c.name }))) {
    const [a, b] = c.axis === 'x' ? [Math.min(c.x, c.end), Math.max(c.x, c.end)] : [Math.min(c.z, c.end), Math.max(c.z, c.end)];
    out.push(road(c.id, c.name, c.axis, c.axis === 'x' ? { minX: a, maxX: b, minZ: c.z - c.half, maxZ: c.z + c.half } : { minX: c.x - c.half, maxX: c.x + c.half, minZ: a, maxZ: b }, 1.6));
    const [ex, ez] = c.axis === 'x' ? [c.end, c.z] : [c.x, c.end];
    for (const [w, d] of [[CLOSE_END, CLOSE_END * 0.5], [CLOSE_END * 0.5, CLOSE_END], [CLOSE_END * 0.8, CLOSE_END * 0.8]]) out.push(road(`${c.id} end`, c.name, c.axis, { minX: ex - w, maxX: ex + w, minZ: ez - d, maxZ: ez + d }, 1.6));
  }
  // The round end of the avenue before the towers
  const e = bananaAt(AVENUE.to);
  for (const [w, d] of [[12, 6], [6, 12], [9.6, 9.6]]) out.push(road('towers', 'Ocean Parade', 'z', { minX: e.x - w, maxX: e.x + w, minZ: e.z - d, maxZ: e.z + d }, 2.1));
  return out;
}

/** Where people walk in Ikoyi: Awolowo Road and its shops full, the leafy streets quiet */
export function ikoyiWalks(): WalkRun[] {
  const busy = new Set(['awolowo-road', 'bourdillon', 'rewane']);
  const walk = FALOMO_BRIDGE.half + FALOMO_BRIDGE.walk / 2;
  return [
    ...gridWalkRuns(IKOYI_ROADS, 17, (r) => !busy.has(r.id), true),
    ...gridWalkRuns(IKOYI_ROADS, 38, (r) => busy.has(r.id), true),
    ...[-walk, walk].map((o): WalkRun => ({ axis: 'z', fixed: FALOMO_BRIDGE.x + o, from: FALOMO_BRIDGE.from + 6, to: FALOMO_BRIDGE.to - 2, every: 18 })),
  ];
}

/** Is this spot in Ikoyi, on the causeway or on Banana Island? */
export function inIkoyi(x: number, z: number): 'ikoyi' | 'banana' | null {
  if (x > IKOYI_LAND.minX - 6 && x < IKOYI_LAND.maxX + 5 && z > IKOYI_LAND.minZ && z < IKOYI_LAND.maxZ + 2) return 'ikoyi';
  if (onBanana(x, z) > -3 || (x > CAUSEWAY.minX && x < CAUSEWAY.maxX && z < IKOYI_LAND.minZ + 1 && z > CAUSEWAY.minZ)) return 'banana';
  return null;
}

/** Do the buildings here hang out shop boards? Awolowo Road is all shops; a few do in the streets west of Rewane and in Obalende (null: not Ikoyi's to say) */
export function ikoyiShops(x: number, z: number): 'shops' | 'quiet' | null {
  // (Obalende, west of it, has its shops along the same road)
  const obalende = x > 134 && x < 165 && z > -606 && z < 152;
  if ((inIkoyi(x, z) !== 'ikoyi' && !obalende) || x > 290) return null;
  return Math.abs(z + 62) < 28 ? 'shops' : 'quiet';
}

/** The street of a list a spot is on or beside, if any */
export function streetNear(roads: readonly GridRoad[], x: number, z: number, reach = 14): GridRoad | null {
  let best: GridRoad | null = null;
  let bestAway = Infinity;
  for (const road of roads) {
    const along = road.axis === 'z' ? z : x;
    const across = Math.abs((road.axis === 'z' ? x : z) - road.fixed) - road.halfRoad - road.walk;
    if (along < road.from - 4 || along > road.to + 4 || across > reach || across >= bestAway) continue;
    best = road;
    bestAway = across;
  }
  return best;
}
