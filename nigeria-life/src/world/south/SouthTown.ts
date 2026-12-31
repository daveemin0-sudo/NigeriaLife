import * as THREE from 'three';
import type { Body } from '../density/CityFabric';
import type { Rect } from '../plan/CityPlan';

import { growTown, streetGround, type StreetLook, type Town } from '../quarters/Grow';
import { ROADSIDE } from '../expressway/layout';
import { seededRandom } from '../../graphics/MeshBaker';
import { placeGround } from '../expressway/PlaceFrame';
import { CREEK_BRIDGE, EKO_TOWER, QUILOX_AT, SOUTH_BEACH, SOUTH_LAND, SOUTH_ROADS } from './SouthLayout';

/** How each street is built up: what stands on it, how far back, and how much of it is built */
const STREETS: Record<string, StreetLook> = {
  'ahmadu-bello': { kinds: [[0.2, 'commercial', 3], [0.55, 'commercial', 5], [0.8, 'commercial', 7], [0.93, 'tower', 9], [1, 'tower', 13]], back: 6.4, built: 0.8, gap: 2 },
  ozumba: { kinds: [[0.3, 'commercial', 5], [0.65, 'commercial', 7], [0.88, 'tower', 9], [1, 'tower', 13]], back: 6.4, built: 0.86, gap: 2.4 },
  'akin-adesola': { kinds: [[0.25, 'commercial', 3], [0.6, 'commercial', 5], [0.85, 'commercial', 7], [1, 'tower', 9]], back: 6.4, built: 0.86, gap: 1.6 },
  'adeola-odeku': { kinds: [[0.45, 'commercial', 3], [0.8, 'commercial', 5], [1, 'commercial', 7]], back: 1, built: 0.96, gap: 0.6, trees: 40 },
  adetokunbo: { kinds: [[0.3, 'commercial', 5], [0.55, 'commercial', 7], [0.8, 'tower', 9], [0.95, 'tower', 13], [1, 'tower', 18]], back: 6.4, built: 0.8, gap: 3 },
  ajose: { kinds: [[0.4, 'commercial', 5], [0.8, 'commercial', 7], [1, 'tower', 9]], back: 6.4, built: 0.86, gap: 1.6 },
  carrington: { kinds: [[0.6, 'tenement', 2], [1, 'tenement', 3]], back: 4, built: 0.8, gap: 5 },
  'eko-boulevard': { kinds: [[0.25, 'tower', 9], [0.65, 'tower', 13], [1, 'tower', 18]], back: 6.4, built: 0.62, gap: 9 },
};

/** Quilox with the ground before it and its car park beside it */
export const QUILOX_YARD: Rect = { minX: QUILOX_AT.x - 12, maxX: QUILOX_AT.x + 28, minZ: 329, maxZ: 350 };

/** Ground nothing ordinary is built on: the places, Quilox, the streets, the shores */
function keepOut(): Rect[] {
  const out: Rect[] = ROADSIDE.filter((p) => p.at).map((p) => placeGround(p, 4));
  out.push({ ...QUILOX_YARD, minZ: 326 });
  // The corporate tower of Eko Atlantic, and the end of Ozumba Mbadiwe where cars turn back
  out.push({ minX: EKO_TOWER.x - 15, maxX: EKO_TOWER.x + 15, minZ: EKO_TOWER.z - 14, maxZ: EKO_TOWER.z + 14 });
  out.push({ minX: -130, maxX: -108, minZ: 298, maxZ: 334 });
  out.push(...streetGround(SOUTH_ROADS));
  return out;
}

/**
 * On Lagos Island, where Quilox and the glass tower stood before they went to where they really are:
 * ordinary buildings of Broad Street now
 */
export const INFILL: Body[] = [
  // Where the CcHub and the university's gate stood on Broad Street before they went to Yaba
  { kind: 'commercial', floors: 5, height: 17, minX: -29, maxX: -15.5, minZ: -30.5, maxZ: -17.5, front: { dx: 1, dz: 0 } },
  { kind: 'commercial', floors: 5, height: 17, minX: 17.4, maxX: 30.4, minZ: 97, maxZ: 109, front: { dx: -1, dz: 0 } },
  { kind: 'tower', floors: 9, height: 32.4, minX: -32, maxX: -18, minZ: 88, maxZ: 102, front: { dx: 1, dz: 0 } },
];

const onLand = (r: Rect) => SOUTH_LAND.some((l) => r.minX > l.minX + 3 && r.maxX < l.maxX - 3 && r.minZ > l.minZ + (l.id === 'victoria_island' ? 3 : -40) && r.maxZ < l.maxZ - 6) && !(r.maxX > SOUTH_BEACH.minX && r.maxZ > SOUTH_BEACH.minZ - 3);

let made: Town | null = null;
export function southTown(): Town {
  if (made) return made;
  const places = ROADSIDE.filter((p) => p.at).map((p) => placeGround(p));
  made = growTown({
    seed: 873,
    roads: SOUTH_ROADS,
    looks: STREETS,
    keepOut: keepOut(),
    noTrees: [...places, QUILOX_YARD],
    onLand,
    // North of Ozumba Mbadiwe there is only a strip before the creek
    shoreside: (road, side) => road.id === 'ozumba' && side < 0,
    // Quilox's guests' cars, in two rows beside it, and the way in to them
    first: (town, rand) => {
      town.paved.push(QUILOX_YARD);
      town.mouths.push({ minX: QUILOX_AT.x + 13, maxX: QUILOX_AT.x + 21, minZ: 324.5, maxZ: 334 });
      for (const [z, yaw] of [[334, Math.PI], [345.5, 0]]) for (let x = QUILOX_AT.x + 10; x < QUILOX_AT.x + 27; x += 2.9) {
        if (rand() < 0.7 && !(z < 340 && x > QUILOX_AT.x + 11.5 && x < QUILOX_AT.x + 22.5)) town.yards.push({ x, z, yaw });
      }
    },
    rows: {
      x0: -118, x1: 1060, z0: 344, z1: 700, built: 0.76, trees: 0.35,
      kinds: [[0.3, 'tenement', 2], [0.6, 'tenement', 3], [0.8, 'tenement', 4], [0.93, 'commercial', 3], [1, 'commercial', 5]],
    },
  });
  // Bonny Camp's old trees, down both sides of it between the barracks and its edge: that ground lay bare
  const rand = seededRandom(1095);
  for (const x0 of [38, 50, 164, 178]) for (let z = 352; z < 412; z += 13 + rand() * 5) {
    made.trees.push({ tree: { kind: rand() < 0.2 ? 'palm' : 'almond', x: 0, z: 0, size: 0.95 + rand() * 0.45 }, at: new THREE.Vector3(x0 + rand() * 7, 0, z) });
  }
  return made;
}

export const BRIDGE_OUTER = CREEK_BRIDGE.half + CREEK_BRIDGE.walk;
