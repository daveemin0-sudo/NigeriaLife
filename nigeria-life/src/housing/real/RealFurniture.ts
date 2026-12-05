/**
 * Real furniture from licensed GLBs (CC0 / CC BY).
 * `buildFurniture` returns a group at once: a soft floor shadow while the model loads,
 * then the real mesh. Never a code-box stand-in.
 */
import * as THREE from 'three';
import { mergeStatic } from '../../graphics/MergeStatic';
import { AssetManager } from '../../assets/AssetManager';
import { assetUrl } from '../../assets/assetUrl';
import { RENDER_LAYERS } from '../../interiors/InteriorTypes';
import { REAL_NEW_SPECS } from './RealCatalogue';

/** Async GLB children must match the interior layer or the camera will skip them. */
function markInterior(root: THREE.Object3D): void {
  root.traverse((child) => child.layers.set(RENDER_LAYERS.INTERIOR));
}

/** Local sit spot — kept here to avoid a cycle with FurnitureModels. */
export type RealSitSpot = { x: number; z: number; top?: number };

function sofaSeats(seats: number, top: number): RealSitSpot[] {
  const each = 0.74;
  const inside = Math.max(1, seats) * each;
  return Array.from({ length: Math.max(1, seats) }, (_, i) => ({
    x: -inside / 2 + (i + 0.5) * each,
    z: 0.18,
    top,
  }));
}

export interface RealFurnitureSpec {
  /** Path under public/, e.g. models/decor/sofa_02.glb */
  glb: string;
  /** Desired size in metres (width, height, depth). Model is scaled to fit. */
  size: { x: number; y: number; z: number };
  /** Extra yaw applied after fit (radians). */
  yaw?: number;
  /** Lift so the lowest point sits on the floor (metres). Measured after scale. */
  floorOffset?: number;
  /** Cushion / seat top height for SitFit (metres). */
  seatTop?: number;
  seats?: RealSitSpot[];
  /** Wall-mounted pieces hang at this height. */
  wall?: boolean;
  elevation?: number;
  /** Material name substrings treated as fabric for catalogue colour tint. */
  fabricHints?: string[];
  /** When false, scale X/Y/Z independently (flat TVs). Default uniform. */
  uniform?: boolean;
}

const SOFA3: RealFurnitureSpec = {
  glb: 'models/decor/sofa_02.glb',
  size: { x: 2.2, y: 0.9, z: 0.95 },
  yaw: Math.PI,
  seatTop: 0.48,
  seats: sofaSeats(3, 0.48),
  fabricHints: ['fabric', 'cloth', 'velvet', 'sofa', 'leather'],
};
const SOFA2: RealFurnitureSpec = {
  ...SOFA3,
  size: { x: 1.6, y: 0.9, z: 0.9 },
  seats: sofaSeats(2, 0.48),
};
const ARMCHAIR: RealFurnitureSpec = {
  glb: 'models/decor/armchair_01.glb',
  size: { x: 0.95, y: 0.95, z: 0.95 },
  seatTop: 0.46,
  seats: [{ x: 0, z: 0.08, top: 0.46 }],
  fabricHints: ['fabric', 'cloth', 'leather', 'chair'],
};
/** Modern flat panel (Poly Haven television_02) — not the CRT-era set. */
const TV: RealFurnitureSpec = {
  glb: 'models/decor/television_02.glb',
  size: { x: 1.9, y: 1.1, z: 0.12 },
  uniform: false,
  /** Bottom of panel ~0.85 m — sits on / above a home-cinema console. */
  floorOffset: 0.85,
};
const PLANT: RealFurnitureSpec = {
  glb: 'models/decor/potted_plant_01.glb',
  size: { x: 0.55, y: 1.15, z: 0.55 },
};
const BED_KING: RealFurnitureSpec = {
  glb: 'models/decor/bed_gothic.glb',
  size: { x: 2.1, y: 1.35, z: 2.2 },
};
const BED_DAY: RealFurnitureSpec = {
  glb: 'models/decor/day_bed.glb',
  size: { x: 2.0, y: 0.95, z: 1.1 },
  seatTop: 0.5,
  seats: [{ x: 0, z: 0.1, top: 0.5 }],
  fabricHints: ['fabric', 'cloth', 'cushion', 'mattress'],
};
const BED_FRAME: RealFurnitureSpec = {
  glb: 'models/decor/bed_frame.glb',
  size: { x: 1.1, y: 0.85, z: 2.0 },
};

/**
 * Catalogue kinds → unique GLBs (CC0 / CC BY).
 * Colour-only variants may share a base GLB (sofa3_*, armchair_*, tv_*, plastic_set_red).
 */
export const REAL_SPECS: Record<string, RealFurnitureSpec> = {
  // —— Parlour / seating ——
  sofa_emerald: SOFA3,
  /** ABO Stone & Beam Hoffman sectional (CC BY 4.0) — modern L-shape ~3.0 × 3.1 m */
  sectional_sofa: {
    glb: 'models/decor/sectional_hoffman.glb',
    size: { x: 3.0, y: 0.92, z: 3.1 },
    seatTop: 0.48,
    seats: [
      { x: -0.7, z: 0.9, top: 0.48 },
      { x: 0.2, z: 0.9, top: 0.48 },
      { x: 0.9, z: 0.9, top: 0.48 },
      { x: 0.9, z: 0.1, top: 0.48 },
      { x: 0.9, z: -0.7, top: 0.48 },
    ],
    fabricHints: ['fabric', 'cloth', 'leather', 'sofa', 'cushion'],
  },
  parlour_rug: {
    glb: 'models/decor/parlour_rug.glb',
    /** 3 × 4 m under seat fronts — non-uniform so thin rugs do not explode via height-match. */
    size: { x: 4.0, y: 0.04, z: 3.0 },
    uniform: false,
  },
  /** Catalogue persian_rug shares the parlour rug GLB (colour-only / name variant). */
  persian_rug: {
    glb: 'models/decor/parlour_rug.glb',
    size: { x: 3.6, y: 0.04, z: 2.8 },
    uniform: false,
  },
  table_lamp: {
    glb: 'models/decor/table_lamp_abo.glb',
    size: { x: 0.28, y: 0.55, z: 0.28 },
  },
  coffee_table_marble: {
    /** Poly Haven coffee_table_01 scaled to 1.4 m — marble/brass read after material tint. */
    glb: 'models/decor/coffee_table_01.glb',
    size: { x: 1.4, y: 0.45, z: 0.8 },
  },
  pachira_aquatica: {
    glb: 'models/decor/pachira_aquatica_01.glb',
    /** Whole plant in a pot on the floor — 1.6 m tall (not a few floating leaves). */
    size: { x: 1.05, y: 1.6, z: 1.05 },
    uniform: false,
  },
  velvet_looveseat: {
    glb: 'models/decor/sofa_03.glb',
    size: { x: 1.65, y: 0.9, z: 0.9 },
    yaw: Math.PI,
    seatTop: 0.48,
    seats: sofaSeats(2, 0.48),
    fabricHints: ['fabric', 'cloth', 'velvet', 'sofa', 'leather'],
  },
  armchair: ARMCHAIR,
  chaise_longue: {
    glb: 'models/decor/lounge_chair.glb',
    size: { x: 0.85, y: 0.9, z: 1.55 },
    seatTop: 0.42,
    seats: [{ x: 0, z: 0.15, top: 0.42 }],
    fabricHints: ['fabric', 'leather', 'cushion'],
  },
  ottoman: {
    glb: 'models/decor/ottoman_01.glb',
    size: { x: 0.7, y: 0.42, z: 0.7 },
    seatTop: 0.4,
    seats: [{ x: 0, z: 0, top: 0.4 }],
    fabricHints: ['fabric', 'cloth', 'velvet'],
  },
  coffee_table: {
    glb: 'models/decor/coffee_table_01.glb',
    size: { x: 1.2, y: 0.42, z: 0.7 },
  },
  massage_chair: {
    glb: 'models/decor/massage_chair.glb',
    size: { x: 0.9, y: 1.15, z: 1.1 },
    seatTop: 0.48,
    seats: [{ x: 0, z: 0.05, top: 0.48 }],
    fabricHints: ['fabric', 'leather', 'cushion', 'seat'],
  },
  ergonomic_chair: {
    glb: 'models/decor/ergonomic_chair.glb',
    size: { x: 0.7, y: 1.15, z: 0.7 },
    seatTop: 0.48,
    seats: [{ x: 0, z: 0, top: 0.48 }],
    fabricHints: ['fabric', 'leather', 'mesh', 'seat'],
  },
  pool_lounger: {
    glb: 'models/decor/pool_lounger.glb',
    size: { x: 0.7, y: 0.85, z: 1.9 },
    seatTop: 0.42,
    seats: [{ x: 0, z: 0.2, top: 0.42 }],
    fabricHints: ['fabric', 'cushion', 'cloth'],
  },

  // —— Beds & storage (each kind its own GLB) ——
  king_bed: BED_KING,
  queen_canopy_bed: { ...BED_DAY, size: { x: 1.9, y: 1.2, z: 2.1 } },
  bunk_bed: {
    glb: 'models/decor/bunk_bed.glb',
    size: { x: 1.05, y: 1.7, z: 2.0 },
  },
  single_bed: BED_FRAME,
  hotel_king_bed: {
    glb: 'models/decor/bed_king_size.glb',
    size: { x: 2.3, y: 1.2, z: 2.3 },
  },
  super_king_bed: {
    glb: 'models/decor/bed_chelsea.glb',
    size: { x: 2.5, y: 1.25, z: 2.4 },
  },
  presidential_bed: {
    glb: 'models/decor/bed_soho.glb',
    size: { x: 2.8, y: 1.35, z: 2.5 },
  },
  wardrobe: {
    glb: 'models/decor/gothic_cabinet.glb',
    size: { x: 1.3, y: 2.1, z: 0.55 },
  },
  walkin_closet: {
    glb: 'models/decor/chinese_cabinet.glb',
    size: { x: 1.6, y: 2.0, z: 0.6 },
  },
  nightstand: {
    glb: 'models/decor/nightstand.glb',
    size: { x: 0.5, y: 0.65, z: 0.45 },
  },
  bathroom_vanity: {
    glb: 'models/decor/bathroom_vanity.glb',
    size: { x: 1.1, y: 0.95, z: 0.55 },
  },
  calabar_chest: {
    glb: 'models/decor/vintage_cabinet.glb',
    size: { x: 1.2, y: 0.85, z: 0.55 },
  },

  // —— Kitchen & dining ——
  dining_table_6: {
    glb: 'models/decor/dining_table.glb',
    size: { x: 1.1, y: 0.76, z: 2.2 },
    seatTop: 0.505,
    seats: [
      { x: -0.95, z: -0.5, top: 0.505 },
      { x: 0.95, z: -0.5, top: 0.505 },
      { x: -0.95, z: 0.5, top: 0.505 },
      { x: 0.95, z: 0.5, top: 0.505 },
    ],
  },
  dining_table_10: {
    glb: 'models/decor/wooden_table.glb',
    size: { x: 1.15, y: 0.76, z: 3.0 },
    seatTop: 0.505,
    seats: [
      { x: -0.95, z: -1.2, top: 0.505 },
      { x: 0.95, z: -1.2, top: 0.505 },
      { x: -0.95, z: -0.4, top: 0.505 },
      { x: 0.95, z: -0.4, top: 0.505 },
      { x: -0.95, z: 0.4, top: 0.505 },
      { x: 0.95, z: 0.4, top: 0.505 },
      { x: -0.95, z: 1.2, top: 0.505 },
      { x: 0.95, z: 1.2, top: 0.505 },
    ],
  },
  kitchen_island: {
    glb: 'models/decor/kitchen_island.glb',
    size: { x: 1.8, y: 0.95, z: 0.9 },
    seatTop: 0.72,
    seats: [{ x: 0, z: 0.85, top: 0.72 }],
  },
  cooker: {
    glb: 'models/decor/electric_stove.glb',
    size: { x: 0.7, y: 0.95, z: 0.65 },
  },
  kerosene_stove: {
    glb: 'models/decor/barrel_stove.glb',
    size: { x: 0.55, y: 0.85, z: 0.55 },
  },
  microwave_oven: {
    glb: 'models/decor/microwave.glb',
    size: { x: 0.55, y: 0.35, z: 0.4 },
  },
  blender_toaster: {
    glb: 'models/decor/toaster.glb',
    size: { x: 0.35, y: 0.28, z: 0.25 },
  },

  // —— Bath ——
  bathtub: {
    glb: 'models/decor/bathtub.glb',
    size: { x: 1.7, y: 0.65, z: 0.8 },
  },
  rain_shower: {
    glb: 'models/decor/rain_shower.glb',
    size: { x: 1.0, y: 2.2, z: 1.0 },
  },
  toilet_wc: {
    glb: 'models/decor/toilet.glb',
    size: { x: 0.45, y: 0.85, z: 0.7 },
    seatTop: 0.43,
    seats: [{ x: 0, z: 0, top: 0.43 }],
  },
  towel_rack: {
    glb: 'models/decor/towel_rack.glb',
    size: { x: 0.7, y: 0.9, z: 0.2 },
    wall: true,
    elevation: 1.6,
  },

  // —— Entertainment ——
  tv_75: TV,
  tv_24: { ...TV, size: { x: 0.85, y: 0.85, z: 0.4 } },
  tv_32: { ...TV, size: { x: 1.0, y: 0.9, z: 0.4 } },
  tv_43: { ...TV, size: { x: 1.25, y: 1.0, z: 0.42 } },
  tv_55: { ...TV, size: { x: 1.45, y: 1.05, z: 0.42 } },
  tv_65: { ...TV, size: { x: 1.6, y: 1.1, z: 0.45 } },
  home_cinema: {
    glb: 'models/decor/tv_console.glb',
    size: { x: 3.0, y: 0.55, z: 0.5 },
  },
  grand_piano: {
    glb: 'models/decor/grand_piano.glb',
    size: { x: 1.55, y: 1.05, z: 2.0 },
    seatTop: 0.52,
    seats: [{ x: 0, z: 0.85, top: 0.52 }],
  },
  wine_wall: {
    glb: 'models/decor/display_shelves.glb',
    size: { x: 1.4, y: 2.0, z: 0.4 },
  },

  // —— Work ——
  executive_desk: {
    glb: 'models/decor/office_desk.glb',
    size: { x: 1.5, y: 0.78, z: 0.75 },
    seatTop: 0.5,
    seats: [{ x: 0, z: 0.55, top: 0.5 }],
  },
  creator_ringlight: {
    glb: 'models/decor/ring_light.glb',
    size: { x: 0.55, y: 1.7, z: 0.55 },
  },
  bookshelf: {
    glb: 'models/decor/bookshelf_worn.glb',
    size: { x: 1.05, y: 1.9, z: 0.4 },
  },

  // —— Decor & lighting ——
  potted_plant: PLANT,
  wall_mirror: {
    glb: 'models/decor/ornate_mirror_01.glb',
    size: { x: 0.7, y: 1.1, z: 0.08 },
    wall: true,
    elevation: 1.8,
  },
  wall_clock: {
    glb: 'models/decor/wall_clock.glb',
    size: { x: 0.35, y: 0.35, z: 0.08 },
    wall: true,
    elevation: 2.1,
  },
  crystal_chandelier: {
    glb: 'models/decor/chandelier_01.glb',
    size: { x: 0.9, y: 1.1, z: 0.9 },
    wall: true,
    elevation: 2.85,
  },
  floor_lamp: {
    glb: 'models/decor/desk_lamp_arm_01.glb',
    size: { x: 0.45, y: 1.55, z: 0.45 },
  },
  wall_art: {
    glb: 'models/decor/picture_frame_01.glb',
    size: { x: 0.7, y: 0.9, z: 0.06 },
    wall: true,
    elevation: 2.0,
  },
  curtains_velvet: {
    glb: 'models/decor/curtains.glb',
    /** Floor-to-ceiling panels — non-uniform so short source drapes stretch to full height. */
    size: { x: 1.15, y: 3.15, z: 0.35 },
    uniform: false,
    fabricHints: ['fabric', 'cloth', 'curtain', 'velvet'],
  },
  smart_mirror: {
    glb: 'models/decor/standing_mirror.glb',
    size: { x: 0.6, y: 1.7, z: 0.35 },
  },

  // —— Power ——
  generator_small: {
    glb: 'models/decor/portable_generator.glb',
    size: { x: 0.7, y: 0.65, z: 0.5 },
  },

  // —— Modest Lagos essentials (must be real GLBs, never code shapes) ——
  standing_fan: {
    glb: 'models/decor/standing_fan.glb',
    size: { x: 0.45, y: 1.25, z: 0.45 },
  },
  drum_bucket: {
    glb: 'models/decor/water_drum.glb',
    size: { x: 0.7, y: 0.95, z: 0.7 },
  },
  double_door_fridge: {
    glb: 'models/decor/fridge.glb',
    size: { x: 0.85, y: 1.85, z: 0.75 },
  },

  // —— Outdoor ——
  outdoor_fountain: {
    glb: 'models/decor/fountain.glb',
    size: { x: 1.2, y: 1.4, z: 1.2 },
  },
  ...REAL_NEW_SPECS,
};

/** Resolve catalogue modelTypes (sofa3_leather, armchair_navy, …) onto a real spec. */
export function resolveRealSpec(modelType: string): RealFurnitureSpec | null {
  if (REAL_SPECS[modelType]) return REAL_SPECS[modelType];
  if (/^sofa3_/.test(modelType)) return SOFA3;
  if (/^sofa2_/.test(modelType)) return SOFA2;
  if (/^armchair_/.test(modelType)) return ARMCHAIR;
  if (/^tv_\d+$/.test(modelType)) return REAL_SPECS[modelType] ?? TV;
  if (/^double_bed_/.test(modelType)) return { ...BED_KING, size: { x: 1.6, y: 1.2, z: 2.1 } };
  if (/^king_bed_/.test(modelType)) return BED_KING;
  if (modelType === 'plastic_set' || modelType === 'plastic_set_red') {
    return {
      glb: 'models/decor/plastic_chair.glb',
      size: { x: 1.0, y: 0.85, z: 1.0 },
      seatTop: 0.46,
      seats: [
        { x: -0.36, z: 0.45, top: 0.46 },
        { x: 0.36, z: 0.45, top: 0.46 },
      ],
      fabricHints: ['plastic', 'chair'],
    };
  }
  // Catalogue ids that map onto the same real mesh as their modelType
  if (modelType === 'water_drum' || modelType === 'lontor_fan') {
    return resolveRealSpec(modelType === 'water_drum' ? 'drum_bucket' : 'standing_fan');
  }
  return null;
}

const sharedScenes = new Map<string, THREE.Object3D>();
const pending = new Map<string, Promise<THREE.Object3D | null>>();

/** Grey contact discs removed — rooms use real cast/receive soft shadows only. */
function softShadow(_width: number, _depth: number): THREE.Object3D {
  const empty = new THREE.Group();
  empty.name = 'real-furniture-shadow';
  empty.visible = false;
  return empty;
}

/** AABB from mesh geometry only — Sketchfab scenes often include huge empty helpers. */
function meshBounds(root: THREE.Object3D): THREE.Box3 {
  const box = new THREE.Box3();
  let found = false;
  root.updateMatrixWorld(true);
  root.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (!mesh.isMesh || !mesh.geometry) return;
    const geo = mesh.geometry;
    if (!geo.boundingBox) geo.computeBoundingBox();
    if (!geo.boundingBox) return;
    const local = geo.boundingBox.clone();
    local.applyMatrix4(mesh.matrixWorld);
    if (local.isEmpty()) return;
    if (!found) {
      box.copy(local);
      found = true;
    } else {
      box.union(local);
    }
  });
  return found ? box : new THREE.Box3().setFromObject(root);
}

function fitModel(root: THREE.Object3D, spec: RealFurnitureSpec): THREE.Group {
  const fitted = new THREE.Group();
  fitted.name = 'real-furniture-model';
  const clone = root.clone(true);
  fitted.add(clone);

  // Reset world transform before measuring
  clone.position.set(0, 0, 0);
  clone.rotation.set(0, 0, 0);
  clone.scale.set(1, 1, 1);
  clone.updateMatrixWorld(true);

  const box = meshBounds(clone);
  const size = new THREE.Vector3();
  box.getSize(size);
  if (size.x < 1e-4 || size.y < 1e-4 || size.z < 1e-4) {
    return fitted;
  }

  const sx = spec.size.x / size.x;
  const sy = spec.size.y / size.y;
  const sz = spec.size.z / size.z;
  if (spec.uniform === false) {
    clone.scale.set(sx, sy, sz);
  } else {
    // Prefer height match when the source AABB is absurdly long/wide vs the catalogue size
    // (Sketchfab scenes often include stray props that inflate one axis).
    let s = Math.min(sx, sy, sz);
    const foot = Math.max(size.x / Math.max(spec.size.x, 1e-4), size.z / Math.max(spec.size.z, 1e-4));
    const tall = size.y / Math.max(spec.size.y, 1e-4);
    if (tall > 1e-6 && (foot / tall > 2.5 || tall / foot > 2.5)) {
      s = sy;
    }
    clone.scale.setScalar(s);
  }
  clone.updateMatrixWorld(true);

  const fittedBox = meshBounds(clone);
  const center = new THREE.Vector3();
  fittedBox.getCenter(center);
  clone.position.x -= center.x;
  clone.position.z -= center.z;
  clone.position.y -= fittedBox.min.y;
  clone.position.y += spec.floorOffset ?? 0;
  if (spec.yaw) clone.rotation.y += spec.yaw;

  // Ensure TV screens can still receive the Television picture; cast real soft shadows
  clone.traverse((node) => {
    if (!(node as THREE.Mesh).isMesh) return;
    const mesh = node as THREE.Mesh;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    const name = (mesh.name || '').toLowerCase();
    if (name.includes('screen') || name.includes('display') || name.includes('monitor')) {
      mesh.name = 'tv_screen';
    }
  });

  return fitted;
}

async function loadShared(glbPath: string): Promise<THREE.Object3D | null> {
  if (sharedScenes.has(glbPath)) return sharedScenes.get(glbPath)!;
  if (pending.has(glbPath)) return pending.get(glbPath)!;
  const url = assetUrl(glbPath);
  const p = AssetManager.getInstance()
    .loadGLTF(url)
    .then((gltf) => {
      pending.delete(glbPath);
      if (!gltf?.scene) return null;
      // One draw for each look in the model, not one for each of its parts (src/graphics/MergeStatic.ts):
      // every copy placed shares the joined shape. Screens, doors, blades and the like stay apart
      // Glass made "transmissive" in a model draws the whole room a second time every frame: plain see-through glass
      gltf.scene.traverse((o: THREE.Object3D) => {
        for (const m of [(o as THREE.Mesh).material].flat() as THREE.MeshPhysicalMaterial[]) {
          if (!m || !(m.transmission > 0)) continue;
          m.transmission = 0;
          m.transparent = true;
          m.opacity = Math.min(m.opacity, 0.35);
          m.depthWrite = false;
        }
      });
      mergeStatic(gltf.scene, /screen|display|monitor|blade|door|drawer|lid|water|glass/i);
      sharedScenes.set(glbPath, gltf.scene);
      return gltf.scene;
    });
  pending.set(glbPath, p);
  return p;
}

/** Resolves once every model asked for so far has arrived, or `ms` have passed */
export async function furnitureSettled(ms: number): Promise<void> {
  const end = performance.now() + ms;
  while (pending.size && performance.now() < end) {
    await Promise.race([Promise.all([...pending.values()]), new Promise((done) => setTimeout(done, Math.max(0, end - performance.now())))]);
  }
}

/**
 * Sync group for a catalogue kind that has a real model.
 * Soft shadow first; real mesh swaps in when the GLB is ready.
 */
export function buildRealFurniture(modelType: string): THREE.Group | null {
  const spec = resolveRealSpec(modelType);
  if (!spec) return null;

  const group = new THREE.Group();
  group.name = `real:${modelType}`;
  group.userData.realFurniture = true;
  group.userData.modelType = modelType;
  group.userData.seatTop = spec.seatTop;
  group.userData.realSpec = spec;

  const shadow = softShadow(spec.size.x, spec.size.z);
  group.add(shadow);

  // Sync TV screen so Television can attach before the GLB arrives (panels only — not media consoles)
  const needsTv = /^tv_\d+$/.test(modelType) || modelType === 'tv_75';
  let syncScreen: THREE.Mesh | null = null;
  if (needsTv) {
    syncScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(Math.max(0.4, spec.size.x * 0.92), Math.max(0.28, spec.size.y * 0.78)),
      new THREE.MeshBasicMaterial({ color: 0x0a0a0a }),
    );
    syncScreen.name = 'tv_screen';
    const lift = spec.floorOffset ?? 0;
    // Thin modern panel: plane sits on the front face of the (flat) chassis
    syncScreen.position.set(0, lift + spec.size.y * 0.5, Math.max(0.01, spec.size.z * 0.5 + 0.005));
    group.add(syncScreen);
  }

  markInterior(group);

  void loadShared(spec.glb).then((scene) => {
    if (!scene) return;
    // Keep the contact shadow under the real mesh (do not dispose on load).
    shadow.renderOrder = -1;
    const fitted = fitModel(scene, spec);
    // Prefer the real GLB frame; keep one named tv_screen for Television (sync plane if GLB has none)
    const glbScreens: THREE.Mesh[] = [];
    fitted.traverse((node) => {
      if ((node as THREE.Mesh).isMesh && node.name === 'tv_screen') glbScreens.push(node as THREE.Mesh);
    });
    const glbScreen = glbScreens[0];
    if (glbScreen && syncScreen) {
      // Move the sync plane onto the GLB face size so Television keeps its mesh ref
      syncScreen.geometry.dispose();
      syncScreen.geometry = new THREE.PlaneGeometry(
        Math.max(0.4, spec.size.x * 0.92),
        Math.max(0.28, spec.size.y * 0.78),
      );
      syncScreen.position.copy(glbScreen.position);
      syncScreen.position.z = Math.max(syncScreen.position.z, spec.size.z * 0.5 + 0.01);
      glbScreen.visible = false;
    }
    markInterior(fitted);
    group.add(fitted);
  });

  return group;
}

export function hasRealFurniture(modelType: string): boolean {
  return resolveRealSpec(modelType) !== null;
}

/** Drop shared decor scenes (call when leaving every home). */
export function releaseRealFurnitureCache(): void {
  sharedScenes.clear();
  pending.clear();
}

/** Apply a catalogue colour to fabric materials only. */
export function tintRealFurniture(root: THREE.Object3D, colour: number, hints: string[] = []): void {
  const needles = hints.map((h) => h.toLowerCase());
  root.traverse((node) => {
    if (!(node as THREE.Mesh).isMesh) return;
    const mesh = node as THREE.Mesh;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const mat of mats) {
      if (!mat || !(mat as THREE.MeshStandardMaterial).color) continue;
      const m = mat as THREE.MeshStandardMaterial;
      const name = `${m.name || ''} ${mesh.name || ''}`.toLowerCase();
      const isFabric =
        needles.length === 0
          ? /fabric|cloth|velvet|leather|cushion|sofa|seat/.test(name)
          : needles.some((n) => name.includes(n));
      if (isFabric) m.color.setHex(colour);
    }
  });
}
