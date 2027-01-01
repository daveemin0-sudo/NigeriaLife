import * as THREE from 'three';
import { loadPerson } from '../graphics/people/real/RealPerson';
import { applyStreetLook, type SkinnedAnimState, type SkinnedCharacterHandle, type StreetLook } from '../graphics/people/SkinnedCharacter';
import { HumanMeshBuilder, type HumanConfig, type HumanRig } from '../graphics/HumanMeshBuilder';

/** Somebody in the story, stood where a scene wants them and doing what it asks */
export interface Cast {
  readonly holder: THREE.Group;
  put(x: number, y: number, z: number, yaw: number, clip?: SkinnedAnimState): void;
  doing(clip: SkinnedAnimState): void;
  /** On foot to a spot at this many metres a second; they stand there after */
  walkTo(x: number, z: number, speed?: number): void;
  readonly arrived: boolean;
  /** Turned to face a point */
  face(x: number, z: number): void;
  update(delta: number): void;
  dispose(): void;
}

const [S, A, B, C, D, E, F, N] = Array.from({ length: 8 }, () => new THREE.Vector3());
const Q = new THREE.Quaternion();
const W = new THREE.Quaternion();

/** A joint turned so that what pointed one way in the world points another */
function swing(joint: THREE.Object3D, from: THREE.Vector3, to: THREE.Vector3): void {
  Q.setFromUnitVectors(from.normalize(), to.normalize());
  joint.getWorldQuaternion(W);
  W.premultiply(Q);
  joint.parent!.getWorldQuaternion(Q).invert();
  joint.quaternion.copy(Q.multiply(W));
}

const turn = (from: number, to: number, k: number) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * k;

abstract class Body implements Cast {
  public readonly holder = new THREE.Group();
  protected clip: SkinnedAnimState = 'idle';
  private after: SkinnedAnimState = 'idle';
  private goal: { x: number; z: number; speed: number } | null = null;
  private yaw = 0;
  protected pace = 0;

  constructor() {
    // Leaning is out over the side of whatever they are on, whichever way they face
    this.holder.rotation.order = 'ZYX';
    // (and somebody hanging off a bus does not make the bus any wider)
    this.holder.userData.notBody = true;
  }

  public put(x: number, y: number, z: number, yaw: number, clip: SkinnedAnimState = 'idle'): void {
    this.holder.position.set(x, y, z);
    this.holder.rotation.y = this.yaw = yaw;
    this.goal = null;
    this.clip = this.after = clip;
  }

  public doing(clip: SkinnedAnimState): void {
    this.after = clip;
    if (!this.goal) this.clip = clip;
  }

  public walkTo(x: number, z: number, speed = 1.5): void {
    this.goal = { x, z, speed };
    this.clip = speed > 4.4 ? 'sprint' : speed > 2.4 ? 'run' : 'walk';
  }

  public get arrived(): boolean {
    return this.goal === null;
  }

  public face(x: number, z: number): void {
    this.yaw = Math.atan2(x - this.holder.position.x, z - this.holder.position.z);
  }

  public update(delta: number): void {
    const p = this.holder.position;
    this.pace = 0;
    if (this.goal) {
      const dx = this.goal.x - p.x;
      const dz = this.goal.z - p.z;
      const left = Math.hypot(dx, dz);
      const step = this.goal.speed * delta;
      this.pace = this.goal.speed;
      if (left <= step + 0.02) {
        p.x = this.goal.x;
        p.z = this.goal.z;
        this.goal = null;
        this.clip = this.after;
      } else {
        p.x += (dx / left) * step;
        p.z += (dz / left) * step;
        this.yaw = Math.atan2(dx, dz);
      }
    }
    this.holder.rotation.y = turn(this.holder.rotation.y, this.yaw, Math.min(1, delta * 7));
    this.act(delta);
  }

  protected abstract act(delta: number): void;

  public dispose(): void {
    this.holder.removeFromParent();
  }
}

/** One of the story's main people: a full character model, faces and clothes and all */
export class Star extends Body {
  private handle: SkinnedCharacterHandle | null = null;
  private gone = false;
  /** Holding on to something: which hand, and where (as seen from what they are riding on) */
  public grip: { side: 'l' | 'r'; at: [number, number, number] } | null = null;
  private arm: { side: string; upper: THREE.Object3D; lower: THREE.Object3D; hand: THREE.Object3D } | null = null;

  constructor(look: StreetLook & { face?: string }) {
    super();
    this.holder.name = 'story person';
    void loadPerson(look.gender).then((handle) => {
      if (!handle || this.gone) return;
      applyStreetLook(handle.root, look, undefined, look.face);
      this.holder.add(handle.root);
      this.handle = handle;
      if (this.carrying) {
        let hand: THREE.Object3D | null = null;
        handle.root.traverse((o) => { if (o.name === 'hand_r') hand = o; });
        (hand as THREE.Object3D | null)?.add(this.carrying);
      }
    }).catch(() => undefined);
  }

  protected act(delta: number): void {
    if (!this.handle || !this.holder.parent) return;
    this.handle.play(this.clip, 0.25);
    if (this.pace) this.handle.pace?.(this.pace);
    this.handle.update(delta);
    if (this.grip) this.hold(this.handle.root, this.grip.side, S.set(...this.grip.at));
  }

  /** Something kept in a hand from the moment they come */
  public carrying: THREE.Object3D | null = null;

  /** The arm bent so that its hand is there, whatever the rest of them is doing */
  private hold(root: THREE.Object3D, side: 'l' | 'r', to: THREE.Vector3): void {
    if (this.arm?.side !== side) {
      const bone = (name: string) => { let b: THREE.Object3D | null = null; root.traverse((o) => { if (o.name === `${name}_${side}`) b = o; }); return b as THREE.Object3D | null; };
      const [upper, lower, hand] = [bone('upperarm'), bone('lowerarm'), bone('hand')];
      if (!upper || !lower || !hand) return;
      this.arm = { side, upper, lower, hand };
    }
    const { upper, lower, hand } = this.arm!;
    this.holder.parent!.localToWorld(to);
    root.updateWorldMatrix(true, true);
    const a = upper.getWorldPosition(A), b = lower.getWorldPosition(B), c = hand.getWorldPosition(C);
    const l1 = a.distanceTo(b), l2 = b.distanceTo(c);
    const reach = D.copy(to).sub(a);
    const d = Math.min(reach.length(), (l1 + l2) * 0.99);
    reach.normalize();
    const along = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
    // The elbow hangs down
    const down = N.set(0, -1, 0).addScaledVector(reach, reach.y).normalize();
    const elbow = E.copy(a).addScaledVector(reach, along).addScaledVector(down, Math.sqrt(Math.max(0, l1 * l1 - along * along)));
    swing(upper, b.sub(a), F.copy(elbow).sub(a));
    upper.updateWorldMatrix(false, true);
    lower.getWorldPosition(B);
    hand.getWorldPosition(C);
    swing(lower, C.sub(B), F.copy(a).addScaledVector(reach, d).sub(B));
    lower.updateWorldMatrix(false, true);
  }

  public override dispose(): void {
    this.gone = true;
    super.dispose();
  }
}

/** A phone, its screen lit */
export function phone(): THREE.Object3D {
  const shape = new THREE.Shape();
  const [w, h, r] = [0.037, 0.078, 0.009];
  shape.moveTo(-w + r, -h);
  shape.lineTo(w - r, -h);
  shape.quadraticCurveTo(w, -h, w, -h + r);
  shape.lineTo(w, h - r);
  shape.quadraticCurveTo(w, h, w - r, h);
  shape.lineTo(-w + r, h);
  shape.quadraticCurveTo(-w, h, -w, h - r);
  shape.lineTo(-w, -h + r);
  shape.quadraticCurveTo(-w, -h, -w + r, -h);
  const body = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.006, bevelEnabled: true, bevelSize: 0.002, bevelThickness: 0.0015, bevelSegments: 2, curveSegments: 5 }), new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.25, metalness: 0.5 }));
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.86, h * 1.9), new THREE.MeshBasicMaterial({ color: 0xbfe3ff }));
  screen.position.z = 0.0085;
  body.add(screen);
  return body;
}

/** Somebody round the edge of a scene: drawn with the street's crowd (light on a weak phone) */
export class Extra extends Body {
  private readonly rig: HumanRig;
  private time = Math.random() * 9;

  constructor(look: Omit<HumanConfig, 'username'>) {
    super();
    this.holder.name = 'story extra';
    this.rig = HumanMeshBuilder.createHuman({ ...look, username: '', lod: 'street' });
    this.rig.nameTag.visible = false;
    this.holder.add(this.rig.group);
  }

  protected act(delta: number): void {
    this.time += delta;
    this.rig.updateAnimation(this.time, this.clip === 'idle' || this.clip === 'listen' ? 'idle' : this.pace ? 'walk' : this.clip === 'dance' ? 'dance' : 'talk');
  }
}
