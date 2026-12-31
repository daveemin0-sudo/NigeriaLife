import { EXPRESS } from '../expressway/layout.ts';
/**
 * StreetLayout
 * Single source of truth for the Lagos street grid around Broad Street.
 * Roads, city fabric, traffic and pedestrians all read these values.
 */

/**
 * The footbridge over Broad Street, in one place: the road furniture is built from it and
 * whoever walks over it is carried by it. The deck crosses the road; a flight of stairs
 * comes up to it from the pavement on each side, climbing southward (+z) to the deck's north edge.
 */
export const FOOTBRIDGE = {
  /** Where the deck crosses, along the road */
  z: 28,
  /** Half the deck's length across the road, and half its width along it */
  halfSpan: 12,
  halfWidth: 1.6,
  /** The walking surface of the deck, above the road */
  top: 5.65,
  /** The stairs: where each stands across the road, half its width, and how it runs along the road */
  stairX: 11.2,
  stairHalfWidth: 0.75,
  steps: 14,
  run: 0.85,
};
/**
 * Every footbridge over Broad Street, by where its deck crosses (all the same shape as FOOTBRIDGE).
 * The northern one's stairs come down between the NaijaPetro forecourt and God's Grace Auto Works
 * (at 116 they stood across the whole open front of the workshop, and no car could get in).
 */
export const FOOTBRIDGES: number[] = [FOOTBRIDGE.z, -33, -110, 101.5];

export type BridgeShape = Omit<typeof FOOTBRIDGE, 'z'>;

/**
 * The expressway's footbridges: wider, higher, their stairs on the pavement beyond the kerb.
 * They are climbed the same way: from the foot of the stairs, southward (+z), up to the deck.
 */
export const EXPRESS_BRIDGE: BridgeShape = { halfSpan: EXPRESS.half + 3.5, halfWidth: 1.3, top: 6.55, stairX: EXPRESS.half + 2.2, stairHalfWidth: 1.0, steps: 12, run: 0.7 };
export const EXPRESS_BRIDGES: number[] = (() => {
  const out: number[] = [];
  // Every 400 m up the road, from the island out
  for (let z = -400; z > EXPRESS.from; z -= 400) {
    const water = z > EXPRESS.lagoonFrom - 20 && z < EXPRESS.lagoonTo + 20;
    // (the two that would stand before the airfield's terminal and the Shrine's front cross a little further on)
    const at = z === -5200 ? -5350 : z === -6400 ? -6358 : z;
    if (z < EXPRESS.to - 100 && !water) out.push(at);
  }
  return out;
})();

const ALL_BRIDGES: Array<{ z: number; shape: BridgeShape }> = [
  ...FOOTBRIDGES.map((z) => ({ z, shape: FOOTBRIDGE as BridgeShape })),
  ...EXPRESS_BRIDGES.map((z) => ({ z, shape: EXPRESS_BRIDGE })),
];

/** The footbridge a point is at or nearest to: where its deck crosses, where its stairs start and reach the deck, and its shape */
export function bridgeNear(z: number): { z: number; top: number; bottom: number; shape: BridgeShape } {
  let best = ALL_BRIDGES[0];
  // Measured from the middle of bridge and stairs together
  const middle = (b: { z: number; shape: BridgeShape }) => b.z - (b.shape.steps * b.shape.run) / 2;
  for (const b of ALL_BRIDGES) if (Math.abs(middle(b) - z) < Math.abs(middle(best) - z)) best = b;
  const top = best.z - best.shape.halfWidth;
  return { z: best.z, top, bottom: top - best.shape.steps * best.shape.run, shape: best.shape };
}

/** Where the stairs start at the pavement and where they reach the deck, along the road */
export const FOOTBRIDGE_STAIR = {
  top: FOOTBRIDGE.z - FOOTBRIDGE.halfWidth,
  bottom: FOOTBRIDGE.z - FOOTBRIDGE.halfWidth - FOOTBRIDGE.steps * FOOTBRIDGE.run,
};

export interface SideStreet {
  id: string;
  name: string;
  /** Axis the street runs along */
  axis: 'x' | 'z';
  /** Coordinate on the other axis */
  fixed: number;
  from: number;
  to: number;
  halfRoad: number;
  walk: number;
  /** Carries moving traffic (otherwise parked cars and pedestrians only) */
  traffic: boolean;
}

export const MAIN_ROAD = {
  halfRoad: 7,
  walk: 6.5,
  zMin: -120,
  zMax: 120,
  sidewalkTop: 0.28,
};

/**
 * Raised ground in Lagos, recorded as it is built: the side streets' pavements, the expressway's, the
 * filling station forecourts and other pads (Broad Street's own pavements are known from MAIN_ROAD).
 * [minX, maxX, minZ, maxZ, top]
 */
type Raised = readonly [number, number, number, number, number];
/** By the squares of the ground they lie in: Lagos is 35 km long, and this is asked for everybody on foot */
const PAVEMENTS = new Map<string, Raised[]>();
const RAISED_CELL = 160;
export function addPavement(minX: number, maxX: number, minZ: number, maxZ: number, top: number = MAIN_ROAD.sidewalkTop): void {
  const it: Raised = [minX, maxX, minZ, maxZ, top];
  for (let i = Math.floor(minX / RAISED_CELL); i <= Math.floor(maxX / RAISED_CELL); i++) for (let k = Math.floor(minZ / RAISED_CELL); k <= Math.floor(maxZ / RAISED_CELL); k++) {
    const list = PAVEMENTS.get(`${i},${k}`);
    if (list) list.push(it);
    else PAVEMENTS.set(`${i},${k}`, [it]);
  }
}
/** The one shop front on Broad Street with a raised floor out over the pavement: [minX, maxX, minZ, maxZ, top] */
const RAISED_FRONT = [8.85, 10.6, -28, -16, 0.42] as const;
addPavement(...RAISED_FRONT);
/** What someone on Broad Street's pavement stands on: the pavement, or that raised floor */
export function frontAt(x: number, z: number): number {
  return x >= RAISED_FRONT[0] && x <= RAISED_FRONT[1] && z >= RAISED_FRONT[2] && z <= RAISED_FRONT[3] ? RAISED_FRONT[4] : 0;
}
/**
 * How high the ground is here in Lagos: the top of a pavement, forecourt or pad, or 0 on the road.
 * Whoever stands, parks or is put here stands on it, not sunk into it.
 */
export function groundAt(x: number, z: number): number {
  for (const l of LOW_WAYS) if (x >= l.minX && x <= l.maxX && z >= l.minZ && z <= l.maxZ) return l.y(x, z);
  let top = 0;
  const ax = Math.abs(x);
  if (ax >= MAIN_ROAD.halfRoad && ax <= MAIN_ROAD.halfRoad + MAIN_ROAD.walk && z >= MAIN_ROAD.zMin && z <= MAIN_ROAD.zMax && !isInJunctionGap(z)) top = MAIN_ROAD.sidewalkTop;
  for (const [a, b, c, d, t] of PAVEMENTS.get(`${Math.floor(x / RAISED_CELL)},${Math.floor(z / RAISED_CELL)}`) ?? []) if (t > top && x >= a && x <= b && z >= c && z <= d) top = t;
  return top;
}
/**
 * Water in Lagos nobody walks on (the lagoon under Third Mainland Bridge, the sea west of the island), and
 * the ways over it that are walked (the bridge, the Makoko jetty). Recorded as they are built.
 */
const WATERS: Array<[number, number, number, number]> = [];
const OVER_WATER: Array<[number, number, number, number]> = [];
export function addWater(minX: number, maxX: number, minZ: number, maxZ: number): void {
  WATERS.push([minX, maxX, minZ, maxZ]);
}
export function addWayOverWater(minX: number, maxX: number, minZ: number, maxZ: number): void {
  OVER_WATER.push([minX, maxX, minZ, maxZ]);
}
/** Ways over the water that run lower than the shore (Makoko's boardwalks), and how high each is along its length */
const LOW_WAYS: Array<{ minX: number; maxX: number; minZ: number; maxZ: number; y: (x: number, z: number) => number }> = [];
export function addLowWay(minX: number, maxX: number, minZ: number, maxZ: number, y: (x: number, z: number) => number): void {
  addWayOverWater(minX, maxX, minZ, maxZ);
  LOW_WAYS.push({ minX, maxX, minZ, maxZ, y });
}
/** Is this spot open water (not a bridge or a jetty over it)? Nobody steps onto it */
export function onWater(x: number, z: number): boolean {
  const inside = (r: [number, number, number, number]) => x >= r[0] && x <= r[1] && z >= r[2] && z <= r[3];
  return WATERS.some(inside) && !OVER_WATER.some(inside);
}

/** Is this spot on top of raised ground (a pavement, a forecourt)? */
export function onPavement(x: number, z: number): boolean {
  return groundAt(x, z) > 0;
}

/** Outer edge of the Broad Street sidewalks */
export const MAIN_CORRIDOR_HALF = MAIN_ROAD.halfRoad + MAIN_ROAD.walk;

export const CROSS_STREET_Z = -62;

/** How far in from the kerb line a car parked on a quiet street has its middle: half up on the kerb, as in Lagos */
export const PARK_IN = 0.5;
/** On a quiet street with cars parked both sides, the line a driven car keeps to: this far right of the middle */
export const quietLane = (halfRoad: number) => Math.max(0.6, halfRoad - PARK_IN - 1.0 - 0.35 - 1.0);

export const SIDE_STREETS: SideStreet[] = [
  { id: 'cross', name: 'Martins Street', axis: 'x', fixed: CROSS_STREET_Z, from: -116, to: 116, halfRoad: 4.5, walk: 2.5, traffic: true },
  { id: 'north_cap', name: 'Nnamdi Azikiwe Street', axis: 'x', fixed: -124, from: -52, to: 116, halfRoad: 4.2, walk: 2.2, traffic: false },
  { id: 'back_west', name: 'Odunlami Street', axis: 'z', fixed: -46, from: -120, to: -8, halfRoad: 3.8, walk: 2, traffic: false },
  { id: 'back_east', name: 'Kakawa Street', axis: 'z', fixed: 44, from: -120, to: 94, halfRoad: 3.8, walk: 2, traffic: false },
  // At the east end of Martins Street, where Awolowo Road leaves for Ikoyi
  { id: 'onikan', name: 'Onikan Road', axis: 'z', fixed: 112, from: -55, to: 14, halfRoad: 4.8, walk: 2.2, traffic: false },
  // Quiet streets on the west side, and the way in to the port
  { id: 'breadfruit', name: 'Breadfruit Street', axis: 'x', fixed: 5, from: -100, to: -14, halfRoad: 3.4, walk: 1.8, traffic: false },
  { id: 'wharf', name: 'Apongbon Street', axis: 'x', fixed: 48, from: -44.5, to: -13.5, halfRoad: 3.4, walk: 1.8, traffic: false },
  { id: 'davies', name: 'Davies Street', axis: 'z', fixed: -80, from: -90, to: -62, halfRoad: 3.4, walk: 1.8, traffic: false },
];

/** Z ranges where Broad Street's sidewalks, kerbs and gutters open for a junction */
export const MAIN_JUNCTION_GAPS: Array<[number, number]> = [[CROSS_STREET_Z - 4.5, CROSS_STREET_Z + 4.5]];

/**
 * Painted zebra crossings along Broad Street (and the Martins Street junction).
 * Roadside stalls, bins and kerb props must stay clear of these so people can cross
 * and traffic can see the stripes — owner bug: stall sitting on the Yaba zebra.
 */
export const BROAD_ZEBRA_ZS: readonly number[] = [10, CROSS_STREET_Z];
/** How far a stall's centre must stay from a zebra's centre (half stripe length ≈ 2.25 m + margin) */
export const ZEBRA_STALL_CLEAR = 6.5;

/** True when a roadside spot would sit on or beside a zebra / junction throat */
export function blocksCrossing(z: number, clear = ZEBRA_STALL_CLEAR): boolean {
  if (BROAD_ZEBRA_ZS.some((zebra) => Math.abs(z - zebra) < clear)) return true;
  return isInJunctionGap(z);
}

export function isInJunctionGap(z: number): boolean {
  return MAIN_JUNCTION_GAPS.some(([a, b]) => z >= a && z <= b);
}

/** Splits [from, to] into the stretches that are not inside a junction gap */
export function splitAroundJunctions(from: number, to: number): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  let start = from;
  for (const [a, b] of [...MAIN_JUNCTION_GAPS].sort((p, q) => p[0] - q[0])) {
    if (b <= start || a >= to) continue;
    if (a > start) out.push([start, a]);
    start = Math.max(start, b);
  }
  if (start < to) out.push([start, to]);
  return out;
}
