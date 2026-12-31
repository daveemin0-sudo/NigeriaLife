import * as THREE from 'three';
import { BakedPeople } from '../../graphics/people/BakedPeople';
import type { CityPopulation, Passer, PetOwner } from '../population/CityPopulation';
import { h01 } from '../population/NpcWardrobe';
import { AnimalLibrary, Herd, momentOf, type AnimalName, type Moment } from './AnimalLibrary';
import { startingLevel } from '../../graphics/DeviceProfile';
import { drawHeld } from './hold';
import { Leads, Patches } from './Leads';

/**
 * The animals of Lagos's streets: dogs and cats out with the people of the crowd (who has one is settled there,
 * see `CityPopulation.petOf`), pigeons, pied crows and cattle egrets that feed on the ground and go up when
 * someone comes too near, black kites turning over the roofs all day, egrets going home in a line at dusk, and
 * butterflies about the trees. Everything is only ever kept round the player, and only what the camera can see is
 * drawn, a draw for each kind.
 */
export interface GroundHere {
  /** The height of the ground, or null where nothing should stand (a road, water, a wall or a stall) */
  at: (x: number, z: number) => number | null;
  height: (x: number, z: number) => number;
  /** Something solid here? */
  solid: (x: number, z: number, r: number) => boolean;
}

export interface AnimalsNow {
  player: THREE.Vector3;
  /** On foot: birds let a car come nearer, but not at speed */
  driving: boolean;
  hour: number;
  raining: boolean;
  frustum: THREE.Frustum;
  camera: THREE.Vector3;
  /** Quiet streets of homes, with gardens */
  leafy: boolean;
  greens: readonly THREE.Vector3[];
}

interface Walker { id: number; kind: 'dog' | 'dog2' | 'cat'; coat: number; size: number; x: number; z: number; y: number; yaw: number; turn: number; clip: string; from: number; blend: number; still: number; side: number; speed: number; seen: number; look: number; visit: number }
type BirdKind = 'pigeon' | 'crow' | 'egret';
interface Bird { kind: BirdKind; state: 'feed' | 'up' | 'gone'; x: number; y: number; z: number; yaw: number; turn: number; clip: string; next: number; vx: number; vy: number; vz: number; nerve: number; size: number; walk: number }
interface Flock { birds: Bird[]; x: number; z: number; y: number; left: number; feet: readonly Passer[] }
interface Kite { a: number; r: number; h: number; w: number; cx: number; cz: number; flap: number; turn: number; size: number }
interface Line { x: number; z: number; y: number; yaw: number; n: number; left: number; turn: number }
interface Fly { kind: 'white' | 'swallowtail' | 'monarch' | 'dragonfly'; x: number; y: number; z: number; yaw: number; to: THREE.Vector3; t: number; turn: number; rest: number; size: number; home: THREE.Vector3 }

const TAU = Math.PI * 2;
const KINDS: readonly AnimalName[] = ['dog', 'dog2', 'cat', 'pigeon', 'crow', 'kite', 'egret', 'white', 'swallowtail', 'monarch', 'dragonfly'];
const near = (a: number, b: number): number => Math.atan2(Math.sin(b - a), Math.cos(b - a));

export class StreetAnimals {
  public readonly group = new THREE.Group();
  /** Fewer of everything on a modest phone */
  public plenty = startingLevel() === 'veryLow' ? 0.75 : 1;
  /** Everything here now, for the tests */
  public readonly walkers = new Map<number, Walker>();
  public readonly flocks: Flock[] = [];
  public readonly flies: Fly[] = [];
  public readonly kites: Kite[] = [];
  public line: Line | null = null;
  /** Told when a flock goes up near the player (for the sound of it) */
  public onFlush: ((count: number) => void) | null = null;

  private readonly herd: Herd;
  private readonly leads = new Leads();
  private readonly patches = new Patches();
  private readonly ground: GroundHere;
  private readonly m: Moment = { row: 0, next: 0, mix: 0 };
  private readonly ball = new THREE.Sphere(new THREE.Vector3(), 1);
  private readonly hand = new THREE.Vector3();
  private readonly neck = new THREE.Vector3();
  private time = 0;
  private flockAt = 0;
  private flyAt = 0;
  private lineAt = 20;
  private frame = 0;

  constructor(ground: GroundHere) {
    this.ground = ground;
    this.group.name = 'street animals';
    this.herd = new Herd(this.group);
    this.group.add(this.leads.mesh, this.patches.mesh);
  }

  /** Fetches the animals and makes their shaders ready before the first of them is seen (no stop as it comes) */
  public async open(compile: (group: THREE.Object3D) => Promise<unknown>): Promise<void> {
    await AnimalLibrary.prepare();
    if (!AnimalLibrary.ready) return;
    const warm = new THREE.Group(), herd = new Herd(warm);
    herd.begin();
    this.m.row = this.m.next = this.m.mix = 0;
    for (const name of KINDS) herd.draw(name, this.m, 0, 0, -50, 0, 0, 1);
    herd.end();
    this.leads.mesh.visible = this.patches.mesh.visible = true;
    warm.add(this.leads.mesh.clone(), this.patches.mesh.clone());
    await compile(warm).catch(() => undefined);
    this.ready = true;
  }
  private ready = false;

  /** Where the animal someone is out with is now (to look at it, or bend to it) */
  public petOf(owner: number): { x: number; y: number; z: number; kind: 'dog' | 'cat' } | null {
    const w = this.walkers.get(owner);
    return w ? { x: w.x, y: w.y, z: w.z, kind: w.kind === 'cat' ? 'cat' : 'dog' } : null;
  }

  /** Their pet looks up at whoever is talking to its owner */
  public notice(owner: number, seconds: number): void {
    const w = this.walkers.get(owner);
    if (w) w.look = seconds;
  }

  public update(delta: number, crowd: CityPopulation, now: AnimalsNow): void {
    if (!this.ready) return;
    const dt = Math.min(delta, 0.1);
    this.time += dt;
    this.frame += 1;
    this.herd.begin();
    this.leads.begin();
    this.patches.begin();
    this.pets(dt, crowd.owners, now);
    this.birds(dt, now, crowd);
    this.sky(dt, now);
    this.insects(dt, now);
    this.herd.end();
    this.leads.end();
    this.patches.end();
  }

  /** Nothing out here for now (indoors, another city) */
  public clear(): void {
    this.herd.begin();
    this.herd.end();
    this.leads.begin();
    this.leads.end();
    this.patches.begin();
    this.patches.end();
  }

  private inView(now: AnimalsNow, x: number, y: number, z: number, r: number): boolean {
    this.ball.center.set(x, y, z);
    this.ball.radius = r;
    return now.frustum.intersectsSphere(this.ball);
  }

  // ------------------------------------------------------------------ dogs and cats
  private pets(dt: number, owners: readonly PetOwner[], now: AnimalsNow): void {
    for (const o of owners) {
      const far = (o.x - now.camera.x) ** 2 + (o.z - now.camera.z) ** 2;
      if (o.pet === 'arms') {
        if (o.mode && far < 38 * 38) drawHeld(this.herd, coatOf(o.id), o.id, o.x, o.y, o.z, o.yaw, o.scale, o.female, this.time / 4.6 + h01(o.id, 5));
        continue;
      }
      if (far > 45 * 45) continue;
      let w = this.walkers.get(o.id);
      if (!w) {
        this.walkers.set(o.id, (w = this.newPet(o)));
        this.beside(w, o, true);
      }
      // Not seen for a while: beside them again, not running to catch up
      if (this.frame - w.seen > 30 || Math.hypot(w.x - o.x, w.z - o.z) > 5) this.beside(w, o, true);
      w.seen = this.frame;
      this.follow(w, o, dt);
      this.drawPet(w, o, dt);
    }
    if (this.frame % 600 === 0) for (const [id, w] of this.walkers) if (this.frame - w.seen > 600) this.walkers.delete(id);
  }

  private newPet(o: PetOwner): Walker {
    const cat = o.pet === 'cat';
    return {
      id: o.id, kind: cat ? 'cat' : h01(o.id, 31) < 0.68 ? 'dog' : 'dog2', coat: coatOf(o.id), size: cat ? 0.95 + h01(o.id, 32) * 0.15 : 0.84 + h01(o.id, 32) * 0.2,
      x: o.x, z: o.z, y: o.y, yaw: o.yaw, turn: h01(o.id, 33), clip: 'idle', from: -1, blend: 1, still: 0, side: h01(o.id, 34) < 0.5 ? 1 : -1, speed: 0, seen: this.frame, look: 0, visit: 0,
    };
  }

  /** Where it walks: a little ahead and to one side (the other side if something is in the way there) */
  private beside(w: Walker, o: PetOwner, now = false): [number, number] {
    const ahead = w.kind === 'cat' ? 0.55 : 0.75, aside = w.kind === 'cat' ? 0.42 : 0.5;
    const s = Math.sin(o.yaw), c = Math.cos(o.yaw);
    const spot = (side: number): [number, number] => [o.x + s * ahead + c * aside * side, o.z + c * ahead - s * aside * side];
    let [x, z] = spot(w.side);
    if ((this.frame + w.id) % 12 === 0 || now) {
      const bad = (px: number, pz: number) => this.ground.solid(px, pz, 0.28) || Math.abs(this.ground.height(px, pz) - this.ground.height(o.x, o.z)) > 0.1;
      if (bad(x, z)) {
        const [x2, z2] = spot(-w.side);
        if (!bad(x2, z2)) {
          w.side = -w.side;
          [x, z] = [x2, z2];
        }
      }
    }
    if (now) {
      w.x = x;
      w.z = z;
      w.yaw = o.yaw;
      w.y = o.y;
    }
    return [x, z];
  }

  /** It comes up to the player's hand for a while (its owner has said it may be patted) */
  public come(owner: number, seconds: number): void {
    const w = this.walkers.get(owner);
    if (w) w.visit = w.look = seconds;
  }

  private follow(w: Walker, o: PetOwner, dt: number): void {
    const walking = o.mode === 'lead' || o.mode === 'carry';
    let [tx, tz] = this.beside(w, o);
    w.visit = walking ? 0 : Math.max(0, w.visit - dt);
    if (w.visit > 0) {
      const ax = w.x - this.looking.x, az = w.z - this.looking.z, far = Math.max(0.01, Math.hypot(ax, az));
      // (as near as the lead lets it)
      tx = this.looking.x + (ax / far) * 0.62;
      tz = this.looking.z + (az / far) * 0.62;
      const out = Math.hypot(tx - o.x, tz - o.z);
      if (out > 1.25) { tx = o.x + ((tx - o.x) / out) * 1.25; tz = o.z + ((tz - o.z) / out) * 1.25; }
    }
    const dx = tx - w.x, dz = tz - w.z, d = Math.hypot(dx, dz);
    // Standing with them it stays where it stopped, unless it is in their way or out at the end of the lead
    const hold = !walking && w.visit <= 0 && ((d < 1.1 && Math.hypot(w.x - o.x, w.z - o.z) > 0.34) || o.mode === null);
    const want = hold ? 0 : Math.min(3.2, d * 3.2 + (walking ? 0.25 : 0));
    w.speed += (want - w.speed) * Math.min(1, dt * 6);
    if (w.speed > 0.06 && d > (w.visit > 0 ? 0.06 : 0.02)) {
      const step = Math.min(d, w.speed * dt);
      w.x += (dx / d) * step;
      w.z += (dz / d) * step;
      const face = walking && d < 0.5 ? o.yaw : Math.atan2(dx, dz);
      w.yaw += near(w.yaw, face) * Math.min(1, dt * 7);
      w.still = 0;
      const clip = this.gait(w);
      this.play(w, clip);
      w.turn += step / ((AnimalLibrary.get(w.kind)!.clips[clip].stride ?? 0.4) * w.size);
    } else {
      w.still += dt;
      w.look = Math.max(0, w.look - dt);
      const sits = AnimalLibrary.get(w.kind)!.clips.sit;
      const clip = sits && w.still > 2.2 + h01(w.id, 36) * 3 ? 'sit' : w.look > 0 && AnimalLibrary.get(w.kind)!.clips.look ? 'look' : 'idle';
      this.play(w, clip);
      w.turn += dt / AnimalLibrary.get(w.kind)!.clips[w.clip].seconds;
      if (w.look > 0) w.yaw += near(w.yaw, Math.atan2(this.looking.x - w.x, this.looking.z - w.z)) * Math.min(1, dt * 2.5);
    }
    const top = this.ground.height(w.x, w.z);
    w.y += (Math.max(top, o.y - 0.3) - w.y) * Math.min(1, dt * 12);
  }

  /** What a pet that has been noticed looks at: the player */
  private readonly looking = new THREE.Vector3();
  public lookAt(at: THREE.Vector3): void {
    this.looking.copy(at);
  }

  private gait(w: Walker): string {
    const clips = AnimalLibrary.get(w.kind)!.clips;
    if (!clips.trot) return 'walk';
    // (a trot once begun is kept until well below the speed that began it)
    return w.speed > (w.clip === 'trot' ? 0.5 : 0.65) ? 'trot' : 'walk';
  }

  private play(w: Walker, clip: string): void {
    if (w.clip === clip) return;
    const m = momentOf(AnimalLibrary.get(w.kind)!.clips[w.clip], w.turn, this.m);
    w.from = m.mix < 0.5 ? m.row : m.next;
    w.blend = 0;
    if (!(clip === 'trot' && w.clip === 'walk') && !(clip === 'walk' && w.clip === 'trot')) w.turn = 0;
    w.clip = clip;
  }

  private drawPet(w: Walker, o: PetOwner, dt: number): void {
    const animal = AnimalLibrary.get(w.kind)!;
    const m = momentOf(animal.clips[w.clip], w.turn, this.m);
    if (w.blend < 1) {
      // From how it was held to how it is going to be
      w.blend = Math.min(1, w.blend + dt / 0.28);
      if (w.blend < 1) {
        m.next = m.mix < 0.5 ? m.row : m.next;
        m.row = w.from;
        m.mix = w.blend * w.blend * (3 - 2 * w.blend);
      }
    }
    this.herd.draw(w.kind, m, w.coat, w.x, w.y, w.z, w.yaw, w.size);
    const cat = w.kind === 'cat';
    this.patches.add(w.x, w.y, w.z, w.yaw, cat ? 0.2 : 0.38, cat ? 0.5 : 0.95);
    if (!o.mode || !BakedPeople.handOf(o.id, o.female, o.scale, o.mode, o.cycle, this.hand)) return;
    const s = Math.sin(o.yaw), c = Math.cos(o.yaw);
    const { x, y, z } = this.hand;
    // Out of the fist, not the wrist
    this.hand.set(o.x + c * x + s * (z + 0.03), o.y + y - 0.07, o.z - s * x + c * (z + 0.03));
    const [up, along] = cat ? [0.225, 0.1] : w.kind === 'dog' ? [w.clip === 'sit' ? 0.4 : 0.47, 0.12] : [0.5, 0.36];
    this.neck.set(w.x + Math.sin(w.yaw) * along * w.size, w.y + up * w.size, w.z + Math.cos(w.yaw) * along * w.size);
    const long = this.hand.distanceTo(this.neck);
    this.leads.add(this.hand, this.neck, Math.max(0.02, Math.sqrt(Math.max(0, 1.45 * 1.45 - long * long)) * 0.16));
  }

  // ------------------------------------------------------------------ birds on the ground
  private birds(dt: number, now: AnimalsNow, crowd: CityPopulation): void {
    const p = now.player;
    const day = now.hour >= 6.2 && now.hour < 18.6 && !now.raining;
    this.flockAt -= dt;
    const room = Math.max(1, Math.round(3 * this.plenty));
    if (day && this.flockAt <= 0 && this.flocks.length < room) {
      this.flockAt = 1.2;
      this.land(now, crowd);
    }
    for (let k = this.flocks.length - 1; k >= 0; k--) {
      const f = this.flocks[k];
      f.left -= dt;
      const d = Math.hypot(f.x - p.x, f.z - p.z);
      if (d > 62 || (!f.birds.some((b) => b.state !== 'gone'))) {
        this.flocks.splice(k, 1);
        continue;
      }
      let up = 0;
      // Whoever else is walking through them (looked at a few times a second)
      if ((this.frame + k * 4) % 12 === 0 && d < 40) f.feet = crowd.passers(f.x, f.z, 4);
      for (const b of f.birds) {
        if (b.state === 'gone') continue;
        if (b.state === 'feed') {
          const away = Math.hypot(b.x - p.x, b.z - p.z);
          const scare = (now.driving ? 5.5 : 2.6) * b.nerve;
          // One goes, and those by it go with it
          if (away < scare || f.feet.some((q) => q.walking && Math.hypot(b.x - q.x, b.z - q.z) < 0.8 * b.nerve) || (up > 0 && Math.random() < dt * 9) || f.left < 0 || !day) {
            this.takeOff(b, p);
            up += 1;
            if (f.left > 0.4) f.left = Math.min(f.left, 0.7 + Math.random() * 0.8);
          } else this.feed(b, f, dt);
        } else this.fly(b, dt, p);
        this.drawBird(b, now);
      }
      if (up && d < 14) this.onFlush?.(up);
    }
  }

  /** A new flock comes to feed: out of the way, on open ground, where the player is not looking close at */
  private land(now: AnimalsNow, crowd: CityPopulation): void {
    const p = now.player;
    for (let k = 0; k < 10; k++) {
      const a = Math.random() * TAU, d = 9 + Math.random() * 26;
      const x = p.x + Math.sin(a) * d, z = p.z + Math.cos(a) * d;
      const y = this.ground.at(x, z);
      if (y === null || this.flocks.some((f) => Math.hypot(f.x - x, f.z - z) < 11)) continue;
      // Not where people are walking through
      if (crowd.passers(x, z, 3).length > 0) continue;
      // Not out of thin air in front of the player: in from above, unless nobody sees it happen
      const seen = this.inView(now, x, y + 0.3, z, 1.5) && d < 40;
      const roll = Math.random();
      const kind: BirdKind = now.leafy ? (roll < 0.34 ? 'egret' : roll < 0.66 ? 'crow' : 'pigeon') : roll < 0.3 ? 'crow' : 'pigeon';
      const n = kind === 'pigeon' ? 4 + Math.floor(Math.random() * 5 * this.plenty) : kind === 'crow' ? 1 + Math.floor(Math.random() * 2.4) : 2 + Math.floor(Math.random() * 3);
      const birds: Bird[] = [];
      // Down through open air, not through a wall
      let from = a + 0.6;
      const open = (way: number) => [2.5, 5, 8, 11, 14, 17].every((far) => !this.ground.solid(x + Math.sin(way) * far, z + Math.cos(way) * far, 0.9));
      if (seen) {
        const way = [0.6, -0.6, 1.4, -1.4, 2.2, -2.2, 3.1].map((t) => a + t).find(open);
        if (way === undefined) continue;
        from = way;
      }
      for (let i = 0; i < n * 2 && birds.length < n; i++) {
        const r = 0.4 + Math.random() * (kind === 'pigeon' ? 1.5 : 2.2), t = Math.random() * TAU;
        const bx = x + Math.sin(t) * r, bz = z + Math.cos(t) * r, by = this.ground.at(bx, bz);
        if (by === null || birds.some((b) => Math.hypot(b.x - bx, b.z - bz) < 0.32)) continue;
        const b: Bird = { kind, state: 'feed', x: bx, y: by, z: bz, yaw: Math.random() * TAU, turn: Math.random(), clip: 'stand', next: Math.random() * 2, vx: 0, vy: 0, vz: 0, nerve: 0.75 + Math.random() * 0.6, size: 0.93 + Math.random() * 0.14, walk: 0 };
        if (seen) {
          // Gliding down to where it will feed
          b.state = 'up';
          b.walk = -1;
          b.vx = bx;
          b.vz = bz;
          b.vy = by;
          b.x = bx + Math.sin(from) * (15 + Math.random() * 3) + Math.random() * 1.6;
          b.z = bz + Math.cos(from) * (15 + Math.random() * 3) + Math.random() * 1.6;
          b.y = by + 9 + Math.random() * 3;
          b.yaw = Math.atan2(bx - b.x, bz - b.z);
          b.clip = 'fly';
        }
        birds.push(b);
      }
      if (birds.length) this.flocks.push({ birds, x, y, z, left: 40 + Math.random() * 60, feet: [] });
      return;
    }
  }

  private feed(b: Bird, f: Flock, dt: number): void {
    const clips = AnimalLibrary.get(b.kind)!.clips;
    b.next -= dt;
    if (b.next <= 0) {
      const r = Math.random();
      const was = b.clip;
      b.clip = r < 0.5 ? 'peck' : r < 0.72 ? 'stand' : 'walk';
      b.next = b.clip === 'peck' ? clips.peck.seconds * (1 + Math.floor(Math.random() * 3)) : 0.8 + Math.random() * 1.7;
      if (b.clip !== was) b.turn = 0;
      if (b.clip === 'walk') {
        // Never far from the others
        const home = Math.atan2(f.x - b.x, f.z - b.z), far = Math.hypot(f.x - b.x, f.z - b.z);
        b.walk = far > 2 ? home + (Math.random() - 0.5) : b.yaw + (Math.random() - 0.5) * 2.4;
      }
    }
    if (b.clip === 'walk') {
      const v = b.kind === 'egret' ? 0.32 : 0.28;
      b.yaw += near(b.yaw, b.walk) * Math.min(1, dt * 5);
      const x = b.x + Math.sin(b.yaw) * v * dt, z = b.z + Math.cos(b.yaw) * v * dt;
      if ((this.frame + Math.round(b.nerve * 100)) % 8 === 0 && this.ground.at(b.x + Math.sin(b.yaw) * 0.3, b.z + Math.cos(b.yaw) * 0.3) === null) b.walk = b.yaw + 2.4;
      b.x = x;
      b.z = z;
      b.y = this.ground.height(x, z);
      b.turn += (v * dt) / ((clips.walk.stride ?? 0.1) * b.size);
    } else b.turn += dt / clips[b.clip].seconds;
  }

  private takeOff(b: Bird, from: THREE.Vector3): void {
    b.state = 'up';
    b.walk = 0;
    const a = Math.atan2(b.x - from.x, b.z - from.z) + (Math.random() - 0.5) * 1.1;
    b.yaw = a;
    b.vx = Math.sin(a) * 2.2;
    b.vz = Math.cos(a) * 2.2;
    b.vy = 2.6 + Math.random();
    b.clip = 'fly';
    b.turn = Math.random();
  }

  private fly(b: Bird, dt: number, p: THREE.Vector3): void {
    const clips = AnimalLibrary.get(b.kind)!.clips;
    b.turn += dt / clips[b.clip].seconds;
    if (b.walk === -1) {
      // Coming down: (vx, vy, vz) is where to
      const dx = b.vx - b.x, dz = b.vz - b.z, flat = Math.hypot(dx, dz);
      if (flat < 0.08) {
        b.state = 'feed';
        b.y = b.vy;
        b.clip = 'stand';
        b.next = 0.4 + Math.random();
        b.walk = 0;
        return;
      }
      const v = Math.min(7, 1.1 + flat * 1.1);
      const step = Math.min(flat, v * dt);
      b.x += (dx / flat) * step;
      b.z += (dz / flat) * step;
      b.yaw += near(b.yaw, Math.atan2(dx, dz)) * Math.min(1, dt * 6);
      // Down a curve that flattens out over the spot
      const k = Math.min(1, flat / 18);
      b.y = b.vy + (10 * k * k + 1.6 * k) * 0.95;
      const glide = flat > 5 && flat < 13;
      if (glide !== (b.clip === 'glide')) { b.clip = glide ? 'glide' : 'fly'; b.turn = 0; }
      return;
    }
    // Away: faster and higher, turning a little, till out of sight
    b.walk += dt;
    const v = Math.min(9, 2.4 + b.walk * 3.6);
    b.yaw += Math.sin(b.walk * 0.7 + b.nerve * 7) * dt * 0.5;
    b.vy += ((b.walk < 2.5 ? 3 : 1.1) - b.vy) * Math.min(1, dt * 2);
    b.x += Math.sin(b.yaw) * v * dt;
    b.z += Math.cos(b.yaw) * v * dt;
    b.y += b.vy * dt;
    if (b.walk > 9 || Math.hypot(b.x - p.x, b.z - p.z) > 58) b.state = 'gone';
  }

  private drawBird(b: Bird, now: AnimalsNow): void {
    const d2 = (b.x - now.camera.x) ** 2 + (b.z - now.camera.z) ** 2;
    if (d2 > (b.state === 'feed' ? 34 * 34 : 60 * 60) || !this.inView(now, b.x, b.y + 0.2, b.z, 0.7)) return;
    const m = momentOf(AnimalLibrary.get(b.kind)!.clips[b.clip], b.turn, this.m);
    const pitch = b.state === 'up' ? (b.walk === -1 ? 0.12 : -Math.min(0.5, b.vy * 0.13)) : 0;
    this.herd.draw(b.kind, m, 0, b.x, b.y, b.z, b.yaw, b.size, pitch);
    if (b.state === 'feed' && d2 < 20 * 20) this.patches.add(b.x, b.y, b.z, b.yaw, 0.16 * b.size, b.kind === 'pigeon' ? 0.3 : 0.4);
  }

  // ------------------------------------------------------------------ over the roofs
  private sky(dt: number, now: AnimalsNow): void {
    const p = now.player, day = now.hour >= 7 && now.hour < 18.3 && !now.raining;
    const want = day ? Math.max(2, Math.round(4 * this.plenty)) : 0;
    while (this.kites.length < want) {
      const a = Math.random() * TAU;
      this.kites.push({ a: Math.random() * TAU, r: 9 + Math.random() * 15, h: 21 + Math.random() * 20, w: (0.24 + Math.random() * 0.12) * (Math.random() < 0.5 ? 1 : -1), cx: p.x + Math.sin(a) * (22 + Math.random() * 40), cz: p.z + Math.cos(a) * (22 + Math.random() * 40), flap: 0, turn: Math.random(), size: 1.05 + Math.random() * 0.25 });
    }
    if (this.kites.length > want) this.kites.length = want;
    const clips = AnimalLibrary.get('kite')?.clips;
    if (clips) for (const k of this.kites) {
      // The circle drifts, and keeps up with the player
      const dx = p.x - k.cx, dz = p.z - k.cz, d = Math.hypot(dx, dz);
      if (d > 220) { k.cx = p.x + dx * 0.2; k.cz = p.z + dz * 0.2; } else if (d > 60) { k.cx += (dx / d) * dt * Math.min(12, (d - 60) * 0.6 + 1.5); k.cz += (dz / d) * dt * Math.min(12, (d - 60) * 0.6 + 1.5); }
      k.a += k.w * dt;
      k.flap -= dt;
      if (k.flap < -6 - k.size * 5) k.flap = 1.2 + Math.random();
      const clip = k.flap > 0 ? clips.fly : clips.glide;
      k.turn += dt / clip.seconds;
      const x = k.cx + Math.sin(k.a) * k.r, z = k.cz + Math.cos(k.a) * k.r, y = k.h + Math.sin(k.a * 0.7) * 2;
      if (!this.inView(now, x, y, z, 1.5)) continue;
      const on = k.w > 0 ? k.a + Math.PI / 2 : k.a - Math.PI / 2;
      this.herd.draw('kite', momentOf(clip, k.turn, this.m), 0, x, y, z, on, k.size, 0, k.w > 0 ? -0.34 : 0.34);
    }
    // Egrets on their way to or from where they sleep, in a slanting line; now and then by day too
    const l = this.line;
    if (!l) {
      this.lineAt -= dt;
      if (this.lineAt <= 0 && now.hour > 6 && now.hour < 19.2 && !now.raining) {
        const roost = (now.hour > 17 && now.hour < 19.2) || now.hour < 7.6;
        this.lineAt = roost ? 18 + Math.random() * 14 : 70 + Math.random() * 60;
        const yaw = Math.random() * TAU, off = (Math.random() - 0.5) * 34;
        this.line = { x: p.x - Math.sin(yaw) * 85 + Math.cos(yaw) * off, z: p.z - Math.cos(yaw) * 85 - Math.sin(yaw) * off, y: 24 + Math.random() * 14, yaw, n: Math.round((roost ? 8 : 5) + Math.random() * 5), left: 24, turn: 0 };
      }
    } else {
      l.left -= dt;
      l.x += Math.sin(l.yaw) * 7.5 * dt;
      l.z += Math.cos(l.yaw) * 7.5 * dt;
      l.turn += dt;
      const fly = AnimalLibrary.get('egret')!.clips.fly;
      for (let i = 0; i < l.n; i++) {
        const side = i % 2 ? 1 : -1, back = Math.ceil(i / 2) * 1.9 * (side > 0 ? 1 : 0.92);
        const x = l.x - Math.sin(l.yaw) * back + Math.cos(l.yaw) * back * 0.75 * side, z = l.z - Math.cos(l.yaw) * back - Math.sin(l.yaw) * back * 0.75 * side;
        const y = l.y + Math.sin(l.turn * 0.8 + i * 1.7) * 0.35;
        if (this.inView(now, x, y, z, 1)) this.herd.draw('egret', momentOf(fly, l.turn / fly.seconds + i * 0.23, this.m), 0, x, y, z, l.yaw + Math.sin(l.turn * 0.5 + i) * 0.04, 1.15);
      }
      if (l.left <= 0) this.line = null;
    }
  }

  // ------------------------------------------------------------------ butterflies and dragonflies
  private insects(dt: number, now: AnimalsNow): void {
    const p = now.player;
    const sun = now.hour >= 7.5 && now.hour < 17.8 && !now.raining;
    this.flyAt -= dt;
    if (sun && this.flyAt <= 0) {
      this.flyAt = 0.7;
      const room = Math.round((now.leafy ? 8 : 5) * Math.max(0.6, this.plenty));
      if (this.flies.length < room) {
        // About a tree close by if there is one; a stray one crosses the open street
        const trees = now.greens.filter((t) => Math.abs(t.x - p.x) < 16 && Math.abs(t.z - p.z) < 16);
        const tree = trees.length ? trees[Math.floor(Math.random() * trees.length)] : null;
        if (tree || this.flies.length < 2 + (now.leafy ? 2 : 0)) {
          const a = Math.random() * TAU, d = tree ? 0.8 + Math.random() * 2 : 5 + Math.random() * 6;
          const home = tree ? new THREE.Vector3(tree.x, 0, tree.z) : new THREE.Vector3(p.x + Math.sin(a) * d, 0, p.z + Math.cos(a) * d);
          home.y = this.ground.height(home.x, home.z);
          const roll = Math.random();
          const kind = roll < 0.38 ? 'monarch' : roll < 0.66 ? 'white' : roll < 0.84 ? 'swallowtail' : 'dragonfly';
          const at = home.clone().add(new THREE.Vector3(Math.sin(a) * 1.5, 0.8 + Math.random(), Math.cos(a) * 1.5));
          this.flies.push({ kind, x: at.x, y: at.y, z: at.z, yaw: a, to: at.clone(), t: 0, turn: Math.random(), rest: 0, size: 1.1 + Math.random() * 0.35, home });
        }
      }
    }
    for (let i = this.flies.length - 1; i >= 0; i--) {
      const f = this.flies[i];
      if (!sun || Math.abs(f.x - p.x) > 24 || Math.abs(f.z - p.z) > 24) {
        this.flies.splice(i, 1);
        continue;
      }
      const clips = AnimalLibrary.get(f.kind)!.clips, dragon = f.kind === 'dragonfly';
      f.t -= dt;
      const close = Math.hypot(f.x - p.x, f.z - p.z) < 1.1;
      if (f.rest > 0) {
        f.rest -= dt;
        f.turn += dt / clips.rest.seconds;
        if (close) f.rest = 0;
      } else {
        if (f.t <= 0 || close) {
          const a = close ? Math.atan2(f.x - p.x, f.z - p.z) + (Math.random() - 0.5) : Math.random() * TAU, r = close ? 2.4 : Math.random() * 3.2;
          const base = close ? f : f.home;
          f.to.set(base.x + Math.sin(a) * r, 0, base.z + Math.cos(a) * r);
          f.to.y = this.ground.height(f.to.x, f.to.z) + (dragon ? 1.1 : 0.35) + Math.random() * 1.5;
          f.t = dragon ? 0.7 + Math.random() * 1.4 : 1.1 + Math.random() * 1.6;
          // Settles for a moment, low down
          if (!dragon && !close && Math.random() < 0.16) f.to.y = -1;
        }
        const low = f.to.y < 0, ty = low ? this.ground.height(f.to.x, f.to.z) + 0.02 : f.to.y;
        const dx = f.to.x - f.x, dy = ty - f.y, dz = f.to.z - f.z, d = Math.hypot(dx, dy, dz);
        const v = dragon ? Math.min(4.5, d * 4) : Math.min(1.5, 0.35 + d * 0.9);
        if (d > 0.03) {
          const step = Math.min(d, v * dt);
          f.x += (dx / d) * step;
          f.y += (dy / d) * step;
          f.z += (dz / d) * step;
          if (Math.hypot(dx, dz) > 0.05) f.yaw += near(f.yaw, Math.atan2(dx, dz)) * Math.min(1, dt * (dragon ? 9 : 4));
        } else if (low) {
          f.rest = 3 + Math.random() * 5;
          f.turn = 0;
          f.t = 0;
        }
        f.turn += dt / clips.fly.seconds;
      }
      const resting = f.rest > 0;
      if ((f.x - now.camera.x) ** 2 + (f.z - now.camera.z) ** 2 > 13 * 13 || !this.inView(now, f.x, f.y, f.z, 0.2)) continue;
      // (a butterfly never flies level: it is thrown about by its own wings)
      const s = this.time * 9 + i * 2.1, jig = resting || dragon ? 0 : 0.045;
      this.herd.draw(f.kind, momentOf(resting ? clips.rest : clips.fly, f.turn, this.m), 0, f.x + Math.sin(s * 0.63) * jig, f.y + Math.sin(s) * jig * 1.4, f.z + Math.cos(s * 0.71) * jig, f.yaw, f.size, resting ? 0 : -0.25);
    }
  }
}

/** Which of the four coats: always the same for the same owner */
function coatOf(id: number): number {
  return Math.floor(h01(id, 35) * 4);
}

