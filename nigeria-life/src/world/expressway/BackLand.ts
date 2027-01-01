import * as THREE from 'three';
import type { Body } from '../density/CityFabric';
import type { TreeAt } from '../kit/Trees';
import { seededRandom } from '../../graphics/MeshBaker';
import { ALONG_THE_ROAD, EXPRESS, SIDE_ROADS, SIDE_WALK, metresUp } from './layout';

/**
 * The city behind the first row of the long road: more streets of houses back to back, blocks of flats and offices
 * further off, trees between them, so that Lagos goes on to the horizon as it does. Worked out from where the
 * places along the road stand (layout), so it makes room for them wherever they are moved to.
 */

/** Each row: how far its near face is from the middle of the road, how deep, and how often a plot in it is built on */
const ROWS = [
  { near: 38, deep: 12, built: 0.9 },
  { near: 57, deep: 12, built: 0.85 },
  { near: 84, deep: 13, built: 0.55 },
  { near: 118, deep: 15, built: 0.4 },
];

/** The streets behind a side street run beside it: how far from its middle the last of them reaches */
const BESIDE = 74;

/** Everything here is worked out in metres up the road (as `z`), and set down in the world at the end */
const PLACES = ALONG_THE_ROAD.map((p) => ({ ...p, z: metresUp(p.z) }));
const STREETS = SIDE_ROADS.map((r) => ({ ...r, z: metresUp(r.z) }));
const END = metresUp(EXPRESS.from);
const SHORE = metresUp(EXPRESS.lagoonFrom);

/** Is a stretch of ground clear of every place and side street, the water and the airports? */
function clear(side: number, near: number, far: number, z0: number, z1: number): boolean {
  if (z0 < 170 || z1 > END - 30) return false;
  if (z1 > 1165 && z0 < SHORE + 60) return false;
  // The airport's terminal, car parks and apron, west of the road
  if (side < 0 && z1 > 4883 && z0 < 5353) return false;
  // (and the deep quarters, which have rows of their own)
  if (side < 0 && DEEP_QUARTERS.some((q) => far > -q.maxX - 6 && z1 > q.from - 6 && z0 < q.from + Math.ceil(q.rows / 2) * 35)) return false;
  const front = EXPRESS.half + EXPRESS.walk;
  for (const p of PLACES) if (p.side === side && z1 > p.z - p.length / 2 - 3 && z0 < p.z + p.length / 2 + 3 && near < front + 2 + p.depth + 3) return false;
  for (const r of STREETS) if (r.side === side && near < front + r.length + 40 && z1 > r.z - BESIDE && z0 < r.z + BESIDE) return false;
  return far > near;
}

/** Quarters deep behind the road: behind Ladipo's shops in Mushin, and up against the airport's land. Where their first row starts and how many rows (in metres up the road, as everything here) */
const DEEP_QUARTERS = [
  { minX: -236, maxX: -94, from: 4282, rows: 8 },
  { minX: -238, maxX: -50, from: 4964, rows: 4 },
  { minX: -238, maxX: -42, from: 5204, rows: 6 },
];
const AIRPORT_TREES: Array<[number, number, number, number, number]> = [
  [-44, 5186, -250, 5186, 11],
  [-172, 5050, -172, 5112, 9],
  [-205, 5042, -250, 5180, 10],
];

let made: { bodies: Body[]; trees: Array<{ tree: TreeAt; at: THREE.Vector3 }> } | null = null;

export function backLand(): { bodies: Body[]; trees: Array<{ tree: TreeAt; at: THREE.Vector3 }> } {
  if (made) return made;
  const rand = seededRandom(90210);
  const bodies: Body[] = [];
  const trees: Array<{ tree: TreeAt; at: THREE.Vector3 }> = [];
  for (const side of [-1, 1]) {
    ROWS.forEach((row, r) => {
      let z = 170;
      while (z < END) {
        const wide = 9.5 + rand() * 4.5;
        const [a, c] = [z, z + wide];
        const pick = rand();
        const kindOf = rand();
        // Lanes run back between the houses here and there
        z = c + (rand() < 0.16 ? 7 : 0.6 + rand() * 1.2);
        if (pick > row.built || !clear(side, row.near, row.near + row.deep, a, c)) continue;
        const centre = a < 900;
        const [kind, floors] = (r < 2
          ? kindOf < 0.42 ? ['tenement', 2] : kindOf < 0.7 ? ['tenement', 3] : kindOf < 0.88 ? ['tenement', 4] : ['commercial', centre ? 5 : 3]
          : kindOf < 0.4 ? ['tenement', 4] : kindOf < 0.62 ? ['commercial', 5] : kindOf < 0.8 ? ['commercial', 7] : centre ? ['tower', kindOf < 0.9 ? 9 : kindOf < 0.96 ? 13 : 18] : ['commercial', 7]) as [Body['kind'], number];
        const x0 = side * row.near;
        const x1 = side * (row.near + row.deep);
        bodies.push({ kind, floors, minX: Math.min(x0, x1), maxX: Math.max(x0, x1), minZ: a, maxZ: c, height: floors * (kind === 'tower' ? 3.6 : kind === 'commercial' ? 3.4 : 3.2), front: { dx: -side, dz: 0 } });
      }
    });
    // Trees in the yards behind the road and between the rows
    for (let z = 180; z < END; z += 26 + rand() * 30) {
      const near = [34.5, 53.5, 75][Math.floor(rand() * 3)];
      if (clear(side, near - 2, near + 2, z - 2, z + 2)) trees.push({ tree: { kind: rand() < 0.3 ? 'palm' : 'almond', x: 0, z: 0, size: 0.75 + rand() * 0.45 }, at: new THREE.Vector3(side * near, 0, z) });
    }
  }
  // Behind the shops of each side street, more streets of houses beside it, and houses across its far end
  for (const r of STREETS) {
    const start = EXPRESS.half + EXPRESS.walk;
    const taken = (x0: number, x1: number, z0: number, z1: number): boolean => {
      // (what stands along it on its own ground; `z` grows north here, and south there)
      const back = r.half + SIDE_WALK;
      return !!r.kept?.some((k) => x1 > start + k.from - 3 && x0 < start + k.to + 3 && (k.side < 0 ? z1 > r.z + back && z0 < r.z + back + k.depth + 3 : z0 < r.z - back && z1 > r.z - back - k.depth - 3))
        || PLACES.some((p) => p.side === r.side && z1 > p.z - p.length / 2 - 3 && z0 < p.z + p.length / 2 + 3 && x0 < start + p.depth + 5);
    };
    const add = (x0: number, x1: number, z0: number, z1: number, front: { dx: number; dz: number }, floors: number, kind: Body['kind'] = 'tenement') => {
      if (taken(x0, x1, z0, z1)) return;
      const [minX, maxX] = [Math.min(r.side * x0, r.side * x1), Math.max(r.side * x0, r.side * x1)];
      bodies.push({ kind, floors, minX, maxX, minZ: z0, maxZ: z1, height: floors * (kind === 'commercial' ? 3.4 : 3.2), front });
    };
    for (const e of [-1, 1]) [27, 45, 61].forEach((off, row) => {
      for (let x = start + 20; x < start + r.length + 24; ) {
        const wide = 9.5 + rand() * 4.5;
        const near = r.z + e * off;
        const far = r.z + e * (off + 12);
        if (rand() < 0.88 - row * 0.1) add(x, x + wide, Math.min(near, far), Math.max(near, far), { dx: 0, dz: row % 2 ? e : -e }, ...((rand() < 0.2 ? [5, 'commercial'] : [2 + Math.floor(rand() * 3), 'tenement']) as [number, Body['kind']]));
        x += wide + (rand() < 0.15 ? 6 : 0.8);
      }
    });
    if (!r.goesOn) for (let z = r.z - 20; z < r.z + 14; z += 12) add(start + r.length + 8, start + r.length + 20, z, z + 11, { dx: -r.side, dz: 0 }, 3);
    for (const e of [-1, 1]) for (let x = start + 26; x < start + r.length; x += 24 + rand() * 20) {
      const tree: TreeAt = { kind: rand() < 0.3 ? 'palm' : 'almond', x: 0, z: 0, size: 0.8 + rand() * 0.4 };
      const z = r.z + e * 42;
      if (!taken(x - 1, x + 1, z - 1, z + 1)) trees.push({ tree, at: new THREE.Vector3(r.side * x, 0, z) });
    }
  }
  // Mushin behind Ladipo; and round the airport Mafoluku's rows south of Airport Road, and the streets of Ikeja north of the runway. Houses
  // stand back to back, a street in front of each pair, lower the nearer they are to where the aircraft come over
  for (const t of DEEP_QUARTERS) for (let row = 0; row < t.rows; row++) {
    const near = t.from + Math.floor(row / 2) * 35 + (row % 2) * 13;
    for (let x = t.minX; x < t.maxX; ) {
      const wide = 9.5 + rand() * 4.5;
      const pick = rand();
      const high = row < 2 ? 2 : 2 + Math.floor(rand() * 2.4);
      const busy = row >= 2 && rand() < 0.12;
      const floors = busy ? 5 : high;
      if (pick < 0.9 && x + wide <= t.maxX) bodies.push({ kind: busy ? 'commercial' : 'tenement', floors, minX: x, maxX: x + wide, minZ: near, maxZ: near + 12, height: floors * (busy ? 3.4 : 3.2), front: { dx: 0, dz: row % 2 ? 1 : -1 } });
      x += wide + (rand() < 0.14 ? 6.5 : 0.7);
    }
    // Trees in the street before each pair
    if (row % 2 === 0) for (let x = t.minX + 6; x < t.maxX; x += 19 + rand() * 24) trees.push({ tree: { kind: rand() < 0.25 ? 'palm' : 'almond', x: 0, z: 0, size: 0.8 + rand() * 0.5 }, at: new THREE.Vector3(x, 0, near - 4) });
  }
  // And a belt of trees along the edge of its grass, thickest at the far end of the runway
  for (const [x0, z0, x1, z1, step] of AIRPORT_TREES) {
    const long = Math.hypot(x1 - x0, z1 - z0);
    for (let d = 0; d < long; d += step * (0.6 + rand() * 0.8)) {
      const k = d / long;
      trees.push({ tree: { kind: rand() < 0.3 ? 'palm' : 'almond', x: 0, z: 0, size: 0.85 + rand() * 0.6 }, at: new THREE.Vector3(x0 + (x1 - x0) * k + (rand() - 0.5) * 6, 0, z0 + (z1 - z0) * k + (rand() - 0.5) * 6) });
    }
  }
  // Round the far side of the roundabout, where the road ends
  const ring = EXPRESS.ring.road;
  const middle = metresUp(EXPRESS.ring.z);
  for (let row = 0; row < 3; row++) for (let x = -108; x < 100; ) {
    const wide = 9.5 + rand() * 4.5;
    const kind = (['tenement', 'tenement', 'commercial'] as const)[Math.floor(rand() * 3)];
    const floors = kind === 'commercial' ? (row ? 5 : 3) : 2 + Math.floor(rand() * 2) + (row ? 1 : 0);
    const z0 = middle + ring + 9 + row * 19;
    if (rand() < 0.88) bodies.push({ kind, floors, minX: x, maxX: x + wide, minZ: z0, maxZ: z0 + 12, height: floors * (kind === 'commercial' ? 3.4 : 3.2), front: { dx: 0, dz: -1 } });
    x += wide + (rand() < 0.15 ? 7 : 1);
  }
  // Shade round the ring, where people wait for a danfo
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2 + rand() * 0.12;
    const r = ring + 5 + rand() * 2.5;
    if (Math.cos(a) < -0.62) continue;
    trees.push({ tree: { kind: rand() < 0.2 ? 'palm' : 'almond', x: 0, z: 0, size: 0.8 + rand() * 0.45 }, at: new THREE.Vector3(Math.sin(a) * r, 0, middle + Math.cos(a) * r) });
  }
  for (const b of bodies) [b.minZ, b.maxZ, b.front] = [-b.maxZ, -b.minZ, b.front && { dx: b.front.dx, dz: -b.front.dz }];
  for (const t of trees) t.at.z = -t.at.z;
  return (made = { bodies, trees });
}
