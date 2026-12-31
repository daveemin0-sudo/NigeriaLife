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
 * Layout 3 (27 Dec 2026): Victoria Island lies over a bridge from the south end of Broad Street. Eight
 * places of it left the expressway for its streets, and Quilox left Broad Street for Ozumba Mbadiwe.
 * Layout 4 (27 Dec 2026): Ikoyi lies east of the island, and Banana Island off its north shore. Three places
 * left the expressway for Ikoyi's streets; Banana Island Road, its plots and what is built on them went whole.
 * Layout 5 (27 Dec 2026): the road to Epe runs east from Victoria Island. Eight places of Lekki left the expressway for it.
 * Layout 6 (28 Dec 2026): the mainland in its real order. Oshodi, then the airport with the private airfield across the road,
 * then Ikeja; Ladipo in Mushin; the stadium, the university, the CcHub and the motor park left the island for Surulere, Yaba and Jibowu.
 * Layout 7 (31 Dec 2026): Eko Bridge crosses the harbour. The port left the island for Apapa, turned round to face it.
 */
export const LAGOS_LAYOUT = 7;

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

/** Layout 2's places that went to Victoria Island: side, z, length, depth; then the middle of their front there, and which way they lie from the street */
const TO_VICTORIA_ISLAND: Array<[number, number, number, number, number, number, 'n' | 's']> = [
  [1, -3330, 80, 50, 500, 650.6, 's'], // Eko Grand Hotel
  [-1, -1060, 80, 60, 860, 329, 's'], // Nicon Hotel
  [-1, -970, 86, 90, 366, 329, 's'], // 1004 Estate
  [1, -1095, 160, 90, 112, 329, 's'], // Bonny Camp
  [1, -540, 30, 24, 110, 477.6, 's'], // Ivory Rooftop
  [1, -590, 26, 20, 150, 477.6, 's'], // Bureau de change
  [1, -640, 26, 20, 120, 629.4, 'n'], // The Library
  [1, -980, 28, 22, -58, 427.6, 's'], // Visa desk
];

/** Layout 3's places that went to Ikoyi, in the same way */
const TO_IKOYI: typeof TO_VICTORIA_ISLAND = [
  [1, -3680, 30, 22, 190, -72.6, 'n'], // EFCC
  [1, -720, 34, 26, 449, -51.4, 's'], // i-Fitness
  [1, -880, 32, 24, 215, -207.6, 'n'], // Passport office
];
/** Banana Island Road with the plots down both sides, as it was off Martins Street, and how far it went */
const BANANA_ROAD = { minX: 84, maxX: 155, minZ: -48, maxZ: 13, x: 404, z: -796 };
/** The estate behind it was drawn afresh: whoever was in it stands on the causeway to the island now, one behind the other */
const OLD_ESTATE = { minX: 155, maxX: 320, minZ: -152, maxZ: 152 };

/** Turned a quarter about the vertical, as three.js turns things: x, z and a heading */
function turned(x: number, z: number, yaw: number, by: number): Spot {
  const [c, s] = [Math.round(Math.cos(by)), Math.round(Math.sin(by))];
  return { x: x * c + z * s, z: -x * s + z * c, yaw: Math.atan2(Math.sin(yaw + by), Math.cos(yaw + by)) };
}

function toLayout3(spot: Spot): Spot {
  const { x, z, yaw } = spot;
  // Quilox, in its building or on the carpet before it: its door looked west and now looks north
  if (x > 13.8 && x < 32 && z > 96 && z < 110) {
    const at = turned(x - 24, z - 103, yaw, -Math.PI / 2);
    return { x: 648 + at.x, z: 340.4 + at.z, yaw: at.yaw };
  }
  return toPlaces(spot, TO_VICTORIA_ISLAND);
}

function toPlaces(spot: Spot, places: typeof TO_VICTORIA_ISLAND): Spot {
  const { x, z, yaw } = spot;
  for (const [side, at, length, depth, toX, toZ, out] of places) {
    const back = x * side - FRONT;
    const along = Math.abs(z - at);
    // On its ground, or at its door on the pavement
    if (!(back > 0 && back <= depth + 4 && along <= length / 2) && !(back > -2.6 && back <= 0 && along < 7)) continue;
    const now = turned(x - side * FRONT, z - at, yaw, ((out === 's' ? -side : side) * Math.PI) / 2);
    return { x: toX + now.x, z: toZ + now.z, yaw: now.yaw };
  }
  return spot;
}

/** The pitches of shops registered in four areas, which stood on Lagos Island and east of it before the areas were built */
const PITCHES: Array<[number, number, number, number]> = [[180, -220, 19, -7035], [48, 42, 606, 297], [72, 8, 306.5, -78], [96, 64, 502, -571.5]];

/** What stands on one of Banana Island's plots, where the plot is now (what is there already stays) */
export function carryBananaPlot<T extends { x: number; z: number }>(at: T): T {
  const B = BANANA_ROAD;
  return at.x >= B.minX && at.x <= B.maxX && at.z >= B.minZ && at.z <= B.maxZ ? { ...at, x: at.x + B.x, z: at.z + B.z } : at;
}

function toLayout4(spot: Spot): Spot {
  const pitch = PITCHES.find(([x, z]) => x === spot.x && z === spot.z);
  if (pitch) return { x: pitch[2], z: pitch[3], yaw: spot.yaw };
  const E = OLD_ESTATE;
  if (spot.x > E.minX && spot.x < E.maxX && spot.z > E.minZ && spot.z < E.maxZ) return { x: 522.2, z: -712 + spot.z * 0.35, yaw: spot.yaw };
  const moved = carryBananaPlot(spot);
  return moved === spot ? toPlaces(spot, TO_IKOYI) : moved;
}

/** Layout 4's places that went to Lekki, in the same way */
const TO_LEKKI: typeof TO_VICTORIA_ISLAND = [
  [-1, -1235, 120, 110, 4635, 632, 's'], // Elegushi Beach
  [-1, -3150, 56, 32, 1560, 331, 's'], // The Palms
  [-1, -2950, 170, 110, 2710, 301, 'n'], // Lekki Phase 1's estate
  [1, -3185, 150, 100, 6950, 301, 'n'], // Chevron
  [1, -3050, 70, 70, 6960, 331, 's'], // Lekki Conservation Centre
  [1, -3892, 140, 80, 8480, 301, 'n'], // Chrisland School
  [-1, -3240, 110, 80, 11330, 301, 'n'], // Greensprings School
  [1, -3500, 120, 120, 28330, 331, 's'], // Dangote Refinery
];
/** The pitches of shops registered in Ajah and Lekki, which stood east of the island before there was a road to either */
const LEKKI_PITCHES: typeof PITCHES = [[210, 30, 10480, 333], [150, 70, 2480, 299]];

function toLayout5(spot: Spot): Spot {
  const pitch = LEKKI_PITCHES.find(([x, z]) => x === spot.x && z === spot.z);
  return pitch ? { x: pitch[2], z: pitch[3], yaw: spot.yaw } : toPlaces(spot, TO_LEKKI);
}

/** Layout 5's places up the mainland's road that changed their metre, each on its own side: side, metre, length, depth, the new metre */
const UP_THE_ROAD: Array<[number, number, number, number, number]> = [
  [-1, 3520, 70, 50, 5770], // Police command
  [-1, 3860, 90, 80, 5625], // Ikeja golf club
  [1, 3990, 40, 32, 6300], // Government house
  [-1, 2750, 50, 36, 6420], // New Afrika Shrine
  [1, 3800, 30, 22, 6450], // Radio house
  [1, 4320, 100, 72, 5905], // Computer Village
  [-1, 4440, 100, 80, 6158], // Ikeja City Mall
  [1, 4560, 30, 24, 5978], // Allen lounge
  [1, 5000, 100, 60, 5790], // LASUTH
  [-1, 5350, 100, 72, 4350], // Ladipo
  [-1, 6160, 28, 22, 4975], // Port Health
];
/** And the ground moved whole with what is on it: the box it took, and how far it went */
const MAINLAND_MOVED: Array<{ minX: number; maxX: number; minZ: number; maxZ: number; x: number; z: number }> = [
  // The airport; the private airfield; Allen Avenue; Obafemi Awolowo Way; the stadium
  { minX: -200, maxX: -12.4, minZ: -6345, maxZ: -6178, x: 0, z: 1177 },
  { minX: 12.4, maxX: 155, minZ: -2950, maxZ: -2710, x: 0, z: -2385 },
  { minX: 15, maxX: 250, minZ: -4650, maxZ: -4590, x: 0, z: -1430 },
  { minX: -250, maxX: -15, minZ: -5680, maxZ: -5620, x: 0, z: -595 },
  { minX: -103, maxX: -40, minZ: -8, maxZ: 38, x: 8, z: -3768 },
];
const TO_SURULERE: typeof TO_VICTORIA_ISLAND = [[-1, -425, 32, 26, -60, -3712, 's']]; // Amala Shitta

function toLayout6(spot: Spot): Spot {
  const { x, z, yaw } = spot;
  if (x === -36 && z === -70) return { x: 19, z: -3400, yaw }; // The pitch of a shop registered in Yaba
  for (const g of MAINLAND_MOVED) if (x >= g.minX && x <= g.maxX && z >= g.minZ && z <= g.maxZ) return { x: x + g.x, z: z + g.z, yaw };
  // The motor park, turned from facing south to facing west
  if (x > 77.5 && x < 107.5 && z > -101.5 && z < -68) return { x: 20 + (-69.6 - z), z: -3805 + (x - 92.5), yaw: Math.atan2(-Math.cos(yaw), Math.sin(yaw)) };
  // In the CcHub or behind the university's gate, where new buildings stand now: before their doors
  if (x > -40 && x < -14 && z > -46 && z < -16.5) return z > -31 ? { x: -13.6, z: -3580, yaw } : { x: 16.6, z: -3385, yaw };
  for (const [side, at, length, depth, to] of UP_THE_ROAD) {
    const back = x * side - FRONT;
    const along = Math.abs(z + at);
    if ((back > 0 && back <= depth + 4 && along <= length / 2) || (back > -2.6 && back <= 0 && along < 7)) return { x, z: z + at - to, yaw };
  }
  return toPlaces(spot, TO_SURULERE);
}

/** Inside the port's gate, which faced east on the island and faces west at Apapa */
function toLayout7({ x, z, yaw }: Spot): Spot {
  if (x < -131 || x > -44.6 || z < 38 || z > 114) return { x, z, yaw };
  return { x: -534 - x, z: 178.5 - z, yaw: Math.atan2(-Math.sin(yaw), -Math.cos(yaw)) };
}

/** A spot in Lagos saved under layout `from`, where it is in the Lagos of now */
export function carryLagosSpot(spot: Spot, from: number): Spot {
  let at = spot;
  if (from < 2) at = toLayout2(at);
  if (from < 3) at = toLayout3(at);
  if (from < 4) at = toLayout4(at);
  if (from < 5) at = toLayout5(at);
  if (from < 6) at = toLayout6(at);
  if (from < 7) at = toLayout7(at);
  return at;
}
