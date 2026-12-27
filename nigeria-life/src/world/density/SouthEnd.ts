import * as THREE from 'three';
import { Builder, signBoard } from '../kit/ArchKit';
import { waterSheet } from '../../graphics/Water';
import { markStillGroup } from '../../graphics/StillMatrices';
import type { Obstruction } from '../plan/CityPlan';
import { MAIN_ROAD, SOUTH_END, addPavement, addWater } from './StreetLayout';

/**
 * The south end of Broad Street, on the creek: the street opens into a turning head where the
 * traffic goes round and back, a kerb and pavement round it, and behind a zinc hoarding the works
 * for the bridge over Five Cowries Creek to Victoria Island: the first piers standing in the water,
 * the deck begun, a crane, rods and drums. The creek runs from the harbour on the west to the east.
 */

const ASPHALT = 0x2b2f36;
const PAVING = 0xbcb3a3;
const CONCRETE = 0xbdb9b0;
const ZINC = [0x8f989f, 0x9aa3a9, 0x868f96];
const WATER_Y = -0.9;
/** How far the creek and the open water beyond it are drawn */
const WATER = { minX: -160, maxX: 1100, maxZ: 620 };

export class SouthEnd {
  public readonly group = new THREE.Group();
  public readonly obstructions: Obstruction[] = [];

  constructor() {
    this.group.name = 'South end of Broad Street';
    const b = new Builder();
    const road = MAIN_ROAD.halfRoad;
    const outer = road + MAIN_ROAD.walk;
    const top = MAIN_ROAD.sidewalkTop;
    const from = MAIN_ROAD.zMax;
    const { head, fence, halfWidth, to } = SOUTH_END;

    // The turning head: the road carried on to its kerb, an arrow painted round it
    b.box(ASPHALT, road * 2, 0.02, head - from, 0, 0, (from + head) / 2);
    const arrow = (x: number, z: number, yaw: number): void => {
      b.box(0xf8fafc, 0.16, 0.01, 1.8, x, 0.021, z, { yaw });
      // The head: two strokes back from the tip
      const tipX = x + Math.sin(yaw) * 0.9;
      const tipZ = z + Math.cos(yaw) * 0.9;
      for (const turn of [-0.6, 0.6]) b.box(0xf8fafc, 0.16, 0.01, 0.8, tipX - Math.sin(yaw + turn) * 0.36, 0.021, tipZ - Math.cos(yaw + turn) * 0.36, { yaw: yaw + turn });
    };
    for (let k = 1; k < 8; k++) {
      const a = (k * Math.PI) / 8;
      if (k % 2) arrow(-4.2 * Math.cos(a), from + 1 + 5 * Math.sin(a), Math.atan2(Math.sin(a), 1.2 * Math.cos(a)));
    }
    // Pavement either side of it and across the end, with its kerb painted yellow and black
    const slab = (minX: number, maxX: number, minZ: number, maxZ: number) => {
      b.box(PAVING, maxX - minX, top, maxZ - minZ, (minX + maxX) / 2, 0, (minZ + maxZ) / 2);
      addPavement(minX, maxX, minZ, maxZ, top);
    };
    slab(-outer, -road, from, fence);
    slab(road, outer, from, fence);
    slab(-road, road, head, fence);
    for (const side of [-1, 1]) for (let z = from; z < head; z += 1.2) b.box(Math.round((z - from) / 1.2) % 2 ? 0x111827 : 0xfacc15, 0.18, top + 0.02, 1.2, side * (road + 0.02), 0, z + 0.6);
    for (let x = -road; x < road - 0.01; x += 1) b.box(Math.round(x + road) % 2 ? 0x111827 : 0xfacc15, 1, top + 0.02, 0.18, x + 0.5, 0, head + 0.02);
    // Red and white barriers along the kerb, and a lamp on each
    for (const x of [-5.4, -1.8, 1.8, 5.4]) {
      for (let k = 0; k < 5; k++) b.box(k % 2 ? 0xf8fafc : 0xdc2626, 0.5, 0.26, 0.09, x - 1 + k * 0.5, 0.85, head + 0.8);
      for (const dx of [-1.05, 1.05]) b.box(0x44403c, 0.08, 0.9, 0.5, x + dx, top, head + 0.8);
      b.box(0xf59e0b, 0.16, 0.2, 0.1, x - 1.05, 1.15, head + 0.8, { glow: true });
    }
    this.solid('Road closed barriers', -6.7, 6.7, head + 0.5, head + 1.1, 1.2);

    // The hoarding: sheets of zinc on posts, some newer than others, a gate for the lorries
    const sheet = 1.1;
    for (let x = -halfWidth, k = 0; x < halfWidth - 0.01; x += sheet, k++) {
      if (x > 8.4 && x < 12.6) continue;
      b.box(ZINC[(k * 7) % 3], sheet - 0.02, 2.5 + ((k * 5) % 3) * 0.06, 0.05, x + sheet / 2, 0, fence);
      if (k % 2) b.box(0x7c5a3a, 0.09, 2.6, 0.09, x, 0, fence + 0.08);
    }
    for (const side of [-1, 1]) for (let z = fence; z < to - 1; z += sheet) b.box(ZINC[Math.round(z * 3) % 3], 0.05, 2.5, sheet - 0.02, side * halfWidth, 0, z + sheet / 2);
    for (const x of [8.6, 12.5]) b.box(0x57534e, 0.18, 3.2, 0.18, x, 0, fence);
    for (let k = 0; k < 9; k++) b.box(0x7f8790, 0.05, 2.2, 0.05, 8.9 + k * 0.42, 0.2, fence);
    for (const y of [0.3, 1.3, 2.3]) b.box(0x7f8790, 3.7, 0.06, 0.06, 10.55, y, fence);
    this.solid('Bridge works hoarding', -halfWidth, halfWidth, fence - 0.1, fence + 0.2, 2.6);
    for (const side of [-1, 1]) this.solid('Bridge works hoarding', side * halfWidth - 0.15, side * halfWidth + 0.15, fence, to, 2.5);

    // The quay wall down to the creek
    b.box(0x9a958a, WATER.maxX - WATER.minX > 480 ? 480 : 320, 1.7, 1, 80, WATER_Y - 0.4, to + 0.2);
    // The works: ground, piers going out over the creek, the deck laid on the first of them
    b.box(0xb39b74, halfWidth * 2 - 0.4, 0.03, to - fence - 0.4, 0, 0, (fence + to) / 2);
    for (const [z, height] of [[152, 4.2], [172, 6.2], [192, 7.4], [212, 6.4]] as const) {
      for (const x of [-5.5, 5.5]) {
        b.cylinder(CONCRETE, 0.95, height + 2, x, -2, z, { sides: 16 });
        if (z > to) b.box(0x8f8b82, 3.4, 0.9, 3.4, x, WATER_Y - 0.2, z);
      }
      if (z < 200) b.box(CONCRETE, 15.4, 1.1, 2.2, 0, height, z);
      else for (const x of [-5.5, 5.5]) for (let k = 0; k < 8; k++) b.cylinder(0x8a4b2a, 0.03, 1.7, x + Math.cos((k * Math.PI) / 4) * 0.7, height, z + Math.sin((k * Math.PI) / 4) * 0.7, { sides: 5 });
    }
    b.box(CONCRETE, 13.6, 0.7, 21, 0, 6.0, 162.2, { pitch: -0.1 });
    for (let k = 0; k < 13; k++) b.cylinder(0x8a4b2a, 0.025, 1.2, -6 + k, 7.2, 172.4, { sides: 5 });
    // Rods, blocks, sand and granite, drums, a site hut
    for (let k = 0; k < 9; k++) b.cylinder(0x8a4b2a, 0.035, 9, -11.6 + k * 0.09, 0.1 - 4.5 + (k % 3) * 0.07, 146, { sides: 5, pitch: Math.PI / 2 });
    b.cone(0xc9a66b, 2.1, 1.3, -12.6, 0, 140, 14).cone(0xc9a66b, 1.4, 0.8, -10.8, 0, 139.4, 12).cone(0x8d8a86, 1.8, 1.1, -12.4, 0, 156, 13);
    for (const [x, z] of [[12.2, 141], [12.9, 141.5], [12.4, 142.1]]) b.cylinder(0x1d4ed8, 0.3, 0.9, x, 0, z, { sides: 12 });
    b.box(0xd6d3c8, 5.6, 2.5, 2.4, 13.2, 0.25, 154).box(0x64748b, 5.9, 0.15, 2.8, 13.2, 2.75, 154).box(0x1e293b, 0.05, 0.8, 1.0, 10.38, 1.2, 153.4).box(0x5b3a1e, 0.05, 1.9, 0.8, 10.38, 0.3, 154.6);
    // A tower crane over the first pier, its jib out along the bridge
    const cx = -9;
    const cz = 151;
    for (const dx of [-0.6, 0.6]) for (const dz of [-0.6, 0.6]) b.box(0xf2b705, 0.14, 27, 0.14, cx + dx, 0, cz + dz);
    for (let y = 0.5; y < 27; y += 1.5) {
      for (const dz of [-0.6, 0.6]) b.box(0xf2b705, 1.2, 0.07, 0.07, cx, y, cz + dz);
      for (const dx of [-0.6, 0.6]) b.box(0xf2b705, 0.07, 0.07, 1.2, cx + dx, y, cz);
    }
    b.box(0x9ca3af, 3.2, 0.8, 3.2, cx, 0, cz).box(0xf8fafc, 1.3, 1.6, 1.4, cx + 0.2, 25.2, cz + 1.5).box(0x334155, 1.32, 0.8, 0.9, cx + 0.2, 25.8, cz + 1.8);
    for (const dx of [-0.5, 0.5]) b.box(0xf2b705, 0.12, 0.12, 44, cx + dx, 27.2, cz + 13);
    b.box(0xf2b705, 0.12, 0.12, 40, cx, 28.2, cz + 13);
    for (let z = -8; z < 34; z += 2) b.box(0xf2b705, 1.0, 0.06, 0.06, cx, 27.2, cz + z).box(0xf2b705, 0.06, 1.05, 0.06, cx, 27.2, cz + z);
    b.box(0x6b7280, 1.6, 1.8, 2, cx, 25.6, cz - 8).cylinder(0x111827, 0.03, 13, cx, 14.4, cz + 22, { sides: 5 }).box(CONCRETE, 2.4, 0.5, 1.2, cx, 14, cz + 22);
    this.solid('Tower crane', cx - 1.6, cx + 1.6, cz - 1.6, cz + 1.6, 27);

    const built = b.build('bridge works');
    built.traverse((child) => { const mesh = child as THREE.Mesh; if (mesh.isMesh) { mesh.receiveShadow = true; mesh.castShadow = true; } });
    this.group.add(built);

    // What it says to a driver, and on the project board
    const closed = signBoard(['ROAD ENDS · TURN BACK', 'Bridge to Victoria Island under construction'], 8, 1.5, '#b45309', '#ffffff');
    closed.position.set(-2, 1.75, fence - 0.06);
    closed.rotation.y = Math.PI;
    this.group.add(closed);
    const project = signBoard(['FIVE COWRIES CREEK BRIDGE', 'Broad Street to Ozumba Mbadiwe · Lagos State Ministry of Works'], 5.4, 1.7, '#14532d', '#fef9c3');
    project.position.set(-12.4, 3.5, fence - 0.1);
    project.rotation.y = Math.PI;
    this.group.add(project);

    // The creek: water from the harbour round the south of the island, and nobody walks on it (drawn on
    // under the edge of the harbour's own, which lies a little higher)
    this.group.add(waterSheet(WATER.maxX - WATER.minX + 60, WATER.maxZ - to, (WATER.minX - 60 + WATER.maxX) / 2, WATER_Y, (to + WATER.maxZ) / 2, 0x1d5f73));
    addWater(WATER.minX, WATER.maxX, to + 0.7, WATER.maxZ);
    this.solid('Creek side', WATER.minX, WATER.maxX, to - 0.3, to + 0.9, 1);
    markStillGroup(this.group);
  }

  private solid(owner: string, minX: number, maxX: number, minZ: number, maxZ: number, height: number): void {
    this.obstructions.push({ owner, minX, maxX, minZ, maxZ, height, structure: false });
  }
}
