import * as THREE from 'three';
import { assetUrl } from '../../assets/assetUrl';
import { underStreetSun } from '../street/real/StreetSun';

/**
 * The animals: real models with their movements, all in one small file (tools/animals makes it). As with the
 * crowd, the joints' places at every moment are held in a picture on the graphics card, which poses each
 * animal itself, so all the dogs in view are one draw, all the pigeons another, however many there are.
 */
export type AnimalName = 'dog' | 'dog2' | 'cat' | 'pigeon' | 'crow' | 'kite' | 'egret' | 'white' | 'swallowtail' | 'monarch' | 'dragonfly';

export interface AnimalClip {
  row: number;
  frames: number;
  seconds: number;
  /** Metres made in one turn of a walk */
  stride?: number;
}

export interface Animal {
  name: AnimalName;
  shape: THREE.BufferGeometry;
  material: THREE.MeshStandardMaterial;
  clips: Record<string, AnimalClip>;
}

interface Stored {
  name: AnimalName; vertices: number; size: number; joints: number;
  position: [number, number]; normal: [number, number]; uv?: [number, number]; colour?: [number, number];
  skinIndex: [number, number]; skinWeight: [number, number]; index: [number, number]; poses: [number, number];
  clips: Array<AnimalClip & { name: string }>;
}

export class AnimalLibrary {
  private static readonly all = new Map<AnimalName, Animal>();
  private static starting: Promise<void> | null = null;

  /** Fetches them once (after the game is open: nothing waits for them) */
  public static prepare(): Promise<void> {
    this.starting ??= this.fetch().catch(() => { this.starting = null; });
    return this.starting;
  }

  public static get(name: AnimalName): Animal | null {
    return this.all.get(name) ?? null;
  }

  public static get ready(): boolean {
    return this.all.size > 0;
  }

  private static async fetch(): Promise<void> {
    const got = await fetch(assetUrl('models/animals/animals.bin'));
    if (!got.ok) throw new Error(`animals: ${got.status}`);
    const file = await got.arrayBuffer();
    const view = new DataView(file);
    // (a page sent in its place is not animals)
    if (view.getUint32(0, true) !== 0x4e414c4e) throw new Error('animals: not the file');
    const head = view.getUint32(4, true), base = 8 + head;
    const { animals } = JSON.parse(new TextDecoder().decode(new Uint8Array(file, 8, head))) as { animals: Stored[] };
    const coats = new Map<string, THREE.Texture>();
    const loader = new THREE.TextureLoader();
    await Promise.all((['dog', 'dog2', 'cat'] as const).map(async (name) => {
      const t = await loader.loadAsync(assetUrl(`models/animals/${name}.webp`));
      t.colorSpace = THREE.SRGBColorSpace;
      t.flipY = false;
      coats.set(name, t);
    }));
    for (const a of animals) {
      const shape = new THREE.BufferGeometry();
      const n = a.vertices;
      const [pAt, pLong] = a.position;
      shape.setAttribute('position', new THREE.BufferAttribute(new Int16Array(file, base + pAt, pLong), 4, true));
      shape.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(file, base + a.normal[0], n * 4), 4, true));
      shape.setAttribute('joints', new THREE.BufferAttribute(new Uint8Array(file, base + a.skinIndex[0], n * 4), 4));
      shape.setAttribute('weights', new THREE.BufferAttribute(new Uint8Array(file, base + a.skinWeight[0], n * 4), 4, true));
      if (a.uv) shape.setAttribute('uv', new THREE.BufferAttribute(new Uint16Array(file, base + a.uv[0], n * 2), 2, true));
      if (a.colour) shape.setAttribute('coat', new THREE.BufferAttribute(new Uint8Array(file, base + a.colour[0], n * 4), 4, true));
      shape.setIndex(new THREE.BufferAttribute(new Uint16Array(file, base + a.index[0], a.index[1]), 1));
      const rows = a.poses[1] / (a.joints * 12);
      const poses = new THREE.DataTexture(new Uint16Array(file, base + a.poses[0], a.poses[1]), a.joints * 3, rows, THREE.RGBAFormat, THREE.HalfFloatType);
      poses.minFilter = poses.magFilter = THREE.NearestFilter;
      poses.generateMipmaps = false;
      poses.needsUpdate = true;
      const clips: Record<string, AnimalClip> = {};
      for (const c of a.clips) clips[c.name] = c;
      this.all.set(a.name, { name: a.name, shape, clips, material: animalMaterial(a.size, poses, coats.get(a.name) ?? null, a.name) });
    }
  }
}

function animalMaterial(size: number, poses: THREE.DataTexture, map: THREE.Texture | null, name: AnimalName): THREE.MeshStandardMaterial {
  const thin = name === 'white' || name === 'swallowtail' || name === 'monarch' || name === 'dragonfly';
  const m = new THREE.MeshStandardMaterial({ map, roughness: map ? 0.9 : 0.75, metalness: 0, side: map ? THREE.FrontSide : THREE.DoubleSide });
  m.name = `animal ${name}`;
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uPoses = { value: poses };
    shader.uniforms.uSize = { value: size };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
attribute vec4 joints;
attribute vec4 weights;
attribute vec4 pose;
attribute vec4 coat;
uniform highp sampler2D uPoses;
uniform float uSize;
varying vec3 vCoat;
mat4 jointAt(float joint, float row) {
  int x = int(joint + 0.5) * 3; int y = int(row + 0.5);
  vec4 a = texelFetch(uPoses, ivec2(x, y), 0), b = texelFetch(uPoses, ivec2(x + 1, y), 0), c = texelFetch(uPoses, ivec2(x + 2, y), 0);
  return mat4(a.x, b.x, c.x, 0.0, a.y, b.y, c.y, 0.0, a.z, b.z, c.z, 0.0, a.w, b.w, c.w, 1.0);
}
mat4 jointOf(float joint) { return jointAt(joint, pose.x) * (1.0 - pose.z) + jointAt(joint, pose.y) * pose.z; }`)
      .replace('#include <uv_vertex>', `#include <uv_vertex>
#ifdef USE_MAP
  // Four coats to a picture: this one's quarter of it
  vMapUv = (uv + vec2(mod(pose.w, 2.0), floor(pose.w * 0.5))) * 0.5;
  vCoat = vec3(1.0);
#else
  vCoat = pow(coat.rgb, vec3(2.2));
#endif`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
mat4 posed = jointOf(joints.x) * weights.x;
if (weights.y > 0.0) posed += jointOf(joints.y) * weights.y;
if (weights.z > 0.0) posed += jointOf(joints.z) * weights.z;
if (weights.w > 0.0) posed += jointOf(joints.w) * weights.w;
objectNormal = mat3(posed) * objectNormal;`)
      .replace('#include <begin_vertex>', 'vec3 transformed = (posed * vec4(position.xyz * uSize, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vCoat;')
      .replace('#include <map_fragment>', `#include <map_fragment>\ndiffuseColor.rgb *= vCoat;${thin ? '\ndiffuseColor.rgb *= 1.25;' : ''}`);
  };
  m.customProgramCacheKey = () => `animal${map ? '-coat' : thin ? '-thin' : ''}`;
  underStreetSun(m);
  return m;
}

/** One moment of one movement: the two poses either side of it, and how far between them */
export interface Moment { row: number; next: number; mix: number }

/** `turn`: how many times round the movement (its fraction is where in it they are) */
export function momentOf(clip: AnimalClip, turn: number, out: Moment): Moment {
  const f = (turn - Math.floor(turn)) * clip.frames;
  const a = Math.min(clip.frames - 1, Math.floor(f));
  out.row = clip.row + a;
  out.next = clip.row + ((a + 1) % clip.frames);
  out.mix = f - a;
  return out;
}

interface Batch { mesh: THREE.InstancedMesh; pose: THREE.InstancedBufferAttribute; count: number }

/** Everything drawn this frame, a draw for each kind there is one of */
export class Herd {
  public readonly group: THREE.Group;
  private readonly batches = new Map<AnimalName, Batch>();
  private readonly m = new THREE.Matrix4();
  private readonly p = new THREE.Vector3();
  private readonly q = new THREE.Quaternion();
  private readonly s = new THREE.Vector3();
  private readonly e = new THREE.Euler(0, 0, 0, 'YXZ');

  constructor(group: THREE.Group) {
    this.group = group;
  }

  public begin(): void {
    for (const b of this.batches.values()) b.count = 0;
  }

  /** `pitch`: nose down; `roll`: leaning to their right */
  public draw(name: AnimalName, at: Moment, coat: number, x: number, y: number, z: number, yaw: number, scale: number, pitch = 0, roll = 0): void {
    this.q.setFromEuler(this.e.set(pitch, yaw, roll));
    this.drawAt(name, at, coat, this.m.compose(this.p.set(x, y, z), this.q, this.s.setScalar(scale)));
  }

  public drawAt(name: AnimalName, at: Moment, coat: number, matrix: THREE.Matrix4): void {
    const animal = AnimalLibrary.get(name);
    if (!animal) return;
    let b = this.batches.get(name);
    if (!b || b.count >= b.mesh.instanceMatrix.count) b = this.grow(animal, b);
    const i = b.count++;
    b.mesh.setMatrixAt(i, matrix);
    b.pose.setXYZW(i, at.row, at.next, at.mix, coat);
  }

  public end(): void {
    for (const b of this.batches.values()) {
      b.mesh.count = b.count;
      b.mesh.visible = b.count > 0;
      if (!b.count) continue;
      b.mesh.instanceMatrix.needsUpdate = true;
      b.pose.needsUpdate = true;
    }
  }

  private grow(animal: Animal, old?: Batch): Batch {
    const room = old ? old.mesh.instanceMatrix.count * 2 : 6;
    const geo = new THREE.BufferGeometry();
    for (const [name, attribute] of Object.entries(animal.shape.attributes)) geo.setAttribute(name, attribute);
    geo.setIndex(animal.shape.index);
    const pose = new THREE.InstancedBufferAttribute(new Float32Array(room * 4), 4);
    pose.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('pose', pose);
    const mesh = new THREE.InstancedMesh(geo, animal.material, room);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.name = `animals_${animal.name}`;
    // They move about the whole city: each is looked at by whoever draws it, not by its box
    mesh.frustumCulled = false;
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    mesh.raycast = () => undefined;
    mesh.layers.mask = this.group.layers.mask;
    const batch: Batch = { mesh, pose, count: 0 };
    if (old) {
      (mesh.instanceMatrix.array as Float32Array).set(old.mesh.instanceMatrix.array as Float32Array);
      (pose.array as Float32Array).set(old.pose.array as Float32Array);
      batch.count = old.count;
      this.group.remove(old.mesh);
      old.mesh.dispose();
      for (const name of Object.keys(animal.shape.attributes)) old.mesh.geometry.deleteAttribute(name);
      old.mesh.geometry.setIndex(null);
      old.mesh.geometry.dispose();
    }
    this.group.add(mesh);
    this.batches.set(animal.name, batch);
    return batch;
  }
}
