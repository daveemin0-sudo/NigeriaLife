import * as THREE from 'three';
import { assemble, FAR, placeKit, roomKit, venueKit, type Put } from '../real/RoomKit';
import { hallKit, HALLS } from './HallFittings';
import type { GoodName, Placed } from '../real/Goods';
import { stockShelves } from '../real/Goods';

/**
 * The furniture of the salons, the gym and Balogun Market (shaped in tools/rooms/places.mjs), and of Allen Lounge, the
 * fashion house, the pharmacy and the bank on Allen Avenue (venues.mjs). The plain shapes a place is
 * laid out with say where things stand and what can be walked through or sat on; once the kit is here these take their place.
 */
type Parts = Map<string, THREE.BufferGeometry>;
const HALF = Math.PI / 2;

/** Three or more chairs before their mirrors, hair on the floor round those who cut */
function chairs(at: Array<[x: number, chair: string, vanity: string]>, z: number): Put[] {
  return at.flatMap(([x, chair, vanity]): Put[] => [[chair, x, z], [vanity, x, z - 1.15], ...(chair === 'barberchair' || x < 0 ? [['cuthair', x, z + 0.1, x] as Put] : [])]);
}

function barbers(parts: Parts): THREE.Object3D[] {
  const shelf: Put = ['wallshelf', -6.78, 0.2, HALF, 0, [0.5, 0.86, 0.8]];
  const goods = stockShelves(['spray', 'bleach', 'soap', 'syrup', 'spray', 'butter'], [0.112, 0.43, 0.74, 1.05, 1.36], -0.98, 0.98, 0.4).map(([n, x, y, z, t = 0]): Placed => [n, -6.78 + z, y, 0.2 - x, t + HALF]);
  return [
    assemble(parts, 'barbers', [
      ...chairs([[-4.2, 'barberchair', 'vanity'], [-1.4, 'barberchair', 'vanity'], [1.4, 'barberchair', 'vanity']], -3.6),
      ['bench', -3.25, 3.6, Math.PI, 0, [0.87, 1, 1]], ['bench', -1.15, 3.6, Math.PI, 0, [0.87, 1, 1]], ['papers2', -3.9, 3.6, 0.3, 0.46],
      ['barbercounter', 4.6, 0.4], ['towels', 3.7, 0.62, 0, 1.09, [0.8, 0.8, 0.8]], ['pole', 6.2, 3.2], ['dispenser', 6.5, 1.9, -HALF],
    ]),
    assemble(parts, 'barbers shelf', [shelf], goods),
  ];
}

const salon = (parts: Parts): THREE.Object3D[] => [
  assemble(parts, 'salon', [
    ...chairs([[-5, 'stylechair', 'vanity'], [-2.5, 'stylechair', 'vanity'], [2.5, 'stylechair', 'vanitywhite'], [5, 'stylechair', 'vanitywhite']], -4),
    ['nailtable', -4, 3, 0, 0, [1.15, 1, 1.5]], ['softchair', -4, 2.02], ['softchair', -4, 3.98, Math.PI],
    ['sofa', 1.9, 4.5, Math.PI], ['sofa', 4.15, 4.5, Math.PI],
    ['hooddryer', 7.25, 0.9, -HALF], ['hooddryer', 7.25, -0.3, -HALF], ['washunit', -7.0, -1.9, HALF], ['washunit', -7.0, -0.7, HALF], ['towelshelf', -7.72, 0.55, HALF, 0.9], ['towels', -7.72, 0.55, HALF, 0.9],
    ['telly', 7.84, 3.4, -HALF, 2.1], ['dispenser', 7.6, 2.3, -HALF],
  ]),
  assemble(parts, 'salon hair', [['hairwall', -7.84, 3.1, HALF]]),
];

const gym = (parts: Parts): THREE.Object3D[] => [
  assemble(parts, 'gym', [
    ...[0, 1, 2, 3, 4].map((i): Put => ['treadmill', -8 + i * 2.2, -6]),
    ...[[4, 0], [6.5, 0], [4, 2.5], [6.5, 2.5]].map(([x, z]): Put => ['benchpress', x, z]),
    ...[-1.7, 0, 1.7].map((z): Put => ['spinbike', -8.7, z, -HALF]),
    ['dumbbells', 9.5, 1], ['kettles', 9.6, 5.2], ['mats', -4.6, 1.5], ['gymdesk', -6, 6], ['dispenser', -9.55, 3.4, HALF],
  ]),
  assemble(parts, 'gym racks', [['squatrack', 3.6, -7.2], ['cables', 6.5, -7.9], ['punchbag', 6.6, 6.4, Math.PI]]),
  assemble(parts, 'gym shower', [['shower', 9.05, -4.16]]),
  assemble(parts, 'gym mirror', [['wallmirror', -4, -8.8]]),
];

/** The market's stalls down the hall: where, its cloth, its awning and what is on it */
export const MARKET_STALLS: Array<[x: number, z: number, cloth: string | null, awning: string, goods: string]> = [
  [-11, -8, 'clothblue', 'awningred', 'g_pepper'], [-5, -8, 'clothred', 'awninggreen', 'g_grain'], [1, -8, null, 'awninggold', 'g_yam'], [7, -8, null, 'awningred', 'g_meat'],
  [-11, -1, null, 'awningblue', 'g_fish'], [-5, -1, 'clothgreen', 'awninggold', 'g_spice'], [1, -1, null, 'awninggreen', 'g_oil'], [7, -1, 'clothwax', 'awningblue', 'g_cloth'],
];
/** Those round the edges, each facing into the hall */
export const MARKET_EDGES: Array<[x: number, z: number, facing: 1 | -1, cloth: string | null, awning: string, goods: string]> = [
  [-14.9, -11, 1, 'clothgreen', 'awninggold', 'e_shoes'], [-14.9, -5.2, 1, null, 'awningblue', 'e_plastic'], [-14.9, 0.8, 1, 'clothblue', 'awninggreen', ''],
  [14.4, -11, -1, 'clothwax', 'awningred', 'g_cloth'], [14.4, -5.2, -1, 'clothred', 'awninggold', 'e_gele'], [14.4, 0.8, -1, null, 'awningblue', 'e_pos'],
];
/** Sacks by the grain seller, baskets and headpans set down in the way */
export const MARKET_FLOOR: Array<[x: number, z: number, what: string]> = [
  [-5.95, -7.0, 'sackrice'], [-4.05, -7.02, 'sackgarri'], [-6.5, -7.35, 'sackbeans'], [-3.5, -7.4, 'sackrice'],
  [-12.1, 7, 'baskettomato'], [-11.3, 7.35, 'basketonion'], [-11.9, 7.85, 'basketorange'], [-7.6, 7.1, 'basketorange'], [-6.8, 7.3, 'baskettomato'], [-3.1, 7.2, 'basketonion'], [-9.4, -6.95, 'headpan'], [2.6, -7.0, 'basketorange'],
];
/** Cloth hung in lengths down the bare walls, and the wholesalers' bales under it */
export const MARKET_RAILS: Array<[x: number, z: number, turn: number]> = [
  [-15.72, 5.2, HALF], [-15.72, 9.6, HALF], [15.72, 5.2, -HALF], [15.72, 9.6, -HALF], [-9.6, -12.72, 0], [5.9, -12.72, 0],
];
export const MARKET_HEAPS: Array<[x: number, z: number]> = [[-15.1, 5.2], [-15.1, 9.6], [15.1, 5.2]];
export const MARKET_BALES: Array<[x: number, y: number, z: number]> = [0, 1, 2, 3, 4, 5].map((i) => [1.4 + (i % 2) * 1.1, Math.floor(i / 2) * 0.49, 10.6]);

/** The hall in six pieces, by their middles: each drawn when it is in view, and lightly from across the hall */
const QUARTERS: Array<[x: number, z: number]> = [[-10, -8.5], [-10, -1], [9, -8.5], [9, -1], [-7, 7.5], [7.5, 8]];

function market(parts: Parts): THREE.Object3D[] {
  const all: Put[] = [], over: Put[] = [], stock: Placed[] = [];
  for (const [x, z, cloth, awning, goods] of MARKET_STALLS) {
    all.push(['mtable', x, z], [goods, x, z]);
    if (cloth) all.push([cloth, x, z]);
    over.push([awning, x, z]);
  }
  for (const [x, z, facing, cloth, awning, goods] of MARKET_EDGES) {
    const turn = facing * HALF;
    all.push(['mtable', x, z, turn]);
    if (goods) all.push([goods, x, z, turn]);
    if (cloth) all.push([cloth, x, z, turn]);
    over.push([awning, x, z, turn]);
    if (!goods) {
      // Provisions: tins and packets in rows, stepped up to the back
      const rows: GoodName[][] = [['sardine', 'cubes', 'tomato', 'soap', 'sugar', 'butter'], ['milk', 'tea', 'noodles', 'biscuits', 'tomato', 'spaghetti'], ['cereal', 'oil', 'garri', 'powder', 'cocoa', 'malt']];
      rows.forEach((what, r) => { for (let i = 0; i < 12; i++) stock.push([what[Math.floor(i / 2)], x + facing * (0.38 - r * 0.33), 0.91 + r * 0.03, z - facing * (-1.02 + i * 0.185), turn]); });
    }
  }
  for (const [x, z, turn] of MARKET_RAILS) all.push(['clothrail', x, z, turn]);
  for (const [x, z] of MARKET_HEAPS) for (const [dz, y] of [[-0.55, 0], [0.55, 0], [0.05, 0.49]]) all.push(['bale', x, z + dz, HALF, y]);
  // Cubes and tins among the spices
  for (let i = 0; i < 10; i++) stock.push([(['cubes', 'tomato', 'cubes', 'sardine'] as GoodName[])[i % 4], -5.95 + i * 0.2, 0.91, -1.36, 0]);
  all.push(
    ...MARKET_FLOOR.map(([x, z, what]): Put => [what, x, z, x * 3]), ...MARKET_BALES.map(([x, y, z], i): Put => ['bale', x, z, i % 2 ? 0.05 : -0.04, y]),
    ['pen', 10, 8], ['goatwhite', 9, 7.2, 0.6], ['goatblack', 11.2, 8.4, -1.2], ['goatbrown', 9.6, 9.1, 2.4], ['goatwhite', 11.9, 7.1, 0.2, 0, [0.72, 0.72, 0.72]], ['coop', 4.5, 8],
  );
  const whose = (x: number, z: number) => QUARTERS.reduce((best, [qx, qz], i) => (Math.hypot(x - qx, z - qz) < Math.hypot(x - QUARTERS[best][0], z - QUARTERS[best][1]) ? i : best), 0);
  const far: Parts = new Map([...parts].filter(([name]) => name.startsWith(FAR)).map(([name, g]) => [name.slice(FAR.length), g]));
  const quarters = QUARTERS.map(([x, z], i) => {
    const puts = all.filter((p) => whose(p[1], p[2]) === i).map(([what, px, pz, ...rest]): Put => [what, px - x, pz - z, ...rest]);
    const goods = stock.filter((p) => whose(p[1], p[3]) === i).map(([what, px, y, pz, turn]): Placed => [what, px - x, y, pz - z, turn]);
    const lod = new THREE.LOD();
    lod.name = `market ${i}`;
    lod.position.set(x, 0, z);
    lod.addLevel(assemble(parts, 'near', puts, goods), 0);
    if (far.size) lod.addLevel(assemble(far, 'far', puts, goods), 9.5, 0.06);
    return lod;
  });
  const awnings = assemble(parts, 'market awnings', [...over, ...[-8, 0, 8].map((x): Put => ['bulbs', x, -4.6, 0, 4.4])]);
  // (goes with the ceiling, so that from above the stalls are not hidden under them)
  awnings.name = 'room_overhead';
  return [...quarters, awnings];
}

/** A bar along x, whoever serves at -z: `n` lengths of 2.4 m, each `long` times that, with the wall of bottles at `wall` */
export const barLine = (x: number, z: number, wall: number, n: number, long = 1): { front: Put[]; back: Put[] } => {
  const at = Array.from({ length: n }, (_, i) => x + (i - (n - 1) / 2) * 2.4 * long);
  return { front: at.map((px): Put => ['barfront', px, z, 0, 0, [long, 1, 1]]), back: at.map((px): Put => ['barback', px, wall, 0, 0, [long, 1, 1]]) };
};

/** The lounge's sofas with a table before each: where, and what is on the table */
export const LOUNGE_SOFAS: Array<[x: number, z: number, on: string[]]> = [[-6, 2, ['shisha', 'smallchops']], [-2, 4, ['service']], [2, 4, ['service']], [6, 2, ['shisha']]];
function lounge(parts: Parts): THREE.Object3D[] {
  const { front, back } = barLine(0, -6, -8.84, 3, 1.11);
  return [
    assemble(parts, 'lounge bar', [...front, ['barthings', 2.2, -6, 0, 1.1], ['barthings', -2.4, -6, 0, 1.1], ...[-3.1, -2.0, 2.0, 3.1].map((x): Put => ['barstool', x, -5.1])]),
    assemble(parts, 'lounge bottles', back),
    assemble(parts, 'lounge seats', LOUNGE_SOFAS.flatMap(([x, z, on]): Put[] => [
      ['boothsofa', x, z, Math.PI], ['gloss', x, z - 1.1], ...on.map((what, i): Put => [what, x + (on.length > 1 ? (i ? 0.24 : -0.12) : 0), z - 1.1 + (i ? 0.12 : 0), x, 0.44, on.length > 1 ? 0.85 : 1]),
    ])),
    assemble(parts, 'lounge floor', [['litfloor', 0, -2], ['decks', 7.6, -2, -HALF, 0, [0.8, 1, 1]], ['stack', 8.7, -4.5, -HALF, 0, 0.85], ['stack', 8.7, 0.5, -HALF, 0, 0.85]]),
    assemble(parts, 'lounge lamps', [
      ...[-3, -1, 1, 3].map((x): Put => ['pendant', x, -6, 0, 5]), ['mirrorball', 0, -2, 0, 5], ['neonpink', -9.76, 0, HALF, 3.1, [17, 1, 1]], ['neonpink', 9.76, 0, -HALF, 3.1, [17, 1, 1]], ['neonsign', -9.76, 1.4, HALF, 2.05], ['neonsign', 9.76, 4.4, -HALF, 2.05], ['neonpink', -6.9, -8.76, 0, 3.1, [5.8, 1, 1]], ['neonpink', 6.9, -8.76, 0, 3.1, [5.8, 1, 1]],
      ['truss', 0, -0.2, 0, 4.5, [0.8, 1, 1]], ['truss', 0, -3.8, 0, 4.5, [0.8, 1, 1]], ...[-2.6, 0, 2.6].flatMap((x): Put[] => [['wash', x, -0.2, x, 4.36], ['wash', x, -3.8, x + 2, 4.36]]),
    ]),
  ];
}

const fashion = (parts: Parts): THREE.Object3D[] => [
  assemble(parts, 'cutting room', [
    ['cuttingtable', 0, -3], ['sewing', -5.6, -5.5], ['sewing', -3.6, -5.5], ['ironboard', -5.4, -1.9, 0.12],
    ['styles', 1.9, -6.76, 0, 1.75], ['styles', 8.76, 0.05, -HALF, 2.25],
  ]),
  assemble(parts, 'cloth', [-3, -0.6, 1.8].map((z): Put => ['clothrack', -8.85, z, HALF])),
  assemble(parts, 'finished work', [['formagbada', 4, -5.2], ['formgown', 5.2, -5.2, 0.15], ['formkaftan', 8.0, -3.6, -0.9], ['garments', 8.3, -1.1, HALF], ['garments', 8.3, 1.2, HALF]]),
  assemble(parts, 'fitting', [['threefold', 8.3, 4.2, -HALF], ['sofa', -5.2, 6.35, Math.PI], ['gloss', -5.2, 5.1], ['papers2', -5.3, 5.05, 0.4, 0.44], ['dispenser', 8.6, 6.3, -HALF]]),
];

/** Goods set out along x with their fronts to +z, turned to stand against something at (x, z) */
const turned = (goods: Placed[], x: number, z: number, turn: number): Placed[] =>
  goods.map(([n, gx, y, gz, t = 0]): Placed => [n, x + Math.cos(turn) * gx + Math.sin(turn) * gz, y, z - Math.sin(turn) * gx + Math.cos(turn) * gz, t + turn]);
export const MED_SHELVES = [-5.85, -3.65, -1.45, 0.75];
function pharmacy(parts: Parts): THREE.Object3D[] {
  const boards = [0.84, 1.14, 1.44, 1.74], drugs: GoodName[] = ['amoxin', 'painkiller', 'malaria', 'vitamin', 'syrup', 'gauze', 'painkiller', 'amoxin', 'syrup', 'gloves', 'malaria', 'saline', 'vitamin'];
  const care: GoodName[] = ['soap', 'toothpaste', 'butter', 'spray', 'powder', 'soap', 'vitamin', 'toothpaste', 'bleach', 'tissue'];
  const side = (z: number) => turned(stockShelves(care, boards, -1.06, 1.06, 0.38, 1, 0.27), -6.84, z, HALF);
  return [
    assemble(parts, 'dispensary', MED_SHELVES.map((x): Put => ['medshelf', x, -5.84]), MED_SHELVES.flatMap((x) => turned(stockShelves(drugs, boards, -1.06, 1.06, 0.38, 1, 0.27), x, -5.84, 0))),
    assemble(parts, 'pharmacy counter', [
      ...[-1.25, 1.25].map((x): Put => ['medcounter', x, -3, 0, 0, [1.19, 1.05, 1.3]]), ['computer', -1.5, -3.02, 0, 1.07], ['pens', 1.1, -2.9, 0, 1.07], ['papers', 1.8, -3.1, 0.2, 1.07, [1, 0.5, 1]], ['gelstand', 3.1, -2.5],
    ], stockShelves(drugs, [0.53, 0.785], -2.4, 2.4, -2.74, 1, 0.2)),
    assemble(parts, 'pharmacy shop', [
      ['medshelf', -6.84, -1.5, HALF], ['medshelf', -6.84, 0.75, HALF], ['greencross', 3.3, -5.76, 0, 2.2],
      ['bptable', 4.75, 2], ['officechair', 4, 2], ['scale', 5.9, 3.6, -HALF], ['leaflets', 6.7, 5.1, -HALF], ['seats4', -3.9, 5.3, Math.PI], ['dispenser', 6.6, 1.0, -HALF],
    ], [...side(-1.5), ...side(0.75)]),
    assemble(parts, 'pharmacy fridge', [['chiller', 6.86, -1.4, -HALF, 0, [0.55, 1, 0.85]]], turned(stockShelves(['water', 'malt', 'juice', 'zobo', 'water', 'cola'], [0.17, 0.53, 0.89, 1.25], -1.12, 1.12, 0.46, 1, 0.32), 6.86, -1.4, -HALF)),
  ];
}

/** The branch on Allen Avenue, furnished as the hall on Broad Street is */
const allenBank = (parts: Parts): THREE.Object3D[] => [
  assemble(parts, 'tellers', [['teller', -2, -5]]),
  assemble(parts, 'bank floor', [
    ['padseats', -2, 2.07], ['padseats', -2, 3.7], ['ticket', 2.3, 5.2], ...[0, 1, 2, 3, 4, 5].map((i): Put => ['queue', -4.5 + i, -2.5]), ...[0, 1, 2, 3, 4].map((i): Put => ['belt', -4 + i, -2.5, 0, 0, [0.333, 1, 1]]),
    ...[-9.7, -7, 3.1, 6.1, 9.1].map((x): Put => ['queue', x, -5]), ['belt', -8.35, -5, 0, 0, [0.9, 1, 1]], ['belt', 4.6, -5], ['belt', 7.6, -5],
    ...[-5, -2, 1].flatMap((x): Put[] => [['tellerdesk', x, -7.1], ['computer', x - 0.15, -7.15, Math.PI, 0.78]]),
    ...([[-8.1, 2.2], [6, 3]] as const).flatMap(([x, z]): Put[] => [['desk', x, z], ['computer', x + 0.4, z + 0.05, 0, 0.768], ['papers', x - 0.55, z + 0.05, 0.1, 0.768, [1, 0.6, 1]], ['pens', x - 0.1, z + 0.15, 0, 0.768], ['officechair', x + 0.85, z + 1.2, Math.PI], ['officechair', x + 0.2, z - 0.9]]),
    ['phone', 5.7, 2.85, Math.PI, 0.768], ['cabinet', 9.6, 2.4, -HALF], ['cabinet', 9.6, 2.9, -HALF], ['cabinet', 9.6, 3.4, -HALF], ['sofa', 9.45, 6, -HALF], ['dispenser', 9.6, -1.5, -HALF],
  ]),
  assemble(parts, 'cash machines', [['atm', -7.5, 6.9, Math.PI], ['atm', -6.3, 6.9, Math.PI], ['detector', 0, 6.3, 0, 0, [1.5, 1, 1]]]),
  assemble(parts, 'back wall', [['vault', 7.8, -7.84, 0, 2.0], ...[0, 1, 2].map((i): Put => ['clock', -7.2 + i * 0.8, -7.76, 0, 2.9, 1.15]), ['flag', -8.4, -7.3], ['flag', 4.6, -7.3]]),
];

/** What a place is furnished with once the kit has come, by its key */
export const FITTINGS: Record<string, (parts: Parts, room: THREE.Object3D) => THREE.Object3D[]> = {
  'lagos-barbers': barbers, 'allen-salon': salon, 'bisi-salon': salon, 'i-fitness': gym, 'balogun-market': market,
  'allen-lounge': lounge, 'awolowo-fashion': fashion, 'awolowo-pharmacy': pharmacy, 'allen-bank': allenBank, ...HALLS,
};
/** The file a place's pieces are in */
export const kitOf = (key: string) => (key in HALLS ? hallKit(key) : /^(allen-(lounge|bank)|awolowo-)/.test(key) ? venueKit : key in FITTINGS ? placeKit : roomKit);
