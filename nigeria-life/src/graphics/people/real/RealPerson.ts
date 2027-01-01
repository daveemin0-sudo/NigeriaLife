import * as THREE from 'three';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { movement, type SkinnedCharacterHandle, type StreetLook } from '../SkinnedCharacter';
import { WARDROBE_CATALOGUE, type CharacterConfig } from '../../../player/CharacterCustomization';
import type { Uniform } from '../../../jobs/Uniforms';
import { castFor, faceOf, underHat, FIRST, type CastMember } from './Cast';
import { JOINTS, PeopleLibrary, SIZE, STRIDE, type Gender, type Piece } from './PeopleLibrary';
import { personMaterial, recolour, styleClothes } from './PeopleMaterial';

/**
 * One of the lifelike people on a skeleton of their own: for whoever is close, is directed (sat down, sent
 * to pray, driving), or needs to go smoothly from one thing to the next. They blink, and their mouth moves
 * as they talk.
 */
const dressers = new WeakMap<THREE.Object3D, (look: StreetLook, id?: number, face?: string) => void>();

/** Dresses one of these people for a look, with a face of their own if one is named (false: not one of them) */
export function wearLook(root: THREE.Object3D, look: StreetLook, id?: number, face?: string): boolean {
  const dress = dressers.get(root);
  dress?.(look, id, face);
  return !!dress;
}

/** The clips under the names the game asks for them by */
const NAMES: Record<string, string> = { phone: 'phone_call' };

/** A number for someone known only by how they look */
const numberOf = (look: StreetLook): number => {
  const s = `${look.skinTone ?? ''}|${look.hairColor ?? ''}|${look.outfit ?? ''}|${look.outfitColor ?? ''}`;
  let h = 7;
  for (let i = 0; i < s.length; i++) h = (Math.imul(h, 31) + s.charCodeAt(i)) | 0;
  return h >>> 0;
};

/** What the player has on, as a look */
export function lookOf(cfg: CharacterConfig, uniform?: Uniform | null): StreetLook {
  const item = (id?: string) => (id ? WARDROBE_CATALOGUE.find((i) => i.id === id) : undefined);
  const top = item(cfg.topId), bottom = item(cfg.bottomId), shoes = item(cfg.shoesId), hat = item(cfg.headwearId);
  const gender: Gender = cfg.gender === 'female' ? 'female' : 'male';
  if (uniform) return { gender, skinTone: cfg.skinTone, outfit: uniform.outfit, outfitColor: uniform.colour, trousersColor: uniform.trousers, hat: uniform.hat, hatColor: uniform.hatColour };
  const trousers = typeof cfg.trousersColor === 'string' ? new THREE.Color(cfg.trousersColor).getHex() : 0x1e293b;
  return {
    gender, skinTone: cfg.skinTone, hairColor: cfg.hairColor,
    outfit: top?.styleKey ?? (gender === 'female' ? 'casual_blouse' : 'casual_tee'), outfitColor: top?.color, secondColor: top?.secondaryColor,
    bottom: bottom?.styleKey, trousersColor: bottom?.color ?? trousers, shoes: shoes?.styleKey, shoeColor: shoes?.color,
    hat: hat?.styleKey, hatColor: hat?.color, styles: cfg.clothingStyles,
  };
}

/** One point at the waist: what a hat or a face not yet come is, so that whoever measures the person finds something */
const NOTHING_ON = new THREE.BufferGeometry();
NOTHING_ON.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0.95, 0]), 3));
NOTHING_ON.setAttribute('normal', new THREE.BufferAttribute(new Float32Array([0, 1, 0]), 3));
NOTHING_ON.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(2), 2));
NOTHING_ON.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint16Array(4), 4));
NOTHING_ON.setAttribute('skinWeight', new THREE.BufferAttribute(new Float32Array([1, 0, 0, 0]), 4));
NOTHING_ON.setIndex([0, 0, 0]);

const WIDE: Record<string, number> = { slim: 0.94, average: 1, broad: 1.07 };

/** The player's own body: their face, their clothes with whatever they did to them, dressed again in place */
export async function loadSelf(gender: Gender, config: CharacterConfig, uniform?: Uniform | null): Promise<SkinnedCharacterHandle | null> {
  return loadPerson(gender, undefined, { config, uniform: uniform ?? null });
}

export async function loadPerson(gender: Gender, first?: StreetLook, self?: { config: CharacterConfig; uniform: Uniform | null }): Promise<SkinnedCharacterHandle | null> {
  await PeopleLibrary.prepare();
  const moves = PeopleLibrary.movesOf(gender);
  if (!moves) return null;
  const root = new THREE.Group();
  root.name = `person_${gender}`;
  const scene = SkeletonUtils.clone(moves.scene) as THREE.Group;
  scene.userData.animations = moves.clips.map((c) => {
    if (!NAMES[c.name]) return c;
    const named = c.clone();
    named.name = NAMES[c.name];
    return named;
  });
  root.add(scene);
  root.scale.setScalar(SIZE[gender]);
  const bones = JOINTS.map((n) => scene.getObjectByName(n) as THREE.Bone);
  const skeleton = new THREE.Skeleton(bones, moves.inverses);
  const worn: Array<{ mesh: THREE.SkinnedMesh; id: string }> = [];
  const make = (name: string) => {
    const mesh = new THREE.SkinnedMesh(NOTHING_ON, new THREE.MeshStandardMaterial());
    mesh.name = name;
    mesh.visible = false;
    mesh.receiveShadow = true;
    mesh.castShadow = true;
    // Roomy enough for every pose, and nothing to be hit in what is not worn (the camera looks for walls through people)
    mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.95, 0), 1.7);
    // How big a person is, for whoever frames or measures them (their shapes' own boxes leave room for every pose)
    mesh.boundingBox = new THREE.Box3(new THREE.Vector3(-0.35, 0, -0.35), new THREE.Vector3(0.35, 1.8, 0.35));
    mesh.raycast = (ray, hits) => {
      if (mesh.visible) THREE.SkinnedMesh.prototype.raycast.call(mesh, ray, hits);
    };
    scene.add(mesh);
    mesh.bind(skeleton, new THREE.Matrix4());
    worn.push({ mesh, id: '' });
    return worn[worn.length - 1];
  };
  const body = make('body'), head = make('face'), hat = make('hat');
  let who: CastMember | null = null;
  let styles: CharacterConfig['clothingStyles'];

  const put = (slot: { mesh: THREE.SkinnedMesh; id: string }, piece: Piece) => {
    const as = slot === hat ? who!.hat!.who : who!;
    const print = slot === head ? (hat.mesh.visible ? underHat(who!) : 0) : as.print;
    if (slot.id !== piece.id) {
      slot.id = piece.id;
      slot.mesh.geometry = piece.near;
      slot.mesh.boundingSphere = piece.near.boundingSphere!.clone();
      slot.mesh.boundingBox = piece.near.boundingBox!.clone();
      (slot.mesh.material as THREE.Material).dispose();
      slot.mesh.material = personMaterial(piece, as, print);
    } else recolour(slot.mesh.material as THREE.MeshStandardMaterial, as, print);
    if (slot === body) styleClothes(slot.mesh.material as THREE.MeshStandardMaterial, styles?.top, styles?.bottom, gender === 'female' ? 1.27 : 1.33);
    slot.mesh.visible = true;
  };
  const dress = (look: StreetLook, id = numberOf(look), face?: string) => {
    const next = castFor({ ...look, gender }, id, face);
    who = next;
    hat.mesh.visible = false;
    if (next.hat) {
      const now = PeopleLibrary.get(next.hat.piece);
      if (now) put(hat, now);
      else void PeopleLibrary.load(next.hat.piece, true).then((piece) => {
        if (!piece || who !== next) return;
        put(hat, piece);
        const own = PeopleLibrary.get(head.id);
        if (own) put(head, own);
      });
    }
    for (const [slot, name, kind] of [[body, next.body, 'bodies'], [head, next.head, 'heads']] as const) {
      const own = PeopleLibrary.get(name);
      const list = FIRST[gender][kind];
      const now = own ?? PeopleLibrary.get(list[id % list.length]);
      if (now) put(slot, now);
      // Their own as soon as it has come, if they are still dressed as they were
      if (!own) void PeopleLibrary.load(name, true).then((piece) => { if (piece && who === next) put(slot, piece); });
    }
  };
  dressers.set(root, dress);
  const dressSelf = (cfg: CharacterConfig) => {
    styles = self?.uniform ? undefined : cfg.clothingStyles;
    // (one number for the player always: which of two like garments they get never changes)
    dress({ ...lookOf(cfg, self?.uniform), gender }, 1, faceOf(gender, cfg.face, cfg.hair));
    const wide = WIDE[cfg.build ?? 'average'] ?? 1;
    root.scale.set(SIZE[gender] * wide, SIZE[gender], SIZE[gender] * wide);
  };
  if (self) dressSelf(self.config);
  else dress(first ?? { gender });

  // A blink every few seconds, and the mouth with the words
  const bone = (n: string) => scene.getObjectByName(n) as THREE.Bone;
  const lids = [bone('lid_l'), bone('lid_r')].map((b) => ({ b, rest: b.position.clone() }));
  const jaw = bone('jaw'), jawRest = jaw.quaternion.clone();
  const open = new THREE.Quaternion(), axis = new THREE.Vector3(0, 0, 1);
  let clock = Math.random() * 10, blinkAt = clock + 1 + Math.random() * 4;
  const after = (delta: number, state: string) => {
    clock += delta;
    if (clock > blinkAt + 0.16) blinkAt = clock + 1.6 + Math.random() * 4.5;
    const shut = clock > blinkAt ? Math.sin(((clock - blinkAt) / 0.16) * Math.PI) : 0;
    for (const { b, rest } of lids) b.position.set(rest.x - 0.0105 * shut, rest.y + 0.002 * shut, rest.z);
    const words = state === 'talk' || state === 'sit_talk' || state === 'phone_call' ? Math.max(0, Math.sin(clock * 11) * 0.5 + Math.sin(clock * 17.3) * 0.35 + Math.sin(clock * 3.1) * 0.4) : 0;
    jaw.quaternion.copy(jawRest).multiply(open.setFromAxisAngle(axis, -0.11 * Math.min(1, words)));
  };

  const handle = movement({ root, scene, height: gender === 'female' ? 1.68 : 1.78, posture: null, clothRig: null, applyAppearance: (cfg: CharacterConfig) => { if (self) dressSelf(cfg); }, after });
  // As fast on their feet as they are going: the walk is played at the speed they make
  const pace = (speed: number) => {
    const walk = moves.clips.find((c) => c.name === 'walk');
    const action = walk && handle.mixer.existingAction(walk);
    if (action && walk) action.setEffectiveTimeScale(THREE.MathUtils.clamp((speed / SIZE[gender]) * (walk.duration / STRIDE[gender].walk), 0.55, 1.6));
  };
  const settled = async () => {
    if (who) await Promise.all([who.body, who.head, ...(who.hat ? [who.hat.piece] : [])].map((id) => PeopleLibrary.load(id, true)));
  };
  return { ...handle, pace, settled };
}
