import * as THREE from 'three';
import { Builder, signBoard } from '../kit/ArchKit';
import { waterSheet } from '../../graphics/Water';
import { openGround } from '../../materials/OpenGround';
import { markStillGroup } from '../../graphics/StillMatrices';
import type { Rect } from '../plan/CityPlan';
import type { Body } from '../density/CityFabric';
import { MAIN_ROAD, addPavement, addWater, addWayOverWater } from '../density/StreetLayout';
import { lampHalos, type LampSpot } from '../street/NightGlow';
import { QUARTER_STYLE as STYLE, Quarter, SIGHT, type GroundLaid } from '../quarters/Quarter';
import { BRIDGE_OUTER, INFILL, southTown } from './SouthTown';
import { seededRandom } from '../../graphics/MeshBaker';
import { CREEK_BRIDGE, SOUTH_BEACH, SOUTH_LAND, SOUTH_ROADS, SOUTH_WATER } from './SouthLayout';

/**
 * South of Broad Street: Independence Bridge over Five Cowries Creek, the streets of Victoria Island
 * (Ozumba Mbadiwe Avenue along the creek), and Eko Atlantic behind its sea wall. The places people
 * know stand on them from expressway/Roadside and landmarks; the buildings between are the city's
 * own models (see SouthTown). Drawn a square at a time, and not at all from the island's north.
 */

const CONCRETE = 0xbdb9b0;
/** Where Ozumba Mbadiwe's traffic turns back: by the harbour, and at its east end until the road to Lekki is open */
const TURNS: Rect[] = [{ minX: -120, maxX: -108, minZ: 303, maxZ: 329 }, { minX: 1040, maxX: 1058, minZ: 303, maxZ: 329 }];

export class South extends Quarter {
  constructor() {
    super('Victoria Island', SOUTH_ROADS, southTown());
    this.layLand();
    this.layStreets(TURNS);
    this.endStreets();
    this.buildBridge();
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
    for (const [a, c] of [[SOUTH_WATER.minX, -BRIDGE_OUTER], [BRIDGE_OUTER, SOUTH_WATER.maxX]]) wall(a, c, n - 0.3, n + 0.7, 'Creek side');
    for (const [a, c] of [[vi.minX, -BRIDGE_OUTER], [BRIDGE_OUTER, vi.maxX]]) {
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
    b.ground(0x55773a, w1 - w0, 9, (w0 + w1) / 2, -0.015, s + 8.4).ground(0xb7ae9f, w1 - w0, 2.4, (w0 + w1) / 2, 0.002, s + 2.4);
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
    this.group.add(waterSheet(W.maxX - W.minX + 60, W.maxZ - W.minZ, (W.minX - 60 + W.maxX) / 2, y, (W.minZ + W.maxZ) / 2, 0x1d5f73));
    addWater(W.minX, W.maxX, n + 0.7, s - 0.5);
    addWater(W.minX, vi.minX, s - 0.5, W.maxZ);
    addWater(vi.maxX, W.maxX, s - 0.5, W.maxZ);
    addWater(vi.minX, eko.minX, vi.maxZ + 0.5, W.maxZ);
    addWater(eko.maxX, vi.maxX, surf + 1, W.maxZ);
    addWater(eko.minX, eko.maxX, eko.maxZ + 1, W.maxZ);
    addWayOverWater(-BRIDGE_OUTER, BRIDGE_OUTER, n - 1, s + 1);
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

  /** Broad Street carried on to the shore, and the bridge: deck, piers, parapets, lamps, its name over the road */
  private buildBridge(): void {
    const { from, to, shoreNorth, shoreSouth, half } = CREEK_BRIDGE;
    const b = new Builder();
    const o = new Builder();
    const len = to - from;
    const mid = (from + to) / 2;
    const top = MAIN_ROAD.sidewalkTop;
    o.box(STYLE.asphalt, half * 2, 0.012, len, 0, 0, mid);
    for (let z = from + 2; z < to - 2; z += 6) o.ground(0xf8fafc, 0.16, 3, 0, 0.016, z + 1.5);
    for (const side of [-1, 1]) {
      for (let z = from + 4; z < to - 3; z += 10) o.ground(0xf8fafc, 0.14, 4, side * 3.4, 0.016, z + 2);
      o.ground(0xf8fafc, 0.15, len, side * (half - 0.38), 0.016, mid);
    }
    const drawn = o.build('bridge road');
    this.group.add(drawn);
    this.drawnGround.push(drawn);
    const outer = MAIN_ROAD.halfRoad + MAIN_ROAD.walk;
    const lamps: LampSpot[] = [];
    for (const side of [-1, 1]) {
      const slab = (z0: number, z1: number, edge: number) => {
        b.box(STYLE.pavement, edge - half, top, z1 - z0, (side * (half + edge)) / 2, 0, (z0 + z1) / 2, { solid: false });
        b.box(STYLE.kerb, 0.25, top + 0.02, z1 - z0, side * (half + 0.12), 0, (z0 + z1) / 2, { solid: false });
        const [p, q] = [side * half, side * edge];
        addPavement(Math.min(p, q), Math.max(p, q), z0, z1, top);
      };
      slab(from, shoreNorth, outer);
      slab(shoreNorth, to, BRIDGE_OUTER);
      // The parapet: a concrete wall with a rail on it, and the side of the deck under it
      const x = side * (BRIDGE_OUTER + 0.15);
      b.box(CONCRETE, 0.3, 0.95, shoreSouth - shoreNorth, x, 0, (shoreNorth + shoreSouth) / 2, { solid: false });
      b.cylinder(0x64748b, 0.05, shoreSouth - shoreNorth, x, 1.2 - (shoreSouth - shoreNorth) / 2, (shoreNorth + shoreSouth) / 2, { pitch: Math.PI / 2, sides: 8, solid: false });
      for (let z = shoreNorth + 1; z < shoreSouth; z += 4) b.box(0x64748b, 0.08, 0.3, 0.08, x, 0.94, z, { solid: false });
      b.box(0xa8a398, 0.5, 0.75, shoreSouth - shoreNorth, x + side * 0.1, -0.72, (shoreNorth + shoreSouth) / 2, { solid: false });
      this.solid('Parapet of the bridge', Math.min(x - 0.2, x + 0.2), Math.max(x - 0.2, x + 0.2), shoreNorth - 0.3, shoreSouth + 0.5, 1.3);
      for (let z = from + 14; z < to - 6; z += 28) {
        const px = side * (half + 0.6);
        b.cylinder(0x6b7280, 0.1, 7.6, px, top, z, { sides: 8, solid: false });
        b.box(0x6b7280, 1.9, 0.1, 0.1, px - side * 0.9, top + 7.5, z, { solid: false });
        b.box(0xfff3c4, 0.6, 0.12, 0.3, px - side * 1.7, top + 7.42, z, { glow: true });
        lamps.push({ x: px - side * 1.7, y: top + 7.35, z });
        this.solid('Lamp on the bridge', px - 0.12, px + 0.12, z - 0.12, z + 0.12, 7.6, false, true);
      }
    }
    // The piers in the water, a wide foot to each
    for (let z = shoreNorth + 10; z < shoreSouth - 4; z += 19) {
      b.box(0x8f8b82, BRIDGE_OUTER * 2 - 1, 1.6, 1.7, 0, -2.2, z, { solid: false });
      for (const x of [-7.5, 7.5]) b.box(0x7f7b73, 3.6, 0.5, 4.2, x, -1.25, z, { solid: false });
    }
    b.box(0x8a857b, BRIDGE_OUTER * 2, 0.35, shoreSouth - shoreNorth, 0, -0.38, (shoreNorth + shoreSouth) / 2, { solid: false });
    // Signs over the road, on a gantry at each end: they stand on the right of the traffic they are for
    for (const [z, right, lines] of [
      [142, -1, ['VICTORIA ISLAND', 'Ozumba Mbadiwe · Eko Atlantic · Lekki']],
      [299.5, 1, ['LAGOS ISLAND', 'Broad Street · Third Mainland Bridge · Ikeja']],
    ] as Array<[number, 1 | -1, string[]]>) {
      const post = right * (z > 200 ? 11.4 : 13);
      b.box(0x6b7280, 0.3, 7.6, 0.3, post, 0, z, { solid: false }).box(0x6b7280, Math.abs(post) + 0.2, 0.28, 0.28, post / 2, 7.3, z, { solid: false });
      this.solid('Sign gantry', post - 0.2, post + 0.2, z - 0.2, z + 0.2, 7.6, false, true);
      const board = signBoard(lines, 8.6, 2.1, '#166534');
      board.position.set(right * 4.6, 6.3, z - right * -0.2);
      board.rotation.y = right < 0 ? Math.PI : 0;
      this.group.add(board);
    }
    this.group.add(b.build(CREEK_BRIDGE.name), lampHalos(lamps, 3.6, 0xffc98a));
  }

  protected override alsoLaid(at: (r: Rect) => GroundLaid, cut: (a: number, b: number, step: number, each: (p: number, q: number) => void) => void): void {
    // The bridge's own pavements, wider before it on the island
    const { from, to, shoreNorth, half } = CREEK_BRIDGE;
    for (const side of [-1, 1]) for (const [a, b, edge] of [[from, shoreNorth, MAIN_ROAD.halfRoad + MAIN_ROAD.walk], [shoreNorth, to, BRIDGE_OUTER]]) {
      cut(a, b, 6, (p, q) => {
        const [c, d] = [side * (half + 0.25), side * edge];
        const r = { minX: Math.min(c, d), maxX: Math.max(c, d), minZ: p, maxZ: q };
        at(r).walk.push(r);
      });
    }
    for (const r of TURNS) at(r).road.push(r);
  }
}
