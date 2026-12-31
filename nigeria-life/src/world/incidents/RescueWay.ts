import * as THREE from 'three';
import type { Zone } from '../plan/CityPlan';
import { AutoDrive, type Divided } from '../AutoDrive';
import { touchesCar, type CarBody } from '../Bodies';
import { driveRoute } from '../RouteGuide';
import { roadUnder } from '../VehicleHandling';

/**
 * The way an ambulance goes: in along the road to someone knocked down, stopping just past them, and out
 * along the roads to a hospital, in its own lane, round the corners and through the gaps in a barrier (the
 * same way the directions and a car on auto drive find); and the driver, who takes it along that way, slows
 * for bends and goes round what is standing in it.
 */

export interface Spot { x: number; z: number }

export interface Hospital extends Spot {
  name: string;
}

export interface RoadHooks {
  roads(): readonly Zone[] | null;
  /** On the carriageway, and nothing solid there */
  canDrive(x: number, z: number): boolean;
  divided(): Divided | null;
  hospitals(): readonly Hospital[];
}

const flat = (x: number, z: number) => new THREE.Vector3(x, 0, z);

/** The road under a spot, or the nearest within a few metres of it (where two cross, the one that runs the way of `yaw`) */
export function roadAt(roads: readonly Zone[], x: number, z: number, yaw: number, reach = 6): Zone | null {
  let best = roadUnder(roads, x, z);
  let far = reach;
  const axis = Math.abs(Math.cos(yaw)) > 0.7 ? 'z' : 'x';
  if (!best) for (const r of roads) {
    if (r.kind !== 'carriageway') continue;
    const d = Math.hypot(Math.max(r.minX - x, 0, x - r.maxX), Math.max(r.minZ - z, 0, z - r.maxZ)) + (r.axis === axis ? 0 : 0.5);
    if (d < far) {
      far = d;
      best = r;
    }
  }
  return best;
}

/** The lane a car would keep to from one place to another, or null if no road goes there */
function laneWay(hooks: RoadHooks, from: Spot, to: Spot): THREE.Vector3[] | null {
  const roads = hooks.roads();
  if (!roads) return null;
  // (the city's roads run for 35 km: those about the two places first, which is nearly always enough)
  const about = 450;
  const [x0, x1, z0, z1] = [Math.min(from.x, to.x) - about, Math.max(from.x, to.x) + about, Math.min(from.z, to.z) - about, Math.max(from.z, to.z) + about];
  const way = driveRoute(roads.filter((r) => r.maxX > x0 && r.minX < x1 && r.maxZ > z0 && r.minZ < z1), from, to) ?? driveRoute(roads, from, to);
  if (!way) return null;
  way.push(flat(to.x, to.z));
  const driver = new AutoDrive({ roads: hooks.roads, bodies: () => undefined, lightAhead: () => Infinity, onRoad: () => true, divided: hooks.divided, limitAt: () => Infinity });
  driver.take(way, flat(from.x, from.z));
  return driver.track.length > 1 ? driver.track.map((p) => p.clone()) : null;
}

const lengthOf = (pts: readonly Spot[]) => pts.reduce((sum, p, i) => (i ? sum + Math.hypot(p.x - pts[i - 1].x, p.z - pts[i - 1].z) : 0), 0);

/** Which way the road there runs, for traffic going the way of `yaw`; `yaw` itself where it is not along the road */
function alongRoad(hooks: RoadHooks, x: number, z: number, yaw: number): number {
  const road = roadAt(hooks.roads() ?? [], x, z, yaw);
  if (!road) return yaw;
  const [fx, fz] = [Math.sin(yaw), Math.cos(yaw)];
  if (road.axis === 'z') return Math.abs(fz) > 0.6 ? (fz > 0 ? 0 : Math.PI) : yaw;
  return Math.abs(fx) > 0.6 ? (fx > 0 ? Math.PI / 2 : -Math.PI / 2) : yaw;
}

/** The middle of the lane beside a spot, for traffic going the way of `yaw`: as far out from the middle of the road as it drives, on the right */
function laneBeside(hooks: RoadHooks, p: Spot, yaw: number): Spot | null {
  const road = roadAt(hooks.roads() ?? [], p.x, p.z, yaw);
  if (!road) return null;
  const by = road.lanes?.[0] ?? Math.max(1.5, Math.min(2.4, (road.axis === 'z' ? road.maxX - road.minX : road.maxZ - road.minZ) / 4));
  return road.axis === 'z' ? { x: (road.minX + road.maxX) / 2 - Math.cos(yaw) * by, z: p.z } : { x: p.x, z: (road.minZ + road.maxZ) / 2 + Math.sin(yaw) * by };
}

/** How far back from there the lane runs straight and clear (170 m at most) */
function runUp(hooks: RoadHooks, lane: Spot, yaw: number): number {
  const [fx, fz] = [Math.sin(yaw), Math.cos(yaw)];
  let back = 0;
  while (back < 170 && hooks.canDrive(lane.x - fx * (back + 6), lane.z - fz * (back + 6))) back += 6;
  return back;
}

/** The last of the way from a hospital to a spot, and which way it is going there */
function fromHospital(hooks: RoadHooks, to: Spot): { pts: Spot[]; yaw: number } | null {
  const h = nearest(hooks, to)[0];
  const lane = h && laneWay(hooks, h, to);
  if (!lane) return null;
  const pts: Spot[] = [...lane];
  while (pts.length > 2 && lengthOf(pts.slice(1)) > 175) pts.shift();
  const end = pts[pts.length - 1];
  const before = [...pts].reverse().find((p) => Math.hypot(p.x - end.x, p.z - end.z) > 5) ?? pts[0];
  return { pts, yaw: Math.atan2(end.x - before.x, end.z - before.z) };
}

const nearest = (hooks: RoadHooks, to: Spot): Hospital[] => hooks.hospitals()
  .filter((h, i, all) => all.findIndex((o) => o.name === h.name) === i)
  .sort((a, b) => Math.hypot(a.x - to.x, a.z - to.z) - Math.hypot(b.x - to.x, b.z - to.z));

/**
 * Which way an ambulance comes at someone lying there, knocked down by a car going the way of `yaw`: the same
 * way, where there is road enough behind to come along; in a bend or a close, the way the road from the hospital leads
 */
export function approach(hooks: RoadHooks, at: Spot, yaw: number): number {
  const along = alongRoad(hooks, at.x, at.z, yaw);
  const lane = laneBeside(hooks, at, along);
  if (lane && runUp(hooks, lane, along) >= 60) return along;
  const led = fromHospital(hooks, at)?.yaw;
  if (led !== undefined) return led;
  // (no way there: from whichever side there is more road)
  const other = laneBeside(hooks, at, along + Math.PI);
  return lane && other && runUp(hooks, other, along + Math.PI) > runUp(hooks, lane, along) ? turnedRound(along) : along;
}
const turnedRound = (yaw: number) => (yaw > 0 ? yaw - Math.PI : yaw + Math.PI);

/** A way without its first points, up to the first that `ahead` is true of */
const after = <P extends Spot>(way: readonly P[], ahead: (p: P) => boolean): P[] => {
  const i = way.findIndex(ahead);
  return way.slice(i < 0 ? -1 : i);
};

/**
 * The way in to `stop`, heading `yaw` there: along the road from as far back as it runs straight, on from the
 * road before it if that is not far, else the way the player came. The last stretch is eased over to the stop.
 */
export function wayIn(hooks: RoadHooks, stop: Spot, yaw: number, came: readonly Spot[]): Spot[] {
  const [fx, fz] = [Math.sin(yaw), Math.cos(yaw)];
  let pts: Spot[] = [];
  const lane = laneBeside(hooks, stop, yaw);
  const back = lane ? runUp(hooks, lane, yaw) : 0;
  if (lane && back >= 30) for (let d = back; d >= 0; d -= 6) pts.push({ x: lane.x - fx * d, z: lane.z - fz * d });
  // The road bends, or begins close by: from the hospital's side, along the roads that lead there
  if (back < 110) {
    const from = fromHospital(hooks, stop);
    if (from && Math.cos(from.yaw - yaw) > 0.6 && lengthOf(from.pts) > lengthOf(pts)) pts = from.pts;
  }
  if (lengthOf(pts) < 60) {
    // The way the player came, as they drove it
    const trail = came.filter((p) => (p.x - stop.x) * fx + (p.z - stop.z) * fz < -3 || Math.hypot(p.x - stop.x, p.z - stop.z) > 25);
    if (lengthOf(trail) > Math.max(30, lengthOf(pts))) pts = [...trail];
  }
  if (pts.length < 2) for (let d = 60; d >= 0; d -= 6) pts.push({ x: stop.x - fx * d, z: stop.z - fz * d });
  // No more of it than brings it in from out of sight
  while (pts.length > 2 && lengthOf(pts.slice(1)) > 175) pts.shift();
  // Over to where it stops, in the last thirty metres
  const end = pts[pts.length - 1];
  const across = (stop.x - end.x) * fz - (stop.z - end.z) * fx;
  let left = 0;
  const eased: Spot[] = [];
  for (let i = pts.length - 1; i >= 0; i--) {
    if (i < pts.length - 1) left += Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].z - pts[i].z);
    const ahead = (pts[i].x - stop.x) * fx + (pts[i].z - stop.z) * fz;
    if (!eased.length && ahead > -9 && left < 14) continue;
    const u = THREE.MathUtils.clamp(1 - (left - 13) / 20, 0, 1);
    const k = u * u * (3 - 2 * u);
    eased.unshift({ x: pts[i].x + fz * across * k, z: pts[i].z - fx * across * k });
  }
  eased.push({ x: stop.x - fx * 8, z: stop.z - fz * 8 }, { x: stop.x - fx * 4, z: stop.z - fz * 4 }, stop);
  return eased;
}

/** A stretch driven one way: forward, or in reverse */
export interface Leg {
  way: Spot[];
  back: boolean;
}

export interface WayOut {
  way: Spot[];
  /** First, in a road too narrow to come round in: forward across it, back, and the way leads on from there */
  turn: Array<Spot[] | Leg>;
  /** The hospital at the end of it, and which way the van faces when it has stopped there; null: only away along the road */
  hospital: (Hospital & { yaw: number }) | null;
}

/** The way out from where it stands, heading `yaw`: to the nearest hospital by road, else on along the road */
export function wayOut(hooks: RoadHooks, from: Spot, yaw: number): WayOut {
  const [fx, fz] = [Math.sin(yaw), Math.cos(yaw)];
  const on = (d: number) => ({ x: from.x + fx * d, z: from.z + fz * d });
  for (const h of nearest(hooks, from).slice(0, 2)) {
    // Straight on to begin with: into the way from the first point ahead it does not lead back from
    const into = (ahead: number): THREE.Vector3[] | null => {
      const p = on(ahead);
      return laneWay(hooks, p, h);
    };
    const beyond = (q: Spot, d: number) => (q.x - from.x) * fx + (q.z - from.z) * fz > d || Math.abs((q.x - from.x) * fz - (q.z - from.z) * fx) > 9;
    let road = true;
    for (const ahead of [10, 40, 110, 200]) {
      for (let d = 4; d <= ahead && road; d += 4) road = hooks.canDrive(on(d).x, on(d).z);
      if (!road && ahead > 10) break;
      const lane = into(ahead);
      if (!lane) break;
      const first = lane.find((q) => Math.hypot(q.x - lane[0].x, q.z - lane[0].z) > 3) ?? lane[lane.length - 1];
      const l = Math.hypot(first.x - lane[0].x, first.z - lane[0].z) || 1;
      if (((first.x - lane[0].x) * fx + (first.z - lane[0].z) * fz) / l > -0.3) return arriving(hooks, [from, on(3), on(6), ...after(lane, (q) => beyond(q, 10))], h);
    }
    // It has to go back the way it came: on to the first place where it can turn right round (across the road, or
    // through a gap in the middle of it)
    // Turned round, from the lane going back
    const homeward = (p: Spot): Spot[] | null => {
      const start = laneBeside(hooks, p, yaw + Math.PI) ?? p;
      const home = laneWay(hooks, start, h);
      return home && [start, ...after(home, (q) => (q.x - start.x) * fx + (q.z - start.z) * fz < -4 || Math.hypot(q.x - start.x, q.z - start.z) > 12)];
    };
    const shut = !clearAcross(hooks, from, yaw);
    for (const wide of shut ? [9, 7, 5] : [9, 7.5]) for (let a = 5; a < (shut ? 900 : 60) && hooks.canDrive(on(a).x, on(a).z); a += 3) {
      const mid = on(a);
      const round: Spot[] = [];
      for (let i = 0; i <= 8; i++) {
        const t = (i / 8) * Math.PI;
        const across = (wide * (1 - Math.cos(t))) / 2;
        const out = (Math.sin(t) * wide) / 2;
        round.push({ x: mid.x + fz * across + fx * out, z: mid.z - fx * across + fz * out });
      }
      if (![...round, { x: mid.x + fz * (wide + 1), z: mid.z - fx * (wide + 1) }].every((p) => hooks.canDrive(p.x, p.z))) continue;
      const home = homeward(on(a - 16));
      if (!home) break;
      return arriving(hooks, [from, ...(a > 6 ? [on(a - 4)] : []), ...round, ...home], h);
    }
    // Too narrow for that, as a street or a close is: turned where it stands, across the road and back
    for (const ahead of [0, 8, 16, 26, 40]) for (const side of [1, -1] as const) {
      const { turn, end } = threePoint(on(ahead), yaw, side);
      if (!hooks.canDrive(on(ahead).x, on(ahead).z) || !turn.every((leg) => leg.way.every((p, i) => i % 4 || hooks.canDrive(p.x, p.z)))) continue;
      const home = homeward({ x: end.x - fx * 12, z: end.z - fz * 12 });
      if (home) return { ...arriving(hooks, [end, ...home], h), turn: ahead ? [[from, on(ahead / 2), on(ahead)], ...turn] : turn };
    }
  }
  const way = [from];
  for (let d = 6; d < 2400; d += 6) {
    const p = on(d);
    if (!hooks.canDrive(p.x, p.z)) break;
    way.push(p);
  }
  if (way.length === 1) way.push(on(3));
  return { way, turn: [], hospital: null };
}

/** Can it cross the middle of the road there? (no median or barrier along it) */
const clearAcross = (hooks: RoadHooks, p: Spot, yaw: number): boolean => [1.5, 2.5, 3.5].every((d) => hooks.canDrive(p.x + Math.cos(yaw) * d, p.z - Math.sin(yaw) * d));

/** A turn in the road where it stands: forward to the left (`side` 1), back to the right, and forward to face the other way; or the other way about */
function threePoint(from: Spot, yaw: number, side: 1 | -1): { turn: Leg[]; end: Spot } {
  let { x, z } = from;
  let h = yaw;
  const go = (parts: ReadonlyArray<readonly [length: number, turn: number]>, back: boolean): Leg => {
    const way: Spot[] = [{ x, z }];
    for (const [length, turn] of parts) {
      const n = Math.ceil(length / 0.25);
      for (let i = 0; i < n; i++) {
        h += (side * turn) / n / 2;
        x += (Math.sin(h) * length * (back ? -1 : 1)) / n;
        z += (Math.cos(h) * length * (back ? -1 : 1)) / n;
        h += (side * turn) / n / 2;
        way.push({ x, z });
      }
    }
    return { way, back };
  };
  const turn = [go([[1, 0], [5.9, 1.3], [0.6, 0]], false), go([[0.5, 0], [3.2, 0.72], [0.5, 0]], true), go([[0.5, 0], [5.1, Math.PI - 2.02], [2, 0]], false)];
  return { turn, end: { x, z } };
}

/** The end of the way: over to the side of the road the hospital is on, stopped with its back doors by the way in */
function arriving(hooks: RoadHooks, way: Spot[], h: Hospital): WayOut {
  const n = way.length;
  const end = way[n - 1];
  const before = [...way].reverse().find((p) => Math.hypot(p.x - end.x, p.z - end.z) > 2) ?? way[n - 2];
  const l = Math.hypot(end.x - before.x, end.z - before.z) || 1;
  const [dx, dz] = [(end.x - before.x) / l, (end.z - before.z) / l];
  const toDoor = (h.x - end.x) * dz - (h.z - end.z) * dx;
  const side = Math.sign(toDoor) || 1;
  // As near its side of the road as the van still stands on it
  let over = 0;
  while (over < Math.abs(toDoor) - 2.4 && over < 14 && hooks.canDrive(end.x + dz * side * (over + 1.6), end.z - dx * side * (over + 1.6))) over += 0.4;
  const along = (h.x - end.x) * dx + (h.z - end.z) * dz + 5.4;
  const at = (back: number, k: number) => ({ x: end.x + dx * (along - back) + dz * side * over * k, z: end.z + dz * (along - back) - dx * side * over * k });
  const kept = [...way];
  while (kept.length > 1 && (kept[kept.length - 1].x - end.x) * dx + (kept[kept.length - 1].z - end.z) * dz > along - 26) kept.pop();
  return { way: [...kept, at(24, 0), at(18, 0.25), at(12, 0.8), at(7, 1), at(0, 1)], turn: [], hospital: { ...h, yaw: Math.atan2(dx, dz) } };
}

/** Points a metre apart along a way, its corners rounded */
function finely(way: readonly Spot[]): Spot[] {
  let out: Spot[] = [way[0]];
  for (let i = 1; i < way.length; i++) {
    const [a, b] = [way[i - 1], way[i]];
    const n = Math.max(1, Math.round(Math.hypot(b.x - a.x, b.z - a.z)));
    for (let k = 1; k <= n; k++) out.push({ x: a.x + ((b.x - a.x) * k) / n, z: a.z + ((b.z - a.z) * k) / n });
  }
  for (let pass = 0; pass < 12; pass++) out = out.map((p, i) => (i === 0 || i === out.length - 1 ? p : { x: (out[i - 1].x + p.x * 2 + out[i + 1].x) / 4, z: (out[i - 1].z + p.z * 2 + out[i + 1].z) / 4 }));
  return out;
}

/** Axles: how far ahead of the van's middle and behind it */
const FRONT = 2.31;
const REAR = 1.62;
const SIDES = [0, -1.3, 1.3, -2.6, 2.6, -3.9, 3.9, -5.2, 5.2];

/** At the wheel, along one way from end to end */
export class RescueDriver {
  public x: number;
  public z: number;
  public yaw: number;
  public steer = 0;
  public speed: number;
  /** Metres driven, and the whole of the way */
  public gone = 0;
  public readonly total: number;
  private readonly pts: Spot[];
  private readonly marks: number[] = [0];
  /** How far to the side of its line it is, and wants to be */
  private off = 0;
  private want = 0;
  private lead = 0;
  private think = 0;
  private free = 30;
  private held = 0;
  private readonly cars: CarBody[] = [];
  /** Where it has been, for whoever follows it */
  private readonly trail: Array<Spot & { at: number }> = [];

  private readonly hooks: RoadHooks;
  private readonly bodies: (x: number, z: number, range: number, out: CarBody[]) => void;

  constructor(way: readonly Spot[] | Leg, hooks: RoadHooks, bodies: (x: number, z: number, range: number, out: CarBody[]) => void, speed = 0, slack = 2) {
    this.turning = 'way' in way;
    this.back = 'way' in way && way.back;
    this.hooks = hooks;
    this.bodies = bodies;
    this.speed = speed;
    this.slack = slack;
    this.pts = 'way' in way ? way.way : finely(way);
    for (let i = 1; i < this.pts.length; i++) this.marks.push(this.marks[i - 1] + Math.hypot(this.pts[i].x - this.pts[i - 1].x, this.pts[i].z - this.pts[i - 1].z));
    this.total = this.marks[this.marks.length - 1];
    this.x = this.pts[0].x;
    this.z = this.pts[0].z;
    this.yaw = Math.atan2(this.pts[1].x - this.x, this.pts[1].z - this.z) + (this.back ? Math.PI : 0);
    this.settle(0);
  }

  /** Where the way ends */
  public get end(): Spot {
    return this.pts[this.pts.length - 1];
  }

  public get arrived(): boolean {
    return this.gone >= this.total - 0.05 || this.short;
  }
  /** Stopped as near the end as something standing there lets it (within `slack` metres of it) */
  private short = false;
  private readonly slack: number;
  /** In reverse */
  private readonly back: boolean;
  /** One stretch of a turn in the road: exactly along its line, slowly */
  private readonly turning: boolean;

  /** The point `s` metres along (on past either end in a straight line), `off` to its side */
  private along(s: number, off = 0): Spot & { dx: number; dz: number } {
    const m = this.marks;
    let lo = 0;
    let hi = m.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (m[mid] <= s) lo = mid;
      else hi = mid;
    }
    const [a, b] = [this.pts[lo], this.pts[hi]];
    const len = m[hi] - m[lo] || 1;
    const [dx, dz] = [(b.x - a.x) / len, (b.z - a.z) / len];
    return { x: a.x + dx * (s - m[lo]) + dz * off, z: a.z + dz * (s - m[lo]) - dx * off, dx, dz };
  }

  /** Set on its axles: each on the line, so that it cuts its corners as a long van does */
  private settle(moved: number): void {
    const f = this.along(this.gone + (this.back ? -FRONT : FRONT), this.off + this.lead);
    const r = this.along(this.gone + (this.back ? REAR : -REAR), this.off);
    const yaw = Math.atan2(f.x - r.x, f.z - r.z);
    const u = REAR / (FRONT + REAR);
    const turned = Math.atan2(Math.sin(yaw - this.yaw), Math.cos(yaw - this.yaw));
    this.yaw = yaw;
    this.x = r.x + (f.x - r.x) * u;
    this.z = r.z + (f.z - r.z) * u;
    if (moved > 0.001) this.steer += (THREE.MathUtils.clamp(Math.atan(((this.back ? -turned : turned) / moved) * (FRONT + REAR)), -0.6, 0.6) - this.steer) * 0.25;
  }

  /** How far it could go with this much to the side before it met something (30 m at most); nowhere, if that is off the road */
  private clear(off: number, reach: number): number {
    // (nor where the rest of it would still be beside a barrier its nose has passed)
    for (const d of [-2, 0, 2]) {
      const p = this.along(this.gone + d, off);
      if (off && this.total - this.gone > 14 && !this.hooks.canDrive(p.x, p.z)) return 0;
    }
    for (let d = 1.5; d < reach; d += 1.5) {
      const s = this.gone + d;
      const near = THREE.MathUtils.clamp((this.total - s) / 14, 0, 1);
      const p = this.along(Math.min(s + VAN_NOSE, this.total), off * near);
      if (off && near > 0 && !this.hooks.canDrive(p.x + p.dz * Math.sign(off) * 0.9, p.z - p.dx * Math.sign(off) * 0.9)) return 0;
      for (const c of this.cars) if (touchesCar(p.x, p.z, 1.2, c)) return d;
    }
    return reach;
  }

  /** On along the way for `delta` seconds, no faster than `top` (metres a second) */
  public drive(delta: number, top: number): number {
    const left = this.total - this.gone;
    // Bends: no faster than it can take what is coming
    let limit = Math.min(this.turning ? 2.6 : top, Math.sqrt(2 * 2.6 * Math.max(0, left)) + 0.35);
    const here = this.along(this.gone + FRONT);
    for (let d = 4; d <= 36 && this.gone + d < this.total; d += 4) {
      const p = this.along(this.gone + d);
      const q = this.along(this.gone + d + 5);
      const bend = Math.abs(Math.atan2(p.dx * q.dz - p.dz * q.dx, p.dx * q.dx + p.dz * q.dz)) / 5;
      if (bend > 0.01) limit = Math.min(limit, Math.sqrt(3.4 / bend + 2 * 3.2 * Math.max(0, d - 3)));
    }
    // What is in the way: round it, on whichever side there is most room, or up to it and wait
    this.think -= delta;
    const reach = Math.max(16, Math.min(34, 10 + this.speed * 1.7));
    if (this.think <= 0) {
      this.think = 0.2;
      this.cars.length = 0;
      this.bodies(here.x, here.z, reach + 8, this.cars);
      let best = -Infinity;
      for (const c of this.turning ? [0] : SIDES) {
        const free = this.clear(c, reach);
        const score = free - Math.abs(c) * 0.9 - Math.abs(c - this.want) * 0.7;
        if (score > best) {
          best = score;
          this.want = c;
          this.free = free;
        }
      }
    }
    const lateral = Math.min(1.9, this.speed * 0.32) * delta;
    const target = this.want * THREE.MathUtils.clamp((left - 5) / 12, 0, 1);
    this.off += THREE.MathUtils.clamp(target - this.off, -lateral, lateral);
    // (its nose goes over a little before the rest of it, as the wheel is turned)
    const nose = THREE.MathUtils.clamp(target - this.off, -0.5, 0.5) * Math.min(1, this.speed / 5);
    this.lead += THREE.MathUtils.clamp(nose - this.lead, -1.1 * delta, 1.1 * delta);
    if (this.free < reach) limit = Math.min(limit, Math.sqrt(2 * 4 * Math.max(0, this.free - 3)));
    // Hemmed in for some time: it edges through, siren going, and they give way
    this.held = this.speed < 0.6 ? this.held + delta : Math.max(0, this.held - delta * 0.6);
    if (left <= this.slack && this.held > 1.2) this.short = true;
    else if (this.held > 2.5) limit = Math.max(limit, Math.min(top, 1.6));
    this.speed += THREE.MathUtils.clamp(limit - this.speed, -7 * delta, 3.4 * delta);
    this.speed = Math.max(0, this.speed);
    const step = Math.min(left, this.speed * delta);
    this.gone += step;
    this.settle(step);
    const last = this.trail[this.trail.length - 1];
    if (!last || this.gone - last.at > 0.5) this.trail.push({ x: this.x, z: this.z, at: this.gone });
    if (this.trail.length > 120) this.trail.shift();
    return step;
  }

  /** Where someone following `back` metres behind is, and which way they face */
  public behind(back: number): { x: number; z: number; yaw: number } {
    const s = this.gone - back;
    const spot = (d: number): Spot => {
      const t = this.trail;
      if (!t.length || d <= t[0].at) return this.along(d);
      let i = t.length - 1;
      while (i > 0 && t[i].at > d) i--;
      const [a, b] = [t[i], t[i + 1] ?? { x: this.x, z: this.z, at: this.gone }];
      const u = THREE.MathUtils.clamp((d - a.at) / (b.at - a.at || 1), 0, 1);
      return { x: a.x + (b.x - a.x) * u, z: a.z + (b.z - a.z) * u };
    };
    const [f, r] = [spot(s + 1.5), spot(s - 1.5)];
    return { x: (f.x + r.x) / 2, z: (f.z + r.z) / 2, yaw: Math.atan2(f.x - r.x, f.z - r.z) };
  }
}
const VAN_NOSE = 3.05;
