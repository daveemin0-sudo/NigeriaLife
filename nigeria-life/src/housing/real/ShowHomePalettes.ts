/**
 * Per-class show-home look (Phase C): wall, floor, ceiling, curtain and light mood.
 * Estate mansion keeps its own greige/marble modules — these cover the other four.
 */
import * as THREE from 'three';

export type ShowHomeClass = 'selfcontain' | 'flat2' | 'duplex4' | 'penthouse';

export interface ShowHomePalette {
  id: ShowHomeClass;
  label: string;
  /** Catalogue wall colour id when available, else hex applied directly. */
  wallHex: number;
  floorStyle: string;
  floorRoughness: number;
  ceilingHex: number;
  curtainHex: number;
  /** Soft fill for PointLights that tag as ceiling_light. */
  lightHex: number;
  lightIntensity: number;
}

/** Distinct Nigerian-taste palettes — modest → polished. */
export const SHOW_HOME_PALETTES: Record<ShowHomeClass, ShowHomePalette> = {
  selfcontain: {
    id: 'selfcontain',
    label: 'Self-contain',
    wallHex: 0xf1dfb8, // cream — clean, cared for
    floorStyle: 'terrazzo',
    floorRoughness: 0.4,
    ceilingHex: 0xf7f0e6,
    curtainHex: 0x5b7c6a, // faded sage cotton
    lightHex: 0xffe4c4,
    lightIntensity: 0.95,
  },
  flat2: {
    id: 'flat2',
    label: '2-bed flat',
    wallHex: 0xe8dcc8, // warm sand
    floorStyle: 'parquet_wood',
    floorRoughness: 0.45,
    ceilingHex: 0xf5efe6,
    curtainHex: 0x7a3b2e, // adire-brown
    lightHex: 0xffe8d0,
    lightIntensity: 1.05,
  },
  duplex4: {
    id: 'duplex4',
    label: '4-bed duplex',
    wallHex: 0xe5d5c5, // soft clay cream
    floorStyle: 'chevron_oak',
    floorRoughness: 0.38,
    ceilingHex: 0xf3ebe1,
    curtainHex: 0x1e3a5f, // indigo
    lightHex: 0xffefd5,
    lightIntensity: 1.15,
  },
  penthouse: {
    id: 'penthouse',
    label: 'Penthouse',
    wallHex: 0xe7e2db, // cool stone
    floorStyle: 'calacatta_gold',
    floorRoughness: 0.14,
    ceilingHex: 0xf8f5f0,
    curtainHex: 0x334155, // charcoal sheer mood
    lightHex: 0xfff4e6,
    lightIntensity: 1.25,
  },
};

export interface ShowHomeContext {
  propertyId?: string | null;
  /** `briefOf` / `briefNow` — kind + bedrooms. */
  brief?: { kind?: string; bedrooms?: number; storeys?: number; name?: string } | null;
  /** Property display name (e.g. "Eko Atlantic Penthouse"). */
  homeName?: string | null;
}

/** Map the current residence onto a show-home class (mansion excluded). */
export function showHomeClassFor(ctx: ShowHomeContext | string | null | undefined): ShowHomeClass | null {
  const c: ShowHomeContext = typeof ctx === 'string' || ctx == null
    ? { propertyId: ctx }
    : ctx;
  const id = c.propertyId ?? '';
  const name = `${c.homeName ?? ''} ${c.brief?.kind ?? ''}`;
  const beds = c.brief?.bedrooms ?? 0;
  const kind = c.brief?.kind ?? '';

  if (isEstateMansionHome(c)) return null;

  if (/mushin_room|self.?contain|face.?me/i.test(id) || kind === 'self-contain') return 'selfcontain';
  if (/eko_penthouse|penthouse|maitama_penthouse/i.test(id) || /penthouse/i.test(name)) return 'penthouse';
  if (/magodo|duplex4|ajah_duplex|lekki_duplex/i.test(id) || (kind === 'house' && (c.brief?.storeys ?? 1) >= 2 && beds >= 3 && beds <= 5)) {
    return 'duplex4';
  }
  if (/palm_view|flat2|2.?bed|gbagada|maryland/i.test(id) || (kind === 'flat' && beds <= 2) || kind === 'room-parlour') {
    return 'flat2';
  }
  if (kind === 'flat' && beds >= 3) return 'penthouse';
  return null;
}

export function isEstateMansionHome(ctx: ShowHomeContext | string | null | undefined): boolean {
  const c: ShowHomeContext = typeof ctx === 'string' || ctx == null
    ? { propertyId: ctx }
    : ctx;
  const id = c.propertyId ?? '';
  const name = c.homeName ?? '';
  const beds = c.brief?.bedrooms ?? 0;
  if (/banana_island|estate.?mansion/i.test(id)) return true;
  if (/\bvilla\b|\bmansion\b/i.test(name) && beds >= 5) return true;
  if (c.brief?.kind === 'house' && beds >= 6) return true;
  return false;
}

/**
 * Paint shared shell meshes for a show-home class. Skips mansion-parlour / mansion-wing.
 */
export function applyShowHomePalette(root: THREE.Object3D, palette: ShowHomePalette): void {
  root.traverse((n) => {
    let underMansion = false;
    for (let p: THREE.Object3D | null = n; p; p = p.parent) {
      if (p.name === 'mansion-parlour' || p.name === 'mansion-wing') {
        underMansion = true;
        break;
      }
    }
    if (underMansion) return;

    const name = n.name || '';
    const parent = n.parent?.name || '';

    if ((n as THREE.Light).isLight && /ceiling_light|roomAmbient|pop/i.test(name + parent)) {
      const L = n as THREE.PointLight;
      if (L.color) L.color.setHex(palette.lightHex);
      if (typeof L.intensity === 'number') L.intensity = palette.lightIntensity;
    }

    if (!(n as THREE.Mesh).isMesh) return;
    const mesh = n as THREE.Mesh;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const mat of mats) {
      const std = mat as THREE.MeshStandardMaterial;
      if (!std?.color) continue;

      if (/shell_wall|home_partition|upper_wall|parapet|home_front_wall/i.test(name)) {
        std.color.setHex(palette.wallHex);
        std.roughness = 0.82;
      }
      if (/pop ceiling|ceiling|cornice/i.test(name + parent) && !/light/i.test(name)) {
        std.color.setHex(palette.ceilingHex);
        std.roughness = 0.88;
      }
      if (/curtain|drape|blind|shutter/i.test(name + parent) || /curtain/i.test(String(mesh.userData?.modelType || ''))) {
        std.color.setHex(palette.curtainHex);
        std.roughness = 0.9;
      }
    }
  });
}
