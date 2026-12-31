import { gridWalkRuns, type GridRoad } from '../plan/GridRoads.ts';
import type { WalkRun } from '../density/CityFabric';

/**
 * The west of Lagos: Eko Bridge over the harbour from the end of Martins Street, Ijora where it lands, Apapa and
 * its port south of there, and Funsho Williams Avenue north past Iganmu, Costain and Iponri to Surulere, where it
 * turns east and comes out on Ikorodu Road at Jibowu. In the order they really have, at a smaller size. Kept apart
 * from the drawing, so the city plan, the traffic, the map, the jobs and the saves can know it. North is -z.
 *
 * Like the road to Epe it is drawn in lengths (West.ts), made as the player comes to them and put away behind.
 */
export const WEST = { x: -620, north: -3857, south: 268, half: 9, walk: 4 };
/** The land: its shore on the harbour and the lagoon, how far it goes west, its shore on the sea */
export const WEST_LAND = { minX: -980, shore: -430, south: 262 };
/** North of here there is no water between it and Ikorodu Road's own streets */
export const WEST_ASHORE = -2610;

export const WEST_LENGTH = 275;
export const WEST_LENGTHS = Math.round((WEST.south - WEST.north) / WEST_LENGTH);
export const westLengthOf = (z: number): number => Math.max(0, Math.min(WEST_LENGTHS - 1, Math.floor((z - WEST.north) / WEST_LENGTH)));
export const westMid = (i: number): number => WEST.north + (i + 0.5) * WEST_LENGTH;

/** Eko Bridge: over the harbour, from the shore of Lagos Island to Ijora */
export const EKO_BRIDGE = { z: -62, from: -430 - 24, to: -116, shoreWest: WEST_LAND.shore, shoreEast: -160, half: 8, walk: 2.6, name: 'Eko Bridge' };
export const EKO_ROAD: GridRoad = {
  id: 'eko-bridge', name: EKO_BRIDGE.name, axis: 'x', fixed: EKO_BRIDGE.z, from: EKO_BRIDGE.from, to: EKO_BRIDGE.to,
  halfRoad: EKO_BRIDGE.half, walk: EKO_BRIDGE.walk, lanes: [2.2, 5.6], median: 0, lampEvery: 0, traffic: false, drawn: true,
};

/** The areas, from the north: what the place is called down to `to` */
export const WEST_AREAS: Array<{ id: string; name: string; to: number; built: number }> = [
  { id: 'surulere', name: 'Surulere', to: -2690, built: 0.85 },
  { id: 'iponri', name: 'Iponri', to: -2060, built: 0.75 },
  { id: 'costain', name: 'Costain', to: -1400, built: 0.7 },
  { id: 'iganmu', name: 'Iganmu', to: -770, built: 0.55 },
  { id: 'ijora', name: 'Ijora', to: -20, built: 0.65 },
  { id: 'apapa', name: 'Apapa', to: WEST.south, built: 0.75 },
];
export const westArea = (z: number): (typeof WEST_AREAS)[number] => WEST_AREAS.find((a) => z < a.to) ?? WEST_AREAS[WEST_AREAS.length - 1];

const STREET = { halfRoad: 4.6, walk: 3, lanes: [2.2] as readonly number[], median: 0, lampEvery: 34, traffic: false };
/** Side streets, one to a length at the middle of it: how far west and east of the avenue it goes (0: not that way) */
const SIDE: Array<[number, string, string, number, number]> = [
  [1, 'ojuelegba', 'Ojuelegba Road', -900, -300], [2, 'adeniran', 'Adeniran Ogunsanya Street', -930, 0], [3, 'bode-thomas', 'Bode Thomas Street', -930, -330],
  [4, 'eric-moore', 'Eric Moore Road', -900, 0], [5, 'alaka', 'Alaka Estate Road', 0, -470], [6, 'iponri', 'Iponri Estate Road', -860, -470],
  [7, 'costain', 'Apapa Road, Costain', -880, -460], [8, 'abebe', 'Abebe Village Road', -860, 0], [9, 'theatre', 'National Theatre Road', 0, -470],
  [10, 'iganmu', 'Iganmu Road', -900, 0], [11, 'ijora-badia', 'Ijora Badia Road', -880, -470], [12, 'ijora-olopa', 'Ijora Olopa Street', -860, -470],
  [14, 'creek', 'Creek Road', -900, -489],
];
/** Streets that run beside it: how far west or east (x), from the side street of one length to that of another */
const BESIDE: Array<[string, string, number, number, number]> = [
  ['shitta', 'Shitta Street', -760, 1, 3], ['alhaji-masha', 'Alhaji Masha Road', -430, 1, 3], ['ajao', 'Ajao Road', -760, 6, 7], ['badia', 'Badia Street', -760, 10, 12], ['burma', 'Burma Road', -760, 14, 15],
];

/** What the main road is called: the avenue down to Ijora, and Wharf Road on to the port */
const mainName = (z: number): string => (z < -20 ? 'Funsho Williams Avenue' : 'Wharf Road');
export const isWestMain = (r: GridRoad): boolean => r.id.startsWith('west-main-');

/** Where it comes from Ikorodu Road: the end of the stretch that is drawn with that road (SIDE_ROADS) */
export const SURULERE_JOIN = { x: -245, z: -3720 };

/** The National Arts Theatre at Iganmu, east of the avenue: its middle and the ground it takes */
export const THEATRE = { x: -532, z: westMid(9) - 72, r: 30 };

export const WEST_ROADS: GridRoad[][] = Array.from({ length: WEST_LENGTHS }, (_, i) => {
  const [a, b] = [WEST.north + i * WEST_LENGTH, WEST.north + (i + 1) * WEST_LENGTH];
  const last = i === WEST_LENGTHS - 1;
  const main: GridRoad = {
    id: `west-main-${i}`, name: mainName((a + b) / 2), axis: 'z', fixed: WEST.x, from: i ? a : SURULERE_JOIN.z, to: last ? b - 14 : b, halfRoad: WEST.half, walk: WEST.walk, lanes: [2.7, 6.4], median: 0.9, lampEvery: 40, traffic: false,
    goesOn: [i > 0, !last],
  };
  const out: GridRoad[] = [main];
  // (as wide as the stretch it goes on from)
  if (i === 0) out.push({ ...STREET, id: 'western-avenue-west', name: 'Funsho Williams Avenue', axis: 'x', fixed: SURULERE_JOIN.z, from: WEST.x, to: SURULERE_JOIN.x, halfRoad: 5, goesOn: [false, true] });
  // Where the bridge comes ashore, as wide as it is
  if (i === westLengthOf(EKO_BRIDGE.z)) out.push({ ...STREET, id: 'ijora-causeway', name: 'Ijora Causeway', axis: 'x', fixed: EKO_BRIDGE.z, from: WEST.x, to: EKO_BRIDGE.from, halfRoad: EKO_BRIDGE.half, walk: EKO_BRIDGE.walk, lanes: [2.2, 5.6], goesOn: [false, true] });
  // From the avenue to the steps of the Arts Theatre
  if (i === 9) out.push({ ...STREET, id: 'theatre-drive', name: 'Theatre Avenue', axis: 'x', fixed: THEATRE.z, from: WEST.x, to: THEATRE.x - THEATRE.r - 14, halfRoad: 5 });
  for (const [at, id, name, west, east] of SIDE) if (at === i) out.push({ ...STREET, id, name, axis: 'x', fixed: westMid(i), from: west || WEST.x, to: east || WEST.x });
  for (const [id, name, x, from, to] of BESIDE) {
    const [z0, z1] = [westMid(from), to >= WEST_LENGTHS ? WEST.south - 40 : westMid(to)];
    const [lo, hi] = [Math.max(z0, a), Math.min(z1, b)];
    if (hi - lo > 20) out.push({ ...STREET, id: `${id}-${i}`, name, axis: 'z', fixed: x, from: lo, to: hi, goesOn: [lo === a && z0 < a, hi === b && z1 > b] });
  }
  return out;
});

/** Where people walk, and how close together: only those near the player are out (see CityPopulation) */
export const WEST_WALKS: Array<WalkRun & { every: number }> = [[{ ...EKO_ROAD, drawn: false }], ...WEST_ROADS].flatMap((roads) => [
  ...gridWalkRuns(roads, 16, (r) => !isWestMain(r), true), ...gridWalkRuns(roads, 30, isWestMain, true),
].map((r) => ({ ...r, every: r.every ?? 30 })));

/** Apapa Port on the harbour, turned to it: its middle, its gate on Creek Road */
export const APAPA_PORT = { x: WEST_LAND.shore - 16.5, z: westMid(14) - 28 };
export const APAPA_GATE = { x: APAPA_PORT.x - 42.5, z: APAPA_PORT.z + 28 };
/** The fuel depot on Burma Road: its tanks' ground, and its gate on the pavement */
export const FUEL_DEPOT = { minX: -842, maxX: -768, minZ: 158, maxZ: 226, gate: { x: -766.2, z: 192 } };
/** Where the lorries wait for the port, on the south side of Creek Road */
export const LORRY_PARK = { minX: -596, maxX: -494, minZ: westMid(14) + 7.8, maxZ: westMid(14) + 27 };
/** Ground kept clear of ordinary building */
export const WEST_SITES = [
  { minX: THEATRE.x - 44, maxX: THEATRE.x + 44, minZ: THEATRE.z - 44, maxZ: THEATRE.z + 44 },
  // (and nothing between it and the avenue: it is seen from there)
  { minX: WEST.x + WEST.half + WEST.walk, maxX: THEATRE.x - 43, minZ: THEATRE.z - 30, maxZ: THEATRE.z + 30 },
  { minX: APAPA_PORT.x - 44, maxX: WEST_LAND.shore + 1, minZ: APAPA_PORT.z - 38, maxZ: APAPA_PORT.z + 38 },
  { minX: LORRY_PARK.minX, maxX: LORRY_PARK.maxX, minZ: LORRY_PARK.minZ, maxZ: LORRY_PARK.maxZ + 1 },
  { minX: FUEL_DEPOT.minX, maxX: FUEL_DEPOT.maxX, minZ: FUEL_DEPOT.minZ, maxZ: FUEL_DEPOT.maxZ },
  // (where the bridge comes down)
  { minX: EKO_BRIDGE.from - 2, maxX: WEST_LAND.shore + 1, minZ: EKO_BRIDGE.z - 13, maxZ: EKO_BRIDGE.z + 13 },
];

/** Is this spot in the west, or on the bridge to it? */
export const inWest = (x: number, z: number): boolean => (x < WEST_LAND.shore + 2 && x > -1100 && z > WEST.north - 40 && z < WEST.south + 30) || (x <= -250 && x > -1100 && z > WEST.north && z < WEST_ASHORE);
