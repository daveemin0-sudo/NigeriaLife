import * as THREE from 'three';
import { waterMaterial } from '../../graphics/Water';
import { addPavement, addWater, addWayOverWater } from '../density/StreetLayout';
import { RedLine, STATIONS, VIADUCT } from './RedLine';
import { Builder } from '../kit/ArchKit';
import { seededRandom } from '../../graphics/MeshBaker';
import { markStillGroup } from '../../graphics/StillMatrices';
import type { Obstruction, Rect } from '../plan/CityPlan';
import { EXPRESS_BRIDGE, EXPRESS_BRIDGES } from '../density/StreetLayout';
import { EXPRESS, ROADSIDE, SIDE_ROADS, SIDE_WALK, metresUp, roadsideAt } from './layout';
import { lampHalos, lampPools, lightAtNight, poolMaterial, type GroundPatch, type LampSpot } from '../street/NightGlow';
import { fences, powerLines } from './RoadsideThings';
import { SideStreets } from './SideStreets';
import { Skyline } from './Skyline';
import { backLand } from './BackLand';
import { IKOYI_LAND } from '../ikoyi/IkoyiLayout';
import type { TreeAt } from '../kit/Trees';
import { Roadside } from './Roadside';
import { Billboards } from './Billboards';
import { parkedCars } from './Facades';
import { palm } from '../landmarks/GrandTerminal';
import type { Body } from '../density/CityFabric';
import { Sequence, steps } from '../../interactions/Sequence';
import { PlaceActions, type PlaceHost } from '../../destinations/PlaceActions';
import type { InteractiveObject } from '../World';

/**
 * The expressway out of Lagos Island. Broad Street carries straight on north and becomes it:
 * three lanes each way with a concrete barrier down the middle and lamps along it, shops and
 * offices on both sides, footbridges every few hundred metres, the toll plaza, then the long
 * bridge across the lagoon with the cable tower half-way, the mainland on the far side, and a
 * roundabout at the end to come back.
 *
 * Built in 100 m pieces; only the pieces near the player are drawn.
 */
export { EXPRESS };

const CHUNK = 100;
/** The island's own buildings stand round the end of Broad Street: the road's frontage starts north of them */
const FRONTAGE = -165;
/** Where its tarmac runs into the roundabout's at the far end (both pavements reach the ring there) */
const MEETS_RING = EXPRESS.ring.z + Math.sqrt(EXPRESS.ring.road ** 2 - (EXPRESS.half + EXPRESS.walk) ** 2) - 0.6;
const DRAW = 320;

const WALLS = [0xf1e4c8, 0xe7d3b3, 0xd9c1a0, 0xf5f5f4, 0xcbd5e1, 0xfde68a, 0xfed7aa, 0xbfdbfe, 0xbbf7d0, 0xe2e8f0, 0xfecaca, 0xd6d3d1];
const ROOFS = [0x7f1d1d, 0x92400e, 0x475569, 0x9a3412, 0x57534e];
const SIGNS = [0xdc2626, 0x16a34a, 0x2563eb, 0xf59e0b, 0x7c3aed, 0x0d9488, 0xdb2777];

/** A flat sign with words on its face */
function sign(text: string, sub: string, width: number, height: number, bg: string, fg = '#ffffff'): THREE.Mesh {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = Math.round((512 * height) / width);
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 6;
  ctx.strokeRect(6, 6, canvas.width - 12, canvas.height - 12);
  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `800 ${Math.round(canvas.height * (sub ? 0.36 : 0.5))}px Outfit Variable, Arial, sans-serif`;
  ctx.fillText(text, canvas.width / 2, canvas.height * (sub ? 0.38 : 0.52), canvas.width - 30);
  if (sub) {
    ctx.font = `600 ${Math.round(canvas.height * 0.2)}px Outfit Variable, Arial, sans-serif`;
    ctx.fillText(sub, canvas.width / 2, canvas.height * 0.75, canvas.width - 30);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshBasicMaterial({ map: texture, toneMapped: false }));
  // Its back is bare tin
  const back = new THREE.Mesh(new THREE.PlaneGeometry(width, height).rotateY(Math.PI).translate(0, 0, -0.03), new THREE.MeshStandardMaterial({ color: 0x8b9296, roughness: 0.7, metalness: 0.3 }));
  mesh.add(back);
  return mesh;
}

const BILLBOARDS: Array<[string, string, string]> = [
  ['NaijaFM 99.1', 'Afrobeats all day, all night', '#16a34a'],
  ['JOLLOF KINGDOM', 'Party jollof, delivered hot', '#dc2626'],
  ['EKO BANK', 'Your money, sharp sharp', '#1d4ed8'],
  ['OWAMBE HALL', 'Weddings · Birthdays · Burials', '#7c3aed'],
  ['SANKOFA MOTORS', 'New & tokunbo · Victoria Island', '#0f172a'],
  ['LAGOS eTAG', 'Pass the toll without stopping', '#0d9488'],
  ['EKO RIDES', 'Drive with us · earn every trip', '#059669'],
  ['ZOBO QUEEN', 'Cold zobo · ginger · no sugar wahala', '#9d174d'],
  ['SUPER EAGLES', 'Watch every match · Oga Sunday\'s', '#15803d'],
  ['BANANA ISLAND', 'Live where Lagos dreams · plots selling', '#b45309'],
  ['QUILOX', 'Friday night · Victoria Island', '#111827'],
  ['MAMA PUT', 'Food wey sweet pass your mama own', '#ea580c'],
  ['VOTE: LAGOS FIRST', 'Your PVC is your power', '#1e3a8a'],
  ['NOLLYWOOD NIGHTS', 'New film this Friday · Ikeja City Mall', '#6d28d9'],
];

const CAR_PAINT = [0xf8fafc, 0x111827, 0x9ca3af, 0x1d4ed8, 0xb91c1c, 0xfacc15, 0x065f46, 0x78350f, 0xe5e7eb];

/** One texture per advert, however many boards carry it */
const ADS = new Map<string, THREE.Texture>();

/**
 * A lay-by: the pavement cut back so a car can pull right off the road, as at a Lagos bus bay,
 * tapered at both ends; a bench under a shade at the back of it. Half its length, and how deep it is cut.
 */
// Long and deep enough to pull a car right in and out again (16 m, 9 m of it full depth, 3 m deep)
export const LAYBY = { half: 8, core: 4.5, depth: 3 };

/** What is drawn in code only until the real thing is there (world/street/real/LongRoad) */
const NOTHING: Builder = new Proxy({} as Builder, { get: (_, key) => (key === 'build' ? () => new THREE.Group() : () => NOTHING) });

/** The ground of one piece of the road, as it was laid */
export interface RoadPiece {
  z0: number;
  z1: number;
  water: boolean;
  walks: Array<Rect & { edge?: [number, number] }>;
  bays: Rect[];
  /** Where the raised strip down the middle runs, from and to */
  medians: Array<[number, number]>;
  /** What was drawn in code of it */
  drawn: THREE.Object3D;
  group: THREE.Group;
}

export class Expressway {
  public readonly group = new THREE.Group();
  /** What stands on the ground: the barrier, lamps, buildings, parapets and the rest */
  public readonly obstructions: Array<Obstruction & { pole?: boolean }> = [];
  /** The pavements as drawn (not where a lay-by cuts into them): a driven car may not go onto them */
  public readonly pavements: Rect[] = [];
  private readonly chunks: Array<{ group: THREE.Group; z: number }> = [];
  private readonly pendingChunks: Array<{ z0: number; z1: number }> = [];
  private readonly pendingExtras: Array<{ z: number; build: () => void }> = [];
  private rand = seededRandom(4410);
  /** The open ground between one building and the next on the piece being built */
  private gaps: Array<{ side: number; from: number; to: number }> = [];
  /** The buildings down both sides, for the real ones that stand in their place */
  private readonly houses: Body[] = [];
  private readonly pieces: RoadPiece[] = [];
  /** Set once the photographs are here: lays the real ground of a piece, and puts the photographs on whatever is built */
  private real: { lay: (piece: RoadPiece) => THREE.Object3D[]; dress: (built: THREE.Object3D) => void } | null = null;

  /** The places along it: showroom, cathedral, mosque, beach, mall, hotel and the rest */
  public readonly roadside = new Roadside();
  /** The side streets off Ikorodu Road, with places of their own */
  public readonly sideStreets = new SideStreets();
  /** The Red Line on its viaduct over the middle of the road, with its stations */
  public readonly redLine = new RedLine();

  /** The rest of Lagos, on the horizon */
  public readonly skyline = new Skyline();

  constructor() {
    this.group.name = 'Expressway';
    this.group.add(this.skyline.group);
    this.group.add(this.roadside.group);
    this.obstructions.push(...this.roadside.obstructions);
    this.group.add(this.sideStreets.group);
    this.obstructions.push(...this.sideStreets.obstructions);
    this.group.add(this.redLine.group);
    this.obstructions.push(...this.redLine.obstructions);
    // Their places are listed with the road's: on the map, a cab to each
    this.roadside.interactive.push(...this.sideStreets.interactive);
    this.lightRoad();
    // Build only the chunks near the start at boot; create lightweight group shells and median barrier for the rest
    // The barrier is there for its whole length whatever is drawn of it, but open where cars turn back
    const opens = [...EXPRESS.uTurns].sort((a, b) => a - b);
    [EXPRESS.from, ...opens.map((u) => u + 12)].forEach((from, i) => this.solid('Expressway median', -0.35, 0.35, from, i < opens.length ? opens[i] - 12 : EXPRESS.junction, 0.9));
    // From the island out: each piece from z (its far end) to z1 (its end nearer the island)
    for (const [z, z1] of Expressway.stretches()) {
      const shell = new THREE.Group();
      shell.visible = false;
      this.chunks.push({ group: shell, z });
      this.group.add(shell);
      if (z1 > EXPRESS.to - 400) this.buildChunk(z, z1);
      else this.pendingChunks.push({ z0: z, z1 });
    }
    this.pendingExtras.push(
      { z: EXPRESS.ring.z, build: () => this.buildRoundabout() },
      { z: (EXPRESS.lagoonFrom + EXPRESS.lagoonTo) / 2, build: () => this.buildLagoon() },
      { z: EXPRESS.toll, build: () => this.buildToll() },
    );
  }

  /** Every building along the road and its side streets, whether or not that piece has been built yet */
  public bodies(): Body[] {
    if (!this.houses.length) {
      const was = this.rand;
      for (const [z0, z1] of Expressway.stretches()) {
        if (Expressway.overWater((z0 + z1) / 2) || z0 >= FRONTAGE) continue;
        this.rand = seededRandom(4410 + Math.round(metresUp(z1)));
        this.buildFrontage(null, Math.max(z0, EXPRESS.from), Math.min(z1, FRONTAGE));
      }
      this.rand = was;
    }
    return [...this.houses, ...this.sideStreets.bodies, ...this.roadside.bodies, ...backLand().bodies];
  }

  /** The trees that stand among the buildings behind the road */
  public trees(): Array<TreeAt & { at: THREE.Vector3 }> {
    return backLand().trees.map(({ tree, at }) => ({ ...tree, at }));
  }

  /** The real road from here on: what is built already changes now, the rest as it is built */
  public goReal(real: NonNullable<Expressway['real']>): void {
    this.real = real;
    for (const piece of this.pieces) this.relay(piece);
    for (const root of [this.sideStreets.group, this.roadside.group, this.redLine.group]) real.dress(root);
    this.sideStreets.drawn.forEach((o) => {
      o.visible = false;
      o.userData.redrawn = true;
    });
    this.roadside.onDrawn = real.dress;
  }

  /** Adds what is ready made to the stretch of road that `z` is in: it is drawn whenever that stretch is */
  public put(z: number, things: THREE.Object3D[]): void {
    for (const o of things) this.add(Math.floor(z / CHUNK) * CHUNK, o);
  }

  private relay(piece: RoadPiece): void {
    piece.drawn.visible = false;
    piece.drawn.userData.redrawn = true;
    for (const o of this.real!.lay(piece)) piece.group.add(o);
    this.real!.dress(piece.group);
    markStillGroup(piece.group);
  }

  /** Is z on the bridge over the lagoon? */
  public static overWater(z: number): boolean {
    return z > EXPRESS.lagoonFrom && z < EXPRESS.lagoonTo;
  }

  /** Does a building standing here hang out shop boards: every front on a street does, a few on the lanes behind; the places have their own */
  public static shopsAt(x: number, z: number): 'shops' | 'quiet' | null {
    const front = EXPRESS.half + EXPRESS.walk;
    const ax = Math.abs(x);
    if (z > -168) return null;
    if (ROADSIDE.some((p) => !p.at && p.side === Math.sign(x) && Math.abs(z - p.z) < p.length / 2 && ax < front + p.depth)) return null;
    if (ax < front + 14 || SIDE_ROADS.some((r) => r.side === Math.sign(x) && ax < front + r.length && Math.abs(z - r.z) < r.half + SIDE_WALK + 12)) return 'shops';
    return 'quiet';
  }

  /** Ensures all chunks and landmarks near `playerZ` are built before they enter draw range. */
  public ensureChunksNear(playerZ: number): void {
    const reach = DRAW + 200;
    for (let i = this.pendingChunks.length - 1; i >= 0; i--) {
      const c = this.pendingChunks[i];
      if (Math.abs((c.z0 + c.z1) / 2 - playerZ) <= reach) {
        this.pendingChunks.splice(i, 1);
        this.buildChunk(c.z0, c.z1);
      }
    }
    for (let i = this.pendingExtras.length - 1; i >= 0; i--) {
      const e = this.pendingExtras[i];
      if (Math.abs(e.z - playerZ) <= reach + 600) {
        this.pendingExtras.splice(i, 1);
        e.build();
      }
    }
  }

  /** Builds one deferred expressway chunk or landmark during idle time. Returns true if work was done. */
  public prepareIdleStep(): boolean {
    const next = this.pendingChunks.shift();
    if (next) {
      this.buildChunk(next.z0, next.z1);
      return true;
    }
    const extra = this.pendingExtras.shift();
    if (extra) {
      extra.build();
      return true;
    }
    // Then the places along it, nearest first
    return this.roadside.prepareIdleStep();
  }

  /** Draws only the pieces near the player */
  public update({ x: playerX, z: playerZ }: { x: number; z: number }): void {
    if (this.pendingChunks.length || this.pendingExtras.length) this.ensureChunksNear(playerZ);
    for (const chunk of this.chunks) chunk.group.visible = Math.abs(chunk.z + CHUNK / 2 - playerZ) < DRAW;
    this.roadside.update({ x: playerX, z: playerZ });
    this.sideStreets.update(playerZ);
  }

  private add(chunkZ: number, object: THREE.Object3D): void {
    let chunk = this.chunks.find((c) => c.z === chunkZ);
    if (!chunk) {
      chunk = { group: new THREE.Group(), z: chunkZ };
      chunk.group.visible = false;
      this.chunks.push(chunk);
      this.group.add(chunk.group);
    }
    chunk.group.add(object);
    this.real?.dress(object);
    markStillGroup(chunk.group);
  }

  private solid(owner: string, minX: number, maxX: number, minZ: number, maxZ: number, height: number, structure = false, pole = false): void {
    this.obstructions.push({ owner, minX, maxX, minZ, maxZ, height, structure, ...(pole ? { pole: true } : {}) });
  }

  /** The road in pieces of a hundred metres, from the island out: each from its far end to its end nearer the island */
  private static stretches(): Array<[number, number]> {
    const out: Array<[number, number]> = [];
    for (let z1 = EXPRESS.to; z1 > EXPRESS.from; z1 -= CHUNK) out.push([z1 - CHUNK <= EXPRESS.from ? MEETS_RING : z1 - CHUNK, z1]);
    return out;
  }

  /** Where the lamps down the median stand (under the viaduct its own lights hang instead) */
  private static lampsBetween(z0: number, z1: number): number[] {
    const out: number[] = [];
    // Three to a hundred metres, evenly from one piece to the next
    for (let z = z1 - 100 / 6; z > Math.max(z0, EXPRESS.from); z -= 100 / 3) {
      if (z > EXPRESS.junction - 8 || (z > VIADUCT.from && z < VIADUCT.to) || EXPRESS.uTurns.some((u) => Math.abs(z - u) < 14)) continue;
      out.push(z);
    }
    return out;
  }

  /** What the lamps do to the whole road after dark: a glow about each, a pool of light under it, and the light that falls out of the shops */
  private lightRoad(): void {
    const lamps: LampSpot[] = [];
    for (const [z0, z1] of Expressway.stretches()) for (const at of Expressway.lampsBetween(z0, z1)) for (const side of [-1, 1]) lamps.push({ x: side * 3.1, y: 9.7, z: at });
    const under: LampSpot[] = [];
    for (let z = Math.ceil(VIADUCT.from / 30) * 30 + 15; z < VIADUCT.to; z += 30) for (const side of [-1, 1]) under.push({ x: side * 6.2, y: 7.2, z });
    const [H, W] = [EXPRESS.half, EXPRESS.half + EXPRESS.walk];
    const [from, to] = [EXPRESS.from, EXPRESS.to];
    const ground: GroundPatch[] = [{ minX: -H, maxX: H, minZ: from, maxZ: to, y: 0.034 }];
    for (const side of [-1, 1]) ground.push({ minX: side < 0 ? -W - 3 : H, maxX: side < 0 ? -H : W + 3, minZ: from, maxZ: EXPRESS.lagoonFrom, y: 0.238 }, { minX: side < 0 ? -W - 3 : H, maxX: side < 0 ? -H : W + 3, minZ: EXPRESS.lagoonTo, maxZ: to, y: 0.238 });
    const look = poolMaterial(0xffbd74);
    for (const pools of [lampPools(lamps, 17, ground, look), lampPools(under, 15, ground, look)]) {
      if (!pools) continue;
      lightAtNight(pools, look, 0.4);
      this.group.add(pools);
    }
    this.group.add(lampHalos([...lamps, ...under], 3.6, 0xffd29a, 0.7));
    // The side streets' lamps
    const side: LampSpot[] = this.sideStreets.lamps;
    const streets = SIDE_ROADS.flatMap((r) => {
      const [a, b] = [r.side * W, r.side * (W + r.length)];
      const [minX, maxX] = [Math.min(a, b), Math.max(a, b)];
      return [{ minX, maxX, minZ: r.z - r.half, maxZ: r.z + r.half, y: 0.034 }, ...[-1, 1].map((e) => ({ minX, maxX, minZ: Math.min(r.z + e * r.half, r.z + e * (r.half + SIDE_WALK)), maxZ: Math.max(r.z + e * r.half, r.z + e * (r.half + SIDE_WALK)), y: 0.238 }))];
    });
    const pools = lampPools(side, 9, streets, look);
    if (pools) {
      lightAtNight(pools, look, 0.4);
      this.group.add(pools, lampHalos(side, 2.6, 0xffd29a, 0.7));
    }
  }

  private buildChunk(z0: number, z1: number): void {
    /** How far up the road this piece begins, in metres from the middle of Broad Street */
    const metres = metresUp(z1);
    this.rand = seededRandom(4410 + Math.round(metres));
    const b = new Builder();
    // What the real road takes the place of, kept apart
    const o = this.real ? NOTHING : new Builder();
    const piece: RoadPiece = { z0, z1, water: Expressway.overWater((z0 + z1) / 2), walks: [], bays: [], medians: [], drawn: new THREE.Group(), group: this.chunks.find((c) => c.z === z0)!.group };
    const mid = (z0 + z1) / 2;
    const len = z1 - z0;
    const water = Expressway.overWater(mid);
    const H = EXPRESS.half;
    // The deck or the road: asphalt, with its edge lines
    if (water) {
      // A bridge deck on its slab, with concrete parapets to keep cars on it
      b.box(0x6b7280, H * 2 + 2.4, 1.4, len, 0, -1.4, mid);
      for (const side of [-1, 1]) {
        b.box(0xd6d3d1, 0.4, 0.95, len, side * (H + 0.4), 0, mid);
        this.solid('Bridge parapet', side * (H + 0.2) - 0.2, side * (H + 0.2) + 0.2, z0, z1, 0.95);
      }
      // Piers into the water
      for (let z = z0 + 20; z < z1; z += 40) {
        for (const x of [-7, 7]) b.cylinder(0x9ca3af, 1.1, 12, x, -13.4, z);
        b.box(0x9ca3af, H * 2, 1, 2.4, 0, -2.4, z);
      }
    } else {
      // Where a car stops in front of a shop it pulls into a lay-by, never onto the road
      const bays = z0 < FRONTAGE ? this.laybys(this.buildFrontage(o, Math.max(z0, EXPRESS.from), Math.min(z1, FRONTAGE)), z0, z1) : [];
      // Pavements, kerbs and the land behind (none across Nnamdi Azikiwe Street)
      for (const side of [-1, 1]) this.pavement(o, side, z0, Math.min(z1, EXPRESS.junction), bays.filter((bay) => bay.side === side), piece);
      for (const bay of bays) this.layby(b, o, bay);
      // The houses behind the first row: nobody walks through them either
      for (const h of backLand().bodies) if (h.minZ >= z0 && h.minZ < z1) this.solid('House behind the road', h.minX, h.maxX, h.minZ, h.maxZ, h.height, true);
      const cars = parkedCars(bays.filter((bay) => bay.parked).map((bay) => ({ x: bay.side * (EXPRESS.half + LAYBY.depth / 2 + 0.05), z: bay.z + LAYBY.core - 2.4, yaw: bay.side > 0 ? Math.PI : 0 })), Math.round(metres), undefined, CAR_PAINT);
      if (cars) this.add(z0, cars);
      // (as far as Ikoyi east of it, where that is)
      const east = mid > IKOYI_LAND.minZ ? IKOYI_LAND.minX : 260;
      o.box(0x8b7d62, 260 + east, 0.02, len, (east - 260) / 2, -0.06, mid);
      if (z0 < FRONTAGE) {
        for (const w of fences(b, this.gaps, Math.round(metres))) this.solid('Compound wall', w.minX, w.maxX, w.minZ, w.maxZ, 2.3, true);
        for (const p of powerLines(b, z0, z1, bays, Math.floor(metres / 100) % 2 === 1 ? { side: Math.floor(metres / 200) % 2 ? 1 : -1, z: mid } : null)) this.solid('Power pole', p.x - 0.16, p.x + 0.16, p.z - 0.16, p.z + 0.16, 9, false, true);
      }
    }
    o.box(0x2b2f36, H * 2, 0.02, len, 0, 0.0, mid);
    for (const side of [-1, 1]) {
      // Solid edge lines, and the dashes between lanes
      o.box(0xf8fafc, 0.15, 0.01, len, side * (H - 0.35), 0.021, mid);
      for (const x of [3.35, 6.45]) {
        for (let z = z0 + 2; z < z1; z += 12) o.box(0xf8fafc, 0.13, 0.01, 4, side * x, 0.021, z);
      }
    }
    // The median: a raised strip, painted kerbs and a concrete barrier, broken where cars may turn back
    const gap = EXPRESS.uTurns.find((u) => u + 12 > z0 && u - 12 < z1);
    const [start, end] = [Math.max(z0, EXPRESS.from), Math.min(z1, EXPRESS.junction)];
    const pieces: Array<[number, number]> = (gap ? [[start, gap - 12], [gap + 12, end]] : [[start, end]]).filter(([a, c]) => c - a > 0.5) as Array<[number, number]>;
    for (const [a, c] of pieces) {
      const m = (a + c) / 2;
      const l = c - a;
      piece.medians.push([a, c]);
      o.box(0xa8a29e, EXPRESS.median * 2, 0.16, l, 0, 0, m);
      for (const side of [-1, 1]) {
        for (let z = a; z < c - 0.5; z += 2) o.box(Math.abs(z) % 4 < 2 ? 0xfacc15 : 0x111827, 0.06, 0.16, Math.min(2, c - z), side * EXPRESS.median, 0, z + Math.min(2, c - z) / 2);
      }
      b.box(0xd6d3d1, EXPRESS.barrier * 2, 0.9, l, 0, 0.16, m);
      b.box(0xe7e5e4, EXPRESS.barrier * 1.2, 0.08, l, 0, 1.06, m);
      this.solid('Expressway barrier', -EXPRESS.barrier, EXPRESS.barrier, a, c, 1.1);
    }
    // Lamps down the median, every 40 m, an arm over each carriageway
    for (const z of Expressway.lampsBetween(z0, z1)) {
      b.cylinder(0x6b7280, 0.14, 10, 0, 0.16, z);
      for (const side of [-1, 1]) {
        b.box(0x6b7280, 3.2, 0.14, 0.14, side * 1.6, 9.9, z);
        b.box(0xfff3c4, 0.7, 0.18, 0.4, side * 3.1, 9.78, z, { glow: true });
      }
      this.solid('Expressway lamp', -0.14, 0.14, z - 0.14, z + 0.14, 10, false, true);
    }
    if (!water) {
      // A footbridge every 400 m over the whole road
      for (const z of EXPRESS_BRIDGES) if (z >= z0 && z < z1) this.footbridge(b, z);
    }
    const built = b.build(`expressway ${z0}`);
    built.traverse((child) => {
      const mesh = child as THREE.Mesh;
      if (mesh.isMesh) mesh.receiveShadow = true;
    });
    this.add(z0, built);
    piece.drawn = o.build(`expressway ${z0}, drawn`);
    piece.drawn.traverse((child) => void ((child as THREE.Mesh).isMesh && (child.receiveShadow = true)));
    piece.group.add(piece.drawn);
    this.pieces.push(piece);
    if (this.real) this.relay(piece);
    markStillGroup(piece.group);
    // Billboards every 200 m, a side each time, big, lit and turned to the traffic coming
    if (!water && Math.floor(metres / 100) % 2 === 1) {
      const n = Math.floor(metres / 200);
      const side = n % 2 ? 1 : -1;
      this.billboard(z0, side, mid, BILLBOARDS[n % BILLBOARDS.length], BILLBOARDS[(n + 5) % BILLBOARDS.length]);
    }
    // Direction signs
    if ((metres < 400 && metres >= 300) || (metres < 2900 && metres >= 2800)) {
      const at = z1 - 10;
      const toward = metres < 2000 ? ['THIRD MAINLAND BRIDGE', 'Yaba · Oshodi · Ikeja · Airport'] : ['YABA · OSHODI · IKEJA', 'Roundabout at the end: turn back for Lagos Island'];
      const board = sign(toward[0], toward[1], 14, 3.2, '#166534');
      // Over the northbound lanes (the east side), facing the drivers coming up from the island
      board.position.set(H / 2 + 0.5, 7.6, at + 0.2);
      this.add(z0, board);
      this.add(z0, new Builder().box(0x6b7280, 0.3, 9.4, 0.3, H + 0.9, 0, at).box(0x6b7280, H + 1.3, 0.3, 0.3, H / 2 + 0.4, 9.2, at).box(0x6b7280, H + 1.3, 0.2, 0.2, H / 2 + 0.4, 6.1, at).build('sign gantry'));
      this.solid('Sign gantry', H + 0.7, H + 1.1, at - 0.2, at + 0.2, 9, false, true);
    }
  }

  /**
   * A Lagos unipole: a thick steel pole by the road, a catwalk, a big board angled to the traffic
   * on each face, an advert on each, lamps over them so they read at night.
   */
  private billboard(chunkZ: number, side: number, z: number, front: [string, string, string], back: [string, string, string]): void {
    // On the outer edge of the pavement, clear of the shopfronts behind it
    const x = side * (EXPRESS.half + EXPRESS.walk - 0.8);
    const W = 16;
    const Hb = 6.4;
    const y = 13;
    const b = new Builder();
    b.cylinder(0x4b5563, 0.55, y - Hb / 2, x, 0, z, { sides: 14 }).cylinder(0x374151, 1.1, 0.4, x, 0, z, { sides: 14 });
    // The frame and the catwalk under the boards
    b.box(0x1f2937, 2.2, 0.25, W + 0.6, x, y - Hb / 2 - 0.35, z);
    b.box(0x111827, 1.0, Hb + 0.4, W + 0.4, x, y - Hb / 2 - 0.2, z);
    for (let k = -W / 2 + 1; k <= W / 2 - 1; k += 3.5) {
      b.box(0x6b7280, 0.12, 0.6, 0.12, x - side * 1.2, y + Hb / 2 + 0.2, z + k).box(0xfff7d6, 0.5, 0.18, 0.5, x - side * 1.5, y + Hb / 2 + 0.7, z + k, { glow: true });
    }
    this.add(chunkZ, b.build('billboard'));
    this.solid('Billboard pole', x - 0.6, x + 0.6, z - 0.6, z + 0.6, y, false, true);
    for (const [ad, face] of [[front, -side], [back, side]] as Array<[[string, string, string], number]>) {
      const key = ad.join('|');
      let tex = ADS.get(key);
      if (!tex) {
        tex = (sign(ad[0], ad[1], W, Hb, ad[2]).material as THREE.MeshBasicMaterial).map!;
        ADS.set(key, tex);
      }
      const board = new THREE.Mesh(new THREE.PlaneGeometry(W, Hb), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
      board.name = `billboard: ${ad[0]}`;
      // Flat on its face of the frame, square to its side of the road: the whole advert shows (angled,
      // half of the 16 m board swung back into the frame and was hidden)
      board.position.set(x + face * 0.52, y, z);
      board.rotation.y = face < 0 ? -Math.PI / 2 : Math.PI / 2;
      this.add(chunkZ, board);
      // Rentable on Eko Ads: the face turned to the road is "a", the one behind it "b"
      const letter = face === -side ? 'a' : 'b';
      Billboards.register({ id: `board-${Math.round(metresUp(z))}-${letter}`, x: x + face * 0.52, z, face: letter, mesh: board, base: tex, house: ad[0] });
    }
  }

  /** Shops, offices and houses along one stretch, both sides, facing the road; and where a car stands in front of one */
  private buildFrontage(b: Builder | null, z0: number, z1: number): Array<{ side: number; z: number; colour: number; parked: boolean }> {
    const bays: Array<{ side: number; z: number; colour: number; parked: boolean }> = [];
    const front = EXPRESS.half + EXPRESS.walk;
    if (b) this.gaps = [];
    for (const side of [-1, 1]) {
      let z = z0 + this.rand() * 3;
      let last = z0;
      while (z < z1 - 6) {
        const width = Math.min(z1 - z - 1, 9 + this.rand() * 15);
        if (width < 6) break;
        // A place of its own stands here: go on past it
        const place = roadsideAt(side, z, z + width);
        if (place) {
          if (b) this.gaps.push({ side, from: last, to: place.z - place.length / 2 });
          last = place.z + place.length / 2;
          z = place.z + place.length / 2 + 3;
          continue;
        }
        const depth = 10 + this.rand() * 12;
        // Towers near the island and near the mainland centre; low shops and houses between
        const metres = metresUp(z);
        const tall = (metres < 700 || metres > 3300) && this.rand() < (metres < 700 ? 0.25 : 0.06);
        const floors = tall ? 8 + Math.floor(this.rand() * 12) : 1 + Math.floor(this.rand() * 4);
        const height = floors * 3.2;
        const setback = 1 + this.rand() * 3;
        const near = side * (front + setback);
        const cx = near + (side * depth) / 2;
        const cz = z + width / 2;
        const wall = tall ? (this.rand() < 0.5 ? 0x93c5fd : 0x94a3b8) : WALLS[Math.floor(this.rand() * WALLS.length)];
        if (!b) this.house(side, z, width, near, depth, tall ? 'tower' : null, floors);
        b?.box(wall, depth, height, width, cx, 0, cz);
        // Windows on the face to the road, a lit one here and there
        const faceX = near - side * 0.02;
        for (let f = 0; f < floors; f++) {
          for (let w = 1.4; w < width - 1; w += 2.4) {
            const lit = this.rand() < 0.3;
            b?.box(lit ? 0xfde68a : 0x1e293b, 0.05, 1.3, 1.3, faceX, f * 3.2 + 1.1, z + w, { glow: lit });
          }
        }
        // A car parked in front of the shop, now and then (in a lay-by: see laybys)
        if (!tall && this.rand() < 0.45 && !EXPRESS_BRIDGES.some((bz) => Math.abs(bz - cz) < 14)) {
          // Enough bays hold a car that the kerb still reads as Lagos lay-bys (not empty cuts)
          bays.push({ side, z: cz, colour: CAR_PAINT[Math.floor(this.rand() * CAR_PAINT.length)], parked: this.rand() < 0.7 });
        }
        if (!tall) {
          // A shop sign over the ground floor, and a roof
          const board = SIGNS[Math.floor(this.rand() * SIGNS.length)];
          b?.box(board, 0.1, 0.9, width * 0.8, faceX - side * 0.04, 2.5, cz);
          const roof = ROOFS[Math.floor(this.rand() * ROOFS.length)];
          b?.box(roof, depth + 0.6, 0.3, width + 0.6, cx, height, cz);
        } else {
          b?.box(0x334155, depth - 1, 1.2, width - 1, cx, height, cz);
        }
        if (b) this.solid('Expressway building', Math.min(near, near + side * Math.min(depth, tall ? 16 : 13)), Math.max(near, near + side * Math.min(depth, tall ? 16 : 13)), z, z + width, height, true);
        if (b) this.gaps.push({ side, from: last, to: z });
        last = z + width;
        z += width + 1 + this.rand() * 4;
      }
    }
    return bays;
  }

  /**
   * A building as the real ones are made: no wider or deeper than they can be stretched to (a long front is two of
   * them side by side), and of as many floors as there is a model for.
   */
  private house(side: number, z: number, width: number, near: number, depth: number, kind: 'tower' | null, floors: number): void {
    const parts = kind ? 1 : Math.max(1, Math.round(width / 11.5));
    const deep = Math.min(depth, kind ? 16 : 13);
    for (let i = 0; i < parts; i++) {
      const pick = Math.abs(Math.sin(z * 12.9 + i * 7.3 + side)) * 10;
      const shop = !kind && floors >= 3 && pick % 1 > 0.45;
      let tall = kind ? (floors < 11 ? 9 : floors < 16 ? 13 : 18) : shop ? (floors === 3 ? 3 : 5) : Math.max(2, floors);
      // Two alike never stand side by side: the next one has a floor more, or fewer
      const before = this.houses[this.houses.length - 1];
      if (!kind && !shop && before && before.floors === tall && Math.sign(before.minX) === side) tall = tall === 2 ? (pick % 1 > 0.4 ? 3 : 4) : tall - 1;
      const height = tall * (kind ? 3.6 : shop ? 3.4 : 3.2);
      const [a, c] = [z + (width * i) / parts, z + (width * (i + 1)) / parts - (i < parts - 1 ? 0.15 : 0)];
      this.houses.push({ kind: kind ?? (shop ? 'commercial' : 'tenement'), floors: tall, minX: Math.min(near, near + side * deep), maxX: Math.max(near, near + side * deep), minZ: a, maxZ: c, height, front: { dx: -side, dz: 0 } });
    }
  }

  /**
   * The lay-bys that fit: inside this stretch, clear of footbridge stairs, Red Line stations and
   * billboard poles, and not running into each other.
   */
  private laybys(wanted: Array<{ side: number; z: number; colour: number; parked: boolean }>, z0: number, z1: number): Array<{ side: number; z: number; colour: number; parked: boolean }> {
    const metres = metresUp(z1);
    const board = Math.floor(metres / 100) % 2 === 1 ? { side: Math.floor(metres / 200) % 2 ? 1 : -1, z: (z0 + z1) / 2 } : null;
    const kept: Array<{ side: number; z: number; colour: number; parked: boolean }> = [];
    for (const bay of wanted) {
      if (bay.z - LAYBY.half < z0 || bay.z + LAYBY.half > z1) continue;
      if (EXPRESS_BRIDGES.some((bz) => Math.abs(bz - bay.z) < 19)) continue;
      if (STATIONS.some((st) => Math.abs(st.z - bay.z) < 85)) continue;
      if (board && board.side === bay.side && Math.abs(board.z - bay.z) < 9) continue;
      if (kept.some((k) => k.side === bay.side && Math.abs(k.z - bay.z) < LAYBY.half * 2 + 2)) continue;
      kept.push(bay);
    }
    return kept;
  }

  /** One side's pavement and kerb from z0 to z1, cut back at each lay-by (tapered in three steps at its ends) */
  private pavement(b: Builder, side: number, z0: number, z1: number, bays: Array<{ z: number }>, piece: RoadPiece): void {
    const H = EXPRESS.half;
    const W = EXPRESS.walk;
    // How deep the pavement is cut along each stretch: [from, to, cut]
    const cuts: Array<[number, number, number, [number, number]?]> = [];
    const step = (LAYBY.half - LAYBY.core) / 3;
    for (const bay of [...bays].sort((p, q) => p.z - q.z)) {
      for (let k = 2; k >= 0; k--) cuts.push([bay.z - LAYBY.core - (k + 1) * step, bay.z - LAYBY.core - k * step, (LAYBY.depth * (3 - k)) / 4, [(LAYBY.depth * (2 - k)) / 3, (LAYBY.depth * (3 - k)) / 3]]);
      cuts.push([bay.z - LAYBY.core, bay.z + LAYBY.core, LAYBY.depth]);
      for (let k = 0; k < 3; k++) cuts.push([bay.z + LAYBY.core + k * step, bay.z + LAYBY.core + (k + 1) * step, (LAYBY.depth * (3 - k)) / 4, [(LAYBY.depth * (3 - k)) / 3, (LAYBY.depth * (2 - k)) / 3]]);
    }
    const strip = (a: number, c: number, cut: number, slant?: [number, number]) => {
      if (c - a < 0.01) return;
      const m = (a + c) / 2;
      b.box(0xbcb3a3, W - cut, 0.2, c - a, side * (H + cut + (W - cut) / 2), 0, m);
      const inner = side * (H + cut);
      const outer = side * (H + W);
      const walk = { minX: Math.min(inner, outer), maxX: Math.max(inner, outer), minZ: a, maxZ: c };
      this.pavements.push(walk);
      // (as it is seen the kerb runs in at a slant; as it is walked on, in three steps)
      piece.walks.push(slant ? { ...walk, edge: [H + slant[0], H + slant[1]] } : walk);
      const floor = side * (H + (slant ? LAYBY.depth : cut));
      if (cut > 0) piece.bays.push({ minX: Math.min(side * H, floor), maxX: Math.max(side * H, floor), minZ: a, maxZ: c });
      addPavement(Math.min(inner, outer), Math.max(inner, outer), a, c, 0.2);
      b.box(0xe5e7eb, 0.25, 0.22, c - a, side * (H + cut + 0.12), 0, m);
      // The floor of the bay: at the level of the road, and its colour
      if (cut > 0) b.box(0x2b2f36, cut, 0.02, c - a, side * (H + cut / 2), 0, m);
    };
    // The mouth of a side street: the road runs straight through
    for (const r of SIDE_ROADS) if (r.side === side && r.z - r.half < z1 && r.z + r.half > z0) cuts.push([Math.max(z0, r.z - r.half), Math.min(z1, r.z + r.half), W]);
    cuts.sort((p, q) => p[0] - q[0]);
    let from = z0;
    for (const [a, c, cut, slant] of cuts) {
      strip(from, a, 0);
      if (cut >= W) piece.bays.push({ minX: Math.min(side * H, side * (H + W)), maxX: Math.max(side * H, side * (H + W)), minZ: a, maxZ: c });
      else strip(a, c, cut, slant);
      from = c;
    }
    strip(from, z1, 0);
  }

  /** A lay-by: now and then a car standing in it, and a bench under a shade on the pavement behind it */
  private layby(b: Builder, o: Builder, bay: { side: number; z: number; colour: number; parked?: boolean }): void {
    const H = EXPRESS.half;
    const W = EXPRESS.walk;
    const s = bay.side;
    if (bay.parked) {
      const carX = s * (H + LAYBY.depth / 2 + 0.05);
      // At the far end of the bay, leaving room to pull in behind it
      const carZ = bay.z + LAYBY.core - 2.4;
      this.solid('Parked car', carX - 0.95, carX + 0.95, carZ - 2.2, carZ + 2.2, 1.4);
    }
    // The bay marked out: a broken white line where it leaves the road, a yellow L for the lay-by in it
    for (let dz = -LAYBY.half + 0.5; dz < LAYBY.half - 0.5; dz += 1.6) o.box(0xf8fafc, 0.12, 0.01, 0.8, s * (H - 0.35), 0.022, bay.z + dz);
    // The shade: two posts at the back of the pavement, a roof leaning out over the bench
    const back = s * (H + W - 0.25);
    const roofX = s * (H + LAYBY.depth + (W - LAYBY.depth) / 2 + 0.1);
    for (const dz of [-1.5, 1.5]) {
      b.cylinder(0x6b7280, 0.06, 2.6, back, 0.2, bay.z + dz, { sides: 8 });
      this.solid('Lay-by shade post', back - 0.06, back + 0.06, bay.z + dz - 0.06, bay.z + dz + 0.06, 2.6, false, true);
    }
    b.box(0x0f766e, W - LAYBY.depth + 0.5, 0.08, 3.6, roofX, 2.8, bay.z);
    b.box(0xf8fafc, 0.06, 0.25, 3.6, s * (H + LAYBY.depth - 0.15), 2.62, bay.z);
    // The bench: a wooden seat on two legs, a back rail, facing the road
    const seatX = s * (H + LAYBY.depth + 0.45);
    b.box(0x92400e, 0.42, 0.06, 2.4, seatX, 0.62, bay.z, { solid: false }).box(0x92400e, 0.06, 0.32, 2.4, seatX + s * 0.22, 0.72, bay.z, { solid: false });
    for (const dz of [-1.0, 1.0]) b.box(0x374151, 0.36, 0.42, 0.06, seatX, 0.2, bay.z + dz, { solid: false });
    this.solid('Lay-by bench', seatX - 0.28, seatX + 0.28, bay.z - 1.25, bay.z + 1.25, 0.7);
    this.bench(seatX, bay.z, s);
  }

  /** The lay-by benches built so far, and a hand to give the world each one built later */
  public readonly benches: InteractiveObject[] = [];
  public onInteractive: ((o: InteractiveObject) => void) | null = null;

  /** The bench in a lay-by, to sit on: walk up, sit down facing the road, rest a while, get up */
  private bench(seatX: number, z: number, side: number): void {
    const id = `layby-bench-${side > 0 ? 'e' : 'w'}-${Math.round(metresUp(z))}`;
    const marker = new THREE.Object3D();
    marker.position.set(seatX, 0.68, z);
    this.group.add(marker);
    // In front of the seat, toward the road; the seat itself; and facing the road from it
    const front = new THREE.Vector3(seatX - side * 0.75, 0, z);
    const seat = new THREE.Vector3(seatX, 0, z);
    const facing = side > 0 ? -Math.PI / 2 : Math.PI / 2;
    const card: InteractiveObject = { mesh: marker, id, name: '🪑 Bench', category: 'Lay-by', description: 'A bench under a shade by the road. Sit down and rest your legs.', interactionPoint: front.clone() };
    // Benches are things to use, not places: kept apart from the roadside's places (the map, search, rides)
    this.benches.push(card);
    this.onInteractive?.(card);
    PlaceActions.register(id, {
      label: () => '🪑 Sit down and rest',
      run: (host: PlaceHost) => {
        const actor = host.actor;
        if (host.director.interrupt(actor) === 'locked') return;
        const rest = new Sequence('rest on a bench', [actor]);
        rest.maxSeconds = 60;
        rest.add(
          steps.walk(actor, front, { ifStuck: 'snap' }),
          steps.face(actor, seat),
          steps.slide(actor, seat, 0.45),
          // Up on the pavement the bench stands on
          steps.call('on the pavement', () => { actor.root.position.y = 0.2; }),
          steps.face(actor, facing),
          steps.setPose(actor, { legs: 'sit', arms: 'rest' }),
          steps.animate(actor, { legs: 'sit', arms: 'rest' }, 8, [{ at: 0.5, run: () => {
            host.backend.restoreNeed('energy', 8);
            host.say('🪑 You sit on the bench and watch the traffic go by. Energy +8.', 'success');
          } }]),
          steps.setPose(actor, { legs: 'stand', arms: 'rest' }),
          steps.slide(actor, front, 0.45),
        );
        host.director.run(rest);
      },
    });
  }

  /** A footbridge right across the road, stairs going up on both pavements */
  private footbridge(b: Builder, z: number): void {
    const S = EXPRESS_BRIDGE;
    const deck = S.top - 0.35;
    const flightTop = z - S.halfWidth;
    const rise = S.top / S.steps;
    const steel = 0x3d6f8f;
    const paint = 0x9fb0b8;
    // The deck on its two girders, a slab with steel edges, and railings of upright bars
    b.box(0xb7b1a4, S.halfSpan * 2, 0.16, S.halfWidth * 2, 0, S.top - 0.16, z);
    for (const side of [-1, 1]) {
      const edge = z + side * (S.halfWidth - 0.06);
      b.box(steel, S.halfSpan * 2, 0.62, 0.12, 0, S.top - 0.78, edge, { solid: false }).box(steel, S.halfSpan * 2, 0.06, 0.34, 0, S.top - 0.8, edge, { solid: false });
      for (const y of [0.12, 1.1]) b.box(paint, S.halfSpan * 2, 0.06, 0.06, 0, S.top + y, edge, { solid: false });
      for (let x = -S.halfSpan + 0.1; x < S.halfSpan; x += 0.42) b.box(paint, 0.03, 1, 0.03, x, S.top + 0.12, edge, { solid: false });
      for (let x = -S.halfSpan; x <= S.halfSpan + 0.01; x += S.halfSpan / 5) b.box(steel, 0.09, 1.25, 0.09, x, S.top, edge, { solid: false });
    }
    // Cross-beams seen from under it
    for (let x = -S.halfSpan + 1.4; x < S.halfSpan; x += 2.4) b.box(steel, 0.12, 0.3, S.halfWidth * 2 - 0.2, x, S.top - 0.5, z, { solid: false });
    for (const side of [-1, 1]) {
      const x = side * S.stairX;
      // The pier the deck ends on, beyond the head of the stairs: two concrete columns and a cap
      for (const dx of [-0.62, 0.62]) b.cylinder(0xb7b1a4, 0.26, deck - 0.55, x + dx, 0, z + 0.4, { sides: 14, solid: false });
      b.box(0xb7b1a4, S.stairHalfWidth * 2 + 0.5, 0.55, 1, x, deck - 0.9, z + 0.4, { solid: false });
      // A flight of real steps up from the pavement: treads on two steel stringers, a railing each side
      const length = Math.hypot(S.steps * S.run, S.top);
      const pitch = Math.atan2(S.top, S.steps * S.run);
      const middle = flightTop - (S.steps * S.run) / 2;
      for (let s = 0; s < S.steps; s++) {
        const zz = flightTop - (S.steps - s - 0.5) * S.run;
        b.box(0xa9a396, S.stairHalfWidth * 2, 0.09, S.run + 0.06, x, rise * (s + 1) - 0.09, zz, { solid: false }).box(0x7f7a70, S.stairHalfWidth * 2, rise - 0.09, 0.05, x, rise * s, zz - S.run / 2 + 0.03, { solid: false });
      }
      for (const r of [-1, 1]) {
        const rx = x + r * (S.stairHalfWidth + 0.04);
        b.box(steel, 0.08, 0.42, length, rx, S.top / 2 - 0.36, middle, { pitch: -pitch, solid: false });
        for (const y of [0.45, 1.0]) b.box(paint, 0.05, 0.05, length, rx, S.top / 2 + y, middle, { pitch: -pitch, solid: false });
        for (let s = 0; s <= S.steps; s += 0.5) b.box(paint, 0.03, 1.0, 0.03, rx, rise * s, flightTop - (S.steps - s) * S.run, { solid: false });
      }
      // The post half-way that carries the flight
      b.box(steel, 0.16, S.top / 2 - 0.3, 0.16, x - 0.7, 0, middle, { solid: false }).box(steel, 0.16, S.top / 2 - 0.3, 0.16, x + 0.7, 0, middle, { solid: false });
      // Walkers and cars go round the flight; the player climbs it from its foot
      this.solid('Footbridge stairs', x - S.stairHalfWidth - 0.1, x + S.stairHalfWidth + 0.1, flightTop - S.steps * S.run, z + 1.3, deck, false);
    }
    // Its middle stands on the median
    b.cylinder(0xb7b1a4, 0.3, deck - 0.75, 0, 0.16, z, { sides: 14 }).box(0xb7b1a4, 1.2, 0.4, 1.8, 0, deck - 0.85, z, { solid: false });
  }

  private buildLagoon(): void {
    this.rand = seededRandom(4411);
    const water = new THREE.Mesh(
      new THREE.PlaneGeometry(1600, EXPRESS.lagoonTo - EXPRESS.lagoonFrom + 60),
      // Real water: ripples drifting over it, the sky on it (Water.ts), as murky green as the lagoon is
      waterMaterial(0x46574a),
    );
    water.rotation.x = -Math.PI / 2;
    water.position.set(0, -3.2, (EXPRESS.lagoonFrom + EXPRESS.lagoonTo) / 2);
    water.name = 'Lagos Lagoon';
    // Nobody walks on it: only along the bridge, and out on the Makoko jetty
    addWater(-800, 800, EXPRESS.lagoonFrom, EXPRESS.lagoonTo);
    addWayOverWater(-(EXPRESS.half + EXPRESS.walk + 0.5), EXPRESS.half + EXPRESS.walk + 0.5, EXPRESS.lagoonFrom - 1, EXPRESS.lagoonTo + 1);
    addWayOverWater(-42.5, -37.5, EXPRESS.lagoonFrom - 1, EXPRESS.lagoonFrom + 13);
    // Drawn whenever any part of the bridge is
    this.add(EXPRESS.lagoonFrom, water);
    const near = water.clone();
    this.add(Math.floor(EXPRESS.pylon / CHUNK) * CHUNK, near);
    const far = water.clone();
    this.add(Math.floor((EXPRESS.lagoonTo - 50) / CHUNK) * CHUNK, far);
    // The shore on each side, with a few fishing canoes
    const b = new Builder();
    for (const z of [EXPRESS.lagoonFrom, EXPRESS.lagoonTo]) b.box(0xc2a878, 520, 3.12, 20, 0, -3.2, z + (z === EXPRESS.lagoonFrom ? -10 : 10));
    for (let i = 0; i < 14; i++) {
      const x = (this.rand() < 0.5 ? -1 : 1) * (40 + this.rand() * 300);
      const z = EXPRESS.lagoonFrom + 80 + this.rand() * (EXPRESS.lagoonTo - EXPRESS.lagoonFrom - 160);
      b.box(0x78350f, 1.2, 0.5, 6, x, -3.2, z, { yaw: this.rand() * Math.PI });
    }
    // Seen from either end of the bridge
    const shores = b.build('lagoon shores');
    this.add(Math.floor((EXPRESS.lagoonTo - 100) / CHUNK) * CHUNK, shores);
    this.add(Math.floor((EXPRESS.lagoonFrom + 100) / CHUNK) * CHUNK, shores.clone());
  }

  private buildToll(): void {
    const z = EXPRESS.toll;
    const H = EXPRESS.half;
    const b = new Builder();
    b.box(0xe5e7eb, H * 2 + 4, 0.7, 10, 0, 6.4, z);
    b.box(0x16a34a, H * 2 + 4, 0.25, 10.2, 0, 7.1, z);
    for (const x of [-(H + 1.2), 0, H + 1.2]) for (const dz of [-3.5, 3.5]) b.cylinder(0x9ca3af, 0.3, 6.4, x, 0, z + dz);
    // Booths on the shoulders, with a barrier arm each
    for (const side of [-1, 1]) {
      b.box(0xf8fafc, 1.6, 2.6, 4, side * (H + 1.3), 0, z).box(0x1e293b, 0.05, 0.9, 2.6, side * (H + 0.48), 1.2, z);
      b.box(0xdc2626, 0.1, 0.1, 3, side * (H - 1), 1.1, z + 2.4);
      this.solid('Toll booth', side * (H + 0.5) - 0.8, side * (H + 0.5) + 0.8, z - 2, z + 2, 2.6);
    }
    this.solid('Toll plaza column', -0.3, 0.3, z - 3.8, z + 3.8, 6.4);
    this.add(Math.floor(z / CHUNK) * CHUNK, b.build('toll plaza'));
    for (const dz of [-5.15, 5.15]) {
      const board = sign('LEKKI TOLL PLAZA', 'eTag lanes · cars ₦400 · pay as you pass', 18, 2.2, '#166534');
      board.position.set(0, 6.75, z + dz);
      // Each face to the traffic coming at it
      board.rotation.y = dz < 0 ? Math.PI : 0;
      this.add(Math.floor(z / CHUNK) * CHUNK, board);
    }
  }

  /** The tower of the cable-stayed bridge, an A over the road, with its cables fanned to the deck */
  /** The roundabout at the end, round an island with a monument on it */
  private buildRoundabout(): void {
    const { z, island, road } = EXPRESS.ring;
    const b = new Builder();
    b.cylinder(0x2b2f36, road, 0.02, 0, 0, z, { sides: 48 });
    b.cylinder(0xe5e7eb, island + 0.3, 0.22, 0, 0, z, { sides: 48 });
    b.cylinder(0x4d7c0f, island, 0.25, 0, 0, z, { sides: 48 });
    b.box(0xd6d3d1, 3, 1.2, 3, 0, 0.25, z).box(0xe7e5e4, 1.4, 12, 1.4, 0, 1.45, z).box(0xfacc15, 1.6, 0.5, 1.6, 0, 13.45, z, { glow: true });
    for (let a = 0; a < Math.PI * 2; a += Math.PI / 6) palm(b, Math.sin(a) * (island - 3), z + Math.cos(a) * (island - 3), 6.4, a);
    b.box(0x8b7d62, 520, 0.02, road * 2 + 40, 0, -0.06, z);
    this.solid('Roundabout island', -island, island, z - island, z + island, 1.2, true);
    // The edge of the paving, all round outside the ring: a kerb
    for (let a = 0; a < Math.PI * 2; a += Math.PI / 24) {
      const x = Math.sin(a) * (road + 0.5);
      const zz = z + Math.cos(a) * (road + 0.5);
      if (Math.cos(a) > 0.85 && Math.abs(x) < EXPRESS.half + 1) continue; // where the expressway comes in
      this.solid('Roundabout kerb', x - 1.2, x + 1.2, zz - 1.2, zz + 1.2, 0.7);
    }
    // Kerb stones, black and white by turns, round the outside and round the island
    for (const [r, every] of [[road + 0.2, 2], [island + 0.2, 1.4]]) {
      const n = Math.round((Math.PI * 2 * r) / every / 2) * 2;
      for (let i = 0; i < n; i++) {
        const a = (i * Math.PI * 2) / n;
        const [x, zz] = [Math.sin(a) * r, z + Math.cos(a) * r];
        if (r > island + 1 && Math.cos(a) > 0.85 && Math.abs(x) < EXPRESS.half + 1) continue;
        b.box(i % 2 ? 0xd9d5c8 : 0x3a3835, every - 0.04, 0.3, 0.3, x, 0, zz, { yaw: a, solid: false });
      }
    }
    // Chevrons on the island, facing whoever comes up the road: turn right here
    const near = z + island - 0.9;
    for (const x of [-4.8, -1.6, 1.6, 4.8]) {
      const zz = z + Math.sqrt((island - 0.9) ** 2 - x * x);
      for (const e of [-1, 1]) b.cylinder(0x8d9298, 0.05, 1.3, x + e * 0.9, 0.2, zz, { sides: 6, solid: false });
      b.box(0xf0c30c, 2.6, 0.85, 0.06, x, 0.85, zz, { solid: false });
      for (const dx of [-0.8, 0, 0.8]) for (const e of [-1, 1]) b.box(0x141414, 0.2, 0.52, 0.05, x + dx, 1.27 + (e > 0 ? 0 : -0.4), zz + 0.03, { roll: (e * Math.PI) / 4, solid: false });
    }
    this.solid('Chevron boards', -6.2, 6.2, near - 1.4, near + 0.3, 1.7);
    // The houses round the end of the road
    for (const h of backLand().bodies) if (h.minZ < MEETS_RING) this.solid('House behind the road', h.minX, h.maxX, h.minZ, h.maxZ, h.height, true);
    this.add(Math.floor((z - road) / CHUNK) * CHUNK, b.build('roundabout'));
  }
}
