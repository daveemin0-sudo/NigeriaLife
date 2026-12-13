import * as THREE from 'three';
import { Builder } from '../../world/kit/ArchKit';
import { board } from '../buka/BukaDressing';

/**
 * The Everyday Supermarket's floor, filled as a Lagos supermarket's is: a promotions island in the middle with
 * a pyramid of tins and its sign, a chest freezer along the left wall, a rack of fresh bread by the door, a
 * pallet of bottled water by the till, and a trolley left by the door. The room is 18 m by 16 m; the shelves
 * stand at x ±4.3 (z -7.25 and -1.6), the baskets at (-4, 6.8), the till at (5, 4.2). The middle aisle stays
 * clear either side of the island.
 *
 * Returns the floor each piece takes, for the walking map.
 */
export function dressShop(group: THREE.Group): Array<{ x: number; z: number; hw: number; hl: number }> {
  const b = new Builder();
  const takes: Array<{ x: number; z: number; hw: number; hl: number }> = [];

  // The promotions island: a low table, tins stacked in a pyramid, a sign on a pole
  const ix = 0;
  const iz = 2.6;
  b.box(0x1e3a8a, 1.6, 0.6, 1.0, ix, 0, iz);
  b.box(0xf8fafc, 1.66, 0.04, 1.06, ix, 0.6, iz, { solid: false });
  const tins = [0x15803d, 0xfacc15, 0xdc2626, 0x1d4ed8];
  for (let layer = 0; layer < 4; layer++) {
    const n = 5 - layer;
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < 3 - Math.min(2, layer); j++) {
        b.cylinder(tins[(layer + i) % tins.length], 0.07, 0.16, ix - (n - 1) * 0.08 + i * 0.16, 0.64 + layer * 0.16, iz - 0.16 + j * 0.16, { sides: 10, solid: false });
      }
    }
  }
  b.box(0x9ca3af, 0.04, 1.3, 0.04, ix + 0.72, 0.6, iz - 0.42, { solid: false });
  takes.push({ x: ix, z: iz, hw: 0.85, hl: 0.55 });

  // The chest freezer along the left wall, its glass top lit from inside
  b.box(0xf8fafc, 0.85, 0.85, 1.8, -8.2, 0, -1.2);
  b.box(0x93c5fd, 0.72, 0.03, 1.66, -8.2, 0.85, -1.2, { glow: true, solid: false });
  for (let k = 0; k < 6; k++) b.box([0xf97316, 0xf8fafc, 0x1d4ed8][k % 3], 0.18, 0.06, 0.24, -8.35 + (k % 2) * 0.3, 0.8, -1.8 + k * 0.24, { solid: false });
  takes.push({ x: -8.2, z: -1.2, hw: 0.45, hl: 0.92 });

  // Fresh bread on a wire rack by the door
  b.box(0x9ca3af, 0.5, 1.5, 1.1, -8.3, 0, 5.6);
  for (let shelf = 0; shelf < 3; shelf++) {
    for (let i = 0; i < 4; i++) b.box(0xd6a15a, 0.34, 0.14, 0.2, -8.25, 0.35 + shelf * 0.45, 5.2 + i * 0.26, { solid: false });
  }
  takes.push({ x: -8.3, z: 5.6, hw: 0.28, hl: 0.58 });

  // A pallet of bottled water in shrink-wrapped packs, by the till
  b.box(0x92400e, 1.2, 0.14, 1.0, 7.4, 0, 1.0);
  for (let layer = 0; layer < 3; layer++) {
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) b.box(0xbae6fd, 0.56, 0.3, 0.46, 7.1 + i * 0.6, 0.14 + layer * 0.31, 0.75 + j * 0.5, { solid: false });
  }
  takes.push({ x: 7.4, z: 1.0, hw: 0.62, hl: 0.52 });

  // A trolley left by the door: a wire basket on a frame, four small wheels
  const tx = 2.2;
  const tz = 6.6;
  b.box(0x9ca3af, 0.55, 0.45, 0.85, tx, 0.45, tz, { solid: false });
  b.box(0x6b7280, 0.5, 0.02, 0.8, tx, 0.47, tz, { solid: false });
  b.box(0xdc2626, 0.6, 0.04, 0.04, tx, 1.0, tz + 0.46, { solid: false });
  for (const wx of [-0.22, 0.22]) for (const wz of [-0.35, 0.35]) b.cylinder(0x111827, 0.05, 0.06, tx + wx, 0, tz + wz, { sides: 8, solid: false });
  takes.push({ x: tx, z: tz, hw: 0.3, hl: 0.48 });

  group.add(b.build('supermarket dressing', { roughness: 0.6 }));

  // The island's sign
  const sign = board(0.9, 0.5, 300, (g, w, h) => {
    g.fillStyle = '#dc2626';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#fef08a';
    g.font = '800 54px "Righteous", system-ui';
    g.textAlign = 'center';
    g.fillText('PROMO', w / 2, 66);
    g.fillStyle = '#ffffff';
    g.font = '800 34px "Righteous", system-ui';
    g.fillText('Buy 2, get 1 free', w / 2, h - 24);
  }, 0.3);
  sign.position.set(ix + 0.72, 2.15, iz - 0.42);
  sign.rotation.y = 0.35;
  group.add(sign);
  return takes;
}
