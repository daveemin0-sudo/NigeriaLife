import * as THREE from 'three';
import { buildOf } from '../../graphics/people/SkinnedCrowd';
import { AnimalLibrary, momentOf, type Herd, type Moment } from './AnimalLibrary';

/**
 * A cat in someone's arms: upright against their chest with its paws on them, looking over their shoulder.
 * Where it sits in the arms goes by their size and build, as the arms themselves do.
 */
const LEAN = 1.12;
const IN_ARMS = new THREE.Matrix4().makeTranslation(0.05, 1.17, 0.195)
  .multiply(new THREE.Matrix4().makeRotationY(Math.PI))
  .multiply(new THREE.Matrix4().makeRotationX(-LEAN))
  .multiply(new THREE.Matrix4().makeRotationZ(0.12));
const m = new THREE.Matrix4(), size = new THREE.Matrix4(), at: Moment = { row: 0, next: 0, mix: 0 };

export function drawHeld(herd: Herd, coat: number, id: number, x: number, y: number, z: number, yaw: number, scale: number, female: boolean, turn: number): void {
  const cat = AnimalLibrary.get('cat');
  if (!cat) return;
  const [width] = buildOf(id), s = scale * (female ? 0.965 : 0.985);
  m.makeRotationY(yaw).setPosition(x, y, z).multiply(size.makeScale(s * width, s, s * width)).multiply(IN_ARMS);
  herd.drawAt('cat', momentOf(cat.clips.held, turn, at), coat, m);
}
