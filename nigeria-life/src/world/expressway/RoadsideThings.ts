import type { Builder } from '../kit/ArchKit';
import { seededRandom } from '../../graphics/MeshBaker';
import { EXPRESS_BRIDGES } from '../density/StreetLayout';
import { EXPRESS, ROADSIDE, SIDE_ROADS, SIDE_WALK } from './layout';

/**
 * What fills the space between one building and the next on a Lagos road: the block wall of the compound behind with
 * its iron gate, a generator, water drums and crates in front of it, and the power lines from pole to pole.
 */

interface Stands {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

const FRONT = EXPRESS.half + EXPRESS.walk;
const WALLS = [0xb9ad97, 0xa69c8b, 0xc7b89a, 0x9d9a90, 0xcdbfa6, 0xb59f86];
const GATES = [0x1f2a2e, 0x5b2f24, 0x23402f, 0x2b3550];

/** The compound walls and gates across the open ground, and what stands about in front of them. Says what is solid */
export function fences(b: Builder, gaps: ReadonlyArray<{ side: number; from: number; to: number }>, seed: number): Stands[] {
  const rand = seededRandom(seed * 7 + 31);
  const out: Stands[] = [];
  for (const { side, from, to } of gaps) {
    const long = to - from;
    // (a crack between two houses stays one; the mouth of a side street is open)
    if (long < 0.9 || SIDE_ROADS.some((r) => r.side === side && to > r.z - r.half - SIDE_WALK && from < r.z + r.half + SIDE_WALK)) continue;
    const x = side * (FRONT + 2.6);
    const mid = (from + to) / 2;
    const wall = WALLS[Math.floor(rand() * WALLS.length)];
    const high = 2.1 + rand() * 0.4;
    const gate = long > 3.4 ? Math.min(3.2, long - 1) : 0;
    const at = mid + (rand() - 0.5) * Math.max(0, long - gate - 1);
    const run = (a: number, c: number) => {
      if (c - a < 0.1) return;
      b.box(wall, 0.2, high, c - a, x, 0, (a + c) / 2, { solid: false }).box(0x8e877b, 0.3, 0.09, c - a, x, high, (a + c) / 2, { solid: false });
    };
    if (gate) {
      run(from, at - gate / 2);
      run(at + gate / 2, to);
      const iron = GATES[Math.floor(rand() * GATES.length)];
      for (const e of [-1, 1]) {
        b.box(wall, 0.36, high + 0.35, 0.36, x, 0, at + e * (gate / 2 + 0.05), { solid: false });
        // Two leaves of sheet iron on a frame, a rail and bars along the top
        const leaf = at + (e * gate) / 4;
        b.box(iron, 0.05, high - 0.35, gate / 2 - 0.12, x, 0.12, leaf, { solid: false });
        for (const y of [0.12, high * 0.5, high - 0.28]) b.box(iron, 0.09, 0.07, gate / 2 - 0.1, x - side * 0.03, y, leaf, { solid: false });
        for (let k = -2; k <= 2; k++) b.box(iron, 0.03, 0.3, 0.03, x, high - 0.22, leaf + (k * gate) / 11, { solid: false });
      }
    } else run(from, to);
    out.push({ minX: x - 0.15, maxX: x + 0.15, minZ: from, maxZ: to });
    // What people leave in front of it
    const near = x - side * 0.75;
    const what = rand();
    const spot = gate ? (at - from > to - at ? from + 0.8 : to - 0.8) : mid;
    if (long < 1.6 || (gate && long - gate < 2)) continue;
    if (what < 0.3) {
      // A small generator with its tank, wheels and pipe
      b.box(0x9b2f24, 0.55, 0.18, 0.8, near, 0.52, spot, { solid: false }).box(0x2a2c2f, 0.5, 0.38, 0.72, near, 0.14, spot, { solid: false }).box(0x14161a, 0.6, 0.05, 0.05, near, 0.68, spot - 0.42, { solid: false });
      for (const dz of [-0.28, 0.28]) b.cylinder(0x17181a, 0.12, 0.07, near - side * 0.29, 0.08, spot + dz, { roll: Math.PI / 2, sides: 10, solid: false });
      out.push({ minX: near - 0.35, maxX: near + 0.35, minZ: spot - 0.45, maxZ: spot + 0.45 });
    } else if (what < 0.62) {
      // Drums of water, one with its lid
      for (let k = 0; k < 2; k++) b.cylinder(k ? 0x2a5d8f : 0x234f7a, 0.29, 0.88, near, 0, spot + k * 0.64 - 0.3, { sides: 14, solid: false }).cylinder(0x1b3e60, 0.3, 0.03, near, 0.3 + k * 0.3, spot + k * 0.64 - 0.3, { sides: 14, solid: false });
      out.push({ minX: near - 0.3, maxX: near + 0.3, minZ: spot - 0.6, maxZ: spot + 0.65 });
    } else if (what < 0.8) {
      // Sachet water and empty crates, stacked
      for (let k = 0; k < 3; k++) b.box([0xa33a2a, 0x2d5f8a, 0xa33a2a][k], 0.36, 0.27, 0.48, near + (k % 2) * 0.03, k * 0.28, spot, { solid: false });
      out.push({ minX: near - 0.2, maxX: near + 0.2, minZ: spot - 0.26, maxZ: spot + 0.26 });
    }
  }
  return out;
}

const POLE = FRONT - 0.18;
const HIGH = 9.2;

/** Is there room for a pole here: clear of shelters, stairs, forecourts, big boards and the mouths of streets? */
function room(side: number, z: number, bays: ReadonlyArray<{ side: number; z: number }>, board: { side: number; z: number } | null): boolean {
  if (EXPRESS_BRIDGES.some((at) => z > at - 11 && z < at + 4)) return false;
  if (bays.some((bay) => bay.side === side && Math.abs(bay.z - z) < 9)) return false;
  if (board && board.side === side && Math.abs(board.z - z) < 10) return false;
  if (Math.abs(z - EXPRESS.toll) < 14) return false;
  if (SIDE_ROADS.some((r) => r.side === side && Math.abs(r.z - z) < r.half + SIDE_WALK + 1)) return false;
  return !ROADSIDE.some((p) => !p.at && p.side === side && /^station-|terminal|mall|village|interchange|marina|beach|airfield/.test(p.id) && Math.abs(p.z - z) < p.length / 2);
}

/** Concrete poles along the back of both pavements with their cross-arms and wires, a transformer now and then. Says where they stand */
export function powerLines(b: Builder, z0: number, z1: number, bays: ReadonlyArray<{ side: number; z: number }>, board: { side: number; z: number } | null): Array<{ x: number; z: number }> {
  const out: Array<{ x: number; z: number }> = [];
  for (const side of [-1, 1]) {
    const x = side * POLE;
    // The ends of a piece hold a pole each side of the join, so that the wires never stop in the air
    const at: number[] = [];
    for (const want of [z1 - 75, z1 - 25]) for (const off of [0, 4, -4, 8, -8, 12, -12]) {
      const z = want + off;
      if (z > -178 || z < Math.max(z0, EXPRESS.from) + 2 || !room(side, z, bays, board)) continue;
      at.push(z);
      break;
    }
    for (const z of at) {
      b.cylinder(0x9b958a, 0.15, HIGH, x, 0, z, { topRadius: 0.1, sides: 8, solid: false });
      for (const y of [HIGH - 0.35, HIGH - 1.15]) {
        b.box(0x5f5a52, 1.5, 0.1, 0.1, x, y, z, { solid: false });
        for (const dx of [-0.68, 0, 0.68]) b.cylinder(0x6d3b2a, 0.045, 0.16, x + dx, y + 0.1, z, { sides: 6, solid: false });
      }
      if (Math.round(z * 3.1 + side) % 5 === 0) {
        // The transformer, up on its frame
        b.box(0x6f7b80, 0.72, 0.95, 0.9, x, 5.6, z + 0.65, { solid: false }).box(0x59646a, 0.9, 0.08, 1.1, x, 5.52, z + 0.65, { solid: false });
        for (let k = -2; k <= 2; k++) b.box(0x5d686d, 0.86, 0.7, 0.03, x, 5.7, z + 0.65 + k * 0.17, { solid: false });
      }
      out.push({ x, z });
    }
    // The wires hang to the next pole, and on to the ends of the piece where the next one takes them up
    // (where the next piece has none, by the water, the bridge or the roundabout, the last pole is the end of the line)
    const bare = (z: number) => z > -178 || z < EXPRESS.from + 60 || (z < EXPRESS.lagoonTo + 90 && z > EXPRESS.lagoonFrom - 10) || ROADSIDE.some((p) => !p.at && p.side === side && /^station-|terminal|mall|village|interchange|marina|beach|airfield/.test(p.id) && Math.abs(p.z - z) < p.length / 2 + 14);
    const ends = [...(bare(z0 - 25) ? [] : [Math.max(z0, EXPRESS.from)]), ...at, ...(bare(z1 + 25) ? [] : [Math.min(z1, -178)])];
    if (!at.length) continue;
    for (let i = 0; i + 1 < ends.length; i++) {
      const [a, c] = [ends[i], ends[i + 1]];
      const whole = at.includes(a) && at.includes(c);
      if (c - a < 0.5) continue;
      for (const [dx, y] of [[-0.68, HIGH - 0.1], [0.68, HIGH - 0.1], [-0.68, HIGH - 0.9], [0, HIGH - 0.9], [0.68, HIGH - 0.9]]) {
        // Half a span hangs down to the join, a whole one down and up again
        const steps = whole ? 6 : 3;
        const drop = (t: number) => (whole ? 4 * t * (1 - t) : !at.includes(a) ? 1 - t * t : 1 - (1 - t) * (1 - t)) * 0.55;
        for (let k = 0; k < steps; k++) {
          const [t0, t1] = [k / steps, (k + 1) / steps];
          const [p, q] = [a + (c - a) * t0, a + (c - a) * t1];
          const [h, g] = [y - drop(t0), y - drop(t1)];
          b.box(0x16181b, 0.035, 0.035, Math.hypot(q - p, g - h) + 0.02, x + dx, (h + g) / 2 - 0.0175, (p + q) / 2, { pitch: -Math.atan2(g - h, q - p), solid: false });
        }
      }
    }
  }
  return out;
}
