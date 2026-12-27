import * as THREE from 'three';
import { Builder, signBoard } from '../kit/ArchKit';
import { waterMaterial, waterSheet } from '../../graphics/Water';
import { openGround } from '../../materials/OpenGround';
import { seededRandom } from '../../graphics/MeshBaker';
import { markStillGroup } from '../../graphics/StillMatrices';
import type { Rect } from '../plan/CityPlan';
import { addWater } from '../density/StreetLayout';
import { EXPRESS, ROADSIDE } from '../expressway/layout';
import { placeGround } from '../expressway/PlaceFrame';
import { SOUTH_WATER } from '../south/SouthLayout';
import { between, junctionsOf, type GridRoad } from '../plan/GridRoads';
import { Quarter, SIGHT, TILE } from '../quarters/Quarter';
import { growTown, overlaps, streetGround, type StreetLook, type Town } from '../quarters/Grow';
import { plotRect, plotsAlong, type Plot } from '../quarters/Plots';
import { CAUSEWAY, IKOYI_LAND, IKOYI_ROADS } from './IkoyiLayout';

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
const GARDENS = ['alexander', 'gerrard', 'oyinkan', 'queens', 'mekunwen', 'milverton', 'alagbon', 'glover', 'macpherson', 'thompson', 'macdonald', 'ilabere', 'norman-williams'];
const L = IKOYI_LAND;
/** Where the link bridge to Lekki will start */
const LINK = { x: 848, z: -62 };

function plan(): { town: Town; plots: Plot[] } {
  const places = ROADSIDE.filter((p) => p.at).map((p) => placeGround(p));
  const keepOut: Rect[] = [...ROADSIDE.filter((p) => p.at).map((p) => placeGround(p, 4)), ...streetGround(IKOYI_ROADS)];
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
  // Behind them, trees: old rain trees and palms over the walls, as thick as anywhere in Lagos
  for (let x = L.minX + 14; x < L.maxX - 12; x += 13) for (let z = L.minZ + 12; z < L.maxZ - 10; z += 13) {
    const [px, pz] = [x + (rand() - 0.5) * 9, z + (rand() - 0.5) * 9];
    const r = { minX: px - 1, maxX: px + 1, minZ: pz - 1, maxZ: pz + 1 };
    if (rand() < 0.52 && !taken.some((t) => overlaps(t, r, 1.2)) && !town.mouths.some((m) => overlaps(m, r, 0.6))) town.trees.push({ tree: { kind: rand() < 0.28 ? 'palm' : 'almond', x: 0, z: 0, size: 0.9 + rand() * 0.6 }, at: new THREE.Vector3(px, 0, pz) });
  }
  return { town, plots };
}

export class Ikoyi extends Quarter {
  public readonly plots: Plot[];

  constructor() {
    const { town, plots } = plan();
    super('Ikoyi', IKOYI_ROADS, town);
    this.plots = plots;
    this.layLand();
    this.layStreets();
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
    this.group.add(waterSheet(far - shoreX, L.minZ - level + 0.3, (far + shoreX) / 2, y, (L.minZ + level) / 2, 0x2f5a5e));
    this.group.add(waterSheet(far - L.maxX, SOUTH_WATER.minZ - L.minZ, (far + L.maxX) / 2, y, (SOUTH_WATER.minZ + L.minZ) / 2, 0x2f5a5e));
    const drop = -3.2 - y;
    const run = level - EXPRESS.lagoonTo;
    const slope = new THREE.Mesh(new THREE.PlaneGeometry(far - shoreX, Math.hypot(run, drop)).rotateX(-Math.PI / 2 - Math.atan2(drop, run)), waterMaterial(0x2f5a5e));
    slope.position.set((far + shoreX) / 2, y + drop / 2, (level + EXPRESS.lagoonTo) / 2);
    slope.name = 'water';
    this.group.add(slope);
    addWater(shoreX + 0.5, far, EXPRESS.lagoonTo, L.minZ - 0.5);
    addWater(L.maxX + 0.5, far, L.minZ - 0.5, SOUTH_WATER.minZ + 0.7);
  }

  /** Where streets stop: Rewane by the lagoon, the drive, the closes, and Bourdillon until the link bridge to Lekki is open */
  private ends(): void {
    const road = (id: string) => IKOYI_ROADS.find((r) => r.id === id)!;
    this.closeOff(road('rewane'), -605);
    this.closeOff(road('oyinkan'), 809);
    this.closeOff(road('ilabere'), 411);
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
