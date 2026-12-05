/**
 * PBR floor / wall maps for homes (CC0 Poly Haven). Shared once loaded; never blocks first paint.
 */
import * as THREE from 'three';
import { assetUrl } from '../../assets/assetUrl';

export type DecorSurfaceId = 'wood_floor' | 'herringbone' | 'marble' | 'marble_vein' | 'plaster' | 'tiles';

interface SurfaceMaps {
  map: THREE.Texture;
  normalMap: THREE.Texture;
  roughnessMap: THREE.Texture;
}

/** Real-world size of one texture tile, metres (plank ~0.15 m wide → ~6 planks per wood tile). */
export const SURFACE_METRES: Record<DecorSurfaceId, number> = {
  wood_floor: 1.0,
  herringbone: 1.0,
  marble: 1.0,
  /** ambientCG Marble021 — large grey veins for luxury floors / TV walls */
  marble_vein: 1.2,
  plaster: 2.0,
  /** Poly Haven interior_tiles — beige ceramic laid on the diagonal, for bathrooms and kitchens */
  tiles: 1.9,
};

const FILES: Record<DecorSurfaceId, { diff: string; nor: string; rough: string }> = {
  wood_floor: {
    diff: 'textures/decor/wood_floor_diff.webp',
    nor: 'textures/decor/wood_floor_nor.webp',
    rough: 'textures/decor/wood_floor_rough.webp',
  },
  herringbone: {
    diff: 'textures/decor/herringbone_diff.webp',
    nor: 'textures/decor/herringbone_nor.webp',
    rough: 'textures/decor/herringbone_rough.webp',
  },
  marble: {
    diff: 'textures/decor/marble_diff.webp',
    nor: 'textures/decor/marble_nor.webp',
    rough: 'textures/decor/marble_rough.webp',
  },
  marble_vein: {
    diff: 'textures/decor/marble_vein_diff.webp',
    nor: 'textures/decor/marble_vein_nor.webp',
    rough: 'textures/decor/marble_vein_rough.webp',
  },
  plaster: {
    diff: 'textures/decor/plaster_diff.webp',
    nor: 'textures/decor/plaster_nor.webp',
    rough: 'textures/decor/plaster_rough.webp',
  },
  tiles: {
    diff: 'textures/decor/tiles_diff.webp',
    nor: 'textures/decor/tiles_nor.webp',
    rough: 'textures/decor/tiles_rough.webp',
  },
};

const cache = new Map<DecorSurfaceId, Promise<SurfaceMaps | null>>();
const loader = new THREE.TextureLoader();

function loadMap(path: string, colorSpace: THREE.ColorSpace | null): Promise<THREE.Texture> {
  return new Promise((resolve, reject) => {
    loader.load(
      assetUrl(path),
      (tex) => {
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
        tex.anisotropy = 4;
        if (colorSpace) tex.colorSpace = colorSpace;
        resolve(tex);
      },
      undefined,
      reject,
    );
  });
}

export function loadDecorSurface(id: DecorSurfaceId): Promise<SurfaceMaps | null> {
  const hit = cache.get(id);
  if (hit) return hit;
  const files = FILES[id];
  const p = Promise.all([
    loadMap(files.diff, THREE.SRGBColorSpace),
    loadMap(files.nor, null),
    loadMap(files.rough, null),
  ])
    .then(([map, normalMap, roughnessMap]) => ({ map, normalMap, roughnessMap }))
    .catch(() => null);
  cache.set(id, p);
  return p;
}

/** Pick a floor surface from the catalogue floor-style id. */
export function floorSurfaceId(style: string): DecorSurfaceId {
  if (/marble_vein|veined|carrara/i.test(style)) return 'marble_vein';
  if (/marble|granite|terrazzo/i.test(style)) return 'marble';
  if (/herring|chevron/i.test(style)) return 'herringbone';
  if (/tile|ceramic/i.test(style)) return 'tiles';
  return 'wood_floor';
}

function disposeSlot(mat: THREE.MeshStandardMaterial, key: 'map' | 'normalMap' | 'roughnessMap'): void {
  const old = mat[key];
  if (old) {
    mat[key] = null;
    // Shared cache textures must not be disposed
  }
}

/**
 * Apply a decor surface to a material. Repeats so one tile ≈ `metres` across the mesh.
 * Colour stays as a tint (walls keep paint colour; floors usually white).
 */
export function applyDecorMaps(
  mat: THREE.MeshStandardMaterial,
  maps: SurfaceMaps,
  repeatX: number,
  repeatY: number,
): void {
  const configure = (tex: THREE.Texture) => {
    const t = tex.clone();
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(Math.max(0.5, repeatX), Math.max(0.5, repeatY));
    t.needsUpdate = true;
    return t;
  };
  disposeSlot(mat, 'map');
  disposeSlot(mat, 'normalMap');
  disposeSlot(mat, 'roughnessMap');
  mat.map = configure(maps.map);
  mat.normalMap = configure(maps.normalMap);
  mat.roughnessMap = configure(maps.roughnessMap);
  mat.roughness = 1;
  mat.needsUpdate = true;
}

/** Async: dress floor with PBR maps when ready. */
export function dressFloorPbr(
  mat: THREE.MeshStandardMaterial,
  style: string,
  widthM: number,
  lengthM: number,
): void {
  const id = floorSurfaceId(style);
  const metres = SURFACE_METRES[id];
  void loadDecorSurface(id).then((maps) => {
    if (!maps) return;
    applyDecorMaps(mat, maps, widthM / metres, lengthM / metres);
    mat.color.setHex(0xffffff);
  });
}

/** Async: plaster maps on walls; paint colour tints the diffuse. */
export function dressWallPbr(mat: THREE.MeshStandardMaterial, widthM: number, heightM: number): void {
  const metres = SURFACE_METRES.plaster;
  void loadDecorSurface('plaster').then((maps) => {
    if (!maps) return;
    applyDecorMaps(mat, maps, widthM / metres, heightM / metres);
  });
}
