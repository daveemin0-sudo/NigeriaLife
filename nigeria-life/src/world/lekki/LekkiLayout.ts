import { gridWalkRuns, junctionsOf, type GridRoad } from '../plan/GridRoads.ts';
import type { WalkRun } from '../density/CityFabric';

/**
 * Lekki and on to Epe: the expressway east from Victoria Island, between the lagoon and the ocean, and the
 * places along it in the order they really have, at a smaller size: the toll gate, Lekki Phase 1, Ikate, Chevron,
 * Ajah, Sangotedo, Awoyaya, Eleko and, at the far end, the refinery. Kept apart from the drawing, so the city
 * plan, the traffic, the map and the saves can know it without loading any of that. North is -z, east is +x.
 *
 * It is 27 km long: the drawing (Lekki.ts) is made in lengths as the player comes to them, and put away behind.
 */
export const LEKKI = { z: 316, from: 1060, to: 28560, name: 'Lekki-Epe Expressway', half: 11, walk: 4 };
/** The land: its shore on the ocean, and on the lagoon (by the toll gate the lagoon comes up to the road) */
export const LEKKI_SOUTH = 735;
export const LEKKI_NORTH = -290;
export const NARROWS = { to: 1610, north: 286 };
/** The toll gate: Ozumba Mbadiwe comes in as wide as it is, and goes on as the expressway */
export const TOLL_X = 1352;
/** The sand along the ocean: where it begins, and where it goes down into the surf */
export const LEKKI_BEACH = { from: 704, surf: 742 };

/** The drawing's lengths */
export const LENGTH = 275;
export const LENGTHS = Math.round((LEKKI.to - LEKKI.from) / LENGTH);
export const lengthOf = (x: number): number => Math.max(0, Math.min(LENGTHS - 1, Math.floor((x - LEKKI.from) / LENGTH)));
/** The middle of the length a spot is in: where a side street leaves the expressway, so each stands whole in one length */
export const midway = (x: number): number => LEKKI.from + (lengthOf(x) + 0.5) * LENGTH;

/** The bridge over the lagoon from the end of Bourdillon Road, Ikoyi, to Admiralty Way */
export const LINK_BRIDGE = { z: -62, from: 848, to: 1625, shoreWest: 860, shoreEast: NARROWS.to, half: 8, walk: 2.6, pylon: 1235, name: 'Lekki-Ikoyi Link Bridge' };

const STREET = { halfRoad: 4.6, walk: 3, lanes: [2.2] as readonly number[], median: 0, lampEvery: 34, traffic: false };

/** The towns and estates along it, west to east: what the place is called from `from` on */
export const LEKKI_AREAS: Array<{ id: string; name: string; from: number; built: number; estate?: boolean; /** How many of its offices and flats are smart ones (0 to 1) */ smart?: number }> = [
  { id: 'toll', name: 'Lekki Toll Gate', from: 1060, built: 0.6, smart: 0.6 },
  { id: 'phase-1', name: 'Lekki Phase 1', from: 1500, built: 0.75, estate: true, smart: 0.75 },
  { id: 'ikate', name: 'Ikate Elegushi', from: 3700, built: 0.75, smart: 0.45 },
  { id: 'jakande', name: 'Jakande', from: 5050, built: 0.75, smart: 0.15 },
  { id: 'agungi', name: 'Agungi', from: 5900, built: 0.75, smart: 0.35 },
  { id: 'chevron', name: 'Chevron', from: 6600, built: 0.65, estate: true, smart: 0.6 },
  { id: 'ikota', name: 'Ikota', from: 8050, built: 0.6, smart: 0.3 },
  { id: 'vgc', name: 'Victoria Garden City', from: 8760, built: 0.6, estate: true, smart: 0.7 },
  { id: 'ajah', name: 'Ajah', from: 9900, built: 0.85 },
  { id: 'ogombo', name: 'Abraham Adesanya', from: 11300, built: 0.55, estate: true },
  { id: 'sangotedo', name: 'Sangotedo', from: 12600, built: 0.7 },
  { id: 'awoyaya', name: 'Awoyaya', from: 14000, built: 0.65 },
  { id: 'eputu', name: 'Eputu', from: 15500, built: 0.16 },
  { id: 'lakowe', name: 'Lakowe', from: 16400, built: 0.22, estate: true, smart: 0.5 },
  { id: 'bogije', name: 'Bogije', from: 18000, built: 0.5 },
  { id: 'dangote-road', name: 'Ibeju-Lekki', from: 18900, built: 0.07 },
  { id: 'eleko', name: 'Eleko', from: 20000, built: 0.45 },
  { id: 'akodo', name: 'Akodo', from: 21100, built: 0.06 },
  { id: 'free-zone', name: 'Lekki Free Zone', from: 25000, built: 0.22, smart: 0.5 },
  { id: 'refinery', name: 'Dangote Refinery', from: 27900, built: 0 },
];
export const areaAt = (x: number): (typeof LEKKI_AREAS)[number] => LEKKI_AREAS.reduce((best, a) => (x >= a.from ? a : best));

/** Streets off the expressway, and how far north and south of it they go (0: not that way) */
const SIDE: Array<[string, string, number, number, number]> = [
  ['admiralty', 'Admiralty Road', 1890, -62, 0], ['wole-olateju', 'Wole Olateju Crescent', 2160, -62, 0], ['freedom', 'Freedom Way', 2440, -240, 0],
  ['durosinmi-etti', 'Bisola Durosinmi Etti Drive', 2990, -62, 620], ['theophilus-orji', 'Theophilus Orji Street', 3260, -62, 0],
  ['nike-art', 'Nike Art Gallery Road', 3940, 0, 560], ['ikate', 'Ikate Road', 4220, 20, 0], ['elegushi', 'Elegushi Beach Road', 4640, 0, 626],
  ['jakande', 'Jakande Estate Road', 5190, 0, 620], ['osapa', 'Osapa London Road', 5600, 20, 620], ['agungi', 'Agungi Road', 6010, 20, 0], ['igbo-efon', 'Igbo Efon Road', 6420, 20, 600],
  ['chevron-drive', 'Chevron Drive', 6700, -200, 0], ['orchid', 'Orchid Road', 7520, -200, 0], ['ikota', 'Ikota Road', 8200, 0, 600], ['vgc', 'Victoria Garden City Road', 8900, -200, 0], ['vgc-5', 'Road 5, VGC', 9450, -200, 0],
  ['badore', 'Badore Road', 10270, -240, 0], ['ajah-market', 'Ajah Market Road', 10550, 60, 600], ['adesanya', 'Abraham Adesanya Road', 11640, 40, 620], ['ogombo', 'Ogombo Road', 12180, 0, 640],
  ['monastery', 'Monastery Road', 13020, 40, 620], ['awoyaya', 'Awoyaya Market Road', 14660, 40, 600], ['lakowe', 'Lakowe Lakes Road', 17000, 0, 600], ['bogije', 'Bogije Road', 18300, 60, 600],
  ['eleko', 'Eleko Beach Road', 20500, 0, 698], ['free-zone', 'Free Zone Road', 25730, 20, 620],
];
/** Streets that run beside it: where from and to, by what they come to */
const BESIDE: Array<[string, string, number, number, number]> = [
  ['admiralty-way', 'Admiralty Way', -62, 1610, 3260], ['fola-osibo', 'Fola Osibo Road', 130, 1890, 3260], ['ikate-crescent', 'Ikate Crescent', 130, 4220, 4640],
  ['alpha-beach', 'Alpha Beach Road', 520, 5190, 5600], ['osapa-close', 'Osapa Close', 130, 5600, 6420], ['orchid-hotel', 'Orchid Hotel Road', -60, 6700, 7520], ['vgc-avenue', 'VGC Avenue', -60, 8900, 9450],
  ['ajah-old', 'Old Ajah Road', 140, 10270, 10550], ['adesanya-close', 'Lekki Gardens Road', 520, 11640, 12180], ['monastery-close', 'Sangotedo Market Road', 520, 13020, 13300],
];

/** The expressway itself: as wide as Ozumba Mbadiwe up to the toll gate */
const main = (id: string, from: number, to: number): GridRoad => ({
  id: `lekki-epe-${id}`, name: LEKKI.name, axis: 'x', fixed: LEKKI.z, from, to, median: 0.9, lampEvery: 40, traffic: false, goesOn: [true, to < LEKKI.to - 20],
  // (the traffic keeps to the two lanes that come from Victoria Island: the third is for whoever is in a hurry)
  ...(to <= TOLL_X ? { halfRoad: 9, walk: 4, lanes: [2.7, 6.4] } : { halfRoad: LEKKI.half, walk: LEKKI.walk, lanes: [2.7, 6.4, 9.6] }),
});
export const isMain = (r: GridRoad): boolean => r.id.startsWith('lekki-epe-');

/** At the refinery the road ends in tar where cars turn back */
const TURN = 16;
export const LEKKI_TURN = { minX: LEKKI.to - TURN, maxX: LEKKI.to, minZ: LEKKI.z - 15, maxZ: LEKKI.z + 15 };

/** The streets of each length, cut where the next begins */
export const LEKKI_ROADS: GridRoad[][] = Array.from({ length: LENGTHS }, (_, i) => {
  const [a, b] = [LEKKI.from + i * LENGTH, LEKKI.from + (i + 1) * LENGTH];
  // (it takes over from Ozumba Mbadiwe where that ends, a little before the first length)
  const last = i === LENGTHS - 1 ? b - TURN : b;
  const out: GridRoad[] = i === 0 ? [main('0', 1040, b)] : i === lengthOf(TOLL_X) ? [main('toll', a, TOLL_X), main(String(i), TOLL_X, b)] : [main(String(i), a, last)];
  for (const [id, name, x, north, south] of SIDE) if (lengthOf(x) === i) out.push({ id, name, axis: 'z', fixed: midway(x), from: north || LEKKI.z, to: south || LEKKI.z, ...STREET });
  for (const [id, name, z, from, to] of BESIDE) {
    const [lo, hi] = [Math.max(from === NARROWS.to ? from : midway(from), a), Math.min(midway(to), b)];
    // (Admiralty Way is as wide as the bridge that comes into it)
    if (hi - lo > 20) out.push({ id: `${id}-${i}`, name, axis: 'x', fixed: z, from: lo, to: hi, ...STREET, goesOn: [lo === a && midway(from) < a, hi === b && midway(to) > b], ...(id === 'admiralty-way' ? { halfRoad: 7.2, walk: 3.4, lanes: [1.9, 5.3] } : {}) });
  }
  return out;
});
export const LEKKI_LINK: GridRoad = { id: 'link-bridge', name: LINK_BRIDGE.name, axis: 'x', fixed: LINK_BRIDGE.z, from: LINK_BRIDGE.from, to: LINK_BRIDGE.to, halfRoad: LINK_BRIDGE.half, walk: LINK_BRIDGE.walk, lanes: [2.6, 5.6], median: 0, traffic: false, drawn: true, lampEvery: 0 };

/** The streets that come in at a market (see Markets) */
const MARKET_ROADS = ['ikota', 'ajah-market', 'monastery', 'awoyaya', 'bogije', 'eleko'];

/** Where people walk, and how close together: the towns full, the open road nearly empty. Only those near the player are out (see CityPopulation) */
export const LEKKI_WALKS: Array<WalkRun & { every: number }> = LEKKI_ROADS.flatMap((roads) => {
  const built = areaAt((roads[0].from + roads[0].to) / 2).built;
  const main = gridWalkRuns(roads, built > 0.5 ? 17 : built > 0.2 ? 40 : 120, (r) => !isMain(r), true);
  // (thickest of all where there is a market)
  const market = MARKET_ROADS.some((id) => roads.some((r) => r.id === id));
  return [...main, ...gridWalkRuns(roads, market ? 6 : built > 0.5 ? 34 : built > 0.2 ? 60 : 110, isMain, true)].map((r) => ({ ...r, every: r.every ?? 40 }));
});

/** The land's northern shore here */
export const northShore = (x: number): number => (x < NARROWS.to ? NARROWS.north : LEKKI_NORTH);

/** Is this spot in Lekki (or on the bridge to it)? */
export const inLekki = (x: number, z: number): boolean => x > LEKKI.from && z > LEKKI_NORTH - 30 && z < 1500 && (x > NARROWS.to || z > 250);

/** Do the buildings here hang out shop boards? Along the expressway and in the markets */
export function lekkiShops(x: number, z: number): 'shops' | 'quiet' | null {
  if (!inLekki(x, z)) return null;
  const area = areaAt(x);
  return Math.abs(z - LEKKI.z) < 40 ? 'shops' : area.estate ? null : area.built > 0.4 ? 'quiet' : null;
}

/** The junctions along the expressway: where a side street comes in */
export const LEKKI_JUNCTIONS = LEKKI_ROADS.flatMap((roads) => junctionsOf(roads).filter((j) => isMain(j.ew)));

/** The Nike Art Gallery on its own road in Ikate, and the building site on the way into Ajah: the middle of each, and the ground it takes */
export const GALLERY = { x: midway(3940) + 20, z: 420, half: 9, deep: 12 };
export const AJAH_SITE = { x: 10700, z: 346 };
export const LEKKI_SITES = [
  { minX: GALLERY.x - 12.4, maxX: GALLERY.x + GALLERY.half + 3, minZ: GALLERY.z - GALLERY.deep - 4, maxZ: GALLERY.z + GALLERY.deep + 4 },
  { minX: AJAH_SITE.x - 13, maxX: AJAH_SITE.x + 13, minZ: 331, maxZ: AJAH_SITE.z + 16 },
  // The pitches of shops registered in Lekki and in Ajah (life/Kiosks)
  { minX: 2476, maxX: 2484, minZ: 293, maxZ: 301 },
  { minX: 10476, maxX: 10484, minZ: 331, maxZ: 339 },
];
