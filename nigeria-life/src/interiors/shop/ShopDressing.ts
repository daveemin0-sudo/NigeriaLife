import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { board } from '../buka/BukaDressing';
import { assemble, type Put } from '../real/RoomKit';
import { type GoodName, type Placed, stockShelves } from '../real/Goods';

/** What stands on the floor besides the shelves that are sold from: part, where, which way, and the floor it takes either side of it */
const LOW: Array<[Put, number, number]> = [
  [['island', 0, 2.6], 0.85, 0.55],
  [['freezer', -8.35, -0.6, Math.PI / 2], 0.4, 0.88],
  [['freezer', -8.35, -2.5, Math.PI / 2], 0.4, 0.88],
  [['fruits', -7.9, 2.5, Math.PI / 2], 0.62, 1.58],
  [['waterpacks', 7.6, 1.5], 0.62, 0.52],
  [['sweets', 7.15, 4.75, 0], 0.37, 0.2],
  [['baskets', -4, 6.8], 0.3, 0.22],
  [['trolley', 2.3, 6.3, Math.PI], 0.32, 0.5],
  [['trolley', 2.3, 6.62, Math.PI], 0.32, 0.5],
  [['trolley', 2.3, 6.94, Math.PI], 0.32, 0.5],
];
const TALL: Array<[string, Put, number, number]> = [
  ['gondola west', ['gondola', -4.3, -4.45], 2.2, 0.42],
  ['gondola east', ['gondola', 4.3, -4.45], 2.2, 0.42],
  ['shelf back', ['wallshelf', 0, -7.72, 0, 0, [0.93, 1, 1]], 2.08, 0.35],
  ['shelf right', ['wallshelf', 8.74, -2.2, -Math.PI / 2], 0.35, 2.2],
  ['bread', ['bread', -8.5, 5.7, Math.PI / 2], 0.3, 0.72],
];
const DRY: GoodName[] = ['oats', 'spaghetti', 'rice', 'tomato', 'sardine', 'garri', 'cubes', 'tea', 'cocoa', 'sugar', 'oil', 'cereal'];
const WASH: GoodName[] = ['powder', 'tissue', 'soap', 'bleach', 'toothpaste', 'spray', 'diapers', 'powder'];

/** The floor each piece takes, for the walking map (known before the pieces are here) */
export const shopFloor = (): Array<{ x: number; z: number; hw: number; hl: number }> =>
  [...LOW.map(([[, x, z], hw, hl]) => ({ x, z, hw, hl })), ...TALL.map(([, [, x, z], hw, hl]) => ({ x, z: z < -7.6 ? -7.45 : z, hw, hl }))];

/**
 * The Everyday Supermarket's floor, filled as a Lagos supermarket's is: two aisles of shelves, fruit and bread by the
 * door, chest freezers along the left wall, a promotion in the middle, packs of water by the till, trolleys and baskets.
 */
export function dressShop(parts: Map<string, THREE.BufferGeometry>): THREE.Object3D[] {
  const out: THREE.Object3D[] = [];
  // The promotion: washing powder stacked up, cereal behind it
  const stack: Placed[] = [];
  for (let l = 0; l < 4; l++) for (let i = 0; i < 7 - l; i++) for (let j = 0; j < 4 - Math.floor(l / 2); j++) stack.push([j < 2 ? 'powder' : 'cereal', (i - (6 - l) / 2) * 0.195, 0.625 + l * 0.252, 2.6 + 0.33 - j * 0.2 - l * 0.04, 0]);
  out.push(assemble(parts, 'shop floor', LOW.map(([put]) => put), stack, false));
  for (const [name, put] of TALL) {
    const [part, x, z, turn = 0] = put;
    const boards = part === 'gondola' ? [0.13, 0.5, 0.86, 1.22] : [0.13, 0.5, 0.86, 1.22, 1.58];
    const what = name === 'gondola east' || name === 'shelf right' ? WASH : DRY;
    const half = part === 'wallshelf' && !turn ? 1.95 : 2.1;
    const goods = part === 'bread' ? [] : part === 'gondola'
      ? [...stockShelves(what, boards, -half, half, 0.36), ...stockShelves([...what].reverse(), boards, -half, half, 0.36, -1)]
      : stockShelves(what, boards, -half, half, 0.52);
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    out.push(assemble(parts, name, [put], goods.map(([n, gx, gy, gz, t = 0]): Placed => [n, x + gx * c + gz * s, gy, z - gx * s + gz * c, t + turn])));
  }
  const sign = board(0.9, 0.5, 300, (g, w, h) => {
    g.fillStyle = '#c4241c';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#fef08a';
    g.font = '800 54px "Righteous", system-ui';
    g.textAlign = 'center';
    g.fillText('PROMO', w / 2, 66);
    g.fillStyle = '#ffffff';
    g.font = '800 34px "Righteous", system-ui';
    g.fillText('Buy 2, get 1 free', w / 2, h - 24);
  }, 0.05);
  // (its back as well: it stands in the middle of the floor)
  sign.geometry = mergeGeometries([sign.geometry, sign.geometry.clone().rotateY(Math.PI).translate(0, 0, -0.04)]);
  sign.position.set(0.72, 2.1, 2.2);
  out.push(sign);
  return out;
}
