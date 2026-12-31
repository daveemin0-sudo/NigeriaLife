import * as THREE from 'three';
import { AssetManager } from '../../assets/AssetManager';
import { assetUrl } from '../../assets/assetUrl';
import { applyStreetLook, type SkinnedAnimState, type SkinnedCharacterHandle, type StreetLook } from '../../graphics/people/SkinnedCharacter';
import { loadPerson } from '../../graphics/people/real/RealPerson';
import { reachTwoBone, type TwoBone } from '../../transit/RideDriver';
import { convoyCar, FLASHING } from '../convoy/Convoys';
import { headlightPool, headlightPoolShape } from '../vehicles/CarLights';
import { dressRealCar } from '../vehicles/RealCars';

/**
 * The LASAMBUS van, its stretcher and its crew, as things that move: the back doors swing on their
 * hinges, the wheels roll and steer, the stretcher's legs fold as it goes in over the sill, and the
 * paramedics walk, kneel and put their hands where the work is. What they do and when is in RoadAccidents.
 * (The models: tools/vehicles/ambulance.mjs; whose they are: public/models/vehicles/CREDITS.txt)
 */

/** The van, in its own frame (+z its nose, 0 its middle): its half length, half width, the sill of its back doors, the floor inside */
export const VAN = { half: 3.05, wide: 1.0, sill: -3.0, floor: 0.56, stowed: -0.42 } as const;
const OPEN = 1.86;

/** A soft round glow, one picture for every lamp */
let glowPicture: THREE.CanvasTexture | null = null;
function glow(color: number, opacity: number): THREE.SpriteMaterial {
  if (!glowPicture) {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d')!;
    const grad = g.createRadialGradient(32, 32, 1, 32, 32, 32);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.25, 'rgba(255,255,255,0.5)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
    glowPicture = new THREE.CanvasTexture(c);
  }
  return new THREE.SpriteMaterial({ map: glowPicture, color, opacity, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
}
let looks: { head: THREE.SpriteMaterial; tail: THREE.SpriteMaterial; red: THREE.SpriteMaterial; blue: THREE.SpriteMaterial } | null = null;

/** What shines on an ambulance or a police car: the lamps on its roof, turn about, and after dark its headlights, their light on the road, and its tail lamps */
export class Lamps {
  private readonly after = new THREE.Group();
  private readonly roof: THREE.Sprite[] = [];

  constructor(car: THREE.Object3D, at: { half: number; side: number; head: number; tail: number; roof: number; roofZ: number; roofSide: number }) {
    looks ??= { head: glow(0xfff0cf, 0.95), tail: glow(0xff2a1c, 0.7), red: glow(0xff3030, 0.9), blue: glow(0x3f7bff, 0.95) };
    const put = (look: THREE.SpriteMaterial, x: number, y: number, z: number, size: number, to: THREE.Object3D): THREE.Sprite => {
      const s = new THREE.Sprite(look);
      s.position.set(x, y, z);
      s.scale.setScalar(size);
      to.add(s);
      return s;
    };
    for (const side of [-1, 1]) {
      put(looks.head, side * at.side, at.head, at.half + 0.06, 0.62, this.after);
      put(looks.tail, side * (at.side + 0.1), at.tail, -at.half - 0.06, 0.42, this.after);
      this.roof.push(put(side < 0 ? looks.red : looks.blue, side * at.roofSide, at.roof, at.roofZ, 1.1, car));
    }
    const pool = new THREE.Mesh(headlightPoolShape(), headlightPool());
    pool.position.set(0, 0.035, at.half);
    pool.scale.set(5, 1, 11);
    this.after.add(pool);
    this.after.visible = false;
    car.add(this.after);
  }

  /** `flash`: the roof lamps are going */
  public show(night: boolean, flash: boolean): void {
    this.after.visible = night;
    // (in step with the lamps themselves)
    const red = FLASHING.red.color.r > FLASHING.blue.color.b;
    for (const [i, s] of this.roof.entries()) {
      s.visible = flash && (i === 0) === red;
      s.scale.setScalar(night ? 1.7 : 0.8);
    }
  }
}

export class Ambulance {
  public readonly group = new THREE.Group();
  public readonly length = VAN.half * 2;
  private readonly doors: Array<{ hinge: THREE.Object3D; side: number }> = [];
  private readonly wheels: Array<{ object: THREE.Object3D; front: boolean }> = [];
  public readonly lamps: Lamps;
  /** How far open the back doors are, 0 to 1 */
  private ajar = 0;

  constructor() {
    this.group.name = 'LASAMBUS van';
    // The convoys' white ambulance stands in for it until its model has come
    const stand = convoyCar('ambulance');
    this.group.add(stand.group);
    this.lamps = new Lamps(this.group, { half: VAN.half, side: 0.66, head: 0.82, tail: 1.0, roof: 2.62, roofZ: 0.52, roofSide: 0.53 });
    void dressRealCar(this.group, [stand.group], 'ambulance', 0xf8fafc).then((real) => {
      if (!real) return;
      this.wheels.push(...real.wheels);
      for (const [name, side] of [['door_l', 1], ['door_r', -1]] as const) {
        const hinge = this.group.getObjectByName(name);
        if (hinge) this.doors.push({ hinge, side });
      }
      // Its own lamps on the roof flash with the convoys'
      for (const [name, look] of [['lamp_l', FLASHING.blue], ['lamp_r', FLASHING.red]] as const) {
        this.group.getObjectByName(name)?.traverse((o) => {
          if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).material = look;
        });
      }
      this.open(this.ajar);
    });
  }

  /** The back doors, 0 shut to 1 wide open */
  public open(u: number): void {
    this.ajar = u;
    for (const { hinge, side } of this.doors) hinge.rotation.y = -side * OPEN * u;
  }

  public get doorsOpen(): number {
    return this.ajar;
  }

  /** Rolled on by this many metres, the front wheels turned by `steer` */
  public roll(metres: number, steer: number): void {
    for (const { object, front } of this.wheels) {
      object.rotation.x += metres / 0.33;
      if (front) object.rotation.y = steer;
    }
  }

  /** A point in the van's own frame, in the street */
  public at(x: number, z: number): { x: number; z: number } {
    const { position: p, rotation: r } = this.group;
    const [c, s] = [Math.cos(r.y), Math.sin(r.y)];
    return { x: p.x + x * c + z * s, z: p.z - x * s + z * c };
  }
}

/** The stretcher (+z its head end, the push bar at the back): how high its deck stands on legs drawn right up (0) or out (1) */
const DECK = 0.77;
const LEG = 0.55;
export class Stretcher {
  public readonly group = new THREE.Group();
  private readonly ends: Array<{ legs: THREE.Object3D; wheels: THREE.Object3D; z: number }> = [];
  private blanket: THREE.Mesh;

  constructor() {
    this.group.name = 'stretcher';
    this.group.rotation.order = 'YXZ';
    this.blanket = makeBlanket();
    this.blanket.visible = false;
    void AssetManager.getInstance().instantiate(assetUrl('models/vehicles/stretcher.glb')).then((scene) => {
      if (!scene) return;
      scene.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.castShadow = true; });
      this.group.add(scene, this.blanket);
      for (const [end, z] of [['f', 0.33], ['r', -0.55]] as const) {
        const [legs, wheels] = [scene.getObjectByName(`legs_${end}`), scene.getObjectByName(`wheels_${end}`)];
        if (legs && wheels) this.ends.push({ legs, wheels, z });
      }
    });
  }

  /** The height of the mattress above the ground it stands on, legs out by `u` */
  public static deckAt(u: number): number {
    return DECK - (1 - u) * LEG;
  }

  /**
   * Set down with its middle at (x, z), heading `yaw`, its legs out by `u`, on ground at `y`. `sill`, if given,
   * says how far a point `z` along it is past the van's back sill (metres): what is in the van stands on its floor.
   */
  public place(x: number, y: number, z: number, yaw: number, u = 1, sill?: (z: number) => number): void {
    let base = y - (1 - u) * LEG;
    if (sill) {
      // Level all the way in: its deck is as high on the van's floor, legs up, as on the road, legs out
      const flat = y + VAN.floor - 0.9 * LEG;
      base += (flat - base) * smooth(THREE.MathUtils.clamp((sill(1) + 0.4) / 0.8, 0, 1));
    }
    this.group.position.set(x, base, z);
    this.group.rotation.y = yaw;
    for (const e of this.ends) {
      const out = sill ? 1 - 0.9 * smooth(THREE.MathUtils.clamp((sill(e.z) + 0.55) / 0.45, 0, 1)) : u;
      e.legs.scale.y = Math.max(0.05, out);
      e.wheels.position.y = (1 - out) * LEG;
    }
  }

  /** How high the mattress is now */
  public get top(): number {
    return this.group.position.y + DECK;
  }

  /** The blanket drawn up over them, 0 folded at their feet to 1 up to the chest */
  public cover(u: number): void {
    this.blanket.visible = u > 0.02;
    this.blanket.scale.set(1, 1, Math.max(0.05, u));
  }

  /** A point on it (x across, z along toward the head, y above the mattress), in the street */
  public at(x: number, y: number, z: number, out = new THREE.Vector3()): THREE.Vector3 {
    const [c, s] = [Math.cos(this.group.rotation.y), Math.sin(this.group.rotation.y)];
    return out.set(this.group.position.x + x * c + z * s, this.top + y, this.group.position.z - x * s + z * c);
  }
}

/** A hospital blanket lying over someone from the feet up: over the legs, tucked at the sides */
function makeBlanket(): THREE.Mesh {
  const [across, along] = [14, 14];
  const LENGTH = 1.18;
  const g = new THREE.PlaneGeometry(1, 1, across, along);
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) * 2;
    const v = p.getY(i) + 0.5;
    // Over the feet, the knees, up to the waist; hanging a little at the edges, creased
    const body = 0.262 + 0.03 * Math.exp(-(((v - 0.05) / 0.09) ** 2)) + 0.02 * Math.exp(-(((v - 0.98) / 0.3) ** 2)) + 0.045 * Math.exp(-(((v - 0.6) / 0.24) ** 2));
    const over = Math.sqrt(Math.max(0, 1 - Math.min(1, Math.abs(u) * 1.02) ** 2.6));
    const crease = 0.008 * Math.sin(v * 31 + u * 4) + 0.007 * Math.sin(u * 13 + v * 9);
    p.setXYZ(i, u * 0.335, body * over + crease * over - (Math.abs(u) > 0.93 ? 0.05 : 0), v * LENGTH);
  }
  g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0x9fc3b0, roughness: 0.95, side: THREE.DoubleSide }));
  mesh.name = 'blanket';
  // From the feet, which lie toward the push bar
  mesh.position.set(0, DECK + 0.01, -0.78);
  mesh.castShadow = true;
  return mesh;
}

export const smooth = (u: number) => u * u * (3 - 2 * u);
export const between = (a: number, b: number, t: number) => THREE.MathUtils.clamp((t - a) / (b - a), 0, 1);
export const turnTo = (from: number, to: number, u: number) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * u;

const goal = new THREE.Vector3();
const palm = new THREE.Vector3();
const elbowsOut = new THREE.Vector3();
const was = new THREE.Quaternion();
const turned = new THREE.Quaternion();

/** The two arms of one of the lifelike people, sent to where the hands are wanted, over whatever the body is doing */
export class Arms {
  private readonly arms: Array<TwoBone & { from: THREE.Quaternion[] }> = [];
  private raised = false;
  private readonly root: THREE.Object3D;

  constructor(root: THREE.Object3D) {
    this.root = root;
    for (const [key, side] of [['l', 1], ['r', -1]] as const) {
      const [upper, lower, end] = [`upperarm_${key}`, `lowerarm_${key}`, `hand_${key}`].map((n) => root.getObjectByName(n) as THREE.Bone);
      if (!upper || !lower || !end) continue;
      const q = () => new THREE.Quaternion();
      this.arms.push({ upper, lower, end, upperRest: q(), lowerRest: q(), endRest: q(), side, from: [q(), q()] });
    }
  }

  private bent: { spine: THREE.Object3D; rest: THREE.Quaternion; by: number } | null = null;
  /** Bent forward from the waist as far as the hands need, where the arms alone do not get there (eased: `delta`) */
  public bend(points: readonly THREE.Vector3[], weight: number, yaw: number, delta: number): void {
    const spine = this.bent?.spine ?? this.root.getObjectByName('spine_01');
    const [a, b] = this.arms;
    if (!spine?.parent || !a || !b) return;
    this.bent ??= { spine, rest: new THREE.Quaternion(), by: 0 };
    this.root.updateWorldMatrix(true, true);
    const arm = a.upper.getWorldPosition(palm).distanceTo(a.lower.getWorldPosition(goal)) + goal.distanceTo(a.end.getWorldPosition(elbowsOut));
    palm.add(b.upper.getWorldPosition(goal)).multiplyScalar(0.5);
    goal.copy(points[0]).add(points[1]).multiplyScalar(0.5);
    const before = (goal.x - palm.x) * Math.sin(yaw) + (goal.z - palm.z) * Math.cos(yaw);
    const need = before > 0 ? THREE.MathUtils.clamp((goal.distanceTo(palm) - arm - 0.03) * 2.4, 0, 0.36) * weight : 0;
    this.bent.by += THREE.MathUtils.clamp(need - this.bent.by, -1.2 * delta, 1.2 * delta);
    if (this.bent.by < 0.005) return;
    this.bent.rest.copy(spine.quaternion);
    this.leaning = true;
    // (about the line through the hips, in the bone's own terms)
    spine.parent.getWorldQuaternion(was);
    turned.setFromAxisAngle(goal.set(Math.cos(yaw), 0, -Math.sin(yaw)), this.bent.by);
    spine.quaternion.premultiply(was).premultiply(turned).premultiply(was.invert());
  }
  private leaning = false;

  /** Before the body's own movement is worked out: the arms as it left them */
  public restore(): void {
    if (this.leaning && this.bent) this.bent.spine.quaternion.copy(this.bent.rest);
    this.leaning = false;
    if (!this.raised) return;
    this.raised = false;
    for (const a of this.arms) {
      a.upper.quaternion.copy(a.upperRest);
      a.lower.quaternion.copy(a.lowerRest);
    }
  }

  /** The hands (left, right) to these points in the street, by `weight`; the elbows out to the sides and `drop` down */
  public reach(points: readonly THREE.Vector3[], weight: number, yaw: number, drop = 0.6): void {
    if (weight <= 0.001) return;
    this.raised = true;
    this.root.updateWorldMatrix(true, true);
    for (const [i, a] of this.arms.entries()) {
      a.upperRest.copy(a.upper.quaternion);
      a.lowerRest.copy(a.lower.quaternion);
      const out = a.side * 0.7;
      elbowsOut.set(out * Math.cos(yaw) - 0.35 * Math.sin(yaw), -drop, -out * Math.sin(yaw) - 0.35 * Math.cos(yaw));
      goal.copy(points[i] ?? points[0]);
      a.upper.getWorldPosition(palm);
      // (the wrist stops short of the place, the palm is on it)
      goal.addScaledVector(palm.sub(goal).normalize(), 0.08);
      reachTwoBone(a, goal, elbowsOut);
      if (weight < 1) {
        a.upper.quaternion.copy(was.copy(a.upperRest).slerp(a.upper.quaternion, weight));
        a.lower.quaternion.copy(was.copy(a.lowerRest).slerp(a.lower.quaternion, weight));
      }
    }
  }
}

/** One of the crew: walks where they are sent, then does what they are there for */
export class Medic {
  public readonly holder = new THREE.Group();
  public handle: SkinnedCharacterHandle | null = null;
  private arms: Arms | null = null;
  private clip: SkinnedAnimState = 'idle';
  private pace = 0;
  private hold = 0;
  private readonly hands = [new THREE.Vector3(), new THREE.Vector3()];

  constructor(look: StreetLook) {
    this.holder.visible = false;
    this.holder.name = 'paramedic';
    void loadPerson(look.gender).then((handle) => {
      if (!handle) return;
      applyStreetLook(handle.root, look);
      handle.root.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.castShadow = true; });
      this.holder.add(handle.root);
      this.arms = new Arms(handle.root);
      this.handle = handle;
    });
  }

  public get x(): number { return this.holder.position.x; }
  public get z(): number { return this.holder.position.z; }

  /** Set here at once, facing `yaw` */
  public stand(x: number, y: number, z: number, yaw: number, clip: SkinnedAnimState, moved = 0): void {
    this.holder.position.set(x, y, z);
    this.holder.rotation.y = yaw;
    this.clip = clip;
    this.pace = moved;
  }

  /** On foot toward a spot at a brisk walk, round anything in `round` (circles); true once there and facing `yaw`, doing `clip` */
  public walk(x: number, y: number, z: number, yaw: number, clip: SkinnedAnimState, delta: number, round: ReadonlyArray<{ x: number; z: number; r: number }> = []): boolean {
    const p = this.holder.position;
    let [dx, dz] = [x - p.x, z - p.z];
    const left = Math.hypot(dx, dz);
    p.y += (y - p.y) * Math.min(1, delta * 8);
    if (left < 0.06) {
      p.set(x, p.y, z);
      this.holder.rotation.y = turnTo(this.holder.rotation.y, yaw, Math.min(1, delta * 7));
      this.clip = clip;
      this.pace = 0;
      return Math.abs(Math.sin((this.holder.rotation.y - yaw) / 2)) < 0.1;
    }
    [dx, dz] = [dx / left, dz / left];
    for (const o of round) {
      // Round it, on the side they are already on
      const [ox, oz] = [o.x - p.x, o.z - p.z];
      const along = ox * dx + oz * dz;
      if (along < 0 || along > left + 0.1 || Math.hypot(x - o.x, z - o.z) < o.r) continue;
      const off = ox * dz - oz * dx;
      if (Math.abs(off) > o.r || Math.hypot(ox, oz) > o.r + 1) continue;
      const push = ((o.r - Math.abs(off)) / o.r) * 1.6 * (off > 0 ? -1 : 1);
      [dx, dz] = [dx + dz * push, dz - dx * push];
      const l = Math.hypot(dx, dz) || 1;
      [dx, dz] = [dx / l, dz / l];
    }
    const speed = Math.min(1.65, 0.5 + left * 2.2);
    const step = Math.min(left, speed * delta);
    p.x += dx * step;
    p.z += dz * step;
    this.holder.rotation.y = turnTo(this.holder.rotation.y, Math.atan2(dx, dz), Math.min(1, delta * 9));
    this.clip = 'walk';
    this.pace = speed;
    return false;
  }

  /** The hands at these two places (their left, their right) */
  public grip(left: THREE.Vector3, right: THREE.Vector3): void {
    this.hands[0].copy(left);
    this.hands[1].copy(right);
    this.hold = 1;
  }

  private grasp = 0;
  /** Acts it out this frame. The hands stay where `grip` put them only while it is asked for each time */
  public act(delta: number, shown: boolean): void {
    this.holder.visible = shown && !!this.handle;
    const handle = this.handle;
    if (!handle) return;
    this.arms?.restore();
    handle.play(this.clip, 0.3);
    if (this.clip === 'walk') handle.pace?.(Math.max(0.4, this.pace));
    handle.update(delta);
    this.grasp += THREE.MathUtils.clamp(this.hold - this.grasp, -3.5 * delta, 3.5 * delta);
    if (shown) this.arms?.bend(this.hands, smooth(this.grasp), this.holder.rotation.y, delta);
    if (shown) this.arms?.reach(this.hands, smooth(this.grasp), this.holder.rotation.y);
    this.hold = 0;
  }
}
