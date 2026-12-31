import * as THREE from 'three';
import type { CharacterConfig } from '../../player/CharacterCustomization';
import { type SkinnedCharacterHandle } from '../../graphics/people/SkinnedCharacter';
import { loadSelf } from '../../graphics/people/real/RealPerson';
import { flattenFoot, layHand, reachTwoBone, type TwoBone } from '../../transit/RideDriver';

/** Where a rider is on a bike or in a keke, in its own space (it faces +z) */
export interface RiderPlace {
  /** The hips */
  hips: { y: number; z: number };
  /** How far they lean forward, radians */
  lean: number;
  grip: { x: number; y: number; z: number };
  foot: { x: number; y: number; z: number };
}

export const RIDER_PLACES: Record<string, RiderPlace> = {
  okada: { hips: { y: 0.86, z: -0.29 }, lean: 0.36, grip: { x: 0.36, y: 1.13, z: 0.24 }, foot: { x: 0.24, y: 0.34, z: -0.06 } },
  superbike: { hips: { y: 0.94, z: -0.34 }, lean: 0.72, grip: { x: 0.3, y: 0.9, z: 0.38 }, foot: { x: 0.2, y: 0.37, z: -0.24 } },
  keke: { hips: { y: 0.74, z: 0.1 }, lean: 0.06, grip: { x: 0.26, y: 0.93, z: 0.46 }, foot: { x: 0.17, y: 0.345, z: 0.4 } },
};

const SCALE = 0.9;
/** From the ankle bone down to the sole */
const SOLE = 0.1;
/** From the wrist to the middle of the palm */
const PALM = 0.07;
const a = new THREE.Vector3();
const target = new THREE.Vector3();
const pole = new THREE.Vector3();
const facing = new THREE.Quaternion();

/**
 * The player at the handlebars of a bike or a keke: their own body in their own clothes, hands on
 * the grips and feet on the pegs. One body, moved to whatever they ride.
 */
export class BikeRider {
  private handle: SkinnedCharacterHandle | null = null;
  private gender: string | null = null;
  private readonly holder = new THREE.Group();
  private bike: THREE.Object3D | null = null;
  private place: RiderPlace | null = null;
  private limbs: Array<TwoBone & { arm: boolean }> = [];
  private ready = false;

  constructor() {
    this.holder.name = 'bike rider';
    this.holder.userData.notBody = true;
  }

  public seat(bike: THREE.Object3D, kind: string, config: CharacterConfig): void {
    const place = RIDER_PLACES[kind];
    if (!place) return;
    this.bike = bike;
    this.place = place;
    const gender = config.gender === 'female' ? 'female' : 'male';
    if (this.handle && this.gender === gender) {
      this.attach(config);
      return;
    }
    if (this.handle) {
      this.holder.remove(this.handle.root);
      this.handle.dispose();
      this.handle = null;
    }
    this.gender = gender;
    void loadSelf(gender, config).then((handle) => {
      if (!handle) return;
      if (this.bike !== bike || this.handle) {
        handle.dispose();
        return;
      }
      this.handle = handle;
      this.holder.add(handle.root);
      const bone = (name: string) => handle.root.getObjectByName(name) as THREE.Bone | undefined;
      this.limbs = [];
      for (const key of ['l', 'r']) {
        for (const [upper, lower, end, arm] of [['thigh', 'calf', 'foot', false], ['upperarm', 'lowerarm', 'hand', true]] as Array<[string, string, string, boolean]>) {
          const u = bone(`${upper}_${key}`);
          const l = bone(`${lower}_${key}`);
          const e = bone(`${end}_${key}`);
          if (u && l && e) this.limbs.push({ upper: u, lower: l, end: e, upperRest: new THREE.Quaternion(), lowerRest: new THREE.Quaternion(), endRest: new THREE.Quaternion(), side: 1, arm });
        }
      }
      this.attach(config);
    }).catch(() => undefined);
  }

  public clear(): void {
    this.bike = null;
    this.ready = false;
    this.holder.removeFromParent();
  }

  public set shown(on: boolean) {
    this.holder.visible = on;
  }

  private attach(config: CharacterConfig): void {
    const { handle, bike, place } = this;
    if (!handle || !bike || !place) return;
    handle.applyAppearance(config);
    const mask = bike.children[0]?.layers.mask ?? 1;
    handle.root.traverse((o) => { o.layers.mask = mask; });
    bike.add(this.holder);
    this.holder.scale.setScalar(SCALE);
    handle.play('sit', 0);
    handle.update(0.25);
    const pelvis = handle.root.getObjectByName('pelvis');
    const shoulder = this.limbs.find((l) => l.arm);
    // Sat where they sit; whoever's arms are too short for the bars from there comes up the seat and leans in till they reach
    for (let up = 0; up < 8; up++) {
      this.holder.position.set(0, 0, 0);
      this.holder.rotation.set(place.lean + up * 0.04, 0, 0);
      bike.updateMatrixWorld(true);
      if (!pelvis) break;
      pelvis.getWorldPosition(a);
      bike.worldToLocal(a);
      this.holder.position.set(-a.x, place.hips.y - a.y, place.hips.z + up * 0.02 - a.z);
      bike.updateMatrixWorld(true);
      if (!shoulder) break;
      const long = shoulder.upper.getWorldPosition(a).distanceTo(shoulder.lower.getWorldPosition(pole)) + pole.distanceTo(shoulder.end.getWorldPosition(target));
      bike.worldToLocal(a);
      if (Math.hypot(Math.abs(a.x) - place.grip.x, a.y - place.grip.y, a.z - place.grip.z) < long * 0.94 + PALM) break;
    }
    for (const limb of this.limbs) {
      limb.upperRest.copy(limb.upper.quaternion);
      limb.lowerRest.copy(limb.lower.quaternion);
      limb.endRest.copy(limb.end.quaternion);
      limb.upper.getWorldPosition(a);
      bike.worldToLocal(a);
      limb.side = a.x >= 0 ? 1 : -1;
    }
    this.ready = true;
    this.pose(0);
  }

  /** Each frame: hands to the bars (which turn with `steer`), feet on the pegs */
  public pose(steer: number): void {
    const { bike, place } = this;
    if (!this.ready || !bike || !place) return;
    for (const limb of this.limbs) {
      limb.upper.quaternion.copy(limb.upperRest);
      limb.lower.quaternion.copy(limb.lowerRest);
      limb.end.quaternion.copy(limb.endRest);
    }
    bike.updateMatrixWorld(true);
    bike.getWorldQuaternion(facing);
    for (const limb of this.limbs) {
      if (limb.arm) {
        // The bars turn about their stem, a little ahead of the grips
        const stem = place.grip.z + 0.12;
        const dx = limb.side * place.grip.x;
        const dz = -0.12;
        target.set(dx * Math.cos(steer) + dz * Math.sin(steer), place.grip.y, stem - dx * Math.sin(steer) + dz * Math.cos(steer));
        bike.localToWorld(target);
        pole.set(limb.side * 0.8, -0.8, -0.2).applyQuaternion(facing);
        reachTwoBone(limb, target, pole, PALM);
        layHand(limb.end, bike);
      } else {
        target.set(limb.side * place.foot.x, place.foot.y + SOLE, place.foot.z);
        bike.localToWorld(target);
        pole.set(limb.side * 0.35, 0.7, 1).applyQuaternion(facing);
        reachTwoBone(limb, target, pole, 0);
        flattenFoot(limb.end, bike);
      }
    }
  }
}
