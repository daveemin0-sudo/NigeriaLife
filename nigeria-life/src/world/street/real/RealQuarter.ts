import * as THREE from 'three';
import type { Quarter } from '../../quarters/Quarter';
import type { Rect } from '../../plan/CityPlan';
import { layStreets, type Laid } from './RealGround';
import { nextFrame, surfaceMaterial, type StreetPictures } from './StreetSurfaces';

/** One look for all of them: the road to Epe lays its ground again and again */
const looks = new WeakMap<StreetPictures, THREE.Material>();

/** The ground of a quarter (Victoria Island and its bridge, Ikoyi) in the look of Broad Street, square by square. Its buildings stand with the rest of Lagos's (RealBlocks) */
export async function openQuarter(quarter: Quarter, pics: StreetPictures): Promise<void> {
  const look = looks.get(pics) ?? surfaceMaterial(pics);
  looks.set(pics, look);
  const flat = (y: number) => (r: Rect): Laid => ({ x: (r.minX + r.maxX) / 2, y, z: (r.minZ + r.maxZ) / 2, w: r.maxX - r.minX, d: r.maxZ - r.minZ });
  // Every square is made ready before the first is laid, so the drawn ground and the real one are never both there
  const ready: Array<[number, number, THREE.Mesh]> = [];
  for (const laid of quarter.laid().values()) {
    const g = layStreets({ road: laid.road.map(flat(0.014)), walk: laid.walk.map(flat(0)), paint: laid.paint.map(flat(0.026)), yard: laid.yard.map(flat(0)), fore: laid.fore.map(flat(0)), lane: laid.lane.map(flat(0)) }, () => false, 0.29);
    const mesh = new THREE.Mesh(g.shape(), look);
    mesh.name = 'real ground';
    mesh.receiveShadow = true;
    mesh.userData.surface = true;
    const any = laid.road[0] ?? laid.fore[0] ?? laid.walk[0] ?? laid.lane[0] ?? laid.paint[0];
    ready.push([(any.minX + any.maxX) / 2, (any.minZ + any.maxZ) / 2, mesh]);
    await nextFrame();
  }
  for (const [x, z, mesh] of ready) quarter.put(x, z, mesh);
  for (const o of quarter.drawnGround) {
    o.visible = false;
    o.userData.redrawn = true;
  }
}
