import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * The five private jets on sale, each drawn as itself from its maker's published measurements: a
 * HondaJet with its engines on stalks over the wings, a Phenom 300E, a Challenger 350, a
 * Gulfstream G650ER with its big oval windows, and a Global 7500, the longest of them.
 *
 * The body is one smooth skin run through sections (a pointed nose that breaks upward at the
 * windscreen, a level cabin, a tail that sweeps up), painted with a picture wrapped round it: the
 * owner's colour over the top, a pearl belly, two pinstripes, the door, the name. Panes of glass
 * are laid on the skin in polished frames. Wings have a real section, a polished leading edge and
 * a winglet that curves up out of the tip; the engines have a polished lip, a bladed fan and a hot
 * nozzle; there is a T-tail, the landing gear, and the folding stair at the front left door.
 *
 * A jet stands on the ground at its origin's level, its nose toward +x and its left side toward
 * -z. It is five draws: the painted body, everything else, the lights, the stair, the lettering.
 */

interface Surface {
  /** Leading edge at the root, metres back from the nose; height from the body's centre line */
  rootX: number;
  y: number;
  rootChord: number;
  tipChord: number;
  /** From the centre line to where the winglet starts to bend */
  span: number;
  sweep: number;
  dihedral: number;
  thick: number;
}

export interface JetSpec {
  length: number;
  /** Half the body's height and half its width; how high its centre line stands */
  r: number;
  w: number;
  centreY: number;
  noseLen: number;
  tailLen: number;
  /** Where the windscreen starts and ends, as parts of the nose's length */
  screen: [number, number];
  windows: { from: number; count: number; pitch: number; wide: number; high: number; oval: boolean };
  door: { at: number; wide: number; high: number };
  wing: Surface;
  winglet: { height: number; cant: number };
  stab: { chord: number; tip: number; span: number; sweep: number };
  fin: { rootX: number; rootChord: number; tipChord: number; top: number };
  engine: { x: number; y: number; z: number; length: number; r: number; overWing: boolean };
  gear: { nose: number; main: number; track: number; wheel: number };
}

export const JET_SPECS: Record<string, JetSpec> = {
  hondajet: {
    length: 12.99, r: 0.82, w: 0.8, centreY: 1.45, noseLen: 4.2, tailLen: 4.3, screen: [0.5, 0.74],
    windows: { from: 5.55, count: 4, pitch: 0.74, wide: 0.42, high: 0.36, oval: true },
    door: { at: 4.55, wide: 0.66, high: 1.2 },
    wing: { rootX: 5.6, y: -0.6, rootChord: 2.25, tipChord: 0.8, span: 5.6, sweep: 0.13, dihedral: 0.09, thick: 0.34 },
    winglet: { height: 0.62, cant: 1.0 },
    stab: { chord: 1.15, tip: 0.6, span: 2.1, sweep: 0.42 },
    fin: { rootX: 9.6, rootChord: 2.3, tipChord: 1.15, top: 4.5 },
    engine: { x: 7.35, y: 0.62, z: 1.82, length: 2.35, r: 0.43, overWing: true },
    gear: { nose: 2.2, main: 7.4, track: 1.5, wheel: 0.24 },
  },
  phenom: {
    length: 15.64, r: 0.89, w: 0.87, centreY: 1.62, noseLen: 4.3, tailLen: 5.6, screen: [0.46, 0.72],
    windows: { from: 5.75, count: 5, pitch: 0.86, wide: 0.34, high: 0.42, oval: false },
    door: { at: 4.75, wide: 0.72, high: 1.4 },
    wing: { rootX: 6.5, y: -0.62, rootChord: 3.1, tipChord: 0.95, span: 7.35, sweep: 0.45, dihedral: 0.06, thick: 0.42 },
    winglet: { height: 0.95, cant: 1.25 },
    stab: { chord: 1.55, tip: 0.8, span: 2.75, sweep: 0.5 },
    fin: { rootX: 11.3, rootChord: 3.0, tipChord: 1.6, top: 5.05 },
    engine: { x: 9.7, y: 0.46, z: 1.5, length: 2.75, r: 0.5, overWing: false },
    gear: { nose: 2.4, main: 8.7, track: 1.4, wheel: 0.28 },
  },
  challenger: {
    length: 20.9, r: 1.2, w: 1.2, centreY: 2.05, noseLen: 4.4, tailLen: 7.4, screen: [0.36, 0.66],
    windows: { from: 6.0, count: 7, pitch: 0.92, wide: 0.32, high: 0.46, oval: false },
    door: { at: 4.55, wide: 0.8, high: 1.72 },
    wing: { rootX: 7.6, y: -0.85, rootChord: 4.7, tipChord: 1.25, span: 9.7, sweep: 0.52, dihedral: 0.045, thick: 0.62 },
    winglet: { height: 1.45, cant: 1.2 },
    stab: { chord: 2.1, tip: 1.0, span: 3.6, sweep: 0.52 },
    fin: { rootX: 15.0, rootChord: 4.2, tipChord: 2.15, top: 6.05 },
    engine: { x: 12.7, y: 0.52, z: 2.05, length: 3.9, r: 0.7, overWing: false },
    gear: { nose: 2.7, main: 11.0, track: 1.6, wheel: 0.33 },
  },
  g650: {
    length: 30.4, r: 1.4, w: 1.36, centreY: 2.55, noseLen: 6.0, tailLen: 11.2, screen: [0.35, 0.6],
    windows: { from: 7.7, count: 8, pitch: 1.36, wide: 0.72, high: 0.53, oval: true },
    door: { at: 5.75, wide: 0.92, high: 1.85 },
    wing: { rootX: 10.6, y: -1.0, rootChord: 7.2, tipChord: 1.7, span: 14.1, sweep: 0.63, dihedral: 0.05, thick: 0.85 },
    winglet: { height: 1.75, cant: 1.15 },
    stab: { chord: 3.0, tip: 1.35, span: 5.2, sweep: 0.6 },
    fin: { rootX: 21.9, rootChord: 5.9, tipChord: 3.1, top: 7.75 },
    engine: { x: 18.7, y: 0.62, z: 2.55, length: 5.3, r: 0.95, overWing: false },
    gear: { nose: 3.9, main: 15.6, track: 2.15, wheel: 0.44 },
  },
  global7500: {
    length: 33.8, r: 1.38, w: 1.36, centreY: 2.6, noseLen: 5.7, tailLen: 11.4, screen: [0.36, 0.63],
    windows: { from: 7.4, count: 14, pitch: 0.99, wide: 0.42, high: 0.56, oval: false },
    door: { at: 5.75, wide: 0.92, high: 1.85 },
    wing: { rootX: 12.6, y: -1.0, rootChord: 7.4, tipChord: 1.6, span: 14.8, sweep: 0.62, dihedral: 0.05, thick: 0.85 },
    winglet: { height: 1.6, cant: 1.1 },
    stab: { chord: 2.9, tip: 1.3, span: 5.2, sweep: 0.6 },
    fin: { rootX: 25.2, rootChord: 5.8, tipChord: 3.1, top: 8.1 },
    engine: { x: 21.9, y: 0.6, z: 2.5, length: 5.2, r: 0.96, overWing: false },
    gear: { nose: 4.0, main: 17.6, track: 2.15, wheel: 0.44 },
  },
};

/** The model a length belongs to, for a jet named only by its size */
export const specFor = (modelId: string): JetSpec => JET_SPECS[modelId] ?? JET_SPECS.challenger;

// --- The skin ---------------------------------------------------------------------------------

/** Outlines of the nose and of the tail, from 0 to 1 along each, in parts of the body's half height or half width */
const NOSE_BOTTOM: Array<[number, number]> = [[0, -0.36], [0.03, -0.46], [0.1, -0.58], [0.22, -0.73], [0.4, -0.87], [0.65, -0.97], [1, -1]];
const NOSE_SIDE: Array<[number, number]> = [[0, 0.03], [0.03, 0.15], [0.1, 0.29], [0.22, 0.47], [0.4, 0.69], [0.62, 0.88], [0.82, 0.975], [1, 1]];
const TAIL_TOP: Array<[number, number]> = [[0, 1], [0.35, 1], [0.65, 0.94], [0.88, 0.8], [1, 0.62]];
const TAIL_BOTTOM: Array<[number, number]> = [[0, -1], [0.15, -0.93], [0.35, -0.66], [0.6, -0.22], [0.82, 0.16], [1, 0.42]];
const TAIL_SIDE: Array<[number, number]> = [[0, 1], [0.2, 0.96], [0.45, 0.76], [0.7, 0.46], [0.9, 0.19], [1, 0.07]];

const noseTop = (sp: JetSpec): Array<[number, number]> => {
  const [a, b] = sp.screen;
  return [[0, -0.32], [0.03, -0.2], [0.1, -0.06], [a * 0.55, 0.13], [a * 0.94, 0.34], [a + 0.02, 0.4], [(a + b) / 2, 0.66], [b, 0.89], [b + (1 - b) * 0.45, 0.975], [1, 1]];
};

/** The value at t on a smooth line through points, never overshooting them */
function along(points: Array<[number, number]>, t: number): number {
  if (t <= points[0][0]) return points[0][1];
  for (let i = 1; i < points.length; i++) {
    if (t > points[i][0]) continue;
    const [x0, y0] = points[i - 1], [x1, y1] = points[i];
    const slope = (k: number) => {
      if (k <= 0 || k >= points.length - 1) return k <= 0 ? (points[1][1] - points[0][1]) / (points[1][0] - points[0][0]) : 0;
      const l = (points[k][1] - points[k - 1][1]) / (points[k][0] - points[k - 1][0]);
      const r = (points[k + 1][1] - points[k][1]) / (points[k + 1][0] - points[k][0]);
      return l * r <= 0 ? 0 : (2 * l * r) / (l + r);
    };
    const h = x1 - x0, u = (t - x0) / h;
    const m0 = slope(i - 1) * h, m1 = slope(i) * h;
    return (1 + 2 * u) * (1 - u) ** 2 * y0 + u * (1 - u) ** 2 * m0 + u * u * (3 - 2 * u) * y1 + u * u * (u - 1) * m1;
  }
  return points[points.length - 1][1];
}

export class Skin {
  private readonly top: Array<[number, number]>;
  private readonly sp: JetSpec;
  constructor(sp: JetSpec) {
    this.sp = sp;
    this.top = noseTop(sp);
  }

  /** The section at a distance back from the nose: its top and bottom and half width, metres from the centre line */
  public section(a: number): { top: number; bottom: number; half: number } {
    const { r, w, noseLen, tailLen, length } = this.sp;
    if (a < noseLen) {
      const t = a / noseLen;
      return { top: along(this.top, t) * r, bottom: along(NOSE_BOTTOM, t) * r, half: along(NOSE_SIDE, t) * w };
    }
    if (a > length - tailLen) {
      const t = Math.min(1, (a - (length - tailLen)) / tailLen);
      return { top: along(TAIL_TOP, t) * r, bottom: along(TAIL_BOTTOM, t) * r, half: along(TAIL_SIDE, t) * w };
    }
    return { top: r, bottom: -r, half: w };
  }

  /** The point on the skin at `a` back from the nose and an angle down from the top (side +1: the right, +z), pushed out a little */
  public at(a: number, angle: number, side: number, out = 0): THREE.Vector3 {
    const s = this.section(a);
    const mid = (s.top + s.bottom) / 2, high = (s.top - s.bottom) / 2;
    const y = mid + high * Math.cos(angle), z = side * s.half * Math.sin(angle);
    const n = new THREE.Vector2(Math.cos(angle) / Math.max(0.05, high), (side * Math.sin(angle)) / Math.max(0.05, s.half)).normalize();
    return new THREE.Vector3(this.sp.length / 2 - a, this.sp.centreY + y + n.x * out, z + n.y * out);
  }

  /** The angle at which the skin is `y` above the centre line, `a` back from the nose */
  public angleAt(a: number, y: number): number {
    const s = this.section(a);
    return Math.acos(THREE.MathUtils.clamp((y - (s.top + s.bottom) / 2) / ((s.top - s.bottom) / 2), -1, 1));
  }
}

// --- Shapes -----------------------------------------------------------------------------------

/** A sheet of points joined into a smooth surface facing outward from its own middle (or from `from`) */
export function sheet(rows: THREE.Vector3[][], colour: number, from?: THREE.Vector3): THREE.BufferGeometry {
  const n = rows[0].length;
  const pos = new Float32Array(rows.length * n * 3);
  const mid = new THREE.Vector3();
  rows.flat().forEach((p, i) => { p.toArray(pos, i * 3); mid.add(p); });
  mid.divideScalar(rows.length * n);
  const index: number[] = [];
  for (let r = 0; r < rows.length - 1; r++) for (let i = 0; i < n - 1; i++) {
    const a = r * n + i;
    index.push(a, a + 1, a + n + 1, a, a + n + 1, a + n);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setIndex(index);
  return coloured(facing(g, from ?? mid), colour);
}

/** Turns every triangle to face away from a point if, taken together, they face toward it */
function facing(g: THREE.BufferGeometry, from: THREE.Vector3): THREE.BufferGeometry {
  const p = g.getAttribute('position');
  const idx = g.index!;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3();
  let sum = 0;
  for (let i = 0; i < idx.count; i += 3) {
    a.fromBufferAttribute(p, idx.getX(i)); b.fromBufferAttribute(p, idx.getX(i + 1)); c.fromBufferAttribute(p, idx.getX(i + 2));
    n.copy(b).sub(a).cross(c.clone().sub(a));
    sum += n.dot(a.add(b).add(c).divideScalar(3).sub(from));
  }
  if (sum < 0) for (let i = 0; i < idx.count; i += 3) {
    const t = idx.getX(i + 1);
    idx.setX(i + 1, idx.getX(i + 2));
    idx.setX(i + 2, t);
  }
  g.computeVertexNormals();
  return g;
}

const tint = new THREE.Color();
export function coloured(g: THREE.BufferGeometry, colour: number): THREE.BufferGeometry {
  const count = g.getAttribute('position').count;
  tint.set(colour);
  const c = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) tint.toArray(c, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  if (!g.getAttribute('uv')) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
  if (!g.index) g.setIndex([...Array(count).keys()]);
  return g;
}

/** An aerofoil from its upper trailing edge forward round the nose and back underneath: [back from the leading edge, up] */
const FOIL: Array<[number, number]> = [
  [1, 0.05], [0.8, 0.42], [0.58, 0.78], [0.36, 0.98], [0.18, 0.84], [0.07, 0.56], [0.015, 0.26], [0, 0],
  [0.015, -0.18], [0.07, -0.3], [0.18, -0.38], [0.36, -0.38], [0.58, -0.28], [0.8, -0.13], [1, -0.02],
];
/** The part of the section that is the polished leading edge */
const EDGE = [5, 9];

/** One section of a wing: its leading edge, its chord, its thickness, and which way is up there */
interface Rib { x: number; y: number; z: number; chord: number; thick: number; up: [number, number] }

function ribs(list: Rib[], colour: number, polished: number | null, out: THREE.BufferGeometry[]): void {
  const ring = (r: Rib, from: number, to: number, grow: number) => FOIL.slice(from, to + 1).map(([u, v]) =>
    new THREE.Vector3(r.x - u * r.chord + grow, r.y + v * r.thick * 0.5 * r.up[0], r.z + v * r.thick * 0.5 * r.up[1]));
  const rows = list.map((r) => ring(r, 0, FOIL.length - 1, 0));
  out.push(sheet(rows, colour));
  // The tip is closed
  const last = rows[rows.length - 1];
  const tip = sheet([last.slice(0, 8), [...last].reverse().slice(0, 8)], colour, rows[rows.length - 2][4]);
  out.push(tip);
  if (polished !== null) out.push(sheet(list.map((r) => ring(r, EDGE[0], EDGE[1], 0.012 + r.chord * 0.002)), polished, rows[0][0].clone().add(last[0]).multiplyScalar(0.5)));
}

function turned(profile: Array<[number, number]>, segments: number, colour: number, at: THREE.Vector3): THREE.BufferGeometry {
  // (radius, back from the front) points turned round the x axis
  const rows = profile.map(([r, a]) => Array.from({ length: segments + 1 }, (_, i) => {
    const t = (i / segments) * Math.PI * 2;
    return new THREE.Vector3(at.x - a, at.y + r * Math.cos(t), at.z + r * Math.sin(t));
  }));
  return sheet(rows, colour, new THREE.Vector3(at.x - (profile[0][1] + profile[profile.length - 1][1]) / 2, at.y, at.z));
}

export function rod(a: THREE.Vector3, b: THREE.Vector3, r: number, colour: number, seg = 8): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r, r, a.distanceTo(b), seg);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()));
  g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  return coloured(g, colour);
}

export function block(w: number, h: number, d: number, x: number, y: number, z: number, colour: number): THREE.BufferGeometry {
  return coloured(new THREE.BoxGeometry(w, h, d).translate(x, y, z), colour);
}

// --- The paint --------------------------------------------------------------------------------

const css = (hex: number) => `#${new THREE.Color(hex).getHexString()}`;
const PEARL = 0xf4f5f6;
const lightness = (hex: number) => new THREE.Color(hex).getHSL({ h: 0, s: 0, l: 0 }).l;
/** The pinstripe that goes with a colour: gold on dark and white jets, silver on a gold one */
const pinstripe = (paint: number) => (paint === 0xd4af37 ? 0x5b4a1a : 0xc9a24a);

/** A Nigerian registration for a name, always the same one */
export function registration(name: string): string {
  let h = 7;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const letter = (n: number) => String.fromCharCode(65 + (n % 26));
  return `5N-${letter(h)}${letter(h >>> 5)}${letter(h >>> 10)}`;
}

/**
 * The picture wrapped round the body. Across it is round the body (the middle column the top, the
 * edges the belly, the right side of the aircraft on the left half); up it is from nose to tail.
 */
function paintwork(sp: JetSpec, skin: Skin, paint: number, tall: number): THREE.CanvasTexture {
  const H = tall, W = tall / 4;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const g = canvas.getContext('2d')!;
  const L = sp.length;
  const row = (a: number) => H - (a / L) * H;
  const col = (angle: number, side: number) => (0.5 - (side * angle) / (Math.PI * 2)) * W;
  const perCol = (Math.PI * (sp.r + sp.w)) / W, perRow = L / H;
  const white = lightness(paint) > 0.9;
  g.fillStyle = css(white ? 0xdfe3e8 : PEARL);
  g.fillRect(0, 0, W, H);

  // The owner's colour over the top: down under the nose, up in a long curve behind the door, down again to the tail
  const edge = (a: number): number => {
    const t = a / L;
    return along([[0, 2.35], [0.1, 2.2], [0.24, 1.98], [0.45, 1.9], [0.62, 1.98], [0.78, 2.3], [0.9, 2.75], [1, 3.0]], t);
  };
  const ribbon = (from: number, to: number, colour: string) => {
    for (const side of [-1, 1]) {
      g.beginPath();
      for (let i = 0; i <= 60; i++) g.lineTo(col(from < 0 ? 0 : edge((i / 60) * L) + from, side), row((i / 60) * L));
      for (let i = 60; i >= 0; i--) g.lineTo(col(edge((i / 60) * L) + to, side), row((i / 60) * L));
      g.closePath();
      g.fillStyle = colour;
      g.fill();
    }
  };
  ribbon(-1, 0, css(paint));
  ribbon(0, 0.05, css(pinstripe(paint)));
  ribbon(0.1, 0.125, css(white ? 0x1e3a8a : paint));

  const lines = lightness(paint) < 0.3 ? 'rgba(255,255,255,0.32)' : 'rgba(30,41,59,0.38)';
  // Along a side the picture runs nose to tail; these draw upright shapes and words on it
  const upright = (a: number, y: number, side: number, draw: () => void) => {
    g.save();
    g.translate(col(skin.angleAt(a, y), side), row(a));
    g.rotate((side * Math.PI) / 2);
    g.scale(1 / perRow, 1 / perCol); // now in metres
    draw();
    g.restore();
  };
  for (const side of [-1, 1]) {
    // Under each pane, so that far away the window is still there
    g.fillStyle = '#10161d';
    for (let i = 0; i < sp.windows.count; i++) upright(sp.windows.from + i * sp.windows.pitch, windowY(sp), side, () => {
      const { wide, high, oval } = sp.windows;
      g.beginPath();
      if (oval) g.ellipse(0, 0, wide / 2, high / 2, 0, 0, Math.PI * 2);
      else g.roundRect(-wide / 2, -high / 2, wide, high, wide * 0.36);
      g.fill();
    });
    // Seams between the panels of the skin
    g.strokeStyle = lines;
    g.lineWidth = Math.max(1, H / 1400);
    for (const a of [sp.noseLen * sp.screen[0] * 0.72, sp.noseLen * 1.02, L * 0.5, L - sp.tailLen * 0.9, L - sp.tailLen * 0.3]) {
      g.globalAlpha = 0.5;
      g.beginPath(); g.moveTo(col(0, side), row(a)); g.lineTo(col(Math.PI, side), row(a)); g.stroke();
    }
    g.globalAlpha = 1;
    // The way out over the wing, on the right, or on both sides of the big ones
    const exitAt = sp.windows.from + (sp.windows.count - 2) * sp.windows.pitch;
    upright(exitAt, windowY(sp), side, () => {
      g.lineWidth = 0.018;
      g.beginPath(); g.roundRect(-sp.windows.wide * 0.85, -sp.windows.high * 0.95, sp.windows.wide * 1.7, sp.windows.high * 1.9, 0.1); g.stroke();
    });
  }
  // The door, front left: its outline and its handle
  upright(sp.door.at, sill(sp) + sp.door.high / 2, -1, () => {
    g.strokeStyle = lines;
    g.lineWidth = 0.03;
    g.beginPath(); g.roundRect(-sp.door.wide / 2, -sp.door.high / 2, sp.door.wide, sp.door.high, 0.14); g.stroke();
    g.fillStyle = 'rgba(148,163,184,0.9)';
    g.fillRect(sp.door.wide * 0.18, 0, 0.16, 0.05);
  });
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/** The middle of the cabin windows, and the door's sill, metres from the body's centre line */
export const windowY = (sp: JetSpec) => sp.r * 0.3;
export const sill = (sp: JetSpec) => -sp.r * 0.62;

/**
 * The lettering on one sheet: the name (upper half), the registration, and the owner's initial in a
 * ring for the fin. Says how wide the name came out, as a part of the sheet.
 */
function lettering(name: string, paint: number, fin: number, reg: string): { texture: THREE.CanvasTexture; nameWide: number } {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 256;
  const g = c.getContext('2d')!;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const readable = (on: number) => (lightness(on) > 0.55 ? '#16213a' : '#f8fafc');
  g.fillStyle = '#16213a';
  g.font = 'italic 700 112px Georgia, "Times New Roman", serif';
  g.fillText(name, 512, 68, 1000);
  const nameWide = Math.min(1000, g.measureText(name).width + 24) / 1024;
  g.fillStyle = readable(paint);
  g.font = '700 84px "Outfit Variable", Arial, sans-serif';
  g.fillText(reg, 250, 194, 480);
  g.strokeStyle = css(pinstripe(paint));
  g.lineWidth = 7;
  g.beginPath(); g.arc(640, 192, 56, 0, Math.PI * 2); g.stroke();
  g.fillStyle = readable(fin);
  g.font = 'italic 700 78px Georgia, "Times New Roman", serif';
  g.fillText([...name][0] ?? 'N', 638, 196);
  const texture = new THREE.CanvasTexture(c);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return { texture, nameWide };
}

// --- The aircraft -----------------------------------------------------------------------------

const GLASS = 0x0b1118;
const METAL = 0xd5dadf;
const DARK = 0x16191d;
const TYRE = 0x101113;
/** Everything but the painted body: colours are in the shapes, so one look serves all of it, on every jet */
export const parts = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.24, metalness: 0.28, name: 'jet parts' });
const lamps = new THREE.MeshBasicMaterial({ vertexColors: true, name: 'jet lights' });

export interface JetOptions {
  /** The stair let down and the door open, as she stands waiting for her owner */
  stair?: boolean;
  /** The landing gear drawn by itself (named 'gear'), so that it can fold away */
  gearApart?: boolean;
  /** How finely the paint is drawn (rows from nose to tail): less for a small picture */
  paintRows?: number;
}

export function buildJet(modelId: string, paint: number, name: string, options: JetOptions = {}): THREE.Group {
  const sp = specFor(modelId);
  const L = sp.length;
  const skin = new Skin(sp);
  const xAt = (a: number) => L / 2 - a;
  const jet = new THREE.Group();
  jet.name = `private jet ${modelId}`;
  const solid: THREE.BufferGeometry[] = [];
  const glow: THREE.BufferGeometry[] = [];
  const white = lightness(paint) > 0.9;
  const accent = white ? 0x1e3a8a : paint;

  // The body
  const stations: number[] = [];
  for (const t of [0, 0.012, 0.03, 0.06, 0.1, 0.16, 0.24]) stations.push(t * sp.noseLen);
  const [s0, s1] = sp.screen;
  for (const t of [s0 * 0.94, s0 + 0.02, s0 + (s1 - s0) * 0.3, s0 + (s1 - s0) * 0.6, s1, s1 + (1 - s1) * 0.3, s1 + (1 - s1) * 0.65, 1]) stations.push(t * sp.noseLen);
  for (const t of [0, 0.12, 0.24, 0.36, 0.48, 0.6, 0.72, 0.84, 0.94, 1]) stations.push(L - sp.tailLen + t * sp.tailLen);
  const AROUND = 32;
  const rows = stations.map((a) => Array.from({ length: AROUND + 1 }, (_, i) => {
    // From the belly up the right side, over the top and down the left
    const t = (i / AROUND) * 2 - 1;
    return skin.at(a, Math.abs(t) * Math.PI, t < 0 ? 1 : -1);
  }));
  const body = sheet(rows, 0xffffff);
  body.deleteAttribute('color');
  const uv = body.getAttribute('uv') as THREE.BufferAttribute;
  stations.forEach((a, r) => { for (let i = 0; i <= AROUND; i++) uv.setXY(r * (AROUND + 1) + i, i / AROUND, a / L); });
  // The two edges of the wrap meet under the belly: one normal for both, so no seam shows
  const nrm = body.getAttribute('normal');
  for (let r = 0; r < rows.length; r++) for (const i of [r * (AROUND + 1), r * (AROUND + 1) + AROUND]) nrm.setXYZ(i, nrm.getX(i), nrm.getY(i), 0);
  const map = paintwork(sp, skin, paint, options.paintRows ?? 2048);
  const coat = new THREE.MeshStandardMaterial({ map, roughness: 0.22, metalness: 0.12, name: 'jet paint' });
  const hull = new THREE.Mesh(body, coat);
  hull.name = 'body';
  jet.add(hull);

  // The panes: each lies on the skin in a polished frame
  const pane = (a: number, y: number, side: number, wide: number, high: number, oval: boolean) => {
    const outline = (grow: number, out: number): THREE.Vector3[] => Array.from({ length: 17 }, (_, i) => {
      const t = (i / 16) * Math.PI * 2;
      const pow = oval ? 1 : 0.62;
      const bend = (v: number) => Math.sign(v) * Math.abs(v) ** pow;
      const da = bend(Math.cos(t)) * (wide / 2 + grow), dy = bend(Math.sin(t)) * (high / 2 + grow);
      return skin.at(a + da, skin.angleAt(a + da, y + dy), side, out);
    });
    const inside = new THREE.Vector3(xAt(a), sp.centreY + y, 0);
    const middle = skin.at(a, skin.angleAt(a, y), side, 0.016);
    solid.push(sheet([outline(0.045, 0.006), outline(0, 0.016)], METAL, inside));
    solid.push(sheet([outline(0, 0.015), outline(0, 0.016).map(() => middle.clone())], GLASS, inside));
  };
  for (const side of [-1, 1]) for (let i = 0; i < sp.windows.count; i++) {
    pane(sp.windows.from + i * sp.windows.pitch, windowY(sp), side, sp.windows.wide, sp.windows.high, sp.windows.oval);
  }
  // The windscreen: two panes in front, one at each side, a small one behind it, dark posts between
  const nl = sp.noseLen;
  const glassPane = (side: number, corners: Array<[number, number]>, grow: number, out: number, colour: number) => {
    // Corners: front low, back low... given as [along, angle] at (inner front, outer front, outer back, inner back)
    const [p, q, r2, s] = corners;
    const mid = corners.reduce((m, c) => [m[0] + c[0] / 4, m[1] + c[1] / 4], [0, 0]);
    const put = (u: number, v: number) => {
      const a = (p[0] * (1 - u) + q[0] * u) * (1 - v) + (s[0] * (1 - u) + r2[0] * u) * v;
      const g2 = (p[1] * (1 - u) + q[1] * u) * (1 - v) + (s[1] * (1 - u) + r2[1] * u) * v;
      return skin.at(mid[0] + (a - mid[0]) * grow, mid[1] + (g2 - mid[1]) * grow, side, out);
    };
    solid.push(sheet([0, 0.33, 0.67, 1].map((v) => [0, 0.25, 0.5, 0.75, 1].map((u) => put(u, v))), colour, new THREE.Vector3(xAt(mid[0]), sp.centreY - sp.r * 0.4, 0)));
  };
  const f = s0 + 0.025, b = s1 - 0.03, len = b - f;
  for (const side of [-1, 1]) {
    const panes: Array<Array<[number, number]>> = [
      [[f * nl, 0.05], [(f + len * 0.16) * nl, 0.82], [(b + len * 0.06) * nl, 0.66], [b * nl, 0.04]],
      [[(f + len * 0.24) * nl, 0.93], [(f + len * 0.62) * nl, 1.33], [(b + len * 0.42) * nl, 1.13], [(b + len * 0.12) * nl, 0.76]],
      [[(f + len * 0.8) * nl, 1.36], [(f + len * 1.0) * nl, 1.4], [(b + len * 0.78) * nl, 1.24], [(b + len * 0.52) * nl, 1.15]],
    ];
    for (const p of panes) {
      glassPane(side, p, 1.1, 0.008, lightness(paint) < 0.3 ? 0x9aa3ad : DARK);
      glassPane(side, p, 1, 0.018, GLASS);
    }
  }

  // Wings, each running out and curving up into its winglet
  const wing = sp.wing;
  const wingAt = (side: number, z: number): Rib => {
    const t = z / wing.span;
    // The trailing edge kinks: the inner third is broader
    const chord = wing.rootChord + (wing.tipChord * 1.35 - wing.rootChord) * Math.min(1, t / 0.94) + (t < 0.34 ? 0 : -0.35 * wing.tipChord * ((t - 0.34) / 0.66));
    return { x: xAt(wing.rootX + z * Math.tan(wing.sweep)), y: sp.centreY + wing.y + z * Math.sin(wing.dihedral), z: side * z, chord, thick: wing.thick * (1 - 0.74 * t), up: [1, 0] };
  };
  for (const side of [-1, 1]) {
    // (from just inside the fairing: a wing drawn right through would stand up out of the cabin's floor)
    const list = [(sp.w * 0.86) / wing.span, 0.34, 0.68, 1].map((t) => wingAt(side, t * wing.span));
    const tip = list[3];
    ribs(list, PEARL, METAL, solid);
    // The bend and the winglet, in the owner's colour
    const bend: Rib[] = [];
    const R = sp.winglet.height * 0.42;
    for (let i = 0; i <= 5; i++) {
      const straight = i === 5;
      const turn = sp.winglet.cant * Math.min(1, i / 4);
      const outZ = R * Math.sin(turn) + (straight ? Math.cos(turn) * (sp.winglet.height - R * (1 - Math.cos(turn))) / Math.sin(turn) : 0);
      const upY = R * (1 - Math.cos(turn)) + (straight ? sp.winglet.height - R * (1 - Math.cos(turn)) : 0);
      const t = i / 5;
      bend.push({
        x: tip.x - (outZ * Math.tan(wing.sweep) + upY * 0.75), y: tip.y + upY, z: tip.z + side * outZ,
        chord: tip.chord * (1 - 0.12 * t * 4 * 0.5 - (straight ? 0.3 : 0)), thick: tip.thick * (1 - 0.4 * t), up: [Math.cos(turn), -side * Math.sin(turn)],
      });
    }
    ribs(bend, accent, METAL, solid);
    // Flaps and ailerons: thin dark gaps on the upper face; flap track fairings beneath
    for (const [z0, z1, back] of [[0.14, 0.62, 0.76], [0.68, 0.95, 0.8]] as const) {
      const p = [z0, z1].map((t) => wingAt(side, t * wing.span));
      const line = (o: number) => p.map((r) => new THREE.Vector3(r.x - (back + o) * r.chord, r.y + r.thick * 0.26 + 0.012, r.z));
      solid.push(sheet([line(0), line(0.012)], 0x7c8691, new THREE.Vector3(p[0].x, 0, p[0].z)));
    }
    for (const t of [0.3, 0.56]) {
      const r = wingAt(side, t * wing.span);
      const pod = new THREE.SphereGeometry(1, 8, 6).scale(r.chord * 0.2, r.thick * 0.22, r.thick * 0.18).translate(r.x - r.chord * 0.9, r.y - r.thick * 0.2, r.z);
      solid.push(coloured(pod, PEARL));
    }
  }
  // The wing's root is wrapped in a long smooth fairing under the belly
  const fairing = new THREE.SphereGeometry(1, 20, 10).scale(wing.rootChord * 0.86, sp.r * 0.5, sp.w * 1.12);
  fairing.translate(xAt(wing.rootX + wing.rootChord * 0.52), sp.centreY - sp.r * 0.68, 0);
  const under = fairing.getAttribute('position');
  for (let i = 0; i < under.count; i++) under.setY(i, Math.min(under.getY(i), sp.centreY + sill(sp) - 0.05));
  fairing.computeVertexNormals();
  solid.push(coloured(fairing, white ? 0xdfe3e8 : PEARL));

  // The fin, a fillet running forward from its foot, and the tailplane across its top
  const fin = sp.fin;
  const foot = sp.centreY + sp.r * 0.62;
  const finH = fin.top - foot;
  const lean = (fin.rootChord - fin.tipChord) * 1.08;
  const finRib = (t: number, extra = 0): Rib => ({
    x: xAt(fin.rootX + lean * t - extra), y: foot + finH * t, z: 0, chord: fin.rootChord + (fin.tipChord - fin.rootChord) * t + extra,
    thick: fin.rootChord * 0.115 * (1 - 0.35 * t), up: [0, 1],
  });
  ribs([finRib(0, fin.rootChord * 0.55), finRib(0.1, fin.rootChord * 0.3), finRib(0.2, fin.rootChord * 0.08), finRib(0.34), finRib(0.7), finRib(1)], accent, METAL, solid);
  const rudder = [0.22, 0.95].map((t) => finRib(t));
  for (const side of [-1, 1]) solid.push(sheet([0.68, 0.692].map((u) => rudder.map((r) => new THREE.Vector3(r.x - u * r.chord, r.y, side * (r.thick * 0.33 + 0.012)))), 0x7c8691, new THREE.Vector3(rudder[0].x, rudder[0].y, 0)));
  const top = finRib(1);
  const stab = sp.stab;
  for (const side of [-1, 1]) {
    ribs([0, 0.5, 1].map((t) => ({
      x: top.x - 0.1 * stab.chord - t * stab.span * Math.tan(stab.sweep), y: fin.top - 0.02 - t * stab.span * 0.025, z: side * t * stab.span,
      chord: stab.chord + (stab.tip - stab.chord) * t, thick: stab.chord * 0.11 * (1 - 0.5 * t), up: [1, 0] as [number, number],
    })), PEARL, METAL, solid);
  }
  // The bullet where they cross
  solid.push(turned([[0.01, 0], [0.1, 0.12], [0.16, 0.4], [0.17, 0.9], [0.08, 1.35], [0.01, 1.5]].map(([r, a]) => [r * stab.chord * 0.62, a * stab.chord * 0.95] as [number, number]), 10, accent, new THREE.Vector3(top.x + stab.chord * 0.14, fin.top, 0)));

  // Engines
  const e = sp.engine;
  for (const side of [-1, 1]) {
    const at = new THREE.Vector3(xAt(e.x), sp.centreY + e.y, side * e.z);
    const R = e.r, N = e.length;
    solid.push(turned([[R * 0.97, N * 0.075], [R * 1.0, N * 0.16], [R * 1.01, N * 0.36], [R * 0.97, N * 0.6], [R * 0.84, N * 0.8], [R * 0.7, N * 0.93]], 24, PEARL, at));
    solid.push(turned([[R * 0.8, N * 0.05], [R * 0.82, N * 0.015], [R * 0.87, 0], [R * 0.93, N * 0.02], [R * 0.975, N * 0.078]], 24, METAL, at));
    solid.push(turned([[R * 0.7, N * 0.925], [R * 0.6, N]], 20, 0x8d949c, at));
    // Inside: the duct, the fan with its blades and spinner, the hot end
    const duct = turned([[R * 0.81, N * 0.045], [R * 0.79, N * 0.2]], 20, 0x4b5563, at);
    const di = duct.index!;
    for (let i = 0; i < di.count; i += 3) { const t = di.getX(i + 1); di.setX(i + 1, di.getX(i + 2)); di.setX(i + 2, t); }
    duct.computeVertexNormals();
    solid.push(duct);
    const face = (a: number, rad: number, forward: boolean, colour: number) => {
      const disc = new THREE.CircleGeometry(rad, 20).rotateY(forward ? Math.PI / 2 : -Math.PI / 2).translate(at.x - a, at.y, at.z);
      solid.push(coloured(disc, colour));
    };
    face(N * 0.2, R * 0.8, true, 0x1b2026);
    face(N * 0.99, R * 0.6, false, 0x15181b);
    for (let i = 0; i < 18; i++) {
      const t = (i / 18) * Math.PI * 2, w = 0.2;
      const p = (rad: number, ang: number, a: number) => new THREE.Vector3(at.x - a, at.y + rad * R * Math.cos(ang), at.z + rad * R * Math.sin(ang));
      solid.push(sheet([[p(0.22, t, N * 0.185), p(0.22, t + 0.3, N * 0.196)], [p(0.78, t + 0.12, N * 0.18), p(0.78, t + 0.12 + w, N * 0.196)]], 0x9aa3ad, new THREE.Vector3(at.x - N, at.y, at.z)));
    }
    solid.push(turned([[0.004, N * 0.1], [R * 0.13, N * 0.135], [R * 0.24, N * 0.19]], 12, 0xe5e7eb, at));
    solid.push(turned([[R * 0.34, N * 0.96], [R * 0.2, N * 1.04], [0.004, N * 1.12]], 12, 0x6b7280, at));
    // What holds it: a stub from the body, or on the HondaJet a stalk up from the wing
    if (e.overWing) {
      const base = wingAt(side, e.z);
      ribs([
        { x: at.x - N * 0.34, y: base.y, z: at.z, chord: N * 0.42, thick: 0.17, up: [0, 1] },
        { x: at.x - N * 0.24, y: at.y - R * 0.86, z: at.z, chord: N * 0.5, thick: 0.15, up: [0, 1] },
      ], PEARL, null, solid);
    } else {
      const a = e.x + N * 0.32;
      ribs([
        { x: xAt(a), y: at.y - R * 0.1, z: side * skin.section(a).half * 0.7, chord: N * 0.56, thick: R * 0.44, up: [1, 0] },
        { x: xAt(a), y: at.y, z: side * (e.z - R * 0.85), chord: N * 0.52, thick: R * 0.34, up: [1, 0] },
      ], PEARL, null, solid);
    }
  }

  // Landing gear, on twin wheels with bright hubs, the doors hanging open beside the legs
  const legs: THREE.BufferGeometry[] = options.gearApart ? [] : solid;
  const wheel = (x: number, z: number, r: number, wide: number) => {
    const g1 = new THREE.CylinderGeometry(r, r, wide, 16).rotateX(Math.PI / 2).translate(x, r, z);
    const g2 = new THREE.CylinderGeometry(r * 0.52, r * 0.52, wide + 0.02, 12).rotateX(Math.PI / 2).translate(x, r, z);
    legs.push(coloured(g1, TYRE), coloured(g2, 0xb6bdc5));
  };
  const G = sp.gear, wr = G.wheel, nr = wr * 0.72;
  const noseX = xAt(G.nose);
  const chin = sp.centreY + skin.section(G.nose).bottom + 0.1;
  legs.push(rod(new THREE.Vector3(noseX, nr, 0), new THREE.Vector3(noseX - 0.08, chin, 0), 0.055, METAL));
  legs.push(rod(new THREE.Vector3(noseX, nr + 0.12, 0), new THREE.Vector3(noseX - 0.6, chin, 0), 0.032, METAL, 6));
  for (const z of [-1, 1]) {
    wheel(noseX, z * nr * 0.42, nr, nr * 0.5);
    legs.push(block(L * 0.018, L * 0.009, 0.02, noseX - 0.08, chin - L * 0.004 - 0.06, z * nr * 0.8, PEARL));
  }
  for (const side of [-1, 1]) {
    const mx = xAt(G.main), mz = side * G.track;
    const under = wingAt(side, G.track).y - 0.05;
    legs.push(rod(new THREE.Vector3(mx, wr, mz), new THREE.Vector3(mx + 0.05, under, mz), 0.075, METAL));
    legs.push(rod(new THREE.Vector3(mx, wr + 0.14, mz), new THREE.Vector3(mx, under, mz - side * 0.62), 0.045, METAL, 6));
    const twins = L > 14 ? [-1, 1] : [0];
    for (const k of twins) wheel(mx, mz + k * wr * 0.44, wr, wr * 0.52);
    legs.push(block(wr * 1.5, (under - wr) * 0.8, 0.03, mx, under - (under - wr) * 0.4, mz + side * wr * 0.95, PEARL));
  }

  // The outlet at the very end of the tail
  const end = skin.section(L);
  solid.push(coloured(new THREE.CircleGeometry(Math.max(end.half, 0.07) * 1.1, 10).rotateY(-Math.PI / 2).translate(-L / 2 - 0.004, sp.centreY + (end.top + end.bottom) / 2, 0), 0x2b2f34));

  // Aerials on the back and belly, the probes at the nose
  solid.push(...[[sp.noseLen * 1.25, 0.26], [L * 0.44, 0.3]].map(([a, h]) => {
    const list: THREE.BufferGeometry[] = [];
    ribs([{ x: xAt(a), y: sp.centreY + sp.r - 0.03, z: 0, chord: 0.36, thick: 0.05, up: [0, 1] }, { x: xAt(a + 0.16), y: sp.centreY + sp.r + h, z: 0, chord: 0.18, thick: 0.03, up: [0, 1] }], PEARL, null, list);
    return mergeGeometries(list)!;
  }));
  for (const side of [-1, 1]) {
    const p = skin.at(sp.noseLen * 0.26, 1.7, side, 0.06);
    solid.push(rod(p, p.clone().add(new THREE.Vector3(0.24, 0, 0)), 0.014, METAL, 5));
  }

  // Lights: red at the left wingtip, green at the right, white on the tail, red beacons, warm lamps at the wing roots
  const lamp = (at: THREE.Vector3, r: number, colour: number) => glow.push(coloured(new THREE.SphereGeometry(r, 8, 6).translate(at.x, at.y, at.z), colour));
  for (const side of [-1, 1]) {
    const tip = wingAt(side, wing.span);
    lamp(new THREE.Vector3(tip.x - 0.05, tip.y + 0.02, tip.z + side * 0.03), 0.06, side < 0 ? 0xff2a2a : 0x22ff66);
    const root = wingAt(side, sp.w * 1.25);
    lamp(new THREE.Vector3(root.x - 0.02, root.y + 0.02, root.z), 0.085, 0xfff4d6);
  }
  lamp(new THREE.Vector3(xAt(L) - 0.02, sp.centreY + sp.r * 0.52, 0), 0.05, 0xffffff);
  lamp(new THREE.Vector3(xAt(L * 0.42), sp.centreY + sp.r + 0.03, 0), 0.07, 0xff2a2a);

  const everything = new THREE.Mesh(mergeGeometries(solid)!, parts);
  everything.name = 'parts';
  const lit = new THREE.Mesh(mergeGeometries(glow)!, lamps);
  lit.name = 'lights';
  jet.add(everything, lit);
  if (options.gearApart) {
    const gear = new THREE.Mesh(mergeGeometries(legs)!, parts);
    gear.name = 'gear';
    jet.add(gear);
  }

  // The lettering: the name along the outside of each engine, the registration before the tail, the initial on the fin
  const reg = registration(name);
  const { texture: words, nameWide } = lettering(name, paint, accent, reg);
  const letters: THREE.BufferGeometry[] = [];
  const word = (a: number, y: number, side: number, wide: number, high: number, u0: number, v0: number, u1: number, v1: number) => {
    // Laid on the skin, so it curves with the body
    const N = 4;
    const grid = [0, 1].map((k) => Array.from({ length: N + 1 }, (_, i) => {
      const at = a + (side < 0 ? 1 : -1) * (i / N - 0.5) * wide; // read from the left: nose to tail on the left side
      return skin.at(at, skin.angleAt(at, y + (k - 0.5) * high), side, 0.012);
    }));
    const s = sheet(grid, 0xffffff, new THREE.Vector3(xAt(a), sp.centreY, 0));
    const t = s.getAttribute('uv') as THREE.BufferAttribute;
    for (let k = 0; k < 2; k++) for (let i = 0; i <= N; i++) t.setXY(k * (N + 1) + i, u0 + (u1 - u0) * (i / N), v0 + (v1 - v0) * k);
    letters.push(s);
  };
  // The name as big as the engine's side takes it: its length, or four fifths of its height
  const shape = nameWide * 8;
  const nameLong = Math.min(e.length * 0.66, e.r * 1.05 * shape);
  for (const side of [-1, 1]) {
    const cx = xAt(e.x + e.length * 0.41), cy = sp.centreY + e.y, reach = (nameLong / shape) / 2 / e.r;
    const grid = [-1, -0.33, 0.33, 1].map((k) => Array.from({ length: 5 }, (_, i) => {
      const back = (side < 0 ? 1 : -1) * (i / 4 - 0.5) * nameLong;
      const swell = e.r * (1.012 - 0.05 * Math.max(0, back / e.length) ** 1.2 * 2.2) + 0.012;
      return new THREE.Vector3(cx - back, cy + Math.sin(k * reach) * swell, side * (e.z + Math.cos(k * reach) * swell));
    }));
    const plate = sheet(grid, 0xffffff, new THREE.Vector3(cx, cy, side * e.z));
    const map2 = plate.getAttribute('uv') as THREE.BufferAttribute;
    for (let k = 0; k < 4; k++) for (let i = 0; i < 5; i++) map2.setXY(k * 5 + i, 0.5 + (i / 4 - 0.5) * nameWide, 0.5 + 0.5 * (k / 3));
    letters.push(plate);
    const ra = L - sp.tailLen * 0.42;
    word(ra, skin.section(ra).bottom * 0.62 + skin.section(ra).top * 0.38, side, sp.r * 1.25, sp.r * 0.31, 0, 0, 0.49, 0.5);
    const m = finRib(0.56);
    const size = m.chord * 0.42;
    const s = sheet([[-1, 1], [-1, 1]].map((r2, k) => r2.map((u) => new THREE.Vector3(m.x - m.chord * 0.36 + (side < 0 ? -u : u) * size * 0.5, m.y + (k - 0.5) * size, side * (m.thick * 0.5 + 0.02)))), 0xffffff, new THREE.Vector3(m.x, m.y, 0));
    const t = s.getAttribute('uv') as THREE.BufferAttribute;
    t.setXY(0, 0.5625, 0); t.setXY(1, 0.6875, 0); t.setXY(2, 0.5625, 0.5); t.setXY(3, 0.6875, 0.5);
    letters.push(s);
  }
  const sheetOfWords = mergeGeometries(letters)!;
  sheetOfWords.deleteAttribute('color');
  const ink = new THREE.MeshStandardMaterial({ map: words, transparent: true, roughness: 0.3, metalness: 0.1, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, name: 'jet lettering' });
  const written = new THREE.Mesh(sheetOfWords, ink);
  written.name = 'lettering';
  jet.add(written);

  if (options.stair !== false) jet.add(stairway(sp, skin));

  jet.userData.length = L;
  jet.userData.span = (wing.span + sp.winglet.height) * 2;
  /** Where the foot of the stair is, before the jet is turned or moved */
  jet.userData.boarding = new THREE.Vector3(xAt(sp.door.at), 0, -(sp.w + stairRun(sp) + 0.7));
  /** Its top, at the door */
  jet.userData.door = new THREE.Vector3(xAt(sp.door.at), sp.centreY + sill(sp), -sp.w * 0.8);
  jet.userData.dispose = () => {
    jet.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
    map.dispose(); words.dispose(); coat.dispose(); ink.dispose();
  };
  return jet;
}

const stairRun = (sp: JetSpec) => (sp.centreY + sill(sp)) * 0.95;

/** The door let down as a stair: treads lit along their edges, rails at both sides, and the warm light of the cabin behind */
function stairway(sp: JetSpec, skin: Skin): THREE.Mesh {
  const list: THREE.BufferGeometry[] = [];
  const x = sp.length / 2 - sp.door.at;
  const floor = sp.centreY + sill(sp);
  const run = stairRun(sp);
  const wide = sp.door.wide;
  const z0 = -sp.w * 0.94;
  // The way in: the opening on the skin, lit and warm, and darker toward its head
  const N = 6;
  const opening = Array.from({ length: N + 1 }, (_, k) => [-0.5, 0.5].map((u) => {
    const a = sp.door.at + u * wide;
    return skin.at(a, skin.angleAt(a, sill(sp) + (k / N) * sp.door.high), -1, 0.02);
  }));
  const way = sheet(opening, 0x6b4a2c, new THREE.Vector3(x, sp.centreY, 0));
  const c = way.getAttribute('color') as THREE.BufferAttribute;
  for (let k = 0; k <= N; k++) for (let i = 0; i < 2; i++) { tint.set(0x8a6038).lerp(new THREE.Color(0x1f1712), k / N); c.setXYZ(k * 2 + i, tint.r, tint.g, tint.b); }
  list.push(way);
  // The door itself, now the underside of the stair, and its treads
  const steps = Math.max(4, Math.round(floor / 0.23));
  const slope = Math.atan2(floor - 0.12, run);
  const slab = new THREE.BoxGeometry(wide, 0.07, Math.hypot(run, floor - 0.12)).rotateX(-slope).translate(x, (floor + 0.12) / 2 - 0.09, z0 - run / 2);
  list.push(coloured(slab, PEARL));
  for (let i = 0; i < steps; i++) {
    const t = (i + 0.5) / steps;
    list.push(block(wide * 0.86, 0.045, (run / steps) * 0.95, x, floor - t * (floor - 0.12), z0 - t * run, 0x374151));
    list.push(block(wide * 0.86, 0.022, 0.03, x, floor - t * (floor - 0.12) + 0.024, z0 - t * run - (run / steps) * 0.46, 0xf4e3b5));
  }
  for (const u of [-0.47, 0.47]) {
    const head = new THREE.Vector3(x + u * wide, floor + 0.8, z0 - 0.06), heel = new THREE.Vector3(x + u * wide, 0.92, z0 - run);
    list.push(rod(head, heel, 0.022, METAL, 6));
    for (const t of [0.02, 0.5, 0.98]) {
      const p = head.clone().lerp(heel, t);
      list.push(rod(p, new THREE.Vector3(p.x, p.y - 0.82, p.z), 0.016, METAL, 5));
    }
  }
  // A red carpet out from its foot, between gold posts
  const foot = z0 - run;
  list.push(block(1.3, 0.02, 5, x, 0.085, foot - 2.3, 0xa61b2b));
  for (const u of [-0.95, 0.95]) for (const back of [0.9, 2.6, 4.3]) {
    list.push(rod(new THREE.Vector3(x + u, 0.07, foot - back), new THREE.Vector3(x + u, 1.0, foot - back), 0.03, 0xc9a24a, 8));
    list.push(coloured(new THREE.CylinderGeometry(0.16, 0.18, 0.04, 12).translate(x + u, 0.09, foot - back), 0xc9a24a));
    if (back < 4) list.push(rod(new THREE.Vector3(x + u, 0.88, foot - back), new THREE.Vector3(x + u, 0.88, foot - back - 1.7), 0.022, 0x7f1022, 6));
  }
  const stair = new THREE.Mesh(mergeGeometries(list)!, parts);
  stair.name = 'stair';
  return stair;
}
