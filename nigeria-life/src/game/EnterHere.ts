import * as THREE from 'three';
import type { InteractiveObject } from '../world/World';
import type { Obstruction, Rect } from '../world/plan/CityPlan';
import { EXPRESS, ROADSIDE, SIDE_PLACES, SIDE_ROADS, SIDE_WALK } from '../world/expressway/layout';

/**
 * Going into places. A place is not only its door on the pavement: it is the whole of its grounds
 * (its car park, its yard, the back of the building). Wherever the player is on them there is a
 * button to go in, and touching the building itself goes straight in, from any side of it.
 */
export interface Ground {
  id: string;
  name: string;
  /** What its button says (now: a place may be shut) */
  readonly label: string;
  rect: Rect;
  /** The buildings on it, to be touched */
  bodies: Obstruction[];
  /** Where to walk to when it is touched from far off */
  door: THREE.Vector3;
  /** Its thing in the street, if it has one (an owned home may not) */
  object: InteractiveObject | null;
  /** The player's own home: preferred over any other place the spot belongs to */
  home: boolean;
  go: () => void;
}

/** A home of the player's here: where it is, and how to go in */
export interface HomeHere {
  id: string;
  name: string;
  /** The plot of a house they built, or where the street door of a flat is */
  rect: Rect | null;
  at: { x: number; z: number };
  go: () => void;
}

export interface EnterHereHost {
  city(): string;
  objects(): InteractiveObject[];
  /** Everything that stands on the ground of this city */
  standing(city: string): Obstruction[];
  /** The player's homes in this city */
  homes(): HomeHere[];
  /** Can this be gone into (or used where it stands, like a petrol station)? What its button says, or null */
  enterLabel(object: InteractiveObject): string | null;
  /** Goes in (or does what is done there), coming out again where the player is standing */
  enter(object: InteractiveObject): void;
}

const away = (r: Rect, x: number, z: number): number => Math.hypot(Math.max(r.minX - x, 0, x - r.maxX), Math.max(r.minZ - z, 0, z - r.maxZ));
const inside = (r: Rect, x: number, z: number): boolean => x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ;
const area = (r: Rect): number => (r.maxX - r.minX) * (r.maxZ - r.minZ);
const grow = (r: Rect, by: number): Rect => ({ minX: r.minX - by, maxX: r.maxX + by, minZ: r.minZ - by, maxZ: r.maxZ + by });
const round = (rects: Rect[]): Rect => rects.reduce((a, b) => ({ minX: Math.min(a.minX, b.minX), maxX: Math.max(a.maxX, b.maxX), minZ: Math.min(a.minZ, b.minZ), maxZ: Math.max(a.maxZ, b.maxZ) }));

/** Touched from further off than this, the player walks there first */
export const TOUCH_FROM = 45;
/** How far past the edge of its grounds a place's button still shows */
const BESIDE = 4.5;

export class EnterHere {
  private readonly host: EnterHereHost;
  private city = '';
  private fixed: Ground[] = [];
  private standingHere: Obstruction[] = [];
  private objectsThen = -1;
  private homesThen = '';
  private homes: Ground[] = [];

  constructor(host: EnterHereHost) {
    this.host = host;
  }

  /** The grounds of every place in this city (worked out once, again when a place or a home comes or goes) */
  private grounds(): Ground[] {
    const city = this.host.city();
    const objects = this.host.objects();
    if (city !== this.city || Math.abs(objects.length - this.objectsThen) > 0) {
      if (city !== this.city) this.standingHere = this.host.standing(city).filter((o) => o.structure && o.height >= 2.3);
      this.city = city;
      this.objectsThen = objects.length;
      this.fixed = this.survey(objects);
    }
    const homes = this.host.homes();
    const key = homes.map((h) => `${h.id}@${h.at.x.toFixed(0)},${h.at.z.toFixed(0)}`).join('|');
    if (key !== this.homesThen) {
      this.homesThen = key;
      // A house newly built on a plot stands there now
      this.standingHere = this.host.standing(city).filter((o) => o.structure && o.height >= 2.3);
      this.homes = homes.map((h) => this.homeGround(h));
    }
    return this.homes.length ? [...this.homes, ...this.fixed] : this.fixed;
  }

  private survey(objects: InteractiveObject[]): Ground[] {
    const out: Ground[] = [];
    const front = EXPRESS.half + EXPRESS.walk;
    for (const object of objects) {
      if (object.moving || object.interactionPoint.y > 1.5) continue;
      if (!this.host.enterLabel(object)) continue;
      const { host } = this;
      const door = object.interactionPoint;
      const make = (rect: Rect, bodies: Obstruction[]) => out.push({ id: object.id, name: object.name, get label() { return host.enterLabel(object) ?? ''; }, rect, bodies, door, object, home: false, go: () => this.host.enter(object) });
      const key = object.id.startsWith('roadside-') ? object.id.slice('roadside-'.length) : '';
      const place = this.city === 'lagos' ? ROADSIDE.find((p) => p.id === key) : undefined;
      if (place) {
        const x0 = place.side * front;
        const x1 = place.side * (front + place.depth);
        const rect = { minX: Math.min(x0, x1), maxX: Math.max(x0, x1), minZ: place.z - place.length / 2, maxZ: place.z + place.length / 2 };
        // (its own buildings; a compound's walls are not the building)
        make(rect, this.standingHere.filter((o) => o.owner === key && o.height >= 2.8 && Math.min(o.maxX - o.minX, o.maxZ - o.minZ) > 1.6));
        continue;
      }
      const side = this.city === 'lagos' ? SIDE_PLACES.find((p) => p.id === key) : undefined;
      const road = side && SIDE_ROADS.find((r) => r.id === side.road);
      if (side && road) {
        const x = road.side * (front + side.at);
        const face = road.z + side.side * (road.half + SIDE_WALK);
        const back = face + side.side * side.depth;
        const rect = { minX: x - side.length / 2, maxX: x + side.length / 2, minZ: Math.min(face, back), maxZ: Math.max(face, back) };
        make(rect, this.standingHere.filter((o) => inside(grow(rect, 1), (o.minX + o.maxX) / 2, (o.minZ + o.maxZ) / 2)));
        continue;
      }
      const bodies = this.bodyBehind(door.x, door.z, object.name);
      make(bodies.length ? grow(round(bodies), 1) : { minX: door.x - 3, maxX: door.x + 3, minZ: door.z - 3, maxZ: door.z + 3 }, bodies);
    }
    return out;
  }

  /** The building a door is the door of: the one that has its name, else the nearest one it stands against */
  private bodyBehind(x: number, z: number, name?: string, reach = 9): Obstruction[] {
    const own = name ? this.standingHere.filter((o) => o.owner === name && away(o, x, z) < 40) : [];
    if (own.length) return own;
    let best: Obstruction | null = null;
    let bestAway = reach;
    for (const o of this.standingHere) {
      if (o.maxX - o.minX > 160 || o.maxZ - o.minZ > 160) continue;
      const d = away(o, x, z);
      if (d < bestAway) {
        best = o;
        bestAway = d;
      }
    }
    return best ? [best] : [];
  }

  private homeGround(h: HomeHere): Ground {
    const bodies = h.rect
      ? this.standingHere.filter((o) => inside(grow(h.rect!, 0.5), (o.minX + o.maxX) / 2, (o.minZ + o.maxZ) / 2))
      : this.bodyBehind(h.at.x, h.at.z, undefined, 4);
    const rect = h.rect ?? (bodies.length ? grow(round([...bodies, { minX: h.at.x, maxX: h.at.x, minZ: h.at.z, maxZ: h.at.z }]), 1) : { minX: h.at.x - 5, maxX: h.at.x + 5, minZ: h.at.z - 5, maxZ: h.at.z + 5 });
    return { id: `home:${h.id}`, name: h.name, label: `Go home · ${h.name}`, rect, bodies, door: new THREE.Vector3(h.at.x, 0, h.at.z), object: null, home: true, go: h.go };
  }

  /** The place whose grounds this spot is on (or right beside): what can be gone into from here */
  public at(x: number, z: number): Ground | null {
    let best: Ground | null = null;
    let score = Infinity;
    for (const g of this.grounds()) {
      const d = away(g.rect, x, z);
      if (d > BESIDE) continue;
      // On its grounds before beside them; a home before anything; the door one stands at before the next one along
      const own = g.home && d <= 1 && area(g.rect) > 120 ? -1000 : 0;
      const s = own + (d > 0 ? 100 + d * 20 : Math.min(60, area(g.rect) / 400)) + Math.hypot(g.door.x - x, g.door.z - z) * 0.2;
      if (s < score) {
        score = s;
        best = g;
      }
    }
    return best;
  }

  /** The ground a thing in the street is the door of */
  public of(object: InteractiveObject): Ground | null {
    const list = this.grounds();
    return list.find((g) => g.object === object) ?? null;
  }

  private readonly box = new THREE.Box3();
  private readonly point = new THREE.Vector3();

  /** The place whose building a ray from the eye meets first, and how far off */
  public touched(ray: THREE.Ray, reach = 400): { ground: Ground; distance: number; point: THREE.Vector3 } | null {
    let best: Ground | null = null;
    let nearest = reach;
    const at = new THREE.Vector3();
    for (const g of this.grounds()) {
      for (const o of g.bodies) {
        this.box.min.set(o.minX, 0, o.minZ);
        this.box.max.set(o.maxX, o.height, o.maxZ);
        if (!ray.intersectBox(this.box, this.point)) continue;
        const d = this.point.distanceTo(ray.origin);
        // (a home drawn over the same building as another place keeps it)
        if (d < nearest - 0.01 || (g.home && d < nearest + 0.5 && !best?.home)) {
          nearest = d;
          best = g;
          at.copy(this.point);
        }
      }
    }
    if (!best) return null;
    // Another building in front of it, one with no way in, is what was touched
    for (const o of this.standingHere) {
      this.box.min.set(o.minX, 0, o.minZ);
      this.box.max.set(o.maxX, o.height, o.maxZ);
      if (o.height < 2.8 || best.bodies.includes(o) || this.box.containsPoint(ray.origin)) continue;
      if (ray.intersectBox(this.box, this.point) && this.point.distanceTo(ray.origin) < nearest - 0.6) return null;
    }
    return { ground: best, distance: nearest, point: at };
  }

  /** How far the player is from a place's grounds */
  public distance(g: Ground, x: number, z: number): number {
    return Math.min(away(g.rect, x, z), Math.hypot(g.door.x - x, g.door.z - z));
  }
}
