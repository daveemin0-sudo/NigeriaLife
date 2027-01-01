import * as THREE from 'three';
import type { DrivableVehicle } from '../world/DrivableVehicle';
import type { RoadHooks, Spot } from '../world/incidents/RescueWay';
import type { CarBody } from '../world/Bodies';
import { StoryUI, type Card } from './StoryUI';
import type { Cast } from './Person';

/** What the story needs from the game */
export interface StoryHost {
  scene: THREE.Object3D;
  camera(): THREE.PerspectiveCamera;
  /** The view goes back behind the player (or their car) */
  release(): void;
  keys: Record<string, boolean>;
  player(): THREE.Vector3;
  /** On foot, stood here */
  stand(x: number, z: number, yaw: number): void;
  name(): string;
  /** Into this vehicle, and out of whatever they are in */
  board(car: DrivableVehicle): void;
  getOut(): void;
  addCar(car: DrivableVehicle): void;
  removeCar(car: DrivableVehicle): void;
  roads: RoadHooks;
  bodies(x: number, z: number, range: number, out: CarBody[]): void;
  way(from: Spot, to: Spot): Spot[] | null;
  ground(x: number, z: number): number;
  /** Nobody in this lane of the open road between here and there */
  clearLane(fixed: number, from: number, to: number): void;
  /** Traffic going south on the open road spaced out between here and there: always a way through */
  thin(from: number, to: number, more?: boolean): void;
  /** Less traffic about (1 as usual); `now`, on the street in view too */
  calm(share: number, now?: boolean): void;
  /** Traffic going south keeps to town speed on the open road, to be overtaken (0), or drives as usual (1) */
  hurry(share: number): void;
  /** The hour the scene is set at; null gives the player their own clock back */
  hour(hour: number | null): void;
  /** Where somebody stands at this door */
  door(id: string): Spot | null;
  pay(amount: number, why: string): void;
  shake(blow: number): void;
  sound: { crash(hard: number): void; horn(kind: string): void; thud(): void; good(): void; door(open: boolean): void };
  music(song: string | null): void;
  /** The story is over: their own music back */
  done(): void;
  /** Everything held where it is while a question is up (their keys let go, the bus stopped), then let go on as it was */
  hold(on: boolean): void;
  /** What is on the screen now, as a picture */
  picture(): HTMLCanvasElement | null;
  /** The game is drawing (not still getting its graphics ready) */
  drawing(): boolean;
  /** Every frame: the scene's hour stands still */
  frame(): void;
}

/** One stretch of the story: it goes on when what it yields is so (nothing: the next frame) */
export type Beat<T = void> = Generator<(() => boolean) | undefined, T, unknown>;

/** Who is speaking, and the colour of their name */
export interface Voice { name: string; colour: string }

export type Shot = (t: number, eye: THREE.Vector3, look: THREE.Vector3) => number | void;

export class Stage {
  public readonly ui: StoryUI;
  public readonly host: StoryHost;
  public time = 0;
  public delta = 0;
  /** In a scene the camera is the story's and the player's hands are off */
  public cine = false;
  /** The player asked to get on with it */
  public skipping = false;
  private skippable = false;
  private tapped = false;
  private shot: Shot | null = null;
  private shotAt = 0;
  private readonly eye = new THREE.Vector3();
  private readonly look = new THREE.Vector3();
  private readonly cast = new Set<Cast>();
  private readonly tasks = new Set<(delta: number) => void>();
  private readonly undo: Array<() => void> = [];
  private barkFor = 0;
  private barkRest = 0;
  private readonly told = new Map<string, number>();
  private readonly tap = (e: Event) => {
    if (this.cine && !(e.target as HTMLElement).closest?.('#nk button')) this.tapped = true;
  };

  constructor(host: StoryHost, on: { leave: () => void }) {
    this.host = host;
    this.ui = new StoryUI({ skip: () => { if (this.skippable) this.skipping = true; }, leave: on.leave, snap: () => { this.snapped = true; } });
    window.addEventListener('pointerdown', this.tap);
  }

  public snapped = false;
  /** Ground a scene needs to itself: people walking by go round it */
  public room: { x: number; z: number; r: number } | null = null;
  /** The bus has hit something this hard (0 to 1); the player has used the horn */
  public onKnock: ((blow: number) => void) | null = null;
  public onHorn: (() => void) | null = null;

  public update(delta: number): void {
    this.time += delta;
    this.delta = delta;
    this.host.frame();
    for (const task of [...this.tasks]) task(delta);
    for (const who of this.cast) who.update(delta);
    this.barkRest -= delta;
    if (this.barkFor > 0 && (this.barkFor -= delta) <= 0) this.ui.hush();
    if (this.cine) for (const k of Object.keys(this.host.keys)) this.host.keys[k] = false;
    if (this.cine && this.shot) {
      const camera = this.host.camera();
      const fov = this.shot(this.time - this.shotAt, this.eye, this.look) ?? 42;
      camera.position.copy(this.eye);
      camera.lookAt(this.look);
      // (the game has already turned it to its own view this frame: placed afresh, or a shot that holds still is drawn that way)
      camera.updateMatrix();
      camera.matrixWorldNeedsUpdate = true;
      if (Math.abs(camera.fov - fov) > 0.01) {
        camera.fov = fov;
        camera.updateProjectionMatrix();
      }
      camera.updateMatrixWorld();
    }
  }

  /** Something to be put right when this mission is over, however it ends */
  public after(undo: () => void): void {
    this.undo.push(undo);
  }

  public clear(): void {
    while (this.undo.length) this.undo.pop()!();
    for (const who of this.cast) who.dispose();
    this.cast.clear();
    this.tasks.clear();
    this.shot = null;
    this.onKnock = this.onHorn = null;
    this.room = null;
    this.cine = this.skipping = false;
    this.ui.card(null);
    this.ui.job(null);
    this.ui.meter(null);
    this.ui.danger(0);
    this.ui.title(null);
    this.ui.place(null);
    this.ui.snap(false);
    this.ui.hush();
  }

  public dispose(): void {
    this.clear();
    window.removeEventListener('pointerdown', this.tap);
    this.ui.dispose();
  }

  // ------------------------------------------------------------------ people and things

  public enter<T extends Cast>(who: T, into: THREE.Object3D = this.host.scene): T {
    into.add(who.holder);
    this.cast.add(who);
    return who;
  }

  public exit(who: Cast): void {
    this.cast.delete(who);
    who.dispose();
  }

  /** Where everybody in the scene is standing, for walkers to go round */
  public *standing(): Iterable<Spot & { r: number }> {
    if (this.room) yield this.room;
    for (const who of this.cast) if (who.holder.parent === this.host.scene) yield { x: who.holder.position.x, z: who.holder.position.z, r: 0.4 };
  }

  /** Done every frame until it is stopped */
  public during(task: (delta: number) => void): () => void {
    this.tasks.add(task);
    return () => this.tasks.delete(task);
  }

  // ------------------------------------------------------------------ the camera

  public scene(skippable = true): void {
    this.cine = true;
    this.skippable = skippable;
    this.ui.mode('cine');
    this.ui.canSkip(skippable);
    this.ui.job(null);
    this.ui.meter(null);
    this.barkFor = 0;
    this.ui.hush();
  }

  /** Back to the player */
  public play(): void {
    const was = this.cine;
    this.cine = this.skipping = this.skippable = false;
    this.shot = null;
    this.ui.mode('play');
    this.ui.canSkip(false);
    this.ui.hush();
    if (was) this.host.release();
  }

  public cut(shot: Shot): void {
    this.shot = shot;
    this.shotAt = this.time;
  }

  /** From here to there over some seconds, looking at a spot */
  public pan(from: [number, number, number], to: [number, number, number], at: [number, number, number], seconds: number, fov = 42): void {
    this.cut((t, eye, look) => {
      const k = THREE.MathUtils.smoothstep(t, 0, seconds);
      eye.set(from[0] + (to[0] - from[0]) * k, from[1] + (to[1] - from[1]) * k, from[2] + (to[2] - from[2]) * k);
      look.set(...at);
      return fov;
    });
  }

  /** Riding along with something: the eye and what it looks at, both as seen from it (x to its left, y up, z ahead) */
  public ride(on: THREE.Object3D, eye: [number, number, number], at: [number, number, number], fov = 42, drift: [number, number, number] = [0, 0, 0]): void {
    this.cut((t, e, l) => {
      on.updateMatrixWorld();
      e.set(eye[0] + drift[0] * t, eye[1] + drift[1] * t, eye[2] + drift[2] * t).applyMatrix4(on.matrixWorld);
      l.set(...at).applyMatrix4(on.matrixWorld);
      return fov;
    });
  }

  // ------------------------------------------------------------------ time and talk

  public *wait(seconds: number): Beat {
    const until = this.time + seconds;
    yield () => this.skipping || this.time >= until;
  }

  public *until(so: () => boolean): Beat {
    yield so;
  }

  /** A line in a scene: up long enough to be read, or until the screen is tapped */
  public *say(who: Voice, text: string, extra = 0): Beat {
    if (this.skipping) return;
    this.ui.say(who.name, text, who.colour);
    const from = this.time;
    const until = from + 0.85 + text.length * 0.042 + extra;
    this.tapped = false;
    yield () => this.skipping || this.time >= until || (this.tapped && this.time > from + 0.25);
    this.ui.hush();
  }

  public *ask(who: Voice, text: string, options: string[]): Beat<number> {
    // A question is never skipped past: the answer is the player's (and then on, if they were skipping)
    const skipping = this.skipping;
    this.skipping = false;
    let picked = -1;
    this.ui.say(who.name, text, who.colour);
    this.ui.canSkip(false);
    this.ui.ask(options, (n) => { picked = n; });
    yield () => picked >= 0;
    this.ui.hush();
    this.ui.canSkip(this.skippable);
    this.skipping = skipping;
    return picked;
  }

  public *card(card: Omit<Card, 'buttons'>, buttons: string[], also: Record<number, () => void> = {}): Beat<number> {
    this.skipping = false;
    let picked = -1;
    this.ui.card({ ...card, buttons: buttons.map((label, n) => ({ label, main: n === buttons.length - 1, run: () => { if (also[n]) also[n](); else picked = n; } })) });
    yield () => picked >= 0;
    this.ui.card(null);
    return picked;
  }

  /** Something called out while the player is busy. Never over another line, never the same one twice running; `now` cuts in */
  public bark(who: Voice, lines: string | readonly string[], now = false): boolean {
    if (this.cine || (!now && (this.barkFor > 0 || this.barkRest > 0))) return false;
    let text: string;
    if (typeof lines === 'string') text = lines;
    else {
      const key = lines[0];
      const n = this.told.get(key) ?? 0;
      this.told.set(key, n + 1);
      text = lines[n % lines.length];
    }
    this.ui.say(who.name, text, who.colour);
    this.barkFor = 1.3 + text.length * 0.045;
    this.barkRest = this.barkFor + 0.9;
    return true;
  }

  public get quiet(): boolean {
    return this.barkFor <= 0 && this.barkRest <= 0;
  }
}

/** A gold ring on the ground and a column of light over it: be here */
export function beacon(x: number, z: number, r: number, y = 0): THREE.Group {
  const group = new THREE.Group();
  group.name = 'story beacon';
  const ring = new THREE.Mesh(new THREE.RingGeometry(r * 0.86, r, 40), new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.9, depthWrite: false, fog: false }));
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.06;
  const fade = document.createElement('canvas');
  fade.width = 2;
  fade.height = 64;
  const g = fade.getContext('2d')!;
  const grad = g.createLinearGradient(0, 0, 0, 64);
  grad.addColorStop(0, 'rgba(250,204,21,0)');
  grad.addColorStop(1, 'rgba(250,204,21,.6)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 2, 64);
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.93, r * 0.93, 7, 32, 1, true), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(fade), transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  wall.position.y = 3.5;
  group.add(ring, wall);
  group.position.set(x, y, z);
  return group;
}

/** A mark that hangs over somebody to be kept in sight, the same size however far off they are */
export function overhead(colour = '#ef4444'): THREE.Sprite {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  g.beginPath();
  g.moveTo(8, 12);
  g.lineTo(56, 12);
  g.lineTo(32, 54);
  g.closePath();
  g.lineJoin = 'round';
  g.lineWidth = 7;
  g.strokeStyle = 'rgba(0,0,0,.75)';
  g.stroke();
  g.fillStyle = colour;
  g.fill();
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, sizeAttenuation: false, depthTest: false, depthWrite: false, transparent: true, fog: false }));
  s.scale.set(0.05, 0.05, 1);
  s.renderOrder = 50;
  s.name = 'story mark';
  return s;
}
