import * as THREE from 'three';
import type { Expressway, RoadPiece } from '../../expressway/Expressway';
import { AIRPORT_GRASS, EXPRESS, SIDE_WALK } from '../../expressway/layout';
import type { TreeAt } from '../../kit/Trees';
import { bareEarth, openGround } from '../../../materials/OpenGround';
import type { Grown, RealBlocks } from './RealBlocks';
import { Ground, layExpress, layRing, layStreets, patches } from './RealGround';
import { surfaceMaterial, type StreetPictures } from './StreetSurfaces';
import { wearLater } from './Wear';

/**
 * The long road out of the island, over the lagoon to Ikeja and the airport, in the look of Broad Street. Its
 * buildings stand with the rest of Lagos's (RealBlocks); its tarmac, kerbs and pavements are laid here a hundred
 * metres at a time, as the road is built; and the places along it wear the photographs as each is drawn.
 */

/** The trees written down on what is drawn, and where in the city they grow. What was drawn of them goes */
export function uproot(root: THREE.Object3D): Grown[] {
  const out: Grown[] = [];
  root.updateWorldMatrix(true, true);
  root.traverse((o) => {
    // (a whole building of the place has a real one standing in its spot; lit rooms come with the photographed glass)
    if (o.name === 'drawn bodies' || o.name === 'lit rooms') {
      o.visible = false;
      o.userData.redrawn = true;
      return;
    }
    const trees = o.userData.trees as TreeAt[] | undefined;
    if (!trees || o.userData.redrawn) return;
    for (const t of trees) out.push({ ...t, at: o.localToWorld(new THREE.Vector3(t.x, 0, t.z)) });
    o.visible = false;
    o.userData.redrawn = true;
  });
  return out;
}

export function openLongRoad(road: Expressway, blocks: RealBlocks, pics: StreetPictures): void {
  const look = surfaceMaterial(pics);
  const mesh = (g: Ground, name: string) => {
    const m = new THREE.Mesh(g.shape(), look);
    m.name = name;
    m.receiveShadow = true;
    m.userData.surface = true;
    return m;
  };
  const land = (w: number, d: number, x: number, z: number, of = bareEarth()) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), of);
    m.position.set(x, -0.045, z);
    m.name = 'open ground';
    m.receiveShadow = true;
    m.userData.surface = true;
    return m;
  };
  const lay = (p: RoadPiece): THREE.Object3D[] => {
    const g = new Ground();
    layExpress(g, { half: EXPRESS.half, median: EXPRESS.median, lanes: EXPRESS.lanes, z0: p.z0, z1: p.z1, walks: p.walks, bays: p.bays, medians: p.medians });
    // Where the airport's grass ends and the houses' yards begin, a concrete gutter, black down the middle
    for (const z of [AIRPORT_GRASS.minZ, AIRPORT_GRASS.maxZ]) {
      if (z < p.z0 || z >= p.z1) continue;
      const [x, w] = [(-238 + AIRPORT_GRASS.maxX - 6) / 2, 232 + AIRPORT_GRASS.maxX];
      g.flat('dirtyConcrete', { x, y: 0.0, z, w, d: 1.5 }, 0xb3ada0, { step: 6 });
      g.flat('dirtyConcrete', { x, y: 0.012, z, w, d: 0.55 }, 0x2c2a26, { step: 6 });
    }
    const out: THREE.Object3D[] = [mesh(g, 'real road')];
    // (on Lagos Island as far west as the harbour)
    const west = p.z0 > EXPRESS.lagoonTo - 60 ? -160 : -260;
    const [deep, mid] = [p.z1 - p.z0, (p.z0 + p.z1) / 2];
    if (p.water) return out;
    // On the mainland the yards between the houses are swept, with grass coming through, out to where the haze begins
    if (p.z1 > EXPRESS.lagoonFrom) out.push(land(260 - west, deep, (260 + west) / 2, mid));
    else out.push(land(1040, deep, 0, mid, openGround('town')));
    // Round the airport it is all grass
    const { minX, maxX, minZ, maxZ } = AIRPORT_GRASS;
    const [from, to] = [Math.max(p.z0, minZ), Math.min(p.z1, maxZ)];
    if (to > from) {
      const lawn = land(maxX - minX, to - from, (minX + maxX) / 2, (from + to) / 2, openGround('lawn'));
      lawn.position.y = -0.035;
      out.push(lawn);
    }
    return out;
  };
  road.goReal({
    lay,
    dress: (built) => {
      wearLater(built);
      blocks.plant(uproot(built));
    },
  });
  const round = new Ground();
  layRing(round, EXPRESS.ring);
  road.put(EXPRESS.ring.z, [mesh(round, 'real road'), land(1040, 420, 0, EXPRESS.from - 210, openGround('town'))]);
  // Allen Avenue and Awolowo Way: tarmac, its paint, and pavements cut into flags as the island's are
  for (const { road: r, x0, x1, group } of road.sideStreets.laid) {
    const [w, x] = [x1 - x0, (x0 + x1) / 2];
    const mouth = r.side * (EXPRESS.half + EXPRESS.walk / 2);
    const walk = [];
    for (const e of [-1, 1]) for (let at = x0 + 1; at < x1; at += 2) walk.push({ x: at, y: 0, z: r.z + e * (r.half + SIDE_WALK / 2), w: 2, d: SIDE_WALK });
    const paint = [];
    for (let d = 4; d < w - 2; d += 7) paint.push({ x: r.side * (EXPRESS.half + EXPRESS.walk + d), y: 0.024, z: r.z, w: 3.2, d: 0.13 });
    const g = layStreets({ road: [{ x, y: 0.012, z: r.z, w, d: r.half * 2 }, ], walk, paint, yard: [] }, () => false, 0.2);
    // Its mouth: the kerbs turn the corner, people cross on a worn zebra, and cars give way behind a broken line
    for (const e of [-1, 1]) {
      const [a, b] = [r.side * EXPRESS.half, r.side * (EXPRESS.half + EXPRESS.walk)];
      const z = r.z + e * r.half;
      if (r.side * e > 0) g.side('chipped', b, z, a, z, 0, 0.22, 0xcfcabd, 0.7);
      else g.side('chipped', a, z, b, z, 0, 0.22, 0xcfcabd, 0.7);
    }
    const faded = (px: number, pz: number, colour: THREE.Color) => void colour.multiplyScalar(0.55 + 0.45 * patches(px * 3, pz * 3));
    for (let z = r.z - r.half + 0.6; z < r.z + r.half - 0.3; z += 1) g.flat('plain', { x: mouth + r.side * 0.5, y: 0.024, z, w: 2.4, d: 0.5 }, 0xcfcbbf, { step: 0.6, shade: faded });
    for (let z = r.z - r.half + 0.4; z < r.z; z += 1) g.flat('plain', { x: mouth - r.side * 1.5, y: 0.024, z, w: 0.25, d: 0.6 }, 0xcfcbbf, { step: 0.6, shade: faded });
    group.add(mesh(g, 'real side street'));
  }
}
