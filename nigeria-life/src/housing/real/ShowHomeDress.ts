/**
 * Dressed living rooms for non-mansion show homes (self-contain, 2-bed, duplex, penthouse).
 * ≥12 real pieces each, MeshStandard GLBs, soft shadows only — same bar as the wing rooms.
 */
import * as THREE from 'three';
import { buildFurniture } from '../FurnitureModels';
import { hasRealFurniture, resolveRealSpec, REAL_SPECS } from './RealFurniture';
import type { ShowHomeClass } from './ShowHomePalettes';

export interface DressPiece {
  kind: string;
  x: number;
  z: number;
  y?: number;
  yaw?: number;
}

/** Compact one-room self-contain — modest cream/sage, packed but true size. */
const SELFCONTAIN: DressPiece[] = [
  { kind: 'sofa2_brown', x: 0, z: 1.6, yaw: Math.PI },
  { kind: 'coffee_table', x: 0, z: 0.55 },
  // (No TV cabinet here: the home's own television stands on its wall, and the cabinet stood alone mid-room)
  { kind: 'double_bed_grey', x: 2.2, z: 0.2, yaw: -Math.PI / 2 },
  { kind: 'nightstand', x: 2.2, z: 1.3 },
  { kind: 'table_lamp', x: 2.2, z: 1.3, y: 0.55 },
  { kind: 'wardrobe', x: -2.2, z: -0.4, yaw: Math.PI / 2 },
  { kind: 'potted_plant', x: -1.8, z: 1.5 },
  { kind: 'wall_art', x: -2.35, z: 0.8, yaw: Math.PI / 2 },
  { kind: 'floor_lamp', x: 1.6, z: 1.6 },
  { kind: 'ottoman', x: 0.7, z: 1.0 },
  { kind: 'wall_sconce', x: 2.35, z: -0.6, yaw: -Math.PI / 2 },
  { kind: 'parlour_rug', x: 0, z: 0.9 },
];

/** 2-bed flat — warm sand parlour (darker fabrics so day mean stays ≤160). */
const FLAT2: DressPiece[] = [
  { kind: 'sofa2_brown', x: 0, z: 2.2, yaw: Math.PI },
  { kind: 'armchair', x: -2.2, z: 0.8, yaw: Math.PI / 2 },
  { kind: 'armchair', x: 2.2, z: 0.8, yaw: -Math.PI / 2 },
  { kind: 'coffee_table', x: 0, z: 0.7 },
  { kind: 'ottoman', x: 0.2, z: 1.15 },
  { kind: 'tv_43', x: 0, z: -2.5 },
  { kind: 'wooden_sideboard', x: 0, z: -2.55 },
  { kind: 'bookshelf', x: 3.0, z: -1.2, yaw: -Math.PI / 2 },
  { kind: 'floor_lamp', x: -2.6, z: 2.0 },
  { kind: 'potted_plant', x: 2.6, z: 2.0 },
  { kind: 'wall_art', x: -3.1, z: 0.4, yaw: Math.PI / 2 },
  { kind: 'wall_art', x: 3.1, z: 0.6, yaw: -Math.PI / 2 },
  { kind: 'table_lamp', x: -2.0, z: 2.0, y: 0.55 },
  { kind: 'parlour_rug', x: 0, z: 1.0 },
  { kind: 'side_table', x: -2.0, z: 2.0 },
  { kind: 'ceramic_vase', x: 2.0, z: 2.0, y: 0.55 },
];

/** 4-bed duplex — clay cream + indigo mood, fuller living. */
const DUPLEX4: DressPiece[] = [
  { kind: 'sectional_sofa', x: -0.4, z: 2.3, yaw: Math.PI },
  { kind: 'armchair', x: -2.8, z: 0.6, yaw: Math.PI / 2 },
  { kind: 'chinese_armchair', x: 2.6, z: 0.7, yaw: -Math.PI / 2 },
  { kind: 'coffee_table_marble', x: 0, z: 0.6 },
  { kind: 'ottoman', x: 1.0, z: 1.2 },
  { kind: 'tv_75', x: 0, z: -2.6 },
  { kind: 'wooden_sideboard', x: 0, z: -2.65 },
  { kind: 'bookshelf', x: 3.2, z: -1.4, yaw: -Math.PI / 2 },
  { kind: 'bookshelf', x: -3.2, z: -1.4, yaw: Math.PI / 2 },
  { kind: 'crystal_chandelier', x: 0, z: 0.3, y: 2.55 },
  { kind: 'floor_lamp', x: -2.8, z: 2.1 },
  { kind: 'potted_plant', x: 2.8, z: 2.1 },
  { kind: 'pachira_aquatica', x: -3.0, z: 2.0 },
  { kind: 'wall_art', x: -3.35, z: 0.5, yaw: Math.PI / 2 },
  { kind: 'wall_art', x: 3.35, z: 0.5, yaw: -Math.PI / 2 },
  { kind: 'wall_mirror', x: 3.35, z: 1.8, yaw: -Math.PI / 2 },
  { kind: 'parlour_rug', x: 0, z: 1.0 },
  { kind: 'brass_palm_vase', x: 0, z: -2.65, y: 0.92 },
];

/** Penthouse — cool stone + calacatta, luxury density. */
const PENTHOUSE: DressPiece[] = [
  { kind: 'sectional_sofa', x: 0, z: 2.4, yaw: Math.PI },
  { kind: 'modern_lounge', x: -2.8, z: 0.9, yaw: Math.PI / 2 },
  { kind: 'modern_lounge', x: 2.8, z: 0.9, yaw: -Math.PI / 2 },
  { kind: 'coffee_table_marble', x: 0, z: 0.7 },
  { kind: 'ottoman', x: 0.3, z: 1.25 },
  { kind: 'tv_75', x: 0, z: -2.7 },
  { kind: 'wooden_sideboard', x: -1.4, z: -2.7 },
  { kind: 'wooden_sideboard', x: 1.4, z: -2.7 },
  { kind: 'crystal_chandelier_ring', x: 0, z: 0.4, y: 2.55 },
  { kind: 'pendant_lamp', x: -1.8, z: -0.5, y: 2.45 },
  { kind: 'pendant_lamp', x: 1.8, z: -0.5, y: 2.45 },
  { kind: 'bookshelf', x: 3.4, z: -0.8, yaw: -Math.PI / 2 },
  { kind: 'full_length_mirror', x: -3.4, z: 1.2, yaw: Math.PI / 2 },
  { kind: 'pachira_aquatica', x: 3.0, z: 2.2 },
  { kind: 'potted_plant', x: -3.0, z: 2.2 },
  { kind: 'wall_art', x: -3.45, z: -0.4, yaw: Math.PI / 2 },
  { kind: 'wall_art', x: 3.45, z: -0.4, yaw: -Math.PI / 2 },
  { kind: 'wall_art', x: 0, z: -3.2, yaw: Math.PI },
  { kind: 'parlour_rug', x: 0, z: 1.1 },
  { kind: 'antique_vase', x: -1.4, z: -2.7, y: 0.92 },
  { kind: 'brass_palm_vase', x: 1.4, z: -2.7, y: 0.92 },
  { kind: 'floor_lamp', x: -2.6, z: 2.2 },
];

const LAYOUTS: Record<ShowHomeClass, DressPiece[]> = {
  selfcontain: SELFCONTAIN,
  flat2: FLAT2,
  duplex4: DUPLEX4,
  penthouse: PENTHOUSE,
};

function stripContactDiscs(root: THREE.Object3D): void {
  const kill: THREE.Object3D[] = [];
  root.traverse((n) => {
    if (n.name === 'real-furniture-shadow' || n.name === 'mansion-contact-shadow') kill.push(n);
  });
  for (const n of kill) n.parent?.remove(n);
}

/** Which kind of thing a piece is, for those a home has one of: its bed, wardrobe, fan, fridge, cooker, sofa, television */
export function pieceFamily(kind: string): string | null {
  if (/bed(?!side)/i.test(kind)) return 'bed';
  if (/wardrobe|closet/i.test(kind)) return 'wardrobe';
  if (/fan|_fan/i.test(kind)) return 'fan';
  if (/fridge/i.test(kind)) return 'fridge';
  if (/cooker|stove/i.test(kind)) return 'cooker';
  if (/sofa|sectional|couch/i.test(kind)) return 'sofa';
  if (/^tv_|television/i.test(kind)) return 'tv';
  return null;
}

/** `has`: a kind of piece the home already has, so it is not put in twice (two beds in one room) */
export function buildShowHomeDress(klass: ShowHomeClass, origin?: { x: number; z: number }, has?: (kind: string) => boolean): THREE.Group {
  const root = new THREE.Group();
  root.name = `show-home-dress-${klass}`;
  root.userData.showHomeDress = klass;
  const ox = origin?.x ?? 0;
  const oz = origin?.z ?? 0;
  const layout = LAYOUTS[klass];

  for (const place of layout) {
    if (!hasRealFurniture(place.kind) || has?.(place.kind)) continue;
    const piece = buildFurniture(place.kind);
    if (!piece) continue;
    const spec = resolveRealSpec(place.kind) ?? REAL_SPECS[place.kind];
    piece.position.set(ox + place.x, place.y ?? 0, oz + place.z);
    if (place.y == null && spec?.wall) piece.position.y = spec.elevation ?? 1.8;
    if (place.yaw != null) piece.rotation.y = place.yaw;
    piece.userData.showHomeDress = klass;
    piece.userData.showParlourKind = place.kind;
    piece.traverse((n) => {
      if (!(n as THREE.Mesh).isMesh) return;
      const mats = Array.isArray((n as THREE.Mesh).material)
        ? ((n as THREE.Mesh).material as THREE.Material[])
        : [(n as THREE.Mesh).material as THREE.Material];
      for (const raw of mats) {
        const m = raw as THREE.MeshStandardMaterial;
        if (m && typeof m.metalness === 'number' && m.metalness > 0.35) m.metalness = 0.08;
        if (m && typeof m.envMapIntensity === 'number') m.envMapIntensity = 0.1;
        // Pull bright cream / white fabric albedo down so day means stay in band
        if (m?.color) {
          const lum = 0.2126 * m.color.r + 0.7152 * m.color.g + 0.0722 * m.color.b;
          if (lum > 0.55) m.color.multiplyScalar(klass === 'flat2' ? 0.62 : 0.72);
          else if (lum > 0.4) m.color.multiplyScalar(klass === 'flat2' ? 0.78 : 0.85);
        }
        if (m?.emissiveIntensity && m.emissiveIntensity > 0) {
          m.emissiveIntensity *= 0.35;
        }
      }
    });
    stripContactDiscs(piece);
    root.add(piece);
  }

  // Soft room fill — residence sky curves are dim; keep modest so day/night band
  const keyI =
    klass === 'selfcontain' ? 1.05
      : klass === 'flat2' ? 0.85
        : klass === 'duplex4' ? 1.05
          : 1.15; // penthouse
  const hemiI =
    klass === 'selfcontain' ? 0.28
      : klass === 'flat2' ? 0.22
        : klass === 'duplex4' ? 0.28
          : 0.3;
  const key = new THREE.PointLight(0xffe4c4, keyI, 12, 1.2);
  key.position.set(ox, 2.6, oz);
  key.name = 'show-home-key';
  key.userData.dayIntensity = keyI;
  key.userData.nightIntensity = keyI * 0.14;
  root.add(key);
  const hemi = new THREE.HemisphereLight(0xfff1de, 0x4a4038, hemiI);
  hemi.name = 'show-home-hemi';
  hemi.position.set(ox, 2.0, oz);
  hemi.userData.dayIntensity = hemiI;
  hemi.userData.nightIntensity = hemiI * 0.12;
  root.add(hemi);

  return root;
}

export function setShowHomeDressNight(root: THREE.Object3D, night: boolean): void {
  root.traverse((n) => {
    if (n.name === 'show-home-key' && (n as THREE.PointLight).isLight) {
      const L = n as THREE.PointLight;
      L.intensity = night ? (L.userData.nightIntensity as number) : (L.userData.dayIntensity as number);
    }
    if (n.name === 'show-home-hemi' && (n as THREE.HemisphereLight).isLight) {
      const L = n as THREE.HemisphereLight;
      L.intensity = night ? (L.userData.nightIntensity as number) : (L.userData.dayIntensity as number);
    }
  });
}

export function showHomeDressPieceCount(klass: ShowHomeClass): number {
  return LAYOUTS[klass].length;
}
