import * as THREE from 'three';
import { fareOf, seatsOf } from '../transit/Fares';
import type { Player } from '../player/Player';
import type { Solids } from './plan/Solids';
import { SignageLibrary } from '../materials/SignageLibrary';
import { MaterialLibrary } from '../materials/MaterialLibrary';
import { AssetManager } from '../assets/AssetManager';
import { SoundEngine } from '../audio/SoundEngine';
import { showGameToast } from '../ui/GameToast';
import { BackendService } from '../backend/BackendService';
import { LagosStreetLifeSystem } from './LagosStreetLifeSystem';
import type { Zone } from './plan/CityPlan';
import type { KerbSet } from './plan/Kerbs';
import { Bodies, bodyOf, depthIntoCar, type CarBody } from './Bodies';
import { buildCarBody, CAR_SPECS, type CarSpec } from './vehicles/CarBodyKit';
import {
  addKekeBody,
  addOkadaBody,
  buildKekeSteer,
  buildOkadaSteer,
  KEKE_LAYOUT,
  OKADA_LAYOUT,
} from './vehicles/KekeOkadaModels';
import type { AutoDrive } from './AutoDrive';
import { BikeRider } from './vehicles/BikeRider';
import { CarLights } from './vehicles/CarLights';
import { CarDamage, type Face } from './vehicles/CarDamage';
import { ambulanceMarks, danfoBands, dressRealCar, kekeSaying } from './vehicles/RealCars';
import {
  ASSIST_HANDS_ON, MOST_SLIP, REVERSE_PAUSE, SLIDE_SPEED, assistYawRate, followRate, handlingOf, nextSpeed, roadUnder, slideAfter, sliderAngle, turnWheel, turnWheelTo, weightOf, wheelAngle, yawRate,
} from './VehicleHandling';
import { TyreMarks } from './vehicles/TyreMarks';

/** Below this speed (m/s, about 11 km/h) a car may be driven over the kerb, off the road */
const KERB_SPEED = 3;
/** A car caught on a kerb with no way on or back bumps over it, this slowly, for so many seconds at most */
const BUMP_SPEED = 2;
const BUMP_FOR = 3;

export type VehicleType =
  | 'danfo'
  | 'keke'
  | 'suv'
  | 'okada'
  | 'sedan'
  | 'luxury_sedan'
  | 'gwagon'
  | 'sports_car'
  | 'electric_car'
  | 'ambulance';

/** Where people wait for a ride, and getting them aboard (the street crowd does this) */
export interface BusStops {
  /** The stop a vehicle at (x, z) is pulled up at, or -1 */
  stopAt(x: number, z: number): number;
  /** The front of the queue walks to the door; `onBoard` says if the vehicle was still there. False if nobody waits. */
  board(stop: number, doorX: number, doorZ: number, onBoard: () => boolean): boolean;
}

export interface VehicleConfig {
  id: string;
  name: string;
  type: VehicleType;
  maxSpeed: number;     // Units/sec
  reverseSpeed: number;
  acceleration: number;
  braking: number;
  turnSpeed: number;
  friction: number;
  hornText: string;
  /** The body to build it with (a CarBodyKit shape), when it differs from its type's own */
  body?: string;
  /** Its paint colour */
  paint?: number;
}

/** Longest step a driven car is worked out in; a longer frame is split (see update) */
const MAX_DRIVE_STEP = 0.055;

export class DrivableVehicle {
  /** What cannot be driven through where the game is now: set once by the game */
  public static solids: (() => Solids | null) | null = null;
  /** The streets of the city the game is in, for the road assist: set once by the game */
  public static roads: (() => readonly Zone[] | null) | null = null;
  /**
   * Is this point on a road (a carriageway) a vehicle drives along? Set by the game. At speed the
   * kerb is a barrier: a car scrapes along it and cannot mount the pavement into a building or a
   * field. Below KERB_SPEED it can be driven over on purpose: into a forecourt, a driveway, a lay-by.
   */
  public static onRoad: ((x: number, z: number) => boolean) | null = null;
  /** The pavements a driven car may not go onto at any speed, but at a way in for vehicles: set by the game (src/world/plan/Kerbs.ts) */
  public static kerbs: (() => KerbSet | null) | null = null;
  /** How high the ground is at (x, z) in the city shown (a pavement, a forecourt), so a car stands on it */
  public static ground: ((x: number, z: number, y: number) => number) | null = null;
  /**
   * Raised ground (a ramp, a deck, a car park floor): whether the car at this height is up on it, and
   * whether it may go on to a point there (the deck's edges hold it). Null where a city has none.
   */
  public static decks: { up(x: number, z: number, y: number): boolean; canGo(x: number, z: number, y: number): boolean } | null = null;
  private kerbToastAt = 0;
  /** Seconds left of bumping over a kerb it was caught on */
  private bumping = 0;
  /** The bus stops and the people waiting at them, for danfos and kekes: set once by the game */
  public static busStops: BusStops | null = null;
  /** Pays a boarding passenger's fare through the game server, when there is one (set by the game) */
  public static payFare: ((stop: number, type: string, fare: number, what: string) => void) | null = null;
  /** People in front of a vehicle step out of its way: returns how many moved (set by the game) */
  public static makeWay: ((x: number, z: number, dirX: number, dirZ: number, range: number, halfWidth: number) => number) | null = null;
  /** Vehicles ahead hear the horn: they hurry on where the road is free and move over (set by the game) */
  public static hootTraffic: ((x: number, z: number, dirX: number, dirZ: number, range: number, halfWidth: number) => number) | null = null;
  /** The horn with a trafficator on (-1 left, 1 right): the driver coming on that side is asked to let this car in. False if there is nobody there (set by the game) */
  public static askIn: ((x: number, z: number, dirX: number, dirZ: number, side: -1 | 1, speed: number) => boolean) | null = null;
  /** Handling tests drive on a road with nobody else on it */
  public static ignoreBodies = false;
  /** The camera is on the bonnet of the car the player drives (the horn bubble would fill the screen) */
  public static eyeOnTheBonnet: (() => boolean) | null = null;
  /** The player's own horn, heard from the bonnet: shown on the screen instead of over the car */
  public static ownHorn: ((text: string, seconds: number) => void) | null = null;
  /** The car driving itself, while it does: set by the game */
  public static auto: AutoDrive | null = null;
  /** Told when the car stops driving itself: the driver took over, or it has arrived */
  public static autoOver: ((arrived: boolean) => void) | null = null;
  /** The driver has a convoy clearing the road (set by the game): cars pulling over for it never stop them */
  public static clearsTraffic: () => boolean = () => false;
  /** Is this spot open water (the lagoon, the sea), not a bridge or a jetty over it? A car is kept out of it */
  public static water: ((x: number, z: number) => boolean) | null = null;
  /** How far below the road the water's surface is (the lagoon under Third Mainland Bridge) */
  public static waterLevel = -3.2;
  /** A car that went into the water has sunk: the driver climbs out onto `land` (the nearest dry ground) */
  public static onSunk: ((car: DrivableVehicle, land: { x: number; z: number }) => void) | null = null;
  /** The driver is hurt in a crash: `by` points of health, and how hard the blow was (0 to 1) */
  public static onDriverHurt: ((by: number, blow: number) => void) | null = null;
  /** The player's car took a knock: how hard (0 to 1), so the camera can feel it */
  public static onKnock: ((blow: number) => void) | null = null;
  /**
   * The car being driven has run into people at more than a walking pace: `box` is where it would be
   * (its heading the way it is going), `speed` how fast. True if someone was knocked down (thrown
   * clear: the car goes on, slowed); false and the car is stopped by them, as by anyone in its way.
   */
  public static onPersonHit: ((car: DrivableVehicle, box: CarBody, speed: number) => boolean) | null = null;
  /** How fast a car must be going for a person in its way to be knocked down, not just bumped, m/s (10 km/h) */
  public static readonly KNOCK_SPEED = 2.8;
  /** Is it night (headlights on, tail lights lit)? */
  public static night: () => boolean = () => false;
  /** Its working lights: brake, reversing, indicators, hazards, headlights (cars, not bikes or kekes) */
  public lights: CarLights | null = null;
  /** The side it is signalling (-1 left, 1 right) and how much longer the signal stays on after the turn */
  private indicating: -1 | 0 | 1 = 0;
  private indicateHold = 0;
  /** The trafficator its driver has put on (-1 left, 1 right), and where and which way the car was going then */
  private signal: -1 | 0 | 1 = 0;
  private readonly signalFrom = { x: 0, z: 0, yaw: 0, over: 0 };
  /** Hazards on (after a crash, broken down) */
  public hazards = false;
  /** What it has been through: dents, scratches, broken lamps, the bonnet, smoke (cars, not bikes or kekes) */
  public damage: CarDamage | null = null;
  /** When each face was last hurt, so one long scrape is not counted sixty times a second */
  private hurtAt: Record<Face, number> = { front: 0, rear: 0, left: 0, right: 0 };
  private crashToastAt = 0;

  /**
   * A knock on one face of the car at `speed`. Dents, scratches, lamps and the bonnet follow from it
   * (CarDamage); a hard one is said, and a wreck puts its hazards on.
   */
  private impact(face: Face, speed: number, scrape = false): void {
    if (!this.damage || !this.driver) return;
    const now = performance.now();
    if (now - this.hurtAt[face] < (scrape ? 900 : 500)) return;
    const done = this.damage.hit(face, speed, scrape);
    // A knock is felt by how hard it was, bent metal or not: a bump at walking pace rocks the car and leaves no mark
    const felt = scrape ? done : Math.min(1, Math.max(done, (Math.abs(speed) - 0.8) / 24));
    if (felt <= 0) return;
    this.hurtAt[face] = now;
    DrivableVehicle.onKnock?.(scrape ? done * 0.4 : felt);
    // The body is thrown by the knock: back (or forward) on its springs, or over to the side
    if (this.sprung) {
      const kick = Math.min(0.09, felt * 0.12) * (scrape ? 0.3 : 1);
      if (face === 'front') this.pitchVel += kick * 9;
      else if (face === 'rear') this.pitchVel -= kick * 9;
      else this.rollVel += (face === 'left' ? -1 : 1) * kick * 9;
    }
    // Heard as hard as it was: a crunch with the body's thump, a scrape along the side, glass at a hard knock
    SoundEngine.getInstance().crash(scrape ? done * 2 : Math.max(done * 2, felt * 0.7), scrape, !scrape && (done > 0.22 || (face !== 'left' && face !== 'right' && done > 0.12)));
    if (done <= 0) return;
    // A hard blow hurts the one at the wheel too: thrown against the belt and the wheel, worse head on
    if (!scrape && done > 0.18) DrivableVehicle.onDriverHurt?.(Math.round(done * (face === 'front' || face === 'rear' ? 40 : 28)), done);
    if (this.damage.health < 0.3) this.hazards = true;
    if (done > 0.12 && now - this.crashToastAt > 2500) {
      this.crashToastAt = now;
      const part = face === 'front' ? 'front' : face === 'rear' ? 'back' : `${face} side`;
      const state = this.damage.bonnetOff && face === 'front'
        ? 'The bonnet don fly comot!'
        : this.damage.health < 0.3
          ? 'The car is badly smashed and smoking. Take it to a mechanic.'
          : `The ${part} is dented. A mechanic can beat it out.`;
      showGameToast(`💥 Crash! ${state}`, 'error', 3600);
    }
  }

  /** Which side of the car (its +x is its left) another car at (x, z) is on */
  private sideTowards(x: number, z: number): Face {
    const yaw = this.mesh.rotation.y;
    const dx = x - this.mesh.position.x;
    const dz = z - this.mesh.position.z;
    return dx * Math.cos(yaw) - dz * Math.sin(yaw) > 0 ? 'left' : 'right';
  }

  /** The face a blocked step (the part of it that did not happen) was pressing into */
  private faceOfBlocked(bx: number, bz: number): Face {
    const yaw = this.mesh.rotation.y;
    const ahead = bx * Math.sin(yaw) + bz * Math.cos(yaw);
    const across = bx * Math.cos(yaw) - bz * Math.sin(yaw);
    if (Math.abs(ahead) >= Math.abs(across)) return ahead >= 0 ? 'front' : 'rear';
    return across > 0 ? 'left' : 'right';
  }
  /** Seconds since the car went into the water and began to sink (-1: not sinking) */
  private sinking = -1;

  /** Is it going down in the water now (nothing the driver does moves it)? */
  public get isSinking(): boolean {
    return this.sinking >= 0;
  }
  /** The stop where the people now aboard got on (-1: none yet) */
  private boardedAt: number = -1;
  private boardingNow: boolean = false;

  public id: string;
  public name: string;
  public type: VehicleType;
  public mesh: THREE.Group;
  public config: VehicleConfig;

  /** The city it stands in: it is drawn and moved only while that city is the one on show */
  public city: string = 'lagos';
  public currentSpeed: number = 0;
  /** The accelerator: 1 held down, 0 off (the engine's voice follows it) */
  public throttle = 0;

  /**
   * The body on its springs, as a car has weight: the nose dips under braking and lifts under power, the body
   * leans out in a bend, and a knock throws it. Each is a spring with damping (about 1.2 to 1.5 swings a second,
   * settling in a fraction of a second, a little bounce at the end), over the wheels, which stay on the road
   * (the springs between them squeeze and stretch). Only what is seen: steering, speed and the car's outline on
   * the road are unchanged. Okadas and kekes are ridden, not sprung like this (the rider leans).
   */
  public pitch = 0;
  public roll = 0;
  private pitchVel = 0;
  private rollVel = 0;
  /** The ground's own side tilt (half up on a kerb), which the body's roll sits on */
  private groundTilt = 0;
  private swaySpeed = 0;
  private smoothAccel = 0;
  private sprungWheels: Array<{ wheel: THREE.Object3D; y: number; x: number; z: number; scale: number }> | null = null;
  private get sprung(): boolean {
    return !/okada|keke|bicycle/.test(this.type);
  }

  private sway(delta: number, turn: number): void {
    if (!this.sprung || delta <= 0 || this.sinking >= 0) return;
    // How heavy it is on its springs: a danfo or a truck leans and dips most, a sports car least
    const soft = /danfo|truck|ambulance/.test(this.type) ? 1.45 : /suv|gwagon|luxury_suv/.test(this.type) ? 1.2 : /sports/.test(this.type) ? 0.55 : 1;
    const speed = this.currentSpeed;
    const raw = THREE.MathUtils.clamp((speed - this.swaySpeed) / delta, -12, 12);
    this.swaySpeed = speed;
    // The springs feel the push and the braking a moment after the tyres do
    this.smoothAccel += (raw - this.smoothAccel) * Math.min(1, delta * 12);
    const forward = Math.sign(speed || 1);
    // Braking (slowing while going forward) puts the nose down: +pitch is nose down
    const wantPitch = this.driver ? THREE.MathUtils.clamp(-this.smoothAccel * forward * 0.0055 * soft, -0.05, 0.062) : 0;
    // Out in the bend: turning toward its +x side, the body leans the other way (+roll lifts its +x side)
    const sideways = this.driver ? speed * turn : 0;
    const wantRoll = THREE.MathUtils.clamp(sideways * 0.0105 * soft, -0.09, 0.09);
    const spring = (x: number, v: number, want: number, hz: number, dt: number): [number, number] => {
      const w = Math.PI * 2 * hz;
      // Damped, a touch under critical, so it settles with one small rebound
      const a = w * w * (want - x) - 2 * 0.72 * w * v;
      v += a * dt;
      return [x + v * dt, v];
    };
    // Short steps: a long frame on a phone must not make the spring ring
    const steps = Math.max(1, Math.ceil(delta / 0.02));
    const dt = delta / steps;
    for (let i = 0; i < steps; i++) {
      [this.pitch, this.pitchVel] = spring(this.pitch, this.pitchVel, wantPitch, 1.45, dt);
      [this.roll, this.rollVel] = spring(this.roll, this.rollVel, wantRoll, 1.2, dt);
    }
    if (!this.driver && Math.abs(this.pitch) < 1e-4 && Math.abs(this.roll) < 1e-4 && Math.abs(this.pitchVel) < 1e-3 && Math.abs(this.rollVel) < 1e-3) {
      this.pitch = this.roll = this.pitchVel = this.rollVel = 0;
    }
    this.mesh.rotation.x = this.pitch;
    this.mesh.rotation.z = this.groundTilt + this.roll;
    this.keepWheelsDown();
  }

  /** The wheels stay on the road while the body moves over them: each is moved up or down in the body by as much as the body moved there */
  private keepWheelsDown(): void {
    // (Measured again when the car's real model arrives with its own wheels)
    if (!this.sprungWheels || this.sprungWheels.length !== this.wheels.length || this.sprungWheels[0]?.wheel !== this.wheels[0]) {
      this.sprungWheels = [];
      if (!this.wheels.length) return;
      // Where each wheel sits in the car, measured once with the body level
      const x0 = this.mesh.rotation.x;
      const z0 = this.mesh.rotation.z;
      this.mesh.rotation.x = 0;
      this.mesh.rotation.z = 0;
      this.mesh.updateMatrixWorld(true);
      const inv = new THREE.Matrix4().copy(this.mesh.matrixWorld).invert();
      const at = new THREE.Vector3();
      const scale = new THREE.Vector3();
      const meshScale = this.mesh.getWorldScale(new THREE.Vector3()).y || 1;
      for (const wheel of this.wheels) {
        if (!wheel.parent) continue;
        wheel.getWorldPosition(at).applyMatrix4(inv);
        const s = wheel.parent.getWorldScale(scale).y / meshScale || 1;
        this.sprungWheels.push({ wheel, y: wheel.position.y, x: at.x, z: at.z, scale: s });
      }
      this.mesh.rotation.x = x0;
      this.mesh.rotation.z = z0;
    }
    const sp = Math.sin(this.pitch);
    const sr = Math.sin(this.roll);
    for (const w of this.sprungWheels) w.wheel.position.y = w.y + (w.z * sp - w.x * sr) / w.scale;
  }
  /**
   * How hard the tyres are working at the edge of their grip, 0 to 1: sideways in a fast bend, or braking hard
   * at speed (the tyres' squeal follows it), or let go altogether with the handbrake on.
   */
  public squeal = 0;
  private lastSpeedForTyres = 0;

  /** Sideways pull in the bend (speed times how fast it turns) and the braking, as the squeal */
  private feelTheTyres(turn: number, delta: number): void {
    if (delta <= 0) return;
    const speed = Math.abs(this.currentSpeed);
    const sideways = speed * Math.abs(turn);
    const braking = Math.max(0, (Math.abs(this.lastSpeedForTyres) - speed) / delta);
    this.lastSpeedForTyres = this.currentSpeed;
    // About 0.55 g sideways or 0.7 g of braking above 30 km/h starts it; it is full at about 0.9 g
    const fromBend = (sideways - 5.4) / 3.4;
    const fromBrake = speed > 8 ? (braking - 6.8) / 3 : 0;
    const fromSlide = Math.max(this.slide > 0.2 ? Math.min(1, 0.35 + Math.abs(this.slip) * 1.6) * this.slide : 0, this.burning ? 0.9 : 0);
    const want = Math.min(1, Math.max(0, fromBend, fromBrake, fromSlide));
    this.squeal += (want - this.squeal) * Math.min(1, delta * (want > this.squeal ? 14 : 6));
  }

  /** The rubber and the smoke its tyres leave, shared by every car: added to the scene by the game */
  public static readonly marks = new TyreMarks();
  /** How loose the back of the car is: 0 gripping, 1 sliding with the handbrake on */
  public slide = 0;
  /** How far its nose points off the way it is going, radians: 0 on gripping tyres (+ is nose to the left) */
  public slip = 0;
  /** Standing still with its driven wheels spinning: handbrake and gas together */
  public burning = false;
  /** Turned by a knock, rad/s: dies away in a moment */
  private knockedRound = 0;
  /** This slide, from when the back let go: how far it has gone sideways, metres, and whether it hit anything */
  private slidFor = 0;
  /** Told when a slide has ended clean: how many metres of it */
  public static onSlide: ((metres: number) => void) | null = null;

  /** How far off it is going to where it points, once it has gone wide of it: nothing while it grips */
  private measureSlip(): void {
    if (this.slide <= 0.02 || !this.velocityDirection || this.currentSpeed < 1) {
      this.slip = 0;
      return;
    }
    const heading = this.mesh.rotation.y;
    const going = Math.atan2(this.velocityDirection.x, this.velocityDirection.y);
    this.slip = Math.atan2(Math.sin(heading - going), Math.cos(heading - going));
  }

  /** Rubber on the road and smoke in the air from whichever wheels are sliding */
  private smokeClock = 0;
  private leaveMarks(delta: number): void {
    if (!this.sprung || !this.driver) return;
    const marks = DrivableVehicle.marks;
    const speed = Math.abs(this.currentSpeed);
    const sideways = this.slide > 0.25 && Math.abs(this.slip) > 0.14;
    const hard = sideways || this.burning || (this.squeal > 0.72 && speed > 6);
    if (!hard) {
      marks.lift(this.id);
      return;
    }
    const me = bodyOf(this.mesh, this.myBody);
    const fx = Math.sin(me.yaw);
    const fz = Math.cos(me.yaw);
    const y = this.mesh.position.y;
    const going = this.velocityDirection;
    this.smokeClock += delta;
    const puff = (sideways || this.burning) && this.smokeClock > 0.09;
    if (puff) this.smokeClock = 0;
    for (const [end, name] of [[-1, 'r'], [1, 'f']] as const) {
      // The back wheels in a slide, all four when it is only braking or cornering hard
      if (end === 1 && (sideways || this.burning)) continue;
      for (const side of [-1, 1]) {
        const x = me.x + fx * me.halfLength * 0.62 * end + fz * me.halfWidth * 0.8 * side;
        const z = me.z + fz * me.halfLength * 0.62 * end - fx * me.halfWidth * 0.8 * side;
        if (!this.burning) marks.lay(`${this.id}/${name}${side}`, x, y, z, going ? going.x : fx, going ? going.y : fz, 0.2);
        if (puff && Math.random() < 0.7) marks.puff(x, y, z, 0.9 + Math.min(1, speed / 18) * 0.7);
      }
    }
  }
  public turnAngle: number = 0;
  public driver: Player | null = null;

  // Vehicle Handling, Steering Physics & Lane Centering
  public static steeringSensitivity: number = 1.0;
  /** A finger on the steering slider: -1 (full left of the pad) to +1 (full right); null when no finger is on it */
  public static touchSteer: number | null = null;
  public static laneAssistStrength: number = 0.85;
  public static cameraSmoothing: number = 1.0;

  /** Keeps the three driving options on this device */
  public static saveSettings(): void {
    try {
      localStorage.setItem(
        'nigerialife.driving',
        JSON.stringify({ steering: DrivableVehicle.steeringSensitivity, assist: DrivableVehicle.laneAssistStrength, camera: DrivableVehicle.cameraSmoothing })
      );
    } catch {
      // Not kept, but still in force for this visit
    }
  }

  public static loadSettings(): void {
    try {
      const saved = JSON.parse(localStorage.getItem('nigerialife.driving') || 'null');
      const ok = (v: unknown, lo: number, hi: number) => typeof v === 'number' && v >= lo && v <= hi;
      if (saved && ok(saved.steering, 0.5, 1.5)) DrivableVehicle.steeringSensitivity = saved.steering;
      if (saved && ok(saved.assist, 0, 1)) DrivableVehicle.laneAssistStrength = saved.assist;
      if (saved && ok(saved.camera, 0.5, 1.5)) DrivableVehicle.cameraSmoothing = saved.camera;
    } catch {
      // Defaults
    }
  }

  public steerInput: number = 0;
  /** Braked to a stop with the pedal still down: how long it has stood there (it backs up after REVERSE_PAUSE) */
  private stoppedOnBrake = -1;
  /** The wheel was last turned by a finger on the slider (until it is back in the middle, or a key takes over) */
  private byFinger = false;
  public isCenteringActive: boolean = false;
  private velocityDirection: THREE.Vector2 = new THREE.Vector2(0, 1);

  // Fuel System (Milestone B)
  public fuel: number = 85; // 0 - 100%
  public isLowFuelWarned: boolean = false;

  // Commercial Transit & Fare Collection System (Milestone B)
  public isCommercialTransit: boolean = false;
  public passengers: number = 0;
  public maxPassengers: number = 8;
  public fareRate: number = 350;
  public totalFaresCollected: number = 0;
  public pickupTimer: number = 0;

  private wheels: THREE.Mesh[] = [];
  private steerWheels: THREE.Mesh[] = [];
  private hornDisplayGroup: THREE.Group;
  private hornTimer: number = 0;
  private hornTextMesh?: THREE.Sprite;

  constructor(config: VehicleConfig, initialPos: THREE.Vector3, initialRotY: number = 0) {
    this.id = config.id;
    this.name = config.name;
    this.type = config.type;
    this.config = config;

    this.isCommercialTransit = this.type === 'danfo' || this.type === 'keke';
    // Seats and fare from the one table the game server pays by (src/transit/Fares.ts)
    this.maxPassengers = seatsOf(this.type);
    this.fareRate = fareOf(this.type);

    this.mesh = new THREE.Group();
    // Heading first, then the body's own pitch (nose up and down) and roll (side to side) about its own axes
    this.mesh.rotation.order = 'YXZ';
    this.mesh.position.copy(initialPos);
    this.mesh.rotation.y = initialRotY;

    // Build the 3D vehicle model: cars from the car-body kit, the rest by hand
    if (CAR_SPECS[config.body ?? this.type] && this.type !== 'danfo') {
      this.buildFromKit();
    } else if (this.type === 'danfo') {
      this.buildDanfo();
      this.dress('danfo', config.paint ?? 0xf5b301, () => this.mesh.add(danfoBands()));
    } else if (this.type === 'keke') {
      this.buildKeke();
      this.dress('keke', config.paint ?? 0xf5b301, () => {
        // Its bars, where the driver holds them
        const bars = buildKekeSteer();
        bars.position.set(0, 0.93, 0.47);
        this.mesh.add(bars, kekeSaying());
      });
    } else if (this.type === 'okada') {
      this.buildOkada();
      this.dress(config.body === 'superbike' ? 'superbike' : 'okada', config.paint ?? 0xb91c1c);
    } else if (this.type === 'sedan') {
      this.buildSedan();
    } else if (this.type === 'luxury_sedan') {
      this.buildLuxurySedan();
    } else if (this.type === 'gwagon') {
      this.buildGwagon();
    } else if (this.type === 'sports_car') {
      this.buildSportsCar();
    } else if (this.type === 'electric_car') {
      this.buildElectricCar();
    } else if (this.type === 'ambulance') {
      this.buildAmbulance();
      this.dress('van', 0xf8fafc, () => this.mesh.add(ambulanceMarks()));
    } else {
      this.buildLuxurySUV();
    }

    // Horn bubble billboard above roof
    this.hornDisplayGroup = new THREE.Group();
    this.hornDisplayGroup.position.set(0, 3.2, 0);
    this.hornDisplayGroup.visible = false;
    this.mesh.add(this.hornDisplayGroup);
    this.createHornSprite();
    if (this.type !== 'okada' && this.type !== 'keke') {
      this.lights = new CarLights(this.mesh);
      this.damage = new CarDamage(this.mesh, this.lights);
    }

    // Optional GLB override for vehicles that actually ship under public/models/vehicles/.
    // Procedural builders above already set the look; do not request missing files (404 noise).
    // When a GLB is added, import assetUrl and register e.g. danfo: assetUrl('models/vehicles/danfo_minibus.glb').
    const shippedVehicleGlbs: Partial<Record<VehicleType, string>> = {};
    const glbPath = shippedVehicleGlbs[this.type];
    if (glbPath) {
      AssetManager.getInstance().instantiate(glbPath).then((glbScene) => {
        if (glbScene) {
          for (let i = this.mesh.children.length - 1; i >= 0; i--) {
            const child = this.mesh.children[i];
            if (child !== this.hornDisplayGroup) {
              this.mesh.remove(child);
            }
          }
          this.wheels = [];
          this.steerWheels = [];
          this.mesh.add(glbScene);

          glbScene.traverse((node: any) => {
            if (node.isMesh && node.name.toLowerCase().includes('wheel')) {
              this.wheels.push(node);
              if (node.name.toLowerCase().includes('front') || node.name.toLowerCase().includes('_f')) {
                this.steerWheels.push(node);
              }
            }
          });
        }
      });
    }
  }

  /** Its real model in place of what it was built from, when that has come */
  private dress(id: string, paint: number, then?: () => void): void {
    void dressRealCar(this.mesh, [...this.mesh.children], id, paint).then((real) => {
      if (!real) return;
      this.wheels = real.wheels.map((w) => w.object as THREE.Mesh);
      this.steerWheels = real.wheels.filter((w) => w.front).map((w) => w.object as THREE.Mesh);
      then?.();
      this.lights?.fit();
      this.damage?.refit();
    });
  }

  /** The player's own body at the bars of a bike or a keke (one, moved to what they ride) */
  private static rider: BikeRider | null = null;

  private createHornSprite(): void {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 128;
    const ctx = canvas.getContext('2d')!;

    // Bubble background
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.roundRect(10, 10, 236, 108, 20);
    ctx.fill();
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 6;
    ctx.stroke();

    // Text
    ctx.fillStyle = '#000000';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('PEEP-PEEP!', 128, 64);

    const texture = new THREE.CanvasTexture(canvas);
    const spriteMat = new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false });
    this.hornTextMesh = new THREE.Sprite(spriteMat);
    this.hornTextMesh.scale.set(2.4, 1.2, 1);
    this.hornDisplayGroup.add(this.hornTextMesh);
  }

  /**
   * Helper: Builds a realistic automotive wheel assembly
   * Features: Rubber tire with rounded bevel, circumferential tread ridges,
   * 5-spoke silver alloy rim, central hubcap, chrome lug nuts, and brake disc rotor/caliper.
   */
  /** A car with a shaped body (see CarBodyKit) on four wheels that turn and steer */
  private buildFromKit(): void {
    const base = CAR_SPECS[this.config.body ?? this.type];
    const spec: CarSpec = { ...base, paint: this.config.paint ?? base.paint ?? 0x9ca3af };
    const parts: THREE.Object3D[] = [buildCarBody(spec)];
    this.mesh.add(parts[0]);
    for (const [z, front] of [[spec.frontAxle, true], [spec.rearAxle, false]] as Array<[number, boolean]>) {
      for (const side of [-1, 1]) {
        const { holder, tire } = this.createRealisticWheel(spec.wheelRadius, spec.style === 'sports' ? 0.28 : 0.24, spec.wheelRadius * 0.64);
        holder.position.set(side * (spec.width / 2 - 0.16), spec.wheelRadius, z);
        this.mesh.add(holder);
        parts.push(holder);
        this.wheels.push(tire);
        if (front) this.steerWheels.push(holder as unknown as THREE.Mesh);
      }
    }
    void dressRealCar(this.mesh, parts, this.config.body ?? this.type, spec.paint!).then((real) => {
      if (!real) return;
      this.wheels = real.wheels.map((w) => w.object as THREE.Mesh);
      this.steerWheels = real.wheels.filter((w) => w.front).map((w) => w.object as THREE.Mesh);
      // Its lamps moved to the real body's corners
      this.lights?.fit();
      this.damage?.refit();
    });
  }

  private createRealisticWheel(radius: number, width: number, rimRadius: number): { holder: THREE.Group; tire: THREE.Mesh } {
    const holder = new THREE.Group();

    const tireMat = new THREE.MeshStandardMaterial({
      color: 0x18181b,
      roughness: 0.88,
      metalness: 0.05,
    });
    const rimAlloyMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      metalness: 0.90,
      roughness: 0.20,
    });
    const rimBarrelMat = new THREE.MeshStandardMaterial({
      color: 0x27272a,
      metalness: 0.85,
      roughness: 0.35,
    });
    const brakeRotorMat = new THREE.MeshStandardMaterial({
      color: 0xa1a1aa,
      metalness: 0.92,
      roughness: 0.30,
    });
    const caliperMat = new THREE.MeshStandardMaterial({
      color: 0xdc2626, // Crimson Brembo-style brake caliper
      roughness: 0.35,
    });

    // 1. High-fidelity circular rubber tire (32 radial segments)
    const tireGeo = new THREE.CylinderGeometry(radius, radius, width, 32);
    const tire = new THREE.Mesh(tireGeo, tireMat);
    tire.rotation.z = Math.PI / 2;
    tire.castShadow = true;
    holder.add(tire);

    // Tread rings (circumferential rubber ridges)
    for (const t of [-width * 0.28, width * 0.28]) {
      const tread = new THREE.Mesh(
        new THREE.TorusGeometry(radius * 0.97, 0.016, 8, 32),
        tireMat
      );
      tread.position.set(t, 0, 0);
      tread.rotation.y = Math.PI / 2;
      holder.add(tread);
    }

    // 2. Recessed dark alloy rim barrel (cavity behind spokes)
    const barrel = new THREE.Mesh(
      new THREE.CylinderGeometry(rimRadius * 0.95, rimRadius * 0.95, width * 0.96, 32),
      rimBarrelMat
    );
    barrel.rotation.z = Math.PI / 2;
    holder.add(barrel);

    // 3. Ventilated Steel Brake Rotor & Caliper (inside barrel)
    const brakeRotor = new THREE.Mesh(
      new THREE.CylinderGeometry(rimRadius * 0.72, rimRadius * 0.72, 0.024, 24),
      brakeRotorMat
    );
    brakeRotor.rotation.z = Math.PI / 2;
    holder.add(brakeRotor);

    const caliper = new THREE.Mesh(
      new THREE.BoxGeometry(0.045, rimRadius * 0.36, rimRadius * 0.26),
      caliperMat
    );
    caliper.position.set(0, rimRadius * 0.36, 0);
    holder.add(caliper);

    // 4. Polished Outer Rim Lip, 5-Spoke Face & Hubcap (mirrored on both faces)
    for (const fx of [-width * 0.49, width * 0.49]) {
      // Chrome polished outer rim lip ring
      const lip = new THREE.Mesh(
        new THREE.TorusGeometry(rimRadius * 0.98, 0.018, 8, 32),
        rimAlloyMat
      );
      lip.position.set(fx, 0, 0);
      lip.rotation.y = Math.PI / 2;
      holder.add(lip);

      // 5 Sculpted Alloy Spokes radiating outwards to the lip
      for (let s = 0; s < 5; s++) {
        const angle = (s * Math.PI * 2) / 5;
        const spoke = new THREE.Mesh(
          new THREE.BoxGeometry(0.018, rimRadius * 0.85, 0.036),
          rimAlloyMat
        );
        spoke.position.set(
          fx,
          Math.cos(angle) * (rimRadius * 0.46),
          Math.sin(angle) * (rimRadius * 0.46)
        );
        spoke.rotation.x = angle;
        holder.add(spoke);
      }

      // Central Chrome Hubcap
      const hub = new THREE.Mesh(
        new THREE.CylinderGeometry(rimRadius * 0.28, rimRadius * 0.28, 0.024, 16),
        rimAlloyMat
      );
      hub.position.set(fx + (fx > 0 ? 0.01 : -0.01), 0, 0);
      hub.rotation.z = Math.PI / 2;
      holder.add(hub);

      // 5 Chrome Lug Nuts
      for (let n = 0; n < 5; n++) {
        const nutAngle = (n * Math.PI * 2) / 5 + Math.PI / 5;
        const lug = new THREE.Mesh(
          new THREE.CylinderGeometry(0.012, 0.012, 0.018, 6),
          rimAlloyMat
        );
        lug.position.set(
          fx + (fx > 0 ? 0.015 : -0.015),
          Math.cos(nutAngle) * (rimRadius * 0.16),
          Math.sin(nutAngle) * (rimRadius * 0.16)
        );
        lug.rotation.z = Math.PI / 2;
        holder.add(lug);
      }
    }

    return { holder, tire };
  }

  // === 1. BUILD SCULPTED DANFO MINIBUS ===
  private buildDanfo(): void {
    const signLib = SignageLibrary.getInstance();
    const matLib = MaterialLibrary.getInstance();

    const yellowPaint = new THREE.MeshPhysicalMaterial({
      color: 0xfacc15, // Lagos Signature Danfo Yellow
      roughness: 0.25,
      metalness: 0.45,
      clearcoat: 0.85,
      clearcoatRoughness: 0.15,
    });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.08,
      metalness: 0.92,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: 0x18181b,
      roughness: 0.8,
    });

    // 1. Lower Body Skirt & Wheelhouse Chassis
    const lowerBody = new THREE.Mesh(new THREE.BoxGeometry(2.35, 1.15, 5.3), yellowPaint);
    lowerBody.position.y = 1.02;
    lowerBody.castShadow = true;
    lowerBody.receiveShadow = true;
    this.mesh.add(lowerBody);

    // 2. Upper Window Cabin Band
    const upperCabin = new THREE.Mesh(new THREE.BoxGeometry(2.28, 0.95, 5.1), yellowPaint);
    upperCabin.position.set(0, 1.95, -0.05);
    upperCabin.castShadow = true;
    this.mesh.add(upperCabin);

    // 3. Sleek Sculpted Van Roof Panel with Authentic Longitudinal Ribs
    const roofPanel = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.12, 5.12), yellowPaint);
    roofPanel.position.set(0, 2.44, -0.05);
    roofPanel.castShadow = true;
    this.mesh.add(roofPanel);

    // Longitudinal strengthening ribs (authentic Toyota HiAce / Danfo roof structure)
    for (const rx of [-0.65, -0.22, 0.22, 0.65]) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.03, 4.8), yellowPaint);
      rib.position.set(rx, 2.51, -0.05);
      this.mesh.add(rib);
    }

    // 4. Characteristic Lagos Twin Black Waist Stripes on left and right flanks
    const decalGeo = new THREE.PlaneGeometry(5.28, 0.42);
    const decalR = new THREE.Mesh(decalGeo, signLib.danfoSideStripeMaterial);
    decalR.position.set(1.18, 1.25, 0);
    decalR.rotation.y = Math.PI / 2;
    this.mesh.add(decalR);

    const decalL = new THREE.Mesh(decalGeo, signLib.danfoSideStripeMaterial);
    decalL.position.set(-1.18, 1.25, 0);
    decalL.rotation.y = -Math.PI / 2;
    this.mesh.add(decalL);

    // 5. Raked Front Windshield with Sun Visor Banner
    const windshield = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 0.82), glassMat);
    windshield.position.set(0, 1.95, 2.56);
    windshield.rotation.x = -0.15; // Realistic raked windshield
    this.mesh.add(windshield);

    const visor = new THREE.Mesh(new THREE.PlaneGeometry(2.08, 0.20), signLib.danfoVisorMaterial);
    visor.position.set(0, 2.25, 2.53);
    visor.rotation.x = -0.15;
    this.mesh.add(visor);

    // 6. Side Passenger Windows & Black Pillars (A, B, C, D)
    for (const sx of [-1.182, 1.182]) {
      const sideGlass = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 0.68), glassMat);
      sideGlass.position.set(sx, 1.98, -0.25);
      sideGlass.rotation.y = sx > 0 ? Math.PI / 2 : -Math.PI / 2;
      this.mesh.add(sideGlass);

      // Window pillar frames
      for (const pz of [-1.8, -0.7, 0.4, 1.6]) {
        const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.70, 0.08), trimMat);
        pillar.position.set(sx, 1.98, pz);
        this.mesh.add(pillar);
      }
    }

    // 7. Front Fascia: Radiator Grille & Headlight Clusters
    const grille = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.35, 0.08), trimMat);
    grille.position.set(0, 0.95, 2.66);
    this.mesh.add(grille);

    // Chrome horizontal grille slats
    const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.9, roughness: 0.2 });
    for (const gy of [-0.08, 0, 0.08]) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.03, 0.02), chromeMat);
      slat.position.set(0, 0.95 + gy, 2.71);
      this.mesh.add(slat);
    }

    // Twin Circular Headlights with chrome bezels and glass lenses
    for (const hx of [-0.95, 0.95]) {
      const lightHousing = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.18, 0.08, 16),
        chromeMat
      );
      lightHousing.rotation.x = Math.PI / 2;
      lightHousing.position.set(hx, 0.95, 2.66);
      this.mesh.add(lightHousing);

      const lightLens = new THREE.Mesh(
        new THREE.CylinderGeometry(0.15, 0.15, 0.02, 16),
        new THREE.MeshStandardMaterial({ color: 0xfffbeb, emissive: 0xffedd5, emissiveIntensity: 1.2, roughness: 0.1 })
      );
      lightLens.rotation.x = Math.PI / 2;
      lightLens.position.set(hx, 0.95, 2.70);
      this.mesh.add(lightLens);

      // Amber turn indicator
      const amberTurn = new THREE.Mesh(
        new THREE.BoxGeometry(0.12, 0.10, 0.04),
        new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xd97706, emissiveIntensity: 0.8 })
      );
      amberTurn.position.set(hx > 0 ? hx + 0.16 : hx - 0.16, 0.95, 2.66);
      this.mesh.add(amberTurn);
    }

    // 8. Heavy-Duty Wraparound Bumpers
    const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.28, 0.25), trimMat);
    frontBumper.position.set(0, 0.58, 2.75);
    frontBumper.castShadow = true;
    this.mesh.add(frontBumper);

    const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.28, 0.25), trimMat);
    rearBumper.position.set(0, 0.58, -2.75);
    rearBumper.castShadow = true;
    this.mesh.add(rearBumper);

    // Front & Rear License Plates
    const plateGeo = new THREE.BoxGeometry(0.52, 0.16, 0.02);
    const plateMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3 });
    const fPlate = new THREE.Mesh(plateGeo, plateMat);
    fPlate.position.set(0, 0.58, 2.88);
    this.mesh.add(fPlate);

    const rPlate = new THREE.Mesh(plateGeo, plateMat);
    rPlate.position.set(0, 0.95, -2.67);
    rPlate.rotation.y = Math.PI;
    this.mesh.add(rPlate);

    // Rear Slogan & Taillights
    const rearSlogan = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.45), signLib.danfoRearSloganMaterial);
    rearSlogan.position.set(0, 1.35, -2.66);
    rearSlogan.rotation.y = Math.PI;
    this.mesh.add(rearSlogan);

    for (const hx of [-0.95, 0.95]) {
      const tail = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 0.42, 0.06),
        new THREE.MeshStandardMaterial({ color: 0xdc2626, emissive: 0xdc2626, emissiveIntensity: 0.85 })
      );
      tail.position.set(hx, 1.25, -2.66);
      this.mesh.add(tail);
    }

    // 9. Side Wing Mirrors with Glass Inserts
    for (const mx of [-1.30, 1.30]) {
      const mirrorGroup = new THREE.Group();
      mirrorGroup.position.set(mx, 1.70, 2.25);

      const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.22, 8), trimMat);
      stalk.rotation.z = mx > 0 ? Math.PI / 3 : -Math.PI / 3;
      mirrorGroup.add(stalk);

      const mirrorHousing = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.28, 0.16), trimMat);
      mirrorHousing.position.set(mx > 0 ? 0.06 : -0.06, 0, 0);
      mirrorGroup.add(mirrorHousing);

      const mirrorGlass = new THREE.Mesh(
        new THREE.PlaneGeometry(0.14, 0.26),
        new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.95, roughness: 0.05 })
      );
      mirrorGlass.position.set(mx > 0 ? 0.09 : -0.09, 0, 0);
      mirrorGlass.rotation.y = mx > 0 ? Math.PI / 2 : -Math.PI / 2;
      mirrorGroup.add(mirrorGlass);

      this.mesh.add(mirrorGroup);
    }

    // 10. Welded Tubular Roof Luggage Rack with Authentic Goods
    const rackGroup = new THREE.Group();
    rackGroup.position.set(0, 2.62, -0.3);

    const rackFrame = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.18, 3.8), matLib.ironRailingMaterial);
    rackGroup.add(rackFrame);

    // Tied Cargo (Burlap grain sacks, plastic crates, carton)
    const sack1 = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.45, 1.1), new THREE.MeshStandardMaterial({ color: 0x854d0e, roughness: 0.85 }));
    sack1.position.set(-0.45, 0.28, -0.6);
    rackGroup.add(sack1);

    const sack2 = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.40, 0.9), new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.7 }));
    sack2.position.set(0.45, 0.26, -0.5);
    rackGroup.add(sack2);

    const sack3 = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.38, 0.8), new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.8 }));
    sack3.position.set(0, 0.25, 0.8);
    rackGroup.add(sack3);

    this.mesh.add(rackGroup);

    // 11. Realistic Wheel Assemblies (4 Wheels)
    const wheelOffsets = [
      { x: -1.18, z: 1.7, isFront: true },
      { x: 1.18, z: 1.7, isFront: true },
      { x: -1.18, z: -1.7, isFront: false },
      { x: 1.18, z: -1.7, isFront: false },
    ];

    for (const off of wheelOffsets) {
      const { holder, tire } = this.createRealisticWheel(0.44, 0.28, 0.24);
      holder.position.set(off.x, 0.44, off.z);
      this.mesh.add(holder);
      this.wheels.push(tire);
      if (off.isFront) {
        this.steerWheels.push(holder as any);
      }

      // Curved flared wheel arch / fender flare hugging tire opening
      const arch = new THREE.Mesh(
        new THREE.TorusGeometry(0.48, 0.045, 8, 24, Math.PI),
        yellowPaint
      );
      arch.position.set(off.x > 0 ? 1.185 : -1.185, 0.44, off.z);
      arch.rotation.y = off.x > 0 ? Math.PI / 2 : -Math.PI / 2;
      this.mesh.add(arch);
    }
  }

  // === 2. BUILD SCULPTED KEKE NAPEP TRICYCLE ===
  private buildKeke(): void {
    addKekeBody(this.mesh);
    this.mesh.add(buildKekeSteer());

    const r = KEKE_LAYOUT.wheelRadius;
    const frontSteerGroup = new THREE.Group();
    frontSteerGroup.position.set(
      KEKE_LAYOUT.frontWheel.x,
      KEKE_LAYOUT.frontWheel.y,
      KEKE_LAYOUT.frontWheel.z,
    );
    const { holder: fHolder, tire: fTire } = this.createRealisticWheel(r, 0.14, r * 0.64);
    frontSteerGroup.add(fHolder);
    this.mesh.add(frontSteerGroup);
    this.wheels.push(fTire);
    this.steerWheels.push(frontSteerGroup as any);

    for (const side of [-1, 1] as const) {
      const { holder: rHolder, tire: rTire } = this.createRealisticWheel(r, 0.16, r * 0.64);
      rHolder.position.set(
        side * KEKE_LAYOUT.rearWheel.halfTrack,
        KEKE_LAYOUT.rearWheel.y,
        KEKE_LAYOUT.rearWheel.z,
      );
      this.mesh.add(rHolder);
      this.wheels.push(rTire);
    }
  }

  // === 3. BUILD EXECUTIVE BLACK LUXURY SUV (V8 BIG BOY SPEC) ===
  private buildLuxurySUV(): void {
    const blackPaint = new THREE.MeshPhysicalMaterial({
      color: 0x0a0a0a, // Deep Ebony Black Clearcoat
      metalness: 0.85,
      roughness: 0.18,
      clearcoat: 0.95,
      clearcoatRoughness: 0.1,
    });
    const tintGlass = new THREE.MeshStandardMaterial({
      color: 0x020617, // Limousine Black Privacy Glass
      roughness: 0.05,
      metalness: 0.98,
    });
    const chromeMat = new THREE.MeshStandardMaterial({
      color: 0xf1f5f9,
      metalness: 0.95,
      roughness: 0.15,
    });

    // 1. Lower Muscular Chassis with Flared Arches
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.32, 0.95, 5.1), blackPaint);
    chassis.position.y = 0.98;
    chassis.castShadow = true;
    this.mesh.add(chassis);

    // 2. Sculpted Aerodynamic Hood with Dual Power Bulges
    const hoodGeo = new THREE.BoxGeometry(2.26, 0.32, 1.85);
    const hood = new THREE.Mesh(hoodGeo, blackPaint);
    hood.position.set(0, 1.34, 1.62);
    hood.rotation.x = 0.035; // Aerodynamic forward rake
    this.mesh.add(hood);

    for (const bx of [-0.55, 0.55]) {
      const powerBulge = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.05, 1.6), blackPaint);
      powerBulge.position.set(bx, 1.52, 1.6);
      powerBulge.rotation.x = 0.035;
      this.mesh.add(powerBulge);
    }

    // 3. VIP Privacy Cabin with Sloped Pillars
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.18, 0.92, 3.1), blackPaint);
    cabin.position.set(0, 1.95, -0.35);
    this.mesh.add(cabin);

    // Windshield (Raked Back)
    const windshield = new THREE.Mesh(new THREE.PlaneGeometry(2.05, 0.82), tintGlass);
    windshield.rotation.x = -0.32;
    windshield.position.set(0, 1.95, 1.15);
    this.mesh.add(windshield);

    // Privacy Side Glass
    for (const sx of [-1.10, 1.10]) {
      const sideGlass = new THREE.Mesh(new THREE.PlaneGeometry(2.95, 0.65), tintGlass);
      sideGlass.position.set(sx, 1.95, -0.35);
      sideGlass.rotation.y = sx > 0 ? Math.PI / 2 : -Math.PI / 2;
      this.mesh.add(sideGlass);
    }

    // Rear Backlight Window
    const rearWindow = new THREE.Mesh(new THREE.PlaneGeometry(1.95, 0.65), tintGlass);
    rearWindow.rotation.y = Math.PI;
    rearWindow.position.set(0, 1.95, -1.91);
    this.mesh.add(rearWindow);

    // 4. Chrome Radiator Grille (Multi-Slat Prado Spec with dark honeycomb backdrop)
    const grilleBackdrop = new THREE.Mesh(
      new THREE.PlaneGeometry(1.70, 0.56),
      new THREE.MeshStandardMaterial({ color: 0x09090b, roughness: 0.9 })
    );
    grilleBackdrop.position.set(0, 1.08, 2.58);
    this.mesh.add(grilleBackdrop);

    const grilleFrame = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.58, 0.08), chromeMat);
    grilleFrame.position.set(0, 1.08, 2.59);
    this.mesh.add(grilleFrame);

    for (let s = -2; s <= 2; s++) {
      const verticalSlat = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.52, 0.05), chromeMat);
      verticalSlat.position.set(s * 0.32, 1.08, 2.64);
      this.mesh.add(verticalSlat);
    }

    // Central VIP Emblem
    const emblem = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.03, 16), chromeMat);
    emblem.rotation.x = Math.PI / 2;
    emblem.position.set(0, 1.12, 2.66);
    this.mesh.add(emblem);

    // 5. LED Matrix Projector Headlights with Dynamic DRL Eyebrow
    const ledGlowMat = new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      emissive: 0x38bdf8,
      emissiveIntensity: 1.8,
      roughness: 0.1,
    });
    const headlightHousingMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.3, metalness: 0.8 });

    for (const hx of [-0.98, 0.98]) {
      // Angular headlight housing
      const housing = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.22, 0.10), headlightHousingMat);
      housing.position.set(hx, 1.18, 2.58);
      this.mesh.add(housing);

      // Dual Projector Lenses
      for (const lx of [-0.08, 0.08]) {
        const lens = new THREE.Mesh(new THREE.SphereGeometry(0.052, 10, 8), ledGlowMat);
        lens.scale.set(1, 1, 0.6);
        lens.position.set(hx + lx, 1.17, 2.64);
        this.mesh.add(lens);
      }

      // LED DRL Eyebrow strip
      const drl = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.024, 0.04), ledGlowMat);
      drl.position.set(hx, 1.27, 2.63);
      this.mesh.add(drl);
    }

    // 6. Sculpted Lower Front Bumper, Skid Plate & LED Fog Lights
    const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.36, 0.35), blackPaint);
    frontBumper.position.set(0, 0.62, 2.66);
    this.mesh.add(frontBumper);

    // Brushed Aluminum Skid Plate
    const skidPlate = new THREE.Mesh(
      new THREE.BoxGeometry(1.22, 0.08, 0.32),
      new THREE.MeshStandardMaterial({ color: 0xd4d4d8, metalness: 0.85, roughness: 0.3 })
    );
    skidPlate.position.set(0, 0.48, 2.76);
    this.mesh.add(skidPlate);

    // Round Fog Lamps in lower bumper vents
    for (const fx of [-0.92, 0.92]) {
      const fog = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.04, 12), ledGlowMat);
      fog.rotation.x = Math.PI / 2;
      fog.position.set(fx, 0.62, 2.82);
      this.mesh.add(fog);
    }

    // 7. Tubular Side-Step Running Boards
    for (const rx of [-1.22, 1.22]) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.06, 2.6), chromeMat);
      step.position.set(rx, 0.45, -0.2);
      this.mesh.add(step);
    }

    // 8. Roof Rails & Dual Chrome Exhaust Tips
    for (const rx of [-0.95, 0.95]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.05, 2.8), chromeMat);
      rail.position.set(rx, 2.45, -0.35);
      this.mesh.add(rail);

      const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.25, 12), chromeMat);
      exhaust.rotation.x = Math.PI / 2;
      exhaust.position.set(rx * 0.75, 0.42, -2.58);
      this.mesh.add(exhaust);
    }

    // 9. Rear Tailgate Mounted Spare Wheel Cover
    const spare = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.32, 20), blackPaint);
    spare.rotation.x = Math.PI / 2;
    spare.position.set(0, 1.15, -2.62);
    this.mesh.add(spare);

    const spareChromeRing = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.035, 8, 24), chromeMat);
    spareChromeRing.position.set(0, 1.15, -2.62);
    this.mesh.add(spareChromeRing);

    // 10. Realistic Wheel Assemblies (Large SUV Alloy Wheels) with Flared Fender Arches
    const wheelOffsets = [
      { x: -1.18, z: 1.6, isFront: true },
      { x: 1.18, z: 1.6, isFront: true },
      { x: -1.18, z: -1.6, isFront: false },
      { x: 1.18, z: -1.6, isFront: false },
    ];

    for (const off of wheelOffsets) {
      const { holder, tire } = this.createRealisticWheel(0.48, 0.32, 0.28);
      holder.position.set(off.x, 0.48, off.z);
      this.mesh.add(holder);
      this.wheels.push(tire);
      if (off.isFront) {
        this.steerWheels.push(holder as any);
      }

      // Curved flared wheel arch / fender flare hugging tire opening
      const arch = new THREE.Mesh(
        new THREE.TorusGeometry(0.54, 0.055, 8, 24, Math.PI),
        blackPaint
      );
      arch.position.set(off.x > 0 ? 1.185 : -1.185, 0.50, off.z);
      arch.rotation.y = off.x > 0 ? Math.PI / 2 : -Math.PI / 2;
      this.mesh.add(arch);
    }
  }

  // === 4. BUILD SCULPTED OKADA MOTORCYCLE ===
  private buildOkada(): void {
    addOkadaBody(this.mesh, { courierBox: 0x059669, tankColor: 0xdc2626 });
    this.mesh.add(buildOkadaSteer());

    const r = OKADA_LAYOUT.wheelRadius;
    const forkGroup = new THREE.Group();
    forkGroup.position.set(
      OKADA_LAYOUT.frontWheel.x,
      OKADA_LAYOUT.frontWheel.y,
      OKADA_LAYOUT.frontWheel.z,
    );
    this.mesh.add(forkGroup);
    this.steerWheels.push(forkGroup as any);

    const { holder: fHolder, tire: fTire } = this.createRealisticWheel(r, 0.1, r * 0.62);
    forkGroup.add(fHolder);
    this.wheels.push(fTire);

    const { holder: rHolder, tire: rTire } = this.createRealisticWheel(r, 0.1, r * 0.62);
    rHolder.position.set(
      OKADA_LAYOUT.rearWheel.x,
      OKADA_LAYOUT.rearWheel.y,
      OKADA_LAYOUT.rearWheel.z,
    );
    this.mesh.add(rHolder);
    this.wheels.push(rTire);
  }

  // === 5. BUILD TOYOTA COROLLA TOKUNBO SEDAN ===
  private buildSedan(): void {
    const bodyMat = new THREE.MeshPhysicalMaterial({
      color: 0x64748b, // Classic Slate Silver Metallic
      metalness: 0.75,
      roughness: 0.25,
      clearcoat: 0.8,
    });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0x1e293b,
      transmission: 0.7,
      opacity: 1,
      transparent: true,
      roughness: 0.1,
    });
    const blackTrim = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8 });
    const chromeMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, metalness: 0.95, roughness: 0.15 });
    const ledMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xe2e8f0, emissiveIntensity: 1.4 });
    const redLightMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xb91c1c, emissiveIntensity: 1.2 });

    // Lower Chassis & Floor
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.24, 4.4), blackTrim);
    chassis.position.y = 0.32;
    this.mesh.add(chassis);

    // Main Lower Body Shell (fenders, doors, lower beltline)
    const lowerBody = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.52, 4.38), bodyMat);
    lowerBody.position.y = 0.58;
    this.mesh.add(lowerBody);

    // Front Hood & Engine Bay
    const hood = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.16, 1.3), bodyMat);
    hood.position.set(0, 0.82, 1.35);
    hood.rotation.x = -0.06;
    this.mesh.add(hood);

    // Rear Trunk Decklid
    const trunk = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.18, 0.9), bodyMat);
    trunk.position.set(0, 0.84, -1.6);
    this.mesh.add(trunk);

    // Cabin Greenhouse Roof & Pillars
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.58, 2.1), bodyMat);
    cabin.position.set(0, 1.14, -0.15);
    this.mesh.add(cabin);

    // Windshield (slanted front)
    const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.54, 0.54, 0.08), glassMat);
    windshield.position.set(0, 1.12, 0.85);
    windshield.rotation.x = 0.52;
    this.mesh.add(windshield);

    // Rear Window (slanted rear)
    const rearWindow = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.52, 0.08), glassMat);
    rearWindow.position.set(0, 1.12, -1.15);
    rearWindow.rotation.x = -0.50;
    this.mesh.add(rearWindow);

    // Side Windows
    for (const sx of [-0.82, 0.82]) {
      const sideGlass = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.44, 1.85), glassMat);
      sideGlass.position.set(sx, 1.14, -0.15);
      this.mesh.add(sideGlass);

      // Side Mirrors
      const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, 0.14), bodyMat);
      mirror.position.set(sx > 0 ? sx + 0.12 : sx - 0.12, 0.98, 0.72);
      this.mesh.add(mirror);
    }

    // Front Chrome Grille with Toyota emblem
    const grille = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.22, 0.12), chromeMat);
    grille.position.set(0, 0.62, 2.2);
    this.mesh.add(grille);

    // Headlights
    for (const hx of [-0.68, 0.68]) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.18, 0.15), ledMat);
      hl.position.set(hx, 0.64, 2.18);
      this.mesh.add(hl);
    }

    // Taillights
    for (const tx of [-0.68, 0.68]) {
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.18, 0.15), redLightMat);
      tl.position.set(tx, 0.68, -2.18);
      this.mesh.add(tl);
    }

    // Front & Rear Bumpers
    const fBumper = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.32, 0.26), bodyMat);
    fBumper.position.set(0, 0.42, 2.22);
    this.mesh.add(fBumper);

    const rBumper = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.32, 0.26), bodyMat);
    rBumper.position.set(0, 0.42, -2.22);
    this.mesh.add(rBumper);

    // 4 Wheels
    const wheelOffsets = [
      { x: -0.92, z: 1.35, isFront: true },
      { x: 0.92, z: 1.35, isFront: true },
      { x: -0.92, z: -1.35, isFront: false },
      { x: 0.92, z: -1.35, isFront: false },
    ];
    for (const off of wheelOffsets) {
      const { holder, tire } = this.createRealisticWheel(0.38, 0.22, 0.22);
      holder.position.set(off.x, 0.38, off.z);
      this.mesh.add(holder);
      this.wheels.push(tire);
      if (off.isFront) this.steerWheels.push(holder as any);
    }
  }

  // === 6. BUILD MERCEDES-MAYBACH LUXURY EXECUTIVE SEDAN ===
  private buildLuxurySedan(): void {
    const bodyMat = new THREE.MeshPhysicalMaterial({
      color: 0x09090b, // Obsidian Deep Black VIP
      metalness: 0.88,
      roughness: 0.12,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
    });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0x0f172a,
      transmission: 0.6,
      opacity: 1,
      transparent: true,
      roughness: 0.05,
    });
    const chromeMat = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.98, roughness: 0.08 });
    const ledMat = new THREE.MeshStandardMaterial({ color: 0xeff6ff, emissive: 0x93c5fd, emissiveIntensity: 1.8 });
    const redLightMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xdc2626, emissiveIntensity: 1.6 });

    // Long Wheelbase VIP Chassis
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.24, 5.1), new THREE.MeshStandardMaterial({ color: 0x18181b }));
    chassis.position.y = 0.34;
    this.mesh.add(chassis);

    // Main Sculpted Body
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.02, 0.54, 5.05), bodyMat);
    body.position.y = 0.62;
    this.mesh.add(body);

    // Sweeping Hood
    const hood = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.18, 1.6), bodyMat);
    hood.position.set(0, 0.88, 1.6);
    hood.rotation.x = -0.05;
    this.mesh.add(hood);

    // Maybach Chrome Hood Ornament
    const ornament = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.08, 8), chromeMat);
    ornament.position.set(0, 1.04, 2.38);
    this.mesh.add(ornament);

    // Rear Executive Decklid
    const deck = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.18, 1.1), bodyMat);
    deck.position.set(0, 0.90, -1.85);
    this.mesh.add(deck);

    // Extended Executive Cabin with Panoramic Glass Roof
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.58, 2.45), bodyMat);
    cabin.position.set(0, 1.18, -0.1);
    this.mesh.add(cabin);

    const panoRoof = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.05, 2.0), glassMat);
    panoRoof.position.set(0, 1.48, -0.1);
    this.mesh.add(panoRoof);

    // Glass Windshields
    const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.56, 0.08), glassMat);
    windshield.position.set(0, 1.16, 1.08);
    windshield.rotation.x = 0.56;
    this.mesh.add(windshield);

    const rearGlass = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.54, 0.08), glassMat);
    rearGlass.position.set(0, 1.16, -1.3);
    rearGlass.rotation.x = -0.54;
    this.mesh.add(rearGlass);

    // Chrome Window Frames & Side Glass
    for (const sx of [-0.90, 0.90]) {
      const sideGlass = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.46, 2.2), glassMat);
      sideGlass.position.set(sx, 1.18, -0.1);
      this.mesh.add(sideGlass);

      const chromeBelt = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.04, 4.8), chromeMat);
      chromeBelt.position.set(sx > 0 ? sx + 0.12 : sx - 0.12, 0.88, 0);
      this.mesh.add(chromeBelt);
    }

    // Vertical Waterfall Chrome Grille
    const grille = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.38, 0.15), chromeMat);
    grille.position.set(0, 0.68, 2.52);
    this.mesh.add(grille);

    // Headlights (Sleek Digital Light LED Projectors)
    for (const hx of [-0.76, 0.76]) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.14, 0.18), ledMat);
      hl.position.set(hx, 0.72, 2.48);
      this.mesh.add(hl);
    }

    // Full-Width Rear OLED Taillight Strip
    const taillightBar = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.12, 0.15), redLightMat);
    taillightBar.position.set(0, 0.74, -2.52);
    this.mesh.add(taillightBar);

    // Quad Chrome Exhaust Finishers
    for (const ex of [-0.65, -0.45, 0.45, 0.65]) {
      const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.18, 12), chromeMat);
      exhaust.rotation.x = Math.PI / 2;
      exhaust.position.set(ex, 0.38, -2.52);
      this.mesh.add(exhaust);
    }

    // Multi-Spoke VIP Alloy Wheels
    const wheelOffsets = [
      { x: -1.02, z: 1.65, isFront: true },
      { x: 1.02, z: 1.65, isFront: true },
      { x: -1.02, z: -1.65, isFront: false },
      { x: 1.02, z: -1.65, isFront: false },
    ];
    for (const off of wheelOffsets) {
      const { holder, tire } = this.createRealisticWheel(0.42, 0.26, 0.25);
      holder.position.set(off.x, 0.42, off.z);
      this.mesh.add(holder);
      this.wheels.push(tire);
      if (off.isFront) this.steerWheels.push(holder as any);
    }
  }

  // === 7. BUILD MERCEDES-AMG G63 G-WAGON ===
  private buildGwagon(): void {
    const bodyMat = new THREE.MeshPhysicalMaterial({
      color: 0x18181b, // Matte Graphite Black
      metalness: 0.6,
      roughness: 0.4,
      clearcoat: 0.3,
    });
    const blackMat = new THREE.MeshStandardMaterial({ color: 0x09090b, roughness: 0.9 });
    const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.95, roughness: 0.15 });
    const ledMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 2.0 });
    const redLightMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xdc2626, emissiveIntensity: 1.4 });

    // Rugged Boxy Frame
    const frame = new THREE.Mesh(new THREE.BoxGeometry(2.12, 0.3, 4.6), blackMat);
    frame.position.y = 0.46;
    this.mesh.add(frame);

    // Lower Upright Body Block
    const lowerBody = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.72, 4.5), bodyMat);
    lowerBody.position.y = 0.94;
    this.mesh.add(lowerBody);

    // Squared Upright Cabin
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.88, 2.7), bodyMat);
    cabin.position.set(0, 1.72, -0.2);
    this.mesh.add(cabin);

    // Upright Windshield
    const windshield = new THREE.Mesh(
      new THREE.BoxGeometry(1.82, 0.72, 0.06),
      new THREE.MeshPhysicalMaterial({ color: 0x0f172a, transmission: 0.6, transparent: true, roughness: 0.1 })
    );
    windshield.position.set(0, 1.68, 1.12);
    windshield.rotation.x = 0.18; // Nearly vertical classic G-Class windshield
    this.mesh.add(windshield);

    // Squared Side Windows & Tinted Glass
    for (const sx of [-1.0, 1.0]) {
      const sideGlass = new THREE.Mesh(
        new THREE.BoxGeometry(0.04, 0.65, 2.4),
        new THREE.MeshPhysicalMaterial({ color: 0x020617, transmission: 0.4, transparent: true, roughness: 0.1 })
      );
      sideGlass.position.set(sx, 1.72, -0.2);
      this.mesh.add(sideGlass);

      // Flared Boxy Wheel Arches
      for (const az of [-1.45, 1.45]) {
        const arch = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.44, 0.95), blackMat);
        arch.position.set(sx > 0 ? sx + 0.08 : sx - 0.08, 0.72, az);
        this.mesh.add(arch);
      }

      // Tubular Side Steps / Running Boards
      const step = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.06, 2.2), chromeMat);
      step.position.set(sx > 0 ? sx + 0.1 : sx - 0.1, 0.52, -0.1);
      this.mesh.add(step);

      // Dual Side-Exit Chrome Exhaust Tips under running boards (Signature G63 AMG feature)
      for (const exz of [-0.35, -0.15]) {
        const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.16, 12), chromeMat);
        tip.rotation.z = Math.PI / 2;
        tip.position.set(sx > 0 ? sx + 0.14 : sx - 0.14, 0.46, exz);
        this.mesh.add(tip);
      }
    }

    // Panamericana Grille with AMG Logo
    const grille = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.45, 0.14), blackMat);
    grille.position.set(0, 0.98, 2.28);
    this.mesh.add(grille);

    // Prominent Chrome Bull Bar / Push Bumper
    const bullBar = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.55, 0.12), chromeMat);
    bullBar.position.set(0, 0.92, 2.42);
    this.mesh.add(bullBar);

    // Twin Round Headlight Halos
    for (const hx of [-0.85, 0.85]) {
      const halo = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.03, 8, 20), ledMat);
      halo.position.set(hx, 1.05, 2.26);
      this.mesh.add(halo);

      // Fender Turn Signal Indicators (top of front fenders)
      const ind = new THREE.Mesh(
        new THREE.BoxGeometry(0.12, 0.08, 0.22),
        new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xd97706, emissiveIntensity: 1.2 })
      );
      ind.position.set(hx, 1.34, 1.95);
      this.mesh.add(ind);
    }

    // Rear Mounted Spare Wheel Cover with Chrome Ring
    const spare = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.28, 24), bodyMat);
    spare.rotation.x = Math.PI / 2;
    spare.position.set(0, 1.22, -2.35);
    this.mesh.add(spare);

    const spareRing = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.04, 8, 24), chromeMat);
    spareRing.position.set(0, 1.22, -2.35);
    this.mesh.add(spareRing);

    // Rear Low-Bumper Horizontal Taillights (Characteristic G-Wagon low-mount taillights)
    for (const rx of [-0.75, 0.75]) {
      const rl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.1, 0.08), redLightMat);
      rl.position.set(rx, 0.62, -2.28);
      this.mesh.add(rl);
    }

    // Roof LED Lightbar Pod
    const roofPod = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.12, 0.18), blackMat);
    roofPod.position.set(0, 2.22, 1.05);
    this.mesh.add(roofPod);

    const roofLight = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.06, 0.08), ledMat);
    roofLight.position.set(0, 2.22, 1.15);
    this.mesh.add(roofLight);

    // Large AMG 22" Matte Black Wheels
    const wheelOffsets = [
      { x: -1.14, z: 1.45, isFront: true },
      { x: 1.14, z: 1.45, isFront: true },
      { x: -1.14, z: -1.45, isFront: false },
      { x: 1.14, z: -1.45, isFront: false },
    ];
    for (const off of wheelOffsets) {
      const { holder, tire } = this.createRealisticWheel(0.52, 0.34, 0.32);
      holder.position.set(off.x, 0.52, off.z);
      this.mesh.add(holder);
      this.wheels.push(tire);
      if (off.isFront) this.steerWheels.push(holder as any);
    }
  }

  // === 8. BUILD PORSCHE / FERRARI SUPERCAR ===
  private buildSportsCar(): void {
    const bodyMat = new THREE.MeshPhysicalMaterial({
      color: 0xdc2626, // Rosso Corsa Crimson
      metalness: 0.85,
      roughness: 0.15,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
    });
    const carbonMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.6, metalness: 0.4 });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0x020617,
      transmission: 0.5,
      transparent: true,
      roughness: 0.08,
    });
    const ledMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x60a5fa, emissiveIntensity: 2.2 });
    const redLightMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xb91c1c, emissiveIntensity: 2.0 });

    // Low-slung Aerodynamic Monocoque Chassis
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.18, 4.5), carbonMat);
    chassis.position.y = 0.22;
    this.mesh.add(chassis);

    // Sculpted Widebody Shell
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.42, 4.45), bodyMat);
    body.position.y = 0.44;
    this.mesh.add(body);

    // Front Carbon Fiber Aerodynamic Splitter
    const splitter = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.06, 0.45), carbonMat);
    splitter.position.set(0, 0.16, 2.3);
    this.mesh.add(splitter);

    // Sloping Front Hood with Dual Radiator Vents
    const hood = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.16, 1.4), bodyMat);
    hood.position.set(0, 0.62, 1.45);
    hood.rotation.x = -0.16;
    this.mesh.add(hood);

    // Aerodynamic Cockpit Teardrop Canopy
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.46, 1.95), bodyMat);
    canopy.position.set(0, 0.88, -0.05);
    this.mesh.add(canopy);

    // Windshield (Extreme aerodynamic rake)
    const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.58, 0.06), glassMat);
    windshield.position.set(0, 0.84, 0.82);
    windshield.rotation.x = 0.78;
    this.mesh.add(windshield);

    // Rear Mid-Engine Slotted Glass Hatch
    const engineGlass = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.62, 0.06), glassMat);
    engineGlass.position.set(0, 0.82, -0.92);
    engineGlass.rotation.x = -0.68;
    this.mesh.add(engineGlass);

    // Prominent Carbon Fiber GT Wing Spoiler on Dual Stanchions
    const wing = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.06, 0.38), carbonMat);
    wing.position.set(0, 1.25, -2.15);
    this.mesh.add(wing);

    for (const sx of [-0.55, 0.55]) {
      const stanchion = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.36, 0.14), carbonMat);
      stanchion.position.set(sx, 1.05, -2.12);
      this.mesh.add(stanchion);
    }

    // Swept Aggressive LED Headlights
    for (const hx of [-0.75, 0.75]) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, 0.28), ledMat);
      hl.position.set(hx, 0.62, 2.05);
      hl.rotation.y = hx > 0 ? -0.2 : 0.2;
      this.mesh.add(hl);
    }

    // Thin Sculpted LED Taillights
    for (const tx of [-0.72, 0.72]) {
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.08, 0.12), redLightMat);
      tl.position.set(tx, 0.68, -2.22);
      this.mesh.add(tl);
    }

    // Rear Aerodynamic Diffuser & Quad Titanium Exhaust Pipes
    const diffuser = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.22, 0.35), carbonMat);
    diffuser.position.set(0, 0.28, -2.25);
    this.mesh.add(diffuser);

    for (const ex of [-0.32, -0.12, 0.12, 0.32]) {
      const exhaust = new THREE.Mesh(
        new THREE.CylinderGeometry(0.05, 0.05, 0.22, 16),
        new THREE.MeshStandardMaterial({ color: 0x38bdf8, metalness: 0.95, roughness: 0.1 })
      );
      exhaust.rotation.x = Math.PI / 2;
      exhaust.position.set(ex, 0.36, -2.32);
      this.mesh.add(exhaust);
    }

    // Staggered Low-Profile Racing Wheels (Brembo Red Calipers)
    const wheelOffsets = [
      { x: -1.04, z: 1.45, isFront: true, r: 0.38, w: 0.26 },
      { x: 1.04, z: 1.45, isFront: true, r: 0.38, w: 0.26 },
      { x: -1.06, z: -1.45, isFront: false, r: 0.42, w: 0.34 },
      { x: 1.06, z: -1.45, isFront: false, r: 0.42, w: 0.34 },
    ];
    for (const off of wheelOffsets) {
      const { holder, tire } = this.createRealisticWheel(off.r, off.w, off.r * 0.72);
      holder.position.set(off.x, off.r, off.z);
      this.mesh.add(holder);
      this.wheels.push(tire);
      if (off.isFront) this.steerWheels.push(holder as any);
    }
  }

  // === 9. BUILD TESLA MODEL S ELECTRIC SEDAN ===
  private buildElectricCar(): void {
    const bodyMat = new THREE.MeshPhysicalMaterial({
      color: 0xf8fafc, // Pearl White Metallic
      metalness: 0.65,
      roughness: 0.18,
      clearcoat: 0.95,
      clearcoatRoughness: 0.08,
    });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0x09090b,
      transmission: 0.6,
      transparent: true,
      roughness: 0.04,
    });
    const ledMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xbae6fd, emissiveIntensity: 2.0 });
    const redLightMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 1.8 });

    // Battery Skateboard Floor Base
    const skateboard = new THREE.Mesh(
      new THREE.BoxGeometry(1.92, 0.22, 4.7),
      new THREE.MeshStandardMaterial({ color: 0x27272a, metalness: 0.8, roughness: 0.4 })
    );
    skateboard.position.y = 0.28;
    this.mesh.add(skateboard);

    // Streamlined Minimalist Aerodynamic Body
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.52, 4.65), bodyMat);
    body.position.y = 0.56;
    this.mesh.add(body);

    // Flush Aerodynamic Nose Cone (No internal combustion grille)
    const nose = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.38, 0.35), bodyMat);
    nose.position.set(0, 0.52, 2.38);
    this.mesh.add(nose);

    // Continuous Front LED Horizon Lightbar
    const frontLightbar = new THREE.Mesh(new THREE.BoxGeometry(1.84, 0.05, 0.08), ledMat);
    frontLightbar.position.set(0, 0.68, 2.45);
    this.mesh.add(frontLightbar);

    // Seamless Full-Length Glass Canopy Roof (Windshield to Rear)
    const glassCanopy = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.58, 2.85), glassMat);
    glassCanopy.position.set(0, 1.14, -0.15);
    this.mesh.add(glassCanopy);

    // Carbon Fiber Decklid Lip Spoiler
    const lip = new THREE.Mesh(
      new THREE.BoxGeometry(1.68, 0.05, 0.18),
      new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.5 })
    );
    lip.position.set(0, 0.88, -2.25);
    this.mesh.add(lip);

    // Full-Width Rear Continuous OLED Lightbar
    const rearLightbar = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.05, 0.08), redLightMat);
    rearLightbar.position.set(0, 0.72, -2.36);
    this.mesh.add(rearLightbar);

    // Aero Turbine Disc Wheels
    const wheelOffsets = [
      { x: -0.98, z: 1.5, isFront: true },
      { x: 0.98, z: 1.5, isFront: true },
      { x: -0.98, z: -1.5, isFront: false },
      { x: 0.98, z: -1.5, isFront: false },
    ];
    for (const off of wheelOffsets) {
      const { holder, tire } = this.createRealisticWheel(0.40, 0.25, 0.26);
      holder.position.set(off.x, 0.40, off.z);
      this.mesh.add(holder);
      this.wheels.push(tire);
      if (off.isFront) this.steerWheels.push(holder as any);
    }
  }

  // === 10. BUILD LASAMBUS LAGOS EMERGENCY RESCUE AMBULANCE ===
  private buildAmbulance(): void {
    const whitePaint = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 });
    const blackTrim = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.8 });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0x0f172a,
      transmission: 0.5,
      transparent: true,
      roughness: 0.1,
    });
    const yellowMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 }); // LASAMBUS Hi-Vis Yellow
    const greenMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.4 }); // Lagos Green
    const redBeaconMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xdc2626,
      emissiveIntensity: 2.5,
    });
    const blueBeaconMat = new THREE.MeshStandardMaterial({
      color: 0x3b82f6,
      emissive: 0x2563eb,
      emissiveIntensity: 2.5,
    });

    // Heavy-Duty Van Chassis
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.18, 0.3, 5.2), blackTrim);
    chassis.position.y = 0.4;
    this.mesh.add(chassis);

    // High-Roof Medical Emergency Box Van
    const vanBox = new THREE.Mesh(new THREE.BoxGeometry(2.15, 1.65, 5.1), whitePaint);
    vanBox.position.set(0, 1.35, -0.15);
    this.mesh.add(vanBox);

    // Front Slanted Cab & Windshield
    const cab = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.8, 1.4), whitePaint);
    cab.position.set(0, 1.1, 2.0);
    this.mesh.add(cab);

    const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.65, 0.08), glassMat);
    windshield.position.set(0, 1.35, 2.15);
    windshield.rotation.x = 0.42;
    this.mesh.add(windshield);

    // Authentic Lagos State Emergency (LASAMBUS) Reflective Stripes
    for (const sx of [-1.085, 1.085]) {
      // Yellow High-Vis Stripe
      const yStripe = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.22, 4.8), yellowMat);
      yStripe.position.set(sx, 1.15, -0.15);
      this.mesh.add(yStripe);

      // Lagos Green Stripe
      const gStripe = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.22, 4.8), greenMat);
      gStripe.position.set(sx, 0.92, -0.15);
      this.mesh.add(gStripe);

      // Red Cross / Medical Badge
      const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.45, 0.15), redBeaconMat);
      crossV.position.set(sx > 0 ? sx + 0.01 : sx - 0.01, 1.75, -0.2);
      this.mesh.add(crossV);
      const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.15, 0.45), redBeaconMat);
      crossH.position.set(sx > 0 ? sx + 0.01 : sx - 0.01, 1.75, -0.2);
      this.mesh.add(crossH);
    }

    // Rooftop Emergency Beacon Lightbar (Dual Red & Blue strobe pods)
    const lightbarBase = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.1, 0.32), blackTrim);
    lightbarBase.position.set(0, 2.25, 1.3);
    this.mesh.add(lightbarBase);

    // Red Flashing Strobe (Left)
    const redStrobe = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.14, 0.28), redBeaconMat);
    redStrobe.position.set(-0.38, 2.36, 1.3);
    this.mesh.add(redStrobe);

    // Blue Flashing Strobe (Right)
    const blueStrobe = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.14, 0.28), blueBeaconMat);
    blueStrobe.position.set(0.38, 2.36, 1.3);
    this.mesh.add(blueStrobe);

    // Front Grille & Headlights
    const grille = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.35, 0.15), blackTrim);
    grille.position.set(0, 0.72, 2.68);
    this.mesh.add(grille);

    for (const hx of [-0.85, 0.85]) {
      const hl = new THREE.Mesh(
        new THREE.BoxGeometry(0.35, 0.22, 0.15),
        new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 1.8 })
      );
      hl.position.set(hx, 0.78, 2.65);
      this.mesh.add(hl);
    }

    // Heavy-Duty Commercial Wheels
    const wheelOffsets = [
      { x: -1.08, z: 1.65, isFront: true },
      { x: 1.08, z: 1.65, isFront: true },
      { x: -1.08, z: -1.65, isFront: false },
      { x: 1.08, z: -1.65, isFront: false },
    ];
    for (const off of wheelOffsets) {
      const { holder, tire } = this.createRealisticWheel(0.46, 0.30, 0.26);
      holder.position.set(off.x, 0.46, off.z);
      this.mesh.add(holder);
      this.wheels.push(tire);
      if (off.isFront) this.steerWheels.push(holder as any);
    }
  }

  // === DRIVING & CONTROLS ===

  public enter(player: Player): void {
    this.driver = player;
    player.mesh.visible = false;
    player.mesh.position.copy(this.mesh.position);
    this.currentSpeed = 0;
    if (this.type === 'okada' || this.type === 'keke') {
      DrivableVehicle.rider ??= new BikeRider();
      DrivableVehicle.rider.seat(this.mesh, this.config.body === 'superbike' ? 'superbike' : this.type, player.config);
    }
  }

  public exit(): THREE.Vector3 {
    this.driver = null;
    this.signal = 0;
    this.slide = this.slip = this.knockedRound = this.slidFor = 0;
    this.burning = false;
    DrivableVehicle.marks.lift(this.id);
    DrivableVehicle.rider?.clear();
    this.currentSpeed = 0;

    // Calculate exit location to left of driver door
    const exitOffset = new THREE.Vector3(-2.2, 0, 0);
    exitOffset.applyAxisAngle(new THREE.Vector3(0, 1, 0), this.mesh.rotation.y);
    const exitPos = new THREE.Vector3().copy(this.mesh.position).add(exitOffset);
    exitPos.y = 0;
    return exitPos;
  }

  /** The player drives this car with the camera on its bonnet */
  private seenFromTheBonnet(): boolean {
    return this.driver !== null && DrivableVehicle.eyeOnTheBonnet?.() === true;
  }

  /** The trafficator lit now: the one the driver put on, or the side the car is turning to */
  public get signalling(): -1 | 0 | 1 {
    return this.signal || this.indicating;
  }

  /** The trafficator's stalk: on to this side, or off again if it was on */
  public putSignal(side: -1 | 1): void {
    this.signal = this.signal === side ? 0 : side;
    const { x, z } = this.mesh.position;
    Object.assign(this.signalFrom, { x, z, yaw: this.mesh.rotation.y, over: 0 });
  }

  /** It goes off by itself, as in any car: once the car is over in the next lane, or round the corner, with the wheel straight again */
  private endSignal(delta: number): void {
    const from = this.signalFrom;
    const { x, z } = this.mesh.position;
    // (measured from the road's own line, which runs along x or z, rather than from wherever the nose pointed)
    const line = Math.round(from.yaw / (Math.PI / 2)) * (Math.PI / 2);
    const along = Math.abs(from.yaw - line) < 0.35 ? line : from.yaw;
    const left = (x - from.x) * Math.cos(along) - (z - from.z) * Math.sin(along);
    const turned = Math.atan2(Math.sin(this.mesh.rotation.y - from.yaw), Math.cos(this.mesh.rotation.y - from.yaw));
    const done = (-this.signal * left > 2.5 || -this.signal * turned > 0.9) && Math.abs(this.steerInput) < 0.25;
    from.over = done ? from.over + delta : 0;
    if (from.over > 0.7) this.signal = 0;
  }

  public honk(): string {
    this.hornTimer = 1.2;
    this.hornDisplayGroup.visible = !this.seenFromTheBonnet();
    if (!this.hornDisplayGroup.visible) DrivableVehicle.ownHorn?.(this.config.hornText, this.hornTimer);
    SoundEngine.getInstance().playVehicleHorn(this.type);
    // Everyone in the road ahead hurries to the side
    const yaw = this.mesh.rotation.y;
    const me = bodyOf(this.mesh, this.myBody);
    const moved = DrivableVehicle.makeWay?.(this.mesh.position.x, this.mesh.position.z, Math.sin(yaw), Math.cos(yaw), 18, me.halfWidth) ?? 0;
    // The car or okada in front hears it too, further off the faster the player is going
    const reach = 24 + Math.max(0, this.currentSpeed) * 1.2;
    // (what its driver says to that, and when, is over their own car: see DriversTalk)
    // (with a trafficator on, it is for whoever is coming on that side)
    const side = this.driver ? this.signalling : 0;
    const asked = side !== 0 && DrivableVehicle.askIn?.(me.x, me.z, Math.sin(yaw), Math.cos(yaw), side, this.currentSpeed);
    if (this.driver && !asked) DrivableVehicle.hootTraffic?.(me.x, me.z, Math.sin(yaw), Math.cos(yaw), reach, me.halfWidth);
    if (moved > 0 && this.driver) {
      const lines = ['"Ehen, I don comot! Drive jeje o."', '"Oga driver, no jam me o!"', '"I dey pass, abeg no vex!"', '"Na wa for this horn sef!"', '"Easy, easy, road dey!"'];
      showGameToast(`🚶 ${lines[Math.floor(Math.random() * lines.length)]}`, 'info', 2600);
    }
    return this.config.hornText;
  }

  private readonly myBody: CarBody = { x: 0, z: 0, yaw: 0, halfWidth: 0, halfLength: 0 };
  private bumpToastAt = 0;

  /**
   * How far this vehicle, if it stood at (x, z), would be into other vehicles and into people.
   * Its body is taken as a row of circles from nose to tail.
   */
  private crowding(x: number, z: number): { cars: number; people: number } {
    const me = bodyOf(this.mesh, this.myBody, x, z);
    const range = me.halfLength + 8;
    let cars = 0;
    let people = 0;
    const r = me.halfWidth;
    const span = Math.max(0, me.halfLength - r);
    const n = Math.max(2, Math.ceil((span * 2) / r) + 1);
    const fx = Math.sin(me.yaw);
    const fz = Math.cos(me.yaw);
    const clearing = !!this.driver && DrivableVehicle.clearsTraffic();
    for (const car of Bodies.carsNear(me.x, me.z, range)) {
      if (clearing && car.yielding) continue;
      for (let i = 0; i < n; i++) {
        const t = -span + (2 * span * i) / (n - 1);
        cars += depthIntoCar(me.x + fx * t, me.z + fz * t, r, car);
      }
    }
    for (const person of Bodies.peopleNear(me.x, me.z, range)) people += depthIntoCar(person.x, person.z, person.r, me);
    return { cars, people };
  }

  /**
   * Moves the vehicle to (x, z) unless that would drive it further into another vehicle or into
   * someone. A person, or a car hit square, stops it. A car clipped at an angle is slid along,
   * so a brush does not kill the speed and throw the next correction into a weave.
   */
  private moveUnlessBlocked(x: number, z: number, delta = 1 / 60): boolean {
    const pos = this.mesh.position;
    if (DrivableVehicle.ignoreBodies) {
      pos.x = x;
      pos.z = z;
      return true;
    }
    const now = this.crowding(pos.x, pos.z);
    const next = this.crowding(x, z);
    const intoCar = next.cars > now.cars + 1e-3;
    const intoPerson = next.people > now.people + 1e-3;
    if (!intoCar && !intoPerson) {
      pos.x = x;
      pos.z = z;
      return true;
    }
    if (!intoPerson) {
      // Brushed at an angle: pushed clear along the other car's side and on, a little slowed.
      // Only a blow taken square (into its back, its front or its middle) stops the car
      const push = this.pushClear(x, z);
      if (push && push.square < 0.75) {
        const nx = x + push.x;
        const nz = z + push.z;
        const after = this.crowding(nx, nz);
        const solids = DrivableVehicle.solids?.();
        // Pushed clear of another car, but never into a wall, up onto the pavement or into the water
        const walled = (solids ? this.solidPoints(solids, nx, nz) > this.solidPoints(solids, pos.x, pos.z) : false) || this.ontoPavement(nx, nz);
        const water = this.driver ? DrivableVehicle.water : null;
        const wet = !!water && this.waterPoints(water, nx, nz) > this.waterPoints(water, pos.x, pos.z);
        if (after.cars <= now.cars + 1e-3 && after.people <= now.people + 1e-3 && !walled && !wet) {
          // Scraped down that side: pushed away from the car it touched, so that car is on the other side
          const yaw = this.mesh.rotation.y;
          this.impact(push.x * Math.cos(yaw) - push.z * Math.sin(yaw) > 0 ? 'right' : 'left', this.currentSpeed * (0.4 + push.square), true);
          this.currentSpeed *= Math.exp(-0.6 * push.square * delta);
          pos.x = nx;
          pos.z = nz;
          return true;
        }
      }
      const dx = x - pos.x;
      const dz = z - pos.z;
      const tryX = this.crowding(pos.x + dx, pos.z);
      const tryZ = this.crowding(pos.x, pos.z + dz);
      const xOk = tryX.cars <= now.cars + 1e-3 && tryX.people <= now.people + 1e-3;
      const zOk = tryZ.cars <= now.cars + 1e-3 && tryZ.people <= now.people + 1e-3;
      const length = Math.hypot(dx, dz);
      const slideX = xOk && (!zOk || Math.abs(dx) >= Math.abs(dz));
      const along = length > 0 ? Math.abs((slideX ? dx : dz)) / length : 0;
      if ((xOk || zOk) && along >= 0.45 && !this.ontoPavement(slideX ? pos.x + dx : pos.x, slideX ? pos.z : pos.z + dz)) {
        this.currentSpeed *= Math.exp(-3 * (1 - along) * delta);
        if (slideX) pos.x += dx;
        else pos.z += dz;
        return true;
      }
    }
    if (!intoPerson && this.crashInto(x, z)) return false;
    const was = this.currentSpeed;
    // Into someone at more than a walking pace: they are knocked down and thrown clear, and the car
    // pulls up hard with a dent in its nose
    if (intoPerson && this.driver && Math.abs(was) >= DrivableVehicle.KNOCK_SPEED && DrivableVehicle.onPersonHit) {
      const me = bodyOf(this.mesh, this.myBody, x, z);
      const box: CarBody = { x: me.x, z: me.z, yaw: me.yaw + (was < 0 ? Math.PI : 0), halfWidth: me.halfWidth, halfLength: me.halfLength };
      if (DrivableVehicle.onPersonHit(this, box, Math.abs(was))) {
        this.currentSpeed = was * 0.45;
        this.impact(was >= 0 ? 'front' : 'rear', Math.abs(was) * 0.3);
        return false;
      }
    }
    this.currentSpeed = 0;
    {
      // The knock: on the face that met the other car (a person is soft: little harm to the car)
      const where = intoPerson ? (was >= 0 ? 'front' : 'back') : this.whereIsCar(x, z, Math.sign(was));
      const face: Face = where === 'front' ? 'front' : where === 'back' ? 'rear' : this.sideTowards(...this.nearestCarAt(x, z));
      this.impact(face, intoPerson ? was * 0.3 : was);
      // Something that does not give: the car comes back off it
      if (!intoPerson) this.currentSpeed = this.bounceOff(was);
    }
    // Said only for a real knock (not creeping against it), and where the other one really is
    if (this.driver && Math.abs(was) > 1.5 && performance.now() - this.bumpToastAt > 3500) {
      this.bumpToastAt = performance.now();
      const where = intoPerson ? 'front' : this.whereIsCar(x, z, Math.sign(was));
      showGameToast(
        intoPerson
          ? '🚶 Person dey your front! Hoot your horn make dem shift.'
          : where === 'front'
            ? '🚗 Motor dey your front. Hoot, or go round am.'
            : where === 'back'
              ? '🚗 Motor dey your back. Go forward small.'
              : '🚗 You don touch the motor beside you. Steer away small.',
        'warning',
        3000
      );
    }
    return false;
  }

  /** The speed a car has the moment after it has hit something that does not move: a little of it, the other way */
  private bounceOff(was: number): number {
    return Math.abs(was) > 5 ? -Math.sign(was) * Math.min(2.4, Math.abs(was) * 0.12) : 0;
  }

  /**
   * It would drive into a car that gives way (one in the traffic): each takes its share of the blow by what
   * they weigh. The other is pushed off, turned if it was hit off its middle; this one loses that much of its
   * speed and is turned a little too. False if there is none, or they are only touching.
   */
  private crashInto(x: number, z: number): boolean {
    if (!this.driver) return false;
    const was = this.currentSpeed;
    const me = bodyOf(this.mesh, this.myBody, x, z);
    const way = Math.sign(was) || 1;
    const dirX = (this.velocityDirection?.x ?? Math.sin(me.yaw)) * way;
    const dirZ = (this.velocityDirection?.y ?? Math.cos(me.yaw)) * way;
    const fx = Math.sin(me.yaw);
    const fz = Math.cos(me.yaw);
    let other: CarBody | null = null;
    let deepest = 0;
    for (const car of Bodies.carsNear(me.x, me.z, me.halfLength + 8)) {
      if (!car.shoved || !car.weight) continue;
      let depth = 0;
      for (const t of [-0.8, -0.4, 0, 0.4, 0.8]) depth += depthIntoCar(me.x + fx * me.halfLength * t, me.z + fz * me.halfLength * t, me.halfWidth, car);
      if (depth > deepest) {
        deepest = depth;
        other = car;
      }
    }
    if (!other) return false;
    const theirs = other.speed ?? 0;
    const closing = Math.abs(was) - theirs * (Math.sin(other.yaw) * dirX + Math.cos(other.yaw) * dirZ);
    // Already drawing apart, or no more than a touch: it stops there, as it always has
    if (closing < 1.2) return false;
    const mine = weightOf(this.type);
    const share = 1.18 / (mine + other.weight!);
    const push = share * mine * closing;
    const lost = share * other.weight! * closing;
    // Where they met: the point of the other nearest to this one's middle
    const c = Math.cos(other.yaw);
    const s = Math.sin(other.yaw);
    const dx = me.x - other.x;
    const dz = me.z - other.z;
    const across = THREE.MathUtils.clamp(dx * c - dz * s, -other.halfWidth, other.halfWidth);
    const along = THREE.MathUtils.clamp(dx * s + dz * c, -other.halfLength, other.halfLength);
    const atX = other.x + across * c + along * s;
    const atZ = other.z - across * s + along * c;
    other.shoved!.shove(other.ref, { x: dirX * push, z: dirZ * push, atX, atZ });
    this.knockedRound = THREE.MathUtils.clamp((((atZ - me.z) * -dirX - (atX - me.x) * -dirZ) * lost * 0.5) / (me.halfLength * me.halfLength + 1), -1.5, 1.5);
    const hitAhead = (atX - me.x) * fx + (atZ - me.z) * fz;
    const hitAcross = Math.abs((atX - me.x) * fz - (atZ - me.z) * fx);
    this.impact(Math.abs(hitAhead) > hitAcross ? (hitAhead > 0 ? 'front' : 'rear') : this.sideTowards(atX, atZ), 
      // (what bends a car is how much of its speed the blow takes, not how fast the two came together)
      Math.min(closing, lost * 1.15 + closing * 0.15));
    this.currentSpeed = way * (Math.abs(was) - lost);
    this.slidFor = -Infinity;
    if (closing > 4 && performance.now() - this.bumpToastAt > 3500) {
      this.bumpToastAt = performance.now();
      const lines = ['"Ah! Oga, you don jam my motor!"', '"See wetin you do my bumper!"', '"Who give you licence?"', '"Wahala! My motor o!"'];
      showGameToast(`🚗 ${lines[Math.floor(Math.random() * lines.length)]}`, 'warning', 2600);
    }
    return true;
  }

  /**
   * Standing at (x, z), how far it must be pushed to be clear of every car it would overlap: out
   * through the nearer of each car's sides or ends. `square` is how directly the push is against
   * the way it is going (0 a brush along a side, 1 head on). Null if it overlaps nothing.
   */
  private pushClear(x: number, z: number): { x: number; z: number; square: number } | null {
    const me = bodyOf(this.mesh, this.myBody, x, z);
    const r = me.halfWidth;
    const span = Math.max(0, me.halfLength - r);
    const n = Math.max(2, Math.ceil((span * 2) / r) + 1);
    const fx = Math.sin(me.yaw);
    const fz = Math.cos(me.yaw);
    const clearing = !!this.driver && DrivableVehicle.clearsTraffic();
    const moving = Math.sign(this.currentSpeed) || 1;
    let px = 0;
    let pz = 0;
    let any = false;
    for (const car of Bodies.carsNear(me.x, me.z, me.halfLength + 8)) {
      if (clearing && car.yielding) continue;
      const c = Math.cos(car.yaw);
      const s = Math.sin(car.yaw);
      // Going mostly along that car (past it, not into its end): it is a scrape down its side
      const alongIt = Math.abs((fx * s + fz * c) * moving) >= 0.5;
      // The deepest of this body's circles in that car, and the way out for it
      let best = 0;
      let bx = 0;
      let bz = 0;
      for (let i = 0; i < n; i++) {
        const t = -span + (2 * span * i) / (n - 1);
        const dx = me.x + fx * t - car.x;
        const dz = me.z + fz * t - car.z;
        const across = dx * c - dz * s;
        const along = dx * s + dz * c;
        const overSide = car.halfWidth + r - Math.abs(across);
        const overAlong = car.halfLength + r - Math.abs(along);
        if (overSide <= 0 || overAlong <= 0) continue;
        const depth = Math.min(overSide, overAlong);
        if (depth <= best) continue;
        best = depth;
        // Out through its side when that is the shorter way, or when it is a scrape down its side
        // that has only just begun (a shallow overlap); squarely behind it, out the way it came
        if (overSide < overAlong || (alongIt && overSide <= 0.6)) {
          bx = Math.sign(across || 1) * overSide * c;
          bz = Math.sign(across || 1) * overSide * -s;
        } else {
          bx = Math.sign(along || 1) * overAlong * s;
          bz = Math.sign(along || 1) * overAlong * c;
        }
      }
      // A touch being made is pushed clear; cars already deep in each other (one set down on another,
      // or run into from behind) are not shoved apart in a jump: they move apart as they drive
      if (best > 0.6) return null;
      if (best > 0) {
        any = true;
        px += bx;
        pz += bz;
      }
    }
    if (!any) return null;
    const length = Math.hypot(px, pz);
    if (length < 1e-6) return null;
    const square = Math.max(0, -((px / length) * fx + (pz / length) * fz) * moving);
    // A little past clear, so the next step does not start touching; never more than a hand's width at once
    const step = Math.min(length + 0.01, 0.2);
    return { x: (px / length) * step, z: (pz / length) * step, square };
  }

  /** Where the nearest other car to (x, z) stands */
  private nearestCarAt(x: number, z: number): [number, number] {
    let best: [number, number] = [x, z];
    let d = Infinity;
    for (const car of Bodies.carsNear(x, z, 10)) {
      const dd = (car.x - x) ** 2 + (car.z - z) ** 2;
      if (dd < d) {
        d = dd;
        best = [car.x, car.z];
      }
    }
    return best;
  }

  /** Where the vehicle this one would run into at (x, z) is: ahead of it, behind it, or beside it */
  private whereIsCar(x: number, z: number, moving: number): 'front' | 'back' | 'side' {
    const me = bodyOf(this.mesh, this.myBody, x, z);
    const fx = Math.sin(me.yaw);
    const fz = Math.cos(me.yaw);
    let best: CarBody | null = null;
    let deepest = 0;
    for (const car of Bodies.carsNear(me.x, me.z, me.halfLength + 8)) {
      const depth = depthIntoCar(me.x + fx * me.halfLength * 0.6 * moving, me.z + fz * me.halfLength * 0.6 * moving, me.halfWidth, car) + depthIntoCar(me.x, me.z, me.halfWidth, car);
      if (depth > deepest) {
        deepest = depth;
        best = car;
      }
    }
    if (!best) return 'side';
    const dx = best.x - me.x;
    const dz = best.z - me.z;
    const ahead = dx * fx + dz * fz;
    const across = Math.abs(dx * fz - dz * fx);
    if (Math.abs(ahead) < across) return 'side';
    return ahead > 0 ? 'front' : 'back';
  }

  /** People see a vehicle coming at them and step aside without being hooted at */
  private warnAhead(): void {
    if (!this.driver || Math.abs(this.currentSpeed) < 0.4 || !DrivableVehicle.makeWay) return;
    const yaw = this.mesh.rotation.y;
    const sign = Math.sign(this.currentSpeed);
    const me = bodyOf(this.mesh, this.myBody);
    DrivableVehicle.makeWay(this.mesh.position.x, this.mesh.position.z, Math.sin(yaw) * sign, Math.cos(yaw) * sign, me.halfLength + 3 + Math.abs(this.currentSpeed) * 0.5, me.halfWidth);
  }

  /**
   * Stands on the ground under it: up on a pavement or forecourt it is parked on, at road level on the
   * road, and tilted when half up on the kerb (as Lagos parks), never sunk into a slab.
   */
  private grounded = false;
  /** Where it stood when it last came to rest on the ground with nobody in it: not settled again till it moves */
  private restingAt: { x: number; z: number; yaw: number } | null = null;
  private settleOnGround(delta: number): void {
    const ground = DrivableVehicle.ground;
    if (!ground) return;
    const at = this.mesh.position;
    const rest = this.restingAt;
    // A parked car that has not moved stays as it was settled (the ground is looked up only when it moves)
    if (!this.driver && rest && rest.x === at.x && rest.z === at.z && rest.yaw === this.mesh.rotation.y) return;
    const me = bodyOf(this.mesh, this.myBody);
    const w = Math.max(0.2, me.halfWidth * 0.8);
    // The car's right, square to its heading (its nose along +z of its own frame)
    const rx = Math.cos(me.yaw) * w;
    const rz = -Math.sin(me.yaw) * w;
    const y = this.mesh.position.y;
    const right = ground(me.x + rx, me.z + rz, y);
    const left = ground(me.x - rx, me.z - rz, y);
    // Straight onto it the first time (no rising out of the slab in view), smoothly after that
    const k = this.grounded ? Math.min(1, delta * 10) : 1;
    this.grounded = true;
    const lift = (right + left) / 2 - this.mesh.position.y;
    const tilt = Math.atan2(right - left, w * 2) - this.groundTilt;
    this.mesh.position.y += lift * k;
    // Its own +x side up when the ground there is higher (with the body's roll on its springs on top)
    this.groundTilt += tilt * k;
    this.mesh.rotation.z = this.groundTilt + this.roll;
    this.restingAt = !this.driver && Math.abs(lift) < 0.001 && Math.abs(tilt) < 0.001 ? { x: at.x, z: at.z, yaw: this.mesh.rotation.y } : null;
  }

  public update(delta: number, keys: Record<string, boolean>): void {
    // The car being driven is worked out in two shorter steps on a long frame (a slow phone), so steering,
    // speed and crashes behave as on a fast one. The rest of the game takes the frame in one step.
    if (this.driver && delta > MAX_DRIVE_STEP) {
      const steps = Math.min(2, Math.ceil(delta / MAX_DRIVE_STEP));
      for (let i = 0; i < steps; i++) this.drive(delta / steps, keys);
      return;
    }
    this.drive(delta, keys);
  }

  private drive(delta: number, keys: Record<string, boolean>): void {
    // A car is heavy: in the water it goes down nose first, and the driver gets out
    if (this.sinking >= 0) {
      this.sinkStep(delta);
      return;
    }
    if (this.driver && this.inOpenWater()) {
      this.sinking = 0;
      DrivableVehicle.auto = null;
      SoundEngine.getInstance().playClickSound();
      showGameToast('🌊 The car is in the water and going down. Get out!', 'error', 3500);
      return;
    }
    this.settleOnGround(delta);
    // Update horn display timer
    if (this.hornTimer > 0) {
      this.hornTimer -= delta;
      // Never over the car while the camera sits on its bonnet (the view can be changed mid-horn)
      this.hornDisplayGroup.visible = this.hornTimer > 0 && !this.seenFromTheBonnet();
    }

    this.damage?.update(delta, !!this.driver);
    if (!this.driver) {
      this.lights?.update(delta, { braking: false, reversing: false, indicate: 0, hazard: this.hazards, night: false, driven: false });
      // Natural rolling friction when unoccupied
      if (Math.abs(this.currentSpeed) > 0.1) {
        this.currentSpeed = nextSpeed(this.currentSpeed, delta, { gas: false, brake: false }, this.config);
        this.moveForward(delta);
      } else {
        this.currentSpeed = 0;
      }
      // Left with the body still moving on its springs (got out after a hard stop): it settles
      if (this.pitch !== 0 || this.roll !== 0 || this.pitchVel !== 0 || this.rollVel !== 0) this.sway(delta, 0);
      return;
    }

    // Driver controls
    // The handbrake (Space), and the phone's DRIFT button, which keeps the power on as well: one thumb does both
    const drift = !!keys['drift'];
    const handbrake = this.sprung && (!!keys[' '] || drift);
    let gas = !!(keys['w'] || keys['KeyW'] || keys['arrowup'] || keys['ArrowUp']);
    let brake = !!(keys['s'] || keys['KeyS'] || keys['arrowdown'] || keys['ArrowDown']);
    const left = !!(keys['a'] || keys['KeyA'] || keys['arrowleft'] || keys['ArrowLeft']);
    const right = !!(keys['d'] || keys['KeyD'] || keys['arrowright'] || keys['ArrowRight']);

    // Driving itself: any control the driver touches takes over
    let autoWheel: number | null = null;
    if (DrivableVehicle.auto) {
      if (gas || brake || left || right || keys[' '] || drift || DrivableVehicle.touchSteer !== null) this.endAuto(false);
      else {
        const p = DrivableVehicle.auto.step(delta, this.mesh.position, this.mesh.rotation.y, this.currentSpeed, bodyOf(this.mesh, this.myBody).halfLength, this.config.maxSpeed);
        if (!p) {
          this.currentSpeed = 0;
          this.endAuto(true);
        } else {
          gas = p.gas;
          brake = p.brake;
          autoWheel = p.wheel;
        }
      }
    }

    // Fuel Consumption & Empty Check
    if (Math.abs(this.currentSpeed) > 0.5) {
      this.fuel = Math.max(0, this.fuel - delta * 0.05);
      if (this.fuel < 15 && !this.isLowFuelWarned) {
        this.isLowFuelWarned = true;
        SoundEngine.getInstance().playClickSound();
        showGameToast('⛽ Low fuel! Drive onto a filling station and press ⛽ (or R) at the pump.', 'warning', 5000);
      }
    }
    if (this.fuel <= 0) {
      gas = false;
      this.currentSpeed = Math.max(0, this.currentSpeed - delta * 4);
    }

    // In-Traffic Street Hawker System (Chidi approaching window in go-slow)
    LagosStreetLifeSystem.getInstance().updateTrafficHawker(delta, this.currentSpeed, !!this.driver);

    // Danfos and kekes: pull up at a bus stop and the queue boards, each paying as they step in
    if (this.isCommercialTransit) this.workTheRoute(delta);

    // Pedals, then the wheel, then how fast that turns the vehicle at this speed (see VehicleHandling).
    // A car braked to a stop stays stopped for a moment, pedal still down, before it backs up: the brake
    // is a brake first. Let go and pressed again, or pressed from a standstill, it backs up at once.
    let reversing = brake;
    if (!brake || gas) this.stoppedOnBrake = -1;
    else if (this.currentSpeed > 0.5) this.stoppedOnBrake = 0;
    else if (this.stoppedOnBrake >= 0 && this.stoppedOnBrake < REVERSE_PAUSE) {
      this.stoppedOnBrake += delta;
      this.currentSpeed = 0;
      reversing = false;
    }
    if (drift && this.currentSpeed > SLIDE_SPEED && !brake && this.fuel > 0) gas = true;
    // Standing on the handbrake with the power on: the driven wheels spin and the car goes nowhere
    this.burning = handbrake && !drift && gas && Math.abs(this.currentSpeed) < 1.5;
    this.currentSpeed = nextSpeed(this.currentSpeed, delta, { gas: gas && !this.burning, brake: reversing }, this.config);
    if (handbrake) {
      // Locked back wheels: about half a g on their own, most of it gone again with the engine pulling
      const held = Math.abs(this.currentSpeed) < SLIDE_SPEED ? 9 : gas ? 6.2 : 5;
      this.currentSpeed = Math.sign(this.currentSpeed) * Math.max(0, Math.abs(this.currentSpeed) - held * delta);
    }
    this.throttle = gas ? 1 : 0;
    // A smashed front: the engine no longer gives its full speed
    const power = this.damage?.power ?? 1;
    if (power < 1) this.currentSpeed = Math.min(this.currentSpeed, this.config.maxSpeed * power);

    // The back of the car: let go by the handbrake, gripping again after it. Sliding sideways scrubs speed off
    this.slide = this.sprung ? slideAfter(this.slide, delta, handbrake, gas && Math.abs(this.steerInput) > 0.3 && Math.abs(this.slip) > 0.2, this.currentSpeed) : 0;
    const loose = 1 + 1.15 * this.slide;
    if (this.slide > 0) this.currentSpeed *= Math.exp(-0.42 * Math.abs(Math.sin(this.slip)) * delta);

    const held: -1 | 0 | 1 = left && !right ? 1 : right && !left ? -1 : 0;
    const finger = autoWheel !== null ? -autoWheel : DrivableVehicle.touchSteer;
    // A finger on the slider puts the wheel where the finger is; keys turn it while they are held
    this.steerInput = finger !== null && held === 0 ? turnWheelTo(this.steerInput, -finger, this.currentSpeed, delta) : turnWheel(this.steerInput, held, this.currentSpeed, delta);
    const handling = handlingOf(this.config.turnSpeed, DrivableVehicle.steeringSensitivity);
    this.byFinger = autoWheel === null && held === 0 && (finger !== null || (this.byFinger && this.steerInput !== 0));
    this.turnAngle = this.byFinger ? sliderAngle(this.type, this.steerInput, this.currentSpeed, handling, loose) : wheelAngle(this.steerInput, this.currentSpeed, handling);
    let turn = yawRate(this.type, this.turnAngle, this.currentSpeed, loose);

    // The lights: brake lights while the brake is on (held at a stop too), white when backing, and the indicator
    // on the side it is turning to at town speeds, kept on a moment after the wheel comes back
    if (Math.abs(this.steerInput) > 0.35 && Math.abs(this.currentSpeed) < 16) {
      this.indicating = this.steerInput > 0 ? -1 : 1;
      this.indicateHold = 1.1;
    } else if (this.indicateHold > 0) {
      this.indicateHold -= delta;
      if (this.indicateHold <= 0) this.indicating = 0;
    }
    if (this.signal) this.endSignal(delta);
    this.lights?.update(delta, {
      braking: (brake && this.currentSpeed > 0.2) || this.stoppedOnBrake >= 0 || (brake && Math.abs(this.currentSpeed) < 0.2),
      reversing: this.currentSpeed < -0.1,
      indicate: this.signalling,
      hazard: this.hazards,
      night: DrivableVehicle.night(),
      driven: true,
    });
    // The relay's tick in the cabin, in time with the lamp
    if (this.lights?.ticked) SoundEngine.getInstance().indicatorTick(this.lights.ticked > 0);

    // Road assist: keeps a car going straight in its lane, and stays out of the way while the driver steers
    this.isCenteringActive = false;
    const roads = DrivableVehicle.roads?.();
    if (roads && autoWheel === null && this.slide < 0.05 && DrivableVehicle.laneAssistStrength > 0 && Math.abs(this.steerInput) < ASSIST_HANDS_ON) {
      const pos = this.mesh.position;
      const assist = assistYawRate(roadUnder(roads, pos.x, pos.z), pos.x, pos.z, this.mesh.rotation.y, this.currentSpeed);
      if (assist !== 0) {
        this.isCenteringActive = true;
        turn += assist * DrivableVehicle.laneAssistStrength * (1 - Math.abs(this.steerInput) / ASSIST_HANDS_ON);
      }
    }
    // The nose only comes so far round from the way the car is going
    if (this.slip * turn > 0) turn *= Math.max(0, 1 - (Math.abs(this.slip) / MOST_SLIP) ** 3);
    this.mesh.rotation.y += (turn + this.knockedRound) * delta;
    this.knockedRound = Math.abs(this.knockedRound) < 0.02 ? 0 : this.knockedRound * Math.exp(-5 * delta);
    this.feelTheTyres(turn, delta);

    // Steer visual front wheels
    for (const w of this.steerWheels) {
      w.rotation.y = this.turnAngle;
    }

    // Roll wheels according to ground velocity
    const rollDelta = (this.currentSpeed * delta) / 0.44;
    for (const w of this.wheels) {
      w.rotation.x += rollDelta;
    }

    this.moveForward(delta);
    this.measureSlip();
    this.countSlide(delta);
    this.leaveMarks(delta);
    this.sway(delta, turn);
    if ((this.type === 'okada' || this.type === 'keke') && DrivableVehicle.rider) {
      DrivableVehicle.rider.shown = !this.seenFromTheBonnet();
      DrivableVehicle.rider.pose(this.turnAngle);
    }

    // Keep driver attached to vehicle
    if (this.driver) {
      this.driver.mesh.position.copy(this.mesh.position);
      this.driver.mesh.rotation.y = this.mesh.rotation.y;
    }
  }

  /**
   * Stopped at a bus stop: those aboard who got on elsewhere get down first, then the queue gets
   * on one at a time. Each one walks to the door, and pays the fare as they step in, so the money
   * comes from someone who is really there and is aboard.
   */
  private workTheRoute(delta: number): void {
    const stops = DrivableVehicle.busStops;
    const pos = this.mesh.position;
    const stop = stops && Math.abs(this.currentSpeed) < 0.6 ? stops.stopAt(pos.x, pos.z) : -1;
    if (!stops || stop < 0) {
      this.pickupTimer = 0;
      return;
    }
    this.pickupTimer += delta;
    if (this.pickupTimer < 1.4) return;
    this.pickupTimer = 0;

    if (stop !== this.boardedAt && this.passengers > 0) {
      this.passengers -= 1;
      showGameToast(`🚏 A passenger gets down here (${this.passengers}/${this.maxPassengers} aboard).`, 'info');
      if (this.passengers === 0) this.boardedAt = stop;
      return;
    }
    this.boardedAt = stop;
    if (this.boardingNow || this.passengers >= this.maxPassengers) return;

    const pulledUpX = pos.x;
    const pulledUpZ = pos.z;
    const doorX = pulledUpX + (Math.sign(pulledUpX) || 1) * 1.1;
    const doorZ = pulledUpZ;
    this.boardingNow = stops.board(stop, doorX, doorZ, () => {
      this.boardingNow = false;
      // Pulled away before they reached the door: they wait for the next one
      if (Math.hypot(this.mesh.position.x - pulledUpX, this.mesh.position.z - pulledUpZ) > 3 || !this.driver) return false;
      this.passengers += 1;
      this.totalFaresCollected += this.fareRate;
      SoundEngine.getInstance().playTransactionSuccess();
      // On a game server the fare is the server's: it sees the vehicle at the stop and pays it
      if (DrivableVehicle.payFare) DrivableVehicle.payFare(stop, this.type, this.fareRate, `Transit Fare: ${this.name}`);
      else BackendService.getInstance().addCash(this.fareRate, `Transit Fare: ${this.name}`);
      if (this.type === 'danfo') {
        LagosStreetLifeSystem.getInstance().triggerConductorShout();
      } else {
        showGameToast(`👥 A passenger gets in and pays ₦${this.fareRate.toLocaleString()} (${this.passengers}/${this.maxPassengers} aboard)`, 'success');
      }
      return true;
    });
  }

  public refuel(): boolean {
    const cost = Math.max(500, Math.round((100 - this.fuel) * 35));
    if (this.fuel >= 98) {
      showGameToast('⛽ Fuel tank is already full!', 'info');
      return false;
    }
    const backend = BackendService.getInstance();
    if (backend.spendCash(cost, 'Fuel Refill')) {
      this.fuel = 100;
      this.isLowFuelWarned = false;
      SoundEngine.getInstance().playTransactionSuccess();
      showGameToast(`⛽ Fuel tank replenished to 100%! (-₦${cost.toLocaleString()})`, 'success');
      return true;
    } else {
      showGameToast(`⚠️ Insufficient cash to refuel! Need ₦${cost.toLocaleString()}.`, 'error');
      return false;
    }
  }

  /** A slide of any length, told when it is over */
  private countSlide(delta: number): void {
    if (this.slide > 0.1 && Math.abs(this.slip) > 0.2) this.slidFor += this.currentSpeed * delta;
    else if (this.slide <= 0.1 && this.slidFor !== 0) {
      if (this.slidFor > 12) DrivableVehicle.onSlide?.(Math.round(this.slidFor));
      this.slidFor = 0;
    }
  }

  private endAuto(arrived: boolean): void {
    DrivableVehicle.auto = null;
    DrivableVehicle.autoOver?.(arrived);
  }

  private moveForward(delta: number): void {
    const moveDist = this.currentSpeed * delta;
    const forwardX = Math.sin(this.mesh.rotation.y);
    const forwardZ = Math.cos(this.mesh.rotation.y);

    // Lateral grip inertia: the direction of travel follows the heading closely but not instantly
    if (!this.velocityDirection) {
      this.velocityDirection = new THREE.Vector2(forwardX, forwardZ);
    }
    const gripFactor = 1 - Math.exp(-followRate(this.slide) * delta);
    this.velocityDirection.x = THREE.MathUtils.lerp(this.velocityDirection.x, forwardX, gripFactor);
    this.velocityDirection.y = THREE.MathUtils.lerp(this.velocityDirection.y, forwardZ, gripFactor);
    this.velocityDirection.normalize();

    if (moveDist === 0) return;
    this.warnAhead();
    // A fast car goes in short steps, each checked, so it can never jump through a wall in one frame
    const steps = Math.min(24, Math.max(1, Math.ceil(Math.abs(moveDist) / 0.5)));
    let slowed = false;
    for (let i = 0; i < steps; i++) {
      const length = (this.currentSpeed * delta) / steps;
      if (length === 0) break;
      const stepX = this.velocityDirection.x * length;
      const stepZ = this.velocityDirection.y * length;
      const moved = this.stepThroughWorld(stepX, stepZ, delta, slowed);
      if (moved === 'stopped') break;
      if (moved === 'slid') slowed = true;
    }
  }

  /** Its middle is over open water, and it is not up on a bridge deck */
  private inOpenWater(): boolean {
    const water = DrivableVehicle.water;
    if (!water) return false;
    const p = this.mesh.position;
    if (DrivableVehicle.decks?.up(p.x, p.z, p.y)) return false;
    return water(p.x, p.z);
  }

  /** How many of the body's three points (nose, middle, tail) are over open water if it stood at (x, z) */
  private waterPoints(water: (x: number, z: number) => boolean, x: number, z: number): number {
    const me = bodyOf(this.mesh, this.myBody, x, z);
    const reach = Math.max(0, me.halfLength - 0.3);
    const fx = Math.sin(me.yaw) * reach;
    const fz = Math.cos(me.yaw) * reach;
    return (water(me.x + fx, me.z + fz) ? 1 : 0) + (water(me.x, me.z) ? 1 : 0) + (water(me.x - fx, me.z - fz) ? 1 : 0);
  }

  /**
   * Going down: the way it was going dies away, it settles nose first and sinks out of sight, and then the
   * driver is out on the nearest dry ground. Nothing the driver presses moves it.
   */
  private sinkStep(delta: number): void {
    this.sinking += delta;
    this.currentSpeed *= Math.exp(-2.5 * delta);
    const p = this.mesh.position;
    p.x += this.velocityDirection.x * this.currentSpeed * delta;
    p.z += this.velocityDirection.y * this.currentSpeed * delta;
    // It drops to the water (from the road's height, falling), hits it, then goes under slowly, nose first
    const surface = DrivableVehicle.waterLevel;
    const fall = Math.sqrt(Math.max(0, -surface) / 4.9);
    p.y = this.sinking < fall ? -4.9 * this.sinking * this.sinking : surface - Math.min(3, (this.sinking - fall) * 0.85);
    // Nose down (its nose is its +z): the engine is the heavy end
    this.mesh.rotation.x = Math.min(0.32, Math.max(0, this.sinking - fall) * 0.12);
    if (this.driver) {
      this.driver.mesh.position.copy(p);
      this.driver.mesh.rotation.y = this.mesh.rotation.y;
    }
    if (this.sinking < 4.6) return;
    const land = this.nearestLand();
    this.sinking = -1;
    this.currentSpeed = 0;
    this.mesh.rotation.x = 0;
    p.y = 0;
    DrivableVehicle.onSunk?.(this, land);
  }

  /** The nearest dry ground: back the way the car came first, then all round, further out each time */
  private nearestLand(): { x: number; z: number } {
    const water = DrivableVehicle.water;
    const p = this.mesh.position;
    if (!water) return { x: p.x, z: p.z };
    const backX = -this.velocityDirection.x;
    const backZ = -this.velocityDirection.y;
    for (let r = 2; r <= 600; r += 2) {
      if (!water(p.x + backX * r, p.z + backZ * r)) return { x: p.x + backX * (r + 3), z: p.z + backZ * (r + 3) };
      for (let a = 0; a < 16; a++) {
        const x = p.x + Math.sin((a / 16) * Math.PI * 2) * r;
        const z = p.z + Math.cos((a / 16) * Math.PI * 2) * r;
        if (!water(x, z)) return { x, z };
      }
    }
    return { x: p.x, z: p.z };
  }

  /** Are the middle and both ends of the car on the road, if it stood at (x, z)? */
  private onTheRoad(road: (x: number, z: number) => boolean, x: number, z: number): boolean {
    const me = bodyOf(this.mesh, this.myBody, x, z);
    const reach = Math.max(0, me.halfLength - 0.35);
    const fx = Math.sin(me.yaw) * reach;
    const fz = Math.cos(me.yaw) * reach;
    return road(me.x, me.z) && road(me.x + fx, me.z + fz) && road(me.x - fx, me.z - fz);
  }

  /**
   * How far into the pavement the car would be at (x, z): a point for each of nose, middle and tail
   * over a pavement, and how far it is then from the road. Only the line down its middle counts,
   * with a little width, so a car may stand half up on the kerb as cars park in Lagos.
   */
  private onPavement(kerbs: KerbSet, x: number, z: number): number {
    const me = bodyOf(this.mesh, this.myBody, x, z);
    const r = Math.max(0.2, me.halfWidth * 0.35);
    const reach = Math.max(0, me.halfLength - 0.6);
    const fx = Math.sin(me.yaw) * reach;
    const fz = Math.cos(me.yaw) * reach;
    // How many of its points touch a pavement, and then how far onto it they are: a car already touching
    // one may move only so that it touches less (measured at the touching points, not the middle, which
    // can still be on the road while the nose creeps further on)
    let points = 0;
    let depth = 0;
    for (const s of [1, 0, -1]) {
      const px = me.x + fx * s;
      const pz = me.z + fz * s;
      if (!kerbs.at(px, pz, r)) continue;
      points += 1;
      depth += kerbs.offRoad(px, pz);
    }
    return points === 0 ? 0 : points * 1000 + Math.min(999, depth);
  }

  /** Would standing at (x, z) put the car further onto a pavement than it is now? */
  private ontoPavement(x: number, z: number): boolean {
    const kerbs = this.driver ? DrivableVehicle.kerbs?.() : null;
    if (!kerbs) return false;
    return this.onPavement(kerbs, x, z) > this.onPavement(kerbs, this.mesh.position.x, this.mesh.position.z) + 1e-6;
  }

  /** How many of the body's three points (nose, middle, tail) are in something solid if it stood at (x, z) */
  private solidPoints(solids: Solids, x: number, z: number): number {
    const me = bodyOf(this.mesh, this.myBody, x, z);
    const r = Math.min(1.1, me.halfWidth * 0.92);
    const reach = Math.max(0, me.halfLength - r);
    const fx = Math.sin(me.yaw) * reach;
    const fz = Math.cos(me.yaw) * reach;
    return (solids.at(me.x + fx, me.z + fz, r) ? 1 : 0) + (solids.at(me.x, me.z, r) ? 1 : 0) + (solids.at(me.x - fx, me.z - fz, r) ? 1 : 0);
  }

  /**
   * One short step. Buildings and walls: only the part of the speed along the wall survives the
   * blow, so a car driven straight at a wall stops and one that strikes it at a glancing angle
   * slides along it. Its nose and tail are checked, not only its middle, so no part goes in.
   */
  private stepThroughWorld(stepX: number, stepZ: number, delta: number, slowedAlready: boolean): 'moved' | 'slid' | 'stopped' {
    // Up on a ramp or a deck: what is on the street below does not touch it; the deck's edges do
    {
      const p = this.mesh.position;
      const decks = DrivableVehicle.decks;
      if (decks && decks.up(p.x, p.z, p.y)) {
        const nose = Math.sign(stepX || 0) * 1.6;
        const noseZ = Math.sign(stepZ || 0) * 1.6;
        if (decks.canGo(p.x + stepX + nose * 0.5, p.z + stepZ + noseZ * 0.5, p.y)) {
          p.x += stepX;
          p.z += stepZ;
          return 'moved';
        }
        if (decks.canGo(p.x + stepX + nose * 0.5, p.z, p.y) && Math.abs(stepX) > 1e-4) { p.x += stepX; return 'slid'; }
        if (decks.canGo(p.x, p.z + stepZ + noseZ * 0.5, p.y) && Math.abs(stepZ) > 1e-4) { p.z += stepZ; return 'slid'; }
        this.currentSpeed = 0;
        return 'stopped';
      }
    }
    const pos = this.mesh.position;
    // Open water: the bank or the bridge's edge is as good as a wall. A knock from another car never puts
    // a car in the lagoon; it is stopped at the edge, or slid along it
    const water = this.driver ? DrivableVehicle.water : null;
    if (water && (stepX !== 0 || stepZ !== 0)) {
      const wetNow = this.waterPoints(water, pos.x, pos.z);
      if (this.waterPoints(water, pos.x + stepX, pos.z + stepZ) > wetNow) {
        const alongX = stepX !== 0 && this.waterPoints(water, pos.x + stepX, pos.z) <= wetNow;
        const alongZ = stepZ !== 0 && this.waterPoints(water, pos.x, pos.z + stepZ) <= wetNow;
        const slideX = alongX && (!alongZ || Math.abs(stepX) >= Math.abs(stepZ));
        const length = Math.hypot(stepX, stepZ);
        const along = length > 0 ? Math.abs(slideX ? stepX : stepZ) / length : 0;
        if ((!slideX && !alongZ) || along < 0.2) {
          this.impact(this.faceOfBlocked(stepX, stepZ), this.currentSpeed * 0.8);
          this.currentSpeed = 0;
          return 'stopped';
        }
        if (!slowedAlready) this.currentSpeed *= along * Math.exp(-1.5 * delta);
        this.velocityDirection.set(slideX ? Math.sign(stepX) : 0, slideX ? 0 : Math.sign(stepZ));
        const ok = slideX ? this.moveUnlessBlocked(pos.x + stepX, pos.z, delta) : this.moveUnlessBlocked(pos.x, pos.z + stepZ, delta);
        return ok ? 'slid' : 'stopped';
      }
    }
    // The kerb at speed: the car does not leave the road; it slides along the kerb instead.
    // Only the middle of the car counts. A nose that clips the edge on a long phone frame used to
    // throw the car sideways and slow it, which reads as a jerk. The body still cannot drive off.
    const road = DrivableVehicle.onRoad;
    if (road && this.driver && Math.abs(this.currentSpeed) > KERB_SPEED && road(pos.x, pos.z) && !road(pos.x + stepX, pos.z + stepZ)) {
      const alongX = this.onTheRoad(road, pos.x + stepX, pos.z);
      const alongZ = this.onTheRoad(road, pos.x, pos.z + stepZ);
      const slideX = alongX && (!alongZ || Math.abs(stepX) >= Math.abs(stepZ));
      const length = Math.hypot(stepX, stepZ);
      const along = length > 0 ? Math.abs(slideX ? stepX : stepZ) / length : 0;
      if ((!slideX && !alongZ) || along < 0.25) {
        // Straight at the kerb: it stops the car (a kerb hit at speed bends the front), and says how to turn off the road
        this.impact(this.currentSpeed >= 0 ? 'front' : 'rear', this.currentSpeed * 0.5);
        this.currentSpeed = 0;
        if (performance.now() - this.kerbToastAt > 6000) {
          this.kerbToastAt = performance.now();
          showGameToast('🚧 The kerb. Slow right down (under 10 km/h) to turn off the road into a driveway, a forecourt or a lay-by.', 'info', 3600);
        }
        return 'stopped';
      }
      if (!slowedAlready) this.currentSpeed *= Math.pow(along, 0.5) * Math.exp(-0.8 * delta);
      this.velocityDirection.set(slideX ? Math.sign(stepX) : 0, slideX ? 0 : Math.sign(stepZ));
      const ok = slideX ? this.moveUnlessBlocked(pos.x + stepX, pos.z, delta) : this.moveUnlessBlocked(pos.x, pos.z + stepZ, delta);
      return ok ? 'slid' : 'stopped';
    }
    // The pavement, at any speed: a wall to a car, but at a way in made for vehicles. Never in the way
    // of getting back to the road: a step that leaves the car no further onto it, or from the road, is free.
    const kerbs = this.driver ? DrivableVehicle.kerbs?.() : null;
    if (kerbs && (stepX !== 0 || stepZ !== 0)) {
      const here = this.onPavement(kerbs, pos.x, pos.z);
      const there = this.onPavement(kerbs, pos.x + stepX, pos.z + stepZ);
      // Caught: the other way is kerb too, within a stride. Nobody is held there: it bumps over, at a crawl
      if (there > here + 1e-6 && this.bumping <= 0) {
        const back = 1.2 / Math.max(1e-6, Math.hypot(stepX, stepZ));
        if (this.onPavement(kerbs, pos.x - stepX * back, pos.z - stepZ * back) > here + 1e-6) this.bumping = BUMP_FOR;
      }
      if (this.bumping > 0) {
        this.bumping -= delta;
        this.currentSpeed = THREE.MathUtils.clamp(this.currentSpeed, -BUMP_SPEED, BUMP_SPEED);
      }
      if (there > here + 1e-6 && this.bumping <= 0) {
        const alongX = stepX !== 0 && this.onPavement(kerbs, pos.x + stepX, pos.z) <= here + 1e-6;
        const alongZ = stepZ !== 0 && this.onPavement(kerbs, pos.x, pos.z + stepZ) <= here + 1e-6;
        const slideX = alongX && (!alongZ || Math.abs(stepX) >= Math.abs(stepZ));
        const length = Math.hypot(stepX, stepZ);
        const along = length > 0 ? Math.abs(slideX ? stepX : stepZ) / length : 0;
        if ((!slideX && !alongZ) || along < 0.2) {
          this.impact(this.currentSpeed >= 0 ? 'front' : 'rear', this.currentSpeed * 0.5);
          this.currentSpeed = this.bounceOff(this.currentSpeed);
          if (performance.now() - this.kerbToastAt > 6000) {
            this.kerbToastAt = performance.now();
            showGameToast('🚧 The pavement is for people. A car crosses it only at a gate, a forecourt, a lay-by or a junction.', 'info', 3600);
          }
          return 'stopped';
        }
        if (!slowedAlready) this.currentSpeed *= along * Math.exp(-1.5 * delta);
        this.velocityDirection.set(slideX ? Math.sign(stepX) : 0, slideX ? 0 : Math.sign(stepZ));
        const slid = this.stepThroughWorld(slideX ? stepX : 0, slideX ? 0 : stepZ, delta, true);
        return slid === 'moved' ? 'slid' : slid;
      }
    }
    const solids = DrivableVehicle.solids?.();
    if (!solids) return this.moveUnlessBlocked(pos.x + stepX, pos.z + stepZ, delta) ? 'moved' : 'stopped';
    const now = this.solidPoints(solids, pos.x, pos.z);
    const next = this.solidPoints(solids, pos.x + stepX, pos.z + stepZ);
    // Clear, or already caught on something and not going further in: free to drive out
    if (next === 0 || (now > 0 && next <= now)) return this.moveUnlessBlocked(pos.x + stepX, pos.z + stepZ, delta) ? 'moved' : 'stopped';
    const alongX = this.solidPoints(solids, pos.x + stepX, pos.z) <= now;
    const alongZ = this.solidPoints(solids, pos.x, pos.z + stepZ) <= now;
    const slideX = alongX && (!alongZ || Math.abs(stepX) >= Math.abs(stepZ));
    const length = Math.hypot(stepX, stepZ);
    const along = length > 0 ? Math.abs(slideX ? stepX : stepZ) / length : 0;
    if ((!slideX && !alongZ) || along < 0.2) {
      // Straight into a wall, a parapet or a building: the full blow on the face that met it
      this.impact(this.faceOfBlocked(stepX, stepZ), this.currentSpeed);
      this.slidFor = -Infinity;
      this.currentSpeed = this.bounceOff(this.currentSpeed);
      return 'stopped';
    }
    // Glancing off it: a scrape down the side that touched, harder the more squarely it was met
    this.impact(this.faceOfBlocked(slideX ? 0 : stepX, slideX ? stepZ : 0), this.currentSpeed * (1.2 - along), true);
    if (!slowedAlready) this.currentSpeed *= along * Math.exp(-1.5 * delta);
    // Now travelling along the wall, not into it
    this.velocityDirection.set(slideX ? Math.sign(stepX) : 0, slideX ? 0 : Math.sign(stepZ));
    const ok = slideX ? this.moveUnlessBlocked(pos.x + stepX, pos.z, delta) : this.moveUnlessBlocked(pos.x, pos.z + stepZ, delta);
    return ok ? 'slid' : 'stopped';
  }
}
