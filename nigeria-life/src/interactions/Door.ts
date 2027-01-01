import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** Anything that opens to let a character through: a hinged door, a sliding gate. */
export interface Doorway {
  open(): void;
  close(): void;
  /** Jump straight to open or closed, for when nobody is watching it move. */
  set(open: boolean): void;
  readonly isOpen: boolean;
  readonly isClosed: boolean;
  /** 0 = shut, 1 = fully open */
  readonly openAmount: number;
  update(delta: number): void;
}

export interface HingedDoorOptions {
  width: number;
  height: number;
  material: THREE.Material;
  /** Angle the leaf turns to when open; the sign picks which way it swings. */
  swing?: number;
  thickness?: number;
  /** Rails, stiles and raised panels, and a lever to open it by */
  panelled?: boolean;
}

/** A lever on its plate, on both faces of a leaf */
function lever(t: number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [new THREE.BoxGeometry(0.045, 0.2, t + 0.012)];
  for (const s of [-1, 1]) parts.push(new THREE.CylinderGeometry(0.01, 0.01, 0.05, 8).rotateX(Math.PI / 2).translate(0, 0.03, s * (t / 2 + 0.03)), new THREE.CylinderGeometry(0.009, 0.011, 0.125, 8).rotateZ(Math.PI / 2).translate(-0.055, 0.03, s * (t / 2 + 0.055)));
  return mergeGeometries(parts)!;
}
/** A wooden leaf with its rails, stiles and four raised panels, both faces; its middle is the leaf's middle */
export function panelledLeaf(width: number, height: number, thickness: number): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [], t = thickness;
  const box = (w: number, h: number, d: number, x: number, y: number) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y - height / 2, 0); parts.push(g); };
  const stile = width * 0.115, rails: Array<[low: number, high: number]> = [[0, 0.24], [height * 0.43, height * 0.43 + 0.16], [height - 0.13, height]];
  box(width, height, t * 0.45, 0, height / 2);
  for (const s of [-1, 1]) box(stile, height, t, s * (width - stile) / 2, height / 2);
  box(stile * 0.9, height, t * 0.98, 0, height / 2);
  for (const [a, b] of rails) box(width - stile * 2, b - a, t * 0.99, 0, (a + b) / 2);
  const wide = (width - stile * 2.9) / 2, mid = (stile * 0.9 + wide) / 2;
  for (const s of [-1, 1]) for (const [a, b] of [[rails[0][1], rails[1][0]], [rails[1][1], rails[2][0]]]) box(wide - 0.09, b - a - 0.09, t * 0.8, s * mid, (a + b) / 2);
  return mergeGeometries(parts)!;
}

/**
 * A door leaf on a hinge. The group's origin is the middle of the doorway at floor level
 * and the door faces local +Z.
 */
export class HingedDoor implements Doorway {
  public readonly group: THREE.Group;
  private readonly pivot: THREE.Group;
  private readonly swing: number;
  private amount = 0;
  private target = 0;

  constructor(options: HingedDoorOptions) {
    this.swing = options.swing ?? -1.75;
    this.group = new THREE.Group();
    this.group.name = 'hinged_door';

    this.pivot = new THREE.Group();
    this.pivot.position.set(-options.width / 2, 0, 0);
    this.group.add(this.pivot);

    const leaf = new THREE.Mesh(
      options.panelled ? panelledLeaf(options.width, options.height, options.thickness ?? 0.07) : new THREE.BoxGeometry(options.width, options.height, options.thickness ?? 0.07),
      options.material
    );
    leaf.position.set(options.width / 2, options.height / 2, 0);
    leaf.castShadow = true;
    this.pivot.add(leaf);

    const handle = new THREE.Mesh(
      options.panelled ? lever(options.thickness ?? 0.07) : new THREE.BoxGeometry(0.06, 0.22, 0.16),
      new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.7, roughness: 0.35 })
    );
    handle.position.set(options.width - 0.14, options.height * 0.46, 0);
    this.pivot.add(handle);
  }

  public open(): void {
    this.target = 1;
  }

  public close(): void {
    this.target = 0;
  }

  /** Jump straight to open or closed, for when nobody is watching the door move. */
  public set(open: boolean): void {
    this.target = open ? 1 : 0;
    this.amount = this.target;
    this.pivot.rotation.y = this.swing * this.amount;
  }

  /** 0 = shut, 1 = fully open */
  public get openAmount(): number {
    return this.amount;
  }

  public get isOpen(): boolean {
    return this.amount > 0.93;
  }

  public get isClosed(): boolean {
    return this.amount < 0.02;
  }

  public update(delta: number): void {
    if (this.amount === this.target) return;
    const step = delta * 2.6;
    this.amount = this.target > this.amount
      ? Math.min(this.target, this.amount + step)
      : Math.max(this.target, this.amount - step);
    // Ease in and out so the leaf does not start or stop abruptly
    const eased = this.amount * this.amount * (3 - 2 * this.amount);
    this.pivot.rotation.y = this.swing * eased;
  }
}

/** A gate that slides sideways along its own Z axis, like a compound's rolling gate. */
export class SlidingGate implements Doorway {
  private readonly mesh: THREE.Object3D;
  private readonly closedZ: number;
  private readonly travel: number;
  private amount = 0;
  private target = 0;

  constructor(mesh: THREE.Object3D, travel: number) {
    this.mesh = mesh;
    this.closedZ = mesh.position.z;
    this.travel = travel;
  }

  public open(): void {
    this.target = 1;
  }

  public close(): void {
    this.target = 0;
  }

  public set(open: boolean): void {
    this.target = open ? 1 : 0;
    this.amount = this.target;
    this.mesh.position.z = this.closedZ + this.travel * this.amount;
  }

  public get openAmount(): number {
    return this.amount;
  }

  public get isOpen(): boolean {
    return this.amount > 0.93;
  }

  public get isClosed(): boolean {
    return this.amount < 0.02;
  }

  public update(delta: number): void {
    if (this.amount === this.target) return;
    const step = delta * 1.4;
    this.amount = this.target > this.amount
      ? Math.min(this.target, this.amount + step)
      : Math.max(this.target, this.amount - step);
    const eased = this.amount * this.amount * (3 - 2 * this.amount);
    this.mesh.position.z = this.closedZ + this.travel * eased;
  }
}
