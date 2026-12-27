/**
 * What a save keeps as a spot on the ground in Lagos (where the player stood, where a car was
 * parked, a registered shop's pitch), carried over when Lagos is laid out afresh.
 *
 * The figures here are the old layout's as it stood, and never change with the game: a save made
 * under it may be opened years on. Each new layout adds a step after the ones before it.
 *
 * Layout 1: the expressway ran +z from the south end of Broad Street.
 * Layout 2 (27 Dec 2026): it leaves the north end and runs -z, each place at the same metre and on
 * the same side. The island's streets stay where they were.
 */
export const LAGOS_LAYOUT = 2;

export interface Spot { x: number; z: number; yaw: number }

/** Layout 1's places along the road: side, metre, length along it, depth back from it. Each was moved whole */
const PLACES: Array<[number, number, number, number]> = [
  [1, 450, 42, 24], [-1, 620, 34, 28], [1, 820, 32, 30], [-1, 1235, 120, 110], [-1, 3150, 56, 32], [1, 3330, 80, 50], [1, 3185, 150, 100],
  [-1, 1060, 80, 60], [-1, 970, 86, 90], [1, 1095, 160, 90], [-1, 2950, 170, 110], [-1, 3240, 110, 80], [1, 3892, 140, 80], [-1, 3520, 70, 50],
  [1, 3680, 30, 22], [-1, 3860, 90, 80], [1, 3990, 40, 32], [1, 250, 40, 30], [1, 340, 60, 50], [1, 540, 30, 24], [1, 590, 26, 20], [1, 640, 26, 20],
  [1, 720, 34, 26], [-1, 300, 70, 40], [-1, 425, 32, 26], [-1, 485, 20, 16], [-1, 760, 26, 20], [1, 880, 32, 24], [1, 980, 28, 22],
  [-1, 2750, 50, 36], [1, 3050, 70, 70], [1, 3500, 120, 120], [1, 3800, 30, 22], [-1, 900, 44, 30], [1, 2650, 44, 30], [-1, 3330, 44, 30],
  [1, 4320, 100, 72], [-1, 4440, 100, 80], [1, 4560, 30, 24], [-1, 4900, 90, 50], [1, 5000, 100, 60], [-1, 5350, 100, 72], [1, 5480, 60, 40],
  [-1, 5500, 40, 28], [-1, 5700, 40, 42], [-1, 6060, 90, 70], [-1, 6160, 28, 22], [-1, 6620, 44, 30],
];
/** Ground moved whole, as it was drawn, that is not one of those: the box it took, and how far it went along z */
const GROUNDS: Array<{ minX: number; maxX: number; minZ: number; maxZ: number; by: number }> = [
  // The private airfield, with its runway
  { minX: 15, maxX: 155, minZ: 2710, maxZ: 2950, by: -5660 },
  // The marina's clubhouse
  { minX: 15, maxX: 60, minZ: 1190, maxZ: 1290, by: -2480 },
  // Murtala Muhammed: its gateway on the road, and the airport behind it
  { minX: -200, maxX: -15, minZ: 6178, maxZ: 6345, by: -12524 },
  // Allen Avenue and Obafemi Awolowo Way, with the buildings down both sides
  { minX: 15, maxX: 250, minZ: 4590, maxZ: 4650, by: -9240 },
  { minX: -250, maxX: -15, minZ: 5620, maxZ: 5680, by: -11300 },
];
/** Where the pavement ends and the places' own ground begins */
const FRONT = 15;

function toLayout2({ x, z, yaw }: Spot): Spot {
  // The island's streets, and its buildings round the old start of the expressway, did not move
  if (z <= 124 || (z <= 165 && Math.abs(x) > 16)) return { x, z, yaw };
  for (const g of GROUNDS) if (x >= g.minX && x <= g.maxX && z >= g.minZ && z <= g.maxZ) return { x, z: z + g.by, yaw };
  if (Math.abs(x) > FRONT) {
    const place = PLACES.find(([side, at, length, depth]) => x * side > 0 && Math.abs(z - at) <= length / 2 && Math.abs(x) <= FRONT + depth + 4);
    if (place) return { x, z: z - 2 * place[1], yaw };
  }
  // On the road, the pavement, the bridge or the water: as many metres up the road, on the same side,
  // facing the way it faced along it (north for what had been +z)
  return { x, z: -z, yaw: Math.atan2(Math.sin(yaw), -Math.cos(yaw)) };
}

/** A spot in Lagos saved under layout `from`, where it is in the Lagos of now */
export function carryLagosSpot(spot: Spot, from: number): Spot {
  let at = spot;
  if (from < 2) at = toLayout2(at);
  return at;
}
