import { SOUTH_ROADS } from '../south/SouthLayout';
import { IKOYI_ROADS } from '../ikoyi/IkoyiLayout';
import { LEKKI, midway } from '../lekki/LekkiLayout';
import { EKO_ROAD, WEST, WEST_ROADS, isWestMain } from '../west/WestLayout';
import { gridTraffic, junctionsOf, type GridRoad } from '../plan/GridRoads';

/**
 * Which way the traffic of Victoria Island and Ikoyi goes. Every lane leads into another, so no car comes out
 * of nowhere or drives into a wall: Ozumba Mbadiwe's go on down the road to Epe and turn back by the refinery;
 * so do the outer lanes of Adetokunbo Ademola Street, and those of Akin Adesola Street, which
 * run on over Falomo Bridge and up Alfred Rewane Road; the inner lanes go round the
 * block between those two, Adeola Odeku Street and Ajose Adeogun Street, one ring each way.
 * (Ahmadu Bello Way carries Broad Street's own traffic: see TrafficSpawner.)
 */
export interface QuarterLane {
  id: string;
  axis: 'x' | 'z';
  /** Its line, and where it starts and ends along it */
  fixed: number;
  start: number;
  end: number;
  stops: Array<{ u: number; group: 'main' | 'cross' }>;
  heavy: boolean;
  /** Kekes on it (where left out: as `heavy`) */
  keke?: boolean;
  gap: number;
  /** It is kilometres long: its cars are always the ones about the player (see TrafficSpawner) */
  roves?: boolean;
  /** The lane it turns into at its end */
  into: string;
}

/** The junctions with lights: where two streets with traffic meet */
const LIGHTS: Array<[string, string]> = [
  ['ahmadu-bello', 'ozumba'], ['ahmadu-bello', 'adetokunbo'],
  ['akin-adesola', 'ozumba'], ['akin-adesola', 'adeola-odeku'], ['akin-adesola', 'adetokunbo'],
  ['ajose', 'adeola-odeku'], ['ajose', 'adetokunbo'],
  ['rewane', 'bourdillon'], ['rewane', 'gerrard'], ['rewane', 'oyinkan'],
  ['alexander', 'bourdillon'], ['alexander', 'gerrard'],
  ['west-main-13', 'ijora-causeway'],
];

const ROADS: readonly GridRoad[] = [...SOUTH_ROADS, ...IKOYI_ROADS, EKO_ROAD, ...WEST_ROADS.flat()];
const road = (id: string): GridRoad => ROADS.find((r) => r.id === id)!;
const LIT = junctionsOf(ROADS).filter((j) => LIGHTS.some(([a, b]) => j.ns.id === a && j.ew.id === b));

/** The stop lines before the lights on a stretch of a street, for traffic going `dir` along it */
export function stopsOn(id: string, dir: 1 | -1, from = -Infinity, to = Infinity): QuarterLane['stops'] {
  const r = road(id);
  const out: QuarterLane['stops'] = [];
  for (const j of LIT) {
    if (j.ns !== r && j.ew !== r) continue;
    const other = j.ns === r ? j.ew : j.ns;
    const at = r.axis === 'z' ? j.z : j.x;
    const u = dir * at - other.halfRoad - other.walk - 1.5;
    if (u * dir > Math.min(from, to) && u * dir < Math.max(from, to)) out.push({ u, group: r.axis === 'z' ? 'main' : 'cross' });
  }
  return out.sort((a, b) => a.u - b.u);
}

/** `on`: the street, or the streets it runs along one after another in a line */
function lane(id: string, on: string | string[], off: number, start: number, end: number, into: string, gap: number, heavy = false, roves = false): QuarterLane {
  const streets = Array.isArray(on) ? on : [on];
  const r = road(streets[0]);
  const dir = end > start ? 1 : -1;
  // To the right of the middle: going +z that is -x, going +x it is +z
  const side = r.axis === 'z' ? -dir : dir;
  return { id, axis: r.axis, fixed: r.fixed + side * off, start, end, stops: streets.flatMap((s) => stopsOn(s, dir as 1 | -1, start, end)).sort((a, b) => a.u - b.u), heavy, gap, into, roves };
}

/** One line from Victoria Island to the north of Ikoyi */
const FALOMO = ['akin-adesola', 'rewane'];
/** And one from the end of Martins Street to the end of Bourdillon Road */
const IKOYI_LINE = ['bourdillon', 'awolowo-road'];
/** Where the road to Epe's traffic turns back, by the refinery; and Admiralty Way's, at its junction with Freedom Way */
const EPE = LEKKI.to - 14;
const FREEDOM = midway(2440) - 4;

/** Funsho Williams Avenue and Wharf Road, one length of it after another; and Eko Bridge with the way up to it */
const AVENUE = WEST_ROADS.flat().filter(isWestMain).map((r) => r.id);
const EKO_LINE = ['eko-bridge', 'ijora-causeway'];
const JOIN = EKO_ROAD.fixed;
/** Where Awolowo Road's lanes start, a few metres on from the end of Martins Street's */
const FROM_MARTINS = 132;
/** And Eko Bridge's, off its west end */
const TO_EKO = -126;

export const QUARTER_LANES: QuarterLane[] = [
  // (and on past the toll gate, the whole road to Epe)
  lane('oz-e1', 'ozumba', 2.7, -110, EPE, 'oz-w1', 46, false, true),
  lane('oz-w1', 'ozumba', 2.7, EPE, -110, 'oz-e1', 46, false, true),
  lane('oz-e2', 'ozumba', 6.4, -110, EPE, 'oz-w2', 40, true, true),
  lane('oz-w2', 'ozumba', 6.4, EPE, -110, 'oz-e2', 40, true, true),
  lane('ak-n', FALOMO, 5.9, 624, -588, 'ak-s', 58, true),
  lane('ak-s', FALOMO, 5.9, -588, 624, 'ak-n', 58, true),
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
  // Ikoyi: Awolowo and Bourdillon Roads' own, and two rounds by right turns: Gerrard Road, Alexander Avenue, Bourdillon and Rewane Roads;
  // and Osborne Road, Alexander Avenue, Gerrard and Rewane Roads
  // (Awolowo Road carries on from Martins Street's outer lanes and back into them; over the link bridge and down Admiralty Way
  // as far as Freedom Way; no buses or lorries, which Martins Street has no room for)
  { ...lane('bo-e', IKOYI_LINE, 5.3, FROM_MARTINS, FREEDOM, 'bo-w', 74), keke: true },
  { ...lane('bo-w', IKOYI_LINE, 5.3, FREEDOM, FROM_MARTINS, 'martins-w', 74), keke: true },
  // Its inner lanes go as far as the lights at Rewane Road and back
  { ...lane('aw-e', 'awolowo-road', 1.9, FROM_MARTINS, 236, 'aw-w', 40), keke: true },
  { ...lane('aw-w', 'awolowo-road', 1.9, 236, FROM_MARTINS, 'martins-w', 40), keke: true },
  lane('i1', 'gerrard', 2.2, 271, 692, 'i2', 110),
  lane('i2', 'alexander', 2.2, -290, -73, 'i3', 110),
  lane('i3', 'bourdillon', 1.9, 690, 271, 'i4', 120),
  lane('i4', 'rewane', 2.6, -72, -290, 'i1', 120),
  lane('j1', 'oyinkan', 2.2, 271, 692, 'j2', 130),
  lane('j2', 'alexander', 2.2, -550, -310, 'j3', 130),
  lane('j3', 'gerrard', 2.2, 690, 271, 'j4', 130),
  lane('j4', 'rewane', 2.6, -312, -550, 'j1', 130),
  // Out of Martins Street over Eko Bridge and up the avenue to Surulere, and back (so no buses or lorries on these);
  // the inner lanes of the bridge as far as Ijora; and down the avenue's inner lanes to Apapa, tankers and all
  { ...lane('ek-w', EKO_LINE, 5.6, TO_EKO, WEST.x + 15, 'av-n2', 62), keke: true },
  { ...lane('av-n2', AVENUE, 6.4, JOIN - 15, WEST.north + 152, 'av-s1', 62, false, true), keke: true },
  { ...lane('av-s1', AVENUE, 2.7, WEST.north + 152, JOIN - 7, 'ek-e', 120, false, true), keke: true },
  { ...lane('ek-e', EKO_LINE, 5.6, WEST.x + 9, TO_EKO, 'martins-e', 62), keke: true },
  { ...lane('ek-w1', EKO_LINE, 2.2, TO_EKO, -578, 'ek-e1', 48), keke: true },
  { ...lane('ek-e1', EKO_LINE, 2.2, -578, TO_EKO, 'martins-e', 48), keke: true },
  lane('av-n1', AVENUE, 2.7, WEST.south - 14, WEST.north + 128, 'av-s2', 52, true, true),
  lane('av-s2', AVENUE, 6.4, WEST.north + 128, WEST.south - 14, 'av-n1', 105, true, true),
];

/** The posts of the lights */
export const QUARTER_SIGNALS = LIT.flatMap((j) => {
  const only = { ...j.ns, traffic: true };
  const also = { ...j.ew, traffic: true };
  return gridTraffic([only, also]).signals.filter((s) => {
    // None where the street does not come from that side (a T junction)
    const r = s.group === 'main' ? j.ns : j.ew;
    const at = r.axis === 'z' ? s.z : s.x;
    return at > Math.min(r.from, r.to) && at < Math.max(r.from, r.to);
  });
});
