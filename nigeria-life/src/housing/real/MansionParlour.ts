/**
 * Finished Nigerian luxury mansion parlour — architecture shell + real GLB pieces.
 * Code geometry is walls / floors / ceilings / mouldings / glass / lit strips / curtains only.
 * Furniture is licensed GLBs (Poly Haven CC0, ABO CC BY 4.0) via buildFurniture.
 *
 * Exposure rule: no overblown whites — day mean luminance ~110–160, night ~45–90.
 */
import * as THREE from 'three';
import { mergeStatic } from '../../graphics/MergeStatic';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';
import { assetUrl } from '../../assets/assetUrl';
import { RENDER_LAYERS } from '../../interiors/InteriorTypes';
import { buildFurniture } from '../FurnitureModels';
import { hasRealFurniture, REAL_SPECS, resolveRealSpec } from './RealFurniture';
import { applyDecorMaps, dressWallPbr, loadDecorSurface } from './RoomMaterials';
import { afterStart } from '../../app/LoadTimes';

export const PARLOUR_W = 11;
export const PARLOUR_D = 9;
export const PARLOUR_H = 3.2;
export const MANSION_MARBLE_METRES = 1.2;

/** Warm greige walls — never pure white. */
export const PARLOUR_WALL = 0xd8cfc2;
export const PARLOUR_CEILING = 0xf0ebe3;
export const PARLOUR_WALNUT = 0x3f2a1d;
export const PARLOUR_EMERALD = 0x0f3d2e;
export const PARLOUR_CREAM_VELVET = 0xe8dcc8;

export interface MansionPiece {
  kind: string;
  x: number;
  z: number;
  y?: number;
  yaw?: number;
}

/**
 * Layout: everything faces the TV (−Z). Sofa 3.2 m from the TV wall.
 * Matching armchairs; coffee 1.4 m in the middle of the rug; 10 dining chairs.
 */
export const MANSION_PARLOUR_PIECES: MansionPiece[] = [
  // —— Seating ——
  { kind: 'sectional_sofa', x: -0.2, z: -1.2, yaw: Math.PI },
  { kind: 'modern_lounge', x: -2.65, z: 0.2, yaw: Math.PI / 2 },
  { kind: 'modern_lounge', x: 2.25, z: 0.2, yaw: -Math.PI / 2 },
  { kind: 'ottoman', x: 0.1, z: -0.25 },
  // Coffee is code marble+brass (architecture) — GLB read as a wood bench
  { kind: 'throw_pillows_set', x: -0.45, z: -1.0, y: 0.48 },
  { kind: 'parlour_rug', x: 0, z: -0.7 },

  // Table lamps sit on code marble/brass side tables (architecture)
  { kind: 'table_lamp', x: -1.95, z: -0.65, y: 0.58 },
  { kind: 'table_lamp', x: 1.65, z: -0.65, y: 0.58 },

  // —— TV: 3 m media console + 1.9 m panel (no carved mini table) ——
  { kind: 'home_cinema', x: 0, z: -4.12 },
  { kind: 'tv_75', x: 0, z: -4.0, y: 0.58 },

  // —— Crystal ring chandelier 1.4 m over the rug ——
  { kind: 'crystal_chandelier_ring', x: 0, z: -0.7, y: 2.45 },

  // —— Wall sconces (two a wall) ——
  { kind: 'wall_sconce', x: -5.15, z: -1.6, yaw: Math.PI / 2 },
  { kind: 'wall_sconce', x: -5.15, z: 1.6, yaw: Math.PI / 2 },
  { kind: 'wall_sconce', x: 5.15, z: -1.6, yaw: -Math.PI / 2 },
  { kind: 'wall_sconce', x: 5.15, z: 1.6, yaw: -Math.PI / 2 },

  // —— Dining: 3 m table, 10 chairs pushed in, pendant 0.8 m above top ——
  { kind: 'dining_table_10', x: 3.55, z: -0.15, yaw: Math.PI / 2 },
  { kind: 'dining_chair', x: 3.1, z: -1.25, yaw: Math.PI / 2 },
  { kind: 'dining_chair', x: 3.1, z: -0.7, yaw: Math.PI / 2 },
  { kind: 'dining_chair', x: 3.1, z: -0.15, yaw: Math.PI / 2 },
  { kind: 'dining_chair', x: 3.1, z: 0.4, yaw: Math.PI / 2 },
  { kind: 'dining_chair', x: 3.1, z: 0.95, yaw: Math.PI / 2 },
  { kind: 'dining_chair', x: 4.0, z: -1.25, yaw: -Math.PI / 2 },
  { kind: 'dining_chair', x: 4.0, z: -0.7, yaw: -Math.PI / 2 },
  { kind: 'dining_chair', x: 4.0, z: -0.15, yaw: -Math.PI / 2 },
  { kind: 'dining_chair', x: 4.0, z: 0.4, yaw: -Math.PI / 2 },
  { kind: 'dining_chair', x: 4.0, z: 0.95, yaw: -Math.PI / 2 },
  // Table top ~0.76 → pendant at 0.76 + 0.8 = 1.56 from floor… but hanging from ceiling: y = 0.76+0.8 = 1.56 is wrong for a hanging lamp.
  // Spec: pendant 0.8 m over the table → lamp bottom ≈ 0.76 + 0.8 = 1.56; with 0.7 m fixture, mount ≈ 2.1
  { kind: 'pendant_lamp', x: 3.55, z: -0.15, y: 2.05 },

  // —— Art, console, mirror 1.2×2, plants 1.6 m, bar ——
  { kind: 'wooden_sideboard', x: -4.55, z: 2.2, yaw: Math.PI / 2 },
  { kind: 'full_length_mirror', x: -5.15, z: 2.2, yaw: Math.PI / 2 },
  { kind: 'brass_palm_vase', x: -4.55, z: 2.2, y: 0.92 },
  // Plant sits past the west-wall solid panel (not in the doorway bay)
  { kind: 'pachira_aquatica', x: -4.55, z: -3.85 },
  { kind: 'pachira_aquatica', x: 4.55, z: 3.0 },
  { kind: 'wall_art', x: -5.15, z: -0.35, yaw: Math.PI / 2 },
  { kind: 'wall_art', x: -5.15, z: 0.75, yaw: Math.PI / 2 },
  // Right wall (+X): three artworks, 1.2×2 mirror, console (no lone hanging panel)
  { kind: 'wall_art', x: 5.15, z: -1.55, yaw: -Math.PI / 2 },
  { kind: 'wall_art', x: 5.15, z: -0.15, yaw: -Math.PI / 2 },
  { kind: 'wall_art', x: 5.15, z: 1.25, yaw: -Math.PI / 2 },
  { kind: 'full_length_mirror', x: 5.15, z: 3.05, yaw: -Math.PI / 2 },
  { kind: 'wooden_sideboard', x: 4.45, z: 3.05, yaw: -Math.PI / 2 },
  // Bar console on east wall (south bay) — not a floating hanging panel
  { kind: 'wooden_sideboard', x: 4.45, z: -2.85, yaw: -Math.PI / 2 },
  { kind: 'wine_cabinet', x: 4.45, z: -2.85, y: 0.95 },
  { kind: 'ceramic_vase', x: 4.45, z: -2.5, y: 0.95 },
  // Mantel clock on the code stone surround (no second GLB mantel / hanging panel)
  { kind: 'mantel_clock', x: -3.55, z: -3.05, y: 1.45 },
  // Grand piano — playable (music use) for §6 / phase D proof
  { kind: 'grand_piano', x: 1.1, z: 2.55, yaw: -Math.PI / 2 },
];

export const MANSION_PARLOUR_LAYOUT = MANSION_PARLOUR_PIECES;

export function mansionParlourPieceCount(): number {
  return MANSION_PARLOUR_PIECES.length;
}

function mat(color: number, roughness = 0.55, metalness = 0): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}

function box(
  parent: THREE.Object3D,
  color: number,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  opts?: { roughness?: number; metalness?: number; emissive?: number; emissiveIntensity?: number; name?: string },
): THREE.Mesh {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    new THREE.MeshStandardMaterial({
      color,
      roughness: opts?.roughness ?? 0.55,
      metalness: opts?.metalness ?? 0,
      emissive: opts?.emissive ?? 0x000000,
      emissiveIntensity: opts?.emissiveIntensity ?? 0,
    }),
  );
  mesh.position.set(x, y, z);
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  if (opts?.name) mesh.name = opts.name;
  parent.add(mesh);
  return mesh;
}

function canvasTex(draw: (g: CanvasRenderingContext2D, n: number) => void, n = 512): THREE.CanvasTexture {
  const c = typeof document !== 'undefined' ? document.createElement('canvas') : null;
  if (!c) {
    const data = new Uint8Array([200, 190, 180, 255]);
    const tex = new THREE.DataTexture(data, 1, 1);
    tex.needsUpdate = true;
    return tex as unknown as THREE.CanvasTexture;
  }
  c.width = c.height = n;
  const g = c.getContext('2d')!;
  draw(g, n);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Charcoal stone with irregular gold / cream mineral veins (not sine-wave strokes). */
function darkGoldVeinMap(): THREE.CanvasTexture {
  return canvasTex((g, n) => {
    g.fillStyle = '#4a4038';
    g.fillRect(0, 0, n, n);
    // Soft mineral patches
    for (let i = 0; i < 14; i++) {
      g.fillStyle = `rgba(${55 + (i % 4) * 8},${48 + (i % 3) * 6},${40 + (i % 5) * 4},0.55)`;
      g.beginPath();
      g.ellipse((i * 97 + 40) % n, (i * 61 + 20) % n, 80 + (i % 3) * 40, 40 + (i % 4) * 25, i * 0.5, 0, Math.PI * 2);
      g.fill();
    }
    // Irregular branching veins — random-walk polylines, not periodic waves
    const seed = (s: number) => {
      let x = (s * 1103515245 + 12345) & 0x7fffffff;
      return () => {
        x = (x * 1103515245 + 12345) & 0x7fffffff;
        return x / 0x7fffffff;
      };
    };
    for (let i = 0; i < 16; i++) {
      const rnd = seed(i * 97 + 13);
      const gold = i % 3 !== 2;
      const thick = 4 + (i % 5) * 3;
      g.strokeStyle = gold
        ? `rgba(242,205,120,${0.75 + rnd() * 0.2})`
        : `rgba(255,248,230,${0.55 + rnd() * 0.25})`;
      g.lineWidth = thick;
      g.lineJoin = 'round';
      g.beginPath();
      let x = rnd() * n;
      let y = rnd() * n * 0.15;
      g.moveTo(x, y);
      while (y < n + 20) {
        x += (rnd() - 0.48) * 48;
        y += 10 + rnd() * 22;
        g.lineTo(x, y);
        // Occasional fork stub
        if (rnd() > 0.82) {
          g.moveTo(x, y);
          g.lineTo(x + (rnd() - 0.5) * 70, y + rnd() * 40);
          g.moveTo(x, y);
        }
      }
      g.stroke();
      // Bright hairline core so gold reads at 5 m
      g.strokeStyle = gold
        ? `rgba(255,230,160,${0.5 + rnd() * 0.3})`
        : `rgba(255,255,255,${0.35 + rnd() * 0.25})`;
      g.lineWidth = 1.2 + (i % 3);
      g.beginPath();
      x = (x % n + n) % n;
      y = 0;
      const rnd2 = seed(i * 41 + 7);
      x = rnd2() * n;
      g.moveTo(x, 0);
      while (y < n) {
        x += (rnd2() - 0.5) * 28;
        y += 12 + rnd2() * 16;
        g.lineTo(x, y);
      }
      g.stroke();
    }
  }, 768);
}

/** Floor marble — grey veins readable at 5 m + 1.2 m joint grid. */
function floorVeinMap(): THREE.CanvasTexture {
  return canvasTex((g, n) => {
    g.fillStyle = '#ebe6df';
    g.fillRect(0, 0, n, n);
    for (let i = 0; i < 14; i++) {
      g.strokeStyle = `rgba(${55 + (i % 3) * 20},${60 + (i % 2) * 15},${70},${0.45 + (i % 4) * 0.1})`;
      g.lineWidth = 4 + (i % 4) * 2;
      g.beginPath();
      const x0 = (i * 67) % n;
      g.moveTo(x0, 0);
      for (let y = 0; y <= n; y += 22) {
        g.lineTo(x0 + Math.sin(y * 0.017 + i * 0.6) * 48, y);
      }
      g.stroke();
    }
    // 1.2 m tile joints (one tile = full canvas when repeat = metres/1.2)
    g.strokeStyle = 'rgba(120,118,112,0.55)';
    g.lineWidth = 3;
    g.strokeRect(2, 2, n - 4, n - 4);
  });
}

/** High-contrast fold normals — vertical ridges so velvet reads folds, not a flat panel. */
function fabricNormalMap(): THREE.CanvasTexture {
  return canvasTex((g, n) => {
    g.fillStyle = '#8080ff';
    g.fillRect(0, 0, n, n);
    for (let x = 0; x < n; x += 6) {
      const crest = x % 12 === 0;
      g.fillStyle = crest ? '#c8c8ff' : '#4848d8';
      g.fillRect(x, 0, crest ? 3 : 3, n);
      if (crest) {
        g.fillStyle = '#e0e0ff';
        g.fillRect(x + 1, 0, 1, n);
      }
    }
  }, 512);
}

/**
 * Stone fireplace surround (architecture) — hearth + firebox that HomeLiveUses can light.
 * Faces +X into the parlour. Placed on the solid west-wall bay, not the doorway.
 */
function buildStoneFireplace(parent: THREE.Object3D, x: number, z: number): void {
  const g = new THREE.Group();
  g.name = 'mansion-stone-fireplace';
  g.position.set(x, 0, z);
  g.userData.showParlourKind = 'fireplace_mantel';
  g.userData.modelType = 'fireplace_mantel';
  g.userData.mansionParlour = true;
  // Outer surround
  box(g, 0x6b5e52, 0.42, 1.45, 1.7, 0, 0.725, 0, { roughness: 0.88 });
  // Inner firebox recess
  const boxMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.72, 0.95),
    mat(0x2a221c, 0.92, 0.02),
  );
  boxMesh.position.set(0.12, 0.55, 0);
  boxMesh.name = 'mansion-firebox';
  g.add(boxMesh);
  // Mantel shelf
  box(g, 0x8a7a6a, 0.5, 0.08, 1.85, 0.05, 1.32, 0, { roughness: 0.7 });
  // Hearth slab
  box(g, 0x5c534a, 0.55, 0.08, 1.5, 0.2, 0.04, 0, { roughness: 0.75 });
  // Default-off glow plane (lit by HomeLiveUses / evidence)
  const glow = new THREE.Mesh(
    new THREE.PlaneGeometry(0.75, 0.55),
    new THREE.MeshBasicMaterial({
      color: 0xff8a3a,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  glow.name = 'nl_fireplace_glow';
  glow.position.set(0.35, 0.55, 0);
  glow.rotation.y = Math.PI / 2;
  glow.visible = false;
  g.add(glow);
  // Extra emissive billboard so the lit state reads under SwiftShader
  const flare = new THREE.Mesh(
    new THREE.PlaneGeometry(1.1, 0.9),
    new THREE.MeshBasicMaterial({
      color: 0xffb040,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  flare.name = 'nl_fireplace_flare';
  flare.position.set(0.4, 0.6, 0);
  flare.rotation.y = Math.PI / 2;
  flare.visible = false;
  g.add(flare);
  const coals = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.14, 0.85),
    new THREE.MeshBasicMaterial({ color: 0xff4d1a }),
  );
  coals.name = 'nl_fireplace_coals';
  coals.position.set(0.22, 0.22, 0);
  coals.visible = false;
  g.add(coals);
  g.traverse((n) => n.layers.set(RENDER_LAYERS.INTERIOR));
  parent.add(g);
}

/** Drop grey contact discs under seating / furniture — soft scene shadows only. */
function stripContactDiscs(root: THREE.Object3D): void {
  const kill: THREE.Object3D[] = [];
  root.traverse((n) => {
    if (n.name === 'real-furniture-shadow' || n.name === 'mansion-contact-shadow') {
      kill.push(n);
      return;
    }
    // Any flat MeshBasic circle near the floor (legacy contact discs baked into GLBs / helpers)
    const mesh = n as THREE.Mesh;
    if (!mesh.isMesh) return;
    const geo = mesh.geometry as THREE.BufferGeometry & { type?: string; parameters?: { radius?: number } };
    const isCircle = geo?.type === 'CircleGeometry' || /circle/i.test(geo?.type || '');
    const mat = mesh.material as THREE.MeshBasicMaterial;
    const basic = !!mat && (mat as THREE.MeshBasicMaterial).isMeshBasicMaterial;
    const nearFloor = Math.abs(mesh.position.y) < 0.05 || Math.abs(mesh.getWorldPosition(new THREE.Vector3()).y) < 0.06;
    if (isCircle && basic && nearFloor && (mat.opacity ?? 1) < 0.6) kill.push(n);
  });
  for (const n of kill) n.parent?.remove(n);
}

/** Raise near-black GLB albedo to readable dark brown / charcoal stone (leather, media). */
function liftNearBlackAlbedo(root: THREE.Object3D, target = 0x4a3428): void {
  root.traverse((n) => {
    if (!(n as THREE.Mesh).isMesh) return;
    if (n.name === 'tv_screen' || n.name === 'real-furniture-shadow') return;
    const mats = Array.isArray((n as THREE.Mesh).material)
      ? ((n as THREE.Mesh).material as THREE.Material[])
      : [(n as THREE.Mesh).material as THREE.Material];
    for (const raw of mats) {
      if (!raw || (raw as THREE.MeshBasicMaterial).isMeshBasicMaterial) continue;
      const m = raw as THREE.MeshStandardMaterial;
      if (!m?.color) continue;
      const c = m.color;
      const sum = c.r + c.g + c.b;
      const lum = c.r * 0.2126 + c.g * 0.7152 + c.b * 0.0722;
      // Pure / near-black chassis — lift tint; drop crushing albedo maps so leather/stone read
      if (sum < 0.32 || lum < 0.1) {
        m.color.setHex(target);
        if (m.map) {
          m.map = null;
          m.needsUpdate = true;
        }
      }
      if (typeof m.metalness === 'number' && m.metalness > 0.45) m.metalness = 0.1;
      if (typeof m.roughness === 'number' && m.roughness < 0.3) m.roughness = 0.48;
    }
  });
}

/** Re-apply albedo lift + disc strip after async GLB swap (no grey contact discs). */
function afterRealMeshReady(piece: THREE.Object3D, kind: string): void {
  stripContactDiscs(piece);
  const dark =
    kind === 'dining_chair'
    || kind === 'home_cinema'
    || kind === 'tv_75'
    || kind === 'modern_lounge'
    || kind === 'ottoman'
    || kind === 'throw_pillows_set';
  const target = kind === 'home_cinema' ? 0x5a4030 : 0x4a3428;
  if (dark) liftNearBlackAlbedo(piece, target);
  // Poll while GLB swaps in — keep discs gone; re-lift dark leather/media
  let n = 0;
  const tick = () => {
    stripContactDiscs(piece);
    if (dark) liftNearBlackAlbedo(piece, target);
    if (++n < 48) setTimeout(tick, 100);
  };
  tick();
}

/** 1.4 m marble top + brass legs — middle of the rug, in front of the sofa. */
function buildMarbleBrassCoffee(parent: THREE.Object3D, x: number, z: number): void {
  const g = new THREE.Group();
  g.name = 'mansion-coffee-marble-brass';
  g.position.set(x, 0, z);
  const brass = new THREE.MeshStandardMaterial({ color: 0xc9a227, metalness: 0.92, roughness: 0.22 });
  // Legs sit on the floor (y=0) — height 0.38 → centre at 0.19
  for (const [lx, lz] of [[-0.55, -0.28], [0.55, -0.28], [-0.55, 0.28], [0.55, 0.28]] as const) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.38, 10), brass);
    leg.position.set(lx, 0.19, lz);
    leg.name = 'mansion-coffee-brass-leg';
    g.add(leg);
  }
  // Cross stretcher
  const stretch = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.02, 0.02), brass);
  stretch.position.set(0, 0.12, 0);
  g.add(stretch);
  const topMat = new THREE.MeshStandardMaterial({
    color: 0xe8e4dc,
    roughness: 0.16,
    metalness: 0.08,
  });
  const top = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.04, 0.72), topMat);
  top.position.y = 0.4;
  top.name = 'mansion-coffee-marble-top';
  g.add(top);
  void loadDecorSurface('marble_vein').then((maps) => {
    if (!maps) return;
    applyDecorMaps(topMat, maps, 1.4 / 1.2, 0.72 / 1.2);
    topMat.color.setHex(0xe8e4dc);
    topMat.roughness = 0.16;
    topMat.metalness = 0.08;
  });
  parent.add(g);
}

function buildMarbleBrassSideTable(parent: THREE.Object3D, x: number, z: number): void {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  // Brass legs level on floor
  for (const [lx, lz] of [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]] as const) {
    const leg = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.022, 0.52, 10),
      new THREE.MeshStandardMaterial({ color: 0xc9a227, metalness: 0.9, roughness: 0.22 }),
    );
    leg.position.set(lx, 0.26, lz);
    g.add(leg);
  }
  const topMat = new THREE.MeshStandardMaterial({
    color: 0xe8e4dc,
    roughness: 0.18,
    metalness: 0.08,
  });
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.04, 28), topMat);
  top.position.y = 0.54;
  g.add(top);
  void loadDecorSurface('marble_vein').then((maps) => {
    if (!maps) return;
    applyDecorMaps(topMat, maps, 0.56 / 1.2, 0.56 / 1.2);
    topMat.color.setHex(0xe8e4dc);
    topMat.roughness = 0.18;
    topMat.metalness = 0.08;
  });
  parent.add(g);
}

function fillShelfBooks(parent: THREE.Object3D, sx: number, z: number): void {
  const colours = [0x7f1d1d, 0x1e3a5f, 0x365314, 0x713f12, 0x4c1d95, 0x0f766e, 0x44403c, 0xb45309];
  let n = 0;
  for (const sy of [0.35, 0.95, 1.55, 2.15]) {
    let x = sx - 0.38;
    for (let i = 0; i < 5 && n < 20; i++, n++) {
      const h = 0.22 + (i % 3) * 0.04;
      const w = 0.04 + (i % 2) * 0.015;
      box(parent, colours[(n + i) % colours.length], w, h, 0.18, x, sy + h / 2, z, { roughness: 0.75 });
      x += w + 0.02;
    }
    // Vase / frame on alternate shelves
    if (sy > 0.5) {
      box(parent, 0xd6d3d1, 0.12, 0.18, 0.08, sx + 0.28, sy + 0.1, z + 0.02, { roughness: 0.4 });
    } else {
      const vase = new THREE.Mesh(
        new THREE.CylinderGeometry(0.05, 0.06, 0.2, 10),
        mat(0xc4b5a0, 0.35, 0.1),
      );
      vase.position.set(sx + 0.28, sy + 0.12, z);
      parent.add(vase);
    }
  }
}

/** One 4 m dark-marble TV wall + lit open shelves (~20 props/side) + 3 m media plinth. */
function buildTvWall(shell: THREE.Group): void {
  const wall = new THREE.Group();
  wall.name = 'mansion-tv-wall';
  const z = -PARLOUR_D / 2 + 0.08;

  const slabMat = new THREE.MeshStandardMaterial({
    // Tint multiplies the vein map — keep mid so gold/white veins stay bright
    color: 0x6a5c50,
    roughness: 0.32,
    metalness: 0.08,
    map: darkGoldVeinMap(),
    envMapIntensity: 0.5,
  });
  slabMat.map!.repeat.set(1.4, 1.25);
  const slab = new THREE.Mesh(new THREE.BoxGeometry(4.0, PARLOUR_H, 0.14), slabMat);
  slab.position.set(0, PARLOUR_H / 2, z);
  slab.name = 'mansion-tv-marble';
  slab.receiveShadow = true;
  wall.add(slab);

  // LED line behind / above the TV (warm, not blown out)
  box(wall, 0xffe4c4, 3.4, 0.04, 0.04, 0, 2.15, z + 0.1, {
    emissive: 0xffc978,
    emissiveIntensity: 1.4,
    roughness: 0.9,
    name: 'mansion-tv-led',
  });

  // Open lit shelves — back + sides only (not a solid black panel); books/vases INSIDE
  for (const sx of [-1.55, 1.55]) {
    box(wall, 0x6b4f3a, 1.0, 2.8, 0.06, sx, 1.45, z + 0.18, { roughness: 0.55 }); // back
    box(wall, 0x6b4f3a, 0.06, 2.8, 0.48, sx - 0.47, 1.45, z + 0.4, { roughness: 0.55 });
    box(wall, 0x6b4f3a, 0.06, 2.8, 0.48, sx + 0.47, 1.45, z + 0.4, { roughness: 0.55 });
    for (const sy of [0.28, 0.88, 1.48, 2.08, 2.7]) {
      box(wall, 0x8b6914, 0.92, 0.03, 0.46, sx, sy, z + 0.4, { roughness: 0.5 });
      box(wall, 0xffe8c8, 0.88, 0.015, 0.4, sx, sy + 0.02, z + 0.4, {
        emissive: 0xffd59a,
        emissiveIntensity: 0.85,
        roughness: 0.9,
        name: 'mansion-shelf-glow',
      });
    }
    fillShelfBooks(wall, sx, z + 0.42);
  }

  // 3 m media plinth — dark walnut charcoal (not pure black) + subtle wood maps
  const plinth = box(wall, 0x3d2e22, 3.0, 0.55, 0.55, 0, 0.28, z + 0.4, {
    roughness: 0.45,
    metalness: 0.08,
    name: 'mansion-media-plinth',
  });
  void loadDecorSurface('wood_floor').then((maps) => {
    if (!maps) return;
    const m = plinth.material as THREE.MeshStandardMaterial;
    applyDecorMaps(m, maps, 3.0, 0.55);
    m.color.setHex(0x4a3728);
    m.roughness = 0.5;
    m.metalness = 0.06;
  });
  shell.add(wall);
}

/** Laid table — plates/glasses only (no red runner). */
function buildDiningSetting(shell: THREE.Group): void {
  const set = new THREE.Group();
  set.name = 'mansion-dining-setting';
  const tx = 3.55;
  const tz = -0.15;
  const top = 0.78;
  const plate = (x: number, z: number) => {
    const p = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.11, 0.012, 20),
      mat(0xe8e0d4, 0.4, 0.05),
    );
    p.position.set(tx + x, top, tz + z);
    set.add(p);
    const glass = new THREE.Mesh(
      new THREE.CylinderGeometry(0.03, 0.028, 0.11, 10),
      new THREE.MeshStandardMaterial({
        color: 0xdbeafe,
        roughness: 0.08,
        transparent: true,
        opacity: 0.4,
      }),
    );
    glass.position.set(tx + x + 0.14, top + 0.055, tz + z);
    set.add(glass);
  };
  for (const z of [-1.0, -0.5, 0, 0.5, 1.0]) {
    plate(-0.22, z);
    plate(0.22, z);
  }
  shell.add(set);
}

/** Velvet curtains: 12+ folds each side + sheer — cream / deep emerald, not flat red boxes. */
function buildFloorCurtains(shell: THREE.Group): void {
  const curtains = new THREE.Group();
  curtains.name = 'mansion-floor-curtains';
  const foldNormal = fabricNormalMap();
  const velvet = new THREE.MeshStandardMaterial({
    color: PARLOUR_EMERALD,
    roughness: 0.82,
    metalness: 0,
    normalMap: foldNormal,
    normalScale: new THREE.Vector2(1.35, 1.1),
  });
  const sheerMat = new THREE.MeshStandardMaterial({
    color: 0xf5f0e8,
    roughness: 0.95,
    transparent: true,
    opacity: 0.35,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const z = PARLOUR_D / 2 - 0.2;
  const H = PARLOUR_H - 0.08;
  for (const wx of [-2.2, 2.2]) {
    for (const side of [-1, 1]) {
      const baseX = wx + side * 1.15;
      // 16 vertical folds — width/depth stagger so folds read in eye-height shots — and the outer
      // weight panel: one shape for the whole side, drawn at once, gathered to its side when opened
      const parts: THREE.BufferGeometry[] = [];
      const place = new THREE.Matrix4();
      const turn = new THREE.Quaternion();
      const one = new THREE.Vector3(1, 1, 1);
      for (let i = 0; i < 16; i++) {
        const sw = 0.05 + (i % 3) * 0.022;
        const sd = 0.07 + (i % 5) * 0.022;
        turn.setFromAxisAngle(new THREE.Vector3(0, 1, 0), side * ((i % 5) - 2) * 0.03);
        place.compose(new THREE.Vector3(side * (i * 0.058 - 0.42), H / 2, ((i % 3) - 1) * 0.028), turn, one);
        parts.push(new THREE.BoxGeometry(sw, H * (0.98 + (i % 4) * 0.005), sd).applyMatrix4(place));
      }
      parts.push(new THREE.BoxGeometry(0.3, H, 0.16).translate(side * 0.6, H / 2, 0.02));
      const folds = new THREE.Mesh(mergeGeometries(parts, false)!, velvet);
      for (const p of parts) p.dispose();
      folds.position.set(baseX, 0, z);
      folds.name = 'mansion-curtain-fold';
      folds.userData.curtainSide = side;
      curtains.add(folds);
    }
    // Sheer across the opening
    const sheer = new THREE.Mesh(new THREE.PlaneGeometry(2.2, H - 0.1), sheerMat);
    sheer.position.set(wx, H / 2, z + 0.08);
    sheer.name = 'mansion-curtain-sheer';
    curtains.add(sheer);
    // Rod
    box(curtains, 0x78716c, 2.8, 0.04, 0.04, wx, PARLOUR_H - 0.05, z, { metalness: 0.5, roughness: 0.4 });
  }
  shell.add(curtains);
}

function buildTrayCeiling(shell: THREE.Group): void {
  const ceiling = new THREE.Group();
  ceiling.name = 'mansion-parlour-ceiling';
  const H = PARLOUR_H;
  const band = 0.8;
  const drop = 0.25;
  // Centre tray — warm white, not pure white
  box(ceiling, PARLOUR_CEILING, PARLOUR_W - band * 2 - 0.05, 0.06, PARLOUR_D - band * 2 - 0.05, 0, H - 0.03, 0, {
    roughness: 0.82,
  });
  // Outer band 0.25 m lower with shadow line
  const dropCol = 0xe4ddd2;
  box(ceiling, dropCol, PARLOUR_W - 0.1, drop, band, 0, H - 0.03 - drop / 2, PARLOUR_D / 2 - band / 2, { roughness: 0.72 });
  box(ceiling, dropCol, PARLOUR_W - 0.1, drop, band, 0, H - 0.03 - drop / 2, -PARLOUR_D / 2 + band / 2, { roughness: 0.72 });
  box(ceiling, dropCol, band, drop, PARLOUR_D - band * 2, -PARLOUR_W / 2 + band / 2, H - 0.03 - drop / 2, 0, { roughness: 0.72 });
  box(ceiling, dropCol, band, drop, PARLOUR_D - band * 2, PARLOUR_W / 2 - band / 2, H - 0.03 - drop / 2, 0, { roughness: 0.72 });
  // Shadow line under the drop lip
  for (const [w, d, x, z] of [
    [PARLOUR_W - band * 2, 0.04, 0, PARLOUR_D / 2 - band],
    [PARLOUR_W - band * 2, 0.04, 0, -PARLOUR_D / 2 + band],
    [0.04, PARLOUR_D - band * 2, -PARLOUR_W / 2 + band, 0],
    [0.04, PARLOUR_D - band * 2, PARLOUR_W / 2 - band, 0],
  ] as const) {
    box(ceiling, 0xa8a29e, w, 0.02, d, x, H - drop - 0.02, z, { roughness: 0.9 });
  }
  // Crown
  box(ceiling, 0xe8e0d4, PARLOUR_W - 0.35, 0.09, 0.09, 0, H - drop - 0.1, PARLOUR_D / 2 - band, { roughness: 0.7 });
  box(ceiling, 0xe8e0d4, PARLOUR_W - 0.35, 0.09, 0.09, 0, H - drop - 0.1, -PARLOUR_D / 2 + band, { roughness: 0.7 });
  box(ceiling, 0xe8e0d4, 0.09, 0.09, PARLOUR_D - band * 2, -PARLOUR_W / 2 + band, H - drop - 0.1, 0, { roughness: 0.7 });
  box(ceiling, 0xe8e0d4, 0.09, 0.09, PARLOUR_D - band * 2, PARLOUR_W / 2 - band, H - drop - 0.1, 0, { roughness: 0.7 });
  // Warm cove (modest intensity — no blowout)
  const coveY = H - drop - 0.02;
  for (const [w, d, x, z, name] of [
    [PARLOUR_W - band * 2 - 0.2, 0.04, 0, PARLOUR_D / 2 - band - 0.05, 'mansion-cove-s'],
    [PARLOUR_W - band * 2 - 0.2, 0.04, 0, -PARLOUR_D / 2 + band + 0.05, 'mansion-cove-n'],
    [0.04, PARLOUR_D - band * 2 - 0.2, -PARLOUR_W / 2 + band + 0.05, 0, 'mansion-cove-w'],
    [0.04, PARLOUR_D - band * 2 - 0.2, PARLOUR_W / 2 - band - 0.05, 0, 'mansion-cove-e'],
  ] as const) {
    box(ceiling, 0xffe4c4, w, 0.03, d, x, coveY, z, {
      emissive: 0xffd59a,
      emissiveIntensity: 0.9,
      roughness: 0.9,
      name,
    });
  }
  // 12 downlights — soft, never blow the floor white
  const spots: Array<[number, number]> = [
    [-3.2, 2.4], [-1.1, 2.4], [1.1, 2.4], [3.2, 2.4],
    [-3.2, 0.2], [-1.1, 0.2], [1.1, 0.2], [3.2, 0.2],
    [-3.2, -2.2], [-1.1, -2.2], [1.1, -2.2], [3.2, -2.2],
  ];
  for (const [x, z] of spots) {
    const d = new THREE.Mesh(
      new THREE.CircleGeometry(0.08, 14),
      new THREE.MeshStandardMaterial({
        color: 0xe8dcc8,
        emissive: 0xffe4a0,
        emissiveIntensity: 0.6,
        roughness: 0.5,
      }),
    );
    d.rotation.x = Math.PI / 2;
    d.position.set(x, H - drop - 0.06, z);
    d.name = 'mansion-downlight';
    ceiling.add(d);
    // Wide soft pool (not a hard grey disc under furniture)
    const spot = new THREE.SpotLight(0xffe8c8, 0.055, 8, Math.PI / 3.2, 0.85, 1.8);
    spot.position.set(x, H - drop - 0.1, z);
    spot.target.position.set(x, 0, z);
    spot.castShadow = false;
    spot.name = 'mansion-spot';
    ceiling.add(spot);
    ceiling.add(spot.target);
  }
  shell.add(ceiling);
}

/** Exterior garden HDRI dome behind the south windows. */
function buildGardenView(shell: THREE.Group): void {
  const garden = new THREE.Group();
  garden.name = 'mansion-garden-view';
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(18, 32, 16),
    new THREE.MeshBasicMaterial({ color: 0x88aacc, side: THREE.BackSide }),
  );
  sky.position.set(0, 2, PARLOUR_D / 2 + 6);
  sky.scale.set(1, 0.55, 1);
  sky.name = 'mansion-sky-dome';
  garden.add(sky);

  // The garden and night pictures (2.5 MB) are fetched once the street is playable, not during the splash
  afterStart(() => {
  const loader = new RGBELoader();
  loader.load(
    assetUrl('textures/decor/suburban_garden_1k.hdr'),
    (hdr) => {
      hdr.mapping = THREE.EquirectangularReflectionMapping;
      const mat = sky.material as THREE.MeshBasicMaterial;
      mat.map = hdr;
      mat.color.setHex(0xffffff);
      mat.needsUpdate = true;
      sky.userData.dayMap = hdr;
    },
    undefined,
    () => { /* keep solid colour fallback */ },
  );
  loader.load(
    assetUrl('textures/decor/courtyard_night_1k.hdr'),
    (hdr) => {
      hdr.mapping = THREE.EquirectangularReflectionMapping;
      sky.userData.nightMap = hdr;
    },
    undefined,
    () => {},
  );
  });

  // Soft lawn under the dome so the sill reads garden
  const lawn = new THREE.Mesh(
    new THREE.PlaneGeometry(20, 14),
    new THREE.MeshStandardMaterial({ color: 0x3f6212, roughness: 0.95 }),
  );
  lawn.rotation.x = -Math.PI / 2;
  lawn.position.set(0, -0.05, PARLOUR_D / 2 + 5);
  garden.add(lawn);
  shell.add(garden);
}

function buildRaisedPanels(walls: THREE.Group, wallCol: number): void {
  const mould = 0xc9bdb0;
  // West wall panels (clear raised rectangles)
  for (const [cz, ch] of [[-2.2, 1.8], [0.2, 1.8], [2.4, 1.6]] as const) {
    box(walls, mould, 0.03, ch, 1.4, -PARLOUR_W / 2 + 0.16, 1.35, cz, { roughness: 0.7 });
    box(walls, wallCol, 0.02, ch - 0.12, 1.28, -PARLOUR_W / 2 + 0.18, 1.35, cz, { roughness: 0.78 });
  }
  // East wall panels
  for (const [cz, ch] of [[-2.4, 1.7], [0.0, 1.7], [2.5, 1.6]] as const) {
    box(walls, mould, 0.03, ch, 1.35, PARLOUR_W / 2 - 0.16, 1.35, cz, { roughness: 0.7 });
    box(walls, wallCol, 0.02, ch - 0.12, 1.22, PARLOUR_W / 2 - 0.18, 1.35, cz, { roughness: 0.78 });
  }
}

function buildShell(root: THREE.Group): void {
  const shell = new THREE.Group();
  shell.name = 'mansion-parlour-shell';

  // —— Floor: marble, grey veins, 1.2 m joints, dark border, roughness 0.14 ——
  const floorMat = new THREE.MeshStandardMaterial({
    color: 0xe8e2d8,
    roughness: 0.14,
    metalness: 0.06,
    map: floorVeinMap(),
    envMapIntensity: 0.55,
  });
  floorMat.map!.repeat.set(
    (PARLOUR_W - 0.5) / MANSION_MARBLE_METRES,
    (PARLOUR_D - 0.5) / MANSION_MARBLE_METRES,
  );
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(PARLOUR_W - 0.5, PARLOUR_D - 0.5), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = 0.01;
  floor.name = 'mansion-parlour-floor';
  floor.receiveShadow = true;
  shell.add(floor);
  void loadDecorSurface('marble_vein').then((maps) => {
    if (!maps) return;
    applyDecorMaps(
      floorMat,
      maps,
      (PARLOUR_W - 0.5) / MANSION_MARBLE_METRES,
      (PARLOUR_D - 0.5) / MANSION_MARBLE_METRES,
    );
    floorMat.color.setHex(0xe4ddd2);
    floorMat.roughness = 0.14;
    floorMat.metalness = 0.06;
    floorMat.envMapIntensity = 0.55;
  });
  const bw = 0.42;
  for (const [w, d, x, z] of [
    [PARLOUR_W, bw, 0, PARLOUR_D / 2 - bw / 2],
    [PARLOUR_W, bw, 0, -PARLOUR_D / 2 + bw / 2],
    [bw, PARLOUR_D - bw * 2, -PARLOUR_W / 2 + bw / 2, 0],
    [bw, PARLOUR_D - bw * 2, PARLOUR_W / 2 - bw / 2, 0],
  ] as const) {
    const b = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat(0x3f3a36, 0.4, 0.05));
    b.rotation.x = -Math.PI / 2;
    b.position.set(x, 0.018, z);
    b.name = 'mansion-floor-border';
    shell.add(b);
  }

  // —— Walls: warm greige + raised panels; north flanks + dark walnut feature behind TV ——
  const wallT = 0.12;
  const walls = new THREE.Group();
  walls.name = 'mansion-parlour-walls';
  const flank = (PARLOUR_W - 4.0) / 2;
  // Walnut feature flanks beside the TV slab (one dark feature wall composition)
  box(walls, PARLOUR_WALNUT, flank, PARLOUR_H, wallT, -PARLOUR_W / 2 + flank / 2, PARLOUR_H / 2, -PARLOUR_D / 2 + wallT / 2, {
    roughness: 0.55,
  });
  box(walls, PARLOUR_WALNUT, flank, PARLOUR_H, wallT, PARLOUR_W / 2 - flank / 2, PARLOUR_H / 2, -PARLOUR_D / 2 + wallT / 2, {
    roughness: 0.55,
  });

  // South wall with F2C openings
  box(walls, PARLOUR_WALL, 2.0, PARLOUR_H, wallT, -PARLOUR_W / 2 + 1.0, PARLOUR_H / 2, PARLOUR_D / 2 - wallT / 2, { roughness: 0.78 });
  box(walls, PARLOUR_WALL, 2.0, PARLOUR_H, wallT, PARLOUR_W / 2 - 1.0, PARLOUR_H / 2, PARLOUR_D / 2 - wallT / 2, { roughness: 0.78 });
  box(walls, PARLOUR_WALL, 1.2, PARLOUR_H, wallT, 0, PARLOUR_H / 2, PARLOUR_D / 2 - wallT / 2, { roughness: 0.78 });
  for (const wx of [-2.2, 2.2]) {
    // Slim warm-metal frame only (not black bars)
    box(walls, 0x78716c, 2.5, 0.04, 0.05, wx, 0.04, PARLOUR_D / 2 - 0.02, { metalness: 0.45, roughness: 0.4 });
    box(walls, 0x78716c, 2.5, 0.04, 0.05, wx, PARLOUR_H - 0.06, PARLOUR_D / 2 - 0.02, { metalness: 0.45, roughness: 0.4 });
    box(walls, 0x78716c, 0.04, PARLOUR_H - 0.08, 0.05, wx - 1.22, PARLOUR_H / 2, PARLOUR_D / 2 - 0.02, {
      metalness: 0.45,
      roughness: 0.4,
    });
    box(walls, 0x78716c, 0.04, PARLOUR_H - 0.08, 0.05, wx + 1.22, PARLOUR_H / 2, PARLOUR_D / 2 - 0.02, {
      metalness: 0.45,
      roughness: 0.4,
    });
    const pane = new THREE.Mesh(
      new THREE.PlaneGeometry(2.35, PARLOUR_H - 0.18),
      // Plain see-through glass: "transmission" makes the renderer draw the whole house again each frame
      new THREE.MeshStandardMaterial({
        color: 0xc8d8e8,
        roughness: 0.08,
        metalness: 0,
        transparent: true,
        opacity: 0.22,
        depthWrite: false,
      }),
    );
    pane.position.set(wx, PARLOUR_H / 2, PARLOUR_D / 2 - 0.05);
    pane.name = 'mansion-window-pane';
    walls.add(pane);
  }

  buildGardenView(shell);

  // West entrance — greige, warm jambs (no black bars / black skirting boxes)
  box(walls, PARLOUR_WALL, wallT, PARLOUR_H, 2.6, -PARLOUR_W / 2 + wallT / 2, PARLOUR_H / 2, -PARLOUR_D / 2 + 1.3, { roughness: 0.78 });
  box(walls, PARLOUR_WALL, wallT, PARLOUR_H, 2.6, -PARLOUR_W / 2 + wallT / 2, PARLOUR_H / 2, PARLOUR_D / 2 - 1.3, { roughness: 0.78 });
  box(walls, PARLOUR_WALL, wallT, 0.9, 3.4, -PARLOUR_W / 2 + wallT / 2, PARLOUR_H - 0.45, 0, { roughness: 0.78 });
  box(walls, PARLOUR_WALNUT, 0.08, 2.1, 0.9, -PARLOUR_W / 2 + 0.16, 1.05, -0.5, { roughness: 0.5 });
  box(walls, PARLOUR_WALNUT, 0.08, 2.1, 0.9, -PARLOUR_W / 2 + 0.16, 1.05, 0.5, { roughness: 0.5 });

  // East dining wall
  box(walls, PARLOUR_WALL, wallT, PARLOUR_H, PARLOUR_D, PARLOUR_W / 2 - wallT / 2, PARLOUR_H / 2, 0, { roughness: 0.78 });

  // Warm skirting (greige — not black boxes)
  for (const zWall of [-PARLOUR_D / 2 + 0.1, PARLOUR_D / 2 - 0.1]) {
    box(walls, 0xc9bdb0, PARLOUR_W - 0.3, 0.12, 0.05, 0, 0.06, zWall, { roughness: 0.7 });
    box(walls, 0xc9bdb0, PARLOUR_W - 0.3, 0.1, 0.06, 0, PARLOUR_H - 0.08, zWall, { roughness: 0.7 });
  }
  for (const xWall of [-PARLOUR_W / 2 + 0.1, PARLOUR_W / 2 - 0.1]) {
    box(walls, 0xc9bdb0, 0.05, 0.12, PARLOUR_D - 0.4, xWall, 0.06, 0, { roughness: 0.7 });
    box(walls, 0xc9bdb0, 0.06, 0.1, PARLOUR_D - 0.4, xWall, PARLOUR_H - 0.08, 0, { roughness: 0.7 });
  }

  buildRaisedPanels(walls, PARLOUR_WALL);
  // Plaster maps on greige / walnut wall slabs only (skip metal frames & emissives)
  walls.traverse((n) => {
    if (!(n as THREE.Mesh).isMesh) return;
    const mesh = n as THREE.Mesh;
    const m = mesh.material as THREE.MeshStandardMaterial;
    if (!m?.color || m.map) return;
    if ((m.emissiveIntensity ?? 0) > 0) return;
    if ((m.metalness ?? 0) > 0.2) return;
    const hex = m.color.getHex();
    if (hex !== PARLOUR_WALL && hex !== PARLOUR_WALNUT && hex !== 0xc9bdb0) return;
    const geo = mesh.geometry as THREE.BoxGeometry;
    const w = geo?.parameters?.width ?? 4;
    const h = geo?.parameters?.height ?? PARLOUR_H;
    dressWallPbr(m, Math.max(w, 1), Math.max(h, 1));
  });
  shell.add(walls);
  buildTvWall(shell);
  buildFloorCurtains(shell);

  // Glass partition
  const glass = new THREE.Group();
  glass.name = 'mansion-glass-partition';
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xd6dde6,
    roughness: 0.06,
    metalness: 0,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  });
  const divider = new THREE.Mesh(new THREE.BoxGeometry(0.04, 2.5, 3.4), glassMat);
  divider.position.set(2.15, 1.3, -0.1);
  glass.add(divider);
  // Warm metal muntins (not black bars)
  box(glass, 0x8a8074, 0.05, 2.55, 0.05, 2.15, 1.3, -1.75, { metalness: 0.45, roughness: 0.4 });
  box(glass, 0x8a8074, 0.05, 2.55, 0.05, 2.15, 1.3, 1.55, { metalness: 0.45, roughness: 0.4 });
  box(glass, 0x8a8074, 0.05, 0.05, 3.4, 2.15, 2.55, -0.1, { metalness: 0.45, roughness: 0.4 });
  shell.add(glass);

  // Columns — greige
  for (const z of [-1.35, 1.35]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, PARLOUR_H - 0.2, 16), mat(PARLOUR_WALL, 0.65));
    col.position.set(-PARLOUR_W / 2 + 0.55, (PARLOUR_H - 0.2) / 2, z);
    shell.add(col);
  }

  buildTrayCeiling(shell);
  buildDiningSetting(shell);

  // Marble/brass coffee (1.4 m) + side tables at sofa ends
  buildMarbleBrassCoffee(shell, 0, -2.15);
  buildMarbleBrassSideTable(shell, -1.95, -0.65);
  buildMarbleBrassSideTable(shell, 1.65, -0.65);

  // Code stone surround well proud of the west wall so the lit hearth always reads in evidence
  buildStoneFireplace(shell, -3.6, -3.05);

  // Day fill — low so honest photos land ~110–160 mean (sky residence curves + lamps)
  const key = new THREE.PointLight(0xffe4c4, 0.1, 12, 2);
  key.position.set(0, 2.4, -0.3);
  key.name = 'mansion-key-light';
  shell.add(key);
  const fill = new THREE.PointLight(0xf5efe6, 0.035, 10, 2);
  fill.position.set(3.0, 2.2, 0.4);
  fill.name = 'mansion-fill-light';
  shell.add(fill);
  const lampPool = new THREE.PointLight(0xffc978, 0.12, 4.2, 2);
  lampPool.position.set(0, 1.15, -0.55);
  lampPool.name = 'mansion-lamp-pool';
  shell.add(lampPool);
  const amb = new THREE.AmbientLight(0xe8dcc8, 0.035);
  amb.name = 'mansion-ambient';
  shell.add(amb);

  root.add(shell);
}

function placePiece(root: THREE.Group, place: MansionPiece): void {
  if (!hasRealFurniture(place.kind)) {
    console.warn(`[MansionParlour] skip non-GLB kind: ${place.kind}`);
    return;
  }
  const piece = buildFurniture(place.kind);
  if (!piece) return;
  const spec = resolveRealSpec(place.kind) ?? REAL_SPECS[place.kind];
  piece.position.set(place.x, place.y ?? 0, place.z);
  if (place.y == null && spec?.wall) piece.position.y = spec.elevation ?? 1.8;
  if (place.yaw != null) piece.rotation.y = place.yaw;
  piece.userData.showParlourKind = place.kind;
  piece.userData.mansionParlour = true;
  afterRealMeshReady(piece, place.kind);
  root.add(piece);
}

export function mansionParlourBlocks(ox: number, oz: number): Array<[number, number, number, number]> {
  return [
    [ox - 0.2, oz - 1.2, 1.6, 1.55],
    [ox - 2.65, oz + 0.2, 0.55, 0.55],
    [ox + 2.25, oz + 0.2, 0.55, 0.55],
    [ox, oz - 2.15, 0.75, 0.4],
    [ox, oz - 4.1, 1.6, 0.45],
    [ox + 3.55, oz - 0.15, 1.6, 1.1],
    [ox - 4.55, oz - 3.05, 0.4, 0.9],
    [ox - 4.55, oz + 2.2, 0.4, 0.8],
    [ox - 4.55, oz - 3.85, 0.45, 0.45],
    [ox + 4.55, oz + 3.0, 0.45, 0.45],
  ];
}

/** Dim room fill and warm the lamps for night evidence shots. */
export function setMansionParlourNight(root: THREE.Object3D, night: boolean): void {
  root.traverse((n) => {
    if (n.name === 'mansion-key-light' && (n as THREE.PointLight).isLight) {
      (n as THREE.PointLight).intensity = night ? 0.015 : 0.1;
    }
    if (n.name === 'mansion-fill-light' && (n as THREE.PointLight).isLight) {
      (n as THREE.PointLight).intensity = night ? 0.006 : 0.035;
    }
    if (n.name === 'mansion-ambient' && (n as THREE.AmbientLight).isLight) {
      (n as THREE.AmbientLight).intensity = night ? 0.008 : 0.035;
    }
    if (n.name === 'mansion-lamp-pool' && (n as THREE.PointLight).isLight) {
      // Warm pools at night — keep mean in 45–90
      (n as THREE.PointLight).intensity = night ? 0.22 : 0.12;
      (n as THREE.PointLight).color.setHex(night ? 0xffb347 : 0xffc978);
    }
    if (n.name === 'mansion-sky-dome' && (n as THREE.Mesh).isMesh) {
      const mat = (n as THREE.Mesh).material as THREE.MeshBasicMaterial;
      const dayMap = n.userData.dayMap as THREE.Texture | undefined;
      const nightMap = n.userData.nightMap as THREE.Texture | undefined;
      if (night && nightMap) {
        mat.map = nightMap;
        mat.color.setHex(0xffffff);
      } else if (!night && dayMap) {
        mat.map = dayMap;
        mat.color.setHex(0xffffff);
      } else {
        mat.map = null;
        mat.color.setHex(night ? 0x0a1020 : 0x88aacc);
      }
      mat.needsUpdate = true;
    }
    if (n.name === 'mansion-window-pane' && (n as THREE.Mesh).isMesh) {
      const mat = (n as THREE.Mesh).material as THREE.MeshStandardMaterial;
      mat.color.setHex(night ? 0x0f172a : 0xc8d8e8);
      mat.opacity = night ? 0.65 : 0.22;
    }
    if ((n.name === 'mansion-tv-led' || n.name === 'mansion-shelf-glow' || /^mansion-cove-/.test(n.name))
      && (n as THREE.Mesh).isMesh) {
      const mat = (n as THREE.Mesh).material as THREE.MeshStandardMaterial;
      if (mat.emissive) {
        mat.emissiveIntensity = night
          ? (n.name === 'mansion-tv-led' ? 1.8 : 0.9)
          : (n.name === 'mansion-tv-led' ? 1.4 : 0.55);
      }
    }
    if ((n as THREE.SpotLight).isSpotLight) {
      (n as THREE.SpotLight).intensity = night ? 0.01 : 0.04;
    }
  });
}

export function buildMansionParlour(): THREE.Group {
  const root = new THREE.Group();
  root.name = 'mansion-parlour';
  buildShell(root);
  for (const place of MANSION_PARLOUR_PIECES) placePiece(root, place);
  stripContactDiscs(root);
  // The shell's hundreds of boxes drawn as a few (src/graphics/MergeStatic.ts); what lights up, opens or moves stays apart
  const shell = root.getObjectByName('mansion-parlour-shell');
  if (shell) mergeStatic(shell, /cove|pane|hdri|sky-dome|tv-led|tv_screen|glow|floor-curtains|fire|coal|flare|bath|water|door|screen|piano|mirror|ceiling|tray/i);
  root.userData.pieceCount = MANSION_PARLOUR_PIECES.length;
  return root;
}
