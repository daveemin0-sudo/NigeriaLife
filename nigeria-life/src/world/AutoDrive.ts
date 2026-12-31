import * as THREE from 'three';
import type { Zone } from './plan/CityPlan';
import type { CarBody } from './Bodies';
import { roadUnder } from './VehicleHandling';

/**
 * The car drives itself to the place the directions are for: along its own lane, slowing for
 * corners, stopping for red lights and for whatever is in front, and pulling up at the end. The
 * driver takes over by touching any control. It drives with the same pedals and wheel as a person
 * does, so it cannot go where a driven car cannot.
 */
export interface AutoHooks {
  roads(): readonly Zone[] | null;
  /** Vehicles and people near a point, as boxes on the ground */
  bodies(x: number, z: number, range: number, out: CarBody[]): void;
  /** How far ahead a closed traffic light is for a car here, or Infinity */
  lightAhead(x: number, z: number, yaw: number): number;
  /** Is this point on the carriageway? */
  onRoad(x: number, z: number): boolean;
  /** A road with a barrier down its middle: how far it runs along z, how wide it is to either side, where the barrier is open, and the ring at its end */
  divided?(): Divided | null;
  /** The fastest it may go here (a police checkpoint near), or Infinity */
  limitAt(x: number, z: number): number;
  /** How fast it goes with nothing in the way, where that is more than in town (a wide open road) */
  cruiseAt?(x: number, z: number): number;
}

export interface Divided {
  from: number;
  to: number;
  half: number;
  gaps: readonly number[];
  ring: { z: number; r: number };
}

export interface AutoPedals {
  gas: boolean;
  brake: boolean;
  /** -1 (full right) to +1 (full left) */
  wheel: number;
}

const CRUISE = 13.5;
const CORNER = 4.6;
const SLOWING = 4.2;
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/**
 * The way along a road that cannot be crossed: on past the place to the next gap in the barrier and back to it when it
 * is on the other side, and right round when it is behind.
 */
export function roundBarrier(pts: THREE.Vector3[], pos: THREE.Vector3, road: Divided, door: THREE.Vector3): THREE.Vector3[] {
  const [lo, hi] = [Math.min(road.from, road.to), Math.max(road.from, road.to)];
  const inside = (p: THREE.Vector3) => Math.abs(p.x) <= road.half + 0.6 && p.z > lo && p.z < hi;
  const first = pts.findIndex(inside);
  if (first < 0) return pts;
  let last = first;
  while (last + 1 < pts.length && inside(pts[last + 1])) last++;
  const z0 = first === 0 ? pos.z : pts[first].z;
  const z1 = pts[last].z;
  // On the right of the road: toward +z on the side where x is below nought
  const runs = (x: number) => (x < 0 ? 1 : -1);
  const before = first > 0 ? pts[first - 1] : null;
  const came = first === 0 ? (Math.abs(pos.x) < road.half + 8 ? runs(pos.x) : Math.sign(z1 - z0) || 1) : Math.abs(before!.x) > road.half ? runs(before!.x) : Math.sign(z1 - before!.z) || 1;
  const next = pts[last + 1] ?? door;
  const leaves = Math.abs(next.x) > road.half + 0.6 && Math.abs(next.z - z1) < 60 ? runs(next.x) : Math.sign(next.z - z0) || came;
  if (Math.abs(z1 - z0) < 6 && came === leaves) return pts;
  /** Somewhere to turn back, going `dir` from z, and past `beyond` */
  const turn = (z: number, dir: number, beyond: number): THREE.Vector3[] => {
    const open = road.gaps.filter((g) => (g - z) * dir > 38 && (g - beyond) * dir > 24).sort((a, b) => (a - b) * dir)[0];
    if (open !== undefined) return [new THREE.Vector3(0, 0, open)];
    const ring = Math.sign(road.ring.z - (lo + hi) / 2) === dir;
    if (!ring) return [new THREE.Vector3(0, 0, dir > 0 ? hi + 4 : lo - 4)];
    // Round the ring at its end, the island on the left
    return Array.from({ length: 11 }, (_, i) => {
      const a = (dir > 0 ? Math.PI : 0) + (i * Math.PI * 2) / 10;
      return new THREE.Vector3(Math.sin(a) * road.ring.r, 0, road.ring.z + Math.cos(a) * road.ring.r);
    });
  };
  const turns: THREE.Vector3[] = [];
  if (came !== leaves) turns.push(...turn(z0, came, z1));
  else if ((z1 - z0) * came < 3) {
    const there = turn(z0, came, z0);
    turns.push(...there, ...turn(there[there.length - 1].z, -came, z1));
  }
  if (!turns.length) return pts;
  const mid = (z: number) => new THREE.Vector3(0, 0, z);
  return [...pts.slice(0, first), mid(z0), ...turns, mid(z1), ...pts.slice(last + 1)];
}

export class AutoDrive {
  /** The line driven: the way, moved over into its own lane */
  private line: THREE.Vector3[] = [];
  private from: readonly THREE.Vector3[] = [];
  /** Which pieces of the line are a turn back through the barrier */
  private arcs: Array<[number, number]> = [];
  /** How long it has waited to turn back */
  private held = 0;
  private readonly far: CarBody[] = [];
  private stuck = 0;
  private backing = 0;
  private waited = 0;
  private round = 0;
  private way = -1;
  /** Seconds left of edging out into a road nobody is letting it onto */
  private nosing = 0;
  private readonly aside = new THREE.Vector3();
  private side = 1;
  private at = 0;
  private readonly near: CarBody[] = [];
  private readonly out: AutoPedals = { gas: false, brake: false, wheel: 0 };
  private readonly hooks: AutoHooks;
  /** Standing and letting the others go by: the traffic beside it need not wait for it too */
  public get yielding(): boolean {
    return this.why !== '' && this.waited > 1.2 && this.nosing <= 0;
  }

  /** Why it is not moving, for the bar: empty while it drives */
  public why = '';

  /** Where the line it drives begins, in its lane */
  public get start(): THREE.Vector3 | undefined {
    return this.line[0];
  }

  constructor(hooks: AutoHooks) {
    this.hooks = hooks;
  }

  /** The line it drives, in its own lane, round the corners and back through the barrier (for whoever else is to drive it) */
  public get track(): readonly THREE.Vector3[] {
    return this.line;
  }

  /** Drives this way: the corners along the middle of the roads, the last of them the place's door */
  public take(way: readonly THREE.Vector3[], pos?: THREE.Vector3): void {
    if (this.from === way) return;
    // Half way round a turn it finishes that first
    if (this.arcs.some(([a, b]) => this.at >= a && this.at < b) && this.from.length && way[way.length - 1].distanceTo(this.from[this.from.length - 1]) < 2) return;
    this.arcs = [];
    this.from = way;
    this.at = 0;
    let pts: THREE.Vector3[] = [];
    // Up to the kerb outside, not over it; corners on top of each other count once
    for (const p of way.slice(0, -1)) if (!pts.length || pts[pts.length - 1].distanceTo(p) > 1.5) pts.push(p);
    this.line = [];
    if (pts.length < 2) {
      this.line = pts.map((p) => p.clone());
      return;
    }
    const divided = this.hooks.divided?.();
    if (divided && pos) pts = roundBarrier(pts, pos, divided, way[way.length - 1]);
    // A road that bends is a run of short pieces: the kinks where another road's mouth pulls at it are ironed out
    const near = (i: number) => i > 0 && i < pts.length - 1 && pts[i].distanceTo(pts[i - 1]) < 6 && pts[i].distanceTo(pts[i + 1]) < 6;
    for (let pass = 0; pass < 3; pass++) pts = pts.map((p, i) => (near(i) ? p.clone().multiplyScalar(2).add(pts[i - 1]).add(pts[i + 1]).multiplyScalar(0.25) : p));
    const dir = pts.slice(1).map((p, i) => new THREE.Vector3().subVectors(p, pts[i]).setY(0).normalize());
    let lane = dir.map((d, i) => this.laneAt((pts[i].x + pts[i + 1].x) / 2, (pts[i].z + pts[i + 1].z) / 2, d));
    for (let pass = 0; pass < 3; pass++) lane = lane.map((w, i) => (near(i) && near(i + 1) ? (lane[i - 1] + w * 2 + lane[i + 1]) / 4 : w));
    const over = (p: THREE.Vector3, d: THREE.Vector3, by: number) => new THREE.Vector3(p.x - d.z * by, 0, p.z + d.x * by);
    this.line.push(over(pts[0], dir[0], lane[0]));
    for (let i = 1; i < pts.length - 1; i++) {
      const a = dir[i - 1];
      const b = dir[i];
      if (a.dot(b) < -0.9) {
        // Turning back through a gap in the barrier: over to the lane that leaves room for it, slowly round, and on
        const wide = Math.max(4.9, lane[i], lane[i - 1]);
        this.line.push(over(pts[i].clone().addScaledVector(a, -34), a, lane[i - 1]), over(pts[i].clone().addScaledVector(a, -14), a, wide));
        this.arcs.push([this.line.length - 2, this.line.length + 8]);
        for (let k = 0; k <= 6; k++) {
          const t = (k * Math.PI) / 6;
          this.line.push(over(pts[i].clone().addScaledVector(a, Math.sin(t) * 5.2 - 2), a, Math.cos(t) * wide));
        }
        this.line.push(over(pts[i].clone().addScaledVector(b, 16), b, wide), over(pts[i].clone().addScaledVector(b, 36), b, lane[i]));
      } else if (a.dot(b) > 0.9) {
        // Straight on (the lane may change from road to road)
        this.line.push(over(pts[i], b, (lane[i - 1] + lane[i]) / 2));
      } else {
        // Where the two lanes cross, with the corner taken off it
        const x = new THREE.Vector3(pts[i].x - a.z * lane[i - 1] - b.z * lane[i], 0, pts[i].z + a.x * lane[i - 1] + b.x * lane[i]);
        const cut = 3.2;
        this.line.push(x.clone().addScaledVector(a, -cut), x.clone().addScaledVector(a, -cut * 0.3).addScaledVector(b, cut * 0.3), x.clone().addScaledVector(b, cut));
      }
    }
    const last = pts.length - 1;
    this.line.push(over(pts[last], dir[last - 1], lane[last - 1]));
  }

  private laneAt(x: number, z: number, d: THREE.Vector3): number {
    const roads = this.hooks.roads() ?? [];
    let road = roadUnder(roads, x, z);
    if (!road) road = roads.find((r) => r.kind === 'carriageway' && (r.axis === 'z') === Math.abs(d.z) > 0.5 && x >= r.minX - 1 && x <= r.maxX + 1 && z >= r.minZ - 1 && z <= r.maxZ + 1) ?? null;
    if (road?.lanes?.length) return road.lanes[0];
    const half = road ? (road.axis === 'z' ? road.maxX - road.minX : road.maxZ - road.minZ) / 2 : 4;
    return Math.max(1.5, Math.min(2.4, half / 2));
  }

  /** The pedals and the wheel for this moment; null when it has arrived */
  public step(delta: number, pos: THREE.Vector3, yaw: number, speed: number, halfLength: number, maxSpeed: number): AutoPedals | null {
    const o = this.out;
    o.gas = o.brake = false;
    this.why = '';
    if (this.line.length < 2) return null;
    // Where on the line (never back past a corner already taken)
    let best = this.at;
    let bestD = Infinity;
    let bestT = 0;
    for (let i = this.at; i < Math.min(this.line.length - 1, this.at + 6); i++) {
      const a = this.line[i];
      const b = this.line[i + 1];
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const t = Math.max(0, Math.min(1, ((pos.x - a.x) * dx + (pos.z - a.z) * dz) / (dx * dx + dz * dz || 1)));
      const d = Math.hypot(pos.x - a.x - dx * t, pos.z - a.z - dz * t);
      if (d < bestD - 0.01) {
        bestD = d;
        best = i;
        bestT = t;
      }
    }
    this.at = best;
    const here = this.line[best].clone().lerp(this.line[best + 1], bestT);
    // The point it steers for, further ahead the faster it goes, and how fast the way allows
    const look = Math.max(5, Math.min(15, 3.5 + speed * 0.75));
    let left = look;
    let aim = this.line[this.line.length - 1];
    let walked = 0;
    // (the faster it goes, the further ahead it has to see to pull up)
    const sight = Math.max(34, (speed * speed) / (2 * SLOWING) + 20);
    let limit = Math.min(this.hooks.cruiseAt?.(pos.x, pos.z) ?? CRUISE, maxSpeed * 0.6, this.hooks.limitAt(pos.x, pos.z));
    let from = here;
    for (let i = best + 1; i < this.line.length; i++) {
      const to = this.line[i];
      const len = from.distanceTo(to);
      if (left >= 0) {
        if (len >= left) {
          aim = len > 0.01 ? from.clone().lerp(to, left / len) : to;
          left = -1;
        } else left -= len;
      }
      walked += len;
      if (i < this.line.length - 1) {
        const n = this.line[i + 1];
        const bend = Math.abs(wrap(Math.atan2(n.x - to.x, n.z - to.z) - Math.atan2(to.x - from.x, to.z - from.z)));
        if (len > 0.01 && bend > 0.35) limit = Math.min(limit, Math.sqrt(CORNER * CORNER + 2 * SLOWING * Math.max(0, walked - 1)));
      }
      from = to;
      if (walked > 90) break;
    }
    let toEnd = here.distanceTo(this.line[best + 1]);
    for (let i = best + 1; i < this.line.length - 1; i++) toEnd += this.line[i].distanceTo(this.line[i + 1]);
    if (toEnd < 2.2 && Math.abs(speed) < 1) return null;
    limit = Math.min(limit, Math.sqrt(2 * SLOWING * Math.max(0, toEnd - 1)));

    // Going round something: to one side of the line, the middle of the road first
    if (this.round > 0) {
      const dx = aim.x - here.x;
      const dz = aim.z - here.z;
      const len = Math.hypot(dx, dz) || 1;
      // Only as far over as there is road
      let by = 2.8;
      while (by > 0.3 && !this.hooks.onRoad(aim.x + (dz / len) * (by + 1.1) * this.way, aim.z - (dx / len) * (by + 1.1) * this.way)) by -= 0.5;
      this.aside.set((dz / len) * by * this.way, 0, -(dx / len) * by * this.way);
      aim = aim.clone().add(this.aside);
    }
    const want = Math.atan2(aim.x - pos.x, aim.z - pos.z);
    const off = wrap(want - yaw);
    // Pulled clear round to face the other way: slowly, at full lock
    if (Math.abs(off) > 0.5) limit = Math.min(limit, 4);

    // What is in front: on the line it is going to drive, as wide as the car, for the stretch ahead.
    // (Straight ahead of the bonnet would be the people on the corner's pavement at every turn.)
    const trail: Array<{ x: number; z: number; dx: number; dz: number; len: number; from: number }> = [];
    {
      const ox = this.round > 0 ? this.aside.x : 0;
      const oz = this.round > 0 ? this.aside.z : 0;
      let px = pos.x;
      let pz = pos.z;
      let far = 0;
      const add = (x: number, z: number) => {
        const len = Math.hypot(x - px, z - pz);
        if (len < 0.05) return;
        trail.push({ x: px, z: pz, dx: (x - px) / len, dz: (z - pz) / len, len, from: far });
        far += len;
        px = x;
        pz = z;
      };
      // Turning right round, it goes out in an arc, not straight to a point behind it
      if (Math.abs(off) > 1.1) {
        const a = yaw + Math.sign(off) * 0.5;
        add(pos.x + Math.sin(a) * 4.5, pos.z + Math.cos(a) * 4.5);
      }
      add(aim.x, aim.z);
      let past = false;
      let go = look;
      let at = here;
      for (let i = best + 1; i < this.line.length && far < sight; i++) {
        const to = this.line[i];
        go -= at.distanceTo(to);
        at = to;
        if (go < 0) past = true;
        if (past) add(to.x + ox, to.z + oz);
      }
    }
    this.near.length = 0;
    this.hooks.bodies(pos.x, pos.z, sight, this.near);
    // At a gap in the barrier: it lets those coming the other way go by, then goes, and once it is across it keeps on
    const arc = this.arcs.find(([a, b]) => this.at >= a && this.at < b);
    if (arc) {
      const start = this.line[arc[0] + 2];
      const end = this.line[arc[1] - 1];
      const ahead = Math.hypot(start.x - pos.x, start.z - pos.z);
      const [ux, uz] = [end.x - start.x, end.z - start.z];
      const wide = Math.hypot(ux, uz) || 1;
      const gone = ((pos.x - start.x) * ux + (pos.z - start.z) * uz) / wide;
      if (gone < wide * 0.22) {
        this.far.length = 0;
        this.hooks.bodies(end.x, end.z, 60, this.far);
        // Whoever comes down that side is closing on it from beyond the gap
        const [bx, bz] = [this.line[arc[1]].x - end.x, this.line[arc[1]].z - end.z];
        const long = Math.hypot(bx, bz) || 1;
        const coming = this.far.some((c) => {
          if (Math.hypot(c.x - pos.x, c.z - pos.z) < 1.2) return false;
          const back = -((c.x - end.x) * bx + (c.z - end.z) * bz) / long;
          const off = Math.abs((c.x - end.x) * bz - (c.z - end.z) * bx) / long;
          return off < 4.8 && back > -4 && back < 42;
        });
        this.held = coming ? this.held + delta : 0;
        // (nobody is let in for ever: after a while it noses out, and they give way)
        if (coming && this.held < 14) {
          limit = Math.min(limit, Math.sqrt(2 * SLOWING * Math.max(0, ahead - 0.5)));
          if (ahead < 2.5) this.why = 'Waiting to turn back';
        }
      } else this.held = 0;
    }
    let crossing = false;
    let tight = false;
    for (const b of this.near) {
      // Not the car itself, which is among them
      if (Math.hypot(b.x - pos.x, b.z - pos.z) < 1.2) continue;
      let gap = Infinity;
      let passes = false;
      let right = false;
      for (const s of trail) {
        const along = (b.x - s.x) * s.dx + (b.z - s.z) * s.dz;
        const across = Math.abs((b.x - s.x) * s.dz - (b.z - s.z) * s.dx);
        const heading = Math.atan2(s.dx, s.dz);
        const turned = Math.abs(Math.sin(b.yaw - heading));
        const reach = b.halfLength * (1 - turned) + b.halfWidth * turned;
        const wide = b.halfWidth * (1 - turned) + b.halfLength * turned;
        // Past the end of this stretch, or not yet on it: the next or the last one has it
        if (along + reach < (s.from === 0 ? 0.4 : 0) || along - reach > s.len || across > wide + (arc ? 0.55 : 1.0)) continue;
        // Cars coming the other way, in their own lane, are not in front of it
        gap = s.from + along - reach - halfLength;
        passes = turned > 0.6 && !b.parked;
        right = (b.x - s.x) * s.dz - (b.z - s.z) * s.dx < 0;
        break;
      }
      if (gap > sight - 10) continue;
      // Left at the kerb with its flank in the lane: past it on the open side, without stopping first
      if (b.parked && !passes && gap < 13 && !arc) {
        if (this.round <= 0) this.way = right ? 1 : -1;
        this.round = Math.max(this.round, 1.6);
      }
      // On its way round something: only what it would touch counts
      const round = this.round > 0 && gap > 0.4;
      // Edging out: a hand's breadth at a time, until they stop for it
      const nose = this.nosing > 0 && passes && gap > 0.5;
      const room = nose ? Math.max(1.7, Math.sqrt(2 * SLOWING * Math.max(0, gap - 2.2))) : round ? Math.max(1.8, Math.sqrt(2 * SLOWING * Math.max(0, gap - 2.2))) : Math.sqrt(2 * SLOWING * Math.max(0, gap - 2.2));
      if (room < limit) {
        limit = room;
        if (room < 1.5) {
          this.why = 'Waiting for the road ahead';
          crossing = passes;
          tight = gap <= 0.7;
        }
      }
    }
    // Behind something that is not going to move (a stopped car, someone standing in the road): back a
    // little, and out round it on the side with the room, then into the lane again
    this.round = Math.max(0, this.round - delta);
    // (a queue at a red light is not that: it goes when the light does)
    const light = this.hooks.lightAhead(pos.x, pos.z, yaw) - halfLength;
    const queue = light > -1 && light < 90;
    this.waited = queue ? 0 : this.why ? this.waited + delta : Math.abs(speed) > 3 ? 0 : this.waited;
    this.nosing = Math.max(0, this.nosing - delta);
    // (those going across in front never end on a busy street: after a while it noses out, and they give way)
    if (crossing && !arc) {
      if (this.waited > 3.5) {
        this.waited = 0;
        this.nosing = 6;
        // (nose to its side already: back a little first)
        if (tight) {
          this.backing = 1;
          this.side = 0;
        }
      }
    } else if (this.waited > (arc ? 9 : 4.5) && this.backing <= 0 && this.why !== 'Waiting to turn back') {
      this.waited = 0;
      this.backing = 1.3;
      this.side = 0;
      this.round = 7;
      this.way = -this.way;
    }
    if (light > -1 && light < 40) {
      const room = Math.sqrt(2 * SLOWING * Math.max(0, light - 0.5));
      if (room < limit) {
        limit = room;
        if (room < 1.5) this.why = 'Waiting at the light';
      }
    }

    // Held against something it cannot see: back off with the wheel over, and try again
    if (this.backing > 0) {
      this.backing -= delta;
      o.brake = true;
      o.wheel = this.side;
      return o;
    }
    this.stuck = limit > 2 && Math.abs(speed) < 0.4 ? this.stuck + delta : 0;
    if (this.stuck > 1.8) {
      this.stuck = 0;
      if (this.round > 0) this.way = -this.way;
      this.backing = 1.5;
      this.side = -Math.sign(off || 1);
    }
    o.wheel = Math.max(-1, Math.min(1, off * 2.1));
    if (speed > limit + 0.4) o.brake = speed > 0.3;
    else if (speed < limit - 0.2) o.gas = true;
    return o;
  }
}
