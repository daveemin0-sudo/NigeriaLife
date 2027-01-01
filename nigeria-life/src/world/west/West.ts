import * as THREE from 'three';
import { Builder, signBoard } from '../kit/ArchKit';
import { sheetShape, waterMaterial, waterSheet } from '../../graphics/Water';
import { seededRandom } from '../../graphics/MeshBaker';
import { openGround } from '../../materials/OpenGround';
import { markStillGroup } from '../../graphics/StillMatrices';
import { addPavement, addWater, addWayOverWater } from '../density/StreetLayout';
import type { Rect } from '../plan/CityPlan';
import { between, junctionsOf, strip } from '../plan/GridRoads';
import { EXPRESS } from '../expressway/layout';
import type { InteractiveObject } from '../World';
import type { Paint } from '../street/real/RealBlocks';
import { Quarter, QUARTER_STYLE, SIGHT, type GroundLaid } from '../quarters/Quarter';
import { InLengths } from '../quarters/InLengths';
import { growTown, streetGround, trimLanes, type StreetLook, type Town } from '../quarters/Grow';
import { SOUTH_WATER } from '../south/SouthLayout';
import {
  APAPA_PORT, EKO_BRIDGE, EKO_ROAD, FUEL_DEPOT, THEATRE, WEST, WEST_AREAS, WEST_ASHORE, WEST_LAND, WEST_LENGTH, WEST_LENGTHS, WEST_ROADS, WEST_SITES,
  isWestMain, westArea, westLengthOf, westMid,
} from './WestLayout';

/**
 * The west of Lagos (see WestLayout): Funsho Williams Avenue from Surulere down to Ijora and on to Apapa, made in
 * lengths as the player comes to them; and, there from the start, Eko Bridge and the shores of the harbour.
 */

type Kinds = StreetLook['kinds'];
/** What lines the avenue, place by place: shops and offices in Surulere, flats at Iponri, sheds and offices at Ijora and Apapa */
const FRONTS: Record<string, Kinds> = {
  surulere: [[0.4, 'commercial', 3], [0.7, 'tenement', 3], [0.92, 'commercial', 5], [1, 'commercial', 7]],
  iponri: [[0.35, 'tenement', 4], [0.7, 'commercial', 3], [1, 'commercial', 5]],
  costain: [[0.45, 'commercial', 3], [0.8, 'commercial', 5], [0.95, 'commercial', 7], [1, 'tower', 9]],
  iganmu: [[0.5, 'commercial', 3], [0.85, 'commercial', 5], [1, 'commercial', 7]],
  ijora: [[0.55, 'commercial', 3], [0.85, 'tenement', 3], [1, 'commercial', 5]],
  apapa: [[0.4, 'commercial', 3], [0.75, 'commercial', 5], [0.95, 'commercial', 7], [1, 'tower', 9]],
};

export interface WestPlan { i: number; town: Town }

const zOf = (i: number): number => WEST.north + i * WEST_LENGTH;
/** How far east the houses of a length go: to the shore, or, where there is no water, to those of Ikorodu Road */
const eastOf = (z: number): number => (z < WEST_ASHORE ? -285 : WEST_LAND.shore - 7);

export function planWest(i: number): WestPlan {
  const roads = WEST_ROADS[i];
  const [z0, z1] = [zOf(i), zOf(i + 1)];
  const area = westArea((z0 + z1) / 2);
  const keepOut = [...WEST_SITES.filter((r) => r.maxZ > z0 && r.minZ < z1), ...streetGround(roads)];
  if (i === WEST_LENGTHS - 1) keepOut.push({ minX: WEST.x - 16, maxX: WEST.x + 16, minZ: WEST.south - 18, maxZ: WEST.south });
  const main: StreetLook = { kinds: FRONTS[area.id], back: 4.9, built: area.built, gap: 3, trees: 26 };
  const side: StreetLook = { kinds: [[0.45, 'tenement', 2], [0.8, 'tenement', 3], [1, 'commercial', 3]], back: 2.6, built: area.built, gap: 2, trees: 24 };
  const onLand = (r: Rect) => r.minZ > z0 + 2 && r.maxZ < Math.min(z1 - 2, WEST_LAND.south - 6) && r.minX > WEST_LAND.minX + 4 && r.maxX < Math.min(eastOf(r.minZ), eastOf(r.maxZ));
  const town = growTown({
    seed: 7100 + i, roads, looks: Object.fromEntries(roads.map((r) => [r.id, isWestMain(r) ? main : side])), keepOut, noTrees: WEST_SITES, onLand, within: [z0, z1], cut: 'z',
    rows: { x0: WEST_LAND.minX + 6, x1: eastOf(z0), z0: z0 + 5, z1: z1 - 14, built: area.built * 0.85, trees: 0.3, palms: 0.35, kinds: [[0.4, 'tenement', 2], [0.8, 'tenement', 3], [0.92, 'tenement', 4], [1, 'commercial', 3]] },
  });
  trimLanes(town, roads, WEST_LAND.minX, eastOf(z0));
  return { i, town };
}

/** Tar where cars turn back at the end of Wharf Road */
const TURN: Rect = { minX: WEST.x - 13, maxX: WEST.x + 13, minZ: WEST.south - 14, maxZ: WEST.south - 7 };

export class WestLength extends Quarter {
  protected override readonly inOnePiece = true;
  public readonly i: number;
  private readonly z0: number;
  private readonly steps: Array<() => void>;

  constructor({ i, town }: WestPlan, plain: boolean) {
    const area = westArea(westMid(i));
    super(area.name, WEST_ROADS[i], town);
    this.i = i;
    this.z0 = zOf(i);
    this.steps = [
      () => this.layLand(),
      () => this.layStreets(i === WEST_LENGTHS - 1 ? [TURN] : []),
      () => this.stand(undefined, plain),
      () => this.signs(),
    ];
  }

  public build(): boolean {
    this.steps.shift()?.();
    if (this.steps.length) return false;
    markStillGroup(this.group);
    return true;
  }

  private layLand(): void {
    const [z0, z1] = [this.z0, Math.min(this.z0 + WEST_LENGTH, WEST_LAND.south)];
    const sheet = (x0: number, x1: number, a: number, b: number, kind: 'town' | 'lawn') => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, b - a, Math.ceil((x1 - x0) / 40), 8).rotateX(-Math.PI / 2), openGround(kind));
      m.position.set((x0 + x1) / 2, -0.04, (a + b) / 2);
      m.name = 'the west';
      m.receiveShadow = true;
      m.userData.surface = true;
      this.group.add(m);
    };
    sheet(WEST_LAND.minX - 320, WEST_LAND.minX, z0, z1, 'lawn');
    sheet(WEST_LAND.minX, WEST_LAND.shore, z0, z1, 'town');
    // North of the lagoon it goes on to Ikorodu Road's own streets
    if (z0 < WEST_ASHORE) sheet(WEST_LAND.shore, -150, z0, Math.min(z1, WEST_ASHORE), 'town');
    this.solid('Open country', WEST_LAND.minX - 1, WEST_LAND.minX, z0, z1, 1);
    if (this.i > 0) return;
    // Where the houses of Surulere end: a wall, and open country beyond it
    sheet(WEST_LAND.minX - 320, -150, z0 - 320, z0, 'lawn');
    const [from, to] = [WEST_LAND.minX, -150];
    for (let x = from; x < to; x += 80) {
      const wide = Math.min(80, to - x);
      const b = new Builder();
      b.box(0xc9bfae, wide, 2.2, 0.25, x + wide / 2, 0, z0 + 0.6, { solid: false }).box(0x9a958a, wide, 0.12, 0.36, x + wide / 2, 2.2, z0 + 0.6, { solid: false });
      for (let u = x + 2; u < x + wide; u += 4) b.box(0xb5ab99, 0.36, 2.3, 0.38, u, 0, z0 + 0.6, { solid: false });
      this.put(x + wide / 2, z0, b.build('end wall'));
    }
    this.solid('Wall', from, to, z0 + 0.4, z0 + 0.8, 2.3, true);
  }

  /** The names of the places over the avenue for whoever comes from either side, and the ends of the streets */
  private signs(): void {
    WEST_AREAS.forEach((a, k) => {
      if (k === 0) return;
      const from = WEST_AREAS[k - 1].to;
      if (westLengthOf(from) !== this.i) return;
      const z = Math.min(Math.max(from, this.z0 + 14), this.z0 + WEST_LENGTH - 20);
      const on = WEST_AREAS.slice(k + 1).map((n) => n.name);
      gantry(this, z, 1, [a.name.toUpperCase(), a.id === 'apapa' ? 'Wharf Road · Apapa Port' : [...on.slice(0, 1), 'Eko Bridge'].join(' · ')], (r) => this.solid('Sign gantry', r.minX, r.maxX, r.minZ, r.maxZ, 7.6, false, true));
      const back = WEST_AREAS[k - 1];
      gantry(this, z + 6, -1, [back.name.toUpperCase(), k > 1 ? 'Surulere · Ikorodu Road' : 'Ikorodu Road · Ikeja'], (r) => this.solid('Sign gantry', r.minX, r.maxX, r.minZ, r.maxZ, 7.6, false, true));
    });
    const roads = this.roads.filter((r) => !isWestMain(r));
    for (const road of roads) for (const [k, at] of [road.from, road.to].entries()) {
      if (road.goesOn?.[k] || road.id === 'ijora-causeway' || road.id === 'theatre-drive' || (road.id === 'creek' && k === 1)) continue;
      const [x, z] = road.axis === 'z' ? [road.fixed, at] : [at, road.fixed];
      const met = this.roads.some((o) => o !== road && o.axis !== road.axis && Math.abs((o.axis === 'z' ? x : z) - o.fixed) < o.halfRoad + o.walk && (o.axis === 'z' ? z : x) > Math.min(o.from, o.to) - 9 && (o.axis === 'z' ? z : x) < Math.max(o.from, o.to) + 9);
      if (!met) this.closeOff(road, at + (k ? 0.6 : -0.6));
    }
    if (this.i === WEST_LENGTHS - 1) this.closeOff({ ...this.roads[0], fixed: WEST.x }, TURN.maxZ + 0.6, 14);
  }

  protected override alsoLaid(at: (r: Rect) => GroundLaid): void {
    if (this.i === WEST_LENGTHS - 1) at(TURN).road.push(TURN);
  }

  /** (all its pavements are known from the start: see WestRoad) */
  protected override pave(): void {}

  protected near(_x: number, z: number): boolean {
    return z > this.z0 - SIGHT && z < this.z0 + WEST_LENGTH + SIGHT;
  }
}

/** A board on a gantry over the side of the avenue the traffic going `dir` (1: south) is on */
function gantry(q: Quarter, z: number, dir: 1 | -1, lines: string[], solid: (r: Rect) => void): void {
  const b = new Builder();
  // Going south the driver's right is west
  const post = WEST.x - dir * (WEST.half + WEST.walk - 0.5);
  b.box(0x6b7280, 0.3, 7.6, 0.3, post, 0, z, { solid: false }).box(0x6b7280, WEST.half + WEST.walk - 1, 0.28, 0.28, (post + WEST.x - dir) / 2, 7.3, z, { solid: false });
  solid({ minX: post - 0.2, maxX: post + 0.2, minZ: z - 0.2, maxZ: z + 0.2 });
  const board = signBoard(lines, 7.8, 2, '#166534');
  board.position.set(WEST.x - dir * 4.8, 6.2, z - dir * 0.2);
  b.box(0x4b5563, 7.8, 2, 0.08, WEST.x - dir * 4.8, 5.2, z - dir * 0.13, { solid: false });
  board.rotation.y = dir > 0 ? Math.PI : 0;
  q.put(WEST.x, z, b.build('sign gantry'), board);
}

/** The green along the island's side of the harbour, between the last houses and the rail: north and south of the bridge */
const GREEN: Array<[number, number]> = [[-1285, EKO_BRIDGE.z - 10.8], [EKO_BRIDGE.z + 10.8, 157]];
function watersideTrees(): Town['trees'] {
  const rand = seededRandom(1331);
  const trees: Town['trees'] = [];
  const x = EKO_BRIDGE.shoreEast;
  for (const [z0, z1] of GREEN) {
    // Palms along the walk by the rail, and shade nearer the houses
    for (let z = z0 + 4; z < z1 - 3; z += 13 + rand() * 4) trees.push({ tree: { kind: 'palm', x: 0, z: 0, size: 0.85 + rand() * 0.3 }, at: new THREE.Vector3(x + 7.6, 0, z) });
    for (let z = z0 + 9; z < z1 - 6; z += 17 + rand() * 12) trees.push({ tree: { kind: 'almond', x: 0, z: 0, size: 0.8 + rand() * 0.45 }, at: new THREE.Vector3(x + 14 + rand() * 5, 0, z) });
  }
  return trees;
}

/** Eko Bridge, the National Theatre, and the shores of the harbour: there from the start */
export class WestGate extends Quarter {
  public readonly interactive: InteractiveObject[] = [];

  constructor() {
    super('Eko Bridge', [EKO_ROAD], { bodies: [], trees: watersideTrees(), yards: [], paved: [], mouths: [], lanes: [] });
    this.bridge();
    this.theatre();
    this.depot();
    this.shores();
    this.waterside();
    markStillGroup(this.group);
  }

  protected near(x: number, z: number): boolean {
    return x < 150 && x > -1300 && z > -2700 - SIGHT && z < 700;
  }

  /** The bridge: a long low deck of concrete beams on pairs of round piers, a rail down each side, lamps down the middle of nothing: on both pavements */
  private bridge(): void {
    const L = EKO_BRIDGE;
    const out = L.half + L.walk;
    const top = QUARTER_STYLE.top;
    const long = L.to - L.from;
    const mid = (L.from + L.to) / 2;
    const road = new Builder();
    road.box(QUARTER_STYLE.asphalt, long, 0.012, L.half * 2, mid, 0, L.z, { solid: false });
    for (let x = L.from + 2; x < L.to - 2; x += 6) road.ground(0xf8fafc, 3, 0.16, x + 1.5, 0.016, L.z);
    for (const s of [-1, 1]) {
      for (let x = L.from + 4; x < L.to - 3; x += 10) road.ground(0xf8fafc, 4, 0.14, x + 2, 0.016, L.z + s * 3.9);
      road.ground(0xf8fafc, long, 0.15, mid, 0.016, L.z + s * (L.half - 0.38));
    }
    const tar = road.build('bridge road');
    this.drawnGround.push(tar);
    this.group.add(tar);
    // In pieces, so that only what is near is drawn
    const step = 60;
    for (let x0 = L.from; x0 < L.to; x0 += step) {
      const x1 = Math.min(L.to, x0 + step);
      const [m, w] = [(x0 + x1) / 2, x1 - x0];
      const b = new Builder();
      const [a, c] = [Math.max(x0, L.shoreWest), Math.min(x1, L.shoreEast)];
      for (const s of [-1, 1]) {
        b.box(QUARTER_STYLE.pavement, w, top, L.walk, m, 0, L.z + s * (L.half + L.walk / 2), { solid: false }).box(QUARTER_STYLE.kerb, w, top + 0.02, 0.25, m, 0, L.z + s * (L.half + 0.12), { solid: false });
        const z = L.z + s * (out + 0.15);
        if (c > a) {
          b.box(0xbdb9b0, c - a, 0.95, 0.3, (a + c) / 2, 0, z, { solid: false }).box(0xa8a398, c - a, 0.9, 0.5, (a + c) / 2, -0.75, z, { solid: false }).box(0x64748b, c - a, 0.08, 0.08, (a + c) / 2, 1.16, z, { solid: false });
          for (let x = a + 1; x < c; x += 4) b.box(0x64748b, 0.08, 0.26, 0.08, x, 0.94, z, { solid: false });
        }
        for (let x = Math.ceil((x0 - L.from) / 32) * 32 + L.from + 8; x < Math.min(x1, L.to - 4); x += 32) {
          const pz = L.z + s * (L.half + 0.6);
          b.cylinder(0x6b7280, 0.1, 7.6, x, top, pz, { sides: 8, solid: false }).box(0x6b7280, 0.1, 0.1, 1.9, x, top + 7.5, pz - s * 0.9, { solid: false }).box(0xfff3c4, 0.3, 0.12, 0.6, x, top + 7.42, pz - s * 1.7, { glow: true });
          this.solid('Lamp on the bridge', x - 0.12, x + 0.12, pz - 0.12, pz + 0.12, 7.6, false, true);
        }
      }
      if (c > a) b.box(0x8a857b, c - a, 0.35, out * 2, (a + c) / 2, -0.38, L.z, { solid: false });
      for (let x = Math.ceil((a - L.shoreWest) / 30) * 30 + L.shoreWest + 12; x < Math.min(c, L.shoreEast - 4); x += 30) {
        b.box(0x8f8b82, 1.8, 0.7, out * 2 - 1, x, -1, L.z, { solid: false });
        for (const z of [-6, 0, 6]) b.cylinder(0x7f7b73, 0.75, 3, x, -4, L.z + z, { sides: 12, solid: false });
      }
      this.put(m, L.z, b.build(L.name));
    }
    for (const s of [-1, 1]) {
      addPavement(L.from, L.to, L.z + Math.min(s * L.half, s * out), L.z + Math.max(s * L.half, s * out), top);
      const z = L.z + s * (out + 0.15);
      this.solid('Parapet of the bridge', L.shoreWest - 0.3, L.shoreEast + 0.3, z - 0.2, z + 0.2, 1.3);
    }
    for (const [x, dir, lines] of [[L.to - 10, -1, ['EKO BRIDGE', 'Ijora · Apapa · Surulere']], [L.from + 4, 1, ['LAGOS ISLAND', 'Broad Street · Ikoyi · Victoria Island']]] as Array<[number, 1 | -1, string[]]>) {
      const post = L.z + dir * (out - 0.5);
      const g = new Builder();
      g.box(0x6b7280, 0.3, 7.6, 0.3, x, 0, post, { solid: false }).box(0x6b7280, 0.28, 0.28, out, x, 7.3, L.z + (dir * out) / 2, { solid: false });
      this.solid('Sign gantry', x - 0.2, x + 0.2, post - 0.2, post + 0.2, 7.6, false, true);
      const board = signBoard(lines, 7.6, 2, '#166534');
      board.position.set(x - dir * 0.2, 6.2, L.z + dir * 4.4);
      g.box(0x4b5563, 0.08, 2, 7.6, x - dir * 0.13, 5.2, L.z + dir * 4.4, { solid: false });
      board.rotation.y = (-dir * Math.PI) / 2;
      this.put(x, L.z, g.build('sign gantry'), board);
    }
  }

  protected override alsoLaid(at: (r: Rect) => GroundLaid): void {
    const L = EKO_BRIDGE;
    for (const s of [-1, 1]) for (let x = L.from; x < L.to; x += 6) {
      const [c, d] = [L.z + s * (L.half + 0.25), L.z + s * (L.half + L.walk)];
      const r = { minX: x, maxX: Math.min(L.to, x + 6), minZ: Math.min(c, d), maxZ: Math.max(c, d) };
      at(r).walk.push(r);
    }
  }

  /** The National Arts Theatre: a great round hall under a roof like a military cap, high in front, on a drum of tall fins */
  private theatre(): void {
    const { x: X, z: Z, r: R } = THEATRE;
    const b = new Builder();
    b.cylinder(0xb7ae9f, R + 13, 0.03, X, 0, Z, { sides: 48, solid: false });
    // The forecourt out to the avenue, either side of the drive: grass, a low hedge, the flags
    const west = WEST.x + WEST.half + WEST.walk;
    const [f0, f1] = [west + 1, X - R - 14];
    for (const s of [-1, 1]) {
      b.ground(0x6f8f45, f1 - f0, 20, (f0 + f1) / 2, 0.02, Z + s * 19.5).box(0x3f6b2f, f1 - f0, 0.7, 0.6, (f0 + f1) / 2, 0, Z + s * 9.4, { solid: false });
      this.solid('Hedge', f0, f1, Z + s * 9.4 - 0.3, Z + s * 9.4 + 0.3, 0.7);
      for (let k = 0; k < 4; k++) {
        const x = f0 + 5 + k * 8;
        b.cylinder(0xd1d5db, 0.07, 9, x, 0, Z + s * 12, { sides: 8, solid: false }).box(k % 2 ? 0xffffff : 0x15803d, 1.7, 1.1, 0.04, x + 0.9, 7.8, Z + s * 12, { solid: false });
        this.solid('Flag pole', x - 0.1, x + 0.1, Z + s * 12 - 0.1, Z + s * 12 + 0.1, 9, false, true);
      }
    }
    b.cylinder(0x9a958a, R + 2, 1.2, X, 0, Z, { sides: 48, solid: false });
    b.cylinder(0x2b3a47, R - 2.4, 13, X, 1.2, Z, { sides: 48, solid: false });
    // The roof's edge rises to the front (west, to the avenue) and the back, and dips at the sides
    const rim = (a: number) => 15.4 + 5.2 * Math.cos(a) ** 2 + (Math.cos(a) < 0 ? 2.2 * Math.cos(a) ** 2 : 0);
    const fins = 60;
    for (let k = 0; k < fins; k++) {
      const a = (k / fins) * Math.PI * 2;
      const h = rim(a) - 1.2;
      b.shape(0xe7dfcf, new THREE.BoxGeometry(2.1, h, 0.42).rotateY(-a), X + Math.cos(a) * (R - 1), 1.2 + h / 2, Z + Math.sin(a) * (R - 1), { solid: false });
    }
    const roof = (scale: number, up: number, hex: number, thick: number) => {
      const around = 72;
      const pos: number[] = [];
      const idx: number[] = [];
      const rings = 8;
      for (let j = 0; j <= rings; j++) for (let k = 0; k < around; k++) {
        const a = (k / around) * Math.PI * 2;
        const f = j / rings;
        // (a saddle: the middle hangs between the high ends)
        pos.push(Math.cos(a) * R * scale * f, 16.8 + (rim(a) - 16.8) * f * f + up, Math.sin(a) * R * scale * f);
      }
      for (let j = 0; j < rings; j++) for (let k = 0; k < around; k++) {
        const [p, q, r, s] = [j * around + k, j * around + ((k + 1) % around), (j + 1) * around + k, (j + 1) * around + ((k + 1) % around)];
        idx.push(p, q, r, q, s, r);
      }
      // The band round its edge
      const base = pos.length / 3;
      for (let k = 0; k < around; k++) {
        const a = (k / around) * Math.PI * 2;
        for (const d of [0, -thick]) pos.push(Math.cos(a) * R * scale, rim(a) + up + d, Math.sin(a) * R * scale);
      }
      for (let k = 0; k < around; k++) {
        const [p, q] = [base + k * 2, base + ((k + 1) % around) * 2];
        idx.push(p, q, p + 1, q, q + 1, p + 1);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
      g.setIndex(idx);
      g.computeVertexNormals();
      b.shape(hex, g, X, 0, Z, { solid: false });
    };
    roof(1.06, 0.2, 0xd9d2c3, 2.4);
    // The entrance to the avenue: steps, doors, a canopy, the crest over them
    for (let k = 0; k < 5; k++) b.box(0xcfc7b8, 1.2, 0.24 * (5 - k), 22, X - R - 1.6 - k * 1.1, 0, Z, { solid: false });
    b.box(0x2b3a47, 0.5, 5, 16, X - R + 0.6, 1.2, Z, { pane: true, solid: false }).box(0xe7dfcf, 6, 0.5, 20, X - R - 1.6, 6.4, Z, { solid: false });
    for (const s of [-1, 1]) b.box(0xe7dfcf, 0.7, 6.4, 0.7, X - R - 4, 0, Z + s * 9, { solid: false });
    const sign = signBoard(['NATIONAL ARTS THEATRE', 'Iganmu · Lagos'], 15, 2.2, '#14532d', '#fef9c3');
    sign.position.set(X - R - 4.7, 8, Z);
    sign.rotation.y = -Math.PI / 2;
    // Round, for whoever walks or drives into it
    for (let k = -4; k <= 4; k++) {
      const z = (k * R * 2) / 9;
      const w = Math.sqrt(Math.max(0, (R + 1) ** 2 - (Math.abs(z) - R / 9 > 0 ? Math.abs(z) - R / 9 : 0) ** 2));
      this.solid('National Arts Theatre', X - w, X + w, Z + z - R / 9, Z + z + R / 9, 18, true);
    }
    const built = b.build('national theatre');
    this.put(X, Z, built, sign);
    this.interactive.push({
      mesh: built, id: 'national-theatre', name: 'National Arts Theatre', category: 'Arts & Culture',
      description: 'The great hall at Iganmu, built for FESTAC in 1977, its roof shaped like a military cap. Plays, dance and film.',
      interactionPoint: new THREE.Vector3(X - R - 9, 0, Z),
    });
  }

  /** The fuel depot: white tanks with a stair wound round each, a wall about them, the gantry where the tankers load, the gate */
  private depot(): void {
    const D = FUEL_DEPOT;
    const b = new Builder();
    const [mx, mz] = [(D.minX + D.maxX) / 2, (D.minZ + D.maxZ) / 2];
    b.ground(0x8d867b, D.maxX - D.minX, D.maxZ - D.minZ, mx, 0.012, mz);
    for (const [x, z, r, h] of [[-828, 174, 10, 11], [-828, 209, 10, 11], [-803, 174, 9, 9], [-803, 211, 9, 9]]) {
      b.cylinder(0xe8e6df, r, h, x, 0, z, { sides: 32, solid: false }).cone(0xd9d6cc, r + 0.15, 1.3, x, h, z, 32).cylinder(0x9f1239, r + 0.05, 0.7, x, h - 1.6, z, { sides: 32, solid: false });
      for (let k = 0; k < 22; k++) {
        const a = (k / 22) * 2.6;
        b.box(0x64748b, 1, 0.12, 0.6, x + Math.cos(a) * (r + 0.5), 0.4 + (k / 22) * (h - 0.6), z + Math.sin(a) * (r + 0.5), { solid: false });
      }
      this.solid('Storage tank', x - r * 0.9, x + r * 0.9, z - r * 0.9, z + r * 0.9, h, true);
    }
    // The gantry over two lanes, its loading arms hanging down
    b.box(0x9ca3af, 5, 0.4, 16, -781, 5.4, 172, { solid: false }).box(0x9f1239, 5.2, 0.7, 16.2, -781, 5.8, 172, { solid: false });
    for (const z of [165, 172, 179]) {
      b.cylinder(0x6b7280, 0.2, 5.4, -781, 0, z, { sides: 8, solid: false }).box(0xf2c230, 0.24, 2.4, 0.24, -780, 3, z + 0.8, { solid: false });
      this.solid('Loading gantry', -781.3, -780.7, z - 0.3, z + 0.3, 5.4);
    }
    const wall = (x0: number, x1: number, z0: number, z1: number) => {
      b.box(0xd6cfc0, x1 - x0, 2.6, z1 - z0, (x0 + x1) / 2, 0, (z0 + z1) / 2, { solid: false }).box(0x6b7280, x1 - x0 + 0.1, 0.12, z1 - z0 + 0.1, (x0 + x1) / 2, 2.6, (z0 + z1) / 2, { solid: false });
      this.solid('Depot wall', x0, x1, z0, z1, 2.7, true);
    };
    wall(D.minX, D.maxX, D.minZ, D.minZ + 0.3);
    wall(D.minX, D.maxX, D.maxZ - 0.3, D.maxZ);
    wall(D.minX, D.minX + 0.3, D.minZ + 0.3, D.maxZ - 0.3);
    wall(D.maxX - 0.3, D.maxX, D.minZ + 0.3, D.gate.z - 5);
    wall(D.maxX - 0.3, D.maxX, D.gate.z + 5, D.maxZ - 0.3);
    b.box(0x1e3a8a, 0.6, 1.2, 11, D.maxX - 0.15, 5, D.gate.z, { solid: false });
    for (const s of [-1, 1]) b.box(0xe5e7eb, 0.7, 6.2, 0.7, D.maxX - 0.15, 0, D.gate.z + s * 5.3, { solid: false });
    b.box(0xf1f5f9, 3, 2.8, 3, D.maxX - 3, 0, D.gate.z + 7.6, { solid: false });
    this.solid('Gatehouse', D.maxX - 4.5, D.maxX - 1.5, D.gate.z + 6.1, D.gate.z + 9.1, 2.8, true);
    const sign = signBoard(['APAPA MARINE FUEL DEPOT', 'No smoking · No naked light'], 9.6, 1.1, '#1e3a8a');
    sign.position.set(D.maxX + 0.2, 5.6, D.gate.z);
    sign.rotation.y = Math.PI / 2;
    this.put(mx, mz, b.build('fuel depot'), sign);
  }

  /** Grass, a paved walk by the rail and benches to look at the ships from, on the island's side */
  private waterside(): void {
    const x = EKO_BRIDGE.shoreEast;
    for (const [from, to] of GREEN) for (let z = from; z < to; z += 90) {
      const [a, c] = [z, Math.min(to, z + 90)];
      const lawn = new THREE.Mesh(new THREE.PlaneGeometry(19, c - a, 1, 6).rotateX(-Math.PI / 2), openGround('lawn'));
      lawn.position.set(x + 15.5, 0.012, (a + c) / 2);
      lawn.name = 'waterside green';
      lawn.receiveShadow = true;
      lawn.userData.surface = true;
      const b = new Builder();
      b.ground(0xb9b1a3, 5.8, c - a, x + 3.1, 0.02, (a + c) / 2).ground(0xe5e0d5, 0.2, c - a, x + 6.1, 0.024, (a + c) / 2);
      for (let u = a + 8; u < c - 2; u += 26) {
        b.box(0x7c4a21, 0.5, 0.08, 1.8, x + 5.2, 0.44, u, { solid: false }).box(0x7c4a21, 0.08, 0.5, 1.8, x + 5.46, 0.5, u, { solid: false });
        for (const s of [-0.7, 0.7]) b.box(0x4b5563, 0.44, 0.44, 0.08, x + 5.2, 0, u + s, { solid: false });
        this.solid('Bench', x + 4.9, x + 5.5, u - 0.9, u + 0.9, 0.9);
      }
      this.put(x + 12, (a + c) / 2, lawn, b.build('waterside walk'));
    }
  }

  /** The harbour between the island and Apapa, the lagoon on from it, and the quays along both */
  private shores(): void {
    const y = SOUTH_WATER.y;
    const L = EKO_BRIDGE;
    const gap = L.half + L.walk + 0.3;
    const quay = (x: number, z0: number, z1: number, deep: number, owner: string) => {
      for (let z = z0; z < z1; z += 90) {
        const [a, c] = [z, Math.min(z1, z + 90)];
        const b = new Builder();
        b.box(0x9a958a, 1, deep, c - a, x, -deep + 0.02, (a + c) / 2, { solid: false });
        for (const h of [0.5, 0.92]) b.box(0xe5e7eb, 0.06, 0.06, c - a, x, h, (a + c) / 2, { solid: false });
        for (let u = a; u < c; u += 4) b.box(0xe5e7eb, 0.09, 1, 0.09, x, 0, u, { solid: false });
        this.put(x, (a + c) / 2, b.build('quay'));
      }
      this.solid(owner, x - 0.5, x + 0.5, z0, z1, 1);
    };
    const W = WEST_LAND.shore;
    const level = -1150;
    const port = WEST_SITES.find((r) => r.minX < APAPA_PORT.x && r.maxX > APAPA_PORT.x)!;
    quay(W, WEST_ASHORE, EXPRESS.lagoonTo, 4.6, 'Lagoon shore');
    quay(W, EXPRESS.lagoonTo, L.z - gap, 4.6, 'Harbour shore');
    quay(W, L.z + gap, port.minZ + 2, 3, 'Harbour shore');
    quay(W, port.maxZ - 2, WEST_LAND.south, 3, 'Harbour shore');
    // The island's side of it
    quay(L.shoreEast, EXPRESS.lagoonTo, L.z - gap, 4.6, 'Lagos Island waterside');
    quay(L.shoreEast, L.z + gap, SOUTH_WATER.minZ, 3, 'Lagos Island waterside');
    // The north end of the lagoon, on to Third Mainland Bridge's own shore
    const n = new Builder();
    n.box(0x9a958a, -150 - W, 4.6, 1, (W - 150) / 2, -4.58, WEST_ASHORE, { solid: false });
    for (const h of [0.5, 0.92]) n.box(0xe5e7eb, -150 - W, 0.06, 0.06, (W - 150) / 2, h, WEST_ASHORE, { solid: false });
    for (let x = W; x < -150; x += 4) n.box(0xe5e7eb, 0.09, 1, 0.09, x, 0, WEST_ASHORE, { solid: false });
    this.put((W - 150) / 2, WEST_ASHORE, n.build('quay'));
    this.solid('Lagoon shore', W, -150, WEST_ASHORE - 0.5, WEST_ASHORE + 0.5, 1);
    // The southern end of Apapa, on the way out to the sea
    const b = new Builder();
    b.box(0x9a958a, W - WEST_LAND.minX + 320, 3, 1, (W + WEST_LAND.minX - 320) / 2, -2.98, WEST_LAND.south, { solid: false });
    for (const h of [0.5, 0.92]) b.box(0xe5e7eb, W - WEST_LAND.minX, 0.06, 0.06, (W + WEST_LAND.minX) / 2, h, WEST_LAND.south, { solid: false });
    this.put(-700, WEST_LAND.south, b.build('quay'));
    this.solid('Apapa waterside', WEST_LAND.minX, W, WEST_LAND.south - 0.5, WEST_LAND.south + 0.5, 1);
    const colour = 0x2a5052;
    const mid = (W + L.shoreEast) / 2;
    const wide = L.shoreEast - W;
    this.group.add(waterSheet(wide, WEST_LAND.south - level, mid, y, (WEST_LAND.south + level) / 2, colour));
    this.group.add(waterSheet(L.shoreEast + 1400, 700, (L.shoreEast - 1400) / 2, y, WEST_LAND.south + 350, colour));
    // Down to where the lagoon lies under Third Mainland Bridge
    const drop = -3.2 - y;
    const run = level - EXPRESS.lagoonTo;
    const slope = new THREE.Mesh(sheetShape(wide, Math.hypot(run, drop)).rotateX(-Math.PI / 2 - Math.atan2(drop, run)), waterMaterial(colour));
    slope.position.set(mid, y + drop / 2, (level + EXPRESS.lagoonTo) / 2);
    slope.name = 'water';
    this.group.add(slope);
    addWater(W + 0.5, L.shoreEast - 0.5, EXPRESS.lagoonTo, WEST_LAND.south);
    addWater(-1400, L.shoreEast - 0.5, WEST_LAND.south + 0.5, 1500);
    addWayOverWater(L.shoreWest - 1, L.shoreEast + 1, L.z - L.half - L.walk, L.z + L.half + L.walk);
  }
}

export class WestRoad<T> extends InLengths<T, WestPlan, WestLength> {
  protected readonly count = WEST_LENGTHS;

  constructor() {
    super();
    this.group.name = 'Funsho Williams Avenue and Apapa';
    // The heights of the pavements, for the whole of it at once: a few numbers each
    for (const roads of WEST_ROADS) {
      const junctions = junctionsOf(roads);
      for (const road of roads) for (const s of [-1, 1]) for (const [a, c] of between(road, junctions, 0, s)) {
        const r = strip(road, a, c, s * road.halfRoad, s * (road.halfRoad + road.walk));
        addPavement(r.minX, r.maxX, r.minZ, r.maxZ, QUARTER_STYLE.top);
      }
    }
  }

  protected off(i: number, { x, z }: { x: number; z: number }): number {
    const [dz, dx] = [Math.max(zOf(i) - z, z - zOf(i + 1), 0), Math.max(x - eastOf(zOf(i)), 0)];
    return Math.hypot(dz, dx);
  }

  protected nearest({ z }: { z: number }): number {
    return westLengthOf(z);
  }

  protected plan(i: number): WestPlan {
    return planWest(i);
  }

  protected begin(plan: WestPlan, plain: boolean): WestLength {
    return new WestLength(plan, plain);
  }

  protected paint(i: number): { seed: number; paint?: Paint } {
    return { seed: 900 + i, paint: 'many' };
  }
}

