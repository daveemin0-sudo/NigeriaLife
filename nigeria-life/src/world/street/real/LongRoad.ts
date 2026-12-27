import * as THREE from 'three';
import type { Expressway, RoadPiece } from '../../expressway/Expressway';
import { EXPRESS, SIDE_WALK } from '../../expressway/layout';
import type { TreeAt } from '../../kit/Trees';
import { bareEarth } from '../../../materials/OpenGround';
import type { Grown, RealBlocks } from './RealBlocks';
import { Ground, layExpress, layRing, layStreets } from './RealGround';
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
  const land = (w: number, d: number, x: number, z: number) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), bareEarth());
    m.position.set(x, -0.045, z);
    m.name = 'open ground';
    m.receiveShadow = true;
    m.userData.surface = true;
    return m;
  };
  const lay = (p: RoadPiece): THREE.Object3D[] => {
    const g = new Ground();
    layExpress(g, { half: EXPRESS.half, median: EXPRESS.median, lanes: EXPRESS.lanes, z0: p.z0, z1: p.z1, walks: p.walks, bays: p.bays, medians: p.medians });
    const out: THREE.Object3D[] = [mesh(g, 'real road')];
    if (!p.water) out.push(land(520, p.z1 - p.z0, 0, (p.z0 + p.z1) / 2));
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
  road.put(EXPRESS.ring.z - EXPRESS.ring.road, [mesh(round, 'real road'), land(520, 420, 0, EXPRESS.to + 210)]);
  // Allen Avenue and Awolowo Way: tarmac, its paint, and pavements cut into flags as the island's are
  for (const { road: r, x0, x1, group } of road.sideStreets.laid) {
    const [w, x] = [x1 - x0, (x0 + x1) / 2];
    const mouth = r.side * (EXPRESS.half + EXPRESS.walk / 2);
    const walk = [];
    for (const e of [-1, 1]) for (let at = x0 + 1; at < x1; at += 2) walk.push({ x: at, y: 0, z: r.z + e * (r.half + SIDE_WALK / 2), w: 2, d: SIDE_WALK });
    const paint = [];
    for (let d = 4; d < w - 2; d += 7) paint.push({ x: r.side * (EXPRESS.half + EXPRESS.walk + d), y: 0.024, z: r.z, w: 3.2, d: 0.13 });
    group.add(mesh(layStreets({ road: [{ x, y: 0.012, z: r.z, w, d: r.half * 2 }, { x: mouth, y: 0.206, z: r.z, w: EXPRESS.walk + 0.2, d: r.half * 2 }], walk, paint, yard: [] }, () => false, 0.2), 'real side street'));
  }
}
