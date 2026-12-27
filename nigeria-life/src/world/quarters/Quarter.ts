import * as THREE from 'three';
import { Builder } from '../kit/ArchKit';
import { markStillGroup } from '../../graphics/StillMatrices';
import { wearLater } from '../street/real/Wear';
import { buildGrid, type GridStyle } from '../../cities/CityGrid';
import type { Obstruction, Rect } from '../plan/CityPlan';
import type { Body } from '../density/CityFabric';
import { addPavement } from '../density/StreetLayout';
import { parkedCars } from '../expressway/Facades';
import { between, junctionsOf, reaches, strip, type GridRoad } from '../plan/GridRoads';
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

/** A square of it. What is drawn in it from the start is in `group`; what is heavy is made when somebody comes near (`makes`), and put away again (`made`) */
interface Tile { group: THREE.Group; minX: number; maxX: number; minZ: number; maxZ: number; makes: Array<() => THREE.Object3D[]>; made: THREE.Group | null }
/** Heavy things are made this much before they come into sight, and put away this much after they have gone out of it */
const AHEAD = 45;
const AFTER = 200;

export abstract class Quarter {
  public readonly group = new THREE.Group();
  public readonly obstructions: Array<Obstruction & { pole?: boolean }> = [];
  /** What was drawn in code of the ground, which the photographs take the place of */
  public readonly drawnGround: THREE.Object3D[] = [];
  protected readonly tiles: Tile[] = [];
  private readonly carTiles: Tile[] = [];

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

  /** The streets with their lamps, and the paved ground before the fronts. `more`: other tar laid with them */
  protected layStreets(more: Rect[] = []): void {
    const roads = this.drawnRoads();
    const grid = buildGrid(`${this.name} streets`, roads, QUARTER_STYLE);
    this.group.add(grid.group);
    this.drawnGround.push(grid.group.children[0]);
    this.obstructions.push(...grid.obstructions.map((o) => ({ ...o, pole: o.height > 5 && o.maxX - o.minX < 0.6 })));
    const junctions = junctionsOf(this.roads);
    for (const road of roads) for (const side of [-1, 1]) for (const [a, c] of between(road, junctions, 0, side)) {
      const r = strip(road, a, c, side * road.halfRoad, side * (road.halfRoad + road.walk));
      addPavement(r.minX, r.maxX, r.minZ, r.maxZ, QUARTER_STYLE.top);
    }
    const b = new Builder();
    const flat = (hex: number, r: Rect, y: number) => b.ground(hex, r.maxX - r.minX, r.maxZ - r.minZ, (r.minX + r.maxX) / 2, y, (r.minZ + r.maxZ) / 2);
    for (const r of more) flat(QUARTER_STYLE.asphalt, r, 0.011);
    for (const p of this.town.paved) flat(0x8d867b, p, 0.006);
    for (const p of this.town.lanes) flat(0x57534e, p, 0.004);
    const yards = b.build('forecourts');
    this.group.add(yards);
    this.drawnGround.push(yards);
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
  protected stand(ownerOf: (h: Body) => string = () => `Building in ${this.name}`): void {
    const walls: Record<Body['kind'], number[]> = { tenement: [0xe7d3b3, 0xf1e4c8, 0xd9cba9], commercial: [0xe2e8f0, 0xf1f5f9, 0xd6d3d1], tower: [0x9fb6c9, 0x7f97ab, 0xb8c4cf] };
    const byTile = new Map<string, Body[]>();
    for (const h of this.bodies()) {
      this.solid(ownerOf(h), h.minX, h.maxX, h.minZ, h.maxZ, h.height, true);
      const key = `${Math.floor((h.minX + h.maxX) / 2 / TILE)},${Math.floor((h.minZ + h.maxZ) / 2 / TILE)}`;
      byTile.set(key, [...(byTile.get(key) ?? []), h]);
    }
    for (const list of byTile.values()) {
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

  /** Ground of its own to be laid with the rest (a bridge's pavements, a turning place) */
  protected alsoLaid(_at: (r: Rect) => GroundLaid, _cut: (a: number, b: number, step: number, each: (p: number, q: number) => void) => void): void {}

  /** The ground as laid, square by square, for the photographs to be put on */
  public laid(): Map<string, GroundLaid> {
    const out = new Map<string, GroundLaid>();
    const at = (r: Rect): GroundLaid => {
      const key = `${Math.floor((r.minX + r.maxX) / 2 / TILE)},${Math.floor((r.minZ + r.maxZ) / 2 / TILE)}`;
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
        cut(a + 1, b - 1, 12, (p, q) => paint(p, q, side * (road.halfRoad - 0.38) - 0.07, side * (road.halfRoad - 0.38) + 0.07));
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
    this.alsoLaid(at, cut);
    return out;
  }
}
