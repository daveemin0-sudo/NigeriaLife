import * as THREE from 'three';
import { Builder, signBoard } from '../kit/ArchKit';
import { waterMaterial, waterSheet } from '../../graphics/Water';
import { openGround } from '../../materials/OpenGround';
import { seededRandom } from '../../graphics/MeshBaker';
import { markStillGroup } from '../../graphics/StillMatrices';
import type { Rect } from '../plan/CityPlan';
import type { Body } from '../density/CityFabric';
import { LAGOS_PLOTS } from '../../realestate/PlotCatalogue';
import { addWater } from '../density/StreetLayout';
import { EXPRESS, ROADSIDE } from '../expressway/layout';
import { placeGround } from '../expressway/PlaceFrame';
import { SOUTH_WATER } from '../south/SouthLayout';
import { between, junctionsOf, strip, type GridRoad } from '../plan/GridRoads';
import { QUARTER_STYLE, Quarter, SIGHT, TILE, type GroundLaid } from '../quarters/Quarter';
import { growTown, overlaps, streetGround, type StreetLook, type Town } from '../quarters/Grow';
import { gateOf, plotRect, plotsAlong, type Plot } from '../quarters/Plots';
import { CAUSEWAY, GOLF, IKOYI_LAND, IKOYI_ROADS } from './IkoyiLayout';

/**
 * Ikoyi: Awolowo Road with its shops down to Falomo, offices up Alfred Rewane Road, tall flats set back among
 * trees along Bourdillon Road, and behind them the quiet streets of big old plots, each a house behind a wall
 * in a garden. The lagoon round its north and east, with a drive along the shore. (See IkoyiLayout.)
 */
const LOOKS: Record<string, StreetLook> = {
  'awolowo-road': { kinds: [[0.5, 'commercial', 3], [0.9, 'commercial', 5], [1, 'commercial', 7]], back: 1, built: 0.95, gap: 0.8, trees: 40 },
  bourdillon: { kinds: [[0.2, 'commercial', 7], [0.5, 'tower', 9], [0.85, 'tower', 13], [1, 'tower', 18]], back: 9, built: 0.5, gap: 13, trees: 10 },
  rewane: { kinds: [[0.3, 'commercial', 5], [0.75, 'commercial', 7], [1, 'tower', 9]], back: 6.4, built: 0.8, gap: 4, trees: 16 },
};
/** The streets of houses in their own gardens */
const GARDENS = ['alexander', 'gerrard', 'oyinkan', 'queens', 'mekunwen', 'milverton', 'alagbon', 'glover', 'macpherson', 'thompson', 'macdonald', 'ilabere', 'norman-williams', 'lugard', 'parkview', 'cameron', 'keffi', 'cooper', 'ruxton'];
const L = IKOYI_LAND;
/** Where the two gates of Parkview Estate stand */
const PARKVIEW: Rect[] = [276, 686].map((x) => ({ minX: x - 1.5, maxX: x + 1.5, minZ: -503, maxZ: -487 }));
/** The gate of Osborne Foreshore Estate, at the end of Alfred Rewane Road */
const FORESHORE: Rect = { minX: 243, maxX: 278, minZ: -616, maxZ: -590 };
/** Where the link bridge to Lekki will start */
const LINK = { x: 848, z: -62 };
/** The end of Martins Street, and the tar that carries it over into Awolowo Road */
const JOIN: Rect = { minX: 111.8, maxX: 119.1, minZ: -69.2, maxZ: -54.8 };

/** The holes of the golf course: from the tee to the green */
const HOLES: Array<[number, number, number, number]> = [[308, -246, 420, -246], [432, -224, 322, -208], [310, -186, 412, -172], [430, -150, 344, -136]];
/** The clubhouse, its front to Bourdillon Road */
const CLUB: [number, number] = [386, -108];
function golfTrees(rand: () => number): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  const clear = (x: number, z: number, far: number) => HOLES.every(([x0, z0, x1, z1]) => {
    const t = Math.max(0, Math.min(1, ((x - x0) * (x1 - x0) + (z - z0) * (z1 - z0)) / ((x1 - x0) ** 2 + (z1 - z0) ** 2)));
    return Math.hypot(x - x0 - (x1 - x0) * t, z - z0 - (z1 - z0) * t) > far;
  });
  for (let x = GOLF.minX + 3; x < GOLF.maxX; x += 9) for (let z = GOLF.minZ + 3; z < GOLF.maxZ - 26; z += 8) {
    const [px, pz] = [x + (rand() - 0.5) * 5, z + (rand() - 0.5) * 4];
    if (clear(px, pz, 14.5) && rand() < 0.8) out.push([px, pz]);
  }
  return out;
}

function plan(): { town: Town; plots: Plot[]; yards: Rect[] } {
  const places = ROADSIDE.filter((p) => p.at).map((p) => placeGround(p));
  const keepOut: Rect[] = [...ROADSIDE.filter((p) => p.at).map((p) => placeGround(p, 4)), ...streetGround(IKOYI_ROADS), GOLF, FORESHORE, ...PARKVIEW];
  const town = growTown({
    seed: 1914,
    roads: IKOYI_ROADS,
    looks: LOOKS,
    keepOut,
    noTrees: places,
    onLand: (r) => r.minX > L.minX + 1 && r.maxX < L.maxX - 6 && r.minZ > L.minZ + 6 && r.maxZ < L.maxZ - 5,
    // West of Rewane, where Ikoyi runs into Lagos Island: older streets of flats back to back
    rows: { x0: 168, x1: 236, z0: -606, z1: -78, built: 0.86, trees: 0.7, kinds: [[0.3, 'tenement', 2], [0.65, 'tenement', 3], [0.85, 'commercial', 3], [1, 'tenement', 4]] },
  });
  const rand = seededRandom(1919);
  const taken: Rect[] = [...keepOut, ...town.bodies, ...town.paved];
  const plots: Plot[] = [];
  const free = (r: Rect) => r.minX > L.minX + 2 && r.maxX < L.maxX - 5 && r.minZ > L.minZ + 5 && r.maxZ < L.maxZ - 4 && !taken.some((t) => overlaps(t, r, 0.1));
  const water = (x: number, z: number) => x > L.maxX || z < L.minZ || z > L.maxZ;
  const settle = (list: Plot[]) => {
    for (const p of list) taken.push(plotRect(p, -p.width / 2, p.width / 2, 0, p.depth));
    plots.push(...list);
  };
  const junctions = junctionsOf(IKOYI_ROADS);
  const down = (road: GridRoad, side: 1 | -1, off: number) => {
    for (const [a, b] of between(road, junctions, 4, side)) settle(plotsAlong({
      from: a, to: b, rand, last: { design: -1 }, free, water,
      at: (u) => (road.axis === 'z' ? { x: road.fixed + side * off, z: u } : { x: u, z: road.fixed + side * off }),
      yaw: road.axis === 'z' ? (-side * Math.PI) / 2 : side > 0 ? Math.PI : 0,
    }));
  };
  for (const id of GARDENS) {
    const road = IKOYI_ROADS.find((r) => r.id === id)!;
    for (const side of [-1, 1] as const) down(road, side, road.halfRoad + road.walk + 0.3);
  }
  // The golf course: trees in lines between the fairways and round the edge, none on them
  for (const [x, z] of golfTrees(rand)) town.trees.push({ tree: { kind: rand() < 0.3 ? 'palm' : 'almond', x: 0, z: 0, size: 0.85 + rand() * 0.5 }, at: new THREE.Vector3(x, 0, z) });
  // Behind them, trees: old rain trees and palms over the walls, as thick as anywhere in Lagos
  for (let x = L.minX + 14; x < L.maxX - 12; x += 13) for (let z = L.minZ + 12; z < L.maxZ - 10; z += 13) {
    const [px, pz] = [x + (rand() - 0.5) * 9, z + (rand() - 0.5) * 9];
    const r = { minX: px - 1, maxX: px + 1, minZ: pz - 1, maxZ: pz + 1 };
    if (rand() < 0.52 && !taken.some((t) => overlaps(t, r, 1.2)) && !town.mouths.some((m) => overlaps(m, r, 0.6))) town.trees.push({ tree: { kind: rand() < 0.28 ? 'palm' : 'almond', x: 0, z: 0, size: 0.9 + rand() * 0.6 }, at: new THREE.Vector3(px, 0, pz) });
  }
  return { town, plots, yards: obalende(town, taken) };
}

/**
 * Obalende: the ground between the last houses of Lagos Island and the first of Ikoyi, which lay bare from the lagoon
 * to the creek. Shops along Awolowo Road, behind them rows of old flats back to back, on the lines of the rows east of
 * them, their lanes carried on to these. Stood last, and with its own luck, so nothing else moves for it. Returns its yards.
 */
function obalende(town: Town, taken: Rect[]): Rect[] {
  const rand = seededRandom(1914 + 62);
  const [west, east] = [134, 167];
  const yards: Rect[] = [];
  const kinds: Array<[number, Body['kind'], number]> = [[0.28, 'tenement', 2], [0.62, 'tenement', 3], [0.8, 'tenement', 4], [0.93, 'commercial', 3], [1, 'commercial', 5]];
  const yard = (z0: number, z1: number) => {
    for (let x = west; x < east - 1; x += 11) yards.push({ minX: x, maxX: x + 11, minZ: z0, maxZ: z1 });
  };
  const free = (r: Rect) => !taken.some((t) => overlaps(t, r, 0.6)) && !LAGOS_PLOTS.some((l) => overlaps(l.rect, r, 1));
  const tree = (x: number, z: number, palm: boolean, size: number) => town.trees.push({ tree: { kind: palm ? 'palm' : 'almond', x: 0, z: 0, size }, at: new THREE.Vector3(x, 0, z) });
  /** Two buildings and the gap between them. `shops`: which two, else as luck has it (never the same twice) */
  const row = (z: number, faces: 1 | -1, shops?: typeof kinds) => {
    let last = '';
    for (let x = 136.6, k = 0; x < 154; k++) {
      const wide = 11.4 + rand() * 1.8;
      const r = { minX: x, maxX: x + wide, minZ: z, maxZ: z + 11.6 + rand() * 0.8 };
      let i = kinds.findIndex(([p], j) => rand() < p && `${kinds[j][1]}${kinds[j][2]}` !== last);
      if (i < 0) i = 1;
      const [, kind, floors] = shops?.[k] ?? kinds[i];
      last = `${kind}${floors}`;
      if ((shops || rand() < 0.9) && free(r)) {
        taken.push(r);
        town.bodies.push({ kind, floors, height: floors * (kind === 'commercial' ? 3.4 : 3.2), ...r, front: { dx: 0, dz: faces } });
      } else tree(x + 6, z + 6, rand() < 0.3, 0.95 + rand() * 0.4);
      x += wide + 1.2;
    }
  };
  /** A lane, a car or two left beside it, a tree at its edge */
  const lane = (z: number) => {
    for (let x = west; x < east; x += 8) town.lanes.push({ minX: x, maxX: Math.min(x + 8, 168), minZ: z, maxZ: z + 5 });
    for (let x = 139; x < 164; x += 6.5) {
      if (rand() < 0.4) town.yards.push({ x, z: z - 1.2, yaw: rand() < 0.5 ? Math.PI / 2 : -Math.PI / 2 });
      else if (rand() < 0.3) tree(x, z + 6.3, rand() < 0.35, 0.7 + rand() * 0.35);
    }
  };
  for (const [z0, z1] of [[-606, -88], [-33.5, 151]]) {
    let from = z0 - 4;
    for (let k = 0, z = z0; z + 12.4 < z1; z += k % 2 ? 26 : 16.5, k++) {
      row(z, k % 2 ? 1 : -1);
      if (k % 2 && z + 22 < z1) {
        lane(z + 17);
        yard(from, z + 17);
        from = z + 22;
      }
    }
    yard(from, z1 - 1);
  }
  row(-85.8, 1, [[1, 'commercial', 5], [1, 'tenement', 4]]);
  row(-50.4, -1, [[1, 'tenement', 4], [1, 'commercial', 3]]);
  // Shade on the open corner beside them
  for (const [x, z] of [[131, -80], [126, -90]]) tree(x, z, false, 1.1);
  // Coconut palms and shade trees along the creek, from the one bridge to the other
  for (let x = 24; x < 242; x += 8 + rand() * 6) {
    const z = 150.5 + rand() * 6;
    if (x < west - 2 || free({ minX: x - 1, maxX: x + 1, minZ: z - 1, maxZ: z + 1 })) tree(x, z, rand() < 0.7, 0.8 + rand() * 0.4);
  }
  yard(-88, -72.6);
  yard(-51.4, -37.5);
  // No tree of the pavement's grows through a wall
  town.trees = town.trees.filter(({ at }) => !(at.x > west - 2 && at.x < east + 2) || !town.bodies.some((b) => at.x > b.minX - 0.7 && at.x < b.maxX + 0.7 && at.z > b.minZ - 0.7 && at.z < b.maxZ + 0.7));
  return yards;
}

let planned: ReturnType<typeof plan> | null = null;
const thePlan = () => (planned ??= plan());

/** Cars left half up on the kerbs of the quiet streets, for the traffic to draw with its own: visitors, drivers waiting. Never before a gate, by a lamp or at a corner */
export function ikoyiParking(): Array<{ x: number; z: number; yaw: number; lift: number; roll: number }> {
  const out: Array<{ x: number; z: number; yaw: number; lift: number; roll: number }> = [];
  const rand = seededRandom(1960);
  const gates = thePlan().plots.map(gateOf);
  const junctions = junctionsOf(IKOYI_ROADS);
  const top = QUARTER_STYLE.top;
  for (const road of IKOYI_ROADS) {
    if (!GARDENS.includes(road.id) || road.traffic !== false || road.halfRoad < 4) continue;
    for (const side of [-1, 1] as const) for (const [a, b] of between(road, junctions, 0, side)) for (let u = a + 13; u < b - 13; u += 6.4 + rand() * 9) {
      const lamp = (((u - a - (road.lampEvery ?? 34) / 2) % (road.lampEvery ?? 34)) + (road.lampEvery ?? 34)) % (road.lampEvery ?? 34);
      const across = road.fixed + side * (road.halfRoad - 0.15);
      const [x, z] = road.axis === 'z' ? [across, u] : [u, across];
      if (rand() < 0.5 || Math.min(lamp, (road.lampEvery ?? 34) - lamp) < 3.2 || gates.some(([gx, gz]) => Math.hypot(gx - x, gz - z) < 6.4)) continue;
      // Facing the way the traffic on that side goes, its kerb wheels up
      const yaw = road.axis === 'z' ? (side > 0 ? Math.PI : 0) : side > 0 ? Math.PI / 2 : -Math.PI / 2;
      const kerb = road.axis === 'x' ? side * -Math.sin(yaw) : side * Math.cos(yaw);
      out.push({ x, z, yaw, lift: top / 2, roll: Math.sign(kerb) * Math.atan2(top, 1.72) });
    }
  }
  return out;
}

export class Ikoyi extends Quarter {
  public readonly plots: Plot[];

  constructor() {
    const { town, plots } = thePlan();
    super('Ikoyi', IKOYI_ROADS, town);
    this.plots = plots;
    this.layLand();
    this.layStreets([JOIN]);
    this.golf();
    this.gardens(plots, () => 'a house in Ikoyi', 2020);
    this.stand();
    this.ends();
    markStillGroup(this.group);
  }

  protected near(x: number, z: number): boolean {
    return x > L.minX - SIGHT + 80 && z < L.maxZ + SIGHT && z > -1120 - SIGHT;
  }

  private layLand(): void {
    // (from under the edge of the island's own ground, and a hair over the open ground beside the long road, which reaches in under it)
    for (const [x0, x1, kind] of [[159, 238, 'town'], [238, L.maxX, 'lawn']] as const) {
      const land = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, L.maxZ - L.minZ, Math.ceil((x1 - x0) / 29), 28).rotateX(-Math.PI / 2), openGround(kind));
      land.position.set((x0 + x1) / 2, -0.03, (L.minZ + L.maxZ) / 2);
      land.name = 'ikoyi';
      land.receiveShadow = true;
      land.userData.surface = true;
      this.group.add(land);
    }
    // The quay along the lagoon in the north and the creek's mouth in the east, a rail on it
    const y = SOUTH_WATER.y;
    const wall = (minX: number, maxX: number, minZ: number, maxZ: number, owner = 'Ikoyi waterside') => {
      const [w, d] = [maxX - minX, maxZ - minZ];
      for (let u = 0; u < Math.max(w, d); u += TILE) {
        const long = Math.min(TILE, Math.max(w, d) - u);
        const [cx, cz] = w > d ? [minX + u + long / 2, (minZ + maxZ) / 2] : [(minX + maxX) / 2, minZ + u + long / 2];
        const b = new Builder();
        b.box(0x9a958a, w > d ? long : w, 3.2, w > d ? d : long, cx, y - 2.2, cz, { solid: false });
        for (const h of [0.5, 0.92]) b.box(0xe5e7eb, w > d ? long : 0.06, 0.06, w > d ? 0.06 : long, cx, h, cz, { solid: false });
        for (let k = 0; k < long; k += 4) b.box(0xe5e7eb, 0.09, 1, 0.09, w > d ? minX + u + k : cx, 0, w > d ? cz : minZ + u + k, { solid: false });
        this.put(cx, cz, b.build('quay'));
      }
      this.solid(owner, minX, maxX, minZ, maxZ, 1);
    };
    wall(L.minX + 96, CAUSEWAY.minX, L.minZ - 0.5, L.minZ + 0.5);
    wall(CAUSEWAY.maxX, L.maxX, L.minZ - 0.5, L.minZ + 0.5);
    wall(L.maxX - 0.5, L.maxX + 0.5, L.minZ, L.maxZ);
    // The shore of the mainland road's own ground, from Ikoyi up to the lagoon
    const shoreX = 260;
    wall(shoreX - 0.5, shoreX + 0.5, EXPRESS.lagoonTo, L.minZ, 'Lagoon shore');
    // The lagoon: level round Ikoyi and Banana Island, then down to where it lies under Third Mainland Bridge
    const far = SOUTH_WATER.maxX + 60;
    const level = -1150;
    this.group.add(waterSheet(far - shoreX, L.minZ - level + 0.3, (far + shoreX) / 2, y, (L.minZ + level) / 2, 0x34544c));
    this.group.add(waterSheet(far - L.maxX, SOUTH_WATER.minZ - L.minZ, (far + L.maxX) / 2, y, (SOUTH_WATER.minZ + L.minZ) / 2, 0x34544c));
    const drop = -3.2 - y;
    const run = level - EXPRESS.lagoonTo;
    const slope = new THREE.Mesh(new THREE.PlaneGeometry(far - shoreX, Math.hypot(run, drop)).rotateX(-Math.PI / 2 - Math.atan2(drop, run)), waterMaterial(0x34544c));
    slope.position.set((far + shoreX) / 2, y + drop / 2, (level + EXPRESS.lagoonTo) / 2);
    slope.name = 'water';
    this.group.add(slope);
    addWater(shoreX + 0.5, far, EXPRESS.lagoonTo, L.minZ - 0.5);
    addWater(L.maxX + 0.5, far, L.minZ - 0.5, SOUTH_WATER.minZ + 0.7);
  }

  /** The Ikoyi Club: fairways, greens with their flags, sand, and the club's board on Bourdillon Road */
  private golf(): void {
    const b = new Builder();
    const oval = (hex: number, x: number, z: number, rx: number, rz: number, y: number) => {
      const g = new THREE.CircleGeometry(1, 30).rotateX(-Math.PI / 2);
      g.scale(rx, 1, rz);
      b.shape(hex, g, x, y, z, { solid: false });
    };
    HOLES.forEach(([x0, z0, x1, z1], i) => {
      const steps = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 9);
      for (let k = 0; k <= steps; k++) oval(0x5f9440, x0 + ((x1 - x0) * k) / steps, z0 + ((z1 - z0) * k) / steps, 11 + (k % 3), 11 + ((k + 1) % 3), 0.004 + (k % 2) * 0.002);
      oval(0x74b04c, x1, z1, 8, 6.5, 0.012);
      for (const [dx, dz] of [[-10, 3], [8, -8]]) oval(0xe3d3a4, x1 + dx, z1 + dz, 3.6, 2.4, 0.016);
      b.ground(0x74b04c, 5, 5, x0, 0.014, z0);
      b.cylinder(0xf8fafc, 0.03, 2.3, x1 + 1, 0, z1, { sides: 6, solid: false }).box([0xdc2626, 0xfacc15, 0x1d4ed8][i % 3], 0.6, 0.4, 0.03, x1 + 1.3, 1.85, z1, { solid: false });
    });
    // The clubhouse: long and low, white under a red roof, a verandah to the course
    const [cx, cz] = CLUB;
    b.box(0xf6f3ea, 34, 4, 11, cx, 0, cz, { solid: false }).box(0x8f3b2c, 36.4, 0.35, 15, cx, 4, cz - 1, { solid: false }).box(0xa34634, 28, 1.3, 8, cx, 4.35, cz, { solid: false });
    for (let x = -16; x <= 16; x += 4) b.box(0xffffff, 0.28, 4, 0.28, cx + x, 0, cz - 8, { solid: false });
    for (let x = -14; x <= 14; x += 4) for (const z of [cz - 5.53, cz + 5.53]) b.box(0x86a9bd, 2, 2.1, 0.08, cx + x, 0.9, z, { solid: false, pane: true });
    b.ground(0xb7ae9f, 36, 4, cx, 0.02, cz - 7.4).ground(0xaaa193, 36, 7, cx, 0.02, cz + 9.4);
    this.solid('Ikoyi Club', cx - 17, cx + 17, cz - 5.5, cz + 5.5, 5.6, true);
    this.put(cx, cz, b.build('golf course', { kept: true }));
    const sign = signBoard(['IKOYI CLUB 1938', 'Members only'], 7, 1.7, '#14532d', '#fef9c3');
    sign.position.set(cx, 5.2, cz + 7.6);
    this.put(cx, cz, sign);
  }

  /** An arch over a street, with a name on it on both sides */
  private arch(road: GridRoad, at: number, name: string, back: string): void {
    const b = new Builder();
    const reach = road.halfRoad + road.walk + 0.6;
    const along = road.axis === 'z';
    for (const s of [-1, 1]) {
      const p = strip(road, at, at, s * reach, s * reach);
      b.box(0xf4f2ec, 0.9, 5.6, 0.9, p.minX, 0, p.minZ, { solid: false }).box(0x4a4d52, 1.1, 0.25, 1.1, p.minX, 5.6, p.minZ, { solid: false });
      this.solid(`Gate of ${name}`, p.minX - 0.45, p.minX + 0.45, p.minZ - 0.45, p.minZ + 0.45, 5.8);
    }
    const [x, z] = along ? [road.fixed, at] : [at, road.fixed];
    b.box(0xf4f2ec, along ? reach * 2 : 0.7, 1.3, along ? 0.7 : reach * 2, x, 5.1, z, { solid: false });
    this.put(x, z, b.build('estate gate'));
    for (const s of [1, -1]) {
      const sign = signBoard([s > 0 ? name.toUpperCase() : back], reach * 1.7, 0.95, '#f4f2ec', '#14532d');
      sign.position.set(x + (along ? 0 : s * 0.37), 5.75, z + (along ? s * 0.37 : 0));
      sign.rotation.y = along ? (s > 0 ? 0 : Math.PI) : (s * Math.PI) / 2;
      this.put(x, z, sign);
    }
  }

  protected override alsoLaid(at: (r: Rect) => GroundLaid): void {
    at(JOIN).road.push(JOIN);
    for (const r of thePlan().yards) at(r).yard.push(r);
  }

  /** Where streets stop: Rewane by the lagoon, the drive, the closes, and Bourdillon until the link bridge to Lekki is open */
  private ends(): void {
    const road = (id: string) => IKOYI_ROADS.find((r) => r.id === id)!;
    this.arch(road('rewane'), -597, 'Osborne Foreshore Estate', 'ALFRED REWANE ROAD');
    this.closeOff(road('rewane'), -605);
    this.arch(road('parkview'), 686, 'Parkview Estate', 'ALEXANDER AVENUE');
    this.arch(road('parkview'), 276, 'Osborne Road · Banana Island', 'PARKVIEW ESTATE');
    this.closeOff(road('oyinkan'), 809);
    this.closeOff(road('ilabere'), 331);
    this.closeOff(road('ilabere'), 769);
    this.closeOff(road('norman-williams'), 121);
    this.closeOff(road('alagbon'), 179);
    this.closeOff(road('bourdillon'), LINK.x + 1, 14);
    const e = new Builder();
    for (const z of [LINK.z - 4, LINK.z + 4]) e.box(0x57534e, 0.2, 4.2, 0.2, LINK.x + 2.4, 0, z, { solid: true });
    this.put(LINK.x, LINK.z, e.build('road end'));
    const board = signBoard(['LEKKI-IKOYI LINK BRIDGE', 'Opening soon: turn back here'], 9.4, 2.1, '#166534');
    board.position.set(LINK.x + 2.25, 3.4, LINK.z);
    board.rotation.y = -Math.PI / 2;
    this.put(LINK.x, LINK.z, board);
  }
}
