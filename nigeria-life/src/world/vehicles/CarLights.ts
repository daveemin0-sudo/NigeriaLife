import * as THREE from 'three';
import { LAMPS, innerPart, lampOn, lensPicture, outerPart, type LampPlace } from './CarLamps';

/**
 * A car's working lights, fitted to its own shape (it faces +z): brake lights that flare when the brake is
 * on, white reversing lights, amber indicators that blink on the side it is turning to, hazards, and
 * headlights that come on at night with a pool of light thrown on the road ahead.
 *
 * What shines is the car's own lamps (CarLamps): unlit, there is nothing of ours to see. Every state is a
 * material of its own, shared by all cars, so a car braking costs nothing but the swap, and no real light is added to the scene (one would make every shader in the city build again).
 */

/** A lamp lit: its colour lying on the car's own lens */
const lit = (color: number, strength: number) => {
  const m = new THREE.MeshBasicMaterial({ color, map: lensPicture(), transparent: true, opacity: strength, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  return m;
};
interface Lit { tail: THREE.Material; brake: THREE.Material; reverse: THREE.Material; amber: THREE.Material; head: THREE.Material }
let made: Lit | null = null;
const MAT = (): Lit => (made ??= { tail: lit(0xd01818, 0.55), brake: lit(0xff2a1c, 1), reverse: lit(0xf4f6ff, 0.9), amber: lit(0xff9a12, 1), head: lit(0xfff3d6, 1) });

/** The light a car's headlights throw on the road at night: two beams that spread and run together, gone before the edges */
let poolTexture: THREE.CanvasTexture | null = null;
function pool(): THREE.CanvasTexture {
  if (poolTexture) return poolTexture;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 128;
  const g = c.getContext('2d')!;
  const image = g.createImageData(64, 128);
  for (let y = 0; y < 128; y++) for (let x = 0; x < 64; x++) {
    // How far out from the bumper, and how far to the side (-1 to 1)
    const out = 1 - (y + 0.5) / 128;
    const side = (x - 31.5) / 32;
    const wide = 0.16 + out * 0.3;
    const beams = Math.exp(-(((side - 0.2) / wide) ** 2)) + Math.exp(-(((side + 0.2) / wide) ** 2));
    const along = Math.min(1, out / 0.1) * (1 - out) ** 1.3;
    const edge = Math.min(1, (1 - Math.abs(side)) / 0.25);
    image.data.set([255, 240, 208, Math.round(Math.min(1, beams * along * edge) * 255)], (y * 64 + x) * 4);
  }
  g.putImageData(image, 0, 0);
  poolTexture = new THREE.CanvasTexture(c);
  poolTexture.colorSpace = THREE.SRGBColorSpace;
  return poolTexture;
}
let poolMaterial: THREE.MeshBasicMaterial | null = null;
/** One look for every car's, the player's and the traffic's: laid on the road just over its paint */
export const headlightPool = (): THREE.MeshBasicMaterial =>
  (poolMaterial ??= new THREE.MeshBasicMaterial({ map: pool(), transparent: true, opacity: 0.48, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }));
/** Flat on the ground, 1 m square, the bumper's edge at z = 0 and the far end at z = 1 */
export function headlightPoolShape(): THREE.BufferGeometry {
  const shape = new THREE.PlaneGeometry(1, 1);
  shape.rotateX(-Math.PI / 2);
  shape.rotateY(Math.PI);
  return shape.translate(0, 0, 0.5);
}

/** The glow round a lit brake light, so it reads from behind at any distance */
let glowMaterial: { on: THREE.SpriteMaterial; dim: THREE.SpriteMaterial } | null = null;
function glow(): { on: THREE.SpriteMaterial; dim: THREE.SpriteMaterial } {
  if (glowMaterial) return glowMaterial;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(32, 32, 2, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,90,80,1)');
  grad.addColorStop(0.35, 'rgba(255,30,20,0.55)');
  grad.addColorStop(1, 'rgba(255,0,0,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  const make = (opacity: number) => new THREE.SpriteMaterial({ map: t, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
  glowMaterial = { on: make(1), dim: make(0.35) };
  return glowMaterial;
}

const lampShape = new THREE.PlaneGeometry(1, 1);

export interface LightState {
  braking: boolean;
  reversing: boolean;
  /** -1 left, 1 right, 0 none */
  indicate: -1 | 0 | 1;
  hazard: boolean;
  night: boolean;
  /** Someone is at the wheel (an empty car shows nothing lit) */
  driven: boolean;
}

export class CarLights {
  public readonly group = new THREE.Group();
  private brake: THREE.Mesh[] = [];
  private reverse: THREE.Mesh[] = [];
  private amberLeft: THREE.Mesh[] = [];
  private amberRight: THREE.Mesh[] = [];
  private head: THREE.Mesh[] = [];
  private beam: THREE.Mesh | null = null;
  /** What lies on the road stays on it while the body dips and leans on its springs */
  private readonly ground = new THREE.Group();
  private glows: THREE.Sprite[] = [];
  private blink = 0;
  /** Broken by a knock: a broken lamp shows nothing however it is switched */
  private broken = new Set<THREE.Mesh>();

  private readonly car: THREE.Object3D;

  constructor(car: THREE.Object3D) {
    this.car = car;
    this.group.name = 'car lights';
    car.add(this.group);
    this.fit();
  }

  /** Puts the lamps on the car's corners, measured from what it looks like now (again once its real model has come) */
  public fit(): void {
    // A real model put in place of the built one takes the car's old children away: these go back on
    if (this.group.parent !== this.car) this.car.add(this.group);
    this.group.clear();
    this.brake = [];
    this.reverse = [];
    this.amberLeft = [];
    this.amberRight = [];
    this.head = [];
    this.glows = [];
    this.broken.clear();
    const box = this.measure();
    if (box.isEmpty()) return;
    const size = box.getSize(new THREE.Vector3());
    const cx = (box.min.x + box.max.x) / 2;
    const real = this.car.children.find((c) => c.name.startsWith('real '));
    const model = real?.name.slice(5) ?? '';
    // A car with no real model has its lamps about where cars have them
    const w = THREE.MathUtils.clamp(size.x * 0.15, 0.2, 0.38);
    const h = THREE.MathUtils.clamp(size.y * 0.09, 0.1, 0.18);
    const own = LAMPS[model] ?? {
      head: { x: size.x / 2 - w * 1.2, y: box.min.y + size.y * 0.42, w: w * 1.2, h: h * 1.1 },
      tail: { x: size.x / 2 - w * 0.75, y: box.min.y + size.y * 0.52, w, h },
    };
    const add = (list: THREE.Mesh[], look: THREE.Material, name: string, p: LampPlace, side: number, end: 1 | -1): number => {
      const on = real && LAMPS[model] ? lampOn(real, model, name, p, side, end) : null;
      const m = new THREE.Mesh(on?.shape ?? lampShape, look);
      if (!on) {
        m.scale.set(p.w, p.h, 1);
        m.position.set(cx + side * p.x, p.y, end > 0 ? box.max.z + 0.02 : box.min.z - 0.02);
      }
      m.name = name;
      m.castShadow = m.receiveShadow = false;
      m.visible = false;
      m.renderOrder = 1;
      this.group.add(m);
      list.push(m);
      return on?.z ?? m.position.z;
    };
    const all = MAT();
    for (const side of [-1, 1]) {
      const back = add(this.brake, all.tail, 'tail light', own.tail, side, -1);
      const halo = new THREE.Sprite(glow().dim);
      halo.position.set(cx + side * own.tail.x, own.tail.y, back - 0.1);
      halo.scale.setScalar(Math.max(own.tail.w, own.tail.h) * 1.9);
      halo.visible = false;
      this.group.add(halo);
      this.glows.push(halo);
      add(this.reverse, all.reverse, 'reversing light', innerPart(own.tail), side, -1);
      const ambers = side < 0 ? this.amberLeft : this.amberRight;
      add(ambers, all.amber, 'rear indicator', outerPart(own.tail), side, -1);
      add(ambers, all.amber, 'front indicator', own.amber ?? outerPart(own.head), side, 1);
      add(this.head, all.head, 'headlight', own.head, side, 1);
    }
    // The pool on the road ahead, hidden by day
    const beam = new THREE.Mesh(headlightPoolShape(), headlightPool());
    beam.scale.set(size.x * 2.8, 1, 15);
    beam.position.set(cx, 0.05, box.max.z + 0.1);
    beam.visible = false;
    beam.renderOrder = 2;
    this.ground.clear();
    this.ground.add(beam);
    this.group.add(this.ground);
    this.beam = beam;
  }

  /** The car's own bounds in its own frame, leaving out these lamps, signs and sprites over it */
  private measure(): THREE.Box3 {
    const box = new THREE.Box3();
    this.car.updateMatrixWorld(true);
    const inv = this.car.matrixWorld.clone().invert();
    const part = new THREE.Box3();
    const m = new THREE.Matrix4();
    this.car.traverse((o) => {
      if (o === this.group || !o.visible) return;
      let up: THREE.Object3D | null = o.parent;
      while (up && up !== this.car) {
        if (up === this.group || !up.visible) return;
        up = up.parent;
      }
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh || (o as unknown as THREE.Sprite).isSprite || !mesh.geometry) return;
      if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
      part.copy(mesh.geometry.boundingBox!).applyMatrix4(m.multiplyMatrices(inv, mesh.matrixWorld));
      box.union(part);
    });
    return box;
  }

  /** Breaks the lamps at one end (a knock at the front breaks the headlights and front indicators) */
  public breakEnd(front: boolean): void {
    const list = front ? [...this.head, this.amberLeft[1], this.amberRight[1]] : [...this.brake, ...this.reverse, this.amberLeft[0], this.amberRight[0]];
    for (const lamp of list) {
      if (!lamp) continue;
      this.broken.add(lamp);
      lamp.visible = false;
    }
  }

  /** Every lamp whole again (after the mechanic) */
  public mend(): void {
    this.fit();
  }

  /** Are the headlights both broken? */
  public get headlightsBroken(): boolean {
    return this.head.length > 0 && this.head.every((h) => this.broken.has(h));
  }

  /** The indicator's lamp went on (1) or off (-1) this update, while signalling: the relay's tick (0 otherwise) */
  public ticked: -1 | 0 | 1 = 0;
  private wasBlinkOn = false;

  public update(dt: number, s: LightState): void {
    this.blink = (this.blink + dt) % 0.8;
    const blinkOn = this.blink < 0.42;
    const signalling = s.hazard || (s.driven && s.indicate !== 0);
    this.ticked = signalling && blinkOn !== this.wasBlinkOn ? (blinkOn ? 1 : -1) : 0;
    this.wasBlinkOn = signalling && blinkOn;
    const all = MAT();
    /** Lit with this, or dark: the car's own lamp as it is */
    const set = (list: THREE.Mesh[], look: THREE.Material | null) => {
      for (const lamp of list) {
        if (!lamp) continue;
        lamp.visible = !!look && !this.broken.has(lamp);
        if (look && lamp.material !== look) lamp.material = look;
      }
    };
    const braking = s.driven && s.braking;
    set(this.brake, braking ? all.brake : s.driven && s.night ? all.tail : null);
    for (let i = 0; i < this.glows.length; i++) {
      const halo = this.glows[i];
      const whole = !this.broken.has(this.brake[i]);
      halo.visible = whole && (braking || (s.driven && s.night));
      const mat = braking ? glow().on : glow().dim;
      if (halo.material !== mat) halo.material = mat;
    }
    set(this.reverse, s.driven && s.reversing ? all.reverse : null);
    set(this.amberLeft, (s.hazard || (s.driven && s.indicate === -1)) && blinkOn ? all.amber : null);
    set(this.amberRight, (s.hazard || (s.driven && s.indicate === 1)) && blinkOn ? all.amber : null);
    const headsOn = s.driven && s.night;
    set(this.head, headsOn ? all.head : null);
    if (this.beam) this.beam.visible = headsOn && !this.headlightsBroken;
    if (headsOn) {
      const { x, z } = this.car.rotation;
      this.ground.rotation.set(-x, 0, -z, 'ZXY');
    }
  }
}
