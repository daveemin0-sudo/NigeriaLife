import { SOUTH_ROADS } from './SouthLayout';
import { gridTraffic, junctionsOf, type GridRoad } from '../plan/GridRoads';

/**
 * Which way the traffic of Victoria Island goes. Every lane leads into another, so no car comes out
 * of nowhere or drives into a wall: Ozumba Mbadiwe's go its whole length and turn back at each end;
 * so do the outer lanes of Akin Adesola and Adetokunbo Ademola Streets; the inner lanes go round the
 * block between those two, Adeola Odeku Street and Ajose Adeogun Street, one ring each way.
 * (Ahmadu Bello Way carries Broad Street's own traffic: see TrafficSpawner.)
 */
export interface SouthLane {
  id: string;
  axis: 'x' | 'z';
  /** Its line, and where it starts and ends along it */
  fixed: number;
  start: number;
  end: number;
  stops: Array<{ u: number; group: 'main' | 'cross' }>;
  heavy: boolean;
  gap: number;
  /** The lane it turns into at its end */
  into: string;
}

/** The junctions with lights: where two streets with traffic meet */
const LIGHTS: Array<[string, string]> = [
  ['ahmadu-bello', 'ozumba'], ['ahmadu-bello', 'adetokunbo'],
  ['akin-adesola', 'ozumba'], ['akin-adesola', 'adeola-odeku'], ['akin-adesola', 'adetokunbo'],
  ['ajose', 'adeola-odeku'], ['ajose', 'adetokunbo'],
];

const road = (id: string): GridRoad => SOUTH_ROADS.find((r) => r.id === id)!;
const LIT = junctionsOf(SOUTH_ROADS).filter((j) => LIGHTS.some(([a, b]) => j.ns.id === a && j.ew.id === b));

/** The stop lines before the lights on a stretch of a street, for traffic going `dir` along it */
export function stopsOn(id: string, dir: 1 | -1, from = -Infinity, to = Infinity): SouthLane['stops'] {
  const r = road(id);
  const out: SouthLane['stops'] = [];
  for (const j of LIT) {
    if (j.ns !== r && j.ew !== r) continue;
    const other = j.ns === r ? j.ew : j.ns;
    const at = r.axis === 'z' ? j.z : j.x;
    const u = dir * at - other.halfRoad - other.walk - 1.5;
    if (u * dir > Math.min(from, to) && u * dir < Math.max(from, to)) out.push({ u, group: r.axis === 'z' ? 'main' : 'cross' });
  }
  return out.sort((a, b) => a.u - b.u);
}

function lane(id: string, on: string, off: number, start: number, end: number, into: string, gap: number, heavy = false): SouthLane {
  const r = road(on);
  const dir = end > start ? 1 : -1;
  // To the right of the middle: going +z that is -x, going +x it is +z
  const side = r.axis === 'z' ? -dir : dir;
  return { id, axis: r.axis, fixed: r.fixed + side * off, start, end, stops: stopsOn(on, dir as 1 | -1, start, end), heavy, gap, into };
}

export const SOUTH_LANES: SouthLane[] = [
  lane('oz-e1', 'ozumba', 2.7, -110, 1043, 'oz-w1', 46),
  lane('oz-w1', 'ozumba', 2.7, 1043, -110, 'oz-e1', 46),
  lane('oz-e2', 'ozumba', 6.4, -110, 1043, 'oz-w2', 40, true),
  lane('oz-w2', 'ozumba', 6.4, 1043, -110, 'oz-e2', 40, true),
  lane('ak-n', 'akin-adesola', 5.9, 624, 335, 'ak-s', 60, true),
  lane('ak-s', 'akin-adesola', 5.9, 335, 624, 'ak-n', 60, true),
  lane('ad-e', 'adetokunbo', 5.3, 20, 752, 'ad-w', 64, true),
  lane('ad-w', 'adetokunbo', 5.3, 752, 20, 'ad-e', 64, true),
  // Round the block, by right turns: east, south, west, north
  lane('r1', 'adeola-odeku', 2.2, 271, 552, 'r2', 120),
  lane('r2', 'ajose', 2.2, 480, 630, 'r3', 120),
  lane('r3', 'adetokunbo', 1.9, 550, 271, 'r4', 120),
  lane('r4', 'akin-adesola', 2.6, 630, 478, 'r1', 120),
  // And by left turns: west, south, east, north
  lane('l1', 'adeola-odeku', 2.2, 551, 268, 'l2', 120),
  lane('l2', 'akin-adesola', 2.6, 478, 630, 'l3', 120),
  lane('l3', 'adetokunbo', 1.9, 268, 552, 'l4', 120),
  lane('l4', 'ajose', 2.2, 630, 478, 'l1', 120),
];

/** The posts of the lights */
export const SOUTH_SIGNALS = LIT.flatMap((j) => {
  const only = { ...j.ns, traffic: true };
  const also = { ...j.ew, traffic: true };
  return gridTraffic([only, also]).signals.filter((s) => {
    // None where the street does not come from that side (a T junction)
    const r = s.group === 'main' ? j.ns : j.ew;
    const at = r.axis === 'z' ? s.z : s.x;
    return at > Math.min(r.from, r.to) && at < Math.max(r.from, r.to);
  });
});
