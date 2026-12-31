import type { Uniform } from '../jobs/Uniforms';
import * as THREE from 'three';
import {
  type CharacterConfig,
  CharacterStorage,
  type EmoteType,
} from './CharacterCustomization';
import { createHumanForConfig } from './HumanFromConfig';
import { RENDER_LAYERS } from '../interiors/InteriorTypes';
import type { GameCamera } from '../game/Camera';
import type { HumanRig } from '../graphics/HumanMeshBuilder';
import { SoundEngine } from '../audio/SoundEngine';
import {
  type SkinnedAnimState,
  type SkinnedCharacterHandle,
} from '../graphics/people/SkinnedCharacter';
import { personShadowMesh } from '../graphics/PersonShadow';
import { loadSelf } from '../graphics/people/real/RealPerson';
import { bridgeNear, groundAt, onWater } from '../world/density/StreetLayout';
import { STADIUM_AT } from '../world/mainland/MainlandLayout';
import type { Solids } from '../world/plan/Solids';
import { closestFreeOnSolids, WALKER_RADIUS } from '../world/plan/CollisionSpace';
import { Bodies, outOfCar, outOfPerson, waysRoundCar } from '../world/Bodies';
import type { Way } from '../world/plan/Wayfinder';
import { BackendService } from '../backend/BackendService';
import { Actor } from '../interactions/Actor';
import { InteractionDirector } from '../interactions/InteractionDirector';
import { holdCarriedItem } from '../interactions/Poses';

/** Longest step the player's movement is worked out in; a longer frame is split (see update) */
const MAX_MOTION_STEP = 0.055;

export class Player {
  public mesh: THREE.Group;
  public targetPosition: THREE.Vector3 | null = null;
  /** An unhurried Lagos walk on the street, and a run */
  public walkSpeed: number = 3.6;
  public sprintSpeed: number = 6.6;
  /** Indoors it is slower again, so a doorway is easy to steer through */
  public indoorWalkSpeed: number = 2.4;
  public indoorRunSpeed: number = 3.6;
  public speed: number = 3.6;
  private currentVelocity: THREE.Vector3 = new THREE.Vector3();
  public isMoving: boolean = false;
  public isSprinting: boolean = false;
  public currentEmote: EmoteType = 'idle';
  public emoteTimer: number = 0;
  public isDriving: boolean = false;
  public currentVehicle: any = null;
  public cameraManager: GameCamera | null = null;

  // Configuration
  public config: CharacterConfig;

  // Human anatomical procedural rig
  public humanRig!: HumanRig;

  // Production skinned human (GLB) — preferred when assets are present
  public glbModel: THREE.Group | null = null;
  public mixer: THREE.AnimationMixer | null = null;
  public actions: Map<string, THREE.AnimationAction> = new Map();
  public currentAction: THREE.AnimationAction | null = null;
  private skinned: SkinnedCharacterHandle | null = null;
  private skinnedLoadGen = 0;

  // Animation state
  private animTime: number = 0;

  /** Lets scripted interactions (doors, sitting, eating, waving) direct the player's body */
  public actor: Actor;

  constructor() {
    this.mesh = new THREE.Group();
    // Start on the east pavement of Broad Street, looking across the street: not in the road among the traffic
    this.mesh.position.set(10, 0, -10);
    this.mesh.rotation.y = -Math.PI / 2;

    // Load saved or default character configuration
    this.config = CharacterStorage.load();

    this.buildHumanMesh();

    this.actor = new Actor({
      id: 'player',
      name: this.config.name || 'You',
      root: this.mesh,
      // The built-in body is animated joint by joint; a loaded character model acts with its clips
      getRig: () => (this.glbModel ? null : this.humanRig),
      getSkinned: () => this.skinned,
      speed: 3.4,
    });
    InteractionDirector.get().player = InteractionDirector.get().register(this.actor);

    // Assign to dedicated PLAYER layer so player is visible in both street and interior
    this.mesh.traverse((child) => {
      child.layers.set(RENDER_LAYERS.PLAYER);
    });
  }

  public get position(): THREE.Vector3 {
    return this.mesh.position;
  }

  private buildHumanMesh(): void {
    if (this.humanRig) {
      this.mesh.remove(this.humanRig.group);
    }
    if (this.skinned) {
      this.mesh.remove(this.skinned.root);
      this.skinned.dispose();
      this.skinned = null;
    }
    if (this.glbModel) {
      this.mesh.remove(this.glbModel);
      this.glbModel = null;
    }
    this.mixer = null;
    this.actions.clear();
    this.currentAction = null;

    // 1. Procedural fallback (instant) — NPCs / offline / until GLB loads
    this.humanRig = createHumanForConfig(this.config, this.uniform);
    this.mesh.add(this.humanRig.group);

    // 2. Production skinned humanoid (docs/CHARACTER-PIPELINE.md)
    const gen = ++this.skinnedLoadGen;
    const gender = (this.config.gender || 'male') as 'male' | 'female';
    loadSelf(gender, this.config, this.uniform).then((handle) => {
      if (!handle || gen !== this.skinnedLoadGen) {
        handle?.dispose();
        return;
      }
      this.mesh.remove(this.humanRig.group);
      this.skinned = handle;
      this.glbModel = handle.root;
      this.mixer = handle.mixer;
      this.mesh.add(handle.root);
      this.groundShadow ??= personShadowMesh();
      this.mesh.add(this.groundShadow);
      handle.play('idle', 0);
      this.mesh.traverse((child) => {
        child.layers.set(RENDER_LAYERS.PLAYER);
      });
    });

    this.mesh.traverse((child) => {
      child.layers.set(RENDER_LAYERS.PLAYER);
    });
  }

  /** The shape they throw on the ground (src/graphics/PersonShadow.ts) */
  private groundShadow?: THREE.Mesh;

  public playAnimation(clipName: string, fadeDuration: number = 0.25): void {
    if (this.skinned) {
      // Emotes with no clip of their own are acted with the nearest one there is
      const EMOTE: Record<string, SkinnedAnimState> = { zanku: 'dance2', groove: 'dance', salute: 'wave', wave: 'wave', greet: 'wave' };
      const name = clipName.toLowerCase();
      this.skinned.play(EMOTE[name] ?? (name as SkinnedAnimState), fadeDuration);
      return;
    }
    if (!this.mixer) return;
    const target = this.actions.get(clipName.toLowerCase()) || this.actions.get('idle');
    if (target && target !== this.currentAction) {
      if (this.currentAction) {
        this.currentAction.fadeOut(fadeDuration);
      }
      target.reset().fadeIn(fadeDuration).play();
      this.currentAction = target;
    }
  }

  /**
   * Sets the player walking to a point. In the street they go by the way a person would: round
   * buildings, through gates, along the pavement. `onArrive` runs once if they get there, and
   * not at all if they are stopped or sent somewhere else first.
   */
  public setDestination(target: THREE.Vector3, onArrive?: () => void): void {
    this.nearest = Infinity;
    this.sinceNearer = 0;
    this.blockedFor = 0;
    this.tries = 0;
    this.replans = 0;
    this.roundIt = null;
    this.way = [];
    this.goal = target.clone();
    this.arrived = onArrive ?? null;
    let first = target;
    // The footbridge is climbed by walking straight at its stairs: it is not ground the way-finder knows
    const here = this.mesh.position;
    if (!this.onBridge && !this.onTheFootbridge(target.x, target.z) && !this.onTheFootbridge(here.x, here.z)) {
      const way = this.wayfinder?.(here.x, here.z, target.x, target.z);
      if (way && way.points.length > 0) {
        const points = way.points.map((point) => new THREE.Vector3(point.x, target.y, point.z));
        first = points[0];
        this.way = points.slice(1);
        this.goal = points[points.length - 1].clone();
      }
    }
    this.targetPosition = first.clone();
    this.isMoving = true;
    this.currentEmote = 'walk';
  }

  /** Is this spot under or on the footbridge: its deck or one of its flights of stairs? */
  private onTheFootbridge(x: number, z: number): boolean {
    const fb = bridgeNear(z);
    if (this.footbridge && !this.footbridge()) return false;
    const onDeck = Math.abs(x) <= fb.shape.halfSpan && Math.abs(z - fb.z) <= fb.shape.halfWidth;
    const onStairs = Math.abs(Math.abs(x) - fb.shape.stairX) <= fb.shape.stairHalfWidth + 0.15 && z >= fb.bottom - 0.4 && z <= fb.top;
    return onDeck || onStairs;
  }

  /** The walk is over. If it ended where it was going, whoever sent the player there is told. */
  private endWalk(): void {
    const then = this.arrived;
    const goal = this.goal;
    this.stopMoving();
    this.playAnimation('idle');
    if (then && goal && Math.hypot(goal.x - this.mesh.position.x, goal.z - this.mesh.position.z) < 2.8) then();
  }

  /**
   * After a step: someone up on the footbridge is held by its rails, and nobody on the street
   * walks into the side of a flight of stairs and finds themselves half-way up it.
   */
  /** Reused by unstick so closestFreeOnSolids does not allocate per frame */
  private readonly freeSpot = { x: 0, z: 0 };

  private stayOnTheWay(cameFrom: THREE.Vector3): void {
    const fb = bridgeNear(this.mesh.position.z);
    if (this.onBridge) {
      this.keepOnBridge();
      return;
    }
    const p = this.mesh.position;
    const solids = this.solids?.();
    const bridgeHere = !(this.footbridge && !this.footbridge());
    const inLine = (x: number) => Math.abs(Math.abs(x) - fb.shape.stairX) <= fb.shape.stairHalfWidth + 0.15;
    // Sent somewhere else on the street, somebody pushed aside by the crowd at the foot of the stairs keeps past them, and is not carried up
    const bound = this.goal;
    if (bridgeHere && bound && inLine(p.x) && p.z >= fb.bottom - 0.4 && p.z <= fb.top && !inLine(cameFrom.x) && !this.onTheFootbridge(bound.x, bound.z)) {
      const beyond = Math.abs(cameFrom.x) > fb.shape.stairX ? 1 : -1;
      p.x = Math.sign(p.x) * (fb.shape.stairX + beyond * (fb.shape.stairHalfWidth + 0.16));
    }
    // On a flight the stairs carry you: their step meshes are solid for everyone else, but
    // unsticking out of them dumps the climber back on the pavement (streets climb never finishes).
    const onFlight = bridgeHere && inLine(p.x) && p.z >= fb.bottom - 0.4 && p.z <= fb.top;
    // Spawned or stood inside a prop: step out to the nearest free spot. Inside a building wall
    // volume, Solids.step already lets them walk out — unsticking would dump them into a hollow
    // interior and trap them (streets: "someone who finds themselves inside a building…").
    if (!onFlight && solids?.at(p.x, p.z, 0) && !solids.wallAt(p.x, p.z, 0)) {
      const free = closestFreeOnSolids(solids, p.x, p.z, WALKER_RADIUS, this.freeSpot);
      if (free.x !== p.x || free.z !== p.z) {
        p.x = free.x;
        p.z = free.z;
        this.keepClearOfBodies(cameFrom, solids);
        return;
      }
    }
    if (!bridgeHere) {
      if (!solids) return;
      const step = solids.step(cameFrom.x, cameFrom.z, p.x, p.z, 0.35);
      p.x = step.x;
      p.z = step.z;
      this.keepClearOfBodies(cameFrom, solids);
      return;
    }
    const inFlight = (x: number, z: number) => inLine(x) && z >= fb.bottom + 1.2 && z <= fb.top;
    const fromItsFoot = inLine(cameFrom.x) && cameFrom.z >= fb.bottom - 0.4 && cameFrom.z <= fb.top;
    // The foot of the stairs is the way on. Anywhere else, the flight is a block of concrete to walk round.
    if (inFlight(p.x, p.z) && !fromItsFoot) {
      p.x = cameFrom.x;
      p.z = cameFrom.z;
      return;
    }
    // On a flight the stairs' own rule governs. Everywhere else, buildings and walls are solid.
    if (onFlight) return;
    if (solids) {
      const step = solids.step(cameFrom.x, cameFrom.z, p.x, p.z, 0.35);
      p.x = step.x;
      p.z = step.z;
    }
    if (solids) this.keepClearOfBodies(cameFrom, solids);
    // Nobody walks on the lagoon or the sea: the step onto open water is not taken
    if (this.pavements?.() && onWater(p.x, p.z) && !onWater(cameFrom.x, cameFrom.z)) {
      // (along the edge of a boardwalk they carry on, on the boards)
      if (!onWater(p.x, cameFrom.z)) p.z = cameFrom.z;
      else {
        if (onWater(cameFrom.x, p.z)) p.z = cameFrom.z;
        p.x = cameFrom.x;
      }
    }
  }

  /** Is the straight line from where the walker stands to this point clear of everything solid, for a walker's width? */
  private clearLineTo(to: { x: number; z: number }): boolean {
    const solids = this.solids?.();
    if (!solids) return true;
    const p = this.mesh.position;
    // Only the stretch just ahead matters: further on, the way-finder has already checked the line
    const length = Math.hypot(to.x - p.x, to.z - p.z);
    const reach = Math.min(length, 2.5);
    for (let d = 0.15; d <= reach; d += 0.15) {
      const t = d / length;
      if (solids.at(p.x + (to.x - p.x) * t, p.z + (to.z - p.z) * t, 0.4)) return false;
    }
    return true;
  }

  /**
   * A parked car across the way: the walk goes round its corners, on whichever side is shorter
   * and clear of walls, then on to where it was going.
   */
  private walkRoundParkedCars(): void {
    const target = this.targetPosition;
    // Already on the way round one: no second way round until that one is walked
    if (!target || this.detourPoints.has(target)) return;
    const p = this.mesh.position;
    const solids = this.solids?.();
    /** The whole way, corner to corner, clear of walls and anything that juts out */
    const clear = (points: Array<{ x: number; z: number }>, on: THREE.Vector3) => {
      let from = { x: p.x, z: p.z };
      for (const to of [...points, { x: on.x, z: on.z }]) {
        const length = Math.hypot(to.x - from.x, to.z - from.z);
        for (let d = 0.3; d < length; d += 0.3) {
          const t = d / length;
          if (solids?.at(from.x + (to.x - from.x) * t, from.z + (to.z - from.z) * t, 0.25)) return false;
        }
        from = to;
      }
      return true;
    };
    for (const car of Bodies.carsNear(p.x, p.z, 7)) {
      if (!car.parked) continue;
      // A point on the way that is right against this car is passed by: on to the one after it
      const c = Math.cos(car.yaw);
      const sn = Math.sin(car.yaw);
      const against = (x: number, z: number) => Math.abs((x - car.x) * c - (z - car.z) * sn) < car.halfWidth + 0.5 && Math.abs((x - car.x) * sn + (z - car.z) * c) < car.halfLength + 0.5;
      if (against(target.x, target.z) && this.way.length > 0) {
        this.targetPosition = this.way.shift()!;
        return;
      }
      // On to the furthest of the next few points that lies clear beyond it: back to one beside it, and the walk turns round it for ever
      let way: Array<{ x: number; z: number }> | undefined;
      let on = target;
      for (let k = Math.min(5, this.way.length); k >= 0 && !way; k--) {
        const to = k ? this.way[k - 1] : target;
        if (k && Math.hypot(to.x - car.x, to.z - car.z) > 9) continue;
        way = waysRoundCar(p.x, p.z, to.x, to.z, car, 0.6).find((points) => clear(points, to));
        if (!way) continue;
        on = to;
        this.way.splice(0, k);
      }
      if (!way) continue;
      this.way.unshift(on.clone());
      for (let i = way.length - 1; i >= 1; i--) {
        const corner = new THREE.Vector3(way[i].x, target.y, way[i].z);
        this.detourPoints.add(corner);
        this.way.unshift(corner);
      }
      this.targetPosition = new THREE.Vector3(way[0].x, target.y, way[0].z);
      this.detourPoints.add(this.targetPosition);
      this.nearest = Infinity;
      this.sinceNearer = 0;
      return;
    }
  }

  /** Corners of a way round a parked car that the walk is on */
  private detourPoints = new WeakSet<THREE.Vector3>();

  /**
   * People and vehicles take up room: the player is moved out of anyone or anything they walk
   * into, round the side, and if that would put them in a wall they stay where they were.
   */
  /** A step the city does not allow on foot (onto an expressway away from its crossings): set by the game */
  public mayNotStep: ((fromX: number, fromZ: number, toX: number, toZ: number) => boolean) | null = null;

  private keepClearOfBodies(cameFrom: THREE.Vector3, solids: Solids): void {
    const p = this.mesh.position;
    if (this.mayNotStep?.(cameFrom.x, cameFrom.z, p.x, p.z)) {
      p.x = cameFrom.x;
      p.z = cameFrom.z;
      return;
    }
    const radius = 0.3;
    for (let pass = 0; pass < 2; pass++) {
      let moved = false;
      for (const car of Bodies.carsNear(p.x, p.z, 7)) {
        const out = outOfCar(p.x, p.z, radius, car);
        if (out) {
          p.x = out.x;
          p.z = out.z;
          moved = true;
        }
      }
      for (const person of Bodies.peopleNear(p.x, p.z, 1.5)) {
        const out = outOfPerson(p.x, p.z, radius, person);
        if (out) {
          p.x = out.x;
          p.z = out.z;
          moved = true;
        }
      }
      if (!moved) break;
    }
    if (solids.at(p.x, p.z, 0.3) && !solids.at(cameFrom.x, cameFrom.z, 0.3)) {
      p.x = cameFrom.x;
      p.z = cameFrom.z;
    }
  }

  public stopMoving(): void {
    this.way = [];
    this.goal = null;
    this.arrived = null;
    this.targetPosition = null;
    this.isMoving = false;
    this.currentEmote = 'idle';
  }

  /** Work clothes worn over the chosen look while on a shift (null: their own clothes) */
  public uniform: Uniform | null = null;

  /** Into the work clothes for a shift, or back into their own */
  public wearUniform(uniform: Uniform | null): void {
    if (this.uniform === uniform) return;
    this.uniform = uniform;
    this.buildHumanMesh();
  }

  public applyCustomization(newConfig: CharacterConfig): void {
    this.config = { ...newConfig };
    CharacterStorage.save(this.config);
    this.buildHumanMesh();
  }

  /**
   * A change of clothes only (styles, outfits, items of the same body): the model already worn is dressed
   * again in place (no reload, the same geometry), and the look is saved. Anything else rebuilds as before.
   */
  public restyle(newConfig: CharacterConfig): void {
    const sameBody = this.skinned && !this.uniform && (newConfig.gender || 'male') === (this.config.gender || 'male');
    this.config = { ...newConfig };
    CharacterStorage.save(this.config);
    if (sameBody && this.skinned) this.skinned.applyAppearance(this.config);
    else this.buildHumanMesh();
  }

  public playEmote(emote: EmoteType, durationSeconds: number = 3.5): void {
    this.currentEmote = emote;
    this.emoteTimer = durationSeconds;
    this.isMoving = false;
    this.playAnimation(emote);
  }

  public stopEmote(): void {
    this.emoteTimer = 0;
    this.isMoving = false;
    this.currentEmote = 'idle';
    this.playAnimation('idle');
  }

  /** Legs and arms walking while something else moves them along (up the stair of a jet); `actor.scripted` is on meanwhile */
  public walkOnTheSpot(delta: number): void {
    this.animTime += delta * 1.1;
    if (this.humanRig) this.humanRig.updateAnimation(this.animTime, 'walk');
    if (this.skinned) {
      this.actor.pose = { legs: 'walk', arms: 'swing' };
      this.skinned.applyPose(this.actor.pose);
    }
  }

  public update(delta: number, keys?: Record<string, boolean>): void {
    // A long frame (a slow phone) is walked in two shorter steps, so movement and collisions stay as smooth
    // as on a fast one. The rest of the game takes the frame in one step (Game.loop).
    if (delta > MAX_MOTION_STEP) {
      const steps = Math.min(2, Math.ceil(delta / MAX_MOTION_STEP));
      for (let i = 0; i < steps; i++) this.updateBody(delta / steps, keys);
    } else {
      this.updateBody(delta, keys);
    }
    // Something in the hands (a shop basket) stays held while walking about freely.
    // Procedural rig always gets the carry pose (tests and fallback). Skinned GLB uses the
    // carry/push clip so arms are not left in a free walk when a basket is held.
    if (!this.actor.scripted && this.actor.carried) {
      if (this.humanRig) holdCarriedItem(this.humanRig);
      if (this.skinned) {
        this.actor.pose = {
          legs: this.isMoving ? 'walk' : 'stand',
          arms: 'carry',
        };
        this.skinned.applyPose(this.actor.pose);
      }
    }
  }

  private updateBody(delta: number, keys?: Record<string, boolean>): void {
    // Tick GLB skeletal animation mixer if present
    if (this.mixer) {
      this.mixer.update(delta);
    }

    // A scripted interaction is moving and animating the player: input waits until it ends
    if (this.actor.scripted) {
      this.way = [];
      this.arrived = null;
      this.targetPosition = null;
      this.isMoving = false;
      this.isSprinting = false;
      return;
    }

    if (this.isDriving && this.currentVehicle) {
      this.mesh.position.copy(this.currentVehicle.mesh.position);
      this.mesh.rotation.y = this.currentVehicle.mesh.rotation.y;
      return;
    }

    // 0. Sprint state via Shift key (depleted if energy < 5)
    const backend = BackendService.getInstance();
    const stats = backend.getData().stats;
    const isShift = keys && (keys['shift'] || keys['shiftleft'] || keys['shiftright']);
    this.isSprinting = !!isShift && stats.energy >= 5;
    const indoors = this.cameraManager?.mode === 'interior';
    let currentBaseSpeed = indoors ? (this.isSprinting ? this.indoorRunSpeed : this.indoorWalkSpeed) : this.isSprinting ? this.sprintSpeed : this.walkSpeed;
    // Walks the game leads (to a bed, out of a door) keep the same pace
    this.actor.speed = indoors ? this.indoorWalkSpeed : 3.4;
    if (stats.hunger <= 0) {
      currentBaseSpeed *= 0.72; // Starvation fatigue
    }
    this.speed = currentBaseSpeed;

    // 1. Keyboard Walking & Running Controls (WASD / Arrow Keys)
    const hasMoveKey =
      keys &&
      (keys['w'] ||
        keys['s'] ||
        keys['a'] ||
        keys['d'] ||
        keys['arrowup'] ||
        keys['arrowdown'] ||
        keys['arrowleft'] ||
        keys['arrowright']);

    if (hasMoveKey && !this.isDriving) {
      this.way = [];
      this.arrived = null;
      this.targetPosition = null;
      let moveX = 0;
      let moveZ = 0;
      if (keys['w'] || keys['arrowup']) moveZ -= 1;
      if (keys['s'] || keys['arrowdown']) moveZ += 1;
      if (keys['a'] || keys['arrowleft']) moveX -= 1;
      if (keys['d'] || keys['arrowright']) moveX += 1;

      if (moveX !== 0 || moveZ !== 0) {
        let moveDir: THREE.Vector3;
        if (this.cameraManager) {
          const yaw = this.cameraManager.getActiveYaw();
          const forward = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
          const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
          moveDir = new THREE.Vector3()
            .addScaledVector(right, moveX)
            .addScaledVector(forward, -moveZ)
            .normalize();
        } else {
          moveDir = new THREE.Vector3(moveX, 0, moveZ).normalize();
        }

        const targetAngle = Math.atan2(moveDir.x, moveDir.z);
        const diffAngle = Math.atan2(Math.sin(targetAngle - this.mesh.rotation.y), Math.cos(targetAngle - this.mesh.rotation.y));
        this.mesh.rotation.y += diffAngle * Math.min(1, delta * 18.0);
        const cameFrom = this.mesh.position.clone();
        const targetVel = moveDir.clone().multiplyScalar(this.speed);
        this.currentVelocity.lerp(targetVel, Math.min(1, delta * 24.0));
        this.mesh.position.addScaledVector(this.currentVelocity, delta);
        this.stayOnTheWay(cameFrom);
        this.isMoving = true;
        const moveAction = this.isSprinting ? 'run' : 'walk';
        this.currentEmote = moveAction as EmoteType;
        this.playAnimation(moveAction);
        SoundEngine.getInstance().playFootstep(this.isSprinting);

        // Physically traverse pedestrian bridge, stairs, and terrain elevation
        const targetY = this.calculateWalkableHeight(this.mesh.position.x, this.mesh.position.z);
        this.mesh.position.y = THREE.MathUtils.lerp(this.mesh.position.y, targetY, Math.min(1, delta * 14));

        const currentMoveSpeed = Math.hypot(this.currentVelocity.x, this.currentVelocity.z);
        this.animTime += delta * Math.max(0.65, (currentMoveSpeed / this.walkSpeed) * 1.15);
        if (this.humanRig) {
          this.humanRig.updateAnimation(this.animTime, moveAction);
        }
        return;
      }
    }

    // The keys are let go of: they stop and stand still (no legs stepping on the spot)
    if (!hasMoveKey && this.isMoving && !this.targetPosition) {
      this.isMoving = false;
      this.isSprinting = false;
      this.currentVelocity.set(0, 0, 0);
      this.currentEmote = 'idle';
      this.playAnimation('idle');
    }

    // 2. Moving state (Point and Click)
    if (this.targetPosition && this.isMoving) {
      const currentPos = this.mesh.position;
      // A point on the way is passed, not stopped at: on to the next as soon as this one is underfoot.
      // The corner is only cut (from up to 0.45 m short of it) where the straight line on to the next
      // point is clear: the way was found round a post or a stall's corner, and cutting inside the
      // point brushes it, the walker steps round the wrong side and gives up (seen by Broad Street's
      // scaffold posts). Where it is not clear the point itself is walked to first.
      while (this.way.length > 0) {
        const left = Math.hypot(this.targetPosition.x - currentPos.x, this.targetPosition.z - currentPos.z);
        if (left > 0.45) break;
        if (left > 0.16 && !this.onBridge && !this.clearLineTo(this.way[0])) break;
        this.targetPosition = this.way.shift()!;
        this.nearest = Infinity;
        this.sinceNearer = 0;
      }
      const direction = new THREE.Vector3().subVectors(this.targetPosition, currentPos);
      direction.y = 0;
      const distance = direction.length();

      const arriveTolerance = 0.15;
      if (distance <= arriveTolerance) {
        const from = this.mesh.position.clone();
        this.mesh.position.x = this.targetPosition.x;
        this.mesh.position.z = this.targetPosition.z;
        // The last little step is a step like any other: not into someone standing on the spot
        if (!this.onBridge) this.stayOnTheWay(from);
        this.endWalk();
      } else {
        // Rotate smoothly
        const targetAngle = Math.atan2(direction.x, direction.z);
        const diffAngle = Math.atan2(Math.sin(targetAngle - this.mesh.rotation.y), Math.cos(targetAngle - this.mesh.rotation.y));
        this.mesh.rotation.y += diffAngle * Math.min(1, delta * 12.0);

        // Move forward
        direction.normalize();
        const moveDist = Math.min(distance, this.speed * delta);
        // A frame in which no time has passed is not a step that failed
        if (moveDist < 1e-5) return;
        const cameFrom = this.mesh.position.clone();
        const tryStep = (turn: number): boolean => {
          const cos = Math.cos(turn);
          const sin = Math.sin(turn);
          this.mesh.position.set(cameFrom.x + (direction.x * cos + direction.z * sin) * moveDist, cameFrom.y, cameFrom.z + (-direction.x * sin + direction.z * cos) * moveDist);
          this.stayOnTheWay(cameFrom);
          return Math.hypot(this.mesh.position.x - cameFrom.x, this.mesh.position.z - cameFrom.z) > moveDist * 0.5;
        };
        // Straight for it; or, for a moment after meeting something, on round the side they turned to
        if (this.roundIt) {
          this.roundIt.left -= delta;
          if (this.roundIt.left <= 0) this.roundIt = null;
        }
        if (!this.onBridge) this.walkRoundParkedCars();
        let stepped = tryStep(this.roundIt?.turn ?? 0);
        if (!stepped && !this.onBridge) {
          // Something is in the way: step round it, to whichever side is open, as a person does
          const first = this.roundIt ? Math.sign(this.roundIt.turn) || 1 : 1;
          for (const turn of [0.9 * first, -0.9 * first, 1.5 * first, -1.5 * first]) {
            if (tryStep(turn)) {
              this.roundIt = { turn, left: 0.45 };
              stepped = true;
              break;
            }
          }
        }
        // Getting no nearer (a rail, or walls on every side): there is no walking on to that point from here
        const leftToGo = Math.hypot(this.targetPosition.x - this.mesh.position.x, this.targetPosition.z - this.mesh.position.z);
        if (leftToGo < this.nearest - 0.05) {
          this.nearest = leftToGo;
          this.sinceNearer = 0;
        } else {
          this.sinceNearer += delta;
        }
        // Someone or a car crossing in front: wait a moment for the way to clear before giving up
        if (!stepped && !this.onBridge) {
          this.mesh.position.x = cameFrom.x;
          this.mesh.position.z = cameFrom.z;
          this.blockedFor += delta;
          this.sinceNearer = 0;
          // Traffic going past in front: wait at the kerb for a gap, as anyone crossing does; anything else, a moment
          const waitFor = this.inTheWay(cameFrom, direction).car ? 12 : 1.5;
          if (this.blockedFor < waitFor) {
            this.playAnimation('idle');
            return;
          }
        } else if (stepped) {
          this.blockedFor = 0;
        }
        if (!stepped || this.sinceNearer > (this.onBridge ? 0.3 : 2.5)) {
          this.mesh.position.x = stepped ? this.mesh.position.x : cameFrom.x;
          this.mesh.position.z = stepped ? this.mesh.position.z : cameFrom.z;
          this.blockedFor = 0;
          // Held up by traffic going past or someone standing in the way: a moment, and on again.
          // Against a wall, with nobody about, the walk ends as before.
          // Only what is in front counts: traffic in the next lane or people walking past behind are not in the way
          const way = this.inTheWay(cameFrom, direction);
          const busy = way.car || way.person;
          if (busy && !this.onBridge && this.tries < 3) {
            this.tries += 1;
            this.sinceNearer = 0;
            this.nearest = Infinity;
            this.roundIt = null;
            this.playAnimation('idle');
            return;
          }
          // Brought up short with the place still a way off (a corner clipped, pushed aside into a
          // dead end): the way is found again from where they stand, twice at most, before giving up
          if (this.goal && this.replans < 2 && !this.onBridge && Math.hypot(this.goal.x - this.mesh.position.x, this.goal.z - this.mesh.position.z) > 3) {
            const again = this.replans + 1;
            // (The tries already spent count: a walk into a wall does not get its patience back each time)
            const tried = this.tries;
            this.setDestination(this.goal.clone(), this.arrived ?? undefined);
            this.replans = again;
            this.tries = tried;
            return;
          }
          this.endWalk();
          return;
        }
        this.playAnimation('walk');
        SoundEngine.getInstance().playFootstep(false);

        // Physically traverse pedestrian bridge, stairs, and terrain elevation
        const targetY = this.calculateWalkableHeight(this.mesh.position.x, this.mesh.position.z);
        this.mesh.position.y = THREE.MathUtils.lerp(this.mesh.position.y, targetY, Math.min(1, delta * 14));

        this.animTime += delta;
        if (this.humanRig) {
          this.humanRig.updateAnimation(this.animTime, 'walk');
        }
        return;
      }
    }

    // 3. Emote Timer handling
    if (this.emoteTimer > 0) {
      this.emoteTimer -= delta;
      if (this.emoteTimer <= 0) {
        this.currentEmote = 'idle';
        this.playAnimation('idle');
      }
    }

    // 4. Emotes / Idle Animations
    this.animTime += delta;
    if (!this.isMoving && !this.isDriving) {
      const targetY = this.calculateWalkableHeight(this.mesh.position.x, this.mesh.position.z);
      this.mesh.position.y = THREE.MathUtils.lerp(this.mesh.position.y, targetY, Math.min(1, delta * 14));
    }

    if (this.humanRig) {
      if (this.currentEmote === 'salute') {
        this.humanRig.rightArm.rotation.x = -Math.PI / 2.2;
        this.humanRig.rightArm.rotation.z = -Math.PI / 6;
      } else if (this.currentEmote === 'zanku' || this.currentEmote === 'groove' || this.currentEmote === 'dance') {
        this.humanRig.updateAnimation(this.animTime, 'dance');
      } else if (this.currentEmote === 'talk') {
        this.humanRig.updateAnimation(this.animTime, 'talk');
      } else if (this.currentEmote === 'phone_call') {
        this.humanRig.updateAnimation(this.animTime, 'phone_call');
      } else {
        // Natural idle breathing
        this.humanRig.updateAnimation(this.animTime, 'idle');
      }
    }
  }

  public setDriving(driving: boolean, vehicle: any = null): void {
    this.isDriving = driving;
    this.currentVehicle = vehicle;
    this.mesh.visible = !driving;
  }

  /**
   * Calculates the walkable ground surface height for physical verticality.
   * Enables physically traversing the overhead pedestrian bridge at z = 28.0m:
   * Walking up the concrete stairs from z = 14.2m to 26.5m, walking across the
   * overhead deck 5.4m above traffic, and walking down the stairs on the other side.
   */
  /** Up on the footbridge (having climbed its stairs), as against walking along the street underneath it */
  public onBridge = false;
  /** What cannot be walked through where the player is now: the buildings and walls of the city. Nothing indoors. */
  public solids: (() => Solids | null) | null = null;
  /** The way on foot between two points in the city the player is in, round what stands in between. Null indoors. */
  public wayfinder: ((fromX: number, fromZ: number, toX: number, toZ: number) => Way | null) | null = null;
  /** Is the footbridge in the city the player is in? (It is in Lagos.) */
  public footbridge: (() => boolean) | null = null;
  /** Out in the Lagos streets (not in another city, not indoors): where the raised pavements are */
  public pavements: (() => boolean) | null = null;
  /** Active pedestrian positions for collision avoidance */
  /** A walk by a found way: the points still to pass after the one being walked to, and where it all ends */
  private way: THREE.Vector3[] = [];
  public goal: THREE.Vector3 | null = null;
  private arrived: (() => void) | null = null;
  /** Walking to a clicked point: the nearest they have got to it, and how long since they got any nearer */
  private nearest = Infinity;
  private sinceNearer = 0;
  /** How long the next step has been blocked by something in the way */
  private blockedFor = 0;

  /**
   * What is in the way of a step from `from` along `dir` (a unit vector): a moving vehicle in front
   * (within 3 m of the step, its body allowed for), or someone standing in front (within 1.6 m).
   * Things beside or behind the player, and traffic going by in its own lane, are not in the way.
   */
  private inTheWay(from: THREE.Vector3, dir: THREE.Vector3): { car: boolean; person: boolean } {
    let car = false;
    let person = false;
    for (const c of Bodies.carsNear(from.x, from.z, 7)) {
      if (c.parked) continue;
      const dx = c.x - from.x;
      const dz = c.z - from.z;
      const ahead = dx * dir.x + dz * dir.z;
      const side = Math.abs(dx * dir.z - dz * dir.x);
      const reach = Math.max(c.halfWidth, c.halfLength);
      if (ahead > -reach && ahead < 3 + reach && side < reach + 0.5) car = true;
    }
    // (Someone drawn where a wall is, as the street crowd can be against a shopfront, is not in the way: the wall is)
    const solids = this.solids?.();
    for (const o of Bodies.peopleNear(from.x, from.z, 2)) {
      if (solids?.at(o.x, o.z, 0)) continue;
      const dx = o.x - from.x;
      const dz = o.z - from.z;
      const ahead = dx * dir.x + dz * dir.z;
      const side = Math.abs(dx * dir.z - dz * dir.x);
      if (ahead > 0 && ahead < 1.6 && side < o.r + 0.6) person = true;
    }
    return { car, person };
  }
  /** Times this walk has stopped for traffic or people and gone on again */
  private tries = 0;
  /** How many times this walk has had its way found again after being brought up short */
  private replans = 0;
  /** Stepping round something in the way: which way they turned, and for how much longer */
  private roundIt: { turn: number; left: number } | null = null;

  /**
   * How high the ground is under a point, for someone walking there: the street, a stair of
   * the footbridge, or its deck. The deck is only underfoot for someone who came up the stairs;
   * anyone else at the same spot is on the road below it.
   */
  public calculateWalkableHeight(x: number, z: number): number {
    const fb = bridgeNear(z);
    if (this.isDriving) return 0;
    if (this.footbridge && !this.footbridge()) {
      this.onBridge = false;
      return 0;
    }
    const onStairs = Math.abs(Math.abs(x) - fb.shape.stairX) <= fb.shape.stairHalfWidth + 0.15 && z >= fb.bottom && z <= fb.top;
    if (onStairs) {
      const height = ((z - fb.bottom) / (fb.top - fb.bottom)) * fb.shape.top;
      // Half-way up they are on the bridge; back near the bottom they are on the street again
      if (height > fb.shape.top * 0.5) this.onBridge = true;
      else if (height < 0.9) this.onBridge = false;
      return Math.max(height, this.pavements?.() ? groundAt(x, z) : 0);
    }
    const overDeck = Math.abs(x) <= fb.shape.halfSpan && Math.abs(z - fb.z) <= fb.shape.halfWidth;
    if (overDeck && this.onBridge) return fb.shape.top;
    if (!overDeck) this.onBridge = false;

    // National Stadium Surulere stands elevation (5 tiers rising from 0.8m to 4.0m)
    const stadY = this.stadiumHeight(x, z);
    if (stadY !== null) return stadY;

    // Up on raised ground (a pavement 20-28 cm above the road, a forecourt): feet on top of it, not inside it
    if (this.pavements?.()) return groundAt(x, z);

    // Broad Street ground level (0.0m)
    return 0;
  }

  /**
   * How high above the ground someone is inside the National Stadium stands
   */
  public stadiumHeight(x: number, z: number): number | null {
    if (this.footbridge && !this.footbridge()) return null;

    const { x: sx, z: sz } = STADIUM_AT;
    const dx = x - sx;
    const dz = z - sz;
    const absX = Math.abs(dx);
    const absZ = Math.abs(dz);

    const OUTER_X = 27.5;
    const OUTER_Z = 21.5;
    // Outside the stadium boundary
    if (absX > OUTER_X || absZ > OUTER_Z) return null;

    // Gate A entrance corridor through East stand at ground level
    const STAND_X = 21.5;
    const STAND_Z = 15.5;
    if (dx >= STAND_X && dz >= -13 && dz <= -7) {
      return 0;
    }

    // Inside pitch and running track at ground level
    if (absX < STAND_X && absZ < STAND_Z) {
      return 0;
    }

    // Inside the stepped seating stands
    const distX = Math.max(0, absX - STAND_X);
    const distZ = Math.max(0, absZ - STAND_Z);
    const dist = Math.max(distX, distZ);

    const TIER_DEPTH = 1.1;
    const TIER_RISE = 0.8;
    const tier = THREE.MathUtils.clamp(Math.floor(dist / TIER_DEPTH), 0, 4);
    return (tier + 1) * TIER_RISE;
  }

  /**
   * The footbridge has rails. Someone up on it stays on the deck and the stairs: they cannot
   * step off the side into the air. Call after moving.
   */
  private keepOnBridge(): void {
    const fb = bridgeNear(this.mesh.position.z);
    if (!this.onBridge) return;
    const p = this.mesh.position;
    const southRail = fb.z - fb.shape.halfWidth + 0.2;
    if (p.z < southRail) {
      // South of the deck there are only the two flights of stairs
      const side = p.x < 0 ? -1 : 1;
      const overFlight = Math.abs(Math.abs(p.x) - fb.shape.stairX) <= fb.shape.stairHalfWidth + 0.35;
      if (!overFlight) {
        // The rail along the deck holds
        p.z = southRail;
        p.x = THREE.MathUtils.clamp(p.x, -fb.shape.halfSpan + 0.2, fb.shape.halfSpan - 0.2);
      } else if (p.z >= fb.bottom) {
        // On a flight: its handrails keep them on it
        p.x = THREE.MathUtils.clamp(p.x, side * fb.shape.stairX - fb.shape.stairHalfWidth + 0.1, side * fb.shape.stairX + fb.shape.stairHalfWidth - 0.1);
      }
      return;
    }
    p.z = Math.min(p.z, fb.z + fb.shape.halfWidth - 0.2);
    p.x = THREE.MathUtils.clamp(p.x, -fb.shape.halfSpan + 0.2, fb.shape.halfSpan - 0.2);
  }
}
