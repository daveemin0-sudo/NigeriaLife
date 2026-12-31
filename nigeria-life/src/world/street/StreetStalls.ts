import * as THREE from 'three';
import { AssetManager } from '../../assets/AssetManager';
import { assetUrl } from '../../assets/assetUrl';
import { FireAndSmoke } from './FireAndSmoke';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * The roadside stalls of a city, drawn as a few instanced meshes and opened up and packed away one
 * by one as their traders come and go. One kind of thing for every city: Lagos's side-street stalls
 * (placed by its street fabric) and Abuja's and Port Harcourt's (placed along their avenues) alike.
 *
 *   goods: an umbrella over a table stacked with goods (provisions, phone cards, clothes)
 *   food:  an umbrella over a table with a cooking pot and a cool box (akara, boli and fish, rice)
 *   suya:  a grill over glowing coals, an umbrella, and a lantern hung on the pole for the evening
 *
 * Shut, a stall's umbrella is furled on its pole and a tarpaulin tied over the table; the coals and
 * the lantern go out. Only the instances that change are written, when a trader arrives or leaves.
 *
 * Plain shapes stand there until the real ones have come (public/models/street/stalls.glb, made by tools/street/stalls.mjs).
 */
export type StallSells = 'goods' | 'food' | 'suya';

export interface StallSpot {
  x: number;
  z: number;
  /** The way the stall faces (toward the road): 0 faces +z */
  yaw: number;
  sells: StallSells;
  /** On a narrow pavement: a shallower table, so people can still get by */
  narrow?: boolean;
  /** Colours and the umbrella's turn (chosen by whoever placed it, so a placement stays as it was) */
  canopy?: number;
  goods?: number;
  spin?: number;
}

/** What each of Lagos's side-street stalls sells: most goods, a few food stalls, two suya spots */
export function lagosStallSells(index: number): StallSells {
  if (index % 9 === 4 || index % 9 === 7) return 'food';
  if (index % 11 === 6) return 'suya';
  return 'goods';
}

const CANOPIES = [0xdc2626, 0x16a34a, 0xfacc15, 0x2563eb, 0xf97316, 0xffffff, 0xdb2777];
const GOODS = [0xf59e0b, 0xef4444, 0x22c55e, 0xfde047, 0xf8fafc];
const TARP = new THREE.Color(0x1d4ed8);
const WOOD = new THREE.Color(0x8b5a2b);
const STEEL = new THREE.Color(0x4b5563);

/** The shapes, plain numbers and all, shared by every street */
let shapes: Promise<Map<string, THREE.BufferGeometry> | null> | null = null;
export function stallShapes(): Promise<Map<string, THREE.BufferGeometry> | null> {
  return (shapes ??= AssetManager.getInstance().instantiate(assetUrl('models/street/stalls.glb')).then((scene) => {
    if (!scene) return null;
    scene.updateMatrixWorld(true);
    const out = new Map<string, THREE.BufferGeometry>();
    scene.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      const g = new THREE.BufferGeometry();
      for (const name of ['position', 'normal', 'color']) {
        const a = mesh.geometry.getAttribute(name);
        const plain = new Float32Array(a.count * 3);
        for (let i = 0; i < a.count; i++) plain.set([a.getX(i), a.getY(i), a.getZ(i)], i * 3);
        g.setAttribute(name, new THREE.BufferAttribute(plain, 3));
      }
      g.setIndex(new THREE.BufferAttribute(new Uint16Array(mesh.geometry.index!.array), 1));
      g.applyMatrix4(mesh.matrixWorld);
      out.set(mesh.name, g);
    });
    return out;
  }).catch(() => null));
}
export const stallLook = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, metalness: 0.05, side: THREE.DoubleSide });
/** Coals and lanterns light themselves: they are seen at night, and breathe a little */
export const coalLook = new THREE.MeshBasicMaterial({ vertexColors: true });
/** What the pavement stands above the road */
const GROUND = 0.25;
/** Where the suya man's umbrella stands: at the end of the drum away from his board, a little to his side of it */
const besideTheDrum = (x: number, z: number, yaw: number): [number, number] => [x - Math.cos(yaw) * 0.74 - Math.sin(yaw) * 0.2, z + Math.sin(yaw) * 0.74 - Math.cos(yaw) * 0.2];
/** How far in from the pole his lantern hangs, over the meat */
const LANTERN = 0.4;

/**
 * One suya stand by itself, facing +z where it stands (the big street's own, which is always at work): the drum, the
 * board, the umbrella and the lantern's frame in one piece, and the coals and the flame, which light themselves, in another.
 */
export function suyaStand(got: Map<string, THREE.BufferGeometry>, canopy = 0x9c3a1c): { things: THREE.BufferGeometry; glow: THREE.BufferGeometry } {
  const piece = (name: string, x = 0, y = 0, z = 0, tint = 0xffffff) => {
    const g = got.get(name)!.clone().translate(x, y, z);
    const [c, t] = [g.getAttribute('color'), new THREE.Color(tint)];
    for (let i = 0; i < c.count; i++) c.setXYZ(i, c.getX(i) * t.r, c.getY(i) * t.g, c.getZ(i) * t.b);
    return g;
  };
  const [x, z] = besideTheDrum(0, 0, 0);
  return {
    things: mergeGeometries([piece('suya'), piece('pole', x, 0, z), piece('umbrella', x, 0, z, canopy), piece('ribs', x, 0, z), piece('lantern', x + LANTERN, 1.72, z)]),
    glow: mergeGeometries([piece('coals'), piece('flame', x + LANTERN, 1.72, z)]),
  };
}
/** Where Mallam Bisi's stand is on Broad Street, by the kerb beside the footbridge stairs, two metres left between them for people to pass */
export const SUYA_STAND = { x: -8.05, z: 16.5 };
const CLOTHS = [0x3f6fae, 0x9c3a3a, 0x3f7d58, 0xb98a3a, 0xd9d3c4, 0x6b4a7d];
/** What is laid out at the stalls that sell goods, one after another */
const LAID = ['provisions', 'fruit', 'phones', 'fruit', 'clothes', 'provisions'];

interface Part {
  mesh: THREE.InstancedMesh;
  open: THREE.Matrix4[];
  colors: (THREE.Color | null)[];
}

/** Where each stall's parts are in the meshes (-1: it has none of that part) */
interface Stall {
  spot: StallSpot;
  deep: number;
  canopy: number;
  top: number;
  extra: number[];
  glow: number[];
  open: boolean;
  /** Of the real shapes: what stands there open, and what shut */
  shown?: { open: number[]; shut: number[]; fire: number };
}

export class StreetStalls {
  public readonly group = new THREE.Group();
  /** The tables, as boxes on the ground (what the player and drivers do not pass through) */
  public readonly boxes: Array<{ minX: number; maxX: number; minZ: number; maxZ: number }> = [];
  private readonly stalls: Stall[] = [];
  private canopyPart!: Part;
  private topPart!: Part;
  private glowPart!: Part;
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly up = new THREE.Vector3(0, 1, 0);
  private real: { things: THREE.BatchedMesh; glow: THREE.BatchedMesh | null; fire: FireAndSmoke | null } | null = null;

  constructor(spots: readonly StallSpot[]) {
    // Drawn things only: the street's own lists say what is solid (see `boxes`)
    this.group.userData.streetLife = true;
    const poles: THREE.Matrix4[] = [];
    const tables: THREE.Matrix4[] = [];
    const canopies: THREE.Matrix4[] = [];
    const canopyColors: THREE.Color[] = [];
    const tops: THREE.Matrix4[] = [];
    const topColors: THREE.Color[] = [];
    const pots: THREE.Matrix4[] = [];
    const potColors: THREE.Color[] = [];
    const glows: THREE.Matrix4[] = [];
    spots.forEach((spot, i) => {
      const { x, z, yaw } = spot;
      const deep = spot.narrow ? 0.6 : 0.8;
      const fx = Math.sin(yaw);
      const fz = Math.cos(yaw);
      const stall: Stall = { spot, deep, canopy: canopies.length, top: tops.length, extra: [], glow: [], open: true };
      poles.push(this.mat(x, 0, z, 0.07, 2.3, 0.07));
      canopies.push(this.mat(x, 2.1, z, 1.25, 0.55, 1.25, spot.spin ?? i * 1.3));
      canopyColors.push(new THREE.Color(spot.canopy ?? (spot.sells === 'suya' ? 0x7c2d12 : CANOPIES[i % CANOPIES.length])));
      tables.push(this.mat(x, 0.28, z, 1.3, 0.7, deep, yaw));
      if (spot.sells === 'goods') {
        tops.push(this.mat(x, 0.98, z, 1.05, 0.22, deep - 0.2, yaw));
        topColors.push(new THREE.Color(spot.goods ?? GOODS[i % GOODS.length]));
      } else if (spot.sells === 'food') {
        // A tray of food on one side, the pot and the cool box beside it
        tops.push(this.mat(x - Math.cos(yaw) * 0.3, 0.98, z + Math.sin(yaw) * 0.3, 0.55, 0.08, deep - 0.25, yaw));
        topColors.push(new THREE.Color(0xf59e0b));
        stall.extra.push(pots.length);
        pots.push(this.mat(x + Math.cos(yaw) * 0.32, 0.98, z - Math.sin(yaw) * 0.32, 0.36, 0.34, 0.36));
        potColors.push(new THREE.Color(0x52525b));
        stall.extra.push(pots.length);
        pots.push(this.mat(x - fx * 0.7 + Math.cos(yaw) * 0.5, 0, z - fz * 0.7 - Math.sin(yaw) * 0.5, 0.5, 0.45, 0.5));
        potColors.push(new THREE.Color(0x2563eb));
      } else {
        // Suya: sticks of meat on the grill over the coals, and a lantern on the pole
        tops.push(this.mat(x, 0.99, z, 1.0, 0.06, deep - 0.3, yaw));
        topColors.push(new THREE.Color(0x92400e));
        stall.glow.push(glows.length);
        glows.push(this.mat(x, 0.93, z, 1.05, 0.06, deep - 0.25, yaw));
        stall.glow.push(glows.length);
        glows.push(this.mat(x + fx * 0.05, 1.75, z + fz * 0.05, 0.16, 0.22, 0.16));
      }
      this.stalls.push(stall);
      // The table, whichever way it is turned
      const alongX = Math.abs(Math.cos(yaw)) > 0.5;
      const half = deep / 2;
      this.boxes.push({ minX: x - (alongX ? 0.65 : half), maxX: x + (alongX ? 0.65 : half), minZ: z - (alongX ? half : 0.65), maxZ: z + (alongX ? half : 0.65) });
    });

    const unitBox = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
    const unitCylinder = new THREE.CylinderGeometry(0.5, 0.5, 1, 10).translate(0, 0.5, 0);
    const unitCone = new THREE.ConeGeometry(1, 1, 8, 1).translate(0, 0.5, 0);
    const solid = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 });
    this.part(unitCylinder, solid, poles, poles.map(() => STEEL), true);
    this.part(unitBox, solid, tables, tables.map(() => WOOD), true);
    this.canopyPart = this.part(unitCone, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8, side: THREE.DoubleSide, flatShading: true }), canopies, canopyColors, true);
    this.topPart = this.part(unitBox, solid, tops, topColors, false);
    this.part(unitCylinder, solid, pots, potColors, false);
    // Coals and lanterns light themselves: they are seen at night
    this.glowPart = this.part(unitBox, new THREE.MeshBasicMaterial({ color: 0xff8a3d }), glows, glows.map(() => null), false);
    void stallShapes().then((got) => got && spots.length && this.become(got));
  }

  /** The real shapes in the plain ones' place: all of them one draw, each left out when it is off the screen */
  private become(got: Map<string, THREE.BufferGeometry>): void {
    const plain = [...this.group.children];
    const uses: Array<{ i: number; piece: string; tint?: number; at: THREE.Matrix4; when: 'open' | 'shut' | 'both'; glow?: boolean }> = [];
    const fires: Array<{ x: number; y: number; z: number; long: number; yaw: number; high?: number; smoke: number }> = [];
    this.stalls.forEach((st, i) => {
      const { x, z, yaw, sells, narrow } = st.spot;
      const wide = narrow ? 0.8 : 1;
      const put = (piece: string, when: 'open' | 'shut' | 'both' = 'open', tint?: number, turn = yaw, y = GROUND, deep = wide, glow = false) => uses.push({ i, piece, when, tint, glow, at: this.mat(x, y, z, 1, 1, deep, turn) });
      const canopy = st.spot.canopy ?? (sells === 'suya' ? 0x9c3a1c : CANOPIES[i % CANOPIES.length]);
      // (a suya man plants his by the end of the drum: through the middle, as at a table, it would stand in the fire)
      const [px, pz] = sells === 'suya' ? besideTheDrum(x, z, yaw) : [x, z];
      const plant = (piece: string, when: 'open' | 'shut' | 'both', tint: number | undefined, turn: number) => uses.push({ i, piece, when, tint, at: this.mat(px, GROUND, pz, 1, 1, 1, turn) });
      plant('pole', 'both', undefined, 0);
      plant('umbrella', 'open', canopy, st.spot.spin ?? i * 1.3);
      plant('ribs', 'open', undefined, st.spot.spin ?? i * 1.3);
      plant('furled', 'shut', canopy, 0);
      put('tarp', 'shut', [0x2450a0, 0x2f6b4a, 0x8a8578][i % 3]);
      if (sells === 'suya') {
        put('suya');
        put('coals', 'open', undefined, yaw, GROUND, wide, true);
        const at = [px + Math.cos(yaw) * LANTERN, pz - Math.sin(yaw) * LANTERN];
        for (const piece of ['lantern', 'flame']) uses.push({ i, piece, when: 'open', glow: piece === 'flame', at: this.mat(at[0], GROUND + 1.72, at[1], 1, 1, 1, yaw) });
        st.shown = { open: [], shut: [], fire: fires.length };
        fires.push({ x, y: GROUND + 0.84, z, long: 0.9, yaw, smoke: 1 });
        return;
      }
      put('table', 'both');
      const laid = sells === 'food' ? 'food' : LAID[(i * 5 + 2) % LAID.length];
      put(laid);
      if (laid !== 'fruit' && laid !== 'food') put('cloth', 'open', CLOTHS[(i * 7 + 3) % CLOTHS.length]);
      st.shown = { open: [], shut: [], fire: sells === 'food' ? fires.length : -1 };
      if (sells === 'food') fires.push({ x: x - Math.cos(yaw) * 0.36 - Math.sin(yaw) * 0.66 * wide, y: GROUND + 0.05, z: z + Math.sin(yaw) * 0.36 - Math.cos(yaw) * 0.66 * wide, long: 0.2, yaw, high: 0.05, smoke: 0.55 });
    });
    const batch = (glow: boolean, look: THREE.Material) => {
      const mine = uses.filter((u) => !!u.glow === glow);
      if (!mine.length) return null;
      const kinds = [...new Set(mine.map((u) => u.piece))];
      const size = (of: (g: THREE.BufferGeometry) => number) => kinds.reduce((n, k) => n + of(got.get(k)!), 0);
      const all = new THREE.BatchedMesh(mine.length, size((g) => g.getAttribute('position').count), size((g) => g.index!.count), look);
      const ids = new Map(kinds.map((k) => [k, all.addGeometry(got.get(k)!)]));
      const tint = new THREE.Color();
      for (const u of mine) {
        const id = all.addInstance(ids.get(u.piece)!);
        all.setMatrixAt(id, u.at);
        if (!glow) all.setColorAt(id, tint.setHex(u.tint ?? 0xffffff));
        const shown = this.stalls[u.i].shown!;
        const key = glow ? -1 - id : id;
        if (u.when !== 'shut') shown.open.push(key);
        if (u.when !== 'open') shown.shut.push(key);
      }
      all.name = glow ? 'coals and lanterns' : 'stalls';
      all.userData.surface = true;
      // (it knows itself which of its stalls the real street has taken over)
      all.userData.streetLife = 'moving';
      all.castShadow = false;
      all.receiveShadow = !glow;
      all.layers.mask = plain[0].layers.mask;
      this.group.add(all);
      return all;
    };
    const things = batch(false, stallLook)!;
    const glow = batch(true, coalLook);
    const fire = fires.length ? new FireAndSmoke(fires) : null;
    if (fire) {
      fire.userData.streetLife = 'moving';
      fire.layers.mask = plain[0].layers.mask;
      this.group.add(fire);
    }
    this.real = { things, glow, fire };
    // (the plain ones are kept, unseen: other things measure the street by them)
    for (const o of plain) o.visible = false;
    this.stalls.forEach((_, i) => this.show(i));
  }

  private show(i: number): void {
    const st = this.stalls[i];
    if (!this.real || !st.shown) return;
    const { things, glow, fire } = this.real;
    const gone = !!this.isElsewhere?.(st.spot.x, st.spot.z);
    const on = new Set(gone ? [] : st.open ? st.shown.open : st.shown.shut);
    for (const id of new Set([...st.shown.open, ...st.shown.shut])) {
      if (id < 0) glow?.setVisibleAt(-1 - id, on.has(id));
      else things.setVisibleAt(id, on.has(id));
    }
    if (st.shown.fire >= 0) fire?.light(st.shown.fire, st.open && !gone);
  }

  /** Stalls that something else draws (the real street has its own) */
  public set elsewhere(is: ((x: number, z: number) => boolean) | undefined) {
    this.isElsewhere = is;
    this.stalls.forEach((_, i) => this.show(i));
  }
  public get elsewhere(): ((x: number, z: number) => boolean) | undefined {
    return this.isElsewhere;
  }
  private isElsewhere?: (x: number, z: number) => boolean;

  public get count(): number {
    return this.stalls.length;
  }

  public isOpen(i: number): boolean {
    return this.stalls[i]?.open ?? false;
  }

  public sells(i: number): StallSells | undefined {
    return this.stalls[i]?.spot.sells;
  }

  /** Opens a stall up, or packs it away (a handful of instance writes) */
  public setOpen(i: number, open: boolean): void {
    const st = this.stalls[i];
    if (!st || st.open === open) return;
    st.open = open;
    this.show(i);
    if (this.elsewhere?.(st.spot.x, st.spot.z)) return;
    const { x, z, yaw } = st.spot;
    const c = this.canopyPart;
    const t = this.topPart;
    if (open) {
      c.mesh.setMatrixAt(st.canopy, c.open[st.canopy]);
      t.mesh.setMatrixAt(st.top, t.open[st.top]);
      if (t.colors[st.top]) t.mesh.setColorAt(st.top, t.colors[st.top]!);
      for (const g of st.glow) this.glowPart.mesh.setMatrixAt(g, this.glowPart.open[g]);
    } else {
      c.mesh.setMatrixAt(st.canopy, this.mat(x, 1.2, z, 0.13, 1.15, 0.13));
      t.mesh.setMatrixAt(st.top, this.mat(x, 0.97, z, 1.4, 0.1, st.deep + 0.1, yaw));
      t.mesh.setColorAt(st.top, TARP);
      for (const g of st.glow) this.glowPart.mesh.setMatrixAt(g, this.m.makeScale(0, 0, 0));
    }
    c.mesh.instanceMatrix.needsUpdate = true;
    t.mesh.instanceMatrix.needsUpdate = true;
    if (t.mesh.instanceColor) t.mesh.instanceColor.needsUpdate = true;
    if (st.glow.length) this.glowPart.mesh.instanceMatrix.needsUpdate = true;
  }

  private part(geo: THREE.BufferGeometry, material: THREE.Material, mats: THREE.Matrix4[], colors: (THREE.Color | null)[], cast: boolean): Part {
    const mesh = new THREE.InstancedMesh(geo, material, Math.max(1, mats.length));
    mesh.count = mats.length;
    mats.forEach((mat, i) => {
      mesh.setMatrixAt(i, mat);
      if (colors[i]) mesh.setColorAt(i, colors[i]!);
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.castShadow = cast;
    mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    mesh.visible = mats.length > 0;
    this.group.add(mesh);
    return { mesh, open: mats.map((mat) => mat.clone()), colors };
  }

  private mat(px: number, py: number, pz: number, sx: number, sy: number, sz: number, yaw = 0): THREE.Matrix4 {
    this.q.setFromAxisAngle(this.up, yaw);
    return new THREE.Matrix4().compose(new THREE.Vector3(px, py, pz), this.q, new THREE.Vector3(sx, sy, sz));
  }
}
