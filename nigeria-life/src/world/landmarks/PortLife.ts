import * as THREE from 'three';
import { AssetManager } from '../../assets/AssetManager';
import { assetUrl } from '../../assets/assetUrl';
import { Figure } from '../../interiors/places/Worship';
import type { HumanConfig } from '../../graphics/HumanMeshBuilder';
import type { ArmPose, PoseState } from '../../interactions/Poses';
import { Builder } from '../kit/ArchKit';
import { BOX_H, containerMaterial, containerMesh, type ContainerStacks } from './PortKit';

/**
 * What a port has going on in it: the ship alongside and another out at anchor with a tug by her, the lorries that
 * wait outside for their turn, a reach stacker taking boxes from one stack to the next, a forklift with its pallets,
 * and the people: engineers at a crane, clerks counting, drivers who have been here since Tuesday. The machines are
 * shaped models (tools/port/port.mjs), fetched the first time the port is in sight.
 *
 * All of it is in the port's own measure (see Port.ts): the water at -x, the gate at +x, its long side along z.
 */

/** The ship's own measure (tools/port/port.mjs): the middles of her bays, bow at +z, her deck's height */
const BAYS = [-27.2, -20.2, -13.2, -6.2, 0.8, 7.8, 14.8, 21.8, 28.8, 35.8];
const DECK = 5.1;
const ACROSS = 2.62;
export const SHIP_HALF = 8.6;

export interface Alongside { x: number; z: number; turn: number }

/** The boxes on a ship's deck, into the port's stacks; `under` is the bay being worked, kept one high */
export function loadDeck(stacks: ContainerStacks, at: Alongside, random: () => number, under: number | null): void {
  const [c, s] = [Math.cos(at.turn), Math.sin(at.turn)];
  BAYS.forEach((bay, b) => {
    // (fuller amidships, low where the bridge looks out over them)
    const most = b > 7 ? 2 : 4;
    for (let column = 0; column < 6; column++) {
      const x = (column - 2.5) * ACROSS;
      // (four across where she narrows)
      if (b === BAYS.length - 1 && (column === 0 || column === 5)) continue;
      const high = b === under ? (column > 2 ? 1 : 2) : Math.max(1, Math.round(most * (0.55 + random() * 0.6)));
      for (let level = 0; level < Math.min(most, high); level++) stacks.put(Math.floor(random() * 8), at.x + x * c + bay * s, DECK + 0.03 + level * BOX_H, at.z - x * s + bay * c, at.turn);
    }
  });
}

/** Her side at the bow, as tools/port/port.mjs shapes it: how far out it is, and how far forward, `t` of the way from the stern and `y` up */
const bowSide = (t: number, y: number): [number, number] => {
  const keys = [[0.7, 8.6, 8.55, 5.1, 0], [0.8, 8.5, 7.7, 5.3, 0.3], [0.88, 7.6, 5, 6.6, 1.2], [0.95, 5.2, 2, 7.6, 2.6]];
  const i = t > 0.88 ? 2 : t > 0.8 ? 1 : 0;
  const k = (t - keys[i][0]) / (keys[i + 1][0] - keys[i][0]);
  const s = k * k * (3 - 2 * k) * 0.5 + k * 0.5;
  const [, deck, water, high, rake] = keys[i].map((v, j) => v + (keys[i + 1][j] - v) * s);
  return [water + (deck - water) * (y / high) ** 1.6, -56 + 108 * t + (rake * y) / high];
};

/** A ship's name painted on both sides of her bow, following the plates */
export function bowName(name: string, at: Alongside): THREE.Mesh {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 64;
  const g = canvas.getContext('2d')!;
  g.fillStyle = '#eef1ee';
  g.font = '800 50px Arial, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(name, 256, 34, 500);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const position: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  const [N, M] = [16, 3];
  for (const side of [-1, 1]) {
    const first = position.length / 3;
    for (let i = 0; i <= N; i++) for (let j = 0; j <= M; j++) {
      const [x, z] = bowSide(0.775 + (0.093 * i) / N, 3.3 + (1.25 * j) / M);
      position.push(at.x + side * (x + 0.07), 3.3 + (1.25 * j) / M, at.z + z);
      uv.push(side > 0 ? 1 - i / N : i / N, j / M);
      if (i < N && j < M) {
        const a = first + i * (M + 1) + j;
        const quad = side > 0 ? [a, a + 1, a + M + 1, a + 1, a + M + 2, a + M + 1] : [a, a + M + 1, a + 1, a + 1, a + M + 1, a + M + 2];
        index.push(...quad);
      }
    }
  }
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  shape.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  shape.setIndex(index);
  shape.computeVertexNormals();
  const mesh = new THREE.Mesh(shape, new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false }));
  mesh.name = 'ship name';
  mesh.userData.surface = true;
  return mesh;
}

const model = async (name: string): Promise<THREE.Mesh[]> => {
  const gltf = await AssetManager.getInstance().loadGLTF(assetUrl(`models/port/${name}.glb`));
  const out: THREE.Mesh[] = [];
  (gltf?.scene as THREE.Object3D | undefined)?.updateMatrixWorld(true);
  gltf?.scene.traverse((o: THREE.Object3D) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    // (its place in the file is part of the shape, so that many can be drawn from it)
    // The file keeps its numbers small: made whole ones before they are moved
    const g = new THREE.BufferGeometry();
    for (const [key, from] of Object.entries(m.geometry.attributes)) {
      const size = from.itemSize;
      const plain = new Float32Array(from.count * size);
      for (let i = 0; i < from.count; i++) for (let c = 0; c < size; c++) plain[i * size + c] = from.getComponent(i, c);
      g.setAttribute(key, new THREE.BufferAttribute(plain, size));
    }
    g.setIndex(m.geometry.index);
    g.applyMatrix4(m.matrixWorld);
    const mesh = new THREE.Mesh(g, m.material);
    // (painted as it is: the street's photographs of plaster and wood are not for it, see Wear.ts)
    mesh.name = `real port ${name}`;
    mesh.userData.part = o.parent?.type === 'Object3D' ? o.parent.name : o.name;
    mesh.userData.surface = true;
    mesh.castShadow = mesh.receiveShadow = true;
    out.push(mesh);
  });
  return out;
};

/** Turned so that what faces +z in its file faces +x, as everything that drives here does */
const facingX = (parts: THREE.Mesh[]): THREE.Mesh[] => {
  for (const p of parts) p.geometry.rotateY(Math.PI / 2);
  return parts;
};

const CABS = [0x9a3324, 0x2f5d8c, 0xc7c2b4, 0x3c6b43, 0xc58a1c, 0x6f2430, 0x47525e, 0xb7552a];

export interface Lorry { x: number; z: number; yaw: number }

export interface PortLifeOptions {
  id: string;
  group: THREE.Group;
  /** The ship alongside and the one at anchor */
  ships: Alongside[];
  tug: { x: number; z: number };
  lorries: Lorry[];
  /** Where the machines stand in for the plain ones once they are here */
  bay: THREE.Group;
  yardTruck: THREE.Group;
  /** The stacker's two stacks: one it faces along +x, one it faces along +z */
  stackA: { x: number; z: number };
  stackB: { x: number; z: number };
  forklift: { from: [number, number]; to: [number, number] };
}

/** Along a line of [time 0..1, value] with a soft start and stop between */
const track = (keys: ReadonlyArray<readonly [number, number]>, t: number): number => {
  for (let i = 1; i < keys.length; i++) if (t <= keys[i][0]) {
    const [[a, p], [b, q]] = [keys[i - 1], keys[i]];
    const k = b > a ? (t - a) / (b - a) : 1;
    return p + (q - p) * k * k * (3 - 2 * k);
  }
  return keys[keys.length - 1][1];
};

export class PortLife {
  private asked = false;
  private time = 0;
  /** The stacker's and the forklift's own clocks: each stands still while someone is in its way */
  private stacked = 0;
  private lifted = 0;
  private readonly people: Figure[] = [];
  private readonly o: PortLifeOptions;
  public readonly stacker = new THREE.Group();
  private readonly boom = new THREE.Group();
  private readonly grab = new THREE.Group();
  private readonly held = containerMesh(3);
  private readonly loose: THREE.Mesh[] = [];
  public readonly lift = new THREE.Group();
  private readonly fork = new THREE.Group();
  private readonly pallet: THREE.Group;
  public readonly tug = new THREE.Group();
  private readonly anchored = new THREE.Group();
  private readonly spark: THREE.Mesh;
  private round = -1;
  /** The stacker has a box down where it would knock someone over */
  public carriesLow = false;
  /** What is drawn only from so near, or only from so far: metres from its edge */
  private readonly byDistance: Array<{ mesh: THREE.Mesh; x: number; z: number; r: number; from: number; to: number }> = [];

  constructor(options: PortLifeOptions) {
    this.o = options;
    const { group } = options;
    // The spreader that hangs from the stacker's boom, and what is in it
    this.grab.add(new Builder().box(0xd99a12, 2.3, 0.28, 0.7, 0, -0.1, 0).box(0xd99a12, 0.32, 0.24, 6, 0, -0.32, 0).box(0x2b2d30, 2.3, 0.2, 0.2, 0, -0.42, 2.9).box(0x2b2d30, 2.3, 0.2, 0.2, 0, -0.42, -2.9).build('stacker spreader'));
    this.held.position.y = -0.42 - BOX_H;
    this.grab.add(this.held);
    this.stacker.add(this.boom, this.grab);
    for (let i = 0; i < 2; i++) {
      const box = containerMesh(3);
      this.loose.push(box);
      group.add(box);
    }
    this.pallet = new Builder().box(0x8a6a44, 1.2, 0.12, 1.1, 0, 0, 0).box(0xd9d2be, 1.1, 0.3, 1, 0, 0.12, 0).box(0xcfc7b0, 1.06, 0.3, 1.04, 0.02, 0.42, 0).box(0xd9d2be, 1.1, 0.28, 1, -0.01, 0.72, 0.01).build('pallet of rice');
    this.lift.add(this.fork, this.pallet);
    this.spark = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), new THREE.MeshBasicMaterial({ color: 0xdfeaff }));
    this.spark.userData.surface = true;
    this.spark.name = 'welding';
    group.add(this.stacker, this.lift, this.tug, this.anchored, this.spark);
    this.stacker.visible = this.lift.visible = false;
    this.pose(0);
  }

  /** Someone at the forklift's wheel */
  public driver(look: Partial<HumanConfig>): void {
    const f = new Figure(this.lift, `${this.o.id}-forklift`, 'Forklift driver', { gender: 'male', username: '', outfit: 'engineer_vest', outfitColor: 0xfacc15, trousersColor: 0x1f2937, hairstyle: 'short_crop', hat: 'hardhat', ...look } as HumanConfig, [0, -0.38], 0, 0);
    f.pose('sit', 'reach', 1.08);
    this.people.push(f);
  }

  /** Whoever works here, once: `y` for those up on something */
  public person(name: string, look: Partial<HumanConfig>, x: number, z: number, yaw: number, arms: ArmPose, y = 0, legs: PoseState['legs'] = 'stand'): void {
    const f = new Figure(this.o.group, `${this.o.id}-${this.people.length}`, name, { gender: 'male', username: '', outfit: 'engineer_vest', outfitColor: 0xf97316, trousersColor: 0x1f2937, hairstyle: 'short_crop', hat: 'hardhat', skinTone: '#4a2e1c', ...look } as HumanConfig, [x, z], yaw, y);
    f.pose(legs, arms);
    this.people.push(f);
  }

  private async fetch(): Promise<void> {
    const { group, ships, lorries, bay, yardTruck } = this.o;
    const add = (to: THREE.Object3D, parts: THREE.Mesh[]) => { for (const p of parts) { p.layers.mask = group.children[0].layers.mask; to.add(p); } };
    const [ship, tug, stacker, forklift, lorry, shipFar, lorryFar] = await Promise.all(['ship', 'tug', 'stacker', 'forklift', 'lorry', 'ship.far', 'lorry.far'].map(model));
    const m = new THREE.Matrix4();
    const many = (parts: THREE.Mesh[], places: Array<{ x: number; z: number; yaw: number }>, colours?: number[], reach?: { to?: number; from?: number }) => {
      if (!places.length) return;
      for (const p of parts) {
        const mesh = new THREE.InstancedMesh(p.geometry, p.material, places.length);
        places.forEach((at, i) => {
          mesh.setMatrixAt(i, m.makeRotationY(at.yaw).setPosition(at.x, 0, at.z));
          if (colours) mesh.setColorAt(i, new THREE.Color((p.material as THREE.Material).name === 'paint' ? colours[i % colours.length] : 0xffffff));
        });
        mesh.computeBoundingSphere();
        if (reach) this.byDistance.push({ mesh, x: mesh.boundingSphere!.center.x, z: mesh.boundingSphere!.center.z, r: mesh.boundingSphere!.radius, from: reach.from ?? -Infinity, to: reach.to ?? Infinity });
        mesh.name = p.name;
        mesh.userData.surface = true;
        mesh.castShadow = mesh.receiveShadow = true;
        add(group, [mesh]);
      }
    };
    // (each ship, and the lorries in two halves, are the light ones from across the water or down the road)
    const sure = shipFar.length && lorryFar.length;
    for (const s of ships) {
      const at = [{ x: s.x, z: s.z, yaw: s.turn }];
      many(ship, at, undefined, sure ? { to: 90 } : undefined);
      if (sure) many(shipFar, at, undefined, { from: 90 });
    }
    for (let i = 0; i < lorries.length; i += 8) {
      const [row, paint] = [lorries.slice(i, i + 8), i % 16 ? [...CABS].reverse() : CABS];
      many(lorry, row, paint, sure ? { to: 32 } : undefined);
      if (sure) many(lorryFar, row, paint, { from: 32 });
    }
    add(this.tug, tug);
    add(this.boom, stacker.filter((p) => p.userData.part === 'boom').map((p) => { p.geometry.translate(0, -3.4, 3.1); return p; }));
    add(this.stacker, stacker.filter((p) => p.userData.part !== 'boom'));
    add(this.fork, forklift.filter((p) => p.userData.part === 'fork'));
    add(this.lift, forklift.filter((p) => p.userData.part !== 'fork'));
    if (stacker.length) this.stacker.visible = true;
    if (forklift.length) this.lift.visible = true;
    // The lorry at the loading bay and the yard's own tractor are the same lorry, each in its own paint
    if (lorry.length) for (const [holder, colour] of [[bay, 0x2f6b4a], [yardTruck, 0xc99a1b]] as const) {
      const own = facingX(lorry.map((p) => { const c = new THREE.Mesh(p.geometry.clone(), p.material); c.userData.surface = true; c.castShadow = c.receiveShadow = true; c.name = p.name; return c; }));
      for (const p of own) if ((p.material as THREE.Material).name === 'paint') { p.material = (p.material as THREE.MeshStandardMaterial).clone(); (p.material as THREE.MeshStandardMaterial).color.set(colour); }
      for (const plain of holder.children.filter((c) => c.userData.stand)) plain.visible = false;
      if (holder === bay) own.push(new THREE.Mesh(new THREE.BoxGeometry(9.9, 0.07, 2.4).translate(-1.95, 1.4, 0), new THREE.MeshStandardMaterial({ color: 0x6b543a, roughness: 0.95 })));
      add(holder, own);
    }
  }

  /** Where the machines are at `t` */
  private pose(t: number): void {
    const { stackA: a, stackB: b, forklift } = this.o;
    // --- The stacker: off one stack, back, round, onto the other; the next time the other way. 46 s each way
    const EACH = 46;
    const turn = Math.floor(this.stacked / EACH);
    const u = (this.stacked % EACH) / EACH;
    const back = turn % 2 === 1;
    const REACH = 7.4;
    // From facing A (+x) to facing B (+z): it backs off, swings round, and comes up to the other
    const w = back ? 1 - u : u;
    const from = { x: a.x - REACH, z: a.z };
    const to = { x: b.x, z: b.z - REACH };
    const hub = { x: from.x - 4.5, z: from.z };
    const x = w < 0.45 ? track([[0, from.x], [0.2, from.x], [0.42, hub.x], [0.45, hub.x]], w) : track([[0.45, hub.x], [0.62, to.x], [1, to.x]], w);
    const z = w < 0.45 ? from.z : track([[0.45, hub.z], [0.62, to.z - 3.2], [0.72, to.z - 3.2], [0.86, to.z], [1, to.z]], w);
    const yaw = track([[0, Math.PI / 2], [0.42, Math.PI / 2], [0.63, 0], [1, 0]], w);
    this.stacker.position.set(x, 0, z);
    this.stacker.rotation.y = yaw;
    // How high the box's floor is: lifted off the one, carried low, set down on the other (up and over the box left under it, both times)
    const REST = BOX_H;
    const floor = track([[0, REST], [0.1, REST + 0.9], [0.3, REST + 0.9], [0.4, 1.1], [0.56, 1.1], [0.68, REST + 0.9], [0.88, REST + 0.9], [0.95, REST], [1, REST]], u);
    const top = floor + BOX_H + 0.42;
    const long = 9.9;
    // (the boom runs in and out, so that the box goes straight up)
    const angle = Math.asin(Math.min(0.85, Math.max(-0.05, (top + 0.5 - 3.4) / long)));
    this.boom.position.set(0, 3.4, -3.1);
    this.boom.rotation.x = -angle;
    this.boom.scale.z = (REACH + 3.1) / (Math.cos(angle) * long);
    this.grab.position.set(0, top, REACH);
    this.grab.rotation.y = Math.PI / 2;
    this.held.visible = u < 0.955;
    this.carriesLow = this.held.visible && floor < 1.9;
    if (turn !== this.round) {
      this.round = turn;
      const colour = containerMaterial(turn % 2 ? 6 : 3);
      this.held.material = colour;
      // The box left on the one is the box it goes back for
      this.loose[0].material = this.loose[1].material = colour;
    }
    this.loose[0].position.set(a.x, REST, a.z);
    this.loose[1].position.set(b.x, REST, b.z);
    this.loose[1].rotation.y = Math.PI / 2;
    this.loose[0].visible = back && u >= 0.955;
    this.loose[1].visible = !back && u >= 0.955;

    // --- The forklift: a pallet across, back for the next
    const v = (this.lifted % 30) / 30;
    const [[fx, fz], [tx, tz]] = [forklift.from, forklift.to];
    const go = track([[0, 0], [0.08, 0], [0.42, 1], [0.52, 1], [0.92, 0], [1, 0]], v);
    this.lift.position.set(fx + (tx - fx) * go, 0, fz + (tz - fz) * go);
    this.lift.rotation.y = Math.atan2(tx - fx, tz - fz);
    const up = track([[0, 0], [0.07, 0.22], [0.44, 0.22], [0.5, 0], [1, 0]], v);
    this.fork.position.y = up;
    this.pallet.visible = v < 0.51;
    this.pallet.position.set(0, up + 0.13, 1.72);

    // --- The tug, riding at her line off the ship at anchor
    this.tug.position.set(this.o.tug.x + Math.sin(t * 0.021) * 9, -0.9 + Math.sin(t * 0.9) * 0.05, this.o.tug.z + Math.sin(t * 0.03) * 16);
    this.tug.rotation.set(Math.sin(t * 0.8) * 0.012, Math.cos(t * 0.03) > 0 ? 0.2 : 0.2 + 0.0001, Math.sin(t * 0.63) * 0.02);

    // --- Welding at the crane's foot: in bursts
    const arc = Math.sin(t * 0.9) > 0.1;
    this.spark.visible = arc && Math.sin(t * 61) > -0.4;
    this.spark.scale.setScalar(0.6 + Math.abs(Math.sin(t * 47)) * 0.9);
  }

  /** `near`: the port is close enough to be looked at */
  public update(delta: number, near: boolean, eye?: THREE.Vector3, player?: THREE.Vector3): void {
    this.time += delta;
    const inWay = (o: THREE.Object3D, tail: number, nose: number, side: number): boolean => {
      if (!player) return false;
      const [dx, dz, c, s] = [player.x - o.position.x, player.z - o.position.z, Math.cos(o.rotation.y), Math.sin(o.rotation.y)];
      const ahead = dx * s + dz * c;
      return ahead > tail && ahead < nose && Math.abs(dx * c - dz * s) < side;
    };
    if (!inWay(this.stacker, -7.5, 5.5, 2.8) && !(this.carriesLow && inWay(this.stacker, 5.5, 10.5, 4))) this.stacked += delta;
    if (!inWay(this.lift, -3.5, 4.5, 1.1)) this.lifted += delta;
    if (!this.asked && near) {
      this.asked = true;
      void this.fetch();
    }
    if (!near) return;
    this.pose(this.time);
    if (eye) for (const o of this.byDistance) {
      const d = Math.hypot(eye.x - o.x, eye.z - o.z) - o.r;
      o.mesh.visible = d >= o.from && d < o.to;
    }
  }

  public place(x: number, y: number, z: number): void {
    this.spark.position.set(x, y, z);
  }
}
