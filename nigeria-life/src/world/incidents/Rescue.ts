import * as THREE from 'three';
import { touchesCar, type CarBody } from '../Bodies';
import type { CityPopulation } from '../population/CityPopulation';
import { convoyCar, type ConvoyCar } from '../convoy/Convoys';
import type { SkinnedAnimState, StreetLook } from '../../graphics/people/SkinnedCharacter';
import { Ambulance, Lamps, Arms, between, Medic, smooth, Stretcher, turnTo, VAN } from './Ambulance';
import { approach, Follower, roadAt, type Leg, RescueDriver, wayIn, wayOut, type Hospital, type RoadHooks, type Spot } from './RescueWay';

/**
 * An ambulance's call, from the road in to the hospital's door. It comes along the road and stops just
 * past them. The back doors open, the two paramedics get down, one pushing the stretcher out to the other,
 * its legs dropping as it leaves the floor. One goes to the head, the other wheels it alongside and
 * lowers it; they see to them, take them under the shoulders and the legs, lift them across together, raise
 * the stretcher, draw a blanket over. Wheeled back, in, the doors pulled shut, and away along the roads to
 * the nearest hospital, where they are brought out again and taken in at the door.
 *
 * Each step goes on when it is done (everyone where they should be), not by a clock.
 */

/** What a paramedic wears: the green of the service from collar to ankle, black boots */
const LOOKS: StreetLook[] = [
  { gender: 'male', skinTone: '#4a2c1d', outfit: 'traffic_warden', outfitColor: 0x219653, bottom: 'chinos', trousersColor: 0x14532d, shoes: 'boots', shoeColor: 0x111111 },
  { gender: 'female', skinTone: '#6b4226', outfit: 'corporate_shirt', outfitColor: 0x219653, bottom: 'chinos', trousersColor: 0x14532d, shoes: 'boots', shoeColor: 0x111111 },
];

/** An ambulance's crew and what they bring: made once and sent out again for the next call */
export interface Crew {
  ambulance: Ambulance;
  police: ConvoyCar;
  policeLamps: Lamps;
  stretcher: Stretcher;
  medics: [Medic, Medic];
}

export const newCrew = (): Crew => {
  const police = convoyCar('patrol');
  const { max } = new THREE.Box3().setFromObject(police.group);
  const policeLamps = new Lamps(police.group, { half: police.length / 2, side: 0.62, head: 0.86, tail: 0.95, roof: max.y - 0.04, roofZ: 0, roofSide: 0.32 });
  return { ambulance: new Ambulance(), police, policeLamps, stretcher: new Stretcher(), medics: [new Medic(LOOKS[0]), new Medic(LOOKS[1])] };
};

export interface RescueHooks extends RoadHooks {
  ground(x: number, z: number): number;
  bodies(x: number, z: number, range: number, out: CarBody[]): void;
  /** One of the paramedics says something, over their head */
  say(x: number, z: number): void;
  /** After dark? */
  night(): boolean;
}

/** The person lying there: the middle of the body, which way the head is, half their length */
export interface Lying extends Spot {
  hx: number;
  hz: number;
  half: number;
}

type Step = 'open' | 'out' | 'over' | 'kneel' | 'see' | 'lift' | 'raise' | 'cover' | 'back' | 'in' | 'climb' | 'shut' | 'ward';
export type Stage = 'coming' | 'stopped' | 'leaving' | 'arrived' | 'gone';

/** Where the stretcher stands behind the open doors, and where in the van it is kept (its middle, in the van's frame) */
const BEHIND = -4.4;
const STOWED = -0.8;
/** Its legs out by this much, its deck is just above someone lying beside it */
const LOW = 0.36;
/** Where whoever has hold of it stands: at the head end, and behind the push bar */
const HEAD = 1.27;
const BAR = 1.33;
/** How far to the side of them it stands */
const BESIDE = 0.8;
/** How far behind the ambulance the police keep */
const POLICE = 16;

export class Rescue {
  public stage: Stage = 'coming';
  /** Seconds in this stage */
  public t = 0;
  public loaded = false;
  public readonly crew: Crew;
  public readonly ambulance: Ambulance;
  public readonly police: ConvoyCar | null;
  public readonly medics: readonly Medic[];
  public hospital: (Hospital & { yaw: number }) | null = null;
  /** What it is doing where it has stopped (for tests) */
  public step: Step = 'open';
  public driver: RescueDriver;
  public onHere: (() => void) | null = null;
  public onLoaded: (() => void) | null = null;
  public onDelivered: (() => void) | null = null;

  private readonly hooks: RescueHooks;
  private readonly crowd: CityPopulation;
  private readonly id: number;
  private readonly lying: Lying;
  /** Seconds in this step */
  private s = 0;
  private said = 0;
  /** Which way the van stands where it has stopped */
  private yaw: number;
  /** The stretcher: its middle, heading, and legs */
  private sx = 0;
  private sz = 0;
  private syaw = 0;
  private su = 1;
  /** The height of what it stands on */
  private ground: number | null = null;
  /** Where a move of it began */
  private from = { x: 0, z: 0, yaw: 0, u: 1 };
  /** From the body across to the side the stretcher is on */
  private readonly px: number;
  private readonly pz: number;
  /** On the stretcher: they go where it goes */
  private carried = false;
  private theirs: Arms | null = null;
  private tucked = 0;
  private readonly a = new THREE.Vector3();
  private readonly b = new THREE.Vector3();

  constructor(crew: Crew, hooks: RescueHooks, o: { crowd: CityPopulation; id: number; lying: Lying; box: CarBody; yaw: number; bad: boolean; came: readonly Spot[] }) {
    this.crew = crew;
    this.hooks = hooks;
    this.crowd = o.crowd;
    this.id = o.id;
    this.lying = o.lying;
    this.ambulance = crew.ambulance;
    this.police = o.bad ? crew.police : null;
    this.medics = crew.medics;
    this.yaw = approach(hooks, o.lying, o.yaw);
    const stop = this.stopFor(o.box);
    // The stretcher stands on the van's side of them
    const across = (stop.x - o.lying.x) * o.lying.hz - (stop.z - o.lying.z) * o.lying.hx;
    const side = Math.sign(across) || 1;
    this.px = o.lying.hz * side;
    this.pz = -o.lying.hx * side;
    this.driver = new RescueDriver(wayIn(hooks, stop, this.yaw, o.came), hooks, hooks.bodies, 11);
    this.driver.awaited = true;
    if (this.police) this.tail = new Follower(this.driver, POLICE, this.police.length / 2, hooks.bodies);
    crew.stretcher.group.visible = false;
    crew.stretcher.cover(0);
    crew.ambulance.open(0);
    for (const m of crew.medics) m.act(0, false);
    this.placeCars();
  }

  /** Just past them along the road, clear of them and of the player's car, room behind the doors for the stretcher */
  private stopFor(box: CarBody): Spot {
    const { lying, yaw } = this;
    const [fx, fz] = [Math.sin(yaw), Math.cos(yaw)];
    const across = (x: number, z: number) => x * fz - z * fx;
    const me = across(lying.x, lying.z);
    const car = across(box.x, box.z);
    const side = Math.sign(me - car) || 1;
    const ahead = Math.abs(lying.hx * fx + lying.hz * fz) * lying.half + 0.35 + 3.1 + VAN.half;
    const spot = (more: number, lane: number) => ({ x: lying.x + fx * (ahead + more) + fz * (lane - me), z: lying.z + fz * (ahead + more) - fx * (lane - me) });
    // Nor against a parked car, nor with one between it and them
    const near: CarBody[] = [];
    this.hooks.bodies(lying.x + fx * 6, lying.z + fz * 6, 26, near);
    const parked = near.filter((c) => c.parked && c.halfWidth > 0.5);
    // (as far back as past the player's car)
    const past = Math.max(15, ahead + (lying.x - box.x) * fx + (lying.z - box.z) * fz + box.halfLength + 3);
    const free = (p: Spot, clear: boolean) => {
      for (let back = -4.5; back <= past; back += 1.5) {
        const [x, z] = [p.x - fx * back, p.z - fz * back];
        if (!this.hooks.canDrive(x, z) || touchesCar(x, z, 1.05, box) || (clear && parked.some((c) => touchesCar(x, z, 1.04, c)))) return false;
      }
      return true;
    };
    // On its own side of the road if it can, not across the way of those coming the other way
    const road = roadAt(this.hooks.roads() ?? [], lying.x, lying.z, yaw);
    // (at a crossing, the road it is coming along)
    const axis = Math.abs(fz) > 0.7 ? 'z' : 'x';
    const own = (this.hooks.roads() ?? []).find((r) => r.kind === 'carriageway' && r.axis === axis && lying.x > r.minX && lying.x < r.maxX && lying.z > r.minZ && lying.z < r.maxZ) ?? road;
    const middle = own?.axis === axis ? across((own.minX + own.maxX) / 2, (own.minZ + own.maxZ) / 2) : Infinity;
    const lanes = [me + side * 2.2, me + side * 3, car - side * (box.halfWidth + 1.9), me + side * 1.8, me - side * 1.8, me - side * 2.2, me - side * 3, me + side * 3.8];
    lanes.sort((a, b) => Number(a > middle - 1) - Number(b > middle - 1));
    // (in a street with no such place: against a parked car sooner than the player's)
    for (const clear of [true, false]) for (const more of [0, 2.5, 5, 8]) for (const lane of lanes) {
      const p = spot(more, lane);
      if (free(p, clear)) return p;
    }
    // Nowhere quite clear: in the road all the same, never off it
    const p = spot(0, me + side * 2.2);
    return road ? { x: THREE.MathUtils.clamp(p.x, road.minX + 1.3, road.maxX - 1.3), z: THREE.MathUtils.clamp(p.z, road.minZ + 1.3, road.maxZ - 1.3) } : p;
  }

  /** The things to be drawn */
  public get objects(): THREE.Object3D[] {
    return [this.ambulance.group, this.crew.stretcher.group, ...this.medics.map((m) => m.holder), ...(this.police ? [this.police.group] : [])];
  }

  /** Vehicles as boxes on the ground, for whoever must not drive or walk through them */
  public cars(out: CarBody[]): void {
    const still = this.stage === 'stopped' || this.stage === 'arrived';
    const p = this.ambulance.group;
    out.push({ x: p.position.x, z: p.position.z, yaw: p.rotation.y, halfWidth: VAN.wide, halfLength: VAN.half, parked: still, speed: still ? 0 : this.driver.speed });
    const c = this.police;
    if (c) out.push({ x: c.group.position.x, z: c.group.position.z, yaw: c.group.rotation.y, halfWidth: 1, halfLength: c.length / 2, parked: !this.policeSpeed, speed: this.policeSpeed });
  }

  /** Where the traffic must not come: the van, the police, and the crew at work in the road (added to `out`) */
  public guard(out: Spot[]): void {
    for (const c of [this.ambulance, this.police]) {
      if (!c) continue;
      const { position: p, rotation: r } = c.group;
      for (const d of [-0.98, -0.34, 0.34, 0.98]) {
        const at = { x: p.x + Math.sin(r.y) * d * (c.length / 2), z: p.z + Math.cos(r.y) * d * (c.length / 2) };
        if (this.stage === 'stopped' || this.stage === 'arrived' || !this.driver.goingBy(at.x, at.z)) out.push(at);
      }
    }
    // Nor where it is about to cut across
    if (this.stage === 'coming' || this.stage === 'leaving') this.driver.crossing(out);
    this.escort?.driver?.crossing(out);
    // Room behind it for the crew to work: whoever comes up behind stops well short
    if (this.stage === 'stopped' || (this.stage === 'coming' && this.driver.total - this.driver.gone < 30)) {
      const here = this.stage === 'stopped';
      const end = here ? this.ambulance.group.position : this.driver.end;
      const [fx, fz] = [Math.sin(this.yaw), Math.cos(this.yaw)];
      for (const back of [7, 10.5]) for (const side of here ? [-1.2, 1.2] : [0]) out.push({ x: end.x - fx * back + fz * side, z: end.z - fz * back - fx * side });
    }
    if (this.stage !== 'stopped' && this.stage !== 'arrived') return;
    for (const m of this.medics) if (m.holder.visible) out.push({ x: m.x, z: m.z });
    if (this.crew.stretcher.group.visible) out.push({ x: this.sx, z: this.sz });
    if (this.stage === 'stopped') out.push({ x: this.lying.x, z: this.lying.z });
  }

  /** At the hospital, the way across to its door that people are to leave open: from there, that way, so far */
  public get wayToDoor(): { x: number; z: number; dx: number; dz: number; far: number } | null {
    const h = this.hospital;
    if (this.stage !== 'arrived' || this.delivered || !h) return null;
    const from = this.step === 'ward' ? { x: this.sx, z: this.sz } : this.ambulance.at(0, BEHIND);
    return { ...from, dx: h.x - from.x, dz: h.z - from.z, far: Math.hypot(h.x - from.x, h.z - from.z) + 2 };
  }

  /** Is its siren going? */
  public get wailing(): boolean {
    return (this.stage === 'coming' || this.stage === 'leaving') && this.driver.speed > 0.5;
  }

  /** How fast the police car is going (nought where it stands) */
  private get policeSpeed(): number {
    const v = this.escort ? this.escort.driver?.speed ?? 0 : this.tail?.speed ?? 0;
    return v > 0.4 ? v : 0;
  }
  /** Is its siren going (for the traffic to stay over till it is past too)? */
  public get chasing(): boolean {
    return !!this.police && this.policeSpeed > 0.5;
  }

  public update(delta: number): void {
    this.t += delta;
    // (the police come up behind, after it has stopped too)
    if (this.stage !== 'gone') this.followOn(delta);
    const night = this.hooks.night();
    this.ambulance.lamps.show(night, this.stage !== 'arrived');
    if (this.police) this.crew.policeLamps.show(night, this.stage !== 'arrived');
    if (this.stage === 'coming' || this.stage === 'leaving') {
      const moved = this.driver.drive(delta, this.stage === 'coming' ? 14 : 16.5);
      this.ambulance.roll(moved, this.driver.steer);
      this.placeCars();
      if (this.stage === 'leaving') this.escortOn(delta);
      if (this.stage === 'leaving') this.aboard();
      if (!this.driver.arrived) return;
      const on = this.legs.shift();
      if (on) {
        this.driver = this.at(on);
        return;
      }
      this.yaw = this.driver.yaw;
      this.stage = this.stage === 'coming' ? 'stopped' : 'arrived';
      this.t = 0;
      this.next('open');
      if (this.stage === 'stopped') this.onHere?.();
      else if (!this.hospital) this.stage = 'gone';
      return;
    }
    if (this.stage === 'gone') return;
    this.s += delta;
    this.work(delta);
  }

  /** Off the street: whoever is still with them is let go */
  public end(): void {
    this.stage = 'gone';
    this.theirs?.restore();
    this.theirs = null;
    if (this.crowd.casualty(this.id)?.state === 'carried') this.crowd.takeAway(this.id);
    this.crew.stretcher.group.visible = false;
    for (const m of this.medics) m.act(0, false);
  }

  /** The way out to a hospital, not turning through the cars parked there if there is one that does not */
  private wayFrom(at: Spot, yaw: number): ReturnType<typeof wayOut> {
    const near: CarBody[] = [];
    this.hooks.bodies(at.x, at.z, 70, near);
    const still = near.filter((c) => (c.parked || !c.speed) && c.halfWidth > 0.5 && c.shoved === undefined);
    const out = wayOut({ ...this.hooks, canDrive: (x, z) => this.hooks.canDrive(x, z) && !still.some((c) => touchesCar(x, z, 1.1, c)) }, at, yaw);
    return out.hospital ? out : wayOut(this.hooks, at, yaw);
  }

  /** The way out still to drive, after the stretch it is on */
  private legs: Array<Spot[] | Leg> = [];
  private at(way: Spot[] | Leg): RescueDriver {
    const driver = new RescueDriver(way, this.hooks, this.hooks.bodies, 0, 10);
    driver.patience = 25;
    return driver;
  }

  /** The police car, where it cannot simply follow: its own way, begun once the van is past it */
  private escort: { legs: Array<Spot[] | Leg>; driver: RescueDriver | null } | null = null;
  private escortOn(delta: number): void {
    const { escort, police } = this;
    if (!escort || !police || this.legs.length || this.driver.gone < 26) return;
    if (!escort.driver || escort.driver.arrived) {
      const on = escort.legs.shift();
      if (!on) return;
      escort.driver = this.at(on);
    }
    const d = escort.driver;
    d.drive(delta, 13);
    police.group.position.set(d.x, this.hooks.ground(d.x, d.z), d.z);
    police.group.rotation.y = d.yaw;
  }

  private tail: Follower | null = null;
  private followOn(delta: number): void {
    const { tail, police, hooks } = this;
    if (!tail || !police || this.escort) return;
    const p = this.ambulance.group.position;
    tail.follow(delta, p.x, p.z, this.stage === 'coming' || this.stage === 'leaving' ? this.driver.speed : 0);
    police.group.position.set(tail.x, hooks.ground(tail.x, tail.z), tail.z);
    police.group.rotation.y = tail.yaw;
  }

  private placeCars(): void {
    const { driver, ambulance, hooks } = this;
    ambulance.group.position.set(driver.x, hooks.ground(driver.x, driver.z), driver.z);
    ambulance.group.rotation.y = driver.yaw;
  }

  /** Near enough that the people round them have to make way for the van, and for the crew's work between its doors and them */
  public get near(): boolean {
    return this.stage === 'stopped' || (this.stage === 'coming' && this.t > 0.5 && this.driver.total - this.driver.gone < 45);
  }

  /** May someone looking on stand there? */
  public leaves(x: number, z: number): boolean {
    const [fx, fz] = [Math.sin(this.yaw), Math.cos(this.yaw)];
    const { lying, px, pz } = this;
    const end = this.driver.end;
    // The van's way in, the last stretch of it, and where it stands
    const [ax, az] = [x - end.x, z - end.z];
    const along = ax * fx + az * fz;
    if (Math.abs(ax * fz - az * fx) < 1.75 && along < 4 && along > (this.stage === 'coming' ? -46 : -VAN.half)) return false;
    // Round the person, the stretcher beside them, and between there and the doors
    const [bx, bz] = [x - lying.x, z - lying.z];
    const up = bx * lying.hx + bz * lying.hz;
    const out = bx * px + bz * pz;
    if (Math.abs(up) < lying.half + 1.3 && out > -1.45 && out < BESIDE + 1.1) return false;
    return !(along < -VAN.half && along > -VAN.half - 6 && Math.abs(ax * fz - az * fx) < 1.6);
  }

  private next(step: Step): void {
    this.step = step;
    this.s = 0;
    this.from = { x: this.sx, z: this.sz, yaw: this.syaw, u: this.su };
  }

  /** The stretcher set down where it now is; `inside`: going in or out of the van, on its line */
  /** The ground there as wheels and feet take it: up a kerb over `reach` metres to either side, not all at once */
  private eased(x: number, z: number, reach: number): number {
    const [fx, fz] = [Math.sin(this.syaw), Math.cos(this.syaw)];
    let sum = 0;
    for (let i = -4; i <= 4; i++) sum += this.hooks.ground(x + (fx * reach * i) / 4, z + (fz * reach * i) / 4);
    return sum / 9;
  }

  private setStretcher(delta: number, inside: number | null = null): void {
    const { stretcher } = this.crew;
    let y = this.ambulance.group.position.y;
    if (inside === null) {
      // (over a kerb it comes at sideways, too, it goes up smoothly)
      y = this.eased(this.sx, this.sz, 0.9);
      if (this.ground !== null) y = this.ground + THREE.MathUtils.clamp(y - this.ground, -0.7 * delta, 0.7 * delta);
    }
    this.ground = y;
    stretcher.group.visible = true;
    stretcher.place(this.sx, y, this.sz, this.syaw, this.su, inside === null ? undefined : (z) => inside + z - VAN.sill);
    if (this.carried) this.lay(delta);
  }

  /** Lying on the stretcher */
  private lay(delta: number): void {
    const at = this.crew.stretcher.at(0, 0, 0.02, this.a);
    this.crowd.carry(this.id, { x: at.x, z: at.z, y: at.y, yaw: this.syaw + Math.PI });
    this.tuck(delta, at.x, at.y, at.z, Math.sin(this.syaw), Math.cos(this.syaw), 1);
  }

  /** Their arms laid by their sides, `by` how much */
  private tuck(delta: number, x: number, y: number, z: number, hx: number, hz: number, by: number): void {
    const handle = this.crowd.models.handleOf(this.id);
    if (!handle) {
      this.theirs = null;
      return;
    }
    this.theirs ??= new Arms(handle.root);
    this.tucked += THREE.MathUtils.clamp(by - this.tucked, -1.6 * delta, 1.6 * delta);
    // Lying on their back, facing the way their feet point: their left is this way
    const [lx, lz] = [-hz, hx];
    const at = (side: number, v: THREE.Vector3) => v.set(x - hx * 0.13 + lx * side * 0.235, y + 0.09, z - hz * 0.13 + lz * side * 0.235);
    this.theirs.restore();
    this.theirs.reach([at(1, this.a), at(-1, this.b)], smooth(this.tucked), Math.atan2(-hx, -hz), 0.1);
  }

  /** Shut in the back, on the road */
  private aboard(): void {
    const p = this.ambulance.at(0, STOWED);
    this.crowd.carry(this.id, { x: p.x, z: p.z, y: this.ambulance.group.position.y + VAN.floor + 0.25, yaw: this.yawNow + Math.PI });
  }

  private get yawNow(): number {
    return this.ambulance.group.rotation.y;
  }

  /** A paramedic in the van or getting down from it or up into it: at (x, z) in its frame, stooping under the roof */
  private inVan(m: Medic, x: number, z: number, facing: number, moving: number, squat = false): void {
    const p = this.ambulance.at(x, z);
    const base = this.ambulance.group.position.y;
    const y = base + VAN.floor * smooth(between(-3.5, -2.9, z));
    const clip: SkinnedAnimState = squat ? 'kneel' : moving > 0.05 ? (z > -3.2 ? 'crouch_walk' : 'walk') : 'kneel';
    m.stand(p.x, y, p.z, this.yaw + facing, clip, moving);
  }

  /** A back door's handle, inside, for a hand on it */
  private doorHand(side: 1 | -1, out: THREE.Vector3): THREE.Vector3 {
    const swing = 1.86 * this.ambulance.doorsOpen;
    const p = this.ambulance.at(side * (0.85 - 0.62 * Math.cos(swing)), -2.84 - 0.62 * Math.sin(swing));
    return out.set(p.x, this.ambulance.group.position.y + 1.3, p.z);
  }

  /** Hands on the stretcher: the bar at the back, or the edge at the head */
  private holdOn(m: Medic, end: 'bar' | 'head' | 'behind'): void {
    const { stretcher } = this.crew;
    if (end === 'bar') m.grip(stretcher.at(0.24, 0.12, -0.96, this.a), stretcher.at(-0.24, 0.12, -0.96, this.b));
    // (walking ahead of it, the bar held behind them)
    else if (end === 'behind') m.grip(stretcher.at(-0.2, 0.12, -0.96, this.a), stretcher.at(0.2, 0.12, -0.96, this.b));
    else m.grip(stretcher.at(-0.24, 0, 0.98, this.a), stretcher.at(0.24, 0, 0.98, this.b));
  }

  /** Someone at one end of the stretcher, going with it (`along` the stretcher from its middle, `facing` relative to it) */
  private with(m: Medic, along: number, facing: number, speed: number, across = 0): void {
    const c = Math.cos(this.syaw), s = Math.sin(this.syaw);
    const [x, z] = [this.sx + s * along + c * across, this.sz + c * along - s * across];
    m.stand(x, this.eased(x, z, 0.35), z, this.syaw + facing, speed > 0.12 ? 'walk' : 'idle', speed);
  }

  private work(delta: number): void {
    const { ambulance, crew, lying, s } = this;
    const [ada, bisi] = crew.medics;
    const ready = !!ada.handle && !!bisi.handle;
    const van = this.yaw;
    const ground = (p: Spot) => this.hooks.ground(p.x, p.z);
    const hospital = this.stage === 'arrived';
    const behind = ambulance.at(0, BEHIND);
    const line = (z: number) => { const p = ambulance.at(0, z); [this.sx, this.sz, this.syaw] = [p.x, p.z, van]; };
    let shown = true;
    switch (this.step) {
      // The doors pushed open from inside, one of them stooping behind them, the other at the head of the stretcher
      case 'open': {
        if (s < 0.05) {
          this.said = hospital ? 9 : this.said;
          this.carried = hospital;
        }
        // (nobody to do it until the crew's models have come)
        if (!ready && s > 0.4 && s < 6) this.s = 0.4;
        const u = smooth(between(0.5, 1.9, this.s));
        ambulance.open(u);
        this.su = 1;
        line(STOWED);
        this.setStretcher(delta, STOWED);
        this.inVan(ada, 0, -2.3, Math.PI, 0, true);
        this.inVan(bisi, 0, 0.55, Math.PI, 0, true);
        if (u < 0.75) ada.grip(this.doorHand(-1, this.a), this.doorHand(1, this.b));
        if (this.s > 2) this.next('out');
        break;
      }
      // Down on the road, then the stretcher after them: pushed from inside, taken by the bar, its legs dropping as it clears the sill
      case 'out': {
        const down = between(0, 1.1, s);
        const z = STOWED + (BEHIND - STOWED) * smooth(between(0.9, 4.1, s));
        const v = Math.abs(z - (STOWED + (BEHIND - STOWED) * smooth(between(0.9, 4.1, s - delta)))) / Math.max(delta, 1e-3);
        line(z);
        this.setStretcher(delta, z);
        const ahead = Math.min(-2.3 - 1.35 * smooth(down), z - 1.5);
        this.inVan(ada, 0, ahead, down < 1 ? Math.PI : turnTo(0, Math.PI, smooth(between(1.5, 2.3, s))), down < 1 ? 1.2 : ahead < -3.66 ? v : 0);
        if (down >= 1 && ahead > -3.66) ada.stand(ada.x, ambulance.group.position.y, ada.z, van + turnTo(0, Math.PI, smooth(between(1.5, 2.3, s))), 'idle');
        if (z < -1.95) this.holdOn(ada, 'behind');
        this.inVan(bisi, 0, Math.max(-2.55, z + 1.42), Math.PI, z + 1.42 > -2.55 ? v : 0, false);
        if (z + 1.42 > -2.75) this.holdOn(bisi, 'head');
        if (s > 4.15) this.next(hospital ? 'ward' : 'over');
        break;
      }
      // One goes to their head; the other wheels the stretcher alongside
      case 'over': {
        const to = { x: lying.x + this.px * BESIDE, z: lying.z + this.pz * BESIDE, yaw: Math.atan2(lying.hx, lying.hz) };
        this.move(to, 1.25, delta);
        this.setStretcher(delta);
        const v = this.rate;
        this.with(ada, -1.5, Math.PI, v);
        this.holdOn(ada, 'behind');
        const there = this.toHead(bisi, delta, 'kneel');
        if (this.moved >= 1 && (there || s > 9)) this.next('kneel');
        break;
      }
      // The stretcher let down beside them, and round to their other side
      case 'kneel': {
        this.su = 1 + (LOW - 1) * smooth(between(0, 0.9, s));
        this.setStretcher(delta);
        this.toHead(bisi, delta, 'kneel');
        this.steady(bisi);
        let there = false;
        if (s < 0.9) {
          this.with(ada, -1.42, turnTo(Math.PI, 0, smooth(between(0, 0.5, s))), 0);
          this.holdOn(ada, 'bar');
        } else there = this.toSide(ada, delta);
        if (there || s > 7) this.next('see');
        break;
      }
      // Seeing to them: the neck held still, the pulse, the chest
      case 'see': {
        this.setStretcher(delta);
        this.toHead(bisi, delta, 'kneel');
        this.steady(bisi);
        this.toSide(ada, delta);
        const y = this.hooks.ground(lying.x, lying.z);
        const press = Math.sin(s * 5) * 0.02;
        const wrist = between(1.8, 2.4, s) - between(3.4, 4, s);
        const spot = (up: number, out: number, h: number, v: THREE.Vector3) => v.set(lying.x + lying.hx * up - this.px * out, y + h, lying.z + lying.hz * up - this.pz * out);
        ada.grip(spot(0.3 - wrist * 0.38, 0.02 + wrist * 0.16, 0.24 - wrist * 0.08 + press, this.a), spot(0.18 - wrist * 0.22, 0.05 + wrist * 0.14, 0.23 - wrist * 0.08 - press, this.b));
        if (this.said === 0 || (this.said === 1 && s > 2.4)) {
          this.said += 1;
          const m = this.said === 1 ? bisi : ada;
          this.hooks.say(m.x, m.z);
        }
        if (s > 4.6) this.next('lift');
        break;
      }
      // Under the shoulders and the legs, up together, across, and down onto it
      case 'lift': {
        this.setStretcher(delta);
        const feet = { x: lying.x - lying.hx * (lying.half + 0.42), z: lying.z - lying.hz * (lying.half + 0.42) };
        const head = { x: lying.x + lying.hx * (lying.half + 0.38), z: lying.z + lying.hz * (lying.half + 0.38) };
        const up = Math.atan2(lying.hx, lying.hz);
        const y0 = this.hooks.ground(lying.x, lying.z);
        if (!this.lifting) {
          this.steady(bisi);
          this.toHead(bisi, delta, 'kneel');
          const there = ada.walk(feet.x, ground(feet), feet.z, up, 'kneel', delta, [{ x: lying.x, z: lying.z, r: 0.75 }]);
          if (!there && s < 6) break;
          this.lifting = true;
          this.s = 0;
          break;
        }
        const over = smooth(between(1.5, 2.9, s));
        const rise = smooth(between(0.7, 1.6, s)) * 0.56 - smooth(between(2.8, 3.6, s)) * (0.56 - (Stretcher.deckAt(LOW) - 0.02));
        const at = { x: lying.x + this.px * BESIDE * over, z: lying.z + this.pz * BESIDE * over };
        const y = y0 + 0.02 + Math.max(0, rise);
        this.crowd.carry(this.id, { x: at.x, z: at.z, y, yaw: up + Math.PI });
        this.tuck(delta, at.x, y, at.z, lying.hx, lying.hz, 1);
        const [ox, oz] = [this.px * BESIDE * over, this.pz * BESIDE * over];
        const going = s > 1.5 && s < 2.9;
        const clip: SkinnedAnimState = going ? 'crouch_walk' : 'kneel';
        bisi.stand(head.x + ox, ground(head), head.z + oz, up + Math.PI, clip);
        ada.stand(feet.x + ox, ground(feet), feet.z + oz, up, clip);
        this.under(bisi, at, y, lying.half - 0.36, 0.17, 1);
        this.under(ada, at, y, -lying.half + 0.2, 0.1, -1);
        if (s > 3.9) {
          this.lifting = false;
          this.carried = true;
          this.next('raise');
        }
        break;
      }
      // Up to its full height, one at each end
      case 'raise': {
        this.su = LOW + (1 - LOW) * smooth(between(0.3, 1.4, s));
        this.setStretcher(delta);
        const clip: SkinnedAnimState = s < 0.35 ? 'kneel' : 'idle';
        this.with(bisi, HEAD, Math.PI, 0);
        this.with(ada, -BAR, 0, 0);
        for (const m of [ada, bisi]) if (clip === 'kneel') m.stand(m.x, m.holder.position.y, m.z, m.holder.rotation.y, clip);
        this.holdOn(ada, 'bar');
        this.holdOn(bisi, 'head');
        if (s > 1.6) this.next('cover');
        break;
      }
      // The blanket drawn up over them, while the other goes ahead and climbs in
      case 'cover': {
        this.setStretcher(delta);
        const side = this.outer;
        const u = smooth(between(1.1, 2.3, s));
        crew.stretcher.cover(u);
        const c = Math.cos(this.syaw), n = Math.sin(this.syaw);
        const [ax, az] = [c * side * 0.7 + n * -0.35, -n * side * 0.7 + c * -0.35];
        const stand = { x: this.sx + ax, z: this.sz + az };
        ada.walk(stand.x, ground(stand), stand.z, this.syaw - (side * Math.PI) / 2, 'idle', delta, [{ x: this.sx - n * 0.9, z: this.sz - c * 0.9, r: 0.55 }]);
        if (s > 0.9) {
          const edge = -0.78 + 1.16 * u;
          ada.grip(crew.stretcher.at(side * (side < 0 ? 0.24 : 0.1), 0.24, edge, this.a), crew.stretcher.at(side * (side < 0 ? 0.1 : 0.24), 0.24, edge, this.b));
        }
        this.climbIn(bisi, delta);
        if (s > 2.6) this.next('back');
        break;
      }
      // Wheeled back to the doors, once there is someone up there to take it
      case 'back': {
        const c = Math.cos(this.syaw), n = Math.sin(this.syaw);
        const aboard = this.climbIn(bisi, delta);
        const bar = { x: this.sx - n * BAR, z: this.sz - c * BAR };
        if (!this.pushing) {
          this.setStretcher(delta);
          this.pushing = (ada.walk(bar.x, ground(bar), bar.z, this.syaw, 'idle', delta, [{ x: this.sx, z: this.sz, r: 0.62 }]) || s > 4) && (aboard || s > 7);
          if (this.pushing) this.s = 0;
          break;
        }
        this.move({ ...behind, yaw: van }, 1.15, delta);
        this.setStretcher(delta);
        this.with(ada, -BAR - 0.08, 0, this.rate);
        this.holdOn(ada, 'bar');
        if (this.moved >= 1) {
          this.pushing = false;
          this.next('in');
        }
        break;
      }
      // In over the sill, its legs folding under it, one pushing and one drawing it in
      case 'in': {
        const at = (t: number) => BEHIND + (STOWED - BEHIND) * smooth(between(0.2, 3.4, t));
        const z = at(s);
        const v = (z - at(s - delta)) / Math.max(delta, 1e-3);
        line(z);
        this.setStretcher(delta, z);
        const stand = Math.min(z - 1.5, -3.6);
        const p = ambulance.at(0, stand);
        ada.stand(p.x, ambulance.group.position.y, p.z, van, stand > -3.61 || v < 0.12 ? 'idle' : 'walk', v);
        if (z < -1.75) this.holdOn(ada, 'bar');
        this.inVan(bisi, 0, Math.max(-2.3, z + 1.4), Math.PI, z + 1.4 > -2.3 ? v : 0);
        if (z + 1.4 > -2.6) this.holdOn(bisi, 'head');
        if (s > 3.5) this.next('climb');
        break;
      }
      // Up after it
      case 'climb': {
        line(STOWED);
        this.setStretcher(delta, STOWED);
        const u = smooth(between(0, 1.3, s));
        this.inVan(ada, 0, -3.6 + 1.3 * u, turnTo(0, Math.PI, smooth(between(0.9, 1.7, s))), u < 1 ? 1 : 0, u >= 1);
        this.inVan(bisi, 0, 0.6, Math.PI, 0, true);
        if (s > 1.8) this.next('shut');
        break;
      }
      // The doors pulled to, and away
      case 'shut': {
        line(STOWED);
        this.setStretcher(delta, STOWED);
        ambulance.open(1 - smooth(between(0.2, 1.4, s)));
        this.inVan(ada, 0, -2.3, Math.PI, 0, true);
        this.inVan(bisi, 0, 0.6, Math.PI, 0, true);
        if (s < 1.4) ada.grip(this.doorHand(-1, this.a), this.doorHand(1, this.b));
        if (s < 1.9) break;
        shown = false;
        crew.stretcher.group.visible = false;
        this.loaded = true;
        this.onLoaded?.();
        const out = this.wayFrom({ x: ambulance.group.position.x, z: ambulance.group.position.z }, this.yaw);
        this.hospital = out.hospital;
        this.legs = [...out.turn, out.way];
        this.driver = this.at(this.legs.shift()!);
        // (it turns round in the road: the police car waits its turn, and does the same)
        if (out.turn.length && this.police) {
          const { x, z } = this.police.group.position;
          const theirs = this.wayFrom({ x, z }, this.police.group.rotation.y);
          this.escort = { legs: [...theirs.turn, theirs.way], driver: null };
        }
        this.stage = 'leaving';
        this.t = 0;
        break;
      }
      // At the hospital: wheeled across to the door, and in
      case 'ward': {
        const h = this.hospital!;
        const [dx, dz] = [h.x - this.from.x, h.z - this.from.z];
        const far = Math.hypot(dx, dz) || 1;
        // (their feet first, the way it came out: the one at the bar goes ahead)
        this.move({ x: h.x + (dx / far) * 3, z: h.z + (dz / far) * 3, yaw: Math.atan2(-dx, -dz) }, 1.35, delta);
        this.setStretcher(delta);
        this.with(ada, -1.5, Math.PI, this.rate);
        this.holdOn(ada, 'behind');
        if (s < 1.4) this.inVan(bisi, 0, -2.55 - 1.2 * smooth(between(0, 1, s)), Math.PI, 1.1);
        else {
          const c = Math.cos(this.syaw), n = Math.sin(this.syaw);
          const p = { x: this.sx + n * HEAD, z: this.sz + c * HEAD };
          bisi.walk(p.x, ground(p), p.z, this.syaw + Math.PI, 'idle', delta * 1.15);
          if (Math.hypot(bisi.x - p.x, bisi.z - p.z) < 0.35) {
            this.with(bisi, HEAD + 0.08, Math.PI, this.rate);
            this.holdOn(bisi, 'head');
          }
        }
        if (this.moved < 1) break;
        shown = false;
        if (!this.delivered) {
          this.delivered = true;
          this.theirs?.restore();
          this.theirs = null;
          this.carried = false;
          this.crowd.takeAway(this.id);
          this.onDelivered?.();
        }
        crew.stretcher.group.visible = false;
        break;
      }
    }
    ada.act(delta, shown);
    bisi.act(delta, shown);
  }

  public delivered = false;
  private lifting = false;
  private pushing = false;
  private moved = 0;
  private rate = 0;

  /** The stretcher wheeled from where this step began to there, turning as it goes: easily off, easily to a stop */
  private move(to: { x: number; z: number; yaw: number }, speed: number, delta: number): void {
    const { from } = this;
    const far = Math.hypot(to.x - from.x, to.z - from.z);
    const turn = Math.abs(Math.atan2(Math.sin(to.yaw - from.yaw), Math.cos(to.yaw - from.yaw)));
    // (a longer way is taken at a brisker walk)
    const time = Math.max(0.6, (far / (speed * THREE.MathUtils.clamp(1 + (far - 2.5) * 0.09, 1, 1.5))) * 1.35, turn * 1.1);
    const u = smooth(between(0, time, this.s));
    this.rate = (far * Math.max(0, u - smooth(between(0, time, this.s - delta)))) / Math.max(delta, 1e-3) + (turn * 1.1) / time * (u > 0.02 && u < 0.98 ? 0.6 : 0);
    this.sx = from.x + (to.x - from.x) * u;
    this.sz = from.z + (to.z - from.z) * u;
    this.syaw = turnTo(from.yaw, to.yaw, turn > 1.2 ? smooth(between(0, 0.55, u)) : u);
    this.moved = u;
  }

  /** Which side of the stretcher is away from where they lay (+1 its left) */
  private get outer(): number {
    return Math.sign(this.px * Math.cos(this.syaw) - this.pz * Math.sin(this.syaw)) || 1;
  }

  /** Down at their head, facing them */
  private toHead(m: Medic, delta: number, clip: SkinnedAnimState): boolean {
    const { lying } = this;
    const by = lying.half + 0.38;
    const p = { x: lying.x + lying.hx * by, z: lying.z + lying.hz * by };
    return m.walk(p.x, this.hooks.ground(p.x, p.z), p.z, Math.atan2(-lying.hx, -lying.hz), clip, delta, [{ x: this.sx, z: this.sz, r: 0.6 }]);
  }

  /** Down at their side, across from the stretcher */
  private toSide(m: Medic, delta: number): boolean {
    const { lying } = this;
    const p = { x: lying.x - this.px * 0.72 + lying.hx * 0.12, z: lying.z - this.pz * 0.72 + lying.hz * 0.12 };
    return m.walk(p.x, this.hooks.ground(p.x, p.z), p.z, Math.atan2(this.px, this.pz), 'kneel', delta, [{ x: lying.x - lying.hx * 0.35, z: lying.z - lying.hz * 0.35, r: 0.8 }]);
  }

  /** The head held still between two hands */
  private steady(m: Medic): void {
    const { lying } = this;
    const y = this.hooks.ground(lying.x, lying.z) + 0.12;
    const at = (side: number, v: THREE.Vector3) => v.set(lying.x + lying.hx * (lying.half - 0.12) + lying.hz * side * 0.1, y, lying.z + lying.hz * (lying.half - 0.12) - lying.hx * side * 0.1);
    if (Math.hypot(m.x - lying.x, m.z - lying.z) < lying.half + 0.6) m.grip(at(-1, this.a), at(1, this.b));
  }

  /** Hands under them, `up` toward the head from the middle, `wide` to either side; `facing` 1: from the head end */
  private under(m: Medic, at: Spot, y: number, up: number, wide: number, facing: 1 | -1): void {
    const { hx, hz } = this.lying;
    const p = (side: number, v: THREE.Vector3) => v.set(at.x + hx * up + hz * side * wide, y + 0.05, at.z + hz * up - hx * side * wide);
    m.grip(p(-facing, this.a), p(facing, this.b));
  }

  private climbed = 0;
  /** To the back of the van and up into it; true once in, ready to draw the stretcher after */
  private climbIn(m: Medic, delta: number): boolean {
    if (this.s < 0.05 && this.step === 'cover') this.climbed = 0;
    if (this.climbed <= 0) {
      const p = this.ambulance.at(0, -3.6);
      const step = { ...p, r: 0 };
      if (m.walk(step.x, this.hooks.ground(p.x, p.z), step.z, this.yaw, 'idle', delta, [{ x: this.sx, z: this.sz, r: 0.75 }])) this.climbed = 0.001;
      return false;
    }
    this.climbed += delta;
    const u = smooth(between(0, 1.2, this.climbed));
    this.inVan(m, 0, -3.6 + 1.3 * u, turnTo(0, Math.PI, smooth(between(1.1, 1.9, this.climbed))), u < 1 ? 1 : 0, u >= 1);
    return this.climbed > 1.9;
  }
}
