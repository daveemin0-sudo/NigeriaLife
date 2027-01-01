import * as THREE from 'three';
import { Builder, signBoard } from '../kit/ArchKit';
import { lampHalos, lampPools, lightAtNight, poolMaterial, type GroundPatch, type LampSpot } from '../street/NightGlow';
import { markStillGroup } from '../../graphics/StillMatrices';
import { wearLater } from '../street/real/Wear';
import { seededRandom } from '../../graphics/MeshBaker';
import { layPlot, villaOn, type Plot } from './Plots';
import { standVillas, type VillaSpot } from './Villas';
import { buildGrid, type GridStyle } from '../../cities/CityGrid';
import type { Obstruction, Rect } from '../plan/CityPlan';
import type { Body } from '../density/CityFabric';
import { addPavement } from '../density/StreetLayout';
import { parkedCars } from '../expressway/Facades';
import { between, junctionsOf, reaches, stopShort, strip, type GridRoad } from '../plan/GridRoads';
import type { Town } from './Grow';

/**
 * A quarter of Lagos off the long road (Victoria Island, Ikoyi): its streets, the buildings between the
 * places people know, their yards and the cars in them. Drawn a square at a time, and not at all from far
 * off. What is the quarter's own (its shores, bridges, monuments) each adds for itself.
 */
export const QUARTER_STYLE: GridStyle = { asphalt: 0x2b2f36, line: 0xf8fafc, centre: 0xf8fafc, medianTop: 0x5d7c3a, kerb: 0xcfcabd, pavement: 0xbcb3a3, top: 0.28, lamp: 'single', tees: true };
export const TILE = 180;
/** From how far off a square is drawn, and the cars parked in it (each is a whole model) */
export const SIGHT = 340;
const CARS_TILE = 60;
const CARS_SIGHT = 95;

/** Ground laid flat for the photographs: see street/real/RealQuarter */
export interface GroundLaid {
  road: Rect[];
  walk: Rect[];
  paint: Rect[];
  yard: Rect[];
  /** The paved ground before the fronts */
  fore: Rect[];
  /** The lanes inside the blocks */
  lane: Rect[];
}

/** A bridge that carries a street running north and south over the creek */
export interface BridgeSpec {
  name: string;
  x: number;
  from: number;
  to: number;
  shoreNorth: number;
  shoreSouth: number;
  half: number;
  walk: number;
  /** How far out from the middle the pavement goes before the north shore, and where the line between the lanes is */
  landWalk: number;
  divide: number;
  /** Boards over the road: where, for the traffic on which side (right of it), what they say */
  signs: Array<[number, 1 | -1, string[]]>;
}

const CONCRETE = 0xbdb9b0;
/** A builder that builds nothing: for what a drawing says of walls and cars, without the drawing */
const NO_DRAWING: Builder = new Proxy({} as Builder, { get: () => () => NO_DRAWING });

/** A square of it. What is drawn in it from the start is in `group`; what is heavy is made when somebody comes near (`makes`), and put away again (`made`) */
interface Tile { group: THREE.Group; minX: number; maxX: number; minZ: number; maxZ: number; makes: Array<() => THREE.Object3D[]>; made: THREE.Group | null }
/** Heavy things are made this much before they come into sight, and put away this much after they have gone out of it */
const AHEAD = 45;
const AFTER = 200;

export abstract class Quarter {
  public readonly group = new THREE.Group();
  public readonly obstructions: Array<Obstruction & { pole?: boolean }> = [];
  /** A length of a long road: small enough that all its ground is one draw */
  protected readonly inOnePiece: boolean = false;
  /** What was drawn in code of the ground, which the photographs take the place of */
  public readonly drawnGround: THREE.Object3D[] = [];
  protected readonly tiles: Tile[] = [];
  private readonly carTiles: Tile[] = [];
  private readonly bridges: BridgeSpec[] = [];
  /** The big houses behind their walls: drawn plainly here until the real ones stand there (street/real/RealBlocks) */
  private readonly villaSpots: VillaSpot[] = [];
  private plainHouses = true;

  /** Is it near enough to be drawn at all? */
  protected abstract near(x: number, z: number): boolean;

  public readonly name: string;
  protected readonly roads: readonly GridRoad[];
  protected readonly town: Town;

  protected constructor(name: string, roads: readonly GridRoad[], town: Town) {
    this.name = name;
    this.roads = roads;
    this.town = town;
    this.group.name = name;
  }

  public bodies(): Body[] {
    return this.town.bodies;
  }

  public villas(): VillaSpot[] {
    return this.villaSpots;
  }

  /** The real houses stand: the plain ones are not made any more */
  public housesStand(): void {
    this.plainHouses = false;
    for (const t of this.tiles) if (t.made) this.putAway(t);
  }

  public trees(): Town['trees'] {
    return this.town.trees;
  }

  /** The dropped kerbs before its forecourts */
  public mouths(): Rect[] {
    return this.town.mouths;
  }

  private tileIn(tiles: Tile[], size: number, x: number, z: number): Tile {
    const [i, j] = [Math.floor(x / size), Math.floor(z / size)];
    let tile = tiles.find((t) => t.minX === i * size && t.minZ === j * size);
    if (!tile) {
      tile = { group: new THREE.Group(), minX: i * size, maxX: (i + 1) * size, minZ: j * size, maxZ: (j + 1) * size, makes: [], made: null };
      tiles.push(tile);
      this.group.add(tile.group);
    }
    return tile;
  }

  /** Things that belong to one square of it, drawn when that is near */
  public put(x: number, z: number, ...things: THREE.Object3D[]): void {
    const tile = this.tileIn(this.tiles, TILE, x, z).group;
    tile.add(...things);
    markStillGroup(tile);
  }

  /** Heavy things of one square of it (cars, walls and gardens): made as somebody comes near, put away when they have gone, so the city can be as big as it likes */
  protected later(x: number, z: number, make: () => THREE.Object3D[], cars = false): void {
    (cars ? this.tileIn(this.carTiles, CARS_TILE, x, z) : this.tileIn(this.tiles, TILE, x, z)).makes.push(make);
  }

  private make(t: Tile): void {
    const made = new THREE.Group();
    for (const make of t.makes) made.add(...make());
    // (it wears the photographs, if they are here)
    wearLater(made);
    t.made = made;
    t.group.add(made);
    markStillGroup(t.group);
  }

  private putAway(t: Tile): void {
    t.made!.traverse((o) => {
      const mesh = o as THREE.InstancedMesh;
      // (what stands many times over has its shape in common with the other squares')
      if (mesh.isInstancedMesh || (o as unknown as THREE.BatchedMesh).isBatchedMesh) mesh.dispose();
      else mesh.geometry?.dispose();
    });
    t.group.remove(t.made!);
    t.made = null;
    markStillGroup(t.group);
  }

  public update({ x, z }: { x: number; z: number }): void {
    this.group.visible = this.near(x, z);
    if (!this.group.visible) {
      for (const t of [...this.tiles, ...this.carTiles]) if (t.made) this.putAway(t);
      return;
    }
    const off = (t: Tile) => Math.hypot(Math.max(t.minX - x, 0, x - t.maxX), Math.max(t.minZ - z, 0, z - t.maxZ));
    // One square made a frame, but whatever is right beside them at once
    let spare = 1;
    for (const [tiles, sight] of [[this.tiles, SIGHT], [this.carTiles, CARS_SIGHT]] as const) for (const t of tiles) {
      const away = off(t);
      t.group.visible = away < sight;
      if (!t.makes.length) continue;
      if (!t.made && away < sight + AHEAD && (away < 30 || spare-- > 0)) this.make(t);
      else if (t.made && away > sight + AFTER) this.putAway(t);
    }
  }

  protected solid(owner: string, minX: number, maxX: number, minZ: number, maxZ: number, height: number, structure = false, pole = false): void {
    this.obstructions.push({ owner, minX, maxX, minZ, maxZ, height, structure, ...(pole ? { pole: true } : {}) });
  }

  /** The streets that are drawn as streets (a bridge draws itself) */
  protected drawnRoads(): GridRoad[] {
    return this.roads.filter((r) => !r.drawn);
  }

  /** How high its pavements are, for whoever walks on them */
  protected pave(): void {
    const junctions = junctionsOf(this.roads);
    for (const road of this.drawnRoads()) for (const side of [-1, 1]) for (const [a, c] of between(road, junctions, 0, side)) {
      const r = strip(road, a, c, side * road.halfRoad, side * (road.halfRoad + road.walk));
      addPavement(r.minX, r.maxX, r.minZ, r.maxZ, QUARTER_STYLE.top);
    }
  }

  /** The streets with their lamps, and the paved ground before the fronts. `more`: other tar laid with them */
  protected layStreets(more: Rect[] = []): void {
    const grid = buildGrid(`${this.name} streets`, this.roads, QUARTER_STYLE);
    this.group.add(grid.group);
    this.drawnGround.push(grid.group.children[0]);
    this.obstructions.push(...grid.obstructions.map((o) => ({ ...o, pole: o.height > 5 && o.maxX - o.minX < 0.6 })));
    this.pave();
    const b = new Builder();
    const flat = (hex: number, r: Rect, y: number) => b.ground(hex, r.maxX - r.minX, r.maxZ - r.minZ, (r.minX + r.maxX) / 2, y, (r.minZ + r.maxZ) / 2);
    for (const r of more) flat(QUARTER_STYLE.asphalt, r, 0.011);
    for (const p of this.town.paved) flat(0x8d867b, p, 0.006);
    for (const p of this.town.lanes) flat(0x57534e, p, 0.004);
    const yards = b.build('forecourts');
    this.group.add(yards);
    this.drawnGround.push(yards);
  }

  /** Big houses in their gardens: walls, gates and houses solid from the start, drawn as somebody comes near */
  protected gardens(plots: readonly Plot[], nameOf: (i: number) => string, seed: number): void {
    this.villaSpots.push(...plots.map(villaOn));
    const byTile = new Map<string, number[]>();
    plots.forEach((p, i) => {
      const key = `${Math.floor(p.x / TILE)},${Math.floor(p.z / TILE)}`;
      byTile.set(key, [...(byTile.get(key) ?? []), i]);
      layPlot(NO_DRAWING, p, this.town, (owner, r, height, structure) => this.solid(owner, r.minX, r.maxX, r.minZ, r.maxZ, height, structure), nameOf(i), seededRandom(seed + i));
    });
    for (const list of byTile.values()) this.later(plots[list[0]].x, plots[list[0]].z, () => {
      const b = new Builder();
      for (const i of list) layPlot(b, plots[i], { ...this.town, yards: [], trees: [] }, () => {}, '', seededRandom(seed + i));
      return [b.build('gardens', { kept: true }), ...(this.plainHouses ? standVillas(list.map((i) => villaOn(plots[i]))) : [])];
    });
  }

  /** A street that ends: a row of barriers across it and its pavements, whole and solid */
  protected closeOff(road: GridRoad, at: number, reach = road.halfRoad + road.walk): void {
    const b = new Builder();
    const r = strip(road, at - 0.35, at + 0.35, -reach, reach);
    const along = road.axis === 'z';
    for (let c = -reach + 1, k = 0; c < reach; c += 2, k++) {
      const p = strip(road, at, at, c, c);
      b.box(k % 2 ? 0xf1f5f9 : 0xc2410c, along ? 1.96 : 0.4, 0.9, along ? 0.4 : 1.96, p.minX, 0, p.minZ, { solid: false });
      b.box(0x9a958a, along ? 1.96 : 0.62, 0.22, along ? 0.62 : 1.96, p.minX, 0, p.minZ, { solid: false });
    }
    this.solid(`End of ${road.name}`, r.minX, r.maxX, r.minZ, r.maxZ, 0.95);
    this.put((r.minX + r.maxX) / 2, (r.minZ + r.maxZ) / 2, b.build('street end'));
  }

  /** The buildings (as plain blocks, until the real ones stand there), their yards and the cars in them */
  protected stand(ownerOf: (h: Body) => string = () => `Building in ${this.name}`, plain = true): void {
    const walls: Record<Body['kind'], number[]> = { tenement: [0xe7d3b3, 0xf1e4c8, 0xd9cba9], commercial: [0xe2e8f0, 0xf1f5f9, 0xd6d3d1], tower: [0x9fb6c9, 0x7f97ab, 0xb8c4cf] };
    const byTile = new Map<string, Body[]>();
    for (const h of this.bodies()) {
      this.solid(ownerOf(h), h.minX, h.maxX, h.minZ, h.maxZ, h.height, true);
      const key = `${Math.floor((h.minX + h.maxX) / 2 / TILE)},${Math.floor((h.minZ + h.maxZ) / 2 / TILE)}`;
      byTile.set(key, [...(byTile.get(key) ?? []), h]);
    }
    if (plain) for (const list of byTile.values()) {
      const b = new Builder();
      list.forEach((h, i) => b.body([h], () => b.box(walls[h.kind][i % 3], h.maxX - h.minX, h.height, h.maxZ - h.minZ, (h.minX + h.maxX) / 2, 0, (h.minZ + h.maxZ) / 2, { solid: false })));
      this.put((list[0].minX + list[0].maxX) / 2, (list[0].minZ + list[0].maxZ) / 2, b.build('plain blocks'));
    }
    const cars = new Map<string, Town['yards']>();
    for (const y of this.town.yards) {
      const key = `${Math.floor(y.x / CARS_TILE)},${Math.floor(y.z / CARS_TILE)}`;
      cars.set(key, [...(cars.get(key) ?? []), y]);
      const [w, d] = Math.abs(Math.sin(y.yaw)) > 0.5 ? [2.25, 0.95] : [0.95, 2.25];
      this.solid('Parked car', y.x - w, y.x + w, y.z - d, y.z + d, 1.5);
    }
    let seed = 316;
    for (const list of cars.values()) {
      const mine = seed++;
      this.later(list[0].x, list[0].z, () => [parkedCars(list, mine)].filter((mesh) => mesh !== null), true);
    }
  }

  /** The light of lamps on the ground under them (each over its own patch only, so none is lit twice) */
  protected lightGround(lamps: readonly LampSpot[], radius: number, ground: readonly GroundPatch[]): void {
    const pool = poolMaterial();
    const own = ground.length === lamps.length;
    const lit = own ? lamps.map((l, i) => lampPools([l], radius, [ground[i]], pool)) : [lampPools(lamps, radius, ground, pool)];
    lit.forEach((mesh, i) => {
      if (!mesh) return;
      lightAtNight(mesh, pool, 0.42);
      if (own) this.put(lamps[i].x, lamps[i].z, mesh);
      else this.group.add(mesh);
    });
  }

  /** A bridge over the creek, running north and south: the street carried on to the shore, its deck, piers, parapets, lamps, the names over the road */
  protected raiseBridge(spec: BridgeSpec): void {
    const { x: X, from, to, shoreNorth, shoreSouth, half, landWalk: outer, divide } = spec;
    const OUT = half + spec.walk;
    this.bridges.push(spec);
    const whole = new THREE.Group();
    whole.name = spec.name;
    whole.position.x = X;
    this.group.add(whole);
    const b = new Builder();
    const o = new Builder();
    const len = to - from;
    const mid = (from + to) / 2;
    const top = QUARTER_STYLE.top;
    o.box(QUARTER_STYLE.asphalt, half * 2, 0.012, len, 0, 0, mid);
    for (let z = from + 2; z < to - 2; z += 6) o.ground(0xf8fafc, 0.16, 3, 0, 0.016, z + 1.5);
    for (const side of [-1, 1]) {
      for (let z = from + 4; z < to - 3; z += 10) o.ground(0xf8fafc, 0.14, 4, side * divide, 0.016, z + 2);
      o.ground(0xf8fafc, 0.15, len, side * (half - 0.38), 0.016, mid);
    }
    const drawn = o.build('bridge road');
    whole.add(drawn);
    this.drawnGround.push(drawn);
    const lamps: LampSpot[] = [];
    for (const side of [-1, 1]) {
      const slab = (z0: number, z1: number, edge: number) => {
        b.box(QUARTER_STYLE.pavement, edge - half, top, z1 - z0, (side * (half + edge)) / 2, 0, (z0 + z1) / 2, { solid: false });
        b.box(QUARTER_STYLE.kerb, 0.25, top + 0.02, z1 - z0, side * (half + 0.12), 0, (z0 + z1) / 2, { solid: false });
        const [p, q] = [side * half, side * edge];
        addPavement(X + Math.min(p, q), X + Math.max(p, q), z0, z1, top);
      };
      slab(from, shoreNorth, outer);
      slab(shoreNorth, to, OUT);
      // The parapet: a concrete wall with a rail on it, and the side of the deck under it
      const x = side * (OUT + 0.15);
      b.box(CONCRETE, 0.3, 0.95, shoreSouth - shoreNorth, x, 0, (shoreNorth + shoreSouth) / 2, { solid: false });
      b.cylinder(0x64748b, 0.05, shoreSouth - shoreNorth, x, 1.2 - (shoreSouth - shoreNorth) / 2, (shoreNorth + shoreSouth) / 2, { pitch: Math.PI / 2, sides: 8, solid: false });
      for (let z = shoreNorth + 1; z < shoreSouth; z += 4) b.box(0x64748b, 0.08, 0.3, 0.08, x, 0.94, z, { solid: false });
      b.box(0xa8a398, 0.5, 0.75, shoreSouth - shoreNorth, x + side * 0.1, -0.72, (shoreNorth + shoreSouth) / 2, { solid: false });
      this.solid('Parapet of the bridge', X + x - 0.2, X + x + 0.2, shoreNorth - 0.3, shoreSouth + 0.5, 1.3);
      for (let z = from + 14; z < to - 6; z += 28) {
        const px = side * (half + 0.6);
        b.cylinder(0x6b7280, 0.1, 7.6, px, top, z, { sides: 8, solid: false });
        b.box(0x6b7280, 1.9, 0.1, 0.1, px - side * 0.9, top + 7.5, z, { solid: false });
        b.box(0xfff3c4, 0.6, 0.12, 0.3, px - side * 1.7, top + 7.42, z, { glow: true });
        lamps.push({ x: px - side * 1.7, y: top + 7.35, z });
        this.solid('Lamp on the bridge', X + px - 0.12, X + px + 0.12, z - 0.12, z + 0.12, 7.6, false, true);
      }
    }
    // The piers in the water, a wide foot to each
    for (let z = shoreNorth + 10; z < shoreSouth - 4; z += 19) {
      b.box(0x8f8b82, OUT * 2 - 1, 1.6, 1.7, 0, -2.2, z, { solid: false });
      for (const x of [-7.5, 7.5]) b.box(0x7f7b73, 3.6, 0.5, 4.2, x, -1.25, z, { solid: false });
    }
    b.box(0x8a857b, OUT * 2, 0.35, shoreSouth - shoreNorth, 0, -0.38, (shoreNorth + shoreSouth) / 2, { solid: false });
    // Signs over the road, on a gantry at each end: they stand on the right of the traffic they are for
    for (const [z, right, lines] of spec.signs) {
      const post = right * (Math.max(z < shoreNorth ? outer : OUT, OUT) - 0.6 + (z > shoreSouth ? 2 : 0));
      b.box(0x6b7280, 0.3, 7.6, 0.3, post, 0, z, { solid: false }).box(0x6b7280, Math.abs(post) + 0.2, 0.28, 0.28, post / 2, 7.3, z, { solid: false });
      this.solid('Sign gantry', X + post - 0.2, X + post + 0.2, z - 0.2, z + 0.2, 7.6, false, true);
      const board = signBoard(lines, 8.6, 2.1, '#166534');
      board.position.set(right * Math.min(4.6, half - 3), 6.3, z - right * -0.2);
      board.rotation.y = right < 0 ? Math.PI : 0;
      whole.add(board);
    }
    whole.add(b.build(spec.name), lampHalos(lamps, 3.6, 0xffc98a));
    this.lightGround(lamps.map((l) => ({ ...l, x: l.x + X })), 10.5, [
      { minX: X - half, maxX: X + half, minZ: from, maxZ: to, y: 0.03 },
      ...[-1, 1].map((s) => ({ minX: X + Math.min(s * half, s * OUT), maxX: X + Math.max(s * half, s * OUT), minZ: from, maxZ: to, y: top + 0.045 })),
    ]);
  }


  /** Ground of its own to be laid with the rest (a turning place) */
  protected alsoLaid(_at: (r: Rect) => GroundLaid): void {}

  /** Lays a square of its ground (or all of it) */
  public lay(x: number, z: number, ground: THREE.Object3D): void {
    if (this.inOnePiece) this.group.add(ground);
    else this.put(x, z, ground);
  }

  /** The ground as laid, square by square, for the photographs to be put on */
  public laid(): Map<string, GroundLaid> {
    const out = new Map<string, GroundLaid>();
    const at = (r: Rect): GroundLaid => {
      const key = this.inOnePiece ? 'all' : `${Math.floor((r.minX + r.maxX) / 2 / TILE)},${Math.floor((r.minZ + r.maxZ) / 2 / TILE)}`;
      let it = out.get(key);
      if (!it) out.set(key, (it = { road: [], walk: [], paint: [], yard: [], fore: [], lane: [] }));
      return it;
    };
    const roads = this.roads;
    const junctions = junctionsOf(roads);
    const cut = (a: number, b: number, step: number, each: (p: number, q: number) => void) => {
      for (let u = a; u < b - 0.05; u += step) each(u, Math.min(b, u + step));
    };
    for (const road of roads) {
      const mine = junctions.filter((j) => j.ns === road || j.ew === road);
      // A road along z that ends at one along x goes on to that one's far kerb
      const reach = mine.flatMap((j) => (road.axis === 'z' ? [j.z - j.ew.halfRoad, j.z + j.ew.halfRoad].filter((_, i) => reaches(j.ew, j, i ? 1 : -1) || Math.abs(road[i ? 'to' : 'from'] - j.z) < j.ew.halfRoad) : [j.x]));
      const [lo, hi] = [Math.min(road.from, ...reach), Math.max(road.to, ...reach)];
      // The road along x gives way where one along z crosses it, so no two sheets lie in one place
      const stretches = road.axis === 'z' ? [[lo, hi]] : between(road, junctions);
      for (const [a, b] of stretches) cut(a, b, 6, (p, q) => at(strip(road, p, q, -1, 1)).road.push(strip(road, p, q, -road.halfRoad, road.halfRoad)));
      const paint = (p: number, q: number, c: number, d: number) => at(strip(road, p, q, c, d)).paint.push(strip(road, p, q, c, d));
      for (const [a, b] of between(road, junctions, 6)) {
        if (!road.median) for (let u = a + 3; u < b - 3; u += 6) paint(u, u + 3, -0.08, 0.08);
        for (const side of [-1, 1]) for (let i = 0; i + 1 < road.lanes.length; i++) {
          const mid = side * ((road.lanes[i] + road.lanes[i + 1]) / 2);
          for (let u = a + 4; u < b - 4; u += 10) paint(u, u + 4, mid - 0.07, mid + 0.07);
        }
      }
      for (const side of [-1, 1]) for (const [a, b] of between(road, junctions, 6, side)) {
        cut(...stopShort(road, [a, b], 1), 12, (p, q) => paint(p, q, side * (road.halfRoad - 0.38) - 0.07, side * (road.halfRoad - 0.38) + 0.07));
      }
      if (!road.drawn) for (const side of [-1, 1]) for (const [a, b] of between(road, junctions, 0, side)) {
        cut(a, b, 6, (p, q) => at(strip(road, p, q, -1, 1)).walk.push(strip(road, p, q, side * (road.halfRoad + 0.25), side * (road.halfRoad + road.walk))));
      }
    }
    // Zebras at the junctions, over the roads that come to them
    for (const j of junctions) for (const [road, other] of [[j.ns, j.ew], [j.ew, j.ns]]) {
      if (road.drawn || other.drawn) continue;
      const mid = road.axis === 'z' ? j.z : j.x;
      for (const s of [-1, 1]) {
        const over = mid + s * (other.halfRoad + other.walk / 2);
        if (over < Math.min(road.from, road.to) || over > Math.max(road.from, road.to)) continue;
        for (let c = -road.halfRoad + 0.6; c < road.halfRoad - 0.4; c += 1.2) {
          const r = strip(road, over - other.walk / 2 + 0.3, over + other.walk / 2 - 0.3, c, c + 0.6);
          at(r).paint.push(r);
        }
      }
    }
    for (const p of this.town.paved) at(p).fore.push(p);
    for (const p of this.town.lanes) at(p).lane.push(p);
    // The bridges' own pavements, wider before them on the shore
    for (const s of this.bridges) for (const side of [-1, 1]) for (const [a, b, edge] of [[s.from, s.shoreNorth, s.landWalk], [s.shoreNorth, s.to, s.half + s.walk]]) {
      cut(a, b, 6, (p, q) => {
        const [c, d] = [side * (s.half + 0.25), side * edge];
        const r = { minX: s.x + Math.min(c, d), maxX: s.x + Math.max(c, d), minZ: p, maxZ: q };
        at(r).walk.push(r);
      });
    }
    this.alsoLaid(at);
    return out;
  }
}
