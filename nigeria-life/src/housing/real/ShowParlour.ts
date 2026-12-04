/**
 * One finished parlour with twelve real pieces — step 1 of CURSOR_PROMPT_HOMES.md.
 * Nigerian taste: wide seating, coffee table, TV, plant, bookshelf, lamp, wall clock,
 * mirror, art, chandelier, ottoman.
 */
import * as THREE from 'three';
import { buildFurniture } from '../FurnitureModels';
import { REAL_SPECS } from './RealFurniture';

export const SHOW_PARLOUR_KINDS = [
  'sofa_emerald',
  'armchair',
  'coffee_table',
  'tv_75',
  'potted_plant',
  'bookshelf',
  'wall_mirror',
  'wall_clock',
  'crystal_chandelier',
  'ottoman',
  'floor_lamp',
  'wall_art',
] as const;

export type ShowParlourKind = (typeof SHOW_PARLOUR_KINDS)[number];

export interface ShowParlourPlacement {
  kind: ShowParlourKind;
  x: number;
  z: number;
  yaw?: number;
}

/** Default layout centred on a mid-size parlour (origin at room centre). */
export const SHOW_PARLOUR_LAYOUT: ShowParlourPlacement[] = [
  { kind: 'sofa_emerald', x: 0, z: 2.2, yaw: Math.PI },
  { kind: 'armchair', x: -2.1, z: 0.6, yaw: Math.PI / 2 },
  { kind: 'ottoman', x: 0.15, z: 0.85 },
  { kind: 'coffee_table', x: 0, z: 0.55 },
  { kind: 'tv_75', x: 0, z: -2.4 },
  { kind: 'bookshelf', x: 2.6, z: -1.6, yaw: -Math.PI / 2 },
  { kind: 'floor_lamp', x: -2.5, z: 2.0 },
  { kind: 'potted_plant', x: 2.4, z: 2.0 },
  { kind: 'wall_art', x: -2.85, z: 0.2, yaw: Math.PI / 2 },
  { kind: 'wall_mirror', x: 2.85, z: 0.4, yaw: -Math.PI / 2 },
  { kind: 'wall_clock', x: -0.1, z: -2.85 },
  { kind: 'crystal_chandelier', x: 0, z: 0.4 },
];

/**
 * Build the twelve real pieces into a group. Soft shadows appear at once;
 * GLBs swap in as they load. Returns null only if buildFurniture fails entirely.
 */
export function buildShowParlour(
  layout: ShowParlourPlacement[] = SHOW_PARLOUR_LAYOUT,
): THREE.Group {
  const root = new THREE.Group();
  root.name = 'show-parlour';

  for (const place of layout) {
    const piece = buildFurniture(place.kind);
    if (!piece) continue;
    const spec = REAL_SPECS[place.kind];
    piece.position.set(place.x, 0, place.z);
    if (spec?.wall) {
      piece.position.y = spec.elevation ?? 1.8;
    }
    if (place.yaw != null) piece.rotation.y = place.yaw;
    piece.userData.showParlourKind = place.kind;
    root.add(piece);
  }

  return root;
}
