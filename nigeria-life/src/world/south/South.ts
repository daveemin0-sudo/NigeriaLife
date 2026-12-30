import * as THREE from 'three';
import { Builder, signBoard } from '../kit/ArchKit';
import { surf as breakers, waterSheet } from '../../graphics/Water';
import { openGround } from '../../materials/OpenGround';
import { markStillGroup } from '../../graphics/StillMatrices';
import type { Rect } from '../plan/CityPlan';
import type { Body } from '../density/CityFabric';
import { MAIN_ROAD, addWater, addWayOverWater } from '../density/StreetLayout';
import { lampHalos, type LampSpot } from '../street/NightGlow';
import { Quarter, SIGHT, type GroundLaid } from '../quarters/Quarter';
import { BRIDGE_OUTER, INFILL, southTown } from './SouthTown';
import { seededRandom } from '../../graphics/MeshBaker';
import { FALOMO_BRIDGE, IKOYI_LAND } from '../ikoyi/IkoyiLayout';
import { CREEK_BRIDGE, SOUTH_BEACH, SOUTH_LAND, SOUTH_ROADS, SOUTH_WATER } from './SouthLayout';

/**
 * South of Broad Street: Independence Bridge over Five Cowries Creek, the streets of Victoria Island
 * (Ozumba Mbadiwe Avenue along the creek), and Eko Atlantic behind its sea wall. The places people
 * know stand on them from expressway/Roadside and landmarks; the buildings between are the city's
 * own models (see SouthTown). Drawn a square at a time, and not at all from the island's north.
 */

/** Where Ozumba Mbadiwe's traffic turns back: by the harbour, and at its east end until the road to Lekki is open */
const TURNS: Rect[] = [{ minX: -120, maxX: -108, minZ: 303, maxZ: 329 }, { minX: 1040, maxX: 1058, minZ: 303, maxZ: 329 }];

export class South extends Quarter {
  constructor() {
    super('Victoria Island', SOUTH_ROADS, southTown());
    this.layLand();
    this.layStreets(TURNS);
    this.endStreets();
    // Broad Street carried on over the creek, and Akin Adesola Street to Falomo
    this.raiseBridge({
      ...CREEK_BRIDGE, x: 0, landWalk: MAIN_ROAD.halfRoad + MAIN_ROAD.walk, divide: 3.4,
      signs: [[142, -1, ['VICTORIA ISLAND', 'Ozumba Mbadiwe · Eko Atlantic · Lekki']], [299.5, 1, ['LAGOS ISLAND', 'Broad Street · Third Mainland Bridge · Ikeja']]],
    });
    this.raiseBridge({
      ...FALOMO_BRIDGE, landWalk: 11.4, divide: 4.25,
      signs: [[139, -1, ['VICTORIA ISLAND', 'Akin Adesola · Ozumba Mbadiwe · Quilox']], [298, 1, ['IKOYI', 'Awolowo Road · Bourdillon · Banana Island']]],
    });
    this.stand((h) => (h.maxZ < CREEK_BRIDGE.from ? 'Building on Broad Street' : 'Building on Victoria Island'));
    markStillGroup(this.group);
  }

  public override bodies(): Body[] {
    return [...super.bodies(), ...INFILL];
  }

  protected near(_x: number, z: number): boolean {
    return z > INFILL[1].minZ - SIGHT;
  }

  /** The land with its quays, the beach, the sea wall of Eko Atlantic, and the water round it all */
  private layLand(): void {
    const b = new Builder();
    const [vi, eko] = SOUTH_LAND;
    const y = SOUTH_WATER.y;
    for (const l of SOUTH_LAND) {
      const land = new THREE.Mesh(new THREE.PlaneGeometry(l.maxX - l.minX, l.maxZ - l.minZ).rotateX(-Math.PI / 2), openGround(l.id === 'eko_atlantic' ? 'sand' : 'town'));
      land.position.set((l.minX + l.maxX) / 2, -0.04, (l.minZ + l.maxZ) / 2);
      land.name = l.id;
      land.receiveShadow = true;
      land.userData.surface = true;
      this.group.add(land);
    }
    const wall = (minX: number, maxX: number, minZ: number, maxZ: number, owner: string) => {
      b.box(0x9a958a, maxX - minX, 1.7, maxZ - minZ, (minX + maxX) / 2, y - 0.6, (minZ + maxZ) / 2, { solid: false });
      this.solid(owner, minX, maxX, minZ, maxZ, 1);
    };
    // The island's own quay on the creek, either side of the bridge, and Victoria Island's
    const [n, s] = [CREEK_BRIDGE.shoreNorth, CREEK_BRIDGE.shoreSouth];
    const falomo = FALOMO_BRIDGE.half + FALOMO_BRIDGE.walk;
    const west = FALOMO_BRIDGE.x - falomo;
    const east = FALOMO_BRIDGE.x + falomo;
    for (const [a, c] of [[SOUTH_WATER.minX, -BRIDGE_OUTER], [BRIDGE_OUTER, west], [east, IKOYI_LAND.maxX]]) wall(a, c, n - 0.3, n + 0.7, 'Creek side');
    for (const [a, c] of [[vi.minX, -BRIDGE_OUTER], [BRIDGE_OUTER, west], [east, vi.maxX]]) {
      wall(a, c, s - 0.5, s + 0.5, 'Creek side');
      // A rail along the walk by the water
      b.box(0xe5e7eb, c - a, 0.07, 0.07, (a + c) / 2, 0.95, s + 0.9, { solid: false }).box(0xe5e7eb, c - a, 0.05, 0.05, (a + c) / 2, 0.55, s + 0.9, { solid: false });
      for (let x = a + 1; x < c; x += 4) b.box(0xe5e7eb, 0.09, 1, 0.09, x, 0, s + 0.9, { solid: false });
    }
    wall(vi.minX - 0.5, vi.minX + 0.5, s, vi.maxZ, 'Sea wall');
    wall(vi.maxX - 0.5, vi.maxX + 0.5, s, SOUTH_BEACH.maxZ + 1, 'Sea wall');
    wall(vi.minX, eko.minX, vi.maxZ - 0.5, vi.maxZ + 0.5, 'Sea wall');
    // The walk along the creek: grass and a path of slabs behind the rail
    const [w0, w1] = [BRIDGE_OUTER + 1, vi.maxX - 20];
    for (const [a, c] of [[w0, west], [east, w1]]) b.ground(0x55773a, c - a, 9, (a + c) / 2, -0.015, s + 8.4).ground(0xb7ae9f, c - a, 2.4, (a + c) / 2, 0.002, s + 2.4);
    // The ocean beach, from Eko Atlantic's side to the east
    const beach = (z0: number, z1: number, y0: number, y1: number) => {
      const sheet = new THREE.PlaneGeometry(vi.maxX - eko.maxX, Math.hypot(z1 - z0, y1 - y0), 24, 1).rotateX(-Math.PI / 2 + Math.atan2(y0 - y1, z1 - z0));
      const sand = new THREE.Mesh(sheet, openGround('sand'));
      sand.position.set((eko.maxX + vi.maxX) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
      sand.name = 'the beach';
      sand.receiveShadow = true;
      sand.userData.surface = true;
      this.group.add(sand);
    };
    const surf = SOUTH_BEACH.maxZ;
    beach(SOUTH_BEACH.minZ, surf, 0, 0);
    beach(surf, surf + 11, 0, -1.7);
    // (the waves that break on it, over the last of the slope)
    this.group.add(breakers(eko.maxX, vi.maxX, surf, 0, surf + (11 * -y) / 1.7, y));
    this.solid('The surf', eko.maxX, vi.maxX, surf + 0.4, surf + 1, 1);
    this.dressBeach();
    // The Great Wall of Lagos: rock and concrete blocks heaped along Eko Atlantic's three sea sides, a walk behind it
    for (const [x0, z0, x1, z1] of [[eko.minX, vi.maxZ, eko.minX, eko.maxZ], [eko.minX, eko.maxZ, eko.maxX, eko.maxZ], [eko.maxX, vi.maxZ, eko.maxX, eko.maxZ]]) {
      const long = Math.hypot(x1 - x0, z1 - z0);
      const [ux, uz] = [(x1 - x0) / long, (z1 - z0) / long];
      for (let d = 0, k = 0; d < long; d += 3.1, k++) for (const row of [0, 1]) {
        const size = 1.9 + ((k * 7 + row * 3) % 5) * 0.16;
        const off = row * 2 - 0.4;
        const outX = x0 === x1 ? Math.sign(x0 - (eko.minX + eko.maxX) / 2) * off : 0;
        const outZ = z0 === z1 ? off : 0;
        b.box([0x8f8b82, 0xa29d93, 0x7f7b73][(k + row) % 3], size * 1.3, size, size * 1.2, x0 + ux * d + outX, row ? -1.6 : -0.9, z0 + uz * d + outZ, { yaw: ((k * 37) % 17) / 6, solid: false });
      }
      this.solid('Great Wall of Lagos', Math.min(x0, x1) - 1, Math.max(x0, x1) + 1, Math.min(z0, z1) - 1, Math.max(z0, z1) + 1, 1.2);
    }
    const built = b.build('shores');
    this.group.add(built);
    // Five Cowries Creek from the harbour east, and the Atlantic (drawn on under the edge of the harbour's own water)
    const W = SOUTH_WATER;
    this.group.add(waterSheet(W.maxX - W.minX + 60, W.maxZ - W.minZ, (W.minX - 60 + W.maxX) / 2, y, (W.minZ + W.maxZ) / 2, 0x2a4c46));
    addWater(W.minX, W.maxX, n + 0.7, s - 0.5);
    addWater(W.minX, vi.minX, s - 0.5, W.maxZ);
    addWater(vi.maxX, W.maxX, s - 0.5, W.maxZ);
    addWater(vi.minX, eko.minX, vi.maxZ + 0.5, W.maxZ);
    addWater(eko.maxX, vi.maxX, surf + 1, W.maxZ);
    addWater(eko.minX, eko.maxX, eko.maxZ + 1, W.maxZ);
    addWayOverWater(-BRIDGE_OUTER, BRIDGE_OUTER, n - 1, s + 1);
    addWayOverWater(west, east, n - 1, s + 1);
  }

  /** Parasols with their tables and chairs along the sand, kept by the bars behind it */
  private dressBeach(): void {
    const rand = seededRandom(735);
    const lamps: LampSpot[] = [];
    const colours = [0xdc2626, 0xf8fafc, 0xfacc15, 0x15803d, 0x1d4ed8];
    for (let x = SOUTH_BEACH.minX + 14; x < SOUTH_BEACH.maxX - 10; x += 9 + rand() * 8) {
      const z = SOUTH_BEACH.minZ + 8 + rand() * 14;
      const hue = colours[Math.floor(rand() * colours.length)];
      this.solid('Beach table', x - 0.5, x + 0.5, z - 0.3, z + 0.7, 1);
      this.later(x, z, () => {
        const b = new Builder();
        b.cylinder(0xe7e5e4, 0.03, 2.2, x, 0, z, { sides: 6, solid: false }).cone(hue, 1.25, 0.45, x, 2.1, z, 10);
        b.box(0xf1f5f9, 0.7, 0.05, 0.7, x, 0.68, z + 0.2, { solid: false }).cylinder(0xe2e8f0, 0.05, 0.68, x, 0, z + 0.2, { sides: 6, solid: false });
        for (const [dx, dz] of [[-0.85, 0.2], [0.85, 0.2], [0, 1.05]]) {
          b.box(hue === 0xf8fafc ? 0x1d4ed8 : 0xf8fafc, 0.46, 0.05, 0.46, x + dx, 0.42, z + dz, { solid: false });
          for (const [lx, lz] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]]) b.box(0xd6d3d1, 0.05, 0.42, 0.05, x + dx + lx, 0, z + dz + lz, { solid: false });
          b.box(hue === 0xf8fafc ? 0x1d4ed8 : 0xf8fafc, dx ? 0.05 : 0.46, 0.45, dx ? 0.46 : 0.05, x + dx * 1.26, 0.45, z + dz + (dx ? 0 : 0.21), { solid: false });
        }
        return [b.build('beach set')];
      });
    }
    // Lamps along the back of the sand, and along the walk by the creek
    const posts: Array<[number, number]> = [];
    for (let x = SOUTH_BEACH.minX + 20; x < SOUTH_BEACH.maxX; x += 34) posts.push([x, SOUTH_BEACH.minZ + 1]);
    for (let x = BRIDGE_OUTER + 14; x < SOUTH_LAND[0].maxX - 30; x += 26) posts.push([x, CREEK_BRIDGE.shoreSouth + 4.2]);
    posts.splice(0, posts.length, ...posts.filter(([x, z]) => z > 400 || Math.abs(x - FALOMO_BRIDGE.x) > 12));
    for (const [x, z] of posts) {
      const p = new Builder();
      p.cylinder(0x475569, 0.07, 3.7, x, 0, z, { sides: 8, solid: false }).box(0xfff3c4, 0.34, 0.26, 0.34, x, 3.7, z, { glow: true }).box(0x334155, 0.44, 0.06, 0.44, x, 3.96, z, { solid: false });
      lamps.push({ x, y: 3.8, z });
      this.solid('Lamp', x - 0.1, x + 0.1, z - 0.1, z + 0.1, 3.9, false, true);
      this.put(x, z, p.build('walk lamp'));
    }
    this.group.add(lampHalos(lamps, 3, 0xffd9a0));
  }

  /** The streets that end: at the sea walls, by the harbour, and Ozumba Mbadiwe until the road to Lekki is open */
  private endStreets(): void {
    const road = (id: string) => SOUTH_ROADS.find((r) => r.id === id)!;
    this.closeOff(road('eko-boulevard'), 421);
    this.closeOff(road('eko-boulevard'), -77);
    this.closeOff(road('adetokunbo'), 762);
    this.closeOff(road('carrington'), -113);
    // From the rail by the creek to the first building's side
    const e = new Builder();
    for (let z = 288, k = 0; z < 353; z += 2, k++) e.box(k % 2 ? 0xf8fafc : 0xdc2626, 0.4, 0.95, 1.96, 1060, 0, z, { solid: false });
    this.solid('End of the road', 1059.6, 1060.4, 286.5, 353, 1);
    for (const z of [312, 320]) e.box(0x57534e, 0.2, 4.2, 0.2, 1061.4, 0, z, { solid: true });
    this.put(1060, 316, e.build('road end'));
    const board = signBoard(['LEKKI · AJAH · EPE', 'Expressway opening soon: turn back here'], 9, 2.2, '#166534');
    board.position.set(1061.25, 3.4, 316);
    board.rotation.y = -Math.PI / 2;
    this.put(1060, 316, board);
  }

  protected override alsoLaid(at: (r: Rect) => GroundLaid): void {
    for (const r of TURNS) at(r).road.push(r);
  }
}
