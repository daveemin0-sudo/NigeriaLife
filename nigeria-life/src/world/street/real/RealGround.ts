import * as THREE from 'three';

/**
 * Ground in the look of Broad Street: tarmac, paving slabs, kerbs and bare yards from the same photographs, worn,
 * dusty at the edges and stained as they are. Put together in the game from where the streets were laid, as one shape.
 */

/** Which photo, and how many metres of ground it shows (tools/street/layers.mjs) */
const PHOTOS = { pavers: [0, 1.7], asphalt: [1, 3], slabs: [2, 2.4], concrete: [3, 3], dirtyConcrete: [4, 2.6], chipped: [6, 4], laterite: [20, 3], earth: [21, 2.6], plain: [23, 1], roof: [9, 2], rustRoof: [10, 2], metal: [13, 2], planks: [14, 1.6], grass: [24, 2.6], blocks: [25, 2.7] } as const;
export type Photo = keyof typeof PHOTOS;
export type Shade = (x: number, z: number, colour: THREE.Color) => void;

export interface Laid {
  x: number;
  y: number;
  z: number;
  w: number;
  d: number;
}

const hash = (x: number, z: number): number => {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const noise = (x: number, z: number): number => {
  const [i, j] = [Math.floor(x), Math.floor(z)];
  const ease = (t: number) => t * t * (3 - 2 * t);
  const [u, v] = [ease(x - i), ease(z - j)];
  const near = hash(i, j) * (1 - u) + hash(i + 1, j) * u;
  const far = hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u;
  return near * (1 - v) + far * v;
};
/** Soft wandering patches, 0 to 1 */
export const patches = (x: number, z: number): number => noise(x, z) * 0.55 + noise(x * 2.1 + 7, z * 2.1) * 0.3 + noise(x * 4.3, z * 4.3 + 3) * 0.15;

const DUST = new THREE.Color(0.62, 0.52, 0.39);
const c = new THREE.Color();
const PIECE = new THREE.Vector3();
const QU = new THREE.Vector3();
const QV = new THREE.Vector3();

/** Flat pieces gathered into one shape that `surfaceMaterial` can draw */
export class Ground {
  private readonly at: number[] = [];
  private readonly normal: number[] = [];
  private readonly uv: number[] = [];
  private readonly colour: number[] = [];
  private readonly layer: number[] = [];
  private readonly index: number[] = [];

  private readonly unlit: boolean;

  /** `unlit`: nobody has a lamp on in here, so after dark its dark corners stay dark (a shop's glow) */
  constructor(unlit = false) {
    this.unlit = unlit;
  }

  public get triangles(): number {
    return this.index.length / 3;
  }

  /** A level piece. `open`: how much of the sky it sees; `along`: how finely it is cut the short way of it */
  public flat(photo: Photo, { x, y, z, w, d }: Laid, tint: number, { step = 2, along = step, open = 0.85, shade, bend }: { step?: number; along?: number; open?: number; shade?: Shade; bend?: (x: number, z: number) => number } = {}): void {
    const [nx, nz] = [Math.max(1, Math.round(w / (w < d ? along : step))), Math.max(1, Math.round(d / (d < w ? along : step)))];
    const base = this.layer.length;
    for (let j = 0; j <= nz; j++) {
      for (let i = 0; i <= nx; i++) {
        const pz = z - d / 2 + (d * j) / nz;
        const px = bend ? bend(x - w / 2 + (w * i) / nx, pz) : x - w / 2 + (w * i) / nx;
        c.setHex(tint);
        shade?.(px, pz, c);
        this.corner(photo, px, y, pz, 0, 1, 0, px, -pz, open);
      }
    }
    for (let j = 0; j < nz; j++) {
      for (let i = 0; i < nx; i++) {
        const a = base + j * (nx + 1) + i;
        this.index.push(a, a + nx + 1, a + nx + 2, a, a + nx + 2, a + 1);
      }
    }
  }

  /** A level ring (or, from nothing, a round) about a middle */
  public ring(photo: Photo, cx: number, cz: number, y: number, from: number, to: number, tint: number, { step = 3, open = 0.85, shade, turn = 0, span = Math.PI * 2 }: { step?: number; open?: number; shade?: Shade; turn?: number; span?: number } = {}): void {
    const [na, nr] = [Math.max(span < 1 ? 2 : 12, Math.round((span * to) / step)), Math.max(1, Math.round((to - from) / step))];
    const base = this.layer.length;
    for (let j = 0; j <= nr; j++) for (let i = 0; i <= na; i++) {
      const [r, a] = [from + ((to - from) * j) / nr, turn + (i * span) / na];
      const [px, pz] = [cx + Math.sin(a) * r, cz + Math.cos(a) * r];
      c.setHex(tint);
      shade?.(px, pz, c);
      this.corner(photo, px, y, pz, 0, 1, 0, px, -pz, open);
    }
    for (let j = 0; j < nr; j++) for (let i = 0; i < na; i++) {
      const a = base + j * (na + 1) + i;
      this.index.push(a, a + na + 1, a + na + 2, a, a + na + 2, a + 1);
    }
  }

  /** An upright piece from one spot on the ground to another, facing left of the way it runs */
  public side(photo: Photo, x0: number, z0: number, x1: number, z1: number, y0: number, y1: number, tint: number, open = 0.6): void {
    const long = Math.hypot(x1 - x0, z1 - z0);
    const [nx, nz] = [(z1 - z0) / long, -(x1 - x0) / long];
    const base = this.layer.length;
    c.setHex(tint).multiplyScalar(0.75 + 0.5 * patches(x0 * 0.7, z0 * 0.7));
    for (const [px, pz, u] of [[x0, z0, 0], [x1, z1, long]]) for (const py of [y0, y1]) this.corner(photo, px, py, pz, nx, 0, nz, u + x0 + z0, py, open * (py === y0 ? 0.75 : 1));
    this.index.push(base, base + 1, base + 3, base, base + 3, base + 2);
  }

  /** A flat piece anywhere: one corner, and the two edges that leave it (it looks the way `u` turning to `v` points). `spin`: the photograph on its side */
  public piece(photo: Photo, o: THREE.Vector3, u: THREE.Vector3, v: THREE.Vector3, tint: number, { open = 0.85, low = open, spin = false }: { open?: number; low?: number; spin?: boolean } = {}): void {
    const n = PIECE.crossVectors(u, v).normalize();
    const [lu, lv] = [u.length(), v.length()];
    const base = this.layer.length;
    c.setHex(tint);
    // (the photograph starts somewhere else on every piece)
    const [ju, jv] = [hash(o.x, o.z) * 7, hash(o.y, o.x) * 7];
    for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
      const [s, t] = [ju + a * lu, jv + b * lv];
      this.corner(photo, o.x + u.x * a + v.x * b, o.y + u.y * a + v.y * b, o.z + u.z * a + v.z * b, n.x, n.y, n.z, spin ? t : s, spin ? s : t, b ? open : low);
    }
    this.index.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }

  /** A piece by its corners, going round it the way it faces (left out, the fourth makes it a triangle); `spin` as for `piece` */
  public quad(photo: Photo, a: THREE.Vector3, b: THREE.Vector3, d: THREE.Vector3, e: THREE.Vector3 | null, tint: number, { open = 0.85, low = open, spin = false }: { open?: number; low?: number; spin?: boolean } = {}): void {
    const u = QU.subVectors(b, a);
    const n = PIECE.crossVectors(u, QV.subVectors(e ?? d, a)).normalize();
    u.normalize();
    const v = QV.crossVectors(n, u);
    const base = this.layer.length;
    c.setHex(tint);
    const [ju, jv] = [hash(a.x, a.z) * 7, hash(a.y, a.x) * 7];
    [a, b, d, e].forEach((p, i) => {
      if (!p) return;
      const [s, t] = [ju + (p.x - a.x) * u.x + (p.y - a.y) * u.y + (p.z - a.z) * u.z, jv + (p.x - a.x) * v.x + (p.y - a.y) * v.y + (p.z - a.z) * v.z];
      this.corner(photo, p.x, p.y, p.z, n.x, n.y, n.z, spin ? t : s, spin ? s : t, i > 1 ? open : low);
    });
    this.index.push(base, base + 1, base + 2);
    if (e) this.index.push(base, base + 2, base + 3);
  }

  private corner(photo: Photo, x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, v: number, open: number): void {
    const [layer, size] = PHOTOS[photo];
    this.at.push(x, y, z);
    this.normal.push(nx * 127, ny * 127, nz * 127, 0);
    this.uv.push(u / size, v / size);
    this.colour.push(...[c.r, c.g, c.b].map((q) => 255 * Math.min(1, Math.sqrt(Math.max(0, q) / 2.5))), 255 * open);
    // (a quarter on top says so to the shader; the picture is found by the whole number)
    this.layer.push(this.unlit ? layer + 0.25 : layer);
  }

  public shape(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.at, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(Int8Array.from(this.normal), 4, true));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('color', new THREE.BufferAttribute(Uint8Array.from(this.colour), 4, true));
    g.setAttribute('_layer', new THREE.Float32BufferAttribute(this.layer, 1));
    g.setIndex(this.index);
    return g;
  }
}

/** Broad Street past the stretch that was built whole: the same paved road, kerbs, drain and pavements, from one line to another */
export function layBroad(g: Ground, from: number, to: number, pavement = true): void {
  const STEP = 8;
  for (let z0 = from; z0 < to - 0.01; z0 += STEP) {
    const d = Math.min(STEP, to - z0);
    const z = z0 + d / 2;
    g.flat('pavers', { x: 0, y: 0.012, z, w: 14, d }, 0xa29d94, {
      step: 0.9,
      shade: (x, pz, colour) => {
        const n = patches(x * 0.35, pz * 0.22);
        const m = patches(x * 1.1 + 9, pz * 0.8);
        const wheels = Math.max(...[1.7, 3.4, 5.1].map((t) => Math.exp(-(((Math.abs(x) - t) / 0.42) ** 2))));
        colour.multiplyScalar(0.86 + 0.34 * (n - 0.5) - 0.2 * wheels * (0.5 + n * 0.6));
        colour.lerp(DUST, Math.min(0.75, Math.max(0, (Math.abs(x) - 5.2) / 1.8) * 0.55 * (0.4 + m) + 0.16 * m));
      },
    });
    if (!pavement) continue;
    for (const side of [-1, 1]) {
      g.flat('slabs', { x: side * 10.69, y: 0.28, z, w: 5.62, d }, 0xc9c2b3, {
        step: 1.1,
        open: 0.78,
        shade: (x, pz, colour) => {
          const n = patches(x * 0.6 + 5, pz * 0.45);
          const m = patches(x * 2, pz * 2);
          colour.multiplyScalar(0.78 + 0.45 * n);
          colour.lerp(DUST, Math.min(0.8, 0.12 + 0.17 * Math.max(0, Math.abs(x) - 11.6) * m + 0.3 * m * n));
        },
      });
      // The drain under its slabs, then the kerb stones: black and yellow once
      for (let s = z0; s < z0 + d - 0.01; s += 0.8) {
        const long = Math.min(0.78, z0 + d - s);
        g.flat('concrete', { x: side * 7.58, y: 0.285 + 0.012 * hash(s, side), z: s + long / 2, w: 0.6, d: long }, 0xb6b0a2, { step: 9, open: 0.8, shade: (_x, _z, colour) => colour.multiplyScalar(0.7 + 0.5 * hash(s * 3, side)) });
      }
      for (let s = z0; s < z0 + d - 0.01; s += 1) {
        const paint = Math.floor(s / 2) & 1 ? 0xb59a3c : 0x3d3a36;
        const worn = 0.75 + 0.45 * hash(s, side * 2);
        g.flat('chipped', { x: side * 7.12, y: 0.3, z: s + 0.49, w: 0.27, d: 0.97 }, paint, { step: 9, open: 0.85, shade: (_x, _z, colour) => colour.multiplyScalar(worn) });
        if (side > 0) g.side('chipped', 6.985, s + 0.975, 6.985, s, 0, 0.3, paint, 0.7);
        else g.side('chipped', -6.985, s, -6.985, s + 0.975, 0, 0.3, paint, 0.7);
      }
    }
  }
  for (let z = Math.ceil(from / 6) * 6 + 1; z < to - 3; z += 6) {
    for (const x of [-0.13, 0.13]) g.flat('plain', { x, y: 0.022, z: z + 1.5, w: 0.1, d: 3 }, 0xb8a24e, { step: 0.7, shade: (px, pz, colour) => colour.lerp(DUST, 0.2 + 0.5 * patches(px * 9, pz * 1.7)).multiplyScalar(0.8) });
  }
}

/** Worn paint on the road */
const worn = (x: number, z: number, colour: THREE.Color): THREE.Color => colour.multiplyScalar(1 - 0.62 * THREE.MathUtils.clamp(patches(x * 2, z * 2) * 1.8 - 0.4, 0, 1));

export interface Strip {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  /** Where the edge to the road runs at a slant (into a lay-by): how far from the middle of the road at each end */
  edge?: [number, number];
}

/**
 * One piece of the long road: tarmac patched and rubbed dark by the wheels in each lane, its lane paint, the bays
 * cars stop in, paving slabs behind a kerb of painted stones, and the strip down the middle.
 */
export function layExpress(g: Ground, at: { half: number; median: number; lanes: number[]; z0: number; z1: number; walks: Strip[]; bays: Strip[]; medians: Array<[number, number]> }): void {
  const d = at.z1 - at.z0;
  const mid = (at.z0 + at.z1) / 2;
  const lanes = at.lanes.flatMap((l) => [l - 0.8, l + 0.8]);
  const tar = (x: number, z: number, colour: THREE.Color) => {
    const a = Math.abs(x);
    const n = patches(x * 0.21, z * 0.07);
    const m = patches(x * 0.9 + 4, z * 0.5);
    let wheels = 0;
    for (const l of lanes) wheels = Math.max(wheels, Math.exp(-(((a - l) / 0.4) ** 2)));
    // Squares cut out for a pipe and filled again, darker than the old road round them
    const cut = hash(Math.floor(x / 3.1) * 7 + 3, Math.floor(z / 9) * 3) > 0.93 ? 0.72 : 1;
    colour.multiplyScalar((0.74 + 0.5 * n - 0.16 * wheels * (0.5 + n)) * cut);
    colour.lerp(DUST, THREE.MathUtils.clamp((a - (at.half - 1.7)) / 1.7, 0, 1) * 0.5 * (0.4 + m) + 0.1 * m);
  };
  g.flat('asphalt', { x: 0, y: 0.012, z: mid, w: at.half * 2, d }, 0xb0aca4, { step: 1.7, shade: tar });
  for (const b of at.bays) g.flat('asphalt', { x: (b.minX + b.maxX) / 2, y: 0.012, z: (b.minZ + b.maxZ) / 2, w: b.maxX - b.minX, d: b.maxZ - b.minZ }, 0xa8a196, { step: 1.5, shade: (x, z, colour) => colour.multiplyScalar(0.7 + 0.4 * patches(x, z)).lerp(DUST, 0.32 * patches(x * 2, z * 2)) });
  for (const side of [-1, 1]) {
    g.flat('plain', { x: side * (at.half - 0.35), y: 0.022, z: mid, w: 0.14, d }, 0xd6d2c6, { step: 1.2, shade: (x, z, colour) => void worn(x, z, colour) });
    for (const x of [(at.lanes[0] + at.lanes[1]) / 2, (at.lanes[1] + at.lanes[2]) / 2]) {
      for (let z = at.z0 + 2; z < at.z1 - 1; z += 12) g.flat('plain', { x: side * x, y: 0.022, z: z + 2, w: 0.13, d: 4 }, 0xd6d2c6, { step: 1, shade: (px, pz, colour) => void worn(px, pz, colour) });
    }
  }
  for (const w of at.walks) {
    const [wide, long] = [w.maxX - w.minX, w.maxZ - w.minZ];
    if (long < 0.05) continue;
    const x = (w.minX + w.maxX) / 2;
    const side = Math.sign(x);
    const [inner, outer] = [Math.min(Math.abs(w.minX), Math.abs(w.maxX)), Math.max(Math.abs(w.minX), Math.abs(w.maxX))];
    /** How far from the middle of the road its kerb is, along it */
    const edge = (z: number) => (w.edge ? w.edge[0] + ((w.edge[1] - w.edge[0]) * (z - w.minZ)) / long : inner);
    g.flat('slabs', { x, y: 0.2, z: (w.minZ + w.maxZ) / 2, w: wide, d: long }, 0xc6bfaf, {
      step: 1.4,
      open: 0.82,
      bend: w.edge && ((px, pz) => side * (edge(pz) + ((Math.abs(px) - inner) / (outer - inner)) * (outer - edge(pz)))),
      shade: (px, pz, colour) => {
        const n = patches(px * 0.6 + 5, pz * 0.3);
        colour.multiplyScalar(0.74 + 0.5 * n);
        colour.lerp(DUST, THREE.MathUtils.clamp(0.14 + 0.1 * (Math.abs(px) - at.half - 2) + (patches(px * 2, pz * 2) - 0.4) * 0.8, 0, 0.7));
      },
    });
    // Kerb stones two metres long, black and white once
    for (let z = w.minZ; z < w.maxZ - 0.05; ) {
      const next = Math.min(w.maxZ, (Math.floor(z / 2 + 0.001) + 1) * 2);
      const paint = Math.floor(z / 2 + 0.001) & 1 ? 0xcfcabd : 0x45423d;
      const k = 0.72 + 0.5 * hash(z, side * 2);
      const [p, q] = [side * edge(z), side * edge(next)];
      g.flat('chipped', { x: p + side * 0.13, y: 0.225, z: (z + next) / 2, w: 0.26, d: next - z - (w.edge ? 0 : 0.03) }, paint, { step: 9, shade: (_x, _z, colour) => colour.multiplyScalar(k), bend: w.edge && ((px, pz) => px + ((q - p) * (pz - z)) / (next - z)) });
      if (side > 0) g.side('chipped', q, next, p, z, 0, 0.225, paint, 0.7);
      else g.side('chipped', p, z, q, next, 0, 0.225, paint, 0.7);
      z = next;
    }
  }
  for (const [a, b] of at.medians) {
    g.flat('dirtyConcrete', { x: 0, y: 0.16, z: (a + b) / 2, w: at.median * 2, d: b - a }, 0xb5afa2, { step: 4, shade: (x, z, colour) => colour.multiplyScalar(0.7 + 0.5 * patches(x, z * 0.6)) });
    for (let z = a; z < b - 0.3; z += 2) {
      const to = Math.min(b, z + 2);
      const paint = Math.floor(z / 2) & 1 ? 0xb59a3c : 0x3d3a36;
      g.side('chipped', at.median, to, at.median, z, 0, 0.165, paint, 0.75);
      g.side('chipped', -at.median, z, -at.median, to, 0, 0.165, paint, 0.75);
    }
  }
}

/** The roundabout at the end of the road: worn tarmac round the island, the paint at its edges */
export function layRing(g: Ground, at: { z: number; island: number; road: number }): void {
  g.ring('asphalt', 0, at.z, 0.03, at.island, at.road, 0xb0aca4, {
    shade: (x, z, colour) => {
      const r = Math.hypot(x, z - at.z);
      const n = patches(x * 0.2, z * 0.2);
      const wheels = Math.max(...[0.22, 0.32, 0.55, 0.65, 0.85].map((t) => Math.exp(-(((r - at.island - (at.road - at.island) * t) / 0.5) ** 2))));
      colour.multiplyScalar(0.74 + 0.5 * n - 0.14 * wheels);
      colour.lerp(DUST, THREE.MathUtils.clamp((r - at.road + 2.4) / 2.4, 0, 1) * 0.5);
    },
  });
  // Two broken lines make three lanes of it, half worn away
  for (const t of [0.36, 0.68]) {
    const r = at.island + (at.road - at.island) * t;
    const n = Math.round((Math.PI * 2 * r) / 6);
    for (let i = 0; i < n; i++) g.ring('plain', 0, at.z, 0.04, r - 0.07, r + 0.07, 0xd6d2c6, { step: 1, turn: (i * Math.PI * 2) / n, span: 2.6 / r, shade: (x, z, colour) => void worn(x, z, colour) });
  }
  for (const r of [at.island + 0.5, at.road - 0.6]) g.ring('plain', 0, at.z, 0.04, r, r + 0.15, 0xd6d2c6, { step: 2, shade: (x, z, colour) => void worn(x, z, colour) });
}

/** Lagos's side streets, their pavements, and the yards the buildings stand in */
export function layStreets(laid: Record<'road' | 'walk' | 'paint' | 'yard', Laid[]> & { fore?: Laid[]; lane?: Laid[] }, covered: (x: number, z: number) => boolean, TOP = 0.28): Ground {
  const g = new Ground();
  const open = (list: Laid[]) => list.filter((p) => !covered(p.x, p.z));

  // Bare ground first: swept earth here, broken concrete there
  open(laid.yard).forEach((p, i) => {
    const earth = hash(p.x, p.z);
    const photo: Photo = earth < 0.4 ? 'dirtyConcrete' : earth < 0.72 ? 'earth' : 'laterite';
    g.flat(photo, { ...p, y: 0.02 + (i % 7) * 0.0015 }, photo === 'laterite' ? 0xffffff : photo === 'earth' ? 0xe0d3bd : 0xa89f8e, {
      step: 5,
      open: 0.62,
      shade: (x, z, colour) => colour.multiplyScalar(0.7 + 0.55 * patches(x * 0.5, z * 0.5)),
    });
  });

  // Paved ground before offices and shops: slabs before some, concrete before others, the same for a stretch together
  for (const p of open(laid.fore ?? [])) {
    const slabs = hash(Math.floor(p.x / 48), Math.floor(p.z / 48)) < 0.6;
    g.flat(slabs ? 'slabs' : 'dirtyConcrete', { ...p, y: 0.02 }, slabs ? 0xb5ab9a : 0xb3aa9a, { step: 4.5, shade: (x, z, colour) => colour.multiplyScalar(0.74 + 0.42 * patches(x * 0.5, z * 0.5)) });
  }
  // Lanes between the houses: old tar, sand blown over it from both sides
  for (const p of open(laid.lane ?? [])) {
    g.flat('asphalt', { ...p, y: 0.004 }, 0xb9b4ab, {
      step: 2,
      along: 4,
      open: 0.5,
      shade: (x, z, colour) => {
        const across = Math.abs(p.w > p.d ? z - p.z : x - p.x) / (Math.min(p.w, p.d) / 2);
        colour.multiplyScalar(0.8 + 0.4 * patches(x * 0.3, z * 0.3)).lerp(DUST, THREE.MathUtils.clamp(across * 0.8 - 0.25 + (patches(x * 0.7, z * 0.7) - 0.5), 0, 0.85));
      },
    });
  }

  for (const p of open(laid.road)) {
    const alongX = p.d > p.w;
    const half = Math.max(p.w, p.d) / 2;
    // (finely cut only across the way it goes, where the wheels' tracks are)
    g.flat('asphalt', p, 0xb9b4ab, {
      step: 1.5,
      along: 4,
      shade: (x, z, colour) => {
        const across = Math.abs(alongX ? z - p.z : x - p.x);
        const n = patches(x * 0.3, z * 0.3);
        // Darker where the wheels go, sand blown up along the kerbs
        const wheels = Math.exp(-(((across - half * 0.45) / 0.55) ** 2));
        colour.multiplyScalar(0.72 + 0.5 * n - 0.12 * wheels);
        colour.lerp(DUST, THREE.MathUtils.clamp((across - half * 0.72) / (half * 0.35) + (n - 0.5) * 0.9, 0, 0.62));
      },
    });
  }
  for (const p of open(laid.paint)) {
    g.flat('plain', p, 0xd2cfc4, { step: 2.6, shade: (x, z, colour) => colour.multiplyScalar(1 - 0.62 * THREE.MathUtils.clamp(patches(x * 2, z * 2) * 1.8 - 0.4, 0, 1)) });
  }

  const walks = open(laid.walk);
  const key = (x: number, z: number) => `${Math.round(x * 4)},${Math.round(z * 4)}`;
  const there = new Set(walks.map((p) => key(p.x, p.z)));
  for (const p of walks) {
    g.flat('slabs', { ...p, y: TOP }, 0xc9c2b3, {
      step: 2.6,
      open: 0.78,
      shade: (x, z, colour) => {
        const n = patches(x * 0.6 + 5, z * 0.45);
        colour.multiplyScalar(0.76 + 0.45 * n);
        colour.lerp(DUST, THREE.MathUtils.clamp(0.1 + (patches(x * 2, z * 2) - 0.4) * 0.8, 0, 0.55));
      },
    });
    const [x0, x1, z0, z1] = [p.x - p.w / 2, p.x + p.w / 2, p.z - p.d / 2, p.z + p.d / 2];
    const kerb = 0xb9b3a5;
    if (!there.has(key(p.x - p.w, p.z))) g.side('concrete', x0, z1, x0, z0, 0, TOP, kerb);
    if (!there.has(key(p.x + p.w, p.z))) g.side('concrete', x1, z0, x1, z1, 0, TOP, kerb);
    if (!there.has(key(p.x, p.z - p.d))) g.side('concrete', x0, z0, x1, z0, 0, TOP, kerb);
    if (!there.has(key(p.x, p.z + p.d))) g.side('concrete', x1, z1, x0, z1, 0, TOP, kerb);
  }
  return g;
}
