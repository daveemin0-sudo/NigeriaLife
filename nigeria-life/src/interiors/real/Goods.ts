import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { assetUrl } from '../../assets/assetUrl';

/**
 * What shops sell, as it looks on a shelf: cartons, tins, bottles and packs with their own labels (made-up brands, on
 * one sheet drawn by tools/rooms/labels.mjs). Everything is one surface, so a whole wall of goods is a single thing to draw.
 */
export type Shape = 'box' | 'can' | 'bottle' | 'pouch' | 'jar' | 'roll';
interface Good { at: number; shape: Shape; /** Width, height, depth */ size: [number, number, number]; /** What is not label: a carton's sides, a tin's lid, a bottle's drink */ side: number; cap?: number }

// The order of the sheet, 8 across
const g = (at: number, shape: Shape, size: [number, number, number], side: number, cap?: number): Good => ({ at, shape, size, side, cap });
export const GOODS = {
  water: g(0, 'bottle', [0.075, 0.29, 0.075], 0xcfeaf7, 0x1d6fc4), malt: g(1, 'bottle', [0.068, 0.23, 0.068], 0x2a1006, 0xd8a80e), zobo: g(2, 'bottle', [0.072, 0.25, 0.072], 0x7c1030, 0xf0f0ea), cola: g(3, 'can', [0.07, 0.13, 0.07], 0xb9bec2),
  bread: g(4, 'pouch', [0.3, 0.16, 0.14], 0xd08a34), noodles: g(5, 'pouch', [0.21, 0.19, 0.1], 0xf0a800), milk: g(6, 'can', [0.085, 0.11, 0.085], 0xc3c8cc), cereal: g(7, 'box', [0.19, 0.27, 0.07], 0xee7a1a),
  sausage: g(8, 'pouch', [0.13, 0.17, 0.05], 0xb8160f), chinchin: g(9, 'pouch', [0.16, 0.21, 0.07], 0xc8640e), chips: g(10, 'pouch', [0.16, 0.22, 0.08], 0x1c7030), biscuits: g(11, 'box', [0.15, 0.2, 0.08], 0x17438f),
  torch: g(12, 'box', [0.15, 0.22, 0.1], 0x126a36), powerbank: g(13, 'box', [0.12, 0.19, 0.05], 0x121519), charger: g(14, 'box', [0.12, 0.17, 0.05], 0xe2e6ea), umbrella: g(15, 'box', [0.09, 0.27, 0.08], 0x5a22b5),
  oil: g(16, 'bottle', [0.1, 0.29, 0.1], 0xf0bd2c, 0xc0261a), tomato: g(17, 'can', [0.08, 0.11, 0.08], 0xc3c8cc), rice: g(18, 'pouch', [0.27, 0.34, 0.12], 0x0a5229), powder: g(19, 'box', [0.18, 0.25, 0.08], 0x1454b8),
  soap: g(20, 'box', [0.1, 0.07, 0.06], 0x7cc98f), tissue: g(21, 'pouch', [0.3, 0.3, 0.2], 0xe4f1fa), toothpaste: g(22, 'box', [0.09, 0.13, 0.05], 0x9be0f2), cocoa: g(23, 'jar', [0.11, 0.17, 0.11], 0x4a1c08, 0xd8a80e),
  cubes: g(24, 'box', [0.13, 0.11, 0.09], 0xeeb010), juice: g(25, 'box', [0.095, 0.25, 0.07], 0xf59a1a), sardine: g(26, 'box', [0.11, 0.05, 0.08], 0xd8b81e), oats: g(27, 'can', [0.12, 0.19, 0.12], 0xc3c8cc),
  garri: g(28, 'pouch', [0.22, 0.28, 0.1], 0xf2e2b4), sugar: g(29, 'box', [0.13, 0.12, 0.07], 0xd03a78), butter: g(30, 'jar', [0.11, 0.1, 0.11], 0xf6d868, 0x1b4fa0), bleach: g(31, 'bottle', [0.095, 0.27, 0.095], 0xf2f4f6, 0x1b49c4),
  spray: g(32, 'can', [0.065, 0.25, 0.065], 0x12602a), tea: g(33, 'box', [0.16, 0.13, 0.08], 0xf5bc08), spaghetti: g(34, 'box', [0.08, 0.28, 0.05], 0x12306e), diapers: g(35, 'pouch', [0.34, 0.3, 0.18], 0xa4d8f6),
  amoxin: g(36, 'box', [0.1, 0.12, 0.05], 0xf2f5f8), painkiller: g(37, 'box', [0.11, 0.13, 0.05], 0xeef6f0), malaria: g(38, 'box', [0.1, 0.11, 0.04], 0xf8eab8), vitamin: g(39, 'jar', [0.07, 0.11, 0.07], 0xf4f4f0, 0xf58410),
  syrup: g(40, 'bottle', [0.065, 0.16, 0.065], 0x3a1408, 0xf0f0ea), saline: g(41, 'pouch', [0.12, 0.2, 0.05], 0xdcecf6), gauze: g(42, 'box', [0.13, 0.1, 0.08], 0xf2f6f7), gloves: g(43, 'box', [0.22, 0.12, 0.1], 0xd4e4f6),
  gin: g(44, 'bottle', [0.08, 0.31, 0.08], 0xd8e8e0, 0xc9a23a), beer: g(45, 'bottle', [0.068, 0.27, 0.068], 0x12321c, 0xd8a80e), file: g(46, 'box', [0.045, 0.31, 0.23], 0xcaa260),
} satisfies Record<string, Good>;
export type GoodName = keyof typeof GOODS;

/** The cell of the sheet, a hair inside its edges: left, bottom, width, height */
const cell = (at: number): [number, number, number, number] => [((at % 8) + 0.02) / 8, 1 - (Math.floor(at / 8) + 0.985) / 6, 0.96 / 8, 0.97 / 6];
const BLANK: [number, number] = [7.5 / 8, 0.5 / 6];

/** Triangles being put together, all with the sheet's own places and a colour over it */
class Heap {
  private p: number[] = [];
  private n: number[] = [];
  private t: number[] = [];
  private c: number[] = [];
  private readonly tint = new THREE.Color();
  /** Four corners, anticlockwise from bottom left, `up` the way it faces; `label` the cell and which part of it */
  quad(a: number[], b: number[], c: number[], d: number[], up: number[], colour: number, shade: number, label?: [number, number, number, number]): void {
    this.tint.set(colour).multiplyScalar(shade);
    const uv = label ? [[label[0], label[1]], [label[0] + label[2], label[1]], [label[0] + label[2], label[1] + label[3]], [label[0], label[1] + label[3]]] : [BLANK, BLANK, BLANK, BLANK];
    const at = [a, b, c, d];
    for (const i of [0, 1, 2, 0, 2, 3]) {
      this.p.push(...at[i]);
      this.n.push(...up);
      this.t.push(...uv[i]);
      this.c.push(this.tint.r, this.tint.g, this.tint.b);
    }
  }
  done(): THREE.BufferGeometry {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(this.t, 2));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    return geo;
  }
}

/** A round thing from rings [radius, height], its label between two of them, twice round */
function turned(h: Heap, rings: Array<[number, number, number]>, wrap: number, at: number, sides: number, front: boolean): void {
  const [l, b, w, t] = cell(at);
  for (let r = 0; r < rings.length - 1; r++) {
    const [r0, y0] = rings[r], [r1, y1, colour] = rings[r + 1];
    for (let i = 0; i < sides; i++) {
      const [a0, a1] = [(i / sides) * Math.PI * 2, ((i + 1) / sides) * Math.PI * 2];
      const m = (a0 + a1) / 2;
      if (front && Math.cos(m) < 0) continue;
      const P = (rr: number, a: number, y: number) => [Math.sin(a) * rr, y, Math.cos(a) * rr];
      // Front half the label, back half the label again; the first half starts at the left as it is looked at
      const u = (((i + sides / 4) % (sides / 2)) / (sides / 2));
      const label: [number, number, number, number] | undefined = r === wrap ? [l + w * u, b, w / (sides / 2), t] : undefined;
      const tilt = (r0 - r1) / Math.hypot(r0 - r1, y1 - y0 || 1e-6);
      h.quad(P(r0, a0, y0), P(r0, a1, y0), P(r1, a1, y1), P(r1, a0, y1), [Math.sin(m) * (1 - Math.abs(tilt) * 0.5), tilt, Math.cos(m) * (1 - Math.abs(tilt) * 0.5)], label ? 0xffffff : colour, 1, label);
    }
  }
}

/** `front`: only what shows of one standing in a row on a shelf */
function shape(name: GoodName, front: boolean): THREE.BufferGeometry {
  const { at, shape: kind, size: [w, h, d], side, cap } = GOODS[name] as Good;
  const k = new Heap();
  const [x, z, r] = [w / 2, d / 2, w / 2];
  if (kind === 'box' || kind === 'pouch') {
    // A pouch is fat in the middle and flat at its top and bottom seams
    const slim = kind === 'pouch' ? 0.35 : 1, narrow = kind === 'pouch' ? 0.95 : 1;
    const [l, b, lw, lh] = cell(at);
    const levels = kind === 'pouch' ? [0, 0.28, 0.75, 1] : [0, 1];
    for (let i = 0; i < levels.length - 1; i++) {
      const deep = (v: number) => z * (kind === 'pouch' && (v === 0 || v === 1) ? (v === 0 ? 0.8 : slim) : 1), wide = (v: number) => x * (v === 1 ? narrow : 1);
      const [v0, v1] = [levels[i], levels[i + 1]], [z0, z1, x0, x1] = [deep(v0), deep(v1), wide(v0), wide(v1)], [y0, y1] = [v0 * h, v1 * h];
      const lean = (z0 - z1) / (y1 - y0), flat = Math.hypot(1, lean);
      const strip: [number, number, number, number] = [l, b + lh * v0, lw, lh * (v1 - v0)];
      k.quad([-x0, y0, z0], [x0, y0, z0], [x1, y1, z1], [-x1, y1, z1], [0, lean / flat, 1 / flat], 0xffffff, 1, strip);
      if (!front) k.quad([x0, y0, -z0], [-x0, y0, -z0], [-x1, y1, -z1], [x1, y1, -z1], [0, lean / flat, -1 / flat], 0xffffff, 1, strip);
      k.quad([x0, y0, z0], [x0, y0, -z0], [x1, y1, -z1], [x1, y1, z1], [1, 0, 0], side, 0.86);
      k.quad([-x0, y0, -z0], [-x0, y0, z0], [-x1, y1, z1], [-x1, y1, -z1], [-1, 0, 0], side, 0.86);
      if (v1 === 1) k.quad([-x1, h, z1], [x1, h, z1], [x1, h, -z1], [-x1, h, -z1], [0, 1, 0], side, 1);
    }
  } else if (kind === 'can') {
    turned(k, [[r * 0.94, 0, 0], [r, h * 0.05, 0xb9bec2], [r, h * 0.94, side], [r * 0.93, h, 0xb9bec2], [0, h * 0.985, side === 0xc3c8cc || side === 0xb9bec2 ? 0xc9ced2 : side]], 1, at, 8, front);
  } else if (kind === 'jar') {
    turned(k, [[r * 0.95, 0, 0], [r, h * 0.06, side], [r, h * 0.76, side], [r * 1.02, h * 0.78, cap!], [r * 1.02, h * 0.98, cap!], [0, h, cap!]], 1, at, 8, front);
  } else {
    // A bottle: its drink under the label, a neck, a cap
    turned(k, [[r * 0.9, 0, 0], [r, h * 0.2, side], [r, h * 0.56, side], [r * 0.36, h * 0.82, side], [r * 0.34, h * 0.91, side], [r * 0.4, h * 0.92, cap!], [r * 0.38, h, cap!], [0, h, cap!]], 1, at, 8, front);
  }
  return k.done();
}

const shapes = new Map<string, THREE.BufferGeometry>();
/** One of something, its foot at y 0, its face to +z */
export function goodShape(name: GoodName, front = false): THREE.BufferGeometry {
  const key = front ? `${name}|front` : name;
  let made = shapes.get(key);
  if (!made) shapes.set(key, (made = shape(name, front)));
  return made;
}
export const goodSize = (name: GoodName): [number, number, number] => (GOODS[name] as Good).size;

let material: THREE.MeshStandardMaterial | null = null;
let sheet: Promise<void> | null = null;
/** What every good is made of: the sheet of labels, tinted */
export function goodsMaterial(): THREE.MeshStandardMaterial {
  if (!material) {
    const mat = (material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.46 }));
    sheet = new Promise((done) => {
      const map = new THREE.TextureLoader().load(assetUrl('models/rooms/labels.webp'), () => done(), undefined, () => { mat.map = null; mat.needsUpdate = true; done(); });
      map.colorSpace = THREE.SRGBColorSpace;
      map.anisotropy = 4;
      mat.map = map;
    });
  }
  return material;
}
export const labelsReady = (): Promise<void> => { goodsMaterial(); return sheet!; };

/** A good put somewhere: what, where its foot is, which way it is turned */
export type Placed = [GoodName, number, number, number, number?];
export function pile(all: Placed[], front = false): THREE.BufferGeometry {
  const m = new THREE.Matrix4();
  return mergeGeometries(all.map(([name, x, y, z, turn = 0]) => goodShape(name, front).clone().applyMatrix4(m.makeRotationY(turn).setPosition(x, y, z))));
}

let seed = 77;
const rand = (a: number, b: number) => ((seed = (seed * 16807) % 2147483647), a + ((b - a) * seed) / 2147483647);

/**
 * Fills shelves as a shop does, each thing in a run of its own kind, faces to the front: `levels` the boards' heights,
 * `from`..`to` along x, `front` the z of the shelf's edge, `face` 1 or -1 which way it looks, `gap` the room over a board.
 */
export function stockShelves(what: GoodName[], levels: number[], from: number, to: number, front: number, face: 1 | -1 = 1, gap = 0.33): Placed[] {
  const out: Placed[] = [];
  let next = 0;
  levels.forEach((y) => {
    let x = from + 0.04;
    while (x < to - 0.1) {
      let name = what[next++ % what.length];
      for (let tries = 0; goodSize(name)[1] > gap && tries < what.length; tries++) name = what[next++ % what.length];
      const [w, h, d] = goodSize(name);
      const n = Math.max(2, Math.round(rand(0.55, 0.95) / w));
      const high = w > 0.08 && h < gap * 0.5 ? Math.min(3, Math.floor(gap / h)) : 1;
      for (let i = 0; i < n && x + w < to; i++, x += w + 0.008) {
        // (now and then somebody has taken the front one)
        const back = rand(0, 1) < 0.07 ? 0.09 : 0;
        for (let j = 0; j < high; j++) out.push([name, x + w / 2, y + j * h, face * (front - d / 2 - 0.015 - back + rand(-0.006, 0.006)), (face < 0 ? Math.PI : 0) + rand(-0.05, 0.05)]);
      }
      x += 0.03;
    }
  });
  return out;
}

/** Things that can be taken one by one, and put back, out of one surface */
export interface Unit { visible: boolean }
/** `rest` stands among them and stays */
export function takeable(all: Placed[], rest: Placed[] = []): { mesh: THREE.Mesh; units: Unit[] } {
  const geo = pile([...all, ...rest], true);
  const at = geo.getAttribute('position') as THREE.BufferAttribute;
  const mesh = new THREE.Mesh(geo, goodsMaterial());
  let start = 0;
  const units = all.map(([name]) => {
    const from = start * 3, count = goodShape(name, true).getAttribute('position').count * 3;
    start += count / 3;
    const own = (at.array as Float32Array).slice(from, from + count);
    let shown = true;
    return {
      get visible() { return shown; },
      set visible(v: boolean) {
        if (v === shown) return;
        shown = v;
        if (v) (at.array as Float32Array).set(own, from);
        else (at.array as Float32Array).fill(0, from, from + count);
        at.needsUpdate = true;
      },
    };
  });
  return { mesh, units };
}
