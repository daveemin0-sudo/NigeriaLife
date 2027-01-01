import * as THREE from 'three';
import type { Builder } from './ArchKit';

/**
 * The street's trees, drawn from a few bent strips each: coconut palms with arching fronds, and the
 * almond tree of every Lagos pavement, whose branches spread in flat tiers. A tree is 200 to 350
 * triangles and goes into whatever mesh it is planted with, so an avenue of them is one draw call.
 */

const FROND_STEPS = 4;

/**
 * One geometry of a palm's crown about its own top: fronds that rise, arch over and hang, each folded along
 * its rib. `far` is the light one for the hundreds down a city's avenues, a quarter of the triangles: fewer
 * bends, and one face to a frond (its material draws both).
 */
export function palmCrown(fronds = 9, reach = 2.7, far = false): THREE.BufferGeometry {
  const steps = far ? 3 : FROND_STEPS;
  const at: number[] = [];
  const point = (yaw: number, out: number, up: number, side: number): number[] => {
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    return [c * out - s * side, up, s * out + c * side];
  };
  for (let f = 0; f < fronds; f++) {
    // Older fronds hang lower than the young ones in the middle
    const yaw = (f * Math.PI * 2) / fronds + (f % 3) * 0.16;
    const lift = [0.75, 0.3, 0.52][f % 3];
    const long = reach * [0.86, 1, 0.94][f % 3];
    let was: [number[], number[], number[]] | null = null;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const out = long * Math.sin(t * 1.35) / Math.sin(1.35);
      const up = lift * Math.sin(t * Math.PI * 0.8) * 1.5 - t * t * 1.5;
      const wide = 0.5 * Math.sin(Math.min(1, t * 1.25 + 0.12) * Math.PI) ** 0.7 + 0.03;
      const rib = point(yaw, out, up, 0);
      const left = point(yaw, out, up - wide * 0.62, wide);
      const right = point(yaw, out, up - wide * 0.62, -wide);
      if (was) {
        const [r0, l0, g0] = was;
        // Both faces: a frond is seen from under it as much as from above
        for (const [a, b, c, d] of [[r0, rib, left, l0], [g0, right, rib, r0]]) {
          at.push(...a, ...b, ...c, ...a, ...c, ...d);
          if (!far) at.push(...a, ...c, ...b, ...a, ...d, ...c);
        }
      }
      was = [rib, left, right];
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  g.computeVertexNormals();
  return g;
}

/** A leaning, gently bent trunk standing at its foot, `height` tall; its top is at x = `lean` */
export function palmTrunk(height: number, lean: number, sides = 6, bends = 4): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(0.13, 0.24, height, sides, bends, true);
  g.translate(0, height / 2, 0);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = p.getY(i) / height;
    p.setX(i, p.getX(i) + lean * t * t);
  }
  g.computeVertexNormals();
  return g;
}

/** The almond tree's leaves: four flat tiers of rough discs in a spreading round crown, about the foot of the tree */
export function almondCrown(): THREE.BufferGeometry {
  const at: number[] = [];
  const tiers: Array<[number, number, number]> = [[3.1, 2.1, 0], [3.75, 2.9, 0.5], [4.45, 2.5, 1.1], [5.0, 1.5, 1.7]];
  for (const [y, r, turn] of tiers) {
    const n = 9;
    const rim = (i: number): number[] => {
      const a = (i / n) * Math.PI * 2 + turn;
      const rr = r * (0.84 + 0.16 * Math.sin(i * 2.7 + turn * 5));
      return [Math.cos(a) * rr, y + 0.12 * Math.sin(i * 1.9), Math.sin(a) * rr];
    };
    const top = [0.1, y + 0.75, -0.05];
    const under = [0, y - 0.3, 0];
    for (let i = 0; i < n; i++) {
      const a = rim(i);
      const b = rim(i + 1 === n ? 0 : i + 1);
      at.push(...top, ...b, ...a, ...under, ...a, ...b);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  g.computeVertexNormals();
  return g;
}

const FROND = [0x4c8f2c, 0x3f7f2a, 0x5a9a34];
const LEAF = [0x3f8a34, 0x357a30, 0x5b8f2e];
/** Which of a few shades tree `n` has: `n` is any number, often where along the road the tree stands */
const shade = (of: readonly number[], n: number): number => of[Math.abs(Math.round(n)) % of.length];

/** A coconut palm in a builder's drawing, its trunk's foot at (x, z). Not recorded as solid: whoever plants it says so. */
export function plantPalm(b: Builder, x: number, z: number, n: number, height = 6.6): void {
  const lean = 0.35 + (Math.abs(n * 37) % 10) / 14;
  const yaw = (n * 2.399) % (Math.PI * 2);
  b.shape(0x8a6f52, palmTrunk(height, lean), x, 0, z, { yaw, solid: false });
  // The trunk leans along its own +x, turned by yaw
  const tx = x + Math.cos(yaw) * lean;
  const tz = z - Math.sin(yaw) * lean;
  b.shape(shade(FROND, n), palmCrown(), tx, height, tz, { yaw: yaw * 1.7, solid: false });
  // Coconuts
  for (let i = 0; i < 3; i++) b.shape(0x7a5a24, new THREE.OctahedronGeometry(0.17), tx + Math.cos(i * 2.1) * 0.2, height - 0.12, tz + Math.sin(i * 2.1) * 0.2, { solid: false });
}

/** An almond tree in a builder's drawing */
export function plantAlmond(b: Builder, x: number, z: number, n: number, scale = 1): void {
  const yaw = (n * 1.7) % (Math.PI * 2);
  b.shape(0x6f5a47, new THREE.CylinderGeometry(0.1 * scale, 0.2 * scale, 4.4 * scale, 6, 1, true), x, 2.2 * scale, z, { solid: false });
  b.shape(shade(LEAF, n), almondCrown().scale(scale, scale, scale), x, 0, z, { yaw, solid: false });
}

/** A tree as it is written down on the group that holds the drawn one, for the real one that takes its place */
export interface TreeAt {
  kind: 'palm' | 'almond';
  x: number;
  z: number;
  size: number;
  /** No tree but a bush: its leaves come down to the ground */
  low?: boolean;
}

/** How tall the almond tree is at size 1 */
export const ALMOND_TALL = 8.5;

/** A round shade tree so many metres tall, on a road or in a yard: a trunk and a crown of leaves, until the real one stands there */
export function shadeTree(b: Builder, x: number, z: number, tall: number, n = 0): void {
  b.tree('almond', x, z, tall / ALMOND_TALL, () => {
    b.cylinder(0x57534e, 0.28, tall * 0.55, x, 0, z, { topRadius: 0.18, sides: 8 });
    b.dome(n % 3 ? 0x166534 : 0x15803d, tall * 0.33, x, tall * 0.5, z, { solid: false });
  });
}
