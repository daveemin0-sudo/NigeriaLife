import type { Obstruction } from './CityPlan';
import { MIN_SOLID_HEIGHT } from './CollisionSpace';

/** What stands on the ground, and whether it is a street lamp (thin, but walked round) */
export type Standing = Obstruction & { pole?: boolean };

/**
 * What cannot be walked or driven through in a city: the bodies of its buildings, walls and
 * fences, as rectangles on the ground. It is made from the same list the city plan is checked
 * against, so what the plan says is standing somewhere is what stops someone walking there.
 *
 * Something only stops a person who is coming at it from outside. Anyone who is already
 * inside one (set down there by a journey, or walked in through a door by the game itself)
 * can always walk out.
 */

export interface Solid {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  /** A building or wall: tall and broad enough to hide a car behind it (not a lamp, a bin or a stall) */
  wall?: boolean;
}

/** A wall is at least this tall and this long */
const WALL_HEIGHT = 3;
const WALL_SIZE = 1.5;

const CELL = 8;

/** Thin footprints below this are stepped past, except poles */
const MIN_SOLID_SIZE = 0.20;
/** A street lamp stops a person as if it were this wide */
const POLE_HALF = 0.13;

export class Solids {
  private readonly cells = new Map<string, Solid[]>();
  private counted = 0;
  private readonly list: Solid[] = [];
  /** How many there are */
  public get count(): number {
    return this.counted;
  }
  /** Every one of them, for whoever needs to lay them out (the way-finder) */
  public get all(): ReadonlyArray<Readonly<Solid>> {
    return this.list;
  }

  constructor(obstructions: Standing[]) {
    this.add(obstructions);
  }

  /**
   * Adds what has been put up since: a stretch of the expressway is built as the player nears it, after the
   * city's solids were first gathered, and its parapets, barrier and buildings must stop a car all the same.
   */
  public add(obstructions: Standing[]): Solid[] {
    const from = this.list.length;
    for (const thing of obstructions) {
      // Kerb edges and ground stripes < 0.65m are stepped over; real physical props & structures block movement
      if (thing.height < MIN_SOLID_HEIGHT) continue;
      const width = thing.maxX - thing.minX;
      const depth = thing.maxZ - thing.minZ;
      let solid: Solid = { minX: thing.minX, maxX: thing.maxX, minZ: thing.minZ, maxZ: thing.maxZ, wall: !thing.pole && thing.height >= WALL_HEIGHT && Math.max(width, depth) >= WALL_SIZE };
      if (Math.max(width, depth) < MIN_SOLID_SIZE) {
        // Something thin is stepped past, except a street lamp: that is walked round
        if (!thing.pole) continue;
        const x = (thing.minX + thing.maxX) / 2;
        const z = (thing.minZ + thing.maxZ) / 2;
        solid = { minX: x - POLE_HALF, maxX: x + POLE_HALF, minZ: z - POLE_HALF, maxZ: z + POLE_HALF };
      }
      this.counted += 1;
      this.list.push(solid);
      for (let cx = Math.floor(solid.minX / CELL); cx <= Math.floor(solid.maxX / CELL); cx++) {
        for (let cz = Math.floor(solid.minZ / CELL); cz <= Math.floor(solid.maxZ / CELL); cz++) {
          const key = `${cx},${cz}`;
          const list = this.cells.get(key);
          if (list) list.push(solid);
          else this.cells.set(key, [solid]);
        }
      }
    }
    return this.list.slice(from);
  }

  /** Takes away again what an `add` put in (a length of road put away behind the player) */
  public take(gone: readonly Solid[]): void {
    const set = new Set(gone);
    for (const solid of set) {
      for (let cx = Math.floor(solid.minX / CELL); cx <= Math.floor(solid.maxX / CELL); cx++) {
        for (let cz = Math.floor(solid.minZ / CELL); cz <= Math.floor(solid.maxZ / CELL); cz++) {
          const key = `${cx},${cz}`;
          const left = this.cells.get(key)?.filter((s) => !set.has(s)) ?? [];
          if (left.length) this.cells.set(key, left);
          else this.cells.delete(key);
        }
      }
    }
    const left = this.list.filter((s) => !set.has(s));
    this.counted -= this.list.length - left.length;
    this.list.splice(0, this.list.length, ...left);
  }

  /** Everything solid that a circle at this point touches. */
  private touching(x: number, z: number, radius: number, into: Solid[]): Solid[] {
    into.length = 0;
    for (let cx = Math.floor((x - radius) / CELL); cx <= Math.floor((x + radius) / CELL); cx++) {
      for (let cz = Math.floor((z - radius) / CELL); cz <= Math.floor((z + radius) / CELL); cz++) {
        const list = this.cells.get(`${cx},${cz}`);
        if (!list) continue;
        for (const solid of list) {
          if (x + radius > solid.minX && x - radius < solid.maxX && z + radius > solid.minZ && z - radius < solid.maxZ && !into.includes(solid)) into.push(solid);
        }
      }
    }
    return into;
  }

  private readonly now: Solid[] = [];

  /** Is there something solid at this point? */
  public at(x: number, z: number, radius = 0): boolean {
    return this.touching(x, z, radius, this.now).length > 0;
  }

  /** Is a street prop here (stall, bench, pole) — not a building wall? */
  public propAt(x: number, z: number, radius = 0): boolean {
    return this.touching(x, z, radius, this.now).some((solid) => !solid.wall);
  }

  /** Is a building or wall here (not a lamp post, a bin or a stall)? What a camera behind a car must keep in front of */
  public wallAt(x: number, z: number, radius = 0): boolean {
    return this.touching(x, z, radius, this.now).some((solid) => solid.wall);
  }

  private blocked(fromX: number, fromZ: number, toX: number, toZ: number, radius: number, propsOnly = false): boolean {
    /** How far into a solid (grown by the mover's half-width) a point is. Nothing or less means clear of it. */
    const into = (solid: Solid, x: number, z: number) => Math.min(x + radius - solid.minX, solid.maxX - (x - radius), z + radius - solid.minZ, solid.maxZ - (z - radius));
    // Standing inside something already (set down there, or walked in through its door): free to walk
    // out, through whatever else the same building is made of, until they are in the open again
    const here = this.touching(fromX, fromZ, 0, this.now);
    if (here.length > 0 && (!propsOnly || here.some((s) => !s.wall))) return false;
    for (const solid of this.touching(toX, toZ, radius, this.now)) {
      if (propsOnly && solid.wall) continue;
      // Brushing against it is allowed; going further into it is not
      if (into(solid, toX, toZ) > Math.max(0, into(solid, fromX, fromZ)) + 1e-4) return true;
    }
    return false;
  }

  /**
   * Where a step from one point toward another ends: all the way if nothing is in the way,
   * along the wall if the wall can be slid along, or not at all. `radius` is half the width
   * of whoever is moving. Pass `out` to reuse a scratch object (no per-call allocation).
   * `propsOnly` skips building walls so pavement-network walkers can still reach doors.
   */
  public step(
    fromX: number,
    fromZ: number,
    toX: number,
    toZ: number,
    radius: number,
    out?: { x: number; z: number; stopped: boolean },
    propsOnly = false,
  ): { x: number; z: number; stopped: boolean } {
    const result = out ?? { x: 0, z: 0, stopped: false };
    if (!this.blocked(fromX, fromZ, toX, toZ, radius, propsOnly)) {
      result.x = toX;
      result.z = toZ;
      result.stopped = false;
      return result;
    }
    if (toX !== fromX && !this.blocked(fromX, fromZ, toX, fromZ, radius, propsOnly)) {
      result.x = toX;
      result.z = fromZ;
      result.stopped = false;
      return result;
    }
    if (toZ !== fromZ && !this.blocked(fromX, fromZ, fromX, toZ, radius, propsOnly)) {
      result.x = fromX;
      result.z = toZ;
      result.stopped = false;
      return result;
    }
    result.x = fromX;
    result.z = fromZ;
    result.stopped = true;
    return result;
  }
}
