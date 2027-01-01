import * as THREE from 'three';
import { AssetManager } from '../../../assets/AssetManager';
import { assetUrl } from '../../../assets/assetUrl';
import { startingLevel } from '../../DeviceProfile';
import { COMMON, FIRST } from './Cast';

/** One piece of a person: a head, or a body in its clothes, close to and far off, with its picture */
export interface Piece {
  id: string;
  near: THREE.BufferGeometry;
  far: THREE.BufferGeometry;
  map: THREE.Texture;
  /** Has hair or fringes cut out of its picture */
  cut: boolean;
}

export type Gender = 'male' | 'female';

/** A clip held as every joint's place at each moment, for the graphics card to pose people from */
export interface Clip {
  /** Its first row in the picture of poses, how many, and how many a second */
  row: number;
  frames: number;
  rate: number;
  seconds: number;
}

export interface Moves {
  scene: THREE.Group;
  clips: THREE.AnimationClip[];
  joints: string[];
  /** Turns a joint's vertices from rest: the skeleton's own inverses */
  inverses: THREE.Matrix4[];
  baked: Map<string, Clip>;
  poses: THREE.DataTexture;
  /** The same poses for the processor (still figures are made from them) */
  data: Float32Array;
}

/** Joints far-off shapes are moved by (the first of the list; fingers, face and toes follow these) */
export const FAR_JOINTS = 20;
/** What the crowd is posed from, and how finely (frames a second) */
const CROWD: Record<string, number> = { idle: 6, idle2: 8, idle3: 8, walk: 15, walk2: 15, run: 15, talk: 10, talk2: 10, talk3: 10, listen: 6, laugh: 10, phone: 6, text: 5, dance: 12, dance2: 12, sit: 5, sit_talk: 8, kneel: 4, clap: 12, bag: 5, fall: 6, work: 6 };
/**
 * Movements made from the recorded ones by putting the hands somewhere: a lead held in one hand, a cat held to
 * the chest in both arms, both on the table someone sits at. Where each hand goes is in metres from between the feet, x to their left, z in front.
 */
type At = [number, number, number];
const HANDS: Record<string, { from: string; right: At; left?: At; /** Which way the fingers of each hand lie */ along?: { right: At; left: At } }> = {
  lead: { from: 'walk', right: [-0.27, 0.93, 0.24] },
  lead_idle: { from: 'idle', right: [-0.27, 0.95, 0.2] },
  carry: { from: 'walk', right: [0.07, 1.035, 0.2], left: [0.1, 1.2, 0.285], along: { right: [0.95, 0.12, 0.05], left: [-0.88, -0.12, -0.42] } },
  carry_idle: { from: 'idle', right: [0.07, 1.035, 0.2], left: [0.1, 1.2, 0.285], along: { right: [0.95, 0.12, 0.05], left: [-0.88, -0.12, -0.42] } },
  desk: { from: 'sit', right: [-0.13, 0.86, 0.27], left: [0.13, 0.86, 0.29], along: { right: [0.25, -0.15, 0.95], left: [-0.25, -0.15, 0.95] } },
};
/** Metres made in one stride of each walk (measured from the recordings) */
export const STRIDE: Record<Gender, Record<string, number>> = {
  male: { walk: 1.638, walk2: 1.386, run: 2.593, sprint: 3.585 },
  female: { walk: 1.507, walk2: 1.336, run: 2.218, sprint: 3.565 },
};
/** The recordings' people, to the height the game's people are */
export const SIZE: Record<Gender, number> = { male: 0.985, female: 0.965 };

const plainFloats = (g: THREE.BufferGeometry, m: THREE.Matrix4): THREE.BufferGeometry => {
  // The file keeps shapes in small whole numbers and one matrix that sizes them: as metres from here on
  const p = g.getAttribute('position');
  const out = new Float32Array(p.count * 3);
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) v.fromBufferAttribute(p, i).applyMatrix4(m).toArray(out, i * 3);
  const next = new THREE.BufferGeometry();
  next.setAttribute('position', new THREE.BufferAttribute(out, 3));
  next.setAttribute('normal', g.getAttribute('normal'));
  next.setAttribute('uv', g.getAttribute('uv'));
  next.setAttribute('skinIndex', g.getAttribute('skinIndex'));
  next.setAttribute('skinWeight', g.getAttribute('skinWeight'));
  next.setAttribute('part', g.getAttribute('_part'));
  next.setIndex(g.getIndex());
  // Roomy enough for every pose
  next.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.95, 0), 1.7);
  next.boundingBox = new THREE.Box3(new THREE.Vector3(-1.4, -0.2, -1.6), new THREE.Vector3(1.4, 2.3, 1.6));
  return next;
};

export class PeopleLibrary {
  private static pieces = new Map<string, Piece>();
  private static wanted = new Map<string, Promise<Piece | null>>();
  private static queue: Array<{ id: string; done: (p: Piece | null) => void }> = [];
  private static busy = 0;
  private static lastAt = -Infinity;
  private static moves: Partial<Record<Gender, Moves>> = {};
  private static starting: Promise<void> | null = null;
  /** Milliseconds between two new pieces once the game is played, so that a street walked into never asks for ten at once */
  public static gapMs = 0;

  public static movesOf(gender: Gender): Moves | null {
    return this.moves[gender] ?? null;
  }

  public static get ready(): boolean {
    return !!this.moves.male && !!this.moves.female && this.pieces.has('m1') && this.pieces.has('m_tee') && this.pieces.has('f1') && this.pieces.has('f_blouse');
  }

  /** The movements, and enough people to fill a street until the rest come */
  public static prepare(): Promise<void> {
    this.starting ??= (async () => {
      const first = [...FIRST.male.heads, ...FIRST.male.bodies, ...FIRST.female.heads, ...FIRST.female.bodies];
      await Promise.all([
        ...(['male', 'female'] as const).map(async (g) => {
          const gltf = await AssetManager.getInstance().loadGLTF(assetUrl(`models/people/moves_${g[0]}.glb`));
          if (gltf) this.moves[g] = bakeMoves(gltf.scene, gltf.animations);
        }),
        ...first.map((id) => this.load(id)),
      ]);
      for (const id of COMMON) void this.load(id);
    })();
    return this.starting;
  }

  /** This piece if it has come; asks for it if not */
  public static get(id: string): Piece | null {
    const hit = this.pieces.get(id);
    if (!hit && !this.wanted.has(id)) void this.load(id, true);
    return hit ?? null;
  }

  public static load(id: string, soon = false): Promise<Piece | null> {
    let p = this.wanted.get(id);
    if (!p) {
      p = new Promise((done) => {
        const job = { id, done };
        if (soon) this.queue.unshift(job);
        else this.queue.push(job);
      });
      this.wanted.set(id, p);
      this.pump();
    }
    return p;
  }

  private static pump(): void {
    if (!this.queue.length || this.busy >= (this.gapMs ? 1 : 6)) return;
    const wait = this.gapMs - (performance.now() - this.lastAt);
    if (wait > 0) {
      setTimeout(() => this.pump(), wait + 5);
      return;
    }
    const job = this.queue.shift()!;
    this.busy += 1;
    this.lastAt = performance.now();
    void this.fetch(job.id).catch(() => null).then((piece) => {
      this.busy -= 1;
      if (piece) this.pieces.set(job.id, piece);
      job.done(piece);
      this.pump();
    });
    this.pump();
  }

  private static async fetch(id: string): Promise<Piece | null> {
    const gltf = await AssetManager.getInstance().loadGLTF(assetUrl(`models/people/${id}.glb`));
    if (!gltf) return null;
    const scene = gltf.scene as THREE.Group;
    scene.updateMatrixWorld(true);
    const near = scene.getObjectByName('near') as THREE.Mesh, far = scene.getObjectByName('far') as THREE.Mesh;
    const material = near.material as THREE.MeshStandardMaterial;
    const map = material.map!;
    const level = startingLevel();
    // Phones hold these pictures at half the size: a person on them is never drawn bigger than that
    if ((level === 'veryLow' || level === 'low') && typeof createImageBitmap === 'function') {
      const image = map.image as ImageBitmap;
      try {
        map.image = await createImageBitmap(image, { resizeWidth: image.width / 2, resizeHeight: image.height / 2, resizeQuality: 'medium', premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
        (map.source as THREE.Source<ImageBitmap>).data = map.image as ImageBitmap;
        image.close?.();
      } catch {
        /* drawn at full size */
      }
    }
    map.anisotropy = level === 'veryLow' ? 1 : 4;
    map.needsUpdate = true;
    return { id, near: plainFloats(near.geometry, near.matrixWorld), far: plainFloats(far.geometry, far.matrixWorld), map, cut: material.alphaTest > 0 };
  }
}

/** Every joint of every moment of the crowd's clips, as three rows of a matrix each, in one picture */
function bakeMoves(scene: THREE.Group, clips: THREE.AnimationClip[]): Moves {
  scene.updateMatrixWorld(true);
  const order: THREE.Object3D[] = [];
  const names: string[] = [];
  // The joints in the order the shapes number them
  const byName = new Map<string, THREE.Object3D>();
  scene.traverse((o) => { if (o.name) byName.set(o.name, o); });
  for (const n of JOINTS) {
    const o = byName.get(n);
    if (!o) throw new Error(`people: no joint ${n}`);
    order.push(o);
    names.push(n);
  }
  const count = order.length;
  const parent = order.map((o) => order.indexOf(o.parent as THREE.Object3D));
  const inverses = order.map((o) => o.matrixWorld.clone().invert());
  const baked = new Map<string, Clip>();
  let rows = 0;
  for (const clip of clips) {
    const rate = CROWD[clip.name];
    if (!rate) continue;
    const frames = Math.max(2, Math.round(clip.duration * rate));
    baked.set(clip.name, { row: rows, frames, rate: frames / clip.duration, seconds: clip.duration });
    rows += frames;
  }
  for (const [name, h] of Object.entries(HANDS)) {
    const own = baked.get(h.from);
    if (!own) continue;
    baked.set(name, { ...own, row: rows });
    rows += own.frames;
  }
  const width = count * 3;
  const data = new Float32Array(width * rows * 4);
  const rest = order.map((o) => ({ p: o.position.clone(), q: o.quaternion.clone() }));
  const world = order.map(() => new THREE.Matrix4());
  const m = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1);
  const jobs = [...clips.map((clip) => ({ clip, as: clip.name })), ...Object.entries(HANDS).flatMap(([as, h]) => { const clip = clips.find((c) => c.name === h.from); return clip ? [{ clip, as }] : []; })];
  const arms = (['r', 'l'] as const).map((s) => {
    const upper = names.indexOf(`upperarm_${s}`), lower = names.indexOf(`lowerarm_${s}`), hand = names.indexOf(`hand_${s}`);
    const under = (root: number) => names.map((_, j) => j).filter((j) => { for (let k = j; k >= 0; k = parent[k]) if (k === root) return true; return false; });
    return { upper, lower, hand, palm: names.indexOf(`middle_01_${s}`), all: under(upper), fore: under(lower), fingers: under(hand) };
  });
  const S = new THREE.Vector3(), E = new THREE.Vector3(), H = new THREE.Vector3(), T = new THREE.Vector3(), N = new THREE.Vector3(), P = new THREE.Vector3(), q2 = new THREE.Quaternion(), about = new THREE.Matrix4();
  /** Turns the joints in `list` about `at` so that `from` points as `to` does */
  const swing = (list: number[], at: THREE.Vector3, from: THREE.Vector3, to: THREE.Vector3) => {
    q2.setFromUnitVectors(from.normalize(), to.normalize());
    about.makeRotationFromQuaternion(q2);
    about.setPosition(P.copy(at).sub(from.copy(at).applyQuaternion(q2)));
    for (const j of list) world[j].premultiply(about);
  };
  /** Puts a hand at a place by bending that arm: the elbow goes down and out */
  const reach = (arm: (typeof arms)[number], to: At, out: number, fingers?: At) => {
    S.setFromMatrixPosition(world[arm.upper]);
    E.setFromMatrixPosition(world[arm.lower]);
    H.setFromMatrixPosition(world[arm.hand]);
    const l1 = S.distanceTo(E), l2 = E.distanceTo(H);
    T.set(...to).sub(S);
    const d = Math.min(T.length(), (l1 + l2) * 0.995);
    T.normalize();
    const along = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
    N.set(out * 0.6, -1, -0.25);
    N.addScaledVector(T, -N.dot(T)).normalize();
    const elbow = new THREE.Vector3().copy(S).addScaledVector(T, along).addScaledVector(N, Math.sqrt(Math.max(0, l1 * l1 - along * along)));
    const goal = new THREE.Vector3().copy(S).addScaledVector(T, d);
    swing(arm.all, S, E.clone().sub(S), elbow.clone().sub(S));
    H.setFromMatrixPosition(world[arm.hand]);
    swing(arm.fore, elbow, H.clone().sub(elbow), goal.clone().sub(elbow));
    if (fingers) swing(arm.fingers, goal, T.setFromMatrixPosition(world[arm.palm]).clone().sub(goal), new THREE.Vector3(...fingers));
  };
  for (const { clip, as } of jobs) {
    const at = baked.get(as);
    if (!at) continue;
    const hands = HANDS[as];
    const turn: Array<THREE.Interpolant | null> = new Array(count).fill(null);
    let move: THREE.Interpolant | null = null;
    for (const track of clip.tracks) {
      const dot = track.name.lastIndexOf('.');
      const j = names.indexOf(track.name.slice(0, dot));
      const make = (track as unknown as { createInterpolant: () => THREE.Interpolant }).createInterpolant();
      if (track.name.endsWith('.quaternion')) turn[j] = make;
      else if (track.name.endsWith('.position') && j === 0) move = make;
    }
    for (let f = 0; f < at.frames; f++) {
      const t = f / at.rate;
      for (let j = 0; j < count; j++) {
        const r = turn[j]?.evaluate(t);
        if (r) q.set(r[0], r[1], r[2], r[3]).normalize();
        else q.copy(rest[j].q);
        p.copy(rest[j].p);
        if (j === 0 && move) {
          const v = move.evaluate(t);
          p.set(v[0], v[1], v[2]);
        }
        world[j].compose(p, q, one);
        if (parent[j] >= 0) world[j].premultiply(world[parent[j]]);
      }
      if (hands) {
        // The hands go with the chest, so that they are not held stock still as the rest of them walks
        const sway = world[names.indexOf('spine_03')].elements;
        const go = (h: At): At => [h[0] + sway[12] * 0.8, h[1] + (sway[13] - 1.2) * 0.4, h[2] + sway[14] * 0.8];
        reach(arms[0], go(hands.right), -1, hands.along?.right);
        if (hands.left) reach(arms[1], go(hands.left), 1, hands.along?.left);
      }
      for (let j = 0; j < count; j++) {
        m.multiplyMatrices(world[j], inverses[j]);
        const e = m.elements;
        let k = ((at.row + f) * width + j * 3) * 4;
        for (let r2 = 0; r2 < 3; r2++) {
          data[k++] = e[r2];
          data[k++] = e[r2 + 4];
          data[k++] = e[r2 + 8];
          data[k++] = e[r2 + 12];
        }
      }
    }
  }
  const half = new Uint16Array(data.length);
  for (let i = 0; i < data.length; i++) half[i] = THREE.DataUtils.toHalfFloat(data[i]);
  const poses = new THREE.DataTexture(half, width, rows, THREE.RGBAFormat, THREE.HalfFloatType);
  poses.minFilter = poses.magFilter = THREE.NearestFilter;
  poses.generateMipmaps = false;
  poses.needsUpdate = true;
  return { scene, clips, joints: names, inverses, baked, poses, data };
}

const side = (s: string) => [
  `ball_${s}`, ...['thumb', 'index', 'middle', 'ring', 'pinky'].flatMap((f) => [1, 2, 3].map((n) => `${f}_0${n}_${s}`)),
];
/** The skeleton's joints, as numbered in the shapes (tools/people/rig.mjs) */
export const JOINTS: string[] = [
  'pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'Head',
  ...['l', 'r'].flatMap((s) => [`thigh_${s}`, `calf_${s}`, `foot_${s}`, `clavicle_${s}`, `upperarm_${s}`, `lowerarm_${s}`, `hand_${s}`]),
  ...side('l'), ...side('r'), 'jaw', 'lid_l', 'lid_r', 'eye_l', 'eye_r',
];
