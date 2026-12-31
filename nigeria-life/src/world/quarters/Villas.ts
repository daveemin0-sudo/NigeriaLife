import * as THREE from 'three';
import { Builder } from '../kit/ArchKit';

/**
 * The big houses of Ikoyi and Banana Island: six of them, as they are built there now and as they were
 * thirty years ago, no two next to each other the same. Each is drawn once, its front to +z and its middle
 * at the origin, and stood wherever the plots are as instances: a hundred of them cost what a few do.
 */
export interface VillaSpot { design: number; x: number; z: number; /** Which way its front looks: 0 to +z, π/2 to +x */ yaw: number; tint: number }

const WHITE = 0xf4f2ec;
const STONE = 0xb9ad9b;
const SLATE = 0x3a3f47;
const TIMBER = 0x7a4f2e;
const GLASS = 0x86a9bd;
const RAIL = 0xd6e4ea;
const ROOF_TILE = 0x8a3b22;
const FRAME = 0x23262b;

/** How much ground each takes (width along its street, depth), and how high it stands */
export const VILLA_SIZES: Array<{ w: number; d: number; h: number }> = [
  { w: 15, d: 12, h: 7.6 },
  { w: 14.4, d: 11.6, h: 9.6 },
  { w: 15.4, d: 12, h: 10.6 },
  { w: 15, d: 11.6, h: 9 },
  { w: 14.6, d: 12, h: 10.9 },
  { w: 15, d: 12, h: 8 },
];

/** A big window: the glass, its frame and mullions, the slab it stands on */
function glazed(b: Builder, w: number, h: number, x: number, y: number, z: number, bars: number): void {
  b.box(GLASS, w, h, 0.08, x, y, z, { solid: false, pane: true });
  for (const [bw, bh, bx, by] of [[w + 0.16, 0.1, 0, h], [w + 0.16, 0.1, 0, -0.1]]) b.box(FRAME, bw, bh, 0.16, x + bx, y + by, z + 0.02, { solid: false });
  for (let i = 0; i <= bars; i++) b.box(FRAME, 0.08, h, 0.14, x - w / 2 + (w * i) / bars, y, z + 0.03, { solid: false });
}
/** A balcony: slab, glass or balusters, a rail */
function balcony(b: Builder, w: number, deep: number, x: number, y: number, z: number, glass: boolean): void {
  b.box(WHITE, w, 0.18, deep, x, y - 0.18, z + deep / 2, { solid: false });
  if (glass) b.box(RAIL, w - 0.1, 0.85, 0.04, x, y + 0.04, z + deep - 0.06, { solid: false, pane: true });
  else for (let u = -w / 2 + 0.2; u < w / 2; u += 0.34) b.cylinder(WHITE, 0.07, 0.8, x + u, y, z + deep - 0.1, { sides: 6, solid: false });
  b.box(glass ? 0xc9ced2 : WHITE, w, 0.08, 0.1, x, y + 0.88, z + deep - 0.07, { solid: false });
  for (const s of [-1, 1]) b.box(glass ? 0xc9ced2 : WHITE, 0.08, 0.95, deep, x + s * (w / 2 - 0.04), y, z + deep / 2, { solid: false });
}
/** A hipped roof over w by d, its eaves out by `out` */
function hip(b: Builder, hex: number, w: number, d: number, y: number, rise: number, x = 0, z = 0, out = 0.7): void {
  const [a, c] = [w / 2 + out, d / 2 + out];
  const ridge = Math.max(0, a - c);
  const v = [[-a, 0, c], [a, 0, c], [a, 0, -c], [-a, 0, -c], [-ridge, rise, 0], [ridge, rise, 0]];
  const faces = [[0, 1, 5], [0, 5, 4], [1, 2, 5], [2, 3, 4], [2, 4, 5], [3, 0, 4]];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(faces.flatMap((f) => f.flatMap((i) => v[i])), 3));
  g.computeVertexNormals();
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(faces.length * 6), 2));
  b.shape(hex, g, x, y, z, { solid: false });
  b.box(WHITE, a * 2, 0.24, c * 2, x, y - 0.22, z, { solid: false });
}
const shutters = (b: Builder, xs: number[], y: number, z: number, yaw = 0, w = 1.3, h = 1.5) => {
  for (const x of xs) {
    const [px, pz] = yaw ? [z, x] : [x, z];
    b.box(WHITE, yaw ? 0.1 : w + 0.3, 0.12, yaw ? w + 0.3 : 0.1, px, y - 0.14, pz, { solid: false }).box(WHITE, yaw ? 0.14 : w + 0.36, 0.16, yaw ? w + 0.36 : 0.14, px, y + h + 0.02, pz, { solid: false });
    b.picture('home', w, h, px, y, pz, yaw, 0.06);
  }
};
/** The sides and the back, the same for all: windows in twos, a kitchen door, the air conditioners round where nobody sees them */
function rest(b: Builder, w: number, d: number, floors: number, storey: number, base = 0): void {
  for (let f = 0; f < floors; f++) {
    const y = base + f * storey + 1.05;
    for (const s of [-1, 1]) shutters(b, [-d * 0.24, d * 0.2], y, (s * w) / 2, (s * Math.PI) / 2, 1.2, 1.4);
    for (const x of [-w * 0.32, 0, w * 0.32]) b.picture('home', 1.5, 1.4, x, y, -d / 2, Math.PI, 0.06);
    b.box(0xe5e7eb, 0.85, 0.6, 0.35, w * 0.16, y + 0.3, -d / 2 - 0.2, { solid: false });
  }
}

const DESIGNS: Array<(b: Builder) => void> = [
  // Contemporary: two white boxes, the upper one out over the drive, tall glass, timber slats
  (b) => {
    b.box(WHITE, 15, 3.5, 11, 0, 0, -0.5).box(WHITE, 10.2, 3.6, 11.6, -2.4, 3.5, 0.1, { solid: false });
    b.box(SLATE, 10.6, 0.34, 12.2, -2.4, 7.1, 0.2, { solid: false }).box(SLATE, 4.9, 0.3, 11.3, 5.1, 3.5, -0.5, { solid: false });
    b.box(STONE, 2.2, 7.1, 0.5, 3.4, 0, 5.1, { solid: false });
    glazed(b, 6.4, 2.6, -3.4, 4.1, 5.94, 4);
    glazed(b, 4.4, 2.7, -4.6, 0.25, 5.06, 3);
    for (let x = -1.7; x < 2; x += 0.24) b.box(TIMBER, 0.12, 3.3, 0.1, x, 0.1, 5.1, { solid: false });
    b.box(0x2b2118, 1.5, 2.5, 0.12, 0.2, 0.05, 5.2, { solid: false });
    b.box(0x4b5563, 3, 2.5, 0.1, 5.7, 0, 5.05, { solid: false });
    for (let y = 0.4; y < 2.5; y += 0.42) b.box(0x374151, 3, 0.04, 0.14, 5.7, y, 5.06, { solid: false });
    balcony(b, 6.8, 1.1, -3.4, 3.75, 5.9, true);
    for (const x of [-7.1, 1.9]) b.box(WHITE, 0.4, 3.5, 0.4, x, 0, 6.5, { solid: false });
    rest(b, 15, 11, 1, 3.5);
    b.box(0x111827, 3.4, 0.08, 2, 4.8, 3.95, -2.5, { pitch: 0.2, solid: false }).box(0x111827, 3.4, 0.08, 2, 4.8, 3.95, 0.2, { pitch: 0.2, solid: false });
  },
  // Columns: the mansion of the nineties, a porch two floors high under a hipped roof
  (b) => {
    b.box(WHITE, 14.4, 6.9, 10, 0, 0.35, -0.8).box(STONE, 14.8, 0.35, 11.6, 0, 0, 0, { solid: false });
    hip(b, SLATE, 14.4, 10, 7.35, 2.4, 0, -0.8);
    for (const x of [-2.9, -1.1, 1.1, 2.9]) {
      b.cylinder(WHITE, 0.3, 6, x, 0.55, 5.2, { sides: 12, topRadius: 0.25, solid: false });
      b.box(WHITE, 0.8, 0.22, 0.8, x, 0.34, 5.2, { solid: false }).box(WHITE, 0.76, 0.26, 0.76, x, 6.5, 5.2, { solid: false });
    }
    b.box(WHITE, 7.2, 0.6, 1.9, 0, 6.75, 4.9, { solid: false });
    hip(b, SLATE, 6.6, 1.4, 7.4, 1.1, 0, 4.7, 0.5);
    b.box(0x3b2314, 1.9, 2.7, 0.12, 0, 0.4, 4.26, { solid: false }).box(0xe8d9a8, 0.08, 2.5, 0.16, 0, 0.45, 4.28, { solid: false });
    glazed(b, 2.2, 2.2, 0, 4.2, 4.28, 2);
    balcony(b, 4, 0.9, 0, 3.85, 4.2, false);
    shutters(b, [-5.4, -3.5, 3.5, 5.4], 1.2, 4.2);
    shutters(b, [-5.4, -3.5, 3.5, 5.4], 4.6, 4.2);
    b.box(WHITE, 14.5, 0.2, 0.12, 0, 3.7, 4.24, { solid: false });
    for (let i = 0; i < 3; i++) b.box(0xcfc7b8, 4.6 - i * 0.5, 0.12, 0.5, 0, i * 0.12, 5.9 - i * 0.35, { solid: false });
    rest(b, 14.4, 10, 2, 3.4, 0.35);
  },
  // Flats of three floors: long balconies of glass, a dark top floor set back
  (b) => {
    b.box(WHITE, 15.4, 7, 11, 0, 0, -0.5).box(SLATE, 12.4, 3.2, 8.6, 0, 7, -1.4, { solid: false }).box(WHITE, 13, 0.25, 9.4, 0, 10.2, -1.2, { solid: false });
    for (const y of [0, 3.5]) for (const x of [-4.7, 4.7]) {
      glazed(b, 4.6, 2.5, x, y + 0.2, 5.04, 3);
      if (y) balcony(b, 5.4, 1.4, x, y + 0.1, 5, true);
    }
    glazed(b, 9.6, 2.3, 0, 7.25, 2.94, 6);
    balcony(b, 15.2, 0.3, 0, 7.15, 4.8, true);
    b.box(STONE, 3, 7.6, 0.6, 0, 0, 5.1, { solid: false });
    glazed(b, 1.6, 2.5, 0, 0.1, 5.42, 2);
    glazed(b, 1.1, 2.6, 0, 3.7, 5.42, 1);
    b.box(SLATE, 3.4, 0.2, 1.7, 0, 2.85, 5.9, { solid: false });
    rest(b, 15.4, 11, 2, 3.5);
  },
  // Terracotta: cream walls, a tiled roof on two heights, arched openings
  (b) => {
    const CREAM = 0xf0e3c6;
    b.box(CREAM, 9.4, 6.6, 10, -2.6, 0, -0.6).box(CREAM, 5.8, 3.6, 9, 4.6, 0, -0.4, { solid: false });
    hip(b, ROOF_TILE, 9.4, 10, 6.8, 2.1, -2.6, -0.6);
    hip(b, ROOF_TILE, 5.6, 9, 3.8, 1.5, 4.7, -0.4, 0.55);
    b.box(CREAM, 4.6, 3, 1.6, -2.6, 0, 5, { solid: false });
    hip(b, ROOF_TILE, 4.6, 1.6, 3.2, 0.8, -2.6, 5, 0.4);
    b.box(0x2f2218, 2.1, 2, 0.1, -2.6, 0, 5.82, { solid: false });
    b.shape(0x2f2218, new THREE.CylinderGeometry(1.05, 1.05, 0.1, 18, 1, false, -Math.PI / 2, Math.PI).rotateX(Math.PI / 2), -2.6, 2, 5.82, { solid: false });
    shutters(b, [-6, 0.9], 1.1, 4.4);
    shutters(b, [-6, -3.9, -1.4, 0.9], 4.3, 4.4);
    b.box(0x6b4a2f, 3.4, 2.4, 0.1, 4.7, 0, 4.12, { solid: false });
    for (const x of [3.6, 4.7, 5.8]) b.box(0x54371f, 0.06, 2.4, 0.14, x, 0, 4.13, { solid: false });
    rest(b, 14.4, 9, 1, 3.4);
  },
  // Three floors of clean lines: grey stone below, white over it, a lit stair of glass
  (b) => {
    b.box(STONE, 14.6, 3.4, 11.2, 0, 0, -0.4).box(WHITE, 14.6, 3.5, 11.2, 0, 3.4, -0.4, { solid: false }).box(WHITE, 9, 3.3, 9, -2.6, 6.9, -1.2, { solid: false });
    b.box(SLATE, 9.8, 0.26, 10, -2.6, 10.2, -1, { solid: false }).box(SLATE, 15, 0.22, 11.8, 0, 6.8, -0.3, { solid: false });
    glazed(b, 1.9, 6.4, 3.1, 0.3, 5.26, 1);
    glazed(b, 5.4, 2.4, -3.8, 4, 5.26, 4);
    glazed(b, 5.4, 2.4, -3.8, 7.3, 3.36, 4);
    glazed(b, 3.6, 2.2, -4.6, 0.6, 5.26, 2);
    b.box(0x2b2118, 1.7, 2.6, 0.12, -0.6, 0.05, 5.26, { solid: false });
    b.box(WHITE, 5.4, 0.24, 2, -0.6, 3, 6, { solid: false }).box(SLATE, 0.26, 3, 0.26, 1.8, 0, 6.8, { solid: false }).box(SLATE, 0.26, 3, 0.26, -3, 0, 6.8, { solid: false });
    balcony(b, 6, 1.2, -3.8, 3.8, 5.2, true);
    balcony(b, 14.4, 0.2, 0, 7, 5, true);
    b.box(0x4b5563, 2.6, 2.5, 0.1, 5.7, 0, 5.24, { solid: false });
    rest(b, 14.6, 11.2, 2, 3.4);
  },
  // Two houses in one, the gables side by side: the staff houses of old Ikoyi, repainted
  (b) => {
    b.box(WHITE, 15, 5.9, 10.4, 0, 0, -0.6);
    for (const x of [-3.75, 3.75]) {
      hip(b, x < 0 ? SLATE : 0x5b2b20, 7.5, 10.4, 6.1, 2, x, -0.6, 0.45);
      b.box(STONE, 3.2, 2.9, 1.5, x + 1.4, 0, 5.2, { solid: false }).box(SLATE, 3.8, 0.2, 2, x + 1.4, 2.9, 5.3, { solid: false });
      b.box(0x4a2c17, 1.1, 2.2, 0.1, x + 1.4, 0, 5.98, { solid: false });
      glazed(b, 2.6, 1.9, x - 1.9, 0.7, 4.64, 2);
      shutters(b, [x - 1.9, x + 1.5], 3.8, 4.6);
      balcony(b, 3.2, 1.2, x + 1.4, 3.15, 4.8, false);
    }
    rest(b, 15, 10.4, 2, 2.9);
  },
];

/** Every villa of a square, as instances: a mesh for each design and each thing it is made of */
export function standVillas(spots: readonly VillaSpot[]): THREE.Object3D[] {
  const out: THREE.Object3D[] = [];
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const one = new THREE.Vector3(1, 1, 1);
  DESIGNS.forEach((_, design) => {
    const mine = spots.filter((s) => s.design === design);
    if (!mine.length) return;
    for (const part of partsOf(design)) {
      const mesh = new THREE.InstancedMesh(part.geometry, part.material, mine.length);
      mesh.name = part.name || 'villa';
      mesh.userData = { ...part.userData, surface: true };
      mine.forEach((s, i) => {
        mesh.setMatrixAt(i, m.compose(new THREE.Vector3(s.x, 0, s.z), q.setFromAxisAngle(up, s.yaw), one));
        if (part.name !== 'panes') mesh.setColorAt(i, new THREE.Color(s.tint));
      });
      mesh.receiveShadow = true;
      mesh.castShadow = part.castShadow;
      mesh.computeBoundingSphere();
      out.push(mesh);
    }
  });
  return out;
}

const made = new Map<number, THREE.Mesh[]>();
function partsOf(design: number): THREE.Mesh[] {
  let parts = made.get(design);
  if (!parts) {
    const b = new Builder();
    DESIGNS[design](b);
    made.set(design, (parts = b.build('villa', { kept: true }).children as THREE.Mesh[]));
  }
  return parts;
}
