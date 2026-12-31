import * as THREE from 'three';
import { buildKitCar } from '../world/vehicles/KitCar';
import { Bodies, touchesCar, type CarBody } from '../world/Bodies';

/**
 * A jeep that comes after the player. It drives over the ground the player has just driven over, so
 * wherever they can go it can follow; it swings out round the traffic, shoves aside what it cannot
 * go round, and every so often puts its foot down and tries to ram them.
 */
export interface Quarry {
  x: number;
  z: number;
  yaw: number;
  speed: number;
}

const HALF = 2.5;
/** Bumper to bumper, from the middle of one to the middle of the other */
const TOUCH = 5.3;

export class Chaser {
  public readonly group: THREE.Group;
  public gap = 60;
  public speed = 18;
  public yaw = 0;
  /** Called when it runs into the back of them, and when it hits somebody else */
  public onRam: (() => void) | null = null;
  /** Its foot goes down (time to change lane), and it comes at where they no longer are */
  public onCharge: (() => void) | null = null;
  public onMiss: (() => void) | null = null;
  private lane = 0;
  public onSmash: ((metres: number) => void) | null = null;
  /** Hangs back this far and does nothing yet (null: comes for them) */
  public shadow: number | null = null;
  /** It gives up: brakes and stands where it is */
  public over = false;
  private readonly trail: Array<{ x: number; z: number; s: number }> = [];
  private s = 0;
  private off = 0;
  private want = 0;
  private look = 0;
  private mood: 'follow' | 'charge' = 'follow';
  private moodFor = 5;
  private rested = 0;
  private readonly body: CarBody = { x: 0, z: 0, yaw: 0, halfWidth: 1, halfLength: HALF };
  private readonly source = {
    cars: (x: number, z: number, range: number, out: CarBody[]) => {
      if (Math.abs(this.body.x - x) < range + 3 && Math.abs(this.body.z - z) < range + 3) out.push(this.body);
    },
  };

  constructor(behind: { x: number; z: number }, quarry: Quarry) {
    this.group = buildKitCar('gwagon', 0x08090b, { light: true }).group;
    this.group.name = 'the black jeep';
    this.trail.push({ ...behind, s: 0 });
    this.follow(quarry);
    this.place();
    Bodies.add(this.source);
  }

  /** The ground they have driven over since it last looked */
  private follow(q: Quarry): void {
    const last = this.trail[this.trail.length - 1];
    const d = Math.hypot(q.x - last.x, q.z - last.z);
    if (d < 1.2) return;
    this.trail.push({ x: q.x, z: q.z, s: last.s + d });
    if (this.trail.length > 900) this.trail.splice(0, 300);
  }

  private at(s: number): { x: number; z: number; dx: number; dz: number } {
    const t = this.trail;
    let i = 1;
    for (let hi = t.length - 1; i < hi;) {
      const mid = (i + hi) >> 1;
      if (t[mid].s < s) i = mid + 1;
      else hi = mid;
    }
    const a = t[i - 1] ?? t[0];
    const b = t[i] ?? a;
    const len = b.s - a.s || 1;
    const k = THREE.MathUtils.clamp((s - a.s) / len, 0, 1);
    return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k, dx: (b.x - a.x) / len, dz: (b.z - a.z) / len };
  }

  private place(): void {
    // Its middle over the line between two points of the way, so it turns as a car does
    const back = this.at(Math.max(0, this.s - 1.5));
    const front = this.at(this.s + 1.5);
    const dx = front.x - back.x;
    const dz = front.z - back.z;
    const l = Math.hypot(dx, dz) || 1;
    const x = (front.x + back.x) / 2 - (dz / l) * this.off;
    const z = (front.z + back.z) / 2 + (dx / l) * this.off;
    const to = Math.atan2(dx, dz) - THREE.MathUtils.clamp((this.want - this.off) * 0.09, -0.22, 0.22);
    this.yaw += Math.atan2(Math.sin(to - this.yaw), Math.cos(to - this.yaw)) * 0.4;
    this.group.position.set(x, 0, z);
    this.group.rotation.y = this.yaw;
    this.body.x = x;
    this.body.z = z;
    this.body.yaw = this.yaw;
    this.body.speed = this.speed;
  }

  /** Is this much to the side of its way free for the next stretch? */
  private free(off: number): boolean {
    for (let d = 3; d <= 26; d += 2.5) {
      if (this.s + d > this.trail[this.trail.length - 1].s - TOUCH) break;
      const p = this.at(this.s + d);
      const x = p.x - p.dz * off;
      const z = p.z + p.dx * off;
      for (const c of Bodies.carsNear(x, z, 5)) if (c !== this.body && touchesCar(x, z, 1.05, c)) return false;
    }
    return true;
  }

  /** `can`: is this spot road it may drive on? */
  public update(delta: number, q: Quarry, can: (x: number, z: number) => boolean): void {
    this.follow(q);
    const end = this.trail[this.trail.length - 1];
    this.gap = end.s - this.s + Math.hypot(q.x - end.x, q.z - end.z);
    this.moodFor -= delta;
    this.rested += delta;
    if (this.moodFor <= 0) {
      this.mood = this.mood === 'follow' ? 'charge' : 'follow';
      this.moodFor = this.mood === 'charge' ? 6 : 4 + Math.random() * 3.5;
      if (this.mood === 'charge' && this.shadow === null && !this.over) {
        this.lane = q.x;
        this.onCharge?.();
      }
    }
    // Out of its line while it comes: it brakes, and has to begin again
    if (this.mood === 'charge' && this.shadow === null && !this.over && this.gap < 14 && Math.abs(q.yaw) < 0.5 && Math.abs(q.x - this.lane) > 2.1) {
      this.mood = 'follow';
      this.moodFor = 5 + Math.random() * 3;
      this.speed = Math.max(0, this.speed - 9);
      this.onMiss?.();
    }
    if (this.shadow !== null) this.mood = 'follow';
    const keep = this.shadow ?? (this.mood === 'charge' ? TOUCH - 1 : 17);
    // Never left far behind, never faster than would look silly
    let top = THREE.MathUtils.clamp(Math.abs(q.speed) + (this.gap - keep) * 0.42, 0, Math.max(27, Math.abs(q.speed) + 9));
    if (this.over) top = 0;
    this.speed += THREE.MathUtils.clamp(top - this.speed, -13 * delta, 8.5 * delta);
    this.look -= delta;
    if (this.look <= 0) {
      this.look = 0.25;
      const here = this.at(this.s + 6);
      const road = (o: number) => o === 0 || can(here.x - here.dz * o, here.z + here.dx * o);
      const ways = [0, this.want, 2.6, -2.6, 3.4, -3.4].filter(road);
      this.want = ways.find((o) => this.free(o)) ?? 0;
    }
    this.off += THREE.MathUtils.clamp(this.want - this.off, -3.2 * delta, 3.2 * delta);
    this.s = Math.min(this.s + this.speed * delta, end.s + Math.hypot(q.x - end.x, q.z - end.z) - TOUCH);
    if (this.s < 0) this.s = 0;
    this.place();
    this.gap = end.s - this.s + Math.hypot(q.x - end.x, q.z - end.z);
    // Into the back of them
    if (!this.over && this.mood === 'charge' && this.gap < TOUCH + 0.6 && this.rested > 3 && Math.abs(this.off) < 1.4) {
      this.rested = 0;
      this.mood = 'follow';
      this.moodFor = 5 + Math.random() * 3;
      this.speed = Math.max(0, this.speed - 7);
      this.onRam?.();
    }
    // What it could not go round goes flying
    if (this.speed > 5) {
      const fx = Math.sin(this.yaw);
      const fz = Math.cos(this.yaw);
      const nx = this.body.x + fx * HALF;
      const nz = this.body.z + fz * HALF;
      for (const c of Bodies.carsNear(nx, nz, 5)) {
        if (c === this.body || !c.shoved || !touchesCar(nx, nz, 0.9, c)) continue;
        const side = Math.sign((c.x - nx) * fz - (c.z - nz) * fx) || 1;
        c.shoved.shove(c.ref, { x: fx * this.speed * 0.55 + fz * side * 3, z: fz * this.speed * 0.55 - fx * side * 3, atX: nx, atZ: nz });
        this.speed *= 0.72;
        this.onSmash?.(Math.hypot(q.x - nx, q.z - nz));
        break;
      }
    }
  }

  /** Left this far behind (they were set on their way again): the ground between is theirs to make up */
  public fallBack(metres: number): void {
    const end = this.trail[this.trail.length - 1].s;
    this.s = Math.max(0, end - metres);
    this.speed = 14;
    this.off = this.want = 0;
    this.mood = 'follow';
    this.moodFor = 5;
    this.place();
  }

  public dispose(): void {
    Bodies.remove(this.source);
    this.group.removeFromParent();
  }
}
