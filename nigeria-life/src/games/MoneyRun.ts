import * as THREE from 'three';
import { Builder, signBoard } from '../world/kit/ArchKit';
import { clickBox, figure } from '../world/landmarks/Landmark';
import { RENDER_LAYERS } from '../interiors/InteriorTypes';
import { PlaceActions, type PlaceHost } from '../destinations/PlaceActions';
import { Sequence, steps } from '../interactions/Sequence';
import { seededRandom } from '../graphics/MeshBaker';
import { Bodies } from '../world/Bodies';
import { settleGig } from '../online/checkedEarn';
import { OnlineAccount } from '../online/OnlineAccount';
import { profileKey } from '../backend/Profile';
import { showGameToast } from '../ui/GameToast';
import { SoundEngine } from '../audio/SoundEngine';
import type { Player } from '../player/Player';
import type { Solids } from '../world/plan/Solids';
import type { InteractiveObject } from '../world/World';
import { esc, naira } from '../ui/kit/html';

/**
 * The money run: a wheelbarrow heaped with bundles of cash, pushed down the pavement and back, through
 * every gate in turn, before the time is up. It is a real push by a real walk: run with it over a plank, round
 * a corner, into a wall or into somebody and bundles jump out; walk those and nothing falls. A bundle on the
 * ground can be picked up again by going over it. What is left on the barrow at the end is counted, and the
 * trader pays by the bundle. There is one in each city, and its planks are laid afresh every week.
 */

export interface RunCourse {
  city: string;
  /** Whose money it is, and what for */
  trader: string;
  name: string;
  /** Out along the pavement (the way it runs) and back beside it: x out, x back, from z to z */
  out: number;
  back: number;
  from: number;
  to: number;
  gig: string;
}

export const COURSES: Record<string, RunCourse> = {
  lagos: { city: 'lagos', trader: 'Alhaja Risi', name: 'Balogun money run', out: -9.3, back: -11, from: 41, to: 87, gig: 'hud:lagos-money-run' },
  abuja: { city: 'abuja', trader: 'Mallam Garba', name: 'Wuse money run', out: 10.5, back: 12.2, from: 28, to: 75, gig: 'hud:abuja-money-run' },
  port_harcourt: { city: 'port_harcourt', trader: 'Madam Ibinabo', name: 'Mile One money run', out: 9.2, back: 10.9, from: 12, to: 57, gig: 'hud:ph-money-run' },
};

export const BUNDLES = 20;
export const PER_BUNDLE = 250;
/** What the server pays for a run brought in with at least half the money on it (it is not told how much) */
const ONLINE_LEAST = BUNDLES / 2;
const ENERGY = 10;
const GATES_EACH_WAY = 4;
const PLANKS = 5;
/** Quicker than this over a plank and the barrow jumps, m/s: a walk is 3.6, a run 6.6 */
const ROUGH = 4.6;
/** How far in front of the one pushing it the barrow is, and its wheel */
const REACH = 0.85;
const NOSE = REACH + 1.35;

/** The week of the year this is, for a course that is new every week */
export function weekOf(at: number): number {
  return Math.floor((at / 86_400_000 + 3) / 7);
}

export interface RunLayout {
  gates: Array<{ x: number; z: number }>;
  planks: Array<{ x: number; z: number }>;
  metres: number;
  seconds: number;
}

/** Where the gates and planks are this week */
export function layoutOf(course: RunCourse, week: number): RunLayout {
  const rand = seededRandom(week * 31 + course.city.length * 977);
  const length = course.to - course.from;
  const gates: RunLayout['gates'] = [];
  for (let i = 1; i <= GATES_EACH_WAY; i++) gates.push({ x: course.out, z: course.from + (length * i) / GATES_EACH_WAY - (i === GATES_EACH_WAY ? 1 : 0) });
  for (let i = GATES_EACH_WAY - 1; i >= 0; i--) gates.push({ x: course.back, z: course.from + (length * i) / GATES_EACH_WAY });
  // A plank here and there between the gates, never right before one or at the turn
  const spots: RunLayout['planks'] = [];
  const free: Array<{ x: number; z: number }> = [];
  for (const x of [course.out, course.back]) {
    for (let i = 0; i < GATES_EACH_WAY; i++) free.push({ x, z: course.from + (length * (i + 0.35 + rand() * 0.3)) / GATES_EACH_WAY });
  }
  while (spots.length < PLANKS && free.length) spots.push(free.splice(Math.floor(rand() * free.length), 1)[0]);
  const metres = length * 2 + Math.abs(course.out - course.back);
  return { gates, planks: spots, metres, seconds: Math.round(metres / 5) + 6 };
}

/**
 * How shaken the load is by one step: the barrow swung round at speed, a plank taken at a run, somebody
 * brushed, a wall met. 1 is a bundle gone.
 */
export function jolt(speed: number, swung: number, hit: 'none' | 'plank' | 'person' | 'wall'): number {
  let j = speed > ROUGH ? speed * Math.abs(swung) * 0.13 : 0;
  if (hit === 'plank') j += speed > ROUGH ? 2.1 : 0.15;
  if (hit === 'person') j += speed > ROUGH ? 1.6 : 0.6;
  if (hit === 'wall') j += speed > 2.5 ? 2.2 : 0;
  return j;
}

export interface RunHooks {
  scene: THREE.Object3D;
  player: Player;
  city(): string;
  /** Not out on the street on foot */
  away(): boolean;
  solids(): Solids | null;
}

export interface RunResult {
  city: string;
  name: string;
  done: boolean;
  seconds: number;
  left: number;
  bundles: number;
  pay: number;
  best: boolean;
  medal: 'gold' | 'silver' | 'bronze' | null;
  refused?: string;
}

interface Best { bundles: number; seconds: number; week: number }

const NOTES = [0x9a5b3c, 0x7b6aa8, 0x3f8f7a, 0xb08a3a];

/** The barrow: its handles at the hands, its wheel in front, facing +z */
function buildBarrow(): THREE.Group {
  const b = new Builder();
  const steel = 0x64748b;
  const paint = 0x15803d;
  const tray = new THREE.CylinderGeometry(0.62, 0.4, 0.36, 4, 1, true).rotateY(Math.PI / 4).scale(0.95, 1, 1.25);
  b.shape(paint, tray, 0, 0.6, 0.55, { solid: false });
  b.box(paint, 0.56, 0.04, 0.76, 0, 0.42, 0.55, { solid: false });
  for (const side of [-1, 1]) {
    // Up from under the tray to the height of the hands of someone leaning into it
    b.box(0x8a6f52, 0.055, 0.055, 1.3, side * 0.27, 0.74, 0.32, { pitch: 0.55, solid: false });
    b.box(steel, 0.05, 0.42, 0.05, side * 0.27, 0, 0.1, { solid: false });
  }
  b.shape(0x18181b, new THREE.TorusGeometry(0.2, 0.06, 6, 12).rotateY(Math.PI / 2), 0, 0.26, 1.3, { solid: false });
  b.shape(steel, new THREE.CylinderGeometry(0.03, 0.03, 0.5, 6).rotateZ(Math.PI / 2), 0, 0.26, 1.3, { solid: false });
  return b.build('money barrow', { roughness: 0.6 });
}

interface Loose { mesh: THREE.Mesh; vx: number; vy: number; vz: number; down: boolean; mine: boolean }

export class MoneyRun {
  private static instance: MoneyRun | null = null;
  // For the tests, which reach the game through its one object
  public static readonly courses = COURSES;
  public static readonly layoutOf = layoutOf;
  public static readonly weekOf = weekOf;
  public static get(): MoneyRun {
    return (MoneyRun.instance ??= new MoneyRun());
  }

  public hooks: RunHooks | null = null;
  /** The week it is (a test sets it) */
  public now: () => number = () => Date.now();

  public phase: 'idle' | 'ready' | 'running' = 'idle';
  public course: RunCourse | null = null;
  public layout: RunLayout | null = null;
  public gate = 0;
  public bundles = 0;
  public left = 0;
  public result: RunResult | null = null;
  /** How unsteady the load is, 0 to 1: at 1 a bundle goes */
  public wobble = 0;

  private group: THREE.Group | null = null;
  private barrow: THREE.Group | null = null;
  private stack: THREE.InstancedMesh | null = null;
  private marker: THREE.Group | null = null;
  private loose: Loose[] = [];
  private bundleShape: THREE.BufferGeometry | null = null;
  private noteLooks: THREE.Material[] = [];
  private readonly was = new THREE.Vector3();
  private wasYaw = 0;
  private speed = 0;
  private passed = new Set<number>();
  private bumpedAt = -10;
  private t = 0;
  private host: PlaceHost | null = null;
  private readonly ui = new RunHud(this);

  public get active(): boolean {
    return this.phase !== 'idle';
  }

  /** The best run in each city, kept on this device */
  public bests(): Record<string, Best> {
    try {
      const raw = JSON.parse(localStorage.getItem(profileKey('nl_money_run_v1')) || '{}');
      return raw && typeof raw === 'object' ? raw : {};
    } catch {
      return {};
    }
  }

  private keepBest(city: string, run: Best): boolean {
    const all = this.bests();
    const old = all[city];
    if (old && old.week === run.week && (old.bundles > run.bundles || (old.bundles === run.bundles && old.seconds <= run.seconds))) return false;
    all[city] = run;
    try { localStorage.setItem(profileKey('nl_money_run_v1'), JSON.stringify(all)); } catch { /* kept for now */ }
    return true;
  }

  // --- Starting and ending -----------------------------------------------------------------------

  /** Walks the player to the barrow and gives it to them. The clock starts when they first move */
  public start(course: RunCourse, host: PlaceHost): void {
    const hooks = this.hooks;
    if (!hooks || this.active) return;
    if (host.backend.getData().stats.energy < ENERGY) {
      host.say(`You are too tired to push it (need ${ENERGY}% Energy). Eat or rest first.`, 'warning');
      return;
    }
    if (host.actor.carried) {
      host.say('Your hands are full. Put that down first.', 'warning');
      return;
    }
    const actor = host.actor;
    if (host.director.interrupt(actor) === 'locked') return;
    this.host = host;
    const behind = new THREE.Vector3(course.out, 0, course.from - 1.2);
    host.director.run(
      new Sequence('take the barrow', [actor]).add(
        steps.walk(actor, behind, { speed: 4 }),
        steps.face(actor, new THREE.Vector3(course.out, 0, course.to)),
        steps.call('take hold of it', () => this.take(course)),
      ),
    );
  }

  /** Straight back to the start for another */
  public again(course: RunCourse): void {
    if (this.host) this.start(course, this.host);
  }

  private take(course: RunCourse): void {
    const hooks = this.hooks!;
    this.clear();
    this.course = course;
    this.layout = layoutOf(course, weekOf(this.now()));
    this.left = this.layout.seconds;
    this.bundles = BUNDLES;
    this.gate = 0;
    this.wobble = 0;
    this.t = 0;
    this.bumpedAt = -10;
    this.passed.clear();
    this.build();
    const barrow = buildBarrow();
    this.fill(barrow);
    this.barrow = barrow;
    hooks.player.actor.carry(barrow);
    barrow.position.set(0, 0, REACH);
    this.was.copy(hooks.player.position);
    this.wasYaw = hooks.player.mesh.rotation.y;
    this.speed = 0;
    this.phase = 'ready';
    this.host?.look(Math.PI, 0.5, 8.5);
    this.result = null;
    // On a game server it is the server's work: told when it starts, asked for the pay when it is done
    if (OnlineAccount.get()) {
      OnlineAccount.get()!.forgetGig(course.gig);
      void settleGig(course.gig, ENERGY);
    }
  }

  /** Given up, or the player has gone off somewhere */
  public stop(why: string): void {
    if (!this.active) return;
    if (this.course) OnlineAccount.get()?.forgetGig(this.course.gig);
    this.clear();
    showGameToast(why, 'info', 2800);
  }

  public clear(): void {
    this.phase = 'idle';
    const player = this.hooks?.player;
    if (player && this.barrow && player.actor.carried === this.barrow) player.actor.letGo();
    this.barrow?.removeFromParent();
    this.barrow = null;
    this.stack = null;
    this.group?.removeFromParent();
    this.group?.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (mesh.isMesh && mesh.geometry !== this.bundleShape) mesh.geometry.dispose();
    });
    this.group = null;
    this.marker = null;
    this.loose = [];
    this.ui.update();
  }

  private async finish(done: boolean): Promise<void> {
    const course = this.course!;
    const seconds = this.t;
    const left = Math.max(0, this.left);
    const bundles = done ? this.bundles : 0;
    const host = this.host;
    const medal = !done ? null : bundles >= BUNDLES - 1 && left >= 5 ? 'gold' : bundles >= 16 ? 'silver' : bundles >= 10 ? 'bronze' : null;
    this.clear();
    const best = done && this.keepBest(course.city, { bundles, seconds: +seconds.toFixed(1), week: weekOf(this.now()) });
    const result: RunResult = { city: course.city, name: course.name, done, seconds, left, bundles, pay: 0, best, medal };
    if (done && host) {
      const online = OnlineAccount.get();
      if (online && bundles < ONLINE_LEAST) {
        online.forgetGig(course.gig);
        result.refused = `${course.trader} pays when at least half of it gets there.`;
      } else if (bundles > 0) {
        const paid = await settleGig(course.gig, ENERGY);
        if (paid === null) {
          const pay = bundles * PER_BUNDLE;
          const got = host.backend.performGig(pay, ENERGY, course.name);
          if (got.success) result.pay = pay;
          else result.refused = got.message;
        } else if (paid.ok) result.pay = paid.pay;
        else result.refused = paid.reason;
      }
      if (result.pay) host.backend.modifyNeed('fun', 8);
      if (medal) SoundEngine.getInstance().playTransactionSuccess();
    }
    if (!done) OnlineAccount.get()?.forgetGig(course.gig);
    this.result = result;
    this.ui.showResult(result, course);
  }

  // --- What is put in the street ------------------------------------------------------------------

  private build(): void {
    const course = this.course!;
    const layout = this.layout!;
    const group = new THREE.Group();
    group.name = 'money run course';
    const b = new Builder();
    const wide = this.wide(course);
    layout.gates.forEach((g, i) => {
      const last = i === layout.gates.length - 1;
      for (const side of [-1, 1]) {
        b.cylinder(last ? 0xfacc15 : 0x15803d, 0.05, 2.5, g.x + (side * wide) / 2, 0, g.z, { sides: 6, solid: false });
        b.box(0xffffff, 0.12, 0.1, 0.12, g.x + (side * wide) / 2, 2.5, g.z, { solid: false });
      }
      b.box(last ? 0xfacc15 : 0x16a34a, wide, 0.32, 0.03, g.x, 2.15, g.z, { solid: false });
    });
    for (const p of layout.planks) {
      b.box(0xb7834f, wide, 0.07, 0.34, p.x, 0, p.z, { solid: false });
      for (const side of [-1, 0, 1]) b.box(0xfacc15, wide / 7, 0.075, 0.35, p.x + (side * wide) / 3, 0, p.z, { solid: false });
    }
    group.add(b.build('money run gates', { roughness: 0.8 }));
    // The gate to go through next, lit
    const m = new Builder();
    m.box(0xfde047, wide + 0.12, 0.42, 0.07, 0, 2.1, 0, { glow: true });
    for (const side of [-1, 1]) m.box(0xfde047, 0.12, 2.5, 0.12, (side * wide) / 2, 0, 0, { glow: true });
    m.shape(0xfde047, new THREE.ConeGeometry(0.42, 0.7, 4).rotateX(Math.PI), 0, 3.25, 0, { glow: true });
    this.marker = m.build('money run next gate');
    group.add(this.marker);
    group.traverse((o) => o.layers.set(RENDER_LAYERS.STREET));
    this.hooks!.scene.add(group);
    this.group = group;
    this.showNext();
  }

  /** As wide as its half of the pavement lets a gate be */
  private wide(course: RunCourse): number {
    return Math.min(2.5, Math.abs(course.out - course.back) - 0.1);
  }

  private showNext(): void {
    const g = this.layout?.gates[this.gate];
    if (this.marker && g) this.marker.position.set(g.x, 0, g.z);
  }

  /** The bundles heaped in the tray */
  private fill(barrow: THREE.Group): void {
    this.bundleShape ??= new THREE.BoxGeometry(0.3, 0.1, 0.16);
    if (!this.noteLooks.length) this.noteLooks = NOTES.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8 }));
    const stack = new THREE.InstancedMesh(this.bundleShape, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 }), BUNDLES);
    const at = new THREE.Object3D();
    const color = new THREE.Color();
    for (let i = 0; i < BUNDLES; i++) {
      const layer = Math.floor(i / 6);
      const k = i % 6;
      at.position.set(((k % 3) - 1) * 0.31 * (layer === 0 ? 0.8 : 0.9), 0.52 + layer * 0.105, 0.38 + Math.floor(k / 3) * 0.34 + (layer % 2) * 0.05);
      at.rotation.set(0, (((i * 37) % 11) - 5) * 0.06, 0);
      at.updateMatrix();
      stack.setMatrixAt(i, at.matrix);
      stack.setColorAt(i, color.setHex(NOTES[i % NOTES.length]));
    }
    stack.name = 'money on the barrow';
    stack.frustumCulled = false;
    barrow.add(stack);
    this.stack = stack;
  }

  // --- The run ------------------------------------------------------------------------------------

  public update(delta: number): void {
    if (!this.active || delta <= 0) return;
    const hooks = this.hooks!;
    const course = this.course!;
    const layout = this.layout!;
    const player = hooks.player;
    const p = player.position;
    if (hooks.away() || player.isDriving || hooks.city() !== course.city) return this.stop('You left the barrow behind. The money run is off.');
    if (this.barrow && player.actor.carried !== this.barrow) return this.stop('You let go of the barrow. The money run is off.');
    const moved = Math.hypot(p.x - this.was.x, p.z - this.was.z);
    if (moved > 12) return this.stop('You left the barrow behind. The money run is off.');
    if (this.phase === 'ready') {
      if (moved > 0.4) {
        this.phase = 'running';
        SoundEngine.getInstance().playClickSound();
      } else {
        this.ui.update();
        return;
      }
    }
    this.t += delta;
    this.left = Math.max(0, layout.seconds - this.t);
    // How fast it is going, evened over a few frames (a slow phone's steps are uneven), and how far it swung
    const now = moved / delta;
    this.speed += (now - this.speed) * Math.min(1, delta * 10);
    const yaw = player.mesh.rotation.y;
    const swung = Math.atan2(Math.sin(yaw - this.wasYaw), Math.cos(yaw - this.wasYaw));
    const fx = Math.sin(yaw);
    const fz = Math.cos(yaw);
    const nose = { x: p.x + fx * NOSE, z: p.z + fz * NOSE };
    let hit: Parameters<typeof jolt>[2] = 'none';
    layout.planks.forEach((plank, i) => {
      // Crossed by the wheel between the last step and this one
      const before = this.was.z + Math.cos(this.wasYaw) * NOSE - plank.z;
      const after = nose.z - plank.z;
      const over = Math.sign(before) !== Math.sign(after) && Math.abs(nose.x - plank.x) < this.wide(course) / 2 + 0.3;
      if (over && this.t - this.bumpedAt > 0.35) {
        this.bumpedAt = this.t;
        this.passed.add(i);
        hit = 'plank';
      }
    });
    if (hit === 'none' && this.t - this.bumpedAt > 1.1) {
      if (this.speed > 2.5 && hooks.solids()?.at(nose.x - fx * 0.35, nose.z - fz * 0.35, 0.05)) hit = 'wall';
      else if (this.speed > 1.5 && Bodies.peopleNear(nose.x, nose.z, 1.2).some((b) => Math.hypot(b.x - nose.x, b.z - nose.z) < b.r + 0.3)) hit = 'person';
      if (hit !== 'none') {
        this.bumpedAt = this.t;
        if (hit === 'person') player.actor.say('Comot for road, abeg!', 1.6);
      }
    }
    this.wobble = Math.max(0, this.wobble - delta * 0.45) + jolt(this.speed, swung, hit);
    let fell = 0;
    while (this.wobble >= 1 && this.bundles > 0 && fell < 3) {
      this.wobble -= 1;
      fell += 1;
      this.drop(fx, fz);
    }
    if (fell > 0) {
      this.wobble = Math.min(this.wobble, 0.4);
      SoundEngine.getInstance().playThud();
    }
    // Seen: the barrow rocks with the load, and jumps at a plank
    if (this.barrow) {
      const rock = Math.min(1, this.wobble) * 0.16;
      this.barrow.rotation.z = Math.sin(this.t * 17) * rock;
      this.barrow.position.y = Math.max(0, 0.13 - (this.t - this.bumpedAt) * 0.6) * (this.t - this.bumpedAt < 0.22 ? 1 : 0);
    }
    this.moveLoose(delta, p);
    this.was.copy(p);
    this.wasYaw = yaw;

    // Through the next gate
    const g = layout.gates[this.gate];
    if (g && Math.abs(p.z - g.z) < 1.3 && Math.abs(p.x - g.x) < this.wide(course) / 2 + 0.35) {
      this.gate += 1;
      SoundEngine.getInstance().playClickSound();
      if (this.gate >= layout.gates.length) return void this.finish(true);
      this.showNext();
    }
    if (this.left <= 0) return void this.finish(false);
    if (this.bundles <= 0 && !this.loose.some((l) => l.down)) return void this.finish(false);
    this.ui.update();
  }

  /** One bundle over the side */
  private drop(fx: number, fz: number): void {
    this.bundles -= 1;
    if (this.stack) this.stack.count = this.bundles;
    const mesh = new THREE.Mesh(this.bundleShape!, this.noteLooks[this.bundles % this.noteLooks.length]);
    mesh.layers.set(RENDER_LAYERS.STREET);
    const p = this.hooks!.player.position;
    const side = Math.random() < 0.5 ? -1 : 1;
    mesh.position.set(p.x + fx * 1.1 + fz * side * 0.4, p.y + 0.95, p.z + fz * 1.1 - fx * side * 0.4);
    this.group!.add(mesh);
    this.loose.push({ mesh, vx: fz * side * (0.7 + Math.random() * 0.5) + fx * this.speed * 0.35, vy: 2 + Math.random(), vz: -fx * side * (0.7 + Math.random() * 0.5) + fz * this.speed * 0.35, down: false, mine: false });
  }

  private moveLoose(delta: number, p: THREE.Vector3): void {
    for (const l of this.loose) {
      const at = l.mesh.position;
      if (!l.down) {
        l.vy -= 9.8 * delta;
        at.x += l.vx * delta;
        at.y += l.vy * delta;
        at.z += l.vz * delta;
        l.mesh.rotation.x += delta * 9;
        if (at.y <= p.y + 0.06 && l.vy < 0) {
          at.y = p.y + 0.06;
          l.mesh.rotation.set(0, Math.random() * 3, 0);
          l.down = true;
        }
      } else if (Math.hypot(at.x - p.x, at.z - p.z) < 0.95) {
        l.mine = true;
        l.mesh.removeFromParent();
        this.bundles += 1;
        if (this.stack) this.stack.count = this.bundles;
      }
    }
    this.loose = this.loose.filter((l) => !l.mine);
  }

  /** Bundles lying in the street */
  public get onTheGround(): number {
    return this.loose.filter((l) => l.down).length;
  }
}

// --- On the screen --------------------------------------------------------------------------------

class RunHud {
  private readonly run: MoneyRun;
  private panel: HTMLDivElement | null = null;
  private card: HTMLDivElement | null = null;
  private shown = '';

  constructor(run: MoneyRun) {
    this.run = run;
  }

  private make(): HTMLDivElement {
    if (this.panel) return this.panel;
    this.panel = document.createElement('div');
    this.panel.id = 'nl-money-run';
    this.panel.className = 'nl-race nl-money-run';
    this.panel.hidden = true;
    this.panel.innerHTML = `<div class="nl-race-head"><span class="nl-race-time" data-left></span><span class="nl-race-place" data-cash></span></div>
      <div class="nl-money-run-load"><i data-wobble></i></div>
      <div class="nl-race-say" data-say></div>
      <div class="nl-race-row"><button class="nl-race-btn" data-quit>Give up</button></div>`;
    this.panel.addEventListener('click', (e) => {
      e.stopPropagation();
      if ((e.target as HTMLElement).closest('[data-quit]')) this.run.stop('You gave the barrow back.');
    });
    document.body.append(this.panel);
    return this.panel;
  }

  public update(): void {
    const run = this.run;
    if (!run.active || !run.layout) {
      if (this.panel) this.panel.hidden = true;
      this.shown = '';
      return;
    }
    const panel = this.make();
    panel.hidden = false;
    const set = (key: string, text: string) => {
      const el = panel.querySelector(`[data-${key}]`)!;
      if (el.textContent !== text) el.textContent = text;
    };
    const s = Math.ceil(run.left);
    const key = `${s}|${run.bundles}|${run.gate}|${run.phase}|${run.onTheGround}`;
    const bar = panel.querySelector<HTMLElement>('[data-wobble]')!;
    const w = Math.min(1, run.wobble);
    bar.style.transform = `scaleX(${w.toFixed(2)})`;
    bar.classList.toggle('is-high', w > 0.6);
    if (key === this.shown) return;
    this.shown = key;
    set('left', `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`);
    set('cash', `💵 ${run.bundles}`);
    set('say', run.phase === 'ready' ? 'Push to the lit gate. The clock starts when you move.'
      : run.onTheGround > 0 ? `${run.onTheGround} on the ground. Gate ${run.gate + 1} of ${run.layout.gates.length}`
      : `Gate ${run.gate + 1} of ${run.layout.gates.length}. Walk over the planks.`);
  }

  public showResult(r: RunResult, course: RunCourse): void {
    if (!this.card) {
      this.card = document.createElement('div');
      this.card.id = 'nl-money-run-result';
      this.card.className = 'nl-race-result';
      this.card.addEventListener('click', (e) => {
        e.stopPropagation();
        const act = (e.target as HTMLElement).closest<HTMLElement>('[data-run]')?.dataset.run;
        if (!act) return;
        this.card!.hidden = true;
        if (act === 'again') this.run.again(course);
      });
      document.body.append(this.card);
    }
    const medal = r.medal === 'gold' ? '🥇' : r.medal === 'silver' ? '🥈' : r.medal === 'bronze' ? '🥉' : '';
    const best = this.run.bests()[r.city];
    this.card.innerHTML = `
      <div class="nl-race-card" role="dialog" aria-label="Money run result">
        <div class="nl-race-card-top"><span class="nl-race-card-flag">${r.done ? '💵' : '⏱️'}</span><span><b>${r.done ? (r.bundles === BUNDLES ? 'Every kobo delivered!' : 'Money delivered') : 'Time is up'}</b><small>${esc(r.name)}</small></span></div>
        <div class="nl-race-card-time">${r.done ? `${r.bundles} of ${BUNDLES}` : 'Not delivered'} ${medal}</div>
        ${r.done ? `<div class="nl-race-card-note">In ${r.seconds.toFixed(1)} seconds, ${Math.floor(r.left)} to spare</div>` : `<div class="nl-race-card-note">${esc(course.trader)}: "Na so you go waka? Come try am again."</div>`}
        ${r.pay ? `<div class="nl-race-card-note is-good">${naira(r.pay)} paid in cash</div>` : ''}
        ${r.refused ? `<div class="nl-race-card-note is-bad">${esc(r.refused)}</div>` : ''}
        ${r.best ? '<div class="nl-race-card-note is-good">Your best this week</div>' : best ? `<div class="nl-race-card-note">Your best: ${best.bundles} in ${best.seconds.toFixed(1)} seconds</div>` : ''}
        <div class="nl-race-row"><button class="nl-race-btn" data-run="close">Done</button><button class="nl-race-btn is-go" data-run="again">Run again</button></div>
      </div>`;
    this.card.hidden = false;
  }
}

// --- In each city ---------------------------------------------------------------------------------

/** The trader with the barrow beside the pavement, the board over it, and what can be asked there */
export function wireMoneyRun(city: string, parent: THREE.Object3D): InteractiveObject[] {
  const course = COURSES[city];
  if (!course) return [];
  const group = new THREE.Group();
  group.name = `${city} money run`;
  parent.add(group);
  // On the building side of the way back, clear of the run
  const away = Math.sign(course.back - course.out) || 1;
  const x = course.back + away * 1.05;
  const z = course.from - 2.6;
  const inward = -away * (Math.PI / 2);
  const trader = figure(0xb45309, 0x7c2d12);
  trader.position.set(x, 0, z);
  trader.rotation.y = inward;
  group.add(trader);
  // A banner over the start, read from up and down the pavement
  const middle = (course.out + course.back) / 2;
  const span = Math.abs(course.out - course.back) + 1.5;
  for (const way of [0, Math.PI]) {
    const board = signBoard(['MONEY RUN', `${naira(BUNDLES * PER_BUNDLE)} CASH`], span, 0.8, '#14532d', '#fde047');
    board.position.set(middle, 2.95, z - 0.9 + (way ? -0.04 : 0.04));
    board.rotation.y = way;
    group.add(board);
  }
  const b = new Builder();
  for (const side of [-1, 1]) b.cylinder(0xfacc15, 0.045, 3.4, middle + (side * span) / 2, 0, z - 0.9, { sides: 6, solid: false });
  group.add(b.build('money run banner posts'));
  const spare = buildBarrow();
  spare.position.set(x - away * 0.2, 0, z - 2);
  spare.rotation.y = inward;
  group.add(spare);
  const click = clickBox(1.6, 2.6, 3);
  click.position.set(x, 1.3, z - 0.6);
  click.userData.surface = true;
  group.add(click);
  const id = `${city}-money-run`;
  PlaceActions.register(id, {
    label: () => (MoneyRun.get().active ? '💵 Finish the run first' : '💵 Money run'),
    run: (host) => {
      const run = MoneyRun.get();
      if (run.active) return;
      const best = run.bests()[city];
      const mine = best && best.week === weekOf(run.now()) ? ` Your best this week: ${best.bundles} of ${BUNDLES} in ${best.seconds.toFixed(1)} seconds.` : '';
      host.ask({
        who: course.trader,
        role: course.name,
        text: `Push my money down the road and back before time finish. Run am, but walk over the planks and round the corner, or e go fall!${mine}`,
        choices: [
          { label: 'Push the barrow', note: `Up to ${naira(BUNDLES * PER_BUNDLE)} · -${ENERGY}% Energy`, pick: () => run.start(course, host) },
          { label: 'Not now', pick: () => {} },
        ],
      });
    },
  });
  return [{
    mesh: click,
    id,
    name: course.name,
    category: 'Challenge · Cash',
    description: `Push a barrow of cash down the pavement and back, through every gate, before the time is up. ${naira(PER_BUNDLE)} for each bundle that gets there. The planks move every week.`,
    interactionPoint: new THREE.Vector3(x - away * 1.15, 0, z),
  }];
}
