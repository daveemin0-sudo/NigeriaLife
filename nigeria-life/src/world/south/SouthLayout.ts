import { gridWalkRuns, type GridRoad } from '../plan/GridRoads.ts';
import type { WalkRun } from '../density/CityFabric';

/**
 * South of Lagos Island: the bridge over Five Cowries Creek at the south end of Broad Street,
 * Victoria Island beyond it with Ozumba Mbadiwe Avenue along the creek, and Eko Atlantic on the
 * ocean. Kept apart from the drawing, so the city plan, the traffic, the map and the saves can
 * know it without loading any of that. North is -z, east is +x.
 *
 * The real order, at a smaller size: Bonny Camp by the bridge, the foot of Falomo Bridge (Akin
 * Adesola Street), 1004, Quilox, the twin-towered hotel by the toll gate; Adeola Odeku Street
 * behind them, Adetokunbo Ademola Street by the ocean, Ahmadu Bello Way down the west side.
 */

/** The bridge: from the end of Broad Street to the shore of Victoria Island */
export const CREEK_BRIDGE = { from: 120, to: 294, shoreNorth: 160, shoreSouth: 286, half: 7, walk: 2.6, name: 'Independence Bridge' };

/** Where the land is, south of the creek */
export const SOUTH_LAND = [
  { id: 'victoria_island', minX: -130, maxX: 1080, minZ: CREEK_BRIDGE.shoreSouth, maxZ: 735 },
  { id: 'eko_atlantic', minX: -90, maxX: 440, minZ: 735, maxZ: 900 },
] as const;
/** The water round it: the creek, and the ocean to the south */
export const SOUTH_WATER = { minX: -160, maxX: 1500, minZ: CREEK_BRIDGE.shoreNorth, maxZ: 1500, y: -0.9 };

/** The ocean beach, from Eko Atlantic's wall to the east; past `maxZ` it goes down into the surf */
export const SOUTH_BEACH = { minX: 440, maxX: 1080, minZ: 706, maxZ: 742 };

/** Where the traffic from Broad Street turns back, at Eko Boulevard */
export const SOUTH_TURN = 786;

/** Quilox: the middle of the building, on the south side of Ozumba Mbadiwe Avenue past 1004, its door to the road */
export const QUILOX_AT = { x: 648, z: 340.4 };

/** The glass tower of Eko Atlantic (Districts draws it), on the ocean side of Eko Boulevard */
export const EKO_TOWER = { x: 120, z: 818 };

const STREET = { halfRoad: 4.6, walk: 3, lanes: [2.2] as readonly number[], median: 0, lampEvery: 34 };

export const SOUTH_ROADS: GridRoad[] = [
  { id: 'independence-bridge', name: CREEK_BRIDGE.name, axis: 'z', fixed: 0, from: CREEK_BRIDGE.from, to: CREEK_BRIDGE.to, halfRoad: CREEK_BRIDGE.half, walk: CREEK_BRIDGE.walk, lanes: [1.8, 5.0], median: 0, traffic: false, drawn: true },
  { id: 'ahmadu-bello', name: 'Ahmadu Bello Way', axis: 'z', fixed: 0, from: CREEK_BRIDGE.to, to: 790, halfRoad: 7, walk: 4, lanes: [1.8, 5.0], median: 0, gap: 60, lampEvery: 34 },
  { id: 'ozumba', name: 'Ozumba Mbadiwe Avenue', axis: 'x', fixed: 316, from: -108, to: 1040, halfRoad: 9, walk: 4, lanes: [2.7, 6.4], median: 0.9, gap: 70, lampEvery: 36 },
  { id: 'akin-adesola', name: 'Akin Adesola Street', axis: 'z', fixed: 260, from: 316, to: 640, halfRoad: 8, walk: 3.4, lanes: [2.6, 5.9], median: 0.8, gap: 120, lampEvery: 36 },
  { id: 'adeola-odeku', name: 'Adeola Odeku Street', axis: 'x', fixed: 470, from: 0, to: 560, ...STREET, gap: 90 },
  { id: 'adetokunbo', name: 'Adetokunbo Ademola Street', axis: 'x', fixed: 640, from: 0, to: 760, halfRoad: 7.2, walk: 3.4, lanes: [1.9, 5.3], median: 0, gap: 110, lampEvery: 36 },
  { id: 'ajose', name: 'Ajose Adeogun Street', axis: 'z', fixed: 560, from: 316, to: 640, ...STREET, gap: 130 },
  { id: 'carrington', name: 'Walter Carrington Crescent', axis: 'x', fixed: 420, from: -112, to: 0, ...STREET, traffic: false },
  { id: 'eko-boulevard', name: 'Eko Boulevard', axis: 'x', fixed: 790, from: -76, to: 420, halfRoad: 7.2, walk: 3.4, lanes: [1.9, 5.3], median: 0, traffic: false, lampEvery: 36 },
];

/** Where people walk: every pavement, the busy streets fuller, over the bridge, along the creek and the beach */
export function southWalks(): WalkRun[] {
  const busy = new Set(['ozumba', 'adeola-odeku', 'adetokunbo', 'ahmadu-bello']);
  const walk = CREEK_BRIDGE.half + CREEK_BRIDGE.walk / 2;
  return [
    ...gridWalkRuns(SOUTH_ROADS, 15, (r) => !busy.has(r.id), true),
    ...gridWalkRuns(SOUTH_ROADS, 28, (r) => busy.has(r.id), true),
    ...[-walk, walk].map((x): WalkRun => ({ axis: 'z', fixed: x, from: CREEK_BRIDGE.from + 6, to: CREEK_BRIDGE.to - 2, every: 14 })),
    { axis: 'x', fixed: CREEK_BRIDGE.shoreSouth + 2.4, from: 16, to: 1040, every: 32 },
    { axis: 'x', fixed: SOUTH_BEACH.maxZ - 5, from: SOUTH_BEACH.minX + 8, to: SOUTH_BEACH.maxX - 8, every: 18 },
  ];
}

/** Is this spot south of the creek's north shore (the bridge, Victoria Island, Eko Atlantic, the sea off them)? */
export const inTheSouth = (z: number): boolean => z > CREEK_BRIDGE.from;

/** Do the buildings here hang out shop boards? The shopping streets full of them, a few in the lanes behind, none on Eko Atlantic */
export function southShops(x: number, z: number): 'shops' | 'quiet' | null {
  if (z > 735) return null;
  return SOUTH_ROADS.some((r) => (r.id === 'adeola-odeku' || r.id === 'adetokunbo' || r.id === 'ajose') && Math.abs((r.axis === 'x' ? z : x) - r.fixed) < 30 && (r.axis === 'x' ? x : z) > r.from && (r.axis === 'x' ? x : z) < r.to) ? 'shops' : 'quiet';
}

/** The street a spot is on or beside, if any */
export function southStreet(x: number, z: number, reach = 14): GridRoad | null {
  let best: GridRoad | null = null;
  let bestAway = Infinity;
  for (const road of SOUTH_ROADS) {
    const along = road.axis === 'z' ? z : x;
    const across = Math.abs((road.axis === 'z' ? x : z) - road.fixed) - road.halfRoad - road.walk;
    if (along < road.from - 4 || along > road.to + 4 || across > reach || across >= bestAway) continue;
    best = road;
    bestAway = across;
  }
  return best;
}
