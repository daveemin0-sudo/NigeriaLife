import * as THREE from 'three';
import { darkness, softSpot } from '../street/NightGlow';
import { LIVERIES, containerMaterial } from './PortKit';
import { SHIP_HALF, type Alongside } from './PortLife';

/**
 * The port after dark, which works all night and makes its own power: pools of floodlight on the quay and the yard,
 * light thrown up the cranes' legs and the ship's side, cabins lit on the ships, and the lamps on whatever moves.
 * There is not one light in the scene for it: everything that stays is one mesh, every lamp's glow one set of points,
 * and what moves is one more small mesh, so it is three draw calls at night and none by day.
 *
 * In the port's own measure, as Port.ts is.
 */

type V3 = readonly [number, number, number];

/** Squares of soft light, or plain lit panes, gathered into one shape */
class Panes {
  public readonly position: number[] = [];
  public readonly uv: number[] = [];
  public readonly color: number[] = [];
  private readonly c = new THREE.Color();

  /** From its middle, half its width along `a` and half its height along `b`. `soft`: fades to its edge; else evenly lit */
  public add(at: V3, a: V3, b: V3, colour: number, strength: number, soft = true): this {
    this.c.set(colour).multiplyScalar(strength);
    for (const [s, t] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) {
      this.position.push(at[0] + a[0] * s + b[0] * t, at[1] + a[1] * s + b[1] * t, at[2] + a[2] * s + b[2] * t);
      this.uv.push(soft ? 0.5 + s / 2 : 0.5, soft ? 0.5 + t / 2 : 0.5);
      this.color.push(this.c.r, this.c.g, this.c.b);
    }
    return this;
  }

  public pool(x: number, z: number, rx: number, rz: number, colour: number, strength: number, y = 0.07): this {
    return this.add([x, y, z], [rx, 0, 0], [0, 0, rz], colour, strength);
  }

  public geometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.position, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.color, 3));
    return g;
  }
}

export interface PortLightsOptions {
  group: THREE.Group;
  ships: Alongside[];
  /** Lamps on tall masts: where, and how high */
  masts: ReadonlyArray<readonly [number, number, number]>;
  cranes: { z: number[]; legsX: readonly [number, number]; boomY: number };
  gate: { x: number; z: number };
  shed: { x: number; z: number };
  bay: { x: number; z: number };
  /** What drives about, nose toward +x or +z as it was built */
  lorries: THREE.Object3D[];
  stacker: THREE.Object3D;
  forklift: THREE.Object3D;
  tug: THREE.Object3D;
}

const FLOOD = 0xffe2b4;
const WHITE = 0xf2f5ff;
const CABIN = 0xffd08a;

export class PortLights {
  private readonly still: THREE.Mesh;
  private readonly glows: THREE.Points;
  private readonly moving: THREE.Mesh;
  private readonly look: THREE.MeshBasicMaterial;
  private readonly glowLook: THREE.PointsMaterial;
  /** Each thing that moves, and which of the moving shape's corners are its own */
  private readonly carriers: Array<{ on: THREE.Object3D; from: number; to: number }> = [];
  private readonly own: Float32Array;
  private readonly v = new THREE.Vector3();
  private level = -1;

  constructor(o: PortLightsOptions) {
    const p = new Panes();
    const points: number[] = [];
    const tints: number[] = [];
    const tint = new THREE.Color();
    const lamp = (x: number, y: number, z: number, colour = FLOOD, strength = 0.8) => { points.push(x, y, z); tint.set(colour).multiplyScalar(strength); tints.push(tint.r, tint.g, tint.b); };

    for (const [x, z, y] of o.masts) {
      p.pool(x, z, 17, 17, FLOOD, 0.34).pool(x, z, 7, 7, FLOOD, 0.16, 0.075);
      lamp(x - 0.9, y, z); lamp(x + 0.9, y, z);
    }
    // The cranes: floods along the boom, the quay bright under them, light up their legs
    const { legsX: [xa, xb], boomY } = o.cranes;
    for (const z of [-24, -8, 8, 24]) p.pool(-9, z, 13, 14, FLOOD, 0.1, 0.065);
    for (const z of o.cranes.z) {
      p.pool((xa + xb) / 2, z, 9, 13, WHITE, 0.2);
      for (const x of [-31, -24, -17, -9.5, -2]) lamp(x, boomY - 2.9, z, WHITE, 0.7);
      for (const x of [xa, xb]) for (const dz of [-5, 5]) for (const s of [-1, 1]) {
        p.add([x + s * 0.48, 8, z + dz], [0, 0, 0.45], [0, 11, 0], 0x7f9dff, 0.3).add([x, 8, z + dz + s * 0.48], [0.45, 0, 0], [0, 11, 0], 0x7f9dff, 0.3);
      }
    }
    // The gate, the loading bay, the shed's doors
    p.pool(o.gate.x + 5, o.gate.z, 10, 8, FLOOD, 0.4).pool(o.gate.x - 9, o.gate.z, 11, 8, FLOOD, 0.3).pool(o.bay.x, o.bay.z, 12, 6, WHITE, 0.32);
    for (const dz of [-5.5, 5.5]) lamp(o.gate.x + 0.9, 7.4, o.gate.z + dz);
    p.pool(o.shed.x - 11.5, o.shed.z, 6, 9, FLOOD, 0.4).add([o.shed.x - 8.14, 3.4, o.shed.z], [0, 0, 7], [0, 3.6, 0], FLOOD, 0.3);
    for (const dz of [-4, 4]) lamp(o.shed.x - 8.5, 6.1, o.shed.z + dz);

    // The ships: cabins lit, the house washed white by its own floods, lights over the deck, her anchor or berth lights
    o.ships.forEach((ship, n) => {
      const [c, s] = [Math.cos(ship.turn), Math.sin(ship.turn)];
      const at = (x: number, y: number, z: number): V3 => [ship.x + x * c + z * s, y, ship.z - x * s + z * c];
      const across = (w: number): V3 => [w * c, 0, -w * s];
      const along = (d: number): V3 => [d * s, 0, d * c];
      let k = n * 5;
      const pane = (where: V3, half: V3) => { k = (k * 7 + 3) % 31; if (k % 5 > 1) p.add(where, half, [0, 0.4, 0], k % 4 ? CABIN : WHITE, 0.55 + (k % 3) * 0.16, false); };
      // (the windows' places are the ones in tools/port/port.mjs)
      for (let deck = 0; deck < 6; deck++) {
        const y = 6.9 + deck * 2.6 - 0.2;
        const w = deck ? 13.6 - (deck - 1) * 0.3 : 15.6;
        const d = deck ? 9.6 - (deck - 1) * 0.35 : 11.4;
        const front = deck ? -39.2 + (deck - 1) * 0.1 + d / 2 : -33.5;
        for (let x = -w / 2 + 1.1; x < w / 2 - 0.6; x += 1.55) { pane(at(x, y, front + 0.06), across(0.36)); pane(at(x, y, front - d - 0.06), across(0.36)); }
        for (const side of [-1, 1]) for (let i = 0; i < 5; i++) pane(at(side * (w / 2 + 0.06), y, front - 1.2 - i * ((d - 2.4) / 4)), along(0.35));
      }
      p.add(at(0, 14.5, -34.28), across(8.5), [0, 9, 0], FLOOD, 0.15).add(at(0, 14.5, -44.3), across(8.5), [0, 9, 0], FLOOD, 0.13);
      for (const side of [-1, 1]) p.add(at(side * 6.87, 14.5, -39.2), along(6), [0, 9, 0], FLOOD, 0.14);
      p.add(at(0, 22.75, -34.4), across(5.9), [0, 0.5, 0], 0x7fae9a, 0.3, false);
      const spot = (x: number, y: number, z: number, colour?: number, strength?: number) => lamp(...at(x, y, z), colour, strength);
      for (const side of [-1, 1]) { spot(side * 6, 20.6, -33.9, WHITE); spot(side * 8.7, 21.6, -37.3, side > 0 ? 0x2ce07a : 0xff3a2a, 0.7); }
      spot(0, 13.6, 48, WHITE); spot(0, 30.7, -38.5, WHITE);
      for (const z of [-23.7, 4.3, 32.3]) for (const side of [-1, 1]) spot(side * 8.2, 13.1, z, WHITE, 0.45);
    });
    // The quay's floods up the side of the one alongside
    const berth = o.ships[0];
    for (const z of [-30, -14, 2, 16]) p.add([berth.x + SHIP_HALF + 0.1, 2.9, berth.z + z], [0, 0, 12], [0, 3.8, 0], 0x5d7ea8, 0.17);

    this.look = new THREE.MeshBasicMaterial({ map: softSpot(), vertexColors: true, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
    this.still = new THREE.Mesh(p.geometry(), this.look);
    this.still.name = 'port floodlight';
    this.glowLook = new THREE.PointsMaterial({ size: 3.6, map: softSpot(), vertexColors: true, transparent: true, opacity: 0, depthWrite: false, fog: false, blending: THREE.AdditiveBlending });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(tints, 3));
    this.glows = new THREE.Points(g, this.glowLook);
    this.glows.name = 'port lamps';

    // What moves: each one's lamps in its own measure, put where it is every frame
    const m = new Panes();
    const carry = (on: THREE.Object3D, build: () => void) => { const from = m.position.length; build(); this.carriers.push({ on, from, to: m.position.length }); };
    for (const lorry of o.lorries) carry(lorry, () => {
      m.pool(11, 0, 6, 3.2, FLOOD, 0.5, 0.09);
      for (const z of [-0.93, 0.93]) m.add([5.8, 0.77, z], [0, 0, 0.55], [0, 0.5, 0], WHITE, 1).add([-6.95, 0.98, z * 0.95], [0, 0, 0.3], [0, 0.22, 0], 0xff2a18, 0.9);
    });
    carry(o.stacker, () => {
      m.pool(0, 7, 4, 6, WHITE, 0.5, 0.09).add([0.4, 4, -0.9], [0.4, 0, 0], [0, 0.4, 0], 0xff9a2a, 1).add([0.4, 4, -0.9], [0, 0, 0.4], [0, 0.4, 0], 0xff9a2a, 1);
      for (const x of [-1.6, 1.6]) m.add([x, 2.3, 0.95], [0.5, 0, 0], [0, 0.5, 0], WHITE, 1);
    });
    carry(o.forklift, () => { m.pool(0, 4, 1.8, 2.8, WHITE, 0.45, 0.09).add([0, 2.3, -0.2], [0.3, 0, 0], [0, 0.3, 0], 0xff9a2a, 1).add([0, 2.3, -0.2], [0, 0, 0.3], [0, 0.3, 0], 0xff9a2a, 1); });
    carry(o.tug, () => {
      for (const z of [0.86, 4.14]) m.add([0, 6.95, z], [1.6, 0, 0], [0, 0.42, 0], CABIN, 0.6, false);
      for (const x of [-1, 1]) {
        m.add([x * 1.84, 6.95, 2.5], [0, 0, 1.35], [0, 0.42, 0], CABIN, 0.6, false);
        for (const z of [-1.5, 0.3, 2.1, 3.9]) m.add([x * 2.6, 2.6, z], [0, 0, 0.32], [0, 0.32, 0], CABIN, 1);
      }
      m.add([0, 11.5, 1.8], [1.1, 0, 0], [0, 1.1, 0], WHITE, 1).add([0, 11.5, 1.8], [0, 0, 1.1], [0, 1.1, 0], WHITE, 1).add([0, 3.6, -6], [3, 0, 0], [0, 0, 5], WHITE, 0.4);
    });
    this.own = Float32Array.from(m.position);
    const shape = m.geometry();
    (shape.getAttribute('position') as THREE.BufferAttribute).setUsage(THREE.DynamicDrawUsage);
    shape.boundingSphere = new THREE.Sphere(new THREE.Vector3(-55, 5, -10), 180);
    this.moving = new THREE.Mesh(shape, this.look);
    this.moving.name = 'port headlamps';
    for (const thing of [this.still, this.glows, this.moving]) {
      thing.renderOrder = 1;
      thing.userData.surface = thing.userData.scattered = true;
      thing.visible = false;
      o.group.add(thing);
    }
  }

  public update(near: boolean): void {
    const level = darkness();
    if (level !== this.level) {
      this.level = level;
      this.look.opacity = this.glowLook.opacity = level;
      this.still.visible = this.glows.visible = level > 0.01;
      // The boxes stand in the floods too: each is lit by its own colours
      LIVERIES.forEach((_, i) => { containerMaterial(i).emissiveIntensity = level * 0.3; });
    }
    this.moving.visible = near && level > 0.01;
    if (!this.moving.visible) return;
    const at = this.moving.geometry.getAttribute('position') as THREE.BufferAttribute;
    for (const { on, from, to } of this.carriers) {
      on.updateMatrix();
      for (let i = from; i < to; i += 3) {
        if (on.visible) this.v.set(this.own[i], this.own[i + 1], this.own[i + 2]).applyMatrix4(on.matrix);
        else this.v.set(0, -50, 0);
        at.setXYZ(i / 3, this.v.x, this.v.y, this.v.z);
      }
    }
    at.needsUpdate = true;
  }
}
