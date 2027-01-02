import type { Rect, Zone } from './plan/CityPlan';
import { streetLabel } from './Streets';
import { EXPRESS } from './expressway/layout';

/**
 * A number for every door of a city, worked out from its road plan: nothing is listed or kept for each
 * building, so it costs the same for 35 km of road as for one street, and a building that is drawn only
 * when the player comes to it has its number already.
 *
 * Numbers run out from the middle of the city, odd down one side of a street and even down the other,
 * one to every eight metres. The plots that can be bought have had numbers of their own from the start
 * ("12 Kakawa Street"): those stand, and their neighbours are 12A, 12B, as an infill house is numbered.
 */

export interface Spot { x: number; z: number }
export interface Numbered extends Spot { label: string; street: string }
/** A door whose number is already given: a plot, or a house on Banana Island */
export interface Given extends Spot { name: string; rect?: Rect }

const STEP = 8;
/** How many neighbours on a street take a plot's number with a letter; past them the numbers simply go on */
const LETTERS = 8;
/** How far back from the kerb a building still belongs to the street */
const REACH = 42;

interface Stretch extends Rect {
  street: string;
  axis: 'x' | 'z';
  fixed: number;
  half: number;
  /** Where its numbers begin, which way they run, how long it is, and how many metres of the street come before it */
  start: number;
  dir: 1 | -1;
  long: number;
  before: number;
}

const away = (r: Rect, x: number, z: number) => Math.hypot(Math.max(r.minX - x, 0, x - r.maxX), Math.max(r.minZ - z, 0, z - r.maxZ));
const inside = (r: Rect, x: number, z: number) => x > r.minX && x < r.maxX && z > r.minZ && z < r.maxZ;

export class HouseNumbers {
  private readonly streets = new Map<string, Stretch[]>();
  private readonly all: Stretch[] = [];
  /** Every street by name, those without numbers too */
  private readonly named = new Map<string, Stretch[]>();
  private readonly lanes: Zone[];
  /** Streets with plots on them: each place for a door there, and what it is called */
  private readonly doors = new Map<string, Numbered[]>();
  private readonly given: Array<Given & { street: string }>;

  constructor(roads: readonly Zone[], given: readonly Given[]) {
    this.lanes = roads.filter((r) => r.kind === 'carriageway');
    this.given = given.map((g) => ({ ...g, street: g.name.replace(/^\d+\w?\s+/, '') }));
    for (const r of this.lanes) {
      const pieces: Array<[number, number]> = r.id === 'express:road'
        ? [[EXPRESS.lagoonTo, r.maxZ], [EXPRESS.lagoonFrom, EXPRESS.lagoonTo], [EXPRESS.ikeja, EXPRESS.lagoonFrom], [r.minZ, EXPRESS.ikeja]]
        : [r.axis === 'z' ? [r.minZ, r.maxZ] : [r.minX, r.maxX]];
      for (const [from, to] of pieces) {
        const alongZ = r.axis === 'z';
        const near = Math.abs(from) <= Math.abs(to);
        const s: Stretch = {
          street: streetLabel(r, (from + to) / 2), axis: r.axis,
          minX: alongZ ? r.minX : from, maxX: alongZ ? r.maxX : to, minZ: alongZ ? from : r.minZ, maxZ: alongZ ? to : r.maxZ,
          fixed: alongZ ? (r.minX + r.maxX) / 2 : (r.minZ + r.maxZ) / 2, half: (alongZ ? r.maxX - r.minX : r.maxZ - r.minZ) / 2,
          start: near ? from : to, dir: near ? 1 : -1, long: to - from, before: 0,
        };
        this.named.set(s.street, [...(this.named.get(s.street) ?? []), s]);
        // (the houses of Banana Island's closes have their own numbers; nobody lives on a bridge)
        if (r.id.startsWith('estate:') || /Bridge$/.test(s.street)) continue;
        this.all.push(s);
        this.streets.set(s.street, [...(this.streets.get(s.street) ?? []), s]);
      }
    }
    for (const [street, list] of this.streets) {
      const first = (s: Stretch) => (s.axis === 'z' ? Math.hypot(s.fixed, s.start) : Math.hypot(s.start, s.fixed));
      list.sort((a, b) => first(a) - first(b));
      let metres = 0;
      for (const s of list) {
        s.before = metres;
        // (each stretch begins on a whole number of doors)
        metres += Math.ceil(s.long / STEP) * STEP;
      }
      if (this.given.some((g) => g.street === street)) this.doors.set(street, this.lettered(street, list));
    }
  }

  /** The doors of a street that has plots on it, each called after the plot nearest it */
  private lettered(street: string, list: Stretch[]): Numbered[] {
    const plots = this.given.filter((g) => g.street === street);
    const doors: Array<Numbered & { plot: number; far: number }> = [];
    for (const s of list) for (let k = 0; k < Math.ceil(s.long / STEP); k++) for (const side of [-1, 1]) {
      const p = this.kerb(s, (k + 0.5) * STEP, side);
      // (where the plot itself is, the door is the plot's)
      if (plots.some((g) => g.rect && Math.sign((s.axis === 'z' ? g.x : g.z) - s.fixed) === side && this.along(s, g.rect, p))) continue;
      const far = plots.map((g) => Math.hypot(g.x - p.x, g.z - p.z));
      const plot = far.indexOf(Math.min(...far));
      doors.push({ ...p, street, label: '', plot, far: far[plot] });
    }
    const taken = new Map<number, number>();
    const rest: typeof doors = [];
    for (const d of [...doors].sort((a, b) => a.far - b.far)) {
      const n = taken.get(d.plot) ?? 0;
      taken.set(d.plot, n + 1);
      if (n < LETTERS) d.label = `${parseInt(plots[d.plot].name, 10)}${String.fromCharCode(65 + n)} ${street}`;
      else rest.push(d);
    }
    let next = Math.max(...plots.map((g) => parseInt(g.name, 10))) + 1;
    for (const d of doors) if (rest.includes(d)) d.label = `${next++} ${street}`;
    return [...plots.map((g) => ({ x: g.x, z: g.z, street, label: g.name })), ...doors];
  }

  private along(s: Stretch, r: Rect, p: Spot): boolean {
    return s.axis === 'z' ? p.z > r.minZ - 1 && p.z < r.maxZ + 1 : p.x > r.minX - 1 && p.x < r.maxX + 1;
  }

  /** A spot on the pavement, so many metres along a stretch, clear of any street that crosses there */
  private kerb(s: Stretch, metres: number, side: number): Spot {
    const at = (m: number): Spot => {
      const u = s.start + s.dir * Math.max(0.5, Math.min(s.long - 0.5, m));
      const v = s.fixed + side * (s.half + 1.6);
      return s.axis === 'z' ? { x: v, z: u } : { x: u, z: v };
    };
    for (const by of [0, 5, -5, 10, -10, 16, -16]) {
      const p = at(metres + by);
      if (!this.lanes.some((r) => inside(r, p.x, p.z))) return p;
    }
    return at(metres);
  }

  /** Every street, and a spot half way along it */
  public names(): Array<Spot & { name: string }> {
    return [...this.named].map(([name, list]) => {
      const middle = list.reduce((sum, s) => sum + s.long, 0) / 2;
      let gone = 0;
      const s = list.find((one) => (gone += one.long) >= middle) ?? list[0];
      const u = s.start + s.dir * (s.long - (gone - middle));
      return { name, ...(s.axis === 'z' ? { x: s.fixed, z: u } : { x: u, z: s.fixed }) };
    });
  }

  /** The last number on a street, or 0 if it has none to go by */
  public last(street: string): number {
    const list = this.streets.get(street);
    if (!list || this.doors.has(street)) return 0;
    const s = list[list.length - 1];
    return (s.before / STEP + Math.ceil(s.long / STEP)) * 2;
  }

  /** The door with this number ("12", "12B") on a street */
  public find(number: string, street: string): Numbered | null {
    const label = `${number.toUpperCase()} ${street}`;
    const given = this.given.find((g) => g.name === label);
    if (given) return { x: given.x, z: given.z, street, label };
    const doors = this.doors.get(street);
    if (doors) return doors.find((d) => d.label === label) ?? null;
    const n = Number(number);
    if (!Number.isInteger(n) || n < 1 || n > this.last(street)) return null;
    const door = Math.ceil(n / 2) - 1;
    const s = this.streets.get(street)!.find((one) => door * STEP < one.before + Math.ceil(one.long / STEP) * STEP)!;
    return { ...this.kerb(s, (door + 0.5) * STEP - s.before, n % 2 ? -1 : 1), street, label };
  }

  /** The address of a spot: the door it stands at, or null away from every street */
  public at(x: number, z: number): Numbered | null {
    // On a plot, or at the gate of a house that has its number
    const own = this.given.find((g) => g.rect && inside(g.rect, x, z));
    if (own) return { x: own.x, z: own.z, street: own.street, label: own.name };
    let best: Stretch | null = null;
    let least = REACH;
    for (const s of this.all) {
      const d = away(s, x, z);
      if (d < least) [best, least] = [s, d];
    }
    // (a house of the estate, where it is nearer than any street with numbers)
    let house: (typeof this.given)[number] | null = null;
    for (const g of this.given) if (!g.rect) {
      const d = Math.hypot(g.x - x, g.z - z);
      if (d < 24 && d < least + 6 && (!house || d < Math.hypot(house.x - x, house.z - z))) house = g;
    }
    if (house) return { x: house.x, z: house.z, street: house.street, label: house.name };
    if (!best) return null;
    const side = (best.axis === 'z' ? x : z) < best.fixed ? -1 : 1;
    const metres = Math.max(0, Math.min(best.long - 0.01, ((best.axis === 'z' ? z : x) - best.start) * best.dir));
    const doors = this.doors.get(best.street);
    if (doors) {
      const p = this.kerb(best, metres, side);
      return doors.reduce((a, b) => (Math.hypot(a.x - p.x, a.z - p.z) <= Math.hypot(b.x - p.x, b.z - p.z) ? a : b));
    }
    const door = Math.floor((best.before + metres) / STEP);
    const n = door * 2 + (side < 0 ? 1 : 2);
    return this.find(String(n), best.street);
  }
}
