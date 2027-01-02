import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import type { Body } from '../../density/CityFabric';
import type { TreeAt } from '../../kit/Trees';
import type { VillaSpot } from '../../quarters/Villas';
import { SIDE_STREETS } from '../../density/StreetLayout';
import { seededRandom } from '../../../graphics/MeshBaker';
import { nextFrame, sheetMaterial, surfaceMaterial, type StreetPictures } from './StreetSurfaces';
import SHAPES from './blocks.json';

const MODELS = SHAPES as Array<{ id: string; kind: string; floors: number; w: number; d: number; h: number; balcony: boolean; smart?: boolean }>;

/**
 * The buildings of the rest of Lagos in the look of Broad Street: seventeen of them, built beforehand from the same
 * photographs (tools/street/blocks.mjs), stood where the city put its plain ones and made to the size of each plot.
 * Each has a full model for close by and a simple one for further off. All of them together are two draws.
 */

/** The photo places in the file are parts of this many photos (tools/street/make-blocks.mjs) */
const UV_SPAN = 48;

/** A tree and the spot in the city it grows on */
export interface Grown extends TreeAt {
  at: THREE.Vector3;
}

/** Buildings and trees of a stretch of road that comes and goes with the player */
export interface Passing {
  fronts: Front[];
  stood: Stood[];
  grown: Standing[];
}

interface Standing {
  kind: TreeAt['kind'];
  x: number;
  z: number;
  trunk: number;
  crown: number;
  size: number;
  shown: boolean;
  near: boolean;
  /** Its shade's own two */
  shade?: [number, number];
}

interface Stood {
  /** Which of the walls, the signs and the shade it is */
  wall: number;
  over: number;
  shade?: number;
  model: number;
  x: number;
  z: number;
  /** How far its walls are from its middle */
  reach: number;
  near: boolean;
  /** Near enough to be seen at all */
  shown: boolean;
}

/** A shape as it stands in its file, in metres and with nothing left packed (every shape in a batch must be written alike) */
export function unpacked(mesh: THREE.Mesh, names: string[]): THREE.BufferGeometry {
  mesh.updateMatrix();
  const from = mesh.geometry;
  const out = new THREE.BufferGeometry();
  out.setIndex(new THREE.BufferAttribute(Uint32Array.from(from.index!.array), 1));
  const count = from.getAttribute('position').count;
  const v = new THREE.Vector3();
  const at = new Float32Array(count * 3);
  const uv = new Float32Array(count * 2);
  const normal = new Int8Array(count * 4);
  const colour = new Uint8Array(count * 4);
  const [P, N, U, C] = ['position', 'normal', 'uv', 'color'].map((n) => from.getAttribute(n));
  for (let i = 0; i < count; i++) {
    v.fromBufferAttribute(P, i).applyMatrix4(mesh.matrix).toArray(at, i * 3);
    v.fromBufferAttribute(N, i).normalize();
    normal.set([v.x * 127, v.y * 127, v.z * 127], i * 4);
    uv.set([U.getX(i) * UV_SPAN, U.getY(i) * UV_SPAN], i * 2);
    colour.set([C.getX(i) * 255, C.getY(i) * 255, C.getZ(i) * 255, C.getW(i) * 255], i * 4);
  }
  out.setAttribute('position', new THREE.BufferAttribute(at, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(normal, 4, true));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  out.setAttribute('color', new THREE.BufferAttribute(colour, 4, true));
  if (names.includes('_layer')) {
    const layer = from.getAttribute('_layer');
    out.setAttribute('_layer', new THREE.BufferAttribute(Float32Array.from({ length: count }, (_, i) => layer.getX(i)), 1));
  }
  return out;
}

/** How the walls of a place are painted: every colour, or all of them the one */
export type Paint = 'many' | readonly [number, number, number];

/** What the sun has left of the paint on people's walls */
const PAINTS = [[1, 1, 1], [1.06, 1, 0.84], [0.88, 0.98, 1.08], [1.08, 0.9, 0.85], [1.06, 0.93, 0.74], [0.92, 1.04, 0.9], [1, 1, 1], [1.1, 1.06, 1]].map(([r, g, b]) => new THREE.Color(r, g, b));

/** Trees that places along the long road may still bring once they are drawn */
const ROOM = 700;
/** And as many of each as may come and go with the player along the road to Epe */
const PASSING = { bodies: 2000, trees: 1800 };
/** Buildings and trees further away than this along the ground are not drawn */
const SEEN = 340;
/** A building is drawn only while the whole of it is within this: the camera sees 300 m */
const WHOLE = 299;

export interface Front {
  body: Body;
  dx: number;
  dz: number;
  out: number;
  /** One of the smart ones: offices and flats, no shops on its ground floor */
  smart: boolean;
}

export class RealBlocks {
  public readonly group = new THREE.Group();
  /** How close by the full model is drawn */
  public reach = 45;
  private walls: THREE.BatchedMesh | null = null;
  private sheets: THREE.BatchedMesh | null = null;
  private readonly shapes: Array<{ near: number; far: number; sheet: number }> = [];
  private readonly stood: Stood[] = [];
  /** The simple shapes, for the shade they throw */
  private readonly plain: THREE.BufferGeometry[] = [];
  /** Every building's front, and how far a balcony hangs out over its shop */
  public readonly fronts: Front[] = [];
  private readonly trees: Array<{ kind: TreeAt['kind']; matrix: THREE.Matrix4 }> = [];
  private crowns: THREE.BatchedMesh | null = null;
  private leaves: THREE.BufferGeometry | null = null;
  private growing: { shape: Record<TreeAt['kind'], { near: number; far: number }>; trunks: Record<TreeAt['kind'], THREE.BufferGeometry>; crown: number } | null = null;
  private readonly grown: Standing[] = [];
  private readonly passing = new Set<Passing>();
  private shades: { trunks: THREE.BatchedMesh; crowns: THREE.BatchedMesh; shape: Record<TreeAt['kind'], number>; crown: number; walls?: { all: THREE.BatchedMesh; ids: number[] } } | null = null;
  /** How many of the offices and flats about a spot are smart ones (0 to 1) */
  private smart: (x: number, z: number) => number = () => 0;
  private readonly lookedFrom = new THREE.Vector3(Infinity, 0, 0);

  constructor() {
    this.group.name = 'real blocks';
  }

  public async load(url: string, looks: { pics: StreetPictures; signs: THREE.Texture; leaves: THREE.Material }, bodies: Body[], trees: Grown[], houses: readonly VillaSpot[], smart: (x: number, z: number) => number): Promise<void> {
    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);
    const file = await loader.loadAsync(url);
    const mesh = (name: string) => file.scene.getObjectByName(name) as THREE.Mesh;
    const near: THREE.BufferGeometry[] = [];
    const over: THREE.BufferGeometry[] = [];
    for (const m of MODELS) {
      near.push(unpacked(mesh(`main_${m.id}`), ['_layer']));
      this.plain.push(unpacked(mesh(`main_${m.id}_far`), ['_layer']));
      over.push(unpacked(mesh(`sheet_${m.id}`), []));
      await nextFrame();
    }
    const trunks = { palm: unpacked(mesh('main_palm'), ['_layer']), almond: unpacked(mesh('main_tree'), ['_layer']) };
    const bare = { palm: unpacked(mesh('main_palm_far'), ['_layer']), almond: unpacked(mesh('main_tree_far'), ['_layer']) };
    const size = (list: THREE.BufferGeometry[]) => [list.reduce((n, g) => n + g.getAttribute('position').count, 0), list.reduce((n, g) => n + g.index!.count, 0)] as const;
    const walls = (this.walls = new THREE.BatchedMesh(bodies.length + houses.length + trees.length + ROOM + PASSING.bodies + PASSING.trees, ...size([...near, ...this.plain, trunks.palm, trunks.almond, bare.palm, bare.almond]), surfaceMaterial(looks.pics)));
    const sheets = (this.sheets = new THREE.BatchedMesh(bodies.length + houses.length + PASSING.bodies, ...size(over), sheetMaterial(looks.signs, 'over')));
    for (const b of [walls, sheets]) {
      b.sortObjects = false;
      b.receiveShadow = true;
      b.frustumCulled = false;
    }
    walls.name = 'real blocks';
    sheets.name = 'real blocks, signs';
    sheets.renderOrder = 1;
    MODELS.forEach((_, i) => this.shapes.push({ near: walls.addGeometry(near[i]), far: walls.addGeometry(this.plain[i]), sheet: sheets.addGeometry(over[i]) }));
    this.smart = smart;
    this.put(bodies, this.stood, this.fronts);
    this.house(houses, this.stood);
    this.grow(trees, trunks, bare, unpacked(mesh('things_tree'), []), looks.leaves);
    this.group.add(walls, sheets);
  }

  /** Each building of the city gets the model nearest to it in kind, height and size, turned to its street */
  private put(bodies: readonly Body[], stood: Stood[], fronts: Front[], seed = 20270101, paint?: Paint): void {
    const { smart } = this;
    const rand = seededRandom(seed);
    const turn = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    const m = new THREE.Matrix4();
    const tint = new THREE.Color();
    let last = -1;
    let before: Body | null = null;
    for (const b of bodies) {
      const w = b.maxX - b.minX;
      const d = b.maxZ - b.minZ;
      const [x, z] = [(b.minX + b.maxX) / 2, (b.minZ + b.maxZ) / 2];
      const front = b.front ?? this.nearestStreet(x, z);
      const along = front.dx !== 0 ? d : w;
      const deep = front.dx !== 0 ? w : d;
      // (made deeper, a model's balconies and awnings would reach further out as well)
      const fits = (i: number) => Math.abs(Math.log(along / MODELS[i].w)) + Math.abs(Math.log(deep / MODELS[i].d)) + Math.max(0, Math.log(deep / MODELS[i].d));
      const share = smart(x, z);
      // (a place of more than one part is one building: every part wears the same)
      const same = b.named && before?.named && before.floors === b.floors && Math.abs(before.maxX - b.minX) + Math.abs(before.maxZ - b.minZ) > 0 && Math.min(Math.abs(before.maxX - b.minX), Math.abs(b.maxX - before.minX), Math.abs(before.maxZ - b.minZ), Math.abs(b.maxZ - before.minZ)) < 0.05;
      const fine = b.kind !== 'tenement' && (b.named || (share > 0 && (rand() < share || b.kind === 'tower')));
      const all = MODELS.map((_, i) => i).filter((i) => MODELS[i].kind === b.kind && MODELS[i].floors === b.floors);
      const alike = all.filter((i) => !!MODELS[i].smart === fine);
      before = b;
      const best = Math.min(...alike.map(fits));
      const options = alike.filter((i) => fits(i) < best + 0.35);
      // (never the one that stands next to it, where there is another)
      const others = options.filter((i) => i !== last);
      const model = same ? last : (others.length ? others : options)[Math.floor(rand() * (others.length || options.length))];
      last = model;
      const it = MODELS[model];
      turn.setFromAxisAngle(up, Math.atan2(front.dz, -front.dx));
      m.compose(new THREE.Vector3(x, 0, z), turn, new THREE.Vector3(deep / it.d, b.height / it.h, along / it.w));
      // No two quite alike: a little warmer, cooler, darker
      const k = it.smart ? 0.93 + rand() * 0.14 : 0.82 + rand() * 0.3;
      const warm = (rand() - 0.5) * (it.smart ? 0.08 : 0.16);
      tint.setRGB(k * (1 + warm), k, k * (1 - warm));
      // On the mainland many are painted: cream, blue, pink, ochre, green, washed out by the sun
      if ((paint === 'many' || (!paint && z < -170)) && !it.smart) tint.multiply(PAINTS[Math.floor(rand() * PAINTS.length)]);
      else if (paint && paint !== 'many' && !it.smart) tint.setRGB(k * paint[0], k * paint[1], k * paint[2]);
      const id = this.walls!.addInstance(this.shapes[model].far);
      this.walls!.setMatrixAt(id, m);
      this.walls!.setColorAt(id, tint);
      const over = this.sheets!.addInstance(this.shapes[model].sheet);
      this.sheets!.setMatrixAt(over, m);
      this.sheets!.setVisibleAt(over, false);
      fronts.push({ body: b, dx: front.dx, dz: front.dz, out: it.balcony ? deep / it.d : 0, smart: !!it.smart });
      stood.push({ wall: id, over, model, x, z, reach: Math.max(w, d) / 2, near: false, shown: true });
    }
  }

  /** The big houses of Ikoyi and Banana Island, each as it was modelled, turned to its street */
  private house(houses: readonly VillaSpot[], stood: Stood[]): void {
    const first = MODELS.findIndex((m) => m.kind === 'villa');
    const m = new THREE.Matrix4();
    const turn = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    for (const h of houses) {
      const model = first + h.design;
      // (its front looks to -x in the file)
      m.compose(new THREE.Vector3(h.x, 0, h.z), turn.setFromAxisAngle(up, h.yaw + Math.PI / 2), new THREE.Vector3(1, 1, 1));
      const id = this.walls!.addInstance(this.shapes[model].far);
      this.walls!.setMatrixAt(id, m);
      this.walls!.setColorAt(id, new THREE.Color(h.tint));
      const over = this.sheets!.addInstance(this.shapes[model].sheet);
      this.sheets!.setMatrixAt(over, m);
      this.sheets!.setVisibleAt(over, false);
      stood.push({ wall: id, over, model, x: h.x, z: h.z, reach: MODELS[model].w / 2, near: false, shown: true });
    }
  }

  /** A shop's name board is hung on the balcony's edge where there is one, not on the wall behind it */
  public hang(boards: THREE.InstancedMesh | null): void {
    if (!boards) return;
    const m = new THREE.Matrix4();
    const at = new THREE.Vector3();
    for (let i = 0; i < boards.count; i++) {
      boards.getMatrixAt(i, m);
      at.setFromMatrixPosition(m);
      const on = this.fronts.find(({ body: b, out }) => out > 0 && at.x > b.minX - 0.8 && at.x < b.maxX + 0.8 && at.z > b.minZ - 0.8 && at.z < b.maxZ + 0.8);
      if (!on) continue;
      m.setPosition(at.x + on.dx * (on.out + 0.05), at.y + 0.1, at.z + on.dz * (on.out + 0.05));
      boards.setMatrixAt(i, m);
    }
    boards.instanceMatrix.needsUpdate = true;
  }

  /** Trees: trunks (and a palm's fronds) are drawn with the buildings, leaves cut from pictures on their own */
  private grow(trees: Grown[], trunks: Record<TreeAt['kind'], THREE.BufferGeometry>, bare: Record<TreeAt['kind'], THREE.BufferGeometry>, leaves: THREE.BufferGeometry, look: THREE.Material): void {
    this.leaves = leaves;
    const crowns = (this.crowns = new THREE.BatchedMesh(trees.length + ROOM + PASSING.trees, leaves.getAttribute('position').count, leaves.index!.count, look));
    crowns.name = 'real leaves';
    crowns.receiveShadow = true;
    crowns.sortObjects = false;
    crowns.frustumCulled = false;
    this.growing = { shape: { palm: { near: this.walls!.addGeometry(trunks.palm), far: this.walls!.addGeometry(bare.palm) }, almond: { near: this.walls!.addGeometry(trunks.almond), far: this.walls!.addGeometry(bare.almond) } }, trunks: bare, crown: crowns.addGeometry(leaves) };
    this.plant(trees);
    this.group.add(crowns);
  }

  /** Stands more trees in the city, at the spots where drawn ones were */
  public plant(trees: readonly Grown[], into = this.grown): void {
    if (!this.growing) return;
    const { shape, crown } = this.growing;
    const up = new THREE.Vector3(0, 1, 0);
    const [walls, crowns] = [this.walls!, this.crowns!];
    for (const t of trees) {
      const n = into.length;
      if (walls.instanceCount >= walls.maxInstanceCount) return;
      const m = new THREE.Matrix4().compose(t.at.clone().setY(0), new THREE.Quaternion().setFromAxisAngle(up, n * 2.399), new THREE.Vector3(t.size, t.size, t.size));
      if (t.low) {
        // (a crown by itself, sunk a little into the ground)
        const box = this.leaves!.boundingBox ?? (this.leaves!.computeBoundingBox(), this.leaves!.boundingBox!);
        m.scale(new THREE.Vector3(1, 0.85, 1)).multiply(new THREE.Matrix4().makeTranslation(0, -box.min.y - (box.max.y - box.min.y) * 0.16, 0));
      }
      const trunk = t.low ? -1 : walls.addInstance(shape[t.kind].far);
      if (trunk >= 0) {
        walls.setMatrixAt(trunk, m);
        walls.setColorAt(trunk, new THREE.Color(1, 1, 1).multiplyScalar(0.92 + (n % 4) * 0.05));
      }
      let head = -1;
      if (t.kind === 'almond') crowns.setMatrixAt((head = crowns.addInstance(crown)), m);
      const it: Standing = { kind: t.kind, x: t.at.x, z: t.at.z, trunk, crown: head, size: t.size, shown: true, near: false };
      into.push(it);
      if (into === this.grown) this.trees.push({ kind: t.kind, matrix: m });
      if (trunk >= 0) it.shade = this.shadeTree(t.kind, m);
    }
    this.lookedFrom.x = Infinity;
  }

  private shadeTree(kind: TreeAt['kind'], m: THREE.Matrix4): [number, number] | undefined {
    const s = this.shades;
    if (!s) return undefined;
    const trunk = s.trunks.addInstance(s.shape[kind]);
    s.trunks.setMatrixAt(trunk, m);
    const crown = kind === 'almond' ? s.crowns.addInstance(s.crown) : -1;
    if (crown >= 0) s.crowns.setMatrixAt(crown, m);
    return [trunk, crown];
  }

  /** The buildings and trees of a stretch of road the player is coming to: they stand until `clear` */
  public raise(bodies: readonly Body[], houses: readonly VillaSpot[], trees: readonly Grown[], seed: number, paint?: Paint): Passing | null {
    const many = bodies.length + houses.length;
    // (never more than there is room for: a stretch without its buildings is better than a road that stops being built)
    if (!this.walls || this.walls.instanceCount + many + trees.length > this.walls.maxInstanceCount || this.sheets!.instanceCount + many > this.sheets!.maxInstanceCount || (this.crowns && this.crowns.instanceCount + trees.length > this.crowns.maxInstanceCount)) return null;
    const s = this.shades;
    if (s && (s.trunks.instanceCount + trees.length > s.trunks.maxInstanceCount || s.crowns.instanceCount + trees.length > s.crowns.maxInstanceCount || (s.walls && s.walls.all.instanceCount + many > s.walls.all.maxInstanceCount))) return null;
    const it: Passing = { fronts: [], stood: [], grown: [] };
    this.put(bodies, it.stood, it.fronts, seed, paint);
    this.house(houses, it.stood);
    this.plant(trees, it.grown);
    const shade = this.shades?.walls;
    const m = new THREE.Matrix4();
    if (shade) for (const s of it.stood) shade.all.setMatrixAt((s.shade = shade.all.addInstance(shade.ids[s.model])), this.walls.getMatrixAt(s.wall, m));
    this.passing.add(it);
    this.lookedFrom.x = Infinity;
    return it;
  }

  public clear(it: Passing): void {
    if (!this.passing.delete(it)) return;
    for (const s of it.stood) {
      this.walls!.deleteInstance(s.wall);
      this.sheets!.deleteInstance(s.over);
      if (s.shade !== undefined) this.shades!.walls!.all.deleteInstance(s.shade);
    }
    for (const t of it.grown) {
      if (t.trunk >= 0) this.walls!.deleteInstance(t.trunk);
      if (t.crown >= 0) this.crowns!.deleteInstance(t.crown);
      if (t.shade) this.shades!.trunks.deleteInstance(t.shade[0]);
      if (t.shade && t.shade[1] >= 0) this.shades!.crowns.deleteInstance(t.shade[1]);
    }
  }

  /** The way to the closest street: a building with none in front of it still turns its face to one */
  private nearestStreet(x: number, z: number): { dx: number; dz: number } {
    let best = { dx: -Math.sign(x) || 1, dz: 0 };
    let far = Math.abs(x);
    for (const st of SIDE_STREETS) {
      const [on, off] = st.axis === 'x' ? [x, z] : [z, x];
      const past = Math.max(0, st.from - on, on - st.to);
      const away = Math.abs(off - st.fixed) + past * 2;
      if (away >= far) continue;
      far = away;
      const to = Math.sign(st.fixed - off) || 1;
      best = st.axis === 'x' ? { dx: 0, dz: to } : { dx: to, dz: 0 };
    }
    return best;
  }

  /** What throws shade: every building in its simple shape, as one draw, and the trees */
  public shade(): THREE.Object3D {
    const group = new THREE.Group();
    const bareOf = (g: THREE.BufferGeometry) => new THREE.BufferGeometry().setAttribute('position', g.getAttribute('position')).setIndex(g.index);
    if (this.growing && this.crowns) {
      const { trunks: shapes } = this.growing;
      const [palm, almond] = [bareOf(shapes.palm), bareOf(shapes.almond)];
      const leaves = this.leaves!;
      const map = (this.crowns.material as THREE.MeshStandardMaterial).map;
      const most = this.trees.length + ROOM + PASSING.trees;
      const trunks = new THREE.BatchedMesh(most, palm.getAttribute('position').count + almond.getAttribute('position').count, palm.index!.count + almond.index!.count, new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide }));
      const crowns = new THREE.BatchedMesh(most, leaves.getAttribute('position').count, leaves.index!.count, new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide, map, alphaTest: 0.45 }));
      for (const b of [trunks, crowns]) {
        b.sortObjects = false;
        b.frustumCulled = false;
      }
      this.shades = { trunks, crowns, shape: { palm: trunks.addGeometry(palm), almond: trunks.addGeometry(almond) }, crown: crowns.addGeometry(leaves) };
      for (const t of this.trees) this.shadeTree(t.kind, t.matrix);
      // (the road to Epe, when the game opens on it, stands before its shade does)
      for (const p of this.passing) for (const t of p.grown) t.shade = this.shadeTree(t.kind, this.walls!.getMatrixAt(t.trunk, new THREE.Matrix4()));
      group.add(trunks, crowns);
    }
    const bare = this.plain.map((g) => new THREE.BufferGeometry().setAttribute('position', g.getAttribute('position')).setIndex(g.index));
    const size = (n: (g: THREE.BufferGeometry) => number) => bare.reduce((sum, g) => sum + n(g), 0);
    const all = new THREE.BatchedMesh(this.stood.length + PASSING.bodies, size((g) => g.getAttribute('position').count), size((g) => g.index!.count), new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide }));
    all.sortObjects = false;
    all.frustumCulled = false;
    const ids = bare.map((g) => all.addGeometry(g));
    const m = new THREE.Matrix4();
    for (const s of this.stood) all.setMatrixAt(all.addInstance(ids[s.model]), this.walls!.getMatrixAt(s.wall, m));
    for (const p of this.passing) for (const s of p.stood) all.setMatrixAt((s.shade = all.addInstance(ids[s.model])), this.walls!.getMatrixAt(s.wall, m));
    if (this.shades) this.shades.walls = { all, ids };
    group.add(all);
    return group;
  }

  /** Full models close by, simple ones beyond: looked at again when the camera has moved a few steps */
  public update(eye: THREE.Vector3): void {
    if (!this.walls || !this.sheets || (eye.x - this.lookedFrom.x) ** 2 + (eye.z - this.lookedFrom.z) ** 2 < 9) return;
    this.lookedFrom.copy(eye);
    const look = (s: Stood) => {
      const away = Math.hypot(s.x - eye.x, s.z - eye.z) - s.reach;
      // (a few metres' grace, so one at the edge does not change back and forth)
      // Whole or not at all: past 300 m the camera cuts everything off, and half a tower would hang in the haze
      const shown = away + s.reach * 2.5 < WHOLE;
      if (shown !== s.shown) this.walls!.setVisibleAt(s.wall, (s.shown = shown));
      const near = away < this.reach + (s.near ? 5 : 0);
      if (near === s.near) return;
      s.near = near;
      this.walls!.setGeometryIdAt(s.wall, near ? this.shapes[s.model].near : this.shapes[s.model].far);
      this.sheets!.setVisibleAt(s.over, near);
    };
    this.stood.forEach(look);
    for (const p of this.passing) p.stood.forEach(look);
    for (const list of [this.grown, ...[...this.passing].map((p) => p.grown)]) for (const t of list) {
      const away = Math.max(Math.abs(t.x - eye.x), Math.abs(t.z - eye.z));
      const near = away < this.reach * 0.7 + (t.near ? 4 : 0);
      if (near !== t.near) {
        t.near = near;
        if (t.trunk >= 0) this.walls!.setGeometryIdAt(t.trunk, this.growing!.shape[t.kind][near ? 'near' : 'far']);
      }
      // (with the camera up among its leaves they are dark blades across the whole picture: that one is left out)
      const among = away < 4 * t.size && eye.y > 2.6 * t.size && eye.y < 9 * t.size;
      const shown = away < SEEN * 0.75 && !among;
      if (shown === t.shown) continue;
      t.shown = shown;
      if (t.trunk >= 0) this.walls!.setVisibleAt(t.trunk, shown);
      if (t.crown >= 0) this.crowns!.setVisibleAt(t.crown, shown);
    }
  }
}
