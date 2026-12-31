import * as THREE from 'three';
import { AutoDrive, type AutoHooks } from '../world/AutoDrive';
import type { CarBody } from '../world/Bodies';
import { driveRoute } from '../world/RouteGuide';
import { handlingOf, nextSpeed, turnWheelTo, wheelAngle, yawRate, type HandlingKind } from '../world/VehicleHandling';

/**
 * A paid ride along the city's own streets: whoever drives keeps to their lane, stops at the lights and behind the
 * others, as the auto drive does. A long way is seen at both its ends: away from where it was booked, then, past a
 * short dark, up to the door.
 */

const CAR = { maxSpeed: 30, reverseSpeed: 6, acceleration: 18, braking: 20, friction: 2.1, turnSpeed: 3 };
/** How much of the way is seen at each end, metres */
const LEAVING = 90;
const COMING = 75;
/** The longest either end may take, seconds */
const PATIENCE = 14;
/** Held up in one place this long, the wait is skipped, seconds */
const HELD = 5;
const FADE = 0.35;

export interface CityRideHooks extends AutoHooks {
  /** The one riding is where the vehicle is: the street round it is kept up, and the traffic minds it */
  carry(at: THREE.Vector3, yaw: number, size: { w: number; l: number }): void;
  /** The traffic in that lane opens up round this place, `half` metres to either side */
  makeRoom(x: number, z: number, yaw: number, half: number): void;
  /** The ground's height there */
  ground(x: number, z: number, y: number): number;
}

const lengthOf = (way: readonly THREE.Vector3[]): number => way.reduce((sum, p, i) => (i ? sum + p.distanceTo(way[i - 1]) : 0), 0);

/** The way from `metres` along it */
function from(way: readonly THREE.Vector3[], metres: number): THREE.Vector3[] {
  let left = metres;
  for (let i = 1; i < way.length; i++) {
    const len = way[i].distanceTo(way[i - 1]);
    if (left < len) return [way[i - 1].clone().lerp(way[i], left / len), ...way.slice(i).map((p) => p.clone())];
    left -= len;
  }
  return way.slice(-2).map((p) => p.clone());
}

export class CityRide {
  public readonly at = new THREE.Vector3();
  public yaw = 0;
  public speed = 0;
  /** The wheel, -1 (right) to 1 (left) */
  public wheel = 0;
  /** How dark the cut between the two ends is, 0 to 1 */
  public dark = 0;
  public done = false;
  private auto: AutoDrive;
  private clock = 0;
  private gone = 0;
  private held = 0;
  private readonly hooks: CityRideHooks;
  private readonly near: CarBody[] = [];
  private readonly kind: HandlingKind;
  private readonly size: { w: number; l: number };
  /** Up to the door, after the cut; null once on it (or where the whole way is short enough to be seen) */
  private last: THREE.Vector3[] | null;

  private constructor(hooks: CityRideHooks, first: THREE.Vector3[], last: THREE.Vector3[] | null, kind: HandlingKind, size: { w: number; l: number }) {
    this.hooks = hooks;
    this.kind = kind;
    this.size = size;
    this.last = last;
    this.auto = new AutoDrive(hooks);
    this.setOut(first);
  }

  /** Null where no road of the city joins the two places */
  public static plan(hooks: CityRideHooks, a: { x: number; z: number }, b: { x: number; z: number }, kind: HandlingKind, size: { w: number; l: number }): CityRide | null {
    const roads = hooks.roads();
    // (a gate that no road reaches, as the port's: along the main road, to where it is nearest)
    const way = roads && (driveRoute(roads, a, b) ?? driveRoute(roads, a, { x: 0, z: b.z }));
    if (!way || way.length < 2) return null;
    // It was waved down from the pavement, on the side it is going: it does not begin by crossing the road
    if (way.length > 2 && way[0].distanceTo(way[1]) < 16) way.shift();
    const [start, end] = [way[0], way[way.length - 1]];
    const road = hooks.divided?.();
    const across = (p: THREE.Vector3) => !!road && Math.abs(p.x) <= road.half && p.z > road.from && p.z < road.to;
    // Next door: it is seen coming down the road to there, from as far back as the road runs
    if (lengthOf(way) < 40) {
      const end = way[way.length - 1];
      const ahead = lengthOf(way) > 3 ? end.clone().sub(way[0]).setY(0).normalize() : new THREE.Vector3(0, 0, b.x < end.x ? 1 : -1);
      const back = [COMING, 50, 30, 15].map((m) => end.clone().addScaledVector(ahead, -m)).find((p) => hooks.onRoad?.(p.x, p.z) ?? true);
      if (back) return new CityRide(hooks, [back, end, new THREE.Vector3(b.x, 0, b.z)], null, kind, size);
    }
    // On the right of a road that cannot be crossed: it leaves the way its own side runs, and comes to the door on the door's side
    const runs = (x: number) => (x < 0 ? 1 : -1);
    const door = new THREE.Vector3(b.x, 0, b.z);
    if (!across(start) && !across(end) && lengthOf(way) < LEAVING + COMING + 40) return new CityRide(hooks, [...way, door], null, kind, size);
    const first = across(start) ? [start, new THREE.Vector3(0, 0, start.z + runs(a.x) * (LEAVING + 80)), door] : [...way, door];
    const last = across(end) ? [new THREE.Vector3(0, 0, end.z - runs(b.x) * COMING), end, door] : [...from(way, Math.max(0, lengthOf(way) - COMING)), door];
    return new CityRide(hooks, first, last, kind, size);
  }

  /** Put on the road at the start of a way, in the lane for it, already rolling */
  private setOut(way: THREE.Vector3[]): void {
    const next = way.find((p) => p.distanceTo(way[0]) > 1) ?? way[way.length - 1];
    this.yaw = Math.atan2(next.x - way[0].x, next.z - way[0].z);
    // (which side of the middle it is on tells the auto drive which way that side runs)
    this.at.set(way[0].x - Math.cos(this.yaw) * 5, 0, way[0].z + Math.sin(this.yaw) * 5);
    this.auto = new AutoDrive(this.hooks);
    this.auto.take(way, this.at);
    if (this.auto.start) this.at.copy(this.auto.start);
    this.findRoom();
    this.speed = 5;
    this.wheel = this.clock = this.gone = this.held = 0;
  }

  /** Never put on top of another vehicle, or right behind one: a little back or on along the lane, where there is room */
  private findRoom(): void {
    const [sin, cos] = [Math.sin(this.yaw), Math.cos(this.yaw)];
    const free = (off: number): boolean => {
      const [x, z] = [this.at.x + sin * off, this.at.z + cos * off];
      this.near.length = 0;
      this.hooks.bodies(x, z, 16, this.near);
      return !this.near.some((b) => {
        const [dx, dz] = [b.x - x, b.z - z];
        const along = dx * sin + dz * cos;
        const reach = this.size.l / 2 + Math.max(b.halfLength, b.halfWidth);
        return Math.abs(dx * cos - dz * sin) < this.size.w / 2 + Math.max(b.halfWidth, Math.abs(Math.sin(b.yaw - this.yaw)) * b.halfLength) + 0.3 && along > -reach - 1 && along < reach + 4;
      });
    };
    const off = [0, -3, 3, -6, 6, -9, 9, -12, 12, -15, 15, -18, 18, 21, 24, 27, 30].find((o) => (o === 0 || this.hooks.onRoad(this.at.x + sin * o, this.at.z + cos * o)) && free(o));
    // Bumper to bumper all along: those behind it are held a length back
    if (off === undefined) this.hooks.makeRoom(this.at.x, this.at.z, this.yaw, this.size.l / 2 + 1.5);
    if (!off) return;
    this.at.x += sin * off;
    this.at.z += cos * off;
  }

  /** Is another vehicle between the ride and somebody `metres` out on its kerb side, or right where they are? */
  public hiddenFrom(metres: number): boolean {
    const [sin, cos] = [Math.sin(this.yaw), Math.cos(this.yaw)];
    this.near.length = 0;
    this.hooks.bodies(this.at.x, this.at.z, metres + 3, this.near);
    return this.near.some((b) => {
      const [dx, dz] = [b.x - this.at.x, b.z - this.at.z];
      // (across is to its right: the kerb's side)
      const across = -(dx * cos - dz * sin);
      return across > this.size.w / 2 && across < metres + b.halfWidth + 0.3 && Math.abs(dx * sin + dz * cos) < b.halfLength + this.size.l / 2 - 0.4;
    });
  }

  public step(delta: number): void {
    // Two shorter steps on a long frame, as the driven car takes
    const steps = Math.min(4, Math.max(1, Math.ceil(delta / 0.05)));
    for (let i = 0; i < steps && !this.done; i++) this.drive(delta / steps);
    this.at.y = this.hooks.ground(this.at.x, this.at.z, this.at.y);
    this.hooks.carry(this.at, this.yaw, this.size);
  }

  private drive(delta: number): void {
    this.clock += delta;
    const p = this.auto.step(delta, this.at, this.yaw, this.speed, this.size.l / 2, CAR.maxSpeed);
    this.speed = nextSpeed(this.speed, delta, { gas: p?.gas ?? false, brake: p ? p.brake && this.speed > 0.2 : this.speed > 0.2 }, CAR);
    if (this.speed < 0) this.speed = 0;
    this.wheel = turnWheelTo(this.wheel, p?.wheel ?? 0, this.speed, delta);
    this.yaw += yawRate(this.kind, wheelAngle(this.wheel, this.speed, handlingOf(CAR.turnSpeed, 1)), this.speed) * delta;
    this.at.x += Math.sin(this.yaw) * this.speed * delta;
    this.at.z += Math.cos(this.yaw) * this.speed * delta;
    this.gone += this.speed * delta;
    this.held = this.speed < 0.6 ? this.held + delta : 0;
    if (this.last) {
      if (this.gone > LEAVING || this.clock > PATIENCE || this.held > HELD || !p) this.dark = Math.min(1, this.dark + delta / FADE);
      if (this.dark >= 1) {
        const way = this.last;
        this.last = null;
        this.setOut(way);
      }
      return;
    }
    // (the street there has a moment to come up before it is seen)
    if (this.dark >= 1 && this.clock > 0.4) this.findRoom();
    if (this.dark > 0 && this.clock > 0.6) this.dark = Math.max(0, this.dark - delta / FADE);
    if (!p || this.clock > PATIENCE + 6 || this.held > HELD) this.done = true;
  }
}
