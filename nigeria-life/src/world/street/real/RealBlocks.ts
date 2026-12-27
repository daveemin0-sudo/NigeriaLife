import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import type { Body } from '../../density/CityFabric';
import type { TreeAt } from '../../kit/Trees';
import { SIDE_STREETS } from '../../density/StreetLayout';
import { seededRandom } from '../../../graphics/MeshBaker';
import { nextFrame, sheetMaterial, surfaceMaterial, type StreetPictures } from './StreetSurfaces';
import MODELS from './blocks.json';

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

interface Stood {
  model: number;
  x: number;
  z: number;
  /** How far its walls are from its middle */
  reach: number;
  near: boolean;
}

/** A shape as it stands in its file, in metres and with nothing left packed (every shape in a batch must be written alike) */
function unpacked(mesh: THREE.Mesh, names: string[]): THREE.BufferGeometry {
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
  /** Fronts with balconies over the shop */
  private readonly ledges: Array<{ body: Body; front: { dx: number; dz: number }; out: number }> = [];
  private readonly trees: Array<{ geometry: THREE.BufferGeometry; matrix: THREE.Matrix4 }> = [];
  private crowns: THREE.InstancedMesh | null = null;
  private readonly lookedFrom = new THREE.Vector3(Infinity, 0, 0);

  constructor() {
    this.group.name = 'real blocks';
  }

  public async load(url: string, looks: { pics: StreetPictures; signs: THREE.Texture; leaves: THREE.Material }, bodies: Body[], trees: Grown[]): Promise<void> {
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
    const size = (list: THREE.BufferGeometry[]) => [list.reduce((n, g) => n + g.getAttribute('position').count, 0), list.reduce((n, g) => n + g.index!.count, 0)] as const;
    const walls = (this.walls = new THREE.BatchedMesh(bodies.length + trees.length, ...size([...near, ...this.plain, trunks.palm, trunks.almond]), surfaceMaterial(looks.pics)));
    const sheets = (this.sheets = new THREE.BatchedMesh(bodies.length, ...size(over), sheetMaterial(looks.signs, 'over')));
    for (const b of [walls, sheets]) {
      b.sortObjects = false;
      b.receiveShadow = true;
      b.frustumCulled = false;
    }
    walls.name = 'real blocks';
    sheets.name = 'real blocks, signs';
    sheets.renderOrder = 1;
    MODELS.forEach((_, i) => this.shapes.push({ near: walls.addGeometry(near[i]), far: walls.addGeometry(this.plain[i]), sheet: sheets.addGeometry(over[i]) }));
    this.put(bodies);
    this.grow(trees, trunks, unpacked(mesh('things_tree'), []), looks.leaves);
    this.group.add(walls, sheets);
  }

  /** Each building of the city gets the model nearest to it in kind, height and size, turned to its street */
  private put(bodies: Body[]): void {
    const rand = seededRandom(20270101);
    const turn = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    const m = new THREE.Matrix4();
    const tint = new THREE.Color();
    for (const b of bodies) {
      const w = b.maxX - b.minX;
      const d = b.maxZ - b.minZ;
      const [x, z] = [(b.minX + b.maxX) / 2, (b.minZ + b.maxZ) / 2];
      const front = b.front ?? this.nearestStreet(x, z);
      const along = front.dx !== 0 ? d : w;
      const deep = front.dx !== 0 ? w : d;
      // (made deeper, a model's balconies and awnings would reach further out as well)
      const fits = (i: number) => Math.abs(Math.log(along / MODELS[i].w)) + Math.abs(Math.log(deep / MODELS[i].d)) + Math.max(0, Math.log(deep / MODELS[i].d));
      const alike = MODELS.map((_, i) => i).filter((i) => MODELS[i].kind === b.kind && MODELS[i].floors === b.floors);
      const best = Math.min(...alike.map(fits));
      const options = alike.filter((i) => fits(i) < best + 0.35);
      const model = options[Math.floor(rand() * options.length)];
      const it = MODELS[model];
      turn.setFromAxisAngle(up, Math.atan2(front.dz, -front.dx));
      m.compose(new THREE.Vector3(x, 0, z), turn, new THREE.Vector3(deep / it.d, b.height / it.h, along / it.w));
      // No two quite alike: a little warmer, cooler, darker
      const k = 0.82 + rand() * 0.3;
      const warm = (rand() - 0.5) * 0.16;
      tint.setRGB(k * (1 + warm), k, k * (1 - warm));
      const id = this.walls!.addInstance(this.shapes[model].far);
      this.walls!.setMatrixAt(id, m);
      this.walls!.setColorAt(id, tint);
      const over = this.sheets!.addInstance(this.shapes[model].sheet);
      this.sheets!.setMatrixAt(over, m);
      this.sheets!.setVisibleAt(over, false);
      if (it.balcony) this.ledges.push({ body: b, front, out: deep / it.d });
      this.stood.push({ model, x, z, reach: Math.max(w, d) / 2, near: false });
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
      const on = this.ledges.find(({ body: b }) => at.x > b.minX - 0.8 && at.x < b.maxX + 0.8 && at.z > b.minZ - 0.8 && at.z < b.maxZ + 0.8);
      if (!on) continue;
      m.setPosition(at.x + on.front.dx * (on.out + 0.05), at.y + 0.1, at.z + on.front.dz * (on.out + 0.05));
      boards.setMatrixAt(i, m);
    }
    boards.instanceMatrix.needsUpdate = true;
  }

  /** Trees: trunks (and a palm's fronds) are drawn with the buildings, leaves cut from pictures on their own */
  private grow(trees: Grown[], trunks: Record<TreeAt['kind'], THREE.BufferGeometry>, leaves: THREE.BufferGeometry, look: THREE.Material): void {
    const shape = { palm: this.walls!.addGeometry(trunks.palm), almond: this.walls!.addGeometry(trunks.almond) };
    const up = new THREE.Vector3(0, 1, 0);
    const crowned: THREE.Matrix4[] = [];
    trees.forEach((t, n) => {
      const turn = new THREE.Quaternion().setFromAxisAngle(up, n * 2.399);
      const m = new THREE.Matrix4().compose(t.at.clone().setY(0), turn, new THREE.Vector3(t.size, t.size, t.size));
      const id = this.walls!.addInstance(shape[t.kind]);
      this.walls!.setMatrixAt(id, m);
      this.walls!.setColorAt(id, new THREE.Color(1, 1, 1).multiplyScalar(0.92 + (n % 4) * 0.05));
      if (t.kind === 'almond') crowned.push(m);
      this.trees.push({ geometry: trunks[t.kind], matrix: m });
    });
    if (!crowned.length) return;
    const crowns = new THREE.InstancedMesh(leaves, look, crowned.length);
    crowns.name = 'real leaves';
    crowns.receiveShadow = true;
    crowned.forEach((m, i) => crowns.setMatrixAt(i, m));
    crowns.computeBoundingSphere();
    this.crowns = crowns;
    this.group.add(crowns);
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
    const trunks = this.trees.map((t) => t.geometry.clone().applyMatrix4(t.matrix));
    const plain = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide });
    for (const g of trunks) {
      const trunk = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', g.getAttribute('position')).setIndex(g.index), plain);
      group.add(trunk);
    }
    if (this.crowns) {
      const map = (this.crowns.material as THREE.MeshStandardMaterial).map;
      const crowns = new THREE.InstancedMesh(this.crowns.geometry, new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide, map, alphaTest: 0.45 }), this.crowns.count);
      crowns.instanceMatrix = this.crowns.instanceMatrix;
      crowns.computeBoundingSphere();
      group.add(crowns);
    }
    const bare = this.plain.map((g) => new THREE.BufferGeometry().setAttribute('position', g.getAttribute('position')).setIndex(g.index));
    const size = (n: (g: THREE.BufferGeometry) => number) => bare.reduce((sum, g) => sum + n(g), 0);
    const all = new THREE.BatchedMesh(this.stood.length, size((g) => g.getAttribute('position').count), size((g) => g.index!.count), new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide }));
    all.sortObjects = false;
    all.frustumCulled = false;
    const ids = bare.map((g) => all.addGeometry(g));
    const m = new THREE.Matrix4();
    this.stood.forEach((s, i) => all.setMatrixAt(all.addInstance(ids[s.model]), this.walls!.getMatrixAt(i, m)));
    group.add(all);
    return group;
  }

  /** Full models close by, simple ones beyond: looked at again when the camera has moved a few steps */
  public update(eye: THREE.Vector3): void {
    if (!this.walls || !this.sheets || (eye.x - this.lookedFrom.x) ** 2 + (eye.z - this.lookedFrom.z) ** 2 < 9) return;
    this.lookedFrom.copy(eye);
    this.stood.forEach((s, i) => {
      const away = Math.hypot(s.x - eye.x, s.z - eye.z) - s.reach;
      // (a few metres' grace, so one at the edge does not change back and forth)
      const near = away < this.reach + (s.near ? 5 : 0);
      if (near === s.near) return;
      s.near = near;
      this.walls!.setGeometryIdAt(i, near ? this.shapes[s.model].near : this.shapes[s.model].far);
      this.sheets!.setVisibleAt(i, near);
    });
  }
}
