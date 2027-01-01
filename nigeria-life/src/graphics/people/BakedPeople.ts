import * as THREE from 'three';
import type { StreetLook } from './SkinnedCharacter';
import { buildOf } from './SkinnedCrowd';
import { RigRegistry } from './RigRegistry';
import { SIT_FORWARD } from './SitFit';
import { setPersonBaker } from '../MeshBaker';
import { castFor, rollOf, underHat, FIRST, type CastMember } from './real/Cast';
import { PeopleLibrary, SIZE, STRIDE, type Clip, type Gender, type Moves, type Piece } from './real/PeopleLibrary';
import { crowdMaterial } from './real/PeopleMaterial';

/**
 * The crowd: everyone who has no skeleton of their own (see SkinnedCrowd), drawn as the lifelike people
 * and moved by recorded movements. The movements are held in one picture on the graphics card, which poses
 * each person itself; the processor only says who, where, and at what moment of which movement. Everyone
 * in the same clothes is drawn in one go, and so is everyone with the same face: in full close to the
 * camera, and in about a thousand triangles further off, with the same picture on both.
 */
export type BakedMode = 'walk' | 'idle' | 'talk' | 'dance' | 'sit' | 'down' | 'kneel' | 'lead' | 'lead_idle' | 'carry' | 'carry_idle' | 'work' | 'desk';

/** The movements each action is taken from: people doing the same thing are not doing it alike */
const MOVES: Record<BakedMode, string[]> = { walk: ['walk', 'walk', 'walk2'], idle: ['idle', 'idle', 'idle3', 'idle2', 'phone', 'text'], talk: ['talk', 'talk2', 'listen', 'talk3', 'laugh'], dance: ['dance', 'dance2'], sit: ['sit', 'sit', 'sit_talk'], down: ['fall'], kneel: ['kneel'], lead: ['lead'], lead_idle: ['lead_idle'], carry: ['carry'], carry_idle: ['carry_idle'], work: ['work'], desk: ['desk'] };
const COLOURS = ['P_SKIN', 'P_TOP', 'P_BOTTOM', 'P_SECOND', 'P_THIRD'] as const;

interface Batch {
  mesh: THREE.InstancedMesh;
  pose: THREE.InstancedBufferAttribute;
  colours: THREE.InstancedBufferAttribute[];
  count: number;
  /** Whose colours each slot holds (only written when someone else takes the slot) */
  keys: Array<string | number | undefined>;
  dirty: boolean;
}

const UP = new THREE.Vector3(0, 1, 0);
const HAND = new THREE.Vector3();
const M4 = new THREE.Matrix4();

export class BakedPeople {
  /** Within this many metres of the camera people are drawn in full (set by the graphics setting) */
  public static fullWithin = 9;
  /** Where the camera is, for that */
  public static readonly eye = new THREE.Vector3(0, 1e6, 0);
  private static baking = false;
  private static materials = new Map<string, THREE.MeshStandardMaterial>();

  /** Loads the movements and the first people once, for every crowd there is */
  public static prepare(): Promise<void> {
    return PeopleLibrary.prepare().then(() => {
      // From now on a procedural person baked into a still mesh anywhere is baked as one of these
      if (BakedPeople.ready && !BakedPeople.baking) {
        BakedPeople.baking = true;
        setPersonBaker((obj, alone) => BakedPeople.statueFor(obj, alone));
      }
    });
  }

  public static get ready(): boolean {
    return PeopleLibrary.ready;
  }

  /** Milliseconds between two new people brought in, once the game is being played (0: as fast as they come) */
  public static set bakeGapMs(ms: number) {
    PeopleLibrary.gapMs = ms;
  }

  public static get bakeGapMs(): number {
    return PeopleLibrary.gapMs;
  }

  private readonly batches = new Map<string, Batch>();
  private readonly cast = new Map<string | number, CastMember>();
  private readonly m = new THREE.Matrix4();
  private readonly p = new THREE.Vector3();
  private readonly q = new THREE.Quaternion();
  private readonly s = new THREE.Vector3();
  private readonly at = new THREE.Vector3();

  public readonly group: THREE.Group;
  /** People drawn this frame (each is a body, a head and perhaps a hat) */
  public drawn = 0;

  constructor(group: THREE.Group) {
    this.group = group;
    void BakedPeople.prepare();
  }

  /** Before drawing a frame's people */
  public begin(): void {
    for (const b of this.batches.values()) b.count = 0;
    this.drawn = 0;
    this.group.worldToLocal(this.at.copy(BakedPeople.eye));
  }

  /**
   * Where someone's right hand is, for what they hold in it: written into `out`, measured from between their
   * feet as they face (drawn by the same numbers as `draw`, so the hand and what is in it never part).
   */
  public static handOf(id: number, female: boolean, scale: number, mode: BakedMode, cycle: number, to: THREE.Vector3): boolean {
    const gender: Gender = female ? 'female' : 'male';
    const moves = PeopleLibrary.movesOf(gender);
    const name = MOVES[mode][0], clip = moves?.baked.get(name);
    if (!moves || !clip) return false;
    const [row, next, mix] = moment(clip, mode, name, gender, cycle, id);
    const j = moves.joints.indexOf('hand_r'), rest = HAND.setFromMatrixPosition(M4.copy(moves.inverses[j]).invert());
    const at = (r: number, k: number) => { const e = (r * moves.joints.length + j) * 12 + k * 4, d = moves.data; return d[e] * rest.x + d[e + 1] * rest.y + d[e + 2] * rest.z + d[e + 3]; };
    const [width] = buildOf(id), size = scale * SIZE[gender];
    const x = at(row, 0) * (1 - mix) + at(next, 0) * mix, y = at(row, 1) * (1 - mix) + at(next, 1) * mix, z = at(row, 2) * (1 - mix) + at(next, 2) * mix;
    to.set(x * size * width, y * size, z * size * width);
    return true;
  }

  /**
   * Draws one person standing at (x, y, z) facing `yaw`, `cycle` turns into their stride (1 is one full
   * stride of both legs, 1.2 m at their height). Everything else runs on the clock.
   * `lookKey` names the look (the same key, the same look). False until the people have loaded.
   */
  public draw(id: number, look: StreetLook, lookKey: string | number, x: number, y: number, z: number, yaw: number, scale: number, mode: BakedMode, cycle: number): boolean {
    const gender: Gender = look.gender === 'female' ? 'female' : 'male';
    const moves = PeopleLibrary.movesOf(gender);
    if (!moves) return false;
    let who = this.cast.get(lookKey);
    if (!who) {
      who = castFor(look, id);
      // Everyone has their own look (and a new one when they change): the oldest are let go
      if (this.cast.size > 4000) this.cast.clear();
      this.cast.set(lookKey, who);
    }
    const body = pieceOf(who.body, gender, 'bodies', id), head = pieceOf(who.head, gender, 'heads', id);
    if (!body || !head) return false;
    this.drawn += 1;

    const list = MOVES[mode];
    const name = list[Math.floor(rollOf(id, 11) * list.length)];
    const clip = moves.baked.get(name) ?? moves.baked.get('idle')!;
    const [row, next, mix] = moment(clip, mode, name, gender, cycle, id);

    const [width] = buildOf(id);
    const size = scale * SIZE[gender];
    this.p.set(x, y, z);
    if (mode === 'sit' || mode === 'desk') {
      this.p.x += Math.sin(yaw) * SIT_FORWARD * scale;
      this.p.z += Math.cos(yaw) * SIT_FORWARD * scale;
    }
    const near = this.p.distanceToSquared(this.at) < BakedPeople.fullWithin * BakedPeople.fullWithin;
    this.q.setFromAxisAngle(UP, yaw);
    this.s.set(size * width, size, size * width);
    this.m.compose(this.p, this.q, this.s);
    this.put(body, near, moves, who, lookKey, row, next, mix, who.print);
    const hat = who.hat ? PeopleLibrary.get(who.hat.piece) : null;
    this.put(head, near, moves, who, lookKey, row, next, mix, hat ? underHat(who) : 0);
    if (hat) this.put(hat, near, moves, who.hat!.who, lookKey, row, next, mix, 0);
    return true;
  }

  private put(piece: Piece, near: boolean, moves: Moves, who: CastMember, lookKey: string | number, row: number, next: number, mix: number, print: number): void {
    const key = near ? piece.id : `${piece.id}|far`;
    let b = this.batches.get(key);
    if (!b || b.count >= b.mesh.instanceMatrix.count) b = this.grow(key, near ? piece.near : piece.far, piece, moves, b);
    const i = b.count++;
    b.mesh.setMatrixAt(i, this.m);
    b.pose.setXYZW(i, row, next, mix, print);
    if (b.keys[i] !== lookKey) {
      b.keys[i] = lookKey;
      const colours = [who.skin, who.top, who.bottom, who.second, who.third];
      for (let c = 0; c < 5; c++) b.colours[c].setXYZ(i, colours[c].r, colours[c].g, colours[c].b);
      b.dirty = true;
    }
  }

  /** After drawing: what nobody wears this frame is hidden (no draw call) */
  public end(): void {
    for (const b of this.batches.values()) {
      b.mesh.count = b.count;
      b.mesh.visible = b.count > 0;
      if (!b.count) continue;
      b.mesh.instanceMatrix.clearUpdateRanges();
      b.mesh.instanceMatrix.addUpdateRange(0, b.count * 16);
      b.mesh.instanceMatrix.needsUpdate = true;
      b.pose.clearUpdateRanges();
      b.pose.addUpdateRange(0, b.count * 4);
      b.pose.needsUpdate = true;
      if (b.dirty) for (const c of b.colours) c.needsUpdate = true;
      b.dirty = false;
    }
  }

  /** Hides everyone (the city left) */
  public clear(): void {
    this.begin();
    this.end();
  }

  /** A batch for this piece, made (or made bigger, keeping who is in it) */
  private grow(key: string, shape: THREE.BufferGeometry, piece: Piece, moves: Moves, old?: Batch): Batch {
    const room = old ? old.mesh.instanceMatrix.count * 2 : 8;
    // The shape is shared; each batch only has its own people's numbers beside it
    const geo = new THREE.BufferGeometry();
    for (const [name, attribute] of Object.entries(shape.attributes)) geo.setAttribute(name, attribute);
    geo.setIndex(shape.index);
    const pose = new THREE.InstancedBufferAttribute(new Float32Array(room * 4), 4).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute;
    geo.setAttribute('pose', pose);
    const colours = COLOURS.map((name) => {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(room * 3), 3);
      a.setUsage(THREE.DynamicDrawUsage);
      geo.setAttribute(name, a);
      return a;
    });
    let material = BakedPeople.materials.get(piece.id);
    if (!material) {
      material = crowdMaterial(piece, moves.poses);
      BakedPeople.materials.set(piece.id, material);
    }
    const mesh = new THREE.InstancedMesh(geo, material, room);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    mesh.name = `crowd_${key}`;
    mesh.layers.mask = this.group.layers.mask;
    const batch: Batch = { mesh, pose, colours, count: 0, keys: [], dirty: true };
    if (old) {
      (mesh.instanceMatrix.array as Float32Array).set(old.mesh.instanceMatrix.array as Float32Array);
      (pose.array as Float32Array).set(old.pose.array as Float32Array);
      colours.forEach((c, i) => (c.array as Float32Array).set(old.colours[i].array as Float32Array));
      batch.count = old.count;
      batch.keys = old.keys.slice();
      this.group.remove(old.mesh);
      old.mesh.dispose();
      // (the shape's own numbers stay on the card: the new batch draws with them)
      for (const name of Object.keys(shape.attributes)) old.mesh.geometry.deleteAttribute(name);
      old.mesh.geometry.setIndex(null);
      old.mesh.geometry.dispose();
    }
    this.group.add(mesh);
    this.batches.set(key, batch);
    return batch;
  }

  private static pictures = new Map<string, { px: Uint8ClampedArray; size: number }>();
  private static posed = new Map<string, { position: Float32Array; normal: Float32Array; hip: number }>();

  /**
   * A procedural person (a rig's group) about to be baked into a still mesh, as one of these people: standing,
   * or seated (legs raised) with their hips where the rig's are, so whatever lowers it onto a seat still does.
   * With `userData.stride` (0 to 1) on the rig's group, at that moment of a walk.
   * Full detail for one person baked on their own; less for one among many (a carriage, a congregation).
   */
  public static statueFor(obj: THREE.Object3D, alone: boolean): THREE.BufferGeometry | null {
    const entry = RigRegistry.entryOfGroup(obj);
    const rig = entry?.rig.deref();
    if (!entry || !rig) return null;
    const look = entry.look as StreetLook;
    const gender: Gender = look.gender === 'female' ? 'female' : 'male';
    const moves = PeopleLibrary.movesOf(gender);
    if (!moves) return null;
    const seated = (rig.leftLeg.rotation.x + rig.rightLeg.rotation.x) / 2 < -0.9;
    const stride = rig.group.userData.stride as number | undefined;
    const who = castFor({ ...look, gender }, entry.id);
    const body = pieceOf(who.body, gender, 'bodies', entry.id), head = pieceOf(who.head, gender, 'heads', entry.id);
    if (!body || !head) return null;
    const hat = who.hat ? PeopleLibrary.get(who.hat.piece) : null;
    const parts = [body, head, ...(hat ? [hat] : [])].map((piece) => {
      const key = `${piece.id}|${seated}|${alone}|${stride ?? ''}`;
      let still = BakedPeople.posed.get(key);
      if (!still) {
        still = pose(alone ? piece.near : piece.far, moves, seated ? 'sit' : stride === undefined ? 'idle' : 'walk', SIZE[gender], stride);
        BakedPeople.posed.set(key, still);
      }
      return { still, shape: alone ? piece.near : piece.far, piece };
    });
    let n = 0;
    for (const p of parts) n += p.shape.index!.count;
    const position = new Float32Array(n * 3), normal = new Float32Array(n * 3), colour = new Float32Array(n * 3);
    let lift = 0, forward = 0;
    if (seated) {
      obj.updateWorldMatrix(true, true);
      const hip = obj.worldToLocal(rig.leftLeg.getWorldPosition(new THREE.Vector3())).y;
      lift = hip - parts[0].still.hip;
      // In a vehicle's seat the figure is fitted by the vehicle, from the clip as it is
      forward = rig.group.userData.vehicleSeat ? 0 : SIT_FORWARD;
    }
    let k = 0;
    const linear = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
    const white = new THREE.Color(1, 1, 1);
    for (const { still, shape, piece } of parts) {
      const tints = [white, who.skin, piece === hat ? who.hat!.who.top : who.top, who.bottom];
      const index = shape.index!, uv = shape.getAttribute('uv'), part = shape.getAttribute('part');
      const picture = this.pictureOf(piece);
      for (let i = 0; i < index.count; i++, k += 3) {
        const v = index.getX(i);
        position[k] = still.position[v * 3];
        position[k + 1] = still.position[v * 3 + 1] + lift;
        position[k + 2] = still.position[v * 3 + 2] + forward;
        normal.set(still.normal.subarray(v * 3, v * 3 + 3), k);
        const px = Math.min(picture.size - 1, Math.floor(uv.getX(v) * picture.size)), py = Math.min(picture.size - 1, Math.floor(uv.getY(v) * picture.size));
        const at = (py * picture.size + px) * 4;
        const tint = tints[Math.round(part.getX(v))];
        colour[k] = linear(picture.px[at] / 255) * tint.r;
        colour[k + 1] = linear(picture.px[at + 1] / 255) * tint.g;
        colour[k + 2] = linear(picture.px[at + 2] / 255) * tint.b;
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(colour, 3));
    return geometry;
  }

  /** A piece's picture, small, for its colours (a still figure is coloured point by point) */
  private static pictureOf(piece: Piece): { px: Uint8ClampedArray; size: number } {
    let hit = this.pictures.get(piece.id);
    if (!hit) {
      const size = 256;
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = size;
      const c = canvas.getContext('2d', { willReadFrequently: true })!;
      c.drawImage(piece.map.image as CanvasImageSource, 0, 0, size, size);
      hit = { px: c.getImageData(0, 0, size, size).data, size };
      this.pictures.set(piece.id, hit);
    }
    return hit;
  }
}

/** Someone's own head or clothes, or until those have come, one of the first there were */
function pieceOf(id: string, gender: Gender, kind: 'heads' | 'bodies', who: number): Piece | null {
  const own = PeopleLibrary.get(id);
  if (own) return own;
  const list = FIRST[gender][kind];
  return PeopleLibrary.get(list[who % list.length]) ?? PeopleLibrary.get(list[0]);
}

/** The two rows of poses either side of this moment, and how far between them it is */
const out: [number, number, number] = [0, 0, 0];
function moment(clip: Clip, mode: BakedMode, name: string, gender: Gender, cycle: number, id: number): [number, number, number] {
  let turn: number;
  if (mode === 'down') {
    out[0] = out[1] = clip.row + clip.frames - 1;
    out[2] = 0;
    return out;
  }
  // A walk by the way made (so feet stay where they are put); the rest by the clock, each in their own time
  if (mode === 'walk' || mode === 'lead' || mode === 'carry') turn = (cycle * 1.2) / (STRIDE[gender][name] ?? STRIDE[gender].walk);
  else turn = (performance.now() / 1000 / clip.seconds) * (0.92 + rollOf(id, 12) * 0.16) + rollOf(id, 13);
  turn -= Math.floor(turn);
  const f = turn * clip.frames;
  const a = Math.min(clip.frames - 1, Math.floor(f));
  out[0] = clip.row + a;
  out[1] = clip.row + ((a + 1) % clip.frames);
  out[2] = f - a;
  return out;
}

/** A shape posed in the middle of a clip (or `turn` of the way through it), in metres */
function pose(shape: THREE.BufferGeometry, moves: Moves, name: string, size: number, turn = 0.5): { position: Float32Array; normal: Float32Array; hip: number } {
  const clip = moves.baked.get(name)!;
  const row = (clip.row + Math.floor(clip.frames * turn)) * moves.joints.length * 12;
  const p = shape.getAttribute('position'), n = shape.getAttribute('normal'), si = shape.getAttribute('skinIndex'), sw = shape.getAttribute('skinWeight');
  const position = new Float32Array(p.count * 3), normal = new Float32Array(p.count * 3);
  const d = moves.data;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = n.getX(i), b = n.getY(i), c = n.getZ(i);
    for (let k = 0; k < 4; k++) {
      const w = sw.getComponent(i, k);
      if (!w) continue;
      const j = row + si.getComponent(i, k) * 12;
      for (let r = 0; r < 3; r++) {
        const e = j + r * 4;
        position[i * 3 + r] += w * (d[e] * x + d[e + 1] * y + d[e + 2] * z + d[e + 3]) * size;
        normal[i * 3 + r] += w * (d[e] * a + d[e + 1] * b + d[e + 2] * c);
      }
    }
    const l = Math.hypot(normal[i * 3], normal[i * 3 + 1], normal[i * 3 + 2]) || 1;
    normal[i * 3] /= l;
    normal[i * 3 + 1] /= l;
    normal[i * 3 + 2] /= l;
  }
  // The hips' own height in this pose
  const rest = moves.inverses[0].clone().invert().elements;
  const hip = (d[row + 4] * rest[12] + d[row + 5] * rest[13] + d[row + 6] * rest[14] + d[row + 7]) * size;
  return { position, normal, hip };
}
