import * as THREE from 'three';
import { seededRandom } from '../../../graphics/MeshBaker';
import sheet from './shops.json';
import type { Front } from './RealBlocks';
import { boardMaterial } from './StreetSurfaces';

/**
 * What Lagos shops hang and paint on themselves, along the long road and its side streets: a printed board over every
 * shutter, signs and banners that stick out over the pavement, and advertisements, notices and warnings painted on the
 * bare ends of buildings. All of it is cut from one sheet (tools/street/shops.mjs), three hundred metres to a mesh.
 */
type Cell = number[];
const cells = sheet as { board: Cell[]; banner: Cell[]; small: Cell[]; wall: Cell[] };
const PIECE = 300;
/** Full strength and full light, as the street's own sheets have it */
const PLAIN = [161, 161, 161, 255];

class Hung {
  private readonly at: number[] = [];
  private readonly uv: number[] = [];
  private readonly out: number[] = [];

  /** A face `w` by `h`, its middle at (x, y, z), looking (dx, dz) */
  public face([u, v, us, vs]: Cell, x: number, y: number, z: number, w: number, h: number, dx: number, dz: number): void {
    // Its right hand as you stand and read it
    const [rx, rz] = [dz, -dx];
    const corner = (a: number, b: number) => {
      this.at.push(x + rx * a * w, y + b * h, z + rz * a * w);
      this.uv.push(u + (a + 0.5) * us, v + (0.5 - b) * vs);
      this.out.push(dx, 0, dz);
    };
    for (const [a, b] of [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]]) corner(a, b);
  }

  /** A board of some thickness, out from the wall behind it: its face and the two ends */
  public board(cell: Cell, x: number, y: number, z: number, w: number, h: number, dx: number, dz: number, thick: number): void {
    this.face(cell, x + dx * thick, y, z + dz * thick, w, h, dx, dz);
    const [rx, rz] = [dz, -dx];
    const [u, v, us, vs] = cell;
    for (const e of [-1, 1]) this.face([u + (e < 0 ? 0.01 : 0.985) * us, v + 0.1 * vs, us * 0.004, vs * 0.8], x + (rx * e * w) / 2 + (dx * thick) / 2, y, z + (rz * e * w) / 2 + (dz * thick) / 2, thick, h, rx * e, rz * e);
  }

  public get empty(): boolean {
    return !this.at.length;
  }

  public shape(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.at, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.out, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    const n = this.at.length / 3;
    const colour = new Uint8Array(n * 4);
    for (let i = 0; i < n; i++) colour.set(PLAIN, i * 4);
    g.setAttribute('color', new THREE.BufferAttribute(colour, 4, true));
    g.computeBoundingSphere();
    return g;
  }
}

export type ShopsAt = (x: number, z: number) => 'shops' | 'quiet' | null;
/** One paint for all of them: the long roads hang theirs as the player comes by */
let look: THREE.Material | null = null;

/** `quiet`: how many of the fronts away from the shops carry anything */
export function shopBoards(fronts: readonly Front[], picture: THREE.Texture, wanted: ShopsAt, seed = 5150, piece = PIECE): THREE.Group {
  const group = new THREE.Group();
  group.name = 'shop boards';
  const rand = seededRandom(seed);
  const pieces = new Map<string, Hung>();
  look ??= boardMaterial(picture);
  let last = -1;
  const next = (list: Cell[]) => {
    let i = Math.floor(rand() * list.length);
    if (list === cells.board && i === last) i = (i + 7) % list.length;
    if (list === cells.board) last = i;
    return list[i];
  };
  const taken = (x: number, z: number, not: Front) => fronts.some((f) => f !== not && x > f.body.minX - 0.1 && x < f.body.maxX + 0.1 && z > f.body.minZ - 0.1 && z < f.body.maxZ + 0.1);
  for (const f of fronts) {
    const { body: b, out, dx, dz } = f;
    if (b.kind === 'tower' || b.named || f.smart) continue;
    const [cx, cz] = [(b.minX + b.maxX) / 2, (b.minZ + b.maxZ) / 2];
    const kind = wanted(cx, cz);
    if (!kind) continue;
    const key = piece === Infinity ? 'all' : `${Math.floor(cx / piece + 0.5)},${Math.floor(cz / piece)}`;
    if (!pieces.has(key)) pieces.set(key, new Hung());
    const hung = pieces.get(key)!;
    const [long, deep] = dx !== 0 ? [b.maxZ - b.minZ, b.maxX - b.minX] : [b.maxX - b.minX, b.maxZ - b.minZ];
    // The middle of its face, and along it
    const [fx, fz] = [cx + (dx * deep) / 2, cz + (dz * deep) / 2];
    const [rx, rz] = [dz, -dx];
    const shops = Math.max(1, Math.round(long / 5.6));
    const each = long / shops;
    const reach = out ? out + 0.04 : 0.05;
    for (let i = 0; i < shops; i++) {
      if (rand() > (kind === 'shops' ? 0.86 : 0.3)) continue;
      const w = Math.min(each - 0.35, 3.4 + rand() * 1.9);
      const h = w / 5.4;
      const a = -long / 2 + each * (i + 0.5) + (rand() - 0.5) * Math.max(0, each - w - 0.2);
      const y = (b.kind === 'commercial' ? 3.2 : 2.98) + (out ? 0.42 : 0) + (rand() - 0.5) * 0.16;
      hung.board(next(cells.board), fx + rx * a + dx * reach, y, fz + rz * a + dz * reach, w, h, dx, dz, 0.1);
      // One that sticks out over the pavement, read from both ways along it
      const more = rand();
      if (kind !== 'shops' || more > 0.5) continue;
      const tall = more < 0.2 && b.floors >= 3;
      const cell = next(tall ? cells.banner : cells.small);
      const [sw, sh] = tall ? [0.72, 1.88] : [0.95, 0.73];
      const side = -long / 2 + each * i + 0.25;
      const at = reach + 0.12 + sw / 2;
      for (const e of [-1, 1]) hung.face(cell, fx + rx * (side + e * 0.03) + dx * at, tall ? 5.6 : 4.35, fz + rz * (side + e * 0.03) + dz * at, sw, sh, rx * e, rz * e);
    }
    // The ends of the building, where nothing stands against them
    for (const e of [-1, 1]) {
      const [ex, ez] = [cx + (rx * e * long) / 2, cz + (rz * e * long) / 2];
      if (taken(ex + rx * e * 1.6, ez + rz * e * 1.6, f) || rand() < 0.25) continue;
      const big = rand() < 0.55 && deep > 6;
      const cell = big ? cells.wall[Math.floor(rand() * 3)] : cells.wall[3 + Math.floor(rand() * 3)];
      const w = big ? Math.min(3.9, deep * 0.42) : 2.1;
      const h = (w * cell[3] * 1024) / (cell[2] * 2048);
      // Toward the front, where the road sees it
      const to = deep / 2 - w / 2 - 0.5 - rand() * Math.max(0, deep * 0.3 - 0.5);
      hung.face(cell, ex + dx * to + rx * e * 0.03, big ? h / 2 + 0.35 : 1.75, ez + dz * to + rz * e * 0.03, w, h, rx * e, rz * e);
    }
  }
  for (const hung of pieces.values()) {
    if (hung.empty) continue;
    const m = new THREE.Mesh(hung.shape(), look);
    m.name = 'shop boards';
    m.receiveShadow = true;
    m.userData.surface = true;
    group.add(m);
  }
  return group;
}
