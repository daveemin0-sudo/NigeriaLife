import * as THREE from 'three';
import { buildJet, specFor, type JetSpec } from '../../world/expressway/PrivateJet';

/** The jet a private flight is flown in: its model, its owner's colour, the name on it */
export interface PrivateJetLook {
  modelId: string;
  paint: number;
  name: string;
}

/**
 * The player's own jet in flight: the same aircraft that stands at the airfield, with its gear
 * folding away and its stair drawn up. It takes the place of the airliner in a flight, so it has
 * the same handles: `body` holds the cabin, its origin on the fuselage's centre line over the main
 * wheels, the nose along +z.
 */
export class PrivateJetPlane {
  public readonly root = new THREE.Group();
  public readonly body = new THREE.Group();
  public readonly spec: JetSpec;
  /** How much smaller than the airliner she is: the cameras outside come closer by this much */
  public readonly scale: number;
  /** From the main wheels to the nose, for the tug */
  public readonly noseReach: number;
  private readonly pivot = new THREE.Group();
  private readonly jet: THREE.Group;
  private readonly gear: THREE.Object3D;
  private readonly stair: THREE.Object3D | undefined;
  private readonly strobes: THREE.Mesh[] = [];
  private time = 0;

  public readonly look: PrivateJetLook;

  constructor(look: PrivateJetLook) {
    this.look = look;
    this.spec = specFor(look.modelId);
    const sp = this.spec;
    this.scale = THREE.MathUtils.clamp(sp.length / 38, 0.42, 1);
    this.noseReach = sp.gear.main + 1.2;
    this.jet = buildJet(look.modelId, look.paint, look.name, { gearApart: true });
    this.jet.position.y = -sp.centreY;
    this.gear = this.jet.getObjectByName('gear')!;
    this.stair = this.jet.getObjectByName('stair');
    const flash = new THREE.MeshBasicMaterial({ color: 0xffffff });
    for (const side of [-1, 1]) {
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.09, 6, 4), flash);
      const tipBack = sp.wing.rootX + sp.wing.span * Math.tan(sp.wing.sweep) + sp.wing.tipChord;
      lamp.position.set(sp.length / 2 - tipBack, sp.centreY + sp.wing.y + sp.wing.span * Math.sin(sp.wing.dihedral), side * sp.wing.span);
      this.strobes.push(lamp);
      this.jet.add(lamp);
    }
    // The jet is drawn nose toward +x: turned to +z, its main wheels under the origin
    const turn = new THREE.Group();
    turn.add(this.jet);
    PrivateJetPlane.intoFlight(turn, sp);
    this.body.add(turn);
    this.body.position.y = sp.centreY;
    this.pivot.add(this.body);
    this.root.add(this.pivot);
    this.root.name = 'private jet in flight';
  }

  /** Turns something laid out as the jet is (nose +x, its middle at the origin) to lie as a flight has it */
  public static intoFlight(o: THREE.Object3D, sp: JetSpec): void {
    o.rotation.y = -Math.PI / 2;
    o.position.z = -(sp.length / 2 - sp.gear.main);
  }

  /** Nothing to hide from inside: her skin and windows are only drawn from outside */
  public setInside(inside: boolean): void {
    void inside;
  }

  public setPose(position: THREE.Vector3, yaw: number, pitch: number, roll: number): void {
    this.root.position.copy(position);
    this.root.rotation.set(0, yaw, 0);
    this.pivot.rotation.set(-pitch, 0, roll, 'YXZ');
  }

  /** The stair at the door, down until she is about to move */
  public setStair(down: boolean): void {
    if (this.stair) this.stair.visible = down;
  }

  public update(delta: number, state: { gear: number; engines: boolean }): void {
    this.time += delta;
    const folded = 1 - state.gear;
    this.gear.position.y = folded * this.spec.centreY * 0.75;
    this.gear.visible = folded < 0.97;
    const on = state.engines && this.time % 1.2 < 0.07;
    for (const s of this.strobes) s.visible = on;
  }

  public dispose(): void {
    (this.jet.userData.dispose as () => void)();
  }
}
