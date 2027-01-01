import { midway } from '../lekki/LekkiLayout.ts';
import { MAINLAND_GROUNDS } from '../mainland/MainlandLayout.ts';

/**
 * Where the expressway runs and how wide it is. Kept apart from the builder so the city plan
 * and the traffic can know it without loading any of the drawing.
 *
 * One compass for the whole of Lagos: north is -z, east is +x. The road leaves the north end of
 * Broad Street and runs north over the lagoon to the mainland, so it runs toward -z. Along it, a
 * place is known by its metres from Broad Street (`metresUp`, `zOf`): billboards, races and the
 * adverts' prices go by those. `from` and `to` are the low and the high z of the stretch, as in
 * every other rectangle in the plan: `to` is the end on the island.
 */
export const EXPRESS = {
  /** Where it ends at the roundabout (past Ikeja, on Ikorodu Road), and where Broad Street widens into it */
  from: -7110,
  to: -120,
  /** North of here it is the mainland's Ikeja stretch: Ikorodu Road */
  ikeja: -4110,
  /** Half the width of the carriageway (both directions), the median, the barrier, the pavement */
  half: 11,
  median: 0.7,
  barrier: 0.3,
  walk: 4,
  /** The lane centres either side of the barrier: Broad Street's two and an outer one */
  lanes: [1.8, 4.9, 8.0],
  /** Nnamdi Azikiwe Street crosses here: the pavements, the barrier and the lamps begin beyond it */
  junction: -132,
  /** The lagoon under the bridge: its mainland shore and its island shore */
  lagoonFrom: -2600,
  lagoonTo: -1300,
  pylon: -1950,
  ring: { z: -7175, island: 16, road: 36 },
  /** Gaps in the barrier where a car may turn back */
  uTurns: [-700, -2900, -3500, -3880, -4700, -5800, -6800],
};

/** How far up the road from the middle of Broad Street a z is, in metres; and the z of a place so many metres up it */
export const metresUp = (z: number): number => -z;
export const zOf = (metres: number): number => -metres;


/**
 * The roadside places, each on one side (-1 west, 1 east) of the long road, centred at z, so long along the
 * road and so deep; or set down elsewhere in Lagos (`at`).
 */
export interface PlaceSpot {
  id: string;
  side: -1 | 1;
  z: number;
  length: number;
  depth: number;
  /**
   * Set when the place stands in another part of Lagos: the middle of its front, at the back of the
   * pavement of the street it is on, and which way it lies from that street. `side` and `z` are then
   * only how it is drawn; where it is comes from PlaceFrame.ts.
   */
  at?: { x: number; z: number; out: 'n' | 's' | 'e' | 'w' };
}
export const ROADSIDE: PlaceSpot[] = [
  { id: 'sankofa-motors', side: 1, z: -450, length: 42, depth: 24 },
  { id: 'redemption-cathedral', side: -1, z: -620, length: 34, depth: 28 },
  { id: 'central-mosque', side: 1, z: -820, length: 32, depth: 30 },
  { id: 'lagoon-beach', side: -1, z: -1235, length: 120, depth: 110, at: { x: midway(4640), z: 632, out: 's' } },
  { id: 'lagoon-marina', side: 1, z: -1240, length: 100, depth: 40 },
  { id: 'private-airfield', side: 1, z: -5215, length: 240, depth: 140 },
  { id: 'shopwell-mall', side: -1, z: -3150, length: 56, depth: 32, at: { x: 1560, z: 331, out: 's' } },
  { id: 'eko-grand-hotel', side: 1, z: -3330, length: 80, depth: 50, at: { x: 500, z: 650.6, out: 's' } },
  // Chevron's headquarters on the Lekki side: a guarded campus
  { id: 'chevron-hq', side: 1, z: -3185, length: 150, depth: 100, at: { x: 6950, z: 301, out: 'n' } },
  // On the way to the Lekki toll gate: the twin towers of the Nicon Hotel
  { id: 'nicon-hotel', side: -1, z: -1060, length: 80, depth: 60, at: { x: 860, z: 329, out: 's' } },
  // Beside it, 1004's blocks of flats; across the road, the Army's Bonny Camp
  { id: 'estate-1004', side: -1, z: -970, length: 86, depth: 90, at: { x: 366, z: 329, out: 's' } },
  { id: 'bonny-camp', side: 1, z: -1095, length: 160, depth: 90, at: { x: 112, z: 329, out: 's' } },
  // Lekki Phase 1's estate behind its gate, and two of the city's best-known schools
  { id: 'lekki-phase-1', side: -1, z: -2950, length: 170, depth: 110, at: { x: 2710, z: 301, out: 'n' } },
  { id: 'greensprings-school', side: -1, z: -3240, length: 110, depth: 80, at: { x: 11330, z: 301, out: 'n' } },
  { id: 'chrisland-school', side: 1, z: -3892, length: 140, depth: 80, at: { x: 8480, z: 301, out: 'n' } },
  { id: 'police-command', side: -1, z: -5770, length: 70, depth: 50 },
  { id: 'efcc-office', side: 1, z: -3680, length: 30, depth: 22, at: { x: 190, z: -72.6, out: 'n' } },
  { id: 'ikeja-golf', side: -1, z: -5625, length: 90, depth: 80 },
  { id: 'government-house', side: 1, z: -6300, length: 40, depth: 32 },
  // The places the phone and the map name, each with somewhere to stand (see MorePlaces)
  { id: 'marina-towers', side: 1, z: -250, length: 40, depth: 30 },
  { id: 'freedom-park', side: 1, z: -340, length: 60, depth: 50 },
  { id: 'ivory-rooftop', side: 1, z: -540, length: 30, depth: 24, at: { x: 110, z: 477.6, out: 's' } },
  // VI bureau: dollars and pounds for high-roller spraying (Lagos only)
  { id: 'bureau-fx', side: 1, z: -590, length: 26, depth: 20, at: { x: 150, z: 477.6, out: 's' } },
  { id: 'the-library', side: 1, z: -640, length: 26, depth: 20, at: { x: 120, z: 629.4, out: 'n' } },
  { id: 'i-fitness', side: 1, z: -720, length: 34, depth: 26, at: { x: 449, z: -51.4, out: 's' } },
  { id: 'balogun-market', side: -1, z: -300, length: 70, depth: 40 },
  { id: 'amala-shitta', side: -1, z: -425, length: 32, depth: 26, at: { x: -60, z: -3712, out: 's' } },
  { id: 'viewing-centre', side: -1, z: -485, length: 20, depth: 16 },
  { id: 'polling-unit', side: -1, z: -760, length: 26, depth: 20 },
  // Passport then visa: a short Lagos-only document loop (Alagbon → consular desk)
  { id: 'nis-passport', side: 1, z: -880, length: 32, depth: 24, at: { x: 215, z: -207.6, out: 'n' } },
  { id: 'consular-visa', side: 1, z: -980, length: 28, depth: 22, at: { x: -58, z: 427.6, out: 's' } },
  { id: 'afrika-shrine', side: -1, z: -6420, length: 50, depth: 36 },
  { id: 'lekki-conservation', side: 1, z: -3050, length: 70, depth: 70, at: { x: 6960, z: 331, out: 's' } },
  { id: 'dangote-refinery', side: 1, z: -3500, length: 120, depth: 120, at: { x: 28330, z: 331, out: 's' } },
  { id: 'radio-house', side: 1, z: -6450, length: 30, depth: 22 },
  // Filling stations: on the island before the toll, just off the bridge, and on the mainland
  { id: 'station-island', side: -1, z: -900, length: 44, depth: 30 },
  { id: 'station-bridge', side: 1, z: -2650, length: 44, depth: 30 },
  { id: 'station-mainland', side: -1, z: -3330, length: 44, depth: 30 },
  // And along the road to Epe, so nobody runs dry on it
  { id: 'station-lekki', side: -1, z: -7301, length: 44, depth: 30, at: { x: 3560, z: 301, out: 'n' } },
  { id: 'station-chevron', side: 1, z: -7302, length: 44, depth: 30, at: { x: 7300, z: 331, out: 's' } },
  { id: 'station-ajah', side: -1, z: -7303, length: 44, depth: 30, at: { x: 10900, z: 301, out: 'n' } },
  { id: 'station-awoyaya', side: 1, z: -7304, length: 44, depth: 30, at: { x: 14900, z: 331, out: 's' } },
  { id: 'station-eleko', side: -1, z: -7305, length: 44, depth: 30, at: { x: 20800, z: 301, out: 'n' } },
  { id: 'station-free-zone', side: -1, z: -7306, length: 44, depth: 30, at: { x: 26600, z: 301, out: 'n' } },
  // Ikeja, on Ikorodu Road past the old end of the expressway
  { id: 'computer-village', side: 1, z: -5905, length: 100, depth: 72 },
  { id: 'ikeja-city-mall', side: -1, z: -6158, length: 100, depth: 80 },
  { id: 'allen-lounge', side: 1, z: -5978, length: 30, depth: 24 },
  { id: 'oshodi-interchange', side: -1, z: -4900, length: 90, depth: 50 },
  { id: 'lasuth', side: 1, z: -5790, length: 100, depth: 60 },
  { id: 'ladipo-auto', side: -1, z: -4350, length: 100, depth: 72 },
  { id: 'ikeja-gra', side: 1, z: -5480, length: 60, depth: 40 },
  { id: 'naija-fresh', side: -1, z: -5500, length: 40, depth: 28 },
  { id: 'chop-express', side: -1, z: -5700, length: 40, depth: 42 },
  { id: 'faith-arena', side: -1, z: -6060, length: 90, depth: 70 },
  // Port Health on Airport Road before MMIA — yellow fever card for travel
  { id: 'port-health', side: -1, z: -4975, length: 28, depth: 22 },
  // West of the road, with the airport itself behind it (its apron, aircraft and runway: see Landmarks)
  { id: 'mmia-terminal', side: -1, z: -5085, length: 160, depth: 120 },
  { id: 'station-ikeja', side: -1, z: -6620, length: 44, depth: 30 },
];

/** Where Airport Road leaves Ikorodu Road for the terminal, and the kerb outside the terminal's front door up it */
export const AIRPORT_ROAD_Z = -5047;
export const AIRPORT_KERB_AT = { x: -53, z: AIRPORT_ROAD_Z - 31.2 };

/** Side streets off Ikorodu Road: which side, where they leave it, how far they run, how wide the carriageway is */
export const SIDE_ROADS: Array<{ id: string; name: string; area: string; side: -1 | 1; z: number; length: number; half: number; /** It goes on at its far end, as a street of the west's */ goesOn?: boolean; kept?: Array<{ side: -1 | 1; from: number; to: number; depth: number }> }> = [
  // Surulere's, past the stadium at its corner (`kept`: what stands along it that is not built with the street, by how far along)
  { id: 'western-avenue', name: 'Funsho Williams Avenue', area: 'Surulere', side: -1, z: -3720, length: 230, half: 5, goesOn: true, kept: [{ side: -1, from: 0, to: 84, depth: 50 }, { side: 1, from: 28, to: 62, depth: 30 }] },
  { id: 'allen-avenue', name: 'Allen Avenue', area: 'Ikeja', side: 1, z: -6050, length: 230, half: 5 },
  { id: 'awolowo-way', name: 'Obafemi Awolowo Way', area: 'Ikeja', side: -1, z: -6245, length: 230, half: 5 },
];
/** The pavement either side of a side street */
export const SIDE_WALK = 3;

/** The places along the side streets: which street, which side of it (-1 its north side, 1 toward the island), how far along it, how long and deep */
export const SIDE_PLACES: Array<{ id: string; road: string; side: -1 | 1; at: number; length: number; depth: number }> = [
  { id: 'bisi-salon', road: 'western-avenue', side: 1, at: 76, length: 16, depth: 14 },
  { id: 'allen-salon', road: 'allen-avenue', side: -1, at: 40, length: 16, depth: 14 },
  { id: 'allen-suya', road: 'allen-avenue', side: 1, at: 70, length: 14, depth: 12 },
  { id: 'allen-bank', road: 'allen-avenue', side: -1, at: 120, length: 22, depth: 16 },
  { id: 'awolowo-fashion', road: 'awolowo-way', side: 1, at: 45, length: 18, depth: 14 },
  { id: 'awolowo-pharmacy', road: 'awolowo-way', side: -1, at: 80, length: 14, depth: 12 },
  { id: 'awolowo-school', road: 'awolowo-way', side: 1, at: 130, length: 22, depth: 16 },
];

/** Where a side-street place's front is: the x along the street, the z of its face, and where to stand on the pavement */
export function sideFront(id: string): { x: number; faceZ: number; standZ: number; side: -1 | 1; road: (typeof SIDE_ROADS)[number] } | null {
  const place = SIDE_PLACES.find((p) => p.id === id);
  const road = place && SIDE_ROADS.find((r) => r.id === place.road);
  if (!place || !road) return null;
  return {
    x: road.side * (EXPRESS.half + EXPRESS.walk + place.at),
    faceZ: road.z + place.side * (road.half + SIDE_WALK + 0.5),
    standZ: road.z + place.side * (road.half + SIDE_WALK - 1),
    side: place.side,
    road,
  };
}

/** What stands on the road's own sides, and the ground it takes: the places above, and the mainland's */
export const ALONG_THE_ROAD: Array<{ id: string; side: -1 | 1; z: number; length: number; depth: number }> = [...ROADSIDE.filter((p) => !p.at), ...MAINLAND_GROUNDS];

/** Is this stretch of frontage taken by one of the places, or by the mouth of a side street? */
export function roadsideAt(side: number, z0: number, z1: number): (typeof ALONG_THE_ROAD)[number] | null {
  const place = ALONG_THE_ROAD.find((p) => p.side === side && z1 > p.z - p.length / 2 - 2 && z0 < p.z + p.length / 2 + 2);
  if (place) return place;
  // The mouth of a side street, and the buildings down both sides of it (up to 28 m from its middle)
  const reach = (r: (typeof SIDE_ROADS)[number]) => r.half + SIDE_WALK + 20;
  const road = SIDE_ROADS.find((r) => r.side === side && z1 > r.z - reach(r) && z0 < r.z + reach(r));
  return road ? { id: road.id, side: road.side, z: road.z, length: reach(road) * 2, depth: 0 } : null;
}
/** The airport's land, west of the road: mown inside the fence, rough grass outside it, and nobody's houses on it */
export const AIRPORT_GRASS = { minX: -620, maxX: -12, minZ: -5196, maxZ: -5034 };
