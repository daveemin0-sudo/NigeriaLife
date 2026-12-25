import * as THREE from 'three';

/**
 * A car's working lights, fitted to its own shape (it faces +z): brake lights that flare when the brake is
 * on, white reversing lights, amber indicators that blink on the side it is turning to, hazards, and
 * headlights that come on at night with a pool of light thrown on the road ahead.
 *
 * Every state is a material of its own, shared by all cars and swapped in, so a car braking costs nothing
 * but the swap, and no real light is added to the scene (one would make every shader in the city build again).
 */

const lit = (color: number, intensity: number) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: intensity, roughness: 0.3 });
const unlit = (color: number) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.18, roughness: 0.25, metalness: 0.1 });

const MAT = {
  brakeOff: unlit(0x7f1d1d),
  brakeTail: lit(0xdc2626, 1.1),
  brakeOn: lit(0xff2020, 4.5),
  reverseOff: unlit(0x9ca3af),
  reverseOn: lit(0xffffff, 3.5),
  amberOff: unlit(0x92400e),
  amberOn: lit(0xffa516, 4.5),
  headOff: unlit(0xe5e7eb),
  headOn: lit(0xfffbeb, 4),
};

/** The pool of light a car's headlights throw on the road at night: a soft oval, brightest near the car */
let poolTexture: THREE.CanvasTexture | null = null;
function pool(): THREE.CanvasTexture {
  if (poolTexture) return poolTexture;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 128;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(32, 112, 4, 32, 70, 70);
  grad.addColorStop(0, 'rgba(255,244,214,0.95)');
  grad.addColorStop(0.45, 'rgba(255,236,190,0.45)');
  grad.addColorStop(1, 'rgba(255,230,180,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 128);
  poolTexture = new THREE.CanvasTexture(c);
  poolTexture.colorSpace = THREE.SRGBColorSpace;
  return poolTexture;
}
let poolMaterial: THREE.MeshBasicMaterial | null = null;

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

const lampShape = new THREE.BoxGeometry(1, 1, 1);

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
    const halfW = size.x / 2;
    const cx = (box.min.x + box.max.x) / 2;
    const h = size.y;
    const lampW = THREE.MathUtils.clamp(size.x * 0.15, 0.2, 0.38);
    const lampH = THREE.MathUtils.clamp(h * 0.09, 0.1, 0.18);
    const add = (list: THREE.Mesh[], mat: THREE.Material, x: number, y: number, z: number, w: number, hh: number) => {
      const m = new THREE.Mesh(lampShape, mat);
      m.scale.set(w, hh, 0.035);
      m.position.set(x, y, z);
      m.castShadow = false;
      m.receiveShadow = false;
      this.group.add(m);
      list.push(m);
      return m;
    };
    const rearZ = box.min.z - 0.018;
    const frontZ = box.max.z + 0.018;
    const tailY = box.min.y + h * 0.52;
    const headY = box.min.y + h * 0.42;
    for (const side of [-1, 1]) {
      const outer = cx + side * (halfW - lampW * 0.75);
      add(this.brake, MAT.brakeOff, outer, tailY, rearZ, lampW, lampH);
      const halo = new THREE.Sprite(glow().dim);
      halo.position.set(outer, tailY, rearZ - 0.06);
      halo.scale.setScalar(lampW * 3.2);
      halo.visible = false;
      this.group.add(halo);
      this.glows.push(halo);
      add(this.reverse, MAT.reverseOff, cx + side * (halfW - lampW * 1.9), tailY - lampH * 0.1, rearZ, lampW * 0.5, lampH * 0.8);
      const ambers = side < 0 ? this.amberLeft : this.amberRight;
      // Indicators: rear, under the brake light, and front, outboard of the headlight
      add(ambers, MAT.amberOff, outer, tailY - lampH * 1.25, rearZ, lampW, lampH * 0.6);
      add(ambers, MAT.amberOff, cx + side * (halfW - lampW * 0.35), headY, frontZ, lampW * 0.4, lampH);
      add(this.head, MAT.headOff, cx + side * (halfW - lampW * 1.2), headY, frontZ, lampW * 1.2, lampH * 1.1);
    }
    // The pool on the road ahead, hidden by day
    poolMaterial ??= new THREE.MeshBasicMaterial({ map: pool(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
    const beam = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), poolMaterial);
    beam.rotation.x = -Math.PI / 2;
    beam.scale.set(size.x * 2.6, 13, 1);
    beam.position.set(cx, box.min.y + 0.04, box.max.z + 6.2);
    beam.visible = false;
    beam.renderOrder = 2;
    this.group.add(beam);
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
      lamp.material = MAT.brakeOff;
      lamp.scale.multiplyScalar(0.8);
      lamp.rotation.z = (Math.random() - 0.5) * 0.6;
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
    const set = (list: THREE.Mesh[], mat: THREE.Material) => {
      for (const lamp of list) if (lamp && !this.broken.has(lamp) && lamp.material !== mat) lamp.material = mat;
    };
    const tail = s.driven && s.night ? MAT.brakeTail : MAT.brakeOff;
    const braking = s.driven && s.braking;
    set(this.brake, braking ? MAT.brakeOn : tail);
    for (let i = 0; i < this.glows.length; i++) {
      const halo = this.glows[i];
      const whole = !this.broken.has(this.brake[i]);
      halo.visible = whole && (braking || (s.driven && s.night));
      const mat = braking ? glow().on : glow().dim;
      if (halo.material !== mat) halo.material = mat;
    }
    set(this.reverse, s.driven && s.reversing ? MAT.reverseOn : MAT.reverseOff);
    const left = (s.hazard || (s.driven && s.indicate === -1)) && blinkOn;
    const right = (s.hazard || (s.driven && s.indicate === 1)) && blinkOn;
    set(this.amberLeft, left ? MAT.amberOn : MAT.amberOff);
    set(this.amberRight, right ? MAT.amberOn : MAT.amberOff);
    const headsOn = s.driven && s.night;
    set(this.head, headsOn ? MAT.headOn : MAT.headOff);
    if (this.beam) this.beam.visible = headsOn && !this.headlightsBroken;
  }
}
