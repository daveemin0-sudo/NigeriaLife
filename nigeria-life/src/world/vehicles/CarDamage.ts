import * as THREE from 'three';
import type { CarLights } from './CarLights';
import { crashHealth, type CrashDamage } from '../../realestate/types';

/**
 * What a car has been through, and what it shows of it. A knock dents the panel it lands on (the body itself
 * is pushed in round the point of impact), a scrape leaves scratches down that side, a hard knock breaks the
 * lamps at that end, a heavy blow to the front tears the bonnet off (it flies and lies in the road, and the
 * engine shows), and a badly hurt car smokes and loses its power until a mechanic has been at it.
 *
 * The car faces +z in its own frame. Its parts are shared with every other car of its model until it is first
 * hurt: then the parts that are dented are made its own, so no other car is dented with it.
 */

export type Face = 'front' | 'rear' | 'left' | 'right';

/** Below this speed (metres a second; 14 km/h) a knock leaves nothing: that is what bumpers are for */
const HARMLESS = 4;
/** A blow at this speed (115 km/h) wrecks the face it lands on */
const WRECKING = 32;
/** One blow this hard (from about 80 km/h) tears the bonnet off; many small ones never do, they only spoil the panel */
const TEARS_BONNET = 0.62;

let scratchTexture: THREE.CanvasTexture | null = null;
function scratches(): THREE.CanvasTexture {
  if (scratchTexture) return scratchTexture;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const g = c.getContext('2d')!;
  // Scuffs: dark smears where paint was ground off against something, and bright raw metal lines through them
  for (let i = 0; i < 26; i++) {
    const x = Math.random() * 256;
    const y = 20 + Math.random() * 88;
    const grad = g.createRadialGradient(x, y, 1, x, y, 10 + Math.random() * 26);
    grad.addColorStop(0, 'rgba(40,36,34,0.55)');
    grad.addColorStop(1, 'rgba(40,36,34,0)');
    g.fillStyle = grad;
    g.fillRect(x - 40, y - 40, 80, 80);
  }
  g.lineCap = 'round';
  for (let i = 0; i < 70; i++) {
    const x = Math.random() * 256;
    const y = 15 + Math.random() * 98;
    const len = 18 + Math.random() * 70;
    const tilt = (Math.random() - 0.5) * 0.25;
    g.strokeStyle = Math.random() < 0.6 ? `rgba(230,230,228,${0.35 + Math.random() * 0.45})` : `rgba(30,28,26,${0.3 + Math.random() * 0.4})`;
    g.lineWidth = 0.6 + Math.random() * 1.6;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + len, y + len * tilt);
    g.stroke();
  }
  // Gone before its edges, so it never ends in a straight line
  g.globalCompositeOperation = 'destination-in';
  for (const [x1, y1] of [[256, 0], [0, 128]]) {
    const fade = g.createLinearGradient(0, 0, x1, y1);
    for (const [at, a] of [[0.01, 0], [0.16, 1], [0.84, 1], [0.99, 0]]) fade.addColorStop(at, `rgba(0,0,0,${a})`);
    g.fillStyle = fade;
    g.fillRect(0, 0, 256, 128);
  }
  scratchTexture = new THREE.CanvasTexture(c);
  scratchTexture.colorSpace = THREE.SRGBColorSpace;
  return scratchTexture;
}
let scratchMaterial: THREE.MeshStandardMaterial | null = null;
const engineMetal = new THREE.MeshStandardMaterial({ color: 0x3f3f46, roughness: 0.55, metalness: 0.6 });
const engineDark = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.8 });
/** A soft round puff, so smoke is a cloud and not a stack of grey squares */
let puffTexture: THREE.CanvasTexture | null = null;
function puffMap(): THREE.CanvasTexture {
  if (puffTexture) return puffTexture;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  for (let i = 0; i < 5; i++) {
    const x = 22 + Math.random() * 20;
    const y = 22 + Math.random() * 20;
    const grad = g.createRadialGradient(x, y, 2, x, y, 22);
    grad.addColorStop(0, 'rgba(255,255,255,0.55)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
  }
  puffTexture = new THREE.CanvasTexture(c);
  return puffTexture;
}
const smokeMaterial = new THREE.SpriteMaterial({ color: 0x9ca3af, transparent: true, opacity: 0.5, depthWrite: false });

interface Debris {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  spin: THREE.Vector3;
  settled: boolean;
}

const FACES: Face[] = ['front', 'rear', 'left', 'right'];

export class CarDamage {
  /** 0 untouched, 1 wrecked, for each face */
  public readonly faces: Record<Face, number> = { front: 0, rear: 0, left: 0, right: 0 };
  public bonnetOff = false;
  private readonly car: THREE.Object3D;
  private readonly lights: CarLights | null;
  private readonly marks = new THREE.Group();
  private readonly owned = new Set<THREE.BufferGeometry>();
  /** The original shape of each part made the car's own, so the mechanic can put it back */
  private readonly originals = new Map<THREE.Mesh, { geometry: THREE.BufferGeometry }>();
  private box = new THREE.Box3();
  private smoke: THREE.Sprite[] = [];
  private smokeClock = 0;
  private debris: Debris[] = [];
  private engine: THREE.Group | null = null;
  /** Seconds the engine is still warm after it was last run (a parked wreck does not smoke for ever) */
  private warm = 0;

  constructor(car: THREE.Object3D, lights: CarLights | null) {
    this.car = car;
    this.lights = lights;
    this.marks.name = 'damage marks';
    car.add(this.marks);
  }

  /** How sound it is overall: 1 new, 0 a wreck */
  public get health(): number {
    return crashHealth({ ...this.faces, bonnetOff: this.bonnetOff });
  }

  /** What is kept of it from one session to the next (an owned car's record), or null if it is unhurt */
  public state(): CrashDamage | null {
    if (!this.damaged) return null;
    const r = (n: number) => Math.round(n * 1000) / 1000;
    return { front: r(this.faces.front), rear: r(this.faces.rear), left: r(this.faces.left), right: r(this.faces.right), ...(this.bonnetOff ? { bonnetOff: true } : {}) };
  }

  /** The damage it was left with last time, put back on it: the dents, the marks, the lamps, the bonnet */
  public restore(saved: CrashDamage | null | undefined): void {
    if (!saved) return;
    const clamp = (n: unknown) => (typeof n === 'number' && Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : 0);
    for (const face of FACES) this.faces[face] = clamp(saved[face]);
    this.bonnetOff = !!saved.bonnetOff;
    this.show();
  }

  /** The damage it has, drawn on the body it has now (after a restore, or when its real model has come in) */
  private show(): void {
    if (!this.damaged) return;
    // Whatever was drawn on a body that has since gone
    this.marks.clear();
    if (this.engine) {
      this.car.remove(this.engine);
      this.engine = null;
    }
    this.originals.clear();
    this.owned.clear();
    this.measure();
    for (const face of FACES) {
      const v = this.faces[face];
      if (v < 0.01) continue;
      this.dent(face, v);
      if (v > 0.08) this.scratch(face, 0.4 + v);
      if ((face === 'front' || face === 'rear') && v > 0.32) this.lights?.breakEnd(face === 'front');
    }
    if (this.bonnetOff) this.tearBonnet(0, false);
  }

  /** How much of its top speed the engine still gives */
  public get power(): number {
    const front = this.faces.front;
    return front < 0.55 ? 1 : Math.max(0.35, 1 - (front - 0.55) * 1.4);
  }

  public get damaged(): boolean {
    return this.health < 0.995;
  }

  /** What putting it right costs at the mechanic (naira) */
  public get repairCost(): number {
    if (!this.damaged) return 0;
    return Math.round(((1 - this.health) * 380_000 + (this.bonnetOff ? 45_000 : 0)) / 500) * 500 + 8_000;
  }

  /**
   * A knock at `speed` (metres a second) on `face`. `scrape` is a glancing blow along a side: scratches more
   * than dents. Returns how much damage was done (0 to 1).
   */
  public hit(face: Face, speed: number, scrape = false): number {
    const v = Math.abs(speed);
    if (v < HARMLESS) return 0;
    const amount = Math.min(1, Math.pow((v - HARMLESS) / (WRECKING - HARMLESS), 1.25)) * (scrape ? 0.35 : 1);
    if (amount < 0.01) return 0;
    if (this.box.isEmpty()) this.measure();
    const before = this.faces[face];
    // A panel already bent takes the next knock on what is bent already: small knocks never add up to a wreck
    this.faces[face] = Math.min(1, Math.max(before, amount) + Math.min(before, amount) * 0.25);
    if (!scrape) this.dent(face, amount);
    if (scrape || amount > 0.08) this.scratch(face, scrape ? 0.8 : 0.4 + amount);
    if ((face === 'front' || face === 'rear') && this.faces[face] > 0.32 && before <= 0.32) this.lights?.breakEnd(face === 'front');
    if (face === 'front' && !this.bonnetOff && (amount > TEARS_BONNET || (this.faces.front > 0.9 && amount > 0.4))) this.tearBonnet(v);
    return amount;
  }

  /** The car's bounds in its own frame (its body: not lamps, marks or signs over it) */
  private measure(): void {
    const box = new THREE.Box3();
    this.car.updateMatrixWorld(true);
    const inv = this.car.matrixWorld.clone().invert();
    const part = new THREE.Box3();
    const m = new THREE.Matrix4();
    for (const mesh of this.bodyMeshes()) {
      if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
      part.copy(mesh.geometry.boundingBox!).applyMatrix4(m.multiplyMatrices(inv, mesh.matrixWorld));
      box.union(part);
    }
    this.box = box;
  }

  /** Its body's own meshes (not lamps, marks, the engine shown, signs or sprites) */
  private bodyMeshes(): THREE.Mesh[] {
    const out: THREE.Mesh[] = [];
    const skip = (o: THREE.Object3D): boolean => o.name === 'car lights' || o === this.marks || o === this.engine || (o as unknown as THREE.Sprite).isSprite;
    const visit = (o: THREE.Object3D): void => {
      if (skip(o) || !o.visible) return;
      const mesh = o as THREE.Mesh;
      if (mesh.isMesh && mesh.geometry?.attributes.position) out.push(mesh);
      for (const c of o.children) visit(c);
    };
    for (const c of this.car.children) visit(c);
    return out;
  }

  /** Where on the body a blow to this face lands, in the car's frame, and the way it pushes in */
  private impactOf(face: Face): { point: THREE.Vector3; push: THREE.Vector3 } {
    const b = this.box;
    const c = b.getCenter(new THREE.Vector3());
    const y = b.min.y + (b.max.y - b.min.y) * 0.42;
    // Never quite the middle: a knock lands a little to one side
    const off = (Math.random() - 0.5) * 0.6;
    switch (face) {
      case 'front': return { point: new THREE.Vector3(c.x + off * (b.max.x - b.min.x) * 0.5, y, b.max.z), push: new THREE.Vector3(0, 0, -1) };
      case 'rear': return { point: new THREE.Vector3(c.x + off * (b.max.x - b.min.x) * 0.5, y, b.min.z), push: new THREE.Vector3(0, 0, 1) };
      case 'left': return { point: new THREE.Vector3(b.max.x, y, c.z + off * (b.max.z - b.min.z) * 0.6), push: new THREE.Vector3(-1, 0, 0) };
      default: return { point: new THREE.Vector3(b.min.x, y, c.z + off * (b.max.z - b.min.z) * 0.6), push: new THREE.Vector3(1, 0, 0) };
    }
  }

  /** The body pushed in round the point of impact: deepest at the point, nothing beyond the dent's reach */
  private dent(face: Face, amount: number): void {
    const { point, push } = this.impactOf(face);
    const size = this.box.getSize(new THREE.Vector3());
    const reach = (face === 'front' || face === 'rear' ? size.x * 0.55 : size.z * 0.28) * (0.7 + amount * 0.6);
    const depth = Math.min(face === 'front' || face === 'rear' ? 0.42 : 0.22, 0.05 + amount * 0.4);
    const inv = new THREE.Matrix4();
    const toCar = new THREE.Matrix4();
    const carInv = this.car.matrixWorld.clone().invert();
    const v = new THREE.Vector3();
    const local = new THREE.Vector3();
    // (scratches it had before go in with the panel they are on)
    for (const mesh of [...this.bodyMeshes(), ...(this.marks.children as THREE.Mesh[])]) {
      toCar.multiplyMatrices(carInv, mesh.matrixWorld);
      inv.copy(toCar).invert();
      // Quick reject: nowhere near the blow
      if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
      const near = mesh.geometry.boundingBox!.clone().applyMatrix4(toCar).distanceToPoint(point);
      if (near > reach) continue;
      const geometry = this.own(mesh);
      const pos = geometry.attributes.position as THREE.BufferAttribute;
      const pushLocal = push.clone().transformDirection(inv).multiplyScalar(1 / Math.max(1e-6, mesh.matrixWorld.getMaxScaleOnAxis() / this.car.matrixWorld.getMaxScaleOnAxis()));
      let moved = false;
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i);
        local.copy(v).applyMatrix4(toCar);
        const d = local.distanceTo(point);
        if (d >= reach) continue;
        const t = 1 - d / reach;
        // Crumpled, not smooth: each place on it goes in by its own share (the same for all the points there, or the panel tears)
        const wobble = 0.75 + 0.5 * Math.abs(Math.sin(local.x * 19 + local.y * 31 + local.z * 13));
        v.addScaledVector(pushLocal, depth * t * t * wobble);
        pos.setXYZ(i, v.x, v.y, v.z);
        moved = true;
      }
      if (moved) {
        pos.needsUpdate = true;
        geometry.computeBoundingSphere();
      }
    }
  }

  /** The mesh's shape made this car's own (once), keeping the shared original for the mechanic */
  private own(mesh: THREE.Mesh): THREE.BufferGeometry {
    if (this.owned.has(mesh.geometry)) return mesh.geometry;
    const original = mesh.geometry;
    const copy = original.clone();
    this.originals.set(mesh, { geometry: original });
    mesh.geometry = copy;
    this.owned.add(copy);
    return copy;
  }

  /** Scratches down a face of the body, more of them the harder it has been hit: laid on the panels themselves, never past them */
  private scratch(face: Face, strength: number): void {
    scratchMaterial ??= new THREE.MeshStandardMaterial({ map: scratches(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, roughness: 0.6, side: THREE.DoubleSide });
    const b = this.box;
    const size = b.getSize(new THREE.Vector3());
    const c = b.getCenter(new THREE.Vector3());
    const flank = face === 'left' || face === 'right';
    const end = face === 'left' || face === 'front' ? 1 : -1;
    const across = flank ? size.z : size.x;
    const long = across * (flank ? 0.3 + Math.random() * 0.35 : 0.4 + Math.random() * 0.4);
    const tall = size.y * 0.32 * (0.8 + strength * 0.4);
    const u0 = (flank ? c.z : c.x) + (Math.random() - 0.5) * (across - long) * (flank ? 0.8 : 0.6) - long / 2;
    const v0 = b.min.y + size.y * (0.3 + Math.random() * 0.15) - tall / 2;
    const shape = this.panelUnder(flank, end, u0, long, v0, tall);
    if (!shape) return;
    const mark = new THREE.Mesh(shape, scratchMaterial);
    mark.renderOrder = 1;
    this.owned.add(shape);
    this.marks.add(mark);
    // A wreck is not covered in a hundred of them
    while (this.marks.children.length > 14) this.wipe(this.marks.children[0] as THREE.Mesh);
  }

  private wipe(mark: THREE.Mesh): void {
    this.marks.remove(mark);
    this.owned.delete(mark.geometry);
    mark.geometry.dispose();
  }

  /** The outside of the body behind a patch of one of its faces (`u0`, `v0` its low corner, along the face and up), in the car's frame */
  private panelUnder(flank: boolean, end: number, u0: number, long: number, v0: number, tall: number): THREE.BufferGeometry | null {
    const carInv = this.car.matrixWorld.clone().invert();
    const m = new THREE.Matrix4();
    const reach = new THREE.Box3();
    const p = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    const e = new THREE.Vector3();
    const n = new THREE.Vector3();
    const found: Array<{ at: number[]; out: number }> = [];
    let front = -Infinity;
    for (const mesh of this.bodyMeshes()) {
      if (/^wheel/.test(mesh.parent?.name ?? '') || mesh.userData.notBody) continue;
      m.multiplyMatrices(carInv, mesh.matrixWorld);
      // Quick reject: a part nowhere near the patch
      if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
      reach.copy(mesh.geometry.boundingBox!).applyMatrix4(m);
      if (reach.min.y > v0 + tall || reach.max.y < v0 || (flank ? reach.min.z : reach.min.x) > u0 + long || (flank ? reach.max.z : reach.max.x) < u0) continue;
      const pos = mesh.geometry.attributes.position as THREE.BufferAttribute;
      const list = mesh.geometry.index;
      for (let i = 0; i + 2 < (list ?? pos).count; i += 3) {
        for (let k = 0; k < 3; k++) p[k].fromBufferAttribute(pos, list ? list.getX(i + k) : i + k).applyMatrix4(m);
        if (Math.min(p[0].y, p[1].y, p[2].y) > v0 + tall || Math.max(p[0].y, p[1].y, p[2].y) < v0) continue;
        const [a, b, c] = flank ? [p[0].z, p[1].z, p[2].z] : [p[0].x, p[1].x, p[2].x];
        if (Math.min(a, b, c) > u0 + long || Math.max(a, b, c) < u0) continue;
        n.subVectors(p[1], p[0]).cross(e.subVectors(p[2], p[0]));
        const area = n.length();
        if (area < 1e-9 || Math.abs(flank ? n.x : n.z) / area < 0.25) continue;
        const out = ((flank ? p[0].x + p[1].x + p[2].x : p[0].z + p[1].z + p[2].z) / 3) * end;
        front = Math.max(front, out);
        found.push({ at: p.flatMap((q) => [q.x, q.y, q.z]), out });
      }
    }
    const position: number[] = [];
    const uv: number[] = [];
    const normal: number[] = [];
    for (const f of found) {
      // (further in are the seats and the engine)
      if (f.out < front - 0.4) continue;
      for (let k = 0; k < 9; k += 3) {
        const [x, y, z] = [f.at[k], f.at[k + 1], f.at[k + 2]];
        position.push(flank ? x + end * 0.008 : x, y, flank ? z : z + end * 0.008);
        uv.push(((flank ? z : x) - u0) / long, (y - v0) / tall);
        normal.push(flank ? end : 0, 0, flank ? 0 : end);
      }
    }
    if (!position.length) return null;
    const shape = new THREE.BufferGeometry();
    shape.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    shape.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
    shape.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    return shape;
  }

  /**
   * The bonnet torn off by a heavy blow to the front: the top of the body over the engine goes, a panel in the
   * car's paint flies off and comes down in the road, and the engine underneath shows.
   */
  private tearBonnet(speed: number, fly = true): void {
    this.bonnetOff = true;
    const b = this.box;
    const size = b.getSize(new THREE.Vector3());
    const c = b.getCenter(new THREE.Vector3());
    const bonnetFrom = b.max.z - size.z * 0.3;
    const bonnetLow = b.min.y + size.y * 0.5;
    let paint: THREE.Material | null = null;
    const carInv = this.car.matrixWorld.clone().invert();
    const toCar = new THREE.Matrix4();
    const p = new THREE.Vector3();
    for (const mesh of this.bodyMeshes()) {
      const g = mesh.geometry;
      toCar.multiplyMatrices(carInv, mesh.matrixWorld);
      if (!g.boundingBox) g.computeBoundingBox();
      const bb = g.boundingBox!.clone().applyMatrix4(toCar);
      if (bb.max.z < bonnetFrom || bb.max.y < bonnetLow) continue;
      const geometry = this.own(mesh);
      const pos = geometry.attributes.position as THREE.BufferAttribute;
      const inside = (i: number) => {
        p.fromBufferAttribute(pos, i).applyMatrix4(toCar);
        return p.z > bonnetFrom && p.y > bonnetLow && Math.abs(p.x - c.x) < size.x * 0.46;
      };
      let cut = false;
      if (geometry.index) {
        const index = geometry.index.clone();
        geometry.setIndex(index);
        for (let t = 0; t < index.count; t += 3) {
          const a = index.getX(t);
          if (inside(a) && inside(index.getX(t + 1)) && inside(index.getX(t + 2))) {
            // The triangle folded to nothing: that part of the body is gone
            index.setX(t + 1, a);
            index.setX(t + 2, a);
            cut = true;
          }
        }
        if (cut) index.needsUpdate = true;
      } else {
        const q = new THREE.Vector3();
        for (let t = 0; t + 2 < pos.count; t += 3) {
          if (inside(t) && inside(t + 1) && inside(t + 2)) {
            q.fromBufferAttribute(pos, t);
            pos.setXYZ(t + 1, q.x, q.y, q.z);
            pos.setXYZ(t + 2, q.x, q.y, q.z);
            cut = true;
          }
        }
        if (cut) pos.needsUpdate = true;
      }
      if (cut && !paint) paint = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
    }
    // The engine bay, now open
    const bay = new THREE.Group();
    bay.name = 'engine bay';
    const bayW = size.x * 0.82;
    const bayL = size.z * 0.26;
    const floor = new THREE.Mesh(new THREE.BoxGeometry(bayW, 0.05, bayL), engineDark);
    floor.position.set(c.x, bonnetLow - 0.12, bonnetFrom + bayL / 2);
    bay.add(floor);
    const block = new THREE.Mesh(new THREE.BoxGeometry(bayW * 0.55, size.y * 0.16, bayL * 0.6), engineMetal);
    block.position.set(c.x, bonnetLow - 0.02, bonnetFrom + bayL * 0.5);
    block.rotation.z = 0.04;
    bay.add(block);
    for (const side of [-1, 1]) {
      const box2 = new THREE.Mesh(new THREE.BoxGeometry(bayW * 0.16, size.y * 0.1, bayL * 0.35), side < 0 ? engineDark : engineMetal);
      box2.position.set(c.x + side * bayW * 0.36, bonnetLow - 0.05, bonnetFrom + bayL * 0.45);
      bay.add(box2);
    }
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, bayW * 0.6, 8), engineMetal);
    pipe.rotation.z = Math.PI / 2;
    pipe.position.set(c.x, bonnetLow + 0.04, bonnetFrom + bayL * 0.85);
    bay.add(pipe);
    this.engine = bay;
    this.car.add(bay);
    // The bonnet itself, flying: it starts where it was and is thrown up and forward, tumbling
    const panelMat = paint ?? new THREE.MeshStandardMaterial({ color: 0x9ca3af, metalness: 0.4, roughness: 0.4 });
    const panel = new THREE.Mesh(new THREE.BoxGeometry(size.x * 0.84, 0.04, size.z * 0.28), panelMat);
    const start = new THREE.Vector3(c.x, b.min.y + size.y * 0.58, bonnetFrom + size.z * 0.14).applyMatrix4(this.car.matrixWorld);
    panel.position.copy(start);
    panel.quaternion.copy(this.car.getWorldQuaternion(new THREE.Quaternion()));
    panel.castShadow = true;
    const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(panel.quaternion);
    const scene = fly ? this.sceneOf() : null;
    if (scene) {
      scene.add(panel);
      this.debris.push({
        mesh: panel,
        vel: forward.multiplyScalar(Math.min(9, speed * 0.45)).add(new THREE.Vector3((Math.random() - 0.5) * 2, 4 + speed * 0.12, 0)),
        spin: new THREE.Vector3(3 + Math.random() * 3, (Math.random() - 0.5) * 3, (Math.random() - 0.5) * 4),
        settled: false,
      });
    }
  }

  private sceneOf(): THREE.Object3D | null {
    let o: THREE.Object3D | null = this.car;
    while (o?.parent) o = o.parent;
    return o && o !== this.car ? o : null;
  }

  /** Smoke from a hurt engine (while it runs, and a little after), and torn-off parts still flying */
  public update(dt: number, running = true): void {
    this.warm = running ? 30 : Math.max(0, this.warm - dt);
    for (const d of this.debris) {
      if (d.settled) continue;
      d.vel.y -= 9.8 * dt;
      d.mesh.position.addScaledVector(d.vel, dt);
      d.mesh.rotation.x += d.spin.x * dt;
      d.mesh.rotation.y += d.spin.y * dt;
      d.mesh.rotation.z += d.spin.z * dt;
      if (d.mesh.position.y <= 0.03 && d.vel.y < 0) {
        // Down in the road: it bounces once, then lies flat (a little askew)
        if (Math.abs(d.vel.y) > 2.5) {
          d.vel.y *= -0.3;
          d.vel.x *= 0.5;
          d.vel.z *= 0.5;
          d.spin.multiplyScalar(0.4);
        } else {
          d.settled = true;
          d.mesh.position.y = 0.03;
          d.mesh.rotation.set(0, d.mesh.rotation.y, (Math.random() - 0.5) * 0.08);
        }
      }
    }
    // Smoke: grey from a hurt engine, thick and dark from a wreck
    const h = this.health;
    if (h > 0.55 && this.smoke.length === 0) return;
    this.smokeClock += dt;
    const every = h < 0.3 ? 0.08 : 0.2;
    if (h <= 0.55 && this.warm > 0 && this.smokeClock > every) {
      this.smokeClock = 0;
      const material = smokeMaterial.clone();
      material.map = puffMap();
      const puff = new THREE.Sprite(material);
      (puff.material as THREE.SpriteMaterial).color.setHex(h < 0.3 ? 0x27272a : 0x9ca3af);
      const b = this.box;
      puff.position.set((b.min.x + b.max.x) / 2 + (Math.random() - 0.5) * 0.4, b.min.y + (b.max.y - b.min.y) * 0.62, b.max.z - (b.max.z - b.min.z) * 0.15);
      puff.scale.setScalar(0.4);
      puff.userData.age = 0;
      this.car.add(puff);
      this.smoke.push(puff);
    }
    for (let i = this.smoke.length - 1; i >= 0; i--) {
      const puff = this.smoke[i];
      puff.userData.age += dt;
      const age = puff.userData.age as number;
      puff.position.y += dt * 0.9;
      puff.position.z -= dt * 0.6;
      puff.scale.setScalar(0.5 + age * 1.1);
      (puff.material as THREE.SpriteMaterial).rotation += dt * 0.4;
      (puff.material as THREE.SpriteMaterial).opacity = Math.max(0, 0.5 * (1 - age / 2.2));
      if (age > 2.2) {
        this.car.remove(puff);
        (puff.material as THREE.Material).dispose();
        this.smoke.splice(i, 1);
      }
    }
  }

  /** The mechanic's work: panels beaten out, the bonnet back on, new lamps, the marks polished away */
  public repair(): void {
    for (const [mesh, { geometry }] of this.originals) {
      const own = mesh.geometry;
      mesh.geometry = geometry;
      own.dispose();
    }
    this.originals.clear();
    for (const mark of [...this.marks.children]) this.wipe(mark as THREE.Mesh);
    this.owned.clear();
    if (this.engine) {
      this.car.remove(this.engine);
      this.engine = null;
    }
    for (const d of this.debris) d.mesh.removeFromParent();
    this.debris = [];
    for (const puff of this.smoke) puff.removeFromParent();
    this.smoke = [];
    this.faces.front = this.faces.rear = this.faces.left = this.faces.right = 0;
    this.bonnetOff = false;
    this.lights?.mend();
  }

  /** Its real model has come in place of the one it was built from: measured again, and any damage drawn on it */
  public refit(): void {
    this.box.makeEmpty();
    if (this.damaged) this.show();
  }
}
