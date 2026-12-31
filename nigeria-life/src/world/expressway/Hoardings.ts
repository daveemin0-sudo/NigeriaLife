import * as THREE from 'three';
import { Builder, signBoard } from '../kit/ArchKit';
import { assetUrl } from '../../assets/assetUrl';

/**
 * The hoardings of Lagos as they stand along its roads: the big unipole whose head hangs out over the traffic, the
 * smaller flag board on one leg, and the lit screen in its black case. Steel you can see through behind the faces, a
 * catwalk for whoever pastes the sheets, lamps on arms, the owner's strip and the permit plate on the pole.
 */

/** What each advert says (as a phone lists it), in the order they stand on the sheet: two across, seven down */
export const ADVERTS = ['Naija FM 99.1', 'Jollof Kingdom', 'Eko Commercial Bank', 'Owambe Hall', 'Sankofa Motors', 'Lagos eTag', 'Eko Rides', 'Zobo Queen', 'Fly, Eagles!', 'Banana Island', 'Quilox', 'Mama Put', 'Lagos First: vote', 'The Doctor of Ikeja'];
const ACROSS = 2;
const DOWN = 7;

let sheet: THREE.Texture | null = null;
const pieces = new Map<number, THREE.Texture>();

/** One advert off the sheet. They share the one picture, which comes when the first board is built */
export function advert(i: number): THREE.Texture {
  const n = ((i % ADVERTS.length) + ADVERTS.length) % ADVERTS.length;
  const had = pieces.get(n);
  if (had) return had;
  if (!sheet) {
    // (plain vinyl until the picture is there)
    const blank = document.createElement('canvas');
    blank.width = blank.height = 4;
    const c = blank.getContext('2d')!;
    c.fillStyle = '#d8d6cf';
    c.fillRect(0, 0, 4, 4);
    sheet = new THREE.Texture(blank);
    sheet.colorSpace = THREE.SRGBColorSpace;
    sheet.anisotropy = 4;
    sheet.needsUpdate = true;
    new THREE.ImageLoader().load(assetUrl('textures/street/adverts.webp'), (image) => {
      // (its size changes, so the chip's copy is made anew)
      sheet!.dispose();
      for (const p of [sheet!, ...pieces.values()]) {
        p.dispose();
        p.image = image;
        p.needsUpdate = true;
      }
    });
  }
  const t = sheet.clone();
  t.repeat.set(1 / ACROSS, 1 / DOWN);
  t.offset.set((n % ACROSS) / ACROSS, 1 - (Math.floor(n / ACROSS) + 1) / DOWN);
  t.needsUpdate = true;
  pieces.set(n, t);
  return t;
}

export type HoardingKind = 'unipole' | 'flag' | 'screen';
const SIZES: Record<HoardingKind, { w: number; h: number; under: number; out: number }> = {
  // The sheets' own shape, five to two; `under` is clear height below, `out` how far the head's middle hangs over the road
  unipole: { w: 12, h: 4.8, under: 12.6, out: 3 },
  flag: { w: 7.2, h: 2.88, under: 7.2, out: 3.4 },
  screen: { w: 8.4, h: 3.36, under: 8.6, out: 3.4 },
};

export interface Hoarding {
  parts: THREE.Object3D[];
  faces: Array<{ mesh: THREE.Mesh; base: THREE.Texture; at: THREE.Vector3 }>;
  height: number;
}

/**
 * One hoarding: its pole at (x, z), its head out along (ox, oz) over the road, one face looking along `yaw` (the
 * traffic that comes nearest it) and one the other way, both turned in a little toward the road.
 */
export function hoarding(kind: HoardingKind, x: number, z: number, out: { x: number; z: number }, ads: [number, number], permit: string): Hoarding {
  const { w, h, under, out: over } = SIZES[kind];
  const b = new Builder();
  const steel = kind === 'screen' ? 0x23272c : 0x7d8488;
  const top = under + h;
  // Along the head (`u`, the way it hangs out) and the way a face looks (`v`)
  const yaw = Math.atan2(out.x, out.z);
  const u = (d: number, side = 0) => [x + out.x * d + out.z * side, z + out.z * d - out.x * side] as const;
  const box = (colour: number, along: number, high: number, deep: number, d: number, y: number, side: number, o: { glow?: boolean; pitch?: number } = {}) => {
    const [px, pz] = u(d, side);
    b.box(colour, deep, high, along, px, y, pz, { yaw, solid: false, ...o });
  };
  const r = kind === 'unipole' ? 0.42 : 0.26;
  // Footing, base plate and its bolts, pole, and the arm that carries the head
  b.box(0x9b968c, r * 4.4, 0.34, r * 4.4, x, 0.1, z, { yaw, solid: false }).cylinder(steel, r * 1.7, 0.08, x, 0.44, z, { sides: 16, solid: false });
  for (let i = 0; i < 8; i++) b.cylinder(0x4a4540, 0.035, 0.12, x + Math.cos((i * Math.PI) / 4) * r * 1.42, 0.5, z + Math.sin((i * Math.PI) / 4) * r * 1.42, { sides: 6, solid: false });
  b.cylinder(steel, r, under - 0.3, x, 0.5, z, { sides: 18, topRadius: r * 0.86, solid: false });
  const [near, far] = [over - w / 2, over + w / 2];
  const deep = kind === 'screen' ? 0.5 : 1.25;
  // The head: two box girders and the frames between them, open to the sky from the side
  for (const y of [under + 0.05, top - 0.35]) for (const s of [-1, 1]) box(steel, w, 0.16, 0.12, over, y, s * (deep / 2 - 0.1));
  for (let d = near + 0.1; d <= far; d += w / 6 - 0.03) {
    for (const s of [-1, 1]) box(steel, 0.1, h - 0.2, 0.1, d, under + 0.1, s * (deep / 2 - 0.1));
    box(steel, 0.08, 0.08, deep, d, under + 0.12, 0);
    box(steel, 0.08, 0.08, deep, d, top - 0.3, 0);
  }
  box(steel, Math.max(1.6, over * 1.5), 0.42, 0.42, over * 0.55, under - 0.38, 0);
  if (kind === 'screen') box(0x101215, w + 0.3, h + 0.3, deep, over, under - 0.15, 0);
  else {
    // Trims round the sheets, a catwalk under each and its rail
    for (const s of [-1, 1]) {
      for (const y of [under - 0.06, top - 0.02]) box(0xc9ccca, w + 0.16, 0.1, 0.08, over, y, s * (deep / 2 + 0.02));
      for (const d of [near - 0.04, far + 0.04]) box(0xc9ccca, 0.1, h + 0.1, 0.08, d, under - 0.05, s * (deep / 2 + 0.02));
      box(0x5d6266, w, 0.05, 0.62, over, under - 0.42, s * (deep / 2 + 0.4));
      for (const y of [under - 0.02, under + 0.3]) box(0x8a9094, w, 0.035, 0.035, over, y - 0.28, s * (deep / 2 + 0.7));
      for (let d = near + 0.2; d <= far; d += w / 5 - 0.08) box(0x8a9094, 0.035, 0.62, 0.035, d, under - 0.4, s * (deep / 2 + 0.7));
      // Lamps on arms, looking up at the sheet
      for (let k = 0; k < (kind === 'unipole' ? 4 : 2); k++) {
        const d = near + (w * (k + 0.5)) / (kind === 'unipole' ? 4 : 2);
        box(0x6b7175, 0.05, 0.05, 1.1, d, under - 0.3, s * (deep / 2 + 1.1));
        box(0x3b4044, 0.42, 0.14, 0.2, d, under - 0.3, s * (deep / 2 + 1.65));
        box(0xfff1cf, 0.34, 0.03, 0.14, d, under - 0.15, s * (deep / 2 + 1.63), { glow: true });
      }
    }
    // The ladder up the pole
    for (const s of [-0.2, 0.2]) box(0x8a9094, 0.03, under - 3, 0.03, -r - 0.18, 2.6, s);
    for (let y = 2.8; y < under - 0.5; y += 0.42) box(0x8a9094, 0.025, 0.025, 0.4, -r - 0.18, y, 0);
  }
  const parts: THREE.Object3D[] = [b.build(`hoarding ${kind}`, { roughness: 0.62, metalness: 0.35 })];
  // The owner's strip under the head, and the permit plate at eye level
  const faces: Hoarding['faces'] = [];
  for (const s of [1, -1]) {
    // (turned in toward the road by a few degrees, as they are set for whoever drives up)
    const face = yaw + (s > 0 ? Math.PI / 2 : -Math.PI / 2);
    const base = advert(ads[s > 0 ? 0 : 1]);
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: base, color: kind === 'screen' ? 0xffffff : 0xe9e7e2, toneMapped: false }));
    const [px, pz] = u(over, s * (deep / 2 + (kind === 'screen' ? 0.02 : 0.04)));
    mesh.position.set(px, under + h / 2, pz);
    mesh.rotation.y = face;
    faces.push({ mesh, base, at: mesh.position });
    const plate = signBoard([permit, 'LAGOS SIGNAGE OFFICE · 2026'], 0.62, 0.26, '#f3f1ea', '#1c4f2e');
    const [qx, qz] = u(0, s * (r + 0.03));
    plate.position.set(qx, 2.05, qz);
    plate.rotation.y = face;
    parts.push(plate);
  }
  return { parts, faces, height: top };
}
