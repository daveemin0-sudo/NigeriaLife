import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Obstruction, Zone } from '../plan/CityPlan';
import { LAGOS_AREAS } from '../LagosAreas';
import { SIDE_ROADS } from '../expressway/layout';
import { LEKKI, midway } from '../lekki/LekkiLayout';
import { metresTo, roadAt, streetLabel } from '../Streets';

/**
 * The green signs over the road before Lagos's big junctions: which street each way is, and the
 * parts of town that lie along it. Nothing on them is written by hand. Each looks the way out of its
 * junction up in the city's road plan, for its street's name and for the shortest way to each part
 * of town, so a sign names real roads and points the right way, also after a road is moved.
 */

interface Junction {
  x: number;
  z: number;
  /** The ways a driver comes to it that have a sign: the way they are heading, n s e w */
  from: string;
  /** Metres before its middle that the signs stand, where the usual place is taken */
  back?: Partial<Record<string, number>>;
}

/** The big junctions. (The bridges have signs of their own at either end.) */
export const SIGNED: Junction[] = [
  // Lagos Island
  // (back far enough to stand in front of the December lights over Broad Street, not behind them)
  { x: 0, z: -61.5, from: 'n', back: { n: 45.5 } },
  // (a footbridge stands between the two: a sign for the way south goes before it)
  { x: 0, z: -124, from: 'ns', back: { n: 42 } },
  // Victoria Island
  { x: 0, z: 316, from: 'nw' },
  { x: 260, z: 316, from: 'new' },
  { x: 560, z: 316, from: 'ew' },
  { x: 0, z: 470, from: 'ns' },
  { x: 260, z: 470, from: 'ns' },
  { x: 0, z: 640, from: 'nsw' },
  { x: 260, z: 640, from: 'sew' },
  { x: 0, z: 790, from: 's' },
  // Ikoyi
  { x: 260, z: -62, from: 'nsew' },
  { x: 700, z: -62, from: 'ew' },
  { x: 260, z: -300, from: 'ns' },
  { x: 260, z: -560, from: 'n' },
  { x: 516, z: -560, from: 'ew' },
  // The road to Epe: Admiralty Road, Chevron Drive, Badore Road in Ajah, Eleko Beach Road
  ...[1890, 6700, 10270, 20500].map((x) => ({ x: midway(x), z: LEKKI.z, from: 'ew' })),
];

/** How far before a side street of the long road its sign stands, on the right of the traffic on its side */
const SIDE_BACK = 60;

const WAY: Record<string, { x: number; z: number; yaw: number }> = {
  n: { x: 0, z: -1, yaw: Math.PI },
  s: { x: 0, z: 1, yaw: 0 },
  e: { x: 1, z: 0, yaw: Math.PI / 2 },
  w: { x: -1, z: 0, yaw: -Math.PI / 2 },
};
/** The four ways out as a driver heading each way sees them */
const LEFT_OF: Record<string, string> = { n: 'w', w: 's', s: 'e', e: 'n' };
const RIGHT_OF: Record<string, string> = { n: 'e', e: 's', s: 'w', w: 'n' };

export interface SignRow {
  turn: 'left' | 'right' | 'straight';
  text: string;
}

export interface Sign {
  /** The middle of the road under it, and the way the traffic it is for is going */
  x: number;
  z: number;
  heading: string;
  half: number;
  /** Metres to the middle of its junction */
  back: number;
  rows: SignRow[];
}

/** How far out of the junction each way is looked at, and how far before it a sign stands */
const OUT = 34;
const BACK = 38;

const SHORT: Array<[RegExp, string]> = [[/ Avenue$/, ' Ave'], [/ Street$/, ' St'], [/ Road$/, ' Rd'], [/ Crescent$/, ' Cres']];
const short = (name: string) => SHORT.reduce((n, [from, to]) => n.replace(from, to), name);

/** Works out every sign from the road plan */
export function signsFor(roads: readonly Zone[]): Sign[] {
  const areas = LAGOS_AREAS.map((a) => ({ name: a.name, x: a.x, z: a.z, in: a.in, metres: metresTo(roads, a) }));
  const signs: Sign[] = [];
  for (const j of SIGNED) {
    // The ways out of it, and which of them is the shortest to each part of town
    const out = Object.entries(WAY).flatMap(([key, d]) => {
      const p = { x: j.x + d.x * OUT, z: j.z + d.z * OUT };
      const road = roadAt(roads, p.x, p.z, d.yaw);
      return road && (road.axis === 'z') === (d.x === 0) ? [{ key, p, name: streetLabel(road, p.z) }] : [];
    });
    const towards = new Map<string, string[]>();
    const elsewhere = areas.filter((a) => !a.in || j.x < a.in[0] || j.x > a.in[1] || j.z < a.in[2] || j.z > a.in[3]);
    for (const area of elsewhere.sort((a, b) => Math.hypot(a.x - j.x, a.z - j.z) - Math.hypot(b.x - j.x, b.z - j.z))) {
      const best = out.map((o) => ({ o, m: area.metres(o.p) })).sort((a, b) => a.m - b.m)[0];
      if (!best || best.m === Infinity) continue;
      const list = towards.get(best.o.key) ?? towards.set(best.o.key, []).get(best.o.key)!;
      if (list.length < 2) list.push(area.name);
    }
    for (const heading of j.from) {
      const d = WAY[heading];
      const back = j.back?.[heading] ?? BACK;
      const at = { x: j.x - d.x * back, z: j.z - d.z * back };
      const road = roadAt(roads, at.x, at.z, d.yaw);
      if (!road || (road.axis === 'z') !== (d.x === 0)) continue;
      const rows: SignRow[] = [];
      for (const [turn, key] of [['left', LEFT_OF[heading]], ['straight', heading], ['right', RIGHT_OF[heading]]] as const) {
        const way = out.find((o) => o.key === key);
        if (!way) continue;
        const names = [...(towards.get(key) ?? [])];
        // The street's own name, unless it is the one they are on already (or the sign says it as a part of town)
        if ((turn !== 'straight' || !names.length) && !names.includes(way.name)) names.unshift(short(way.name));
        rows.push({ turn, text: names.slice(0, 2).join(' · ') });
      }
      if (!rows.length) continue;
      const mid = road.axis === 'z' ? { x: (road.minX + road.maxX) / 2, z: at.z } : { x: at.x, z: (road.minZ + road.maxZ) / 2 };
      signs.push({ ...mid, heading, half: (road.axis === 'z' ? road.maxX - road.minX : road.maxZ - road.minZ) / 2, back, rows });
    }
  }
  for (const side of SIDE_ROADS) {
    // Those on the east side are for the traffic going north, on the west for the traffic coming south
    const heading = side.side > 0 ? 'n' : 's';
    const z = side.z + (heading === 'n' ? SIDE_BACK : -SIDE_BACK);
    const road = roadAt(roads, 0, z, 0);
    if (!road) continue;
    const ahead = areas.filter((a) => Math.abs(a.x) < 30 && (heading === 'n' ? a.z < side.z - 100 : a.z > side.z + 100)).sort((a, b) => Math.abs(a.z - z) - Math.abs(b.z - z)).slice(0, 2).map((a) => a.name);
    signs.push({ x: (road.minX + road.maxX) / 2, z, heading, half: (road.maxX - road.minX) / 2, back: SIDE_BACK, rows: [{ turn: 'right', text: side.name }, { turn: 'straight', text: ahead.join(' · ') }] });
  }
  return signs;
}

const GREEN = '#0b6b3a';
const HIGH = 6.0;
const ROW = 0.86;
const BOARD = 7.4;
/** Boards with words on them: only the nearest few signs have them, the canvas of one gone past used again for the next */
const BOARDS = 5;
const SEEN = 230;

interface Board {
  mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  canvas: HTMLCanvasElement;
  texture: THREE.CanvasTexture;
  sign: Sign | null;
}

export class RoadSigns {
  public readonly group = new THREE.Group();
  private readonly signs: Sign[];
  private readonly boards: Board[] = [];
  private clock = 0;

  constructor(roads: readonly Zone[]) {
    this.group.name = 'road signs';
    this.signs = signsFor(roads);
    // The frames: one drawing for all of them, each put where it stands
    const box = (w: number, h: number, d: number, x: number, y: number, z: number) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
    const post = new THREE.CylinderGeometry(0.15, 0.2, 8.1, 10).toNonIndexed().translate(0, 4.05, 0);
    const frames = this.signs.map((s) => {
      const span = this.reach(s) + BOARD / 2 - this.middle(s);
      const tall = s.rows.length * ROW + 0.3;
      const parts = [post.clone(), box(span, 0.16, 0.16, span / 2, HIGH + tall / 2 + 0.25, 0).toNonIndexed(), box(span, 0.16, 0.16, span / 2, HIGH - tall / 2 + 0.35, 0).toNonIndexed(), box(BOARD + 0.12, tall + 0.12, 0.07, this.reach(s) - this.middle(s), HIGH, 0.16).toNonIndexed()];
      const one = mergeGeometries(parts)!;
      for (const p of parts) p.dispose();
      const m = new THREE.Matrix4().makeRotationY(this.turn(s));
      const at = this.across(s, this.reach(s));
      return one.applyMatrix4(m.setPosition(at.x, 0, at.z));
    });
    post.dispose();
    if (frames.length) {
      const mesh = new THREE.Mesh(mergeGeometries(frames)!, new THREE.MeshLambertMaterial({ color: 0x7c848c }));
      mesh.name = 'road sign frames';
      mesh.matrixAutoUpdate = false;
      this.group.add(mesh);
    }
    for (const f of frames) f.dispose();
  }

  /** From the middle of the road to the post, on the pavement just past the kerb; and to the middle of the board, over the lanes it is for */
  private reach(s: Sign): number {
    return s.half + 0.7;
  }
  private middle(s: Sign): number {
    // (on a narrow road the board comes over the middle, so its post stays beside it and not in front of the words)
    return Math.min(Math.max(BOARD / 2 + 0.4, s.half * 0.52), this.reach(s) - BOARD / 2 - 0.25);
  }
  /** A spot so far to the right of the middle of the road, as its traffic sees it */
  private across(s: Sign, by: number): { x: number; z: number } {
    const right = WAY[RIGHT_OF[s.heading]];
    return { x: s.x + right.x * by, z: s.z + right.z * by };
  }
  /** Turned so its +x runs from the post in over the road and its face (-z) looks at the traffic */
  private turn(s: Sign): number {
    return WAY[s.heading].yaw;
  }

  /** The posts, for whoever must not walk or drive through them */
  public obstructions(): Obstruction[] {
    return this.signs.map((s) => {
      const p = this.across(s, this.reach(s));
      return { owner: 'Sign gantry', structure: false, height: 8, minX: p.x - 0.2, maxX: p.x + 0.2, minZ: p.z - 0.2, maxZ: p.z + 0.2, pole: true } as Obstruction;
    });
  }

  public get all(): readonly Sign[] {
    return this.signs;
  }

  /** The words go on the nearest few, twice a second at most */
  public update(delta: number, at: { x: number; z: number }): void {
    this.clock -= delta;
    if (this.clock > 0 || !this.group.visible) return;
    this.clock = 0.5;
    const near = this.signs.map((s) => ({ s, d: Math.hypot(s.x - at.x, s.z - at.z) })).filter((n) => n.d < SEEN).sort((a, b) => a.d - b.d).slice(0, BOARDS).map((n) => n.s);
    for (const b of this.boards) if (b.sign && !near.includes(b.sign)) { b.sign = null; b.mesh.visible = false; }
    // One board written at a time, so passing into a new part of town does not hold a frame up
    const next = near.find((s) => !this.boards.some((b) => b.sign === s));
    if (!next) return;
    let board = this.boards.find((b) => !b.sign);
    if (!board) this.boards.push((board = this.makeBoard()));
    this.write(board, next);
    if (near.length > this.boards.filter((b) => b.sign).length) this.clock = 0.05;
  }

  private makeBoard(): Board {
    const canvas = document.createElement('canvas');
    canvas.width = 768;
    canvas.height = 256;
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: texture }));
    mesh.name = 'road sign';
    this.group.add(mesh);
    return { mesh, canvas, texture, sign: null };
  }

  private write(board: Board, s: Sign): void {
    const { canvas, texture, mesh } = board;
    const g = canvas.getContext('2d')!;
    const W = canvas.width;
    const H = canvas.height;
    const tall = s.rows.length * ROW + 0.3;
    // The canvas is one shape and the board another: drawn as the board is, squeezed to fit
    const wide = (H * BOARD) / tall;
    g.setTransform(W / wide, 0, 0, 1, 0, 0);
    g.fillStyle = GREEN;
    g.fillRect(0, 0, wide, H);
    g.strokeStyle = '#ffffff';
    g.lineWidth = H * 0.022;
    const edge = H * 0.035;
    g.strokeRect(edge, edge, wide - edge * 2, H - edge * 2);
    const row = (H - edge * 4) / s.rows.length;
    s.rows.forEach((r, i) => {
      const y = edge * 2 + row * (i + 0.5);
      const a = row * 0.31;
      const right = r.turn === 'right';
      // The arrow stands on the side it points to
      const ax = right ? wide - edge * 2.4 - a : edge * 2.4 + a;
      g.save();
      g.translate(ax, y);
      g.rotate(r.turn === 'left' ? -Math.PI / 2 : right ? Math.PI / 2 : 0);
      g.lineWidth = row * 0.12;
      g.lineCap = 'butt';
      g.lineJoin = 'miter';
      g.beginPath();
      g.moveTo(0, a);
      g.lineTo(0, -a * 0.7);
      g.moveTo(-a * 0.72, -a * 0.1);
      g.lineTo(0, -a * 0.86);
      g.lineTo(a * 0.72, -a * 0.1);
      g.stroke();
      g.restore();
      const from = right ? edge * 3 : ax + a * 1.5;
      const to = right ? ax - a * 1.5 : wide - edge * 3;
      let size = row * 0.62;
      const font = () => (g.font = `700 ${size}px 'Outfit Variable', Arial, sans-serif`);
      font();
      const across = g.measureText(r.text).width;
      if (across > to - from) { size *= (to - from) / across; font(); }
      g.fillStyle = '#ffffff';
      g.textBaseline = 'middle';
      g.textAlign = right ? 'right' : 'left';
      g.fillText(r.text, right ? to : from, y + size * 0.04);
    });
    texture.needsUpdate = true;
    const d = WAY[s.heading];
    const at = this.across(s, this.middle(s));
    mesh.scale.set(BOARD, tall, 1);
    mesh.position.set(at.x - d.x * 0.11, HIGH, at.z - d.z * 0.11);
    mesh.rotation.y = d.yaw + Math.PI;
    mesh.visible = true;
    board.sign = s;
  }
}
