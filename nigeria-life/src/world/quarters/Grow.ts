import * as THREE from 'three';
import type { Body } from '../density/CityFabric';
import type { TreeAt } from '../kit/Trees';
import type { Rect } from '../plan/CityPlan';
import { between, junctionsOf, strip, type GridRoad } from '../plan/GridRoads';
import { seededRandom } from '../../graphics/MeshBaker';

/**
 * What stands along the streets of a quarter of Lagos: the buildings between the places people know,
 * the houses and flats behind them, the cars before the offices, the trees. Worked out from a seed, so
 * it is the same every time, and stood by the city's own real buildings (street/real/RealBlocks). Each
 * is one the city has a model of: a tenement of 2 to 4 floors, a commercial block of 3, 5 or 7, a tower
 * of 9, 13 or 18.
 */
type Kind = Body['kind'];
export interface Yard { x: number; z: number; yaw: number }
export interface Town {
  bodies: Body[];
  trees: Array<{ tree: TreeAt; at: THREE.Vector3 }>;
  /** Cars parked nose in before the offices */
  yards: Yard[];
  /** The paved ground between a pavement and the fronts behind it */
  paved: Rect[];
  /** The dropped kerbs before the forecourts, across the pavement */
  mouths: Rect[];
  /** The lanes between the rows of houses inside the blocks */
  lanes: Rect[];
}

/** How a street is built up: what stands on it, how far back, how much of it is built, a tree every so many metres */
export interface StreetLook {
  kinds: Array<[number, Kind, number]>;
  back: number;
  built: number;
  gap: number;
  trees?: number;
}

export interface Growth {
  seed: number;
  roads: readonly GridRoad[];
  looks: Record<string, StreetLook>;
  /** Ground nothing ordinary is built on: the places, the streets, the shores */
  keepOut: Rect[];
  /** And no tree either (the pavements' own trees come close to the streets, so those are not in it) */
  noTrees: Rect[];
  /** And what of it the paved ground before the fronts stops at too: all of it, unless told (the stalls of a market stand on it) */
  unpaved?: Rect[];
  onLand(r: Rect): boolean;
  /** Where its streets are cut and go on in the next piece, along x (or along z, `cut`): the paved ground before the fronts runs right up to there */
  within?: [number, number];
  cut?: 'x' | 'z';
  /** Is this side of a street only a strip before the water? Then low blocks here and there, and palms */
  shoreside?(road: GridRoad, side: 1 | -1): boolean;
  /** Set down before all else, with the same luck */
  first?(town: Town, rand: () => number): void;
  /** The streets of houses inside the blocks: rows back to back from z to z, across x to x, how often a plot is built and what on */
  rows: { x0: number; x1: number; z0: number; z1: number; built: number; kinds: Array<[number, Kind, number]>; trees: number; /** How much of them are palms, and where the trees stand thicker */ palms?: number; thick?: (z: number) => number };
}

const STOREY: Record<Kind, number> = { tenement: 3.2, commercial: 3.4, tower: 3.6 };
export const overlaps = (a: Rect, b: Rect, pad: number) => a.minX < b.maxX + pad && a.maxX > b.minX - pad && a.minZ < b.maxZ + pad && a.maxZ > b.minZ - pad;

/** The ground of every street with its pavements */
export const streetGround = (roads: readonly GridRoad[]): Rect[] => roads.map((r) => strip(r, r.from, r.to, -r.halfRoad - r.walk, r.halfRoad + r.walk));

export function growTown(g: Growth): Town {
  const rand = seededRandom(g.seed);
  const taken = [...g.keepOut];
  const town: Town = { bodies: [], trees: [], yards: [], paved: [], mouths: [], lanes: [] };
  const junctions = junctionsOf(g.roads);
  const free = (r: Rect, pad = 0.7) => g.onLand(r) && !taken.some((t) => overlaps(t, r, pad));
  const stand = (r: Rect, kind: Kind, floors: number, front: { dx: number; dz: number }) => {
    taken.push(r);
    town.bodies.push({ kind, floors, height: floors * STOREY[kind], ...r, front });
  };
  const tree = (x: number, z: number, palm: boolean, size: number) => town.trees.push({ tree: { kind: palm ? 'palm' : 'almond', x: 0, z: 0, size }, at: new THREE.Vector3(x, 0, z) });
  g.first?.(town, rand);

  // 1. Down both sides of every street
  for (const road of g.roads) {
    const look = g.looks[road.id];
    if (road.drawn || !look) continue;
    for (const side of [-1, 1] as const) for (const [a, b] of between(road, junctions, 7, side)) {
      const edge = road.halfRoad + road.walk;
      const shore = !!g.shoreside?.(road, side);
      const back = shore ? 1.2 : look.back;
      const front = road.axis === 'z' ? { dx: -side, dz: 0 } : { dx: 0, dz: -side };
      for (let u = a + 1; u < b - 9; ) {
        const pick = rand();
        let [, kind, floors] = look.kinds.find(([p]) => pick <= p)!;
        const wide = (kind === 'tower' ? 13 : 11) + rand() * 3;
        const deep = shore ? 11.4 : kind === 'tower' ? 14 + rand() * 2.5 : 11.5 + rand() * 2.5;
        if (shore && kind === 'tower') [kind, floors] = ['commercial', 5];
        const r = strip(road, u, u + wide, side * (edge + back), side * (edge + back + deep));
        if (rand() > (shore ? 0.34 : look.built) || !free(r)) {
          u += 6;
          continue;
        }
        stand(r, kind, floors, front);
        if (back > 5) {
          const door = u + wide / 2;
          town.mouths.push(strip(road, door - 2.8, door + 2.8, side * (road.halfRoad - 0.5), side * (edge + 4)));
          // Cars before it, nose in to the building
          for (let c = u + 1.6; c < u + wide - 1; c += 2.7) if (Math.abs(c - door) > 3.4 && rand() < 0.5) {
            const at = strip(road, c, c, side * (edge + 3.4), side * (edge + 3.4));
            town.yards.push({ x: at.minX, z: at.minZ, yaw: road.axis === 'z' ? (side * Math.PI) / 2 : side > 0 ? 0 : Math.PI });
          }
        }
        u += wide + look.gap * (0.5 + rand());
      }
      // The ground before the fronts is paved from one end of the block to the other
      if (back > 3) for (let u = a - 6; u < b + 6; u += 12) {
        const r = strip(road, Math.max(u, a - 6), Math.min(u + 12, b + 6), side * edge, side * (edge + back));
        const [lo, hi] = g.cut === 'z' ? ['minZ', 'maxZ'] as const : ['minX', 'maxX'] as const;
        if (g.within && road.axis === (g.cut ?? 'x')) {
          // (measured a little in from the cut, where nothing is built)
          [r[lo], r[hi]] = [Math.max(r[lo], g.within[0]), Math.min(r[hi], g.within[1])];
          if (r[hi] - r[lo] < 0.3) continue;
        }
        const inner = g.within ? { ...r, [lo]: Math.max(r[lo], g.within[0] + 2.1), [hi]: Math.min(r[hi], g.within[1] - 2.1) } : r;
        if (g.onLand(inner) && !(g.unpaved ?? g.noTrees).some((t) => overlaps(t, r, 0))) town.paved.push(r);
      }
      // Trees behind the pavement, clear of those walking on it, thick by the water
      const off = edge + (shore ? 3.4 : back > 5 ? 1.5 : 0.6);
      for (let u = a + 6; u < b - 4; u += shore ? 13 : (look.trees ?? 24)) {
        const at = strip(road, u, u, side * off, side * off);
        const spot = { minX: at.minX - 0.6, maxX: at.minX + 0.6, minZ: at.minZ - 0.6, maxZ: at.minZ + 0.6 };
        if (rand() < 0.75 && !town.bodies.some((h) => overlaps(h, spot, 0.8)) && !g.noTrees.some((r) => overlaps(r, spot, 1)) && !town.yards.some((y) => Math.abs(y.x - at.minX) < 2.4 && Math.abs(y.z - at.minZ) < 2.4) && !town.mouths.some((m) => overlaps(m, spot, 0.4))) tree(at.minX, at.minZ, shore || rand() < 0.5, 0.75 + rand() * 0.4);
      }
    }
  }

  // 2. The streets of houses, flats and small offices inside the blocks: rows back to back, seen between the fronts
  const R = g.rows;
  for (let row = 0, z = R.z0; z < R.z1; z += row % 2 ? 26 : 16.5, row++) {
    for (let x = R.x0; x < R.x1; ) {
      const wide = 10 + rand() * 4;
      const r = { minX: x, maxX: x + wide, minZ: z, maxZ: z + 11.5 + rand() * 1.5 };
      const pick = rand();
      const [, kind, floors] = R.kinds.find(([p]) => pick < p) ?? R.kinds[R.kinds.length - 1];
      if (rand() < R.built && free(r, 2)) stand(r, kind, floors, { dx: 0, dz: row % 2 ? 1 : -1 });
      else if (rand() < R.trees * (R.thick?.(z) ?? 1) && free({ minX: x + 3, maxX: x + 7, minZ: z + 3, maxZ: z + 7 }, 1)) tree(x + 5, z + 5, rand() < (R.palms ?? 0.35), 0.8 + rand() * 0.45);
      x += wide + (rand() < 0.14 ? 9 : 1.2);
    }
    // The street they face, a lane of old tar as far as the ground is free
    if (row % 2) for (let x = R.x0; x < R.x1; x += 8) {
      const r = { minX: x, maxX: x + 8, minZ: z + 17, maxZ: z + 22 };
      if (free(r, -0.3)) town.lanes.push(r);
    }
  }
  return town;
}

/** Lanes between the rows of houses only where there are houses on them, as far as the first and the last, or to the street they come from */
export function trimLanes(town: Town, roads: readonly GridRoad[], x0: number, x1: number): void {
  const rows = new Map<number, Rect[]>();
  for (const r of town.lanes) rows.set(r.minZ, [...(rows.get(r.minZ) ?? []), r]);
  const streets = roads.filter((r) => r.axis === 'z');
  town.lanes = [];
  for (const row of rows.values()) {
    row.sort((a, b) => a.minX - b.minX);
    const runs: Rect[] = [];
    for (const r of row) {
      const last = runs[runs.length - 1];
      if (last && r.minX - last.maxX < 0.5) last.maxX = r.maxX;
      else runs.push({ ...r });
    }
    for (const run of runs) {
      const homes = town.bodies.filter((h) => h.maxX > run.minX && h.minX < run.maxX && h.maxZ > run.minZ - 9 && h.minZ < run.maxZ + 9);
      if (homes.length < 3 || homes.length < (run.maxX - run.minX) / 34) continue;
      let [a, b] = [Math.min(...homes.map((h) => h.minX)) - 1, Math.max(...homes.map((h) => h.maxX)) + 1];
      // On to the street at either end of it, or into the next length
      for (const st of streets) if (run.minZ > st.from - 4 && run.maxZ < st.to + 4) {
        const edge = st.halfRoad + st.walk;
        if (Math.abs(run.minX - st.fixed - edge) < 14) a = st.fixed + edge;
        if (Math.abs(st.fixed - edge - run.maxX) < 14) b = st.fixed - edge;
      }
      if (run.minX - x0 < 13) a = x0;
      if (x1 - run.maxX < 13) b = x1;
      for (let x = a; x < b - 0.5; x += 8) town.lanes.push({ minX: x, maxX: Math.min(b, x + 8), minZ: run.minZ, maxZ: run.maxZ });
    }
  }
}
