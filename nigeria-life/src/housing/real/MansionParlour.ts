/**
 * Finished Nigerian luxury mansion parlour — architecture shell + 25+ real GLB pieces.
 * Code geometry is walls / floors / ceilings / mouldings / glass / lit strips only
 * (CURSOR_PROMPT_HOMES). Furniture is licensed GLBs via buildFurniture.
 */
import * as THREE from 'three';
import { buildFurniture } from '../FurnitureModels';
import { hasRealFurniture, REAL_SPECS, resolveRealSpec } from './RealFurniture';
import { applyDecorMaps, loadDecorSurface } from './RoomMaterials';

/** Parlour size in metres (local coords, origin at room centre). */
export const PARLOUR_W = 11;
export const PARLOUR_D = 9;
export const PARLOUR_H = 3.2;
/** Marble tile real-world size for mansion floors (CURSOR_PROMPT_HOMES). */
export const MANSION_MARBLE_METRES = 1.2;

export interface MansionPiece {
  kind: string;
  x: number;
  z: number;
  y?: number;
  yaw?: number;
}

/**
 * Measured layout. Seating faces −Z toward the TV feature wall.
 * Sofa seatTop ~0.48 · coffee table ~0.42 · dining table 0.76 · TV bottom ~0.85 ·
 * chandelier bottom ≥2.1 · lamps ON tables · clocks ON walls/mantel · bottles IN shelves.
 */
export const MANSION_PARLOUR_PIECES: MansionPiece[] = [
  // —— Seating on the 3.5×4.5 rug ——
  { kind: 'sectional_sofa', x: 0, z: 2.55, yaw: Math.PI },
  { kind: 'armchair', x: -2.45, z: 1.05, yaw: Math.PI / 2 },
  { kind: 'armchair', x: 2.45, z: 1.05, yaw: -Math.PI / 2 },
  { kind: 'ottoman', x: 0.2, z: 1.1 },
  { kind: 'coffee_table', x: 0, z: 0.8 },
  { kind: 'throw_pillows_set', x: -0.5, z: 2.35, y: 0.48 },
  { kind: 'side_table', x: -1.55, z: 2.5 },
  { kind: 'side_table', x: 1.55, z: 2.5 },
  // Table lamps ON the side tables (table top ≈ 0.55 m) — never floor lamps
  { kind: 'table_lamp', x: -1.55, z: 2.5, y: 0.55 },
  { kind: 'table_lamp', x: 1.55, z: 2.5, y: 0.55 },

  // —— North (−Z) TV wall: media unit + modern flat + filled shelves ——
  { kind: 'home_cinema', x: 0, z: -3.85 },
  { kind: 'tv_75', x: 0, z: -3.72 }, // floorOffset 0.85 → bottom ≈ 0.85 m on/above console
  { kind: 'bookshelf', x: -2.15, z: -3.85 },
  { kind: 'bookshelf', x: 2.15, z: -3.85 },
  { kind: 'boutique_shelves', x: -3.35, z: -3.85 },
  { kind: 'wine_wall', x: 3.35, z: -3.85 },
  // Bottles / vases / frames IN or ON the shelves (not empty boxes)
  { kind: 'wine_cabinet', x: -2.15, z: -3.72, y: 0.55 },
  { kind: 'wine_cabinet', x: -2.15, z: -3.72, y: 1.15 },
  { kind: 'tea_set', x: -2.15, z: -3.72, y: 1.65 },
  { kind: 'wine_cabinet', x: 2.15, z: -3.72, y: 0.55 },
  { kind: 'ceramic_vase', x: 2.15, z: -3.72, y: 1.2 },
  { kind: 'marble_bust', x: 2.15, z: -3.72, y: 1.75 },
  { kind: 'ceramic_vase', x: -3.35, z: -3.72, y: 0.9 },
  { kind: 'antique_vase', x: -3.35, z: -3.72, y: 1.55 },
  { kind: 'wine_cabinet', x: 3.35, z: -3.72, y: 0.85 },
  { kind: 'brass_palm_vase', x: 3.35, z: -3.72, y: 1.5 },
  { kind: 'wall_art', x: -1.05, z: -4.38 },
  { kind: 'hanging_frame', x: 1.05, z: -4.38 },

  // —— Ceiling & wall lights ——
  { kind: 'ring_chandelier', x: 0, z: 0.35, y: 2.2 }, // bottom ≥ 2.1; top under 3.2 tray
  { kind: 'wall_sconce', x: -5.2, z: 0.4, yaw: Math.PI / 2 },
  { kind: 'wall_sconce', x: 5.2, z: 0.4, yaw: -Math.PI / 2 },

  // —— South (+Z) windows with velvet curtains (y:0 so they hang from floor to ~2.4 m) ——
  { kind: 'curtains_velvet', x: -2.2, z: 4.28, y: 0, yaw: Math.PI },
  { kind: 'curtains_velvet', x: 2.2, z: 4.28, y: 0, yaw: Math.PI },

  // —— Dining zone east of glass partition ——
  { kind: 'dining_table_10', x: 3.65, z: -0.15, yaw: Math.PI / 2 },
  { kind: 'dining_chair', x: 2.75, z: -1.35, yaw: Math.PI / 2 },
  { kind: 'dining_chair', x: 2.75, z: -0.45, yaw: Math.PI / 2 },
  { kind: 'dining_chair', x: 2.75, z: 0.45, yaw: Math.PI / 2 },
  { kind: 'dining_chair', x: 2.75, z: 1.35, yaw: Math.PI / 2 },
  { kind: 'dining_chair', x: 4.55, z: -1.35, yaw: -Math.PI / 2 },
  { kind: 'dining_chair', x: 4.55, z: -0.45, yaw: -Math.PI / 2 },
  { kind: 'dining_chair', x: 4.55, z: 0.45, yaw: -Math.PI / 2 },
  { kind: 'dining_chair', x: 4.55, z: 1.35, yaw: -Math.PI / 2 },

  // —— Console, plants, fireplace ——
  { kind: 'wooden_sideboard', x: -4.45, z: 2.05, yaw: Math.PI / 2 },
  { kind: 'wall_mirror', x: -5.2, z: 2.05, yaw: Math.PI / 2 },
  { kind: 'brass_palm_vase', x: -4.45, z: 2.05, y: 0.9 },
  { kind: 'potted_palm', x: -4.65, z: -2.75 },
  { kind: 'potted_plant', x: 4.65, z: 3.15 },
  { kind: 'fireplace_mantel', x: -4.65, z: -0.55, yaw: Math.PI / 2 },
  { kind: 'mantel_clock', x: -4.65, z: -0.55, y: 1.35 }, // ON the mantel
  { kind: 'wall_clock', x: 5.2, z: -2.15, yaw: -Math.PI / 2 },
  { kind: 'green_parlour_chair', x: -3.25, z: 0.15, yaw: Math.PI / 2 },
  { kind: 'chinese_armchair', x: 1.9, z: 2.7, yaw: -Math.PI * 0.85 },
];

/** Alias for callers that expect a LAYOUT export; same as MANSION_PARLOUR_PIECES. */
export const MANSION_PARLOUR_LAYOUT = MANSION_PARLOUR_PIECES;

export function mansionParlourPieceCount(): number {
  return MANSION_PARLOUR_PIECES.length;
}

/** Map layout aliases onto catalogue modelTypes that have real GLBs. */
function resolveKind(kind: string): string {
  if (kind === 'desk_lamp_on_table') return 'table_lamp';
  return kind;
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
  opts?: { roughness?: number; metalness?: number; emissive?: number; emissiveIntensity?: number },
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
  parent.add(mesh);
  return mesh;
}

/** Architecture: marble floor, tray ceiling, panelled walls, TV feature wall, glass, columns. */
function buildShell(root: THREE.Group): void {
  const shell = new THREE.Group();
  shell.name = 'mansion-parlour-shell';

  // —— Floor (1.2 m marble tiles) + dark border ——
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(PARLOUR_W - 0.3, PARLOUR_D - 0.3),
    mat(0xffffff, 0.25, 0.05),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = 0.01;
  floor.name = 'mansion-parlour-floor';
  floor.receiveShadow = true;
  shell.add(floor);
  void loadDecorSurface('marble').then((maps) => {
    if (!maps) return;
    applyDecorMaps(
      floor.material as THREE.MeshStandardMaterial,
      maps,
      (PARLOUR_W - 0.3) / MANSION_MARBLE_METRES,
      (PARLOUR_D - 0.3) / MANSION_MARBLE_METRES,
    );
    (floor.material as THREE.MeshStandardMaterial).roughness = 0.2;
    (floor.material as THREE.MeshStandardMaterial).metalness = 0.08;
  });

  // Darker marble border strip (inset frame)
  const bw = 0.2;
  const borderMat = mat(0x292524, 0.3, 0.12);
  for (const [w, d, x, z] of [
    [PARLOUR_W, bw, 0, PARLOUR_D / 2 - bw / 2],
    [PARLOUR_W, bw, 0, -PARLOUR_D / 2 + bw / 2],
    [bw, PARLOUR_D - bw * 2, -PARLOUR_W / 2 + bw / 2, 0],
    [bw, PARLOUR_D - bw * 2, PARLOUR_W / 2 - bw / 2, 0],
  ] as const) {
    const b = new THREE.Mesh(new THREE.PlaneGeometry(w, d), borderMat.clone());
    b.rotation.x = -Math.PI / 2;
    b.position.set(x, 0.015, z);
    shell.add(b);
  }
  void loadDecorSurface('marble').then((maps) => {
    if (!maps) return;
    shell.traverse((n) => {
      const m = n as THREE.Mesh;
      if (!m.isMesh || m === floor) return;
      const matStd = m.material as THREE.MeshStandardMaterial;
      if (matStd?.color?.getHex() === 0x292524) {
        applyDecorMaps(matStd, maps, 2, 0.4);
        matStd.color.setHex(0x44403c);
      }
    });
  });

  // Large rug under seating (floor dressing — not catalogue furniture)
  const rug = new THREE.Mesh(
    new THREE.PlaneGeometry(3.5, 4.5),
    new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.95, metalness: 0 }),
  );
  rug.rotation.x = -Math.PI / 2;
  rug.position.set(0, 0.022, 1.05);
  rug.name = 'mansion-parlour-rug';
  shell.add(rug);

  // —— Walls (warm white) ——
  const wallCol = 0xf5f0e8;
  const wallH = PARLOUR_H;
  const wallT = 0.12;
  const walls = new THREE.Group();
  walls.name = 'mansion-parlour-walls';

  // North (−Z) veined marble feature wall (~4–5 m behind TV)
  const feature = box(walls, 0xffffff, 5.0, wallH, wallT, 0, wallH / 2, -PARLOUR_D / 2 + wallT / 2, {
    roughness: 0.18,
    metalness: 0.08,
  });
  feature.name = 'mansion-feature-wall';
  void loadDecorSurface('marble').then((maps) => {
    if (!maps) return;
    applyDecorMaps(
      feature.material as THREE.MeshStandardMaterial,
      maps,
      5.0 / MANSION_MARBLE_METRES,
      wallH / MANSION_MARBLE_METRES,
    );
  });
  // Flanking north panels
  const flank = (PARLOUR_W - 5.0) / 2;
  box(walls, wallCol, flank, wallH, wallT, -PARLOUR_W / 2 + flank / 2, wallH / 2, -PARLOUR_D / 2 + wallT / 2);
  box(walls, wallCol, flank, wallH, wallT, PARLOUR_W / 2 - flank / 2, wallH / 2, -PARLOUR_D / 2 + wallT / 2);

  // South (+Z) wall with floor-to-ceiling window openings + black frames
  box(walls, wallCol, 2.2, wallH, wallT, -PARLOUR_W / 2 + 1.1, wallH / 2, PARLOUR_D / 2 - wallT / 2);
  box(walls, wallCol, 2.2, wallH, wallT, PARLOUR_W / 2 - 1.1, wallH / 2, PARLOUR_D / 2 - wallT / 2);
  box(walls, wallCol, 1.4, wallH, wallT, 0, wallH / 2, PARLOUR_D / 2 - wallT / 2);
  // Headers above openings
  box(walls, wallCol, 2.4, 0.35, wallT, -2.2, wallH - 0.175, PARLOUR_D / 2 - wallT / 2);
  box(walls, wallCol, 2.4, 0.35, wallT, 2.2, wallH - 0.175, PARLOUR_D / 2 - wallT / 2);
  for (const wx of [-2.2, 2.2]) {
    box(walls, 0x0f172a, 2.4, 0.06, 0.08, wx, 0.08, PARLOUR_D / 2 - 0.02, { roughness: 0.3, metalness: 0.65 });
    box(walls, 0x0f172a, 2.4, 0.06, 0.08, wx, wallH - 0.4, PARLOUR_D / 2 - 0.02, { roughness: 0.3, metalness: 0.65 });
    box(walls, 0x0f172a, 0.06, wallH - 0.5, 0.08, wx - 1.17, wallH / 2 - 0.05, PARLOUR_D / 2 - 0.02, {
      roughness: 0.3,
      metalness: 0.65,
    });
    box(walls, 0x0f172a, 0.06, wallH - 0.5, 0.08, wx + 1.17, wallH / 2 - 0.05, PARLOUR_D / 2 - 0.02, {
      roughness: 0.3,
      metalness: 0.65,
    });
    box(walls, 0x0f172a, 0.06, wallH - 0.5, 0.08, wx, wallH / 2 - 0.05, PARLOUR_D / 2 - 0.02, {
      roughness: 0.3,
      metalness: 0.65,
    });
    // Glass pane in opening
    const pane = new THREE.Mesh(
      new THREE.PlaneGeometry(2.2, wallH - 0.55),
      new THREE.MeshPhysicalMaterial({
        color: 0xc7d2fe,
        roughness: 0.05,
        metalness: 0,
        transmission: 0.9,
        transparent: true,
        opacity: 0.35,
        thickness: 0.02,
      }),
    );
    pane.position.set(wx, wallH / 2 - 0.05, PARLOUR_D / 2 - 0.06);
    walls.add(pane);
  }

  // West (−X) entrance with double-door opening (door leaves 2.1 m)
  box(walls, wallCol, wallT, wallH, 2.8, -PARLOUR_W / 2 + wallT / 2, wallH / 2, -PARLOUR_D / 2 + 1.4);
  box(walls, wallCol, wallT, wallH, 2.8, -PARLOUR_W / 2 + wallT / 2, wallH / 2, PARLOUR_D / 2 - 1.4);
  box(walls, wallCol, wallT, 0.9, 3.4, -PARLOUR_W / 2 + wallT / 2, wallH - 0.45, 0);
  box(walls, 0x1c1917, 0.1, 2.1, 0.08, -PARLOUR_W / 2 + 0.12, 1.05, -0.95, { roughness: 0.4, metalness: 0.2 });
  box(walls, 0x1c1917, 0.1, 2.1, 0.08, -PARLOUR_W / 2 + 0.12, 1.05, 0.95, { roughness: 0.4, metalness: 0.2 });
  box(walls, 0x1c1917, 0.1, 0.1, 1.98, -PARLOUR_W / 2 + 0.12, 2.15, 0, { roughness: 0.4, metalness: 0.2 });
  box(walls, 0x292524, 0.05, 2.05, 0.9, -PARLOUR_W / 2 + 0.18, 1.025, -0.48, { roughness: 0.45 });
  box(walls, 0x292524, 0.05, 2.05, 0.9, -PARLOUR_W / 2 + 0.18, 1.025, 0.48, { roughness: 0.45 });

  // East (+X) dining wall
  box(walls, wallCol, wallT, wallH, PARLOUR_D, PARLOUR_W / 2 - wallT / 2, wallH / 2, 0);

  // Skirting + cornice mouldings
  for (const zWall of [-PARLOUR_D / 2 + 0.08, PARLOUR_D / 2 - 0.08]) {
    box(walls, 0xfafaf9, PARLOUR_W - 0.2, 0.12, 0.06, 0, 0.06, zWall, { roughness: 0.7 });
    box(walls, 0xfafaf9, PARLOUR_W - 0.2, 0.1, 0.08, 0, wallH - 0.08, zWall, { roughness: 0.65 });
  }
  for (const xWall of [-PARLOUR_W / 2 + 0.08, PARLOUR_W / 2 - 0.08]) {
    box(walls, 0xfafaf9, 0.06, 0.12, PARLOUR_D - 0.4, xWall, 0.06, 0, { roughness: 0.7 });
    box(walls, 0xfafaf9, 0.08, 0.1, PARLOUR_D - 0.4, xWall, wallH - 0.08, 0, { roughness: 0.65 });
  }

  void loadDecorSurface('plaster').then((maps) => {
    if (!maps) return;
    walls.traverse((n) => {
      const m = n as THREE.Mesh;
      if (!m.isMesh) return;
      const matStd = m.material as THREE.MeshStandardMaterial;
      if (!matStd?.color) return;
      const c = matStd.color.getHex();
      if (c === wallCol || c === 0xfafaf9) {
        applyDecorMaps(matStd, maps, 4, wallH / 2);
      }
    });
  });

  shell.add(walls);

  // —— Black-framed glass partition (dining east) ——
  const glass = new THREE.Group();
  glass.name = 'mansion-glass-partition';
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xe2e8f0,
    roughness: 0.05,
    metalness: 0,
    transmission: 0.85,
    transparent: true,
    opacity: 0.5,
    thickness: 0.05,
  });
  const divider = new THREE.Mesh(new THREE.BoxGeometry(0.04, 2.4, 3.6), glassMat);
  divider.position.set(2.05, 1.3, 0.2);
  glass.add(divider);
  box(glass, 0x0f172a, 0.06, 2.5, 0.06, 2.05, 1.3, -1.6, { metalness: 0.7, roughness: 0.25 });
  box(glass, 0x0f172a, 0.06, 2.5, 0.06, 2.05, 1.3, 2.0, { metalness: 0.7, roughness: 0.25 });
  box(glass, 0x0f172a, 0.06, 0.06, 3.66, 2.05, 2.55, 0.2, { metalness: 0.7, roughness: 0.25 });
  box(glass, 0x0f172a, 0.06, 0.06, 3.66, 2.05, 0.1, 0.2, { metalness: 0.7, roughness: 0.25 });
  shell.add(glass);

  // —— Two columns at west entrance ——
  for (const z of [-1.35, 1.35]) {
    const col = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.2, wallH - 0.15, 16),
      mat(0xf5f0e8, 0.55),
    );
    col.position.set(-PARLOUR_W / 2 + 0.55, (wallH - 0.15) / 2, z);
    shell.add(col);
    box(shell, 0xe7e5e4, 0.45, 0.08, 0.45, -PARLOUR_W / 2 + 0.55, 0.04, z);
    box(shell, 0xe7e5e4, 0.42, 0.1, 0.42, -PARLOUR_W / 2 + 0.55, wallH - 0.12, z);
  }

  // —— Tray / coffered ceiling + lit cove (stepped so it reads from eye height) ——
  const ceiling = new THREE.Group();
  ceiling.name = 'mansion-parlour-ceiling';
  // Outer ceiling plane
  box(ceiling, 0xfafaf9, PARLOUR_W - 0.15, 0.06, PARLOUR_D - 0.15, 0, wallH - 0.03, 0, { roughness: 0.88 });
  // Step down (tray edge) — darker so the coffer reads
  box(ceiling, 0xd6d3d1, PARLOUR_W - 0.15, 0.12, 0.14, 0, wallH - 0.12, PARLOUR_D / 2 - 0.85, { roughness: 0.7 });
  box(ceiling, 0xd6d3d1, PARLOUR_W - 0.15, 0.12, 0.14, 0, wallH - 0.12, -PARLOUR_D / 2 + 0.85, { roughness: 0.7 });
  box(ceiling, 0xd6d3d1, 0.14, 0.12, PARLOUR_D - 1.7, -PARLOUR_W / 2 + 0.85, wallH - 0.12, 0, { roughness: 0.7 });
  box(ceiling, 0xd6d3d1, 0.14, 0.12, PARLOUR_D - 1.7, PARLOUR_W / 2 - 0.85, wallH - 0.12, 0, { roughness: 0.7 });
  // Inner tray face
  box(ceiling, 0xf5f5f4, PARLOUR_W - 1.7, 0.05, PARLOUR_D - 1.7, 0, wallH - 0.2, 0, { roughness: 0.82 });
  // Emissive cove light strip on the tray step
  box(ceiling, 0xfff7ed, PARLOUR_W - 1.9, 0.03, 0.06, 0, wallH - 0.16, PARLOUR_D / 2 - 0.95, {
    emissive: 0xffe4c4,
    emissiveIntensity: 2.2,
    roughness: 0.9,
  });
  box(ceiling, 0xfff7ed, PARLOUR_W - 1.9, 0.03, 0.06, 0, wallH - 0.16, -PARLOUR_D / 2 + 0.95, {
    emissive: 0xffe4c4,
    emissiveIntensity: 2.2,
    roughness: 0.9,
  });
  box(ceiling, 0xfff7ed, 0.06, 0.03, PARLOUR_D - 2.0, -PARLOUR_W / 2 + 0.95, wallH - 0.16, 0, {
    emissive: 0xffe4c4,
    emissiveIntensity: 2.0,
    roughness: 0.9,
  });
  box(ceiling, 0xfff7ed, 0.06, 0.03, PARLOUR_D - 2.0, PARLOUR_W / 2 - 0.95, wallH - 0.16, 0, {
    emissive: 0xffe4c4,
    emissiveIntensity: 2.0,
    roughness: 0.9,
  });
  for (const [x, z] of [[-2.5, 2], [2.5, 2], [-2.5, -2], [2.5, -2], [0, 0.3]] as const) {
    const d = new THREE.Mesh(
      new THREE.CircleGeometry(0.1, 16),
      new THREE.MeshStandardMaterial({
        color: 0xfffbeb,
        emissive: 0xffe4a0,
        emissiveIntensity: 1.6,
        roughness: 0.55,
      }),
    );
    d.rotation.x = Math.PI / 2;
    d.position.set(x, wallH - 0.22, z);
    ceiling.add(d);
  }
  shell.add(ceiling);

  // Warm fill (≤2 PointLights)
  const key = new THREE.PointLight(0xffe4c4, 1.15, 14, 2);
  key.position.set(0, 2.55, 0.4);
  key.castShadow = false;
  shell.add(key);
  const fill = new THREE.PointLight(0xfff7ed, 0.55, 12, 2);
  fill.position.set(3.3, 2.35, -0.4);
  fill.castShadow = false;
  shell.add(fill);

  root.add(shell);
}

function placePiece(root: THREE.Group, place: MansionPiece): void {
  const kind = resolveKind(place.kind);
  // Never fall back to code-box makers in the show parlour
  if (!hasRealFurniture(kind)) {
    console.warn(`[MansionParlour] skip non-GLB kind: ${kind}`);
    return;
  }
  const piece = buildFurniture(kind);
  if (!piece) return;
  const spec = resolveRealSpec(kind) ?? REAL_SPECS[kind];
  piece.position.set(place.x, place.y ?? 0, place.z);
  if (place.y == null && spec?.wall) {
    piece.position.y = spec.elevation ?? 1.8;
  }
  if (place.yaw != null) piece.rotation.y = place.yaw;
  piece.userData.showParlourKind = kind;
  piece.userData.mansionParlour = true;
  root.add(piece);
}

/** Nav solids for the mansion parlour cluster (world offsets when root sits at ox, oz). */
export function mansionParlourBlocks(ox: number, oz: number): Array<[number, number, number, number]> {
  return [
    [ox, oz + 2.55, 1.4, 0.7], // sectional
    [ox - 2.45, oz + 1.05, 0.55, 0.55],
    [ox + 2.45, oz + 1.05, 0.55, 0.55],
    [ox, oz + 0.8, 0.7, 0.45], // coffee
    [ox, oz - 3.8, 1.2, 0.4], // media + tv
    [ox - 2.15, oz - 3.85, 0.55, 0.35],
    [ox + 2.15, oz - 3.85, 0.55, 0.35],
    [ox - 3.35, oz - 3.85, 0.6, 0.35],
    [ox + 3.35, oz - 3.85, 0.6, 0.35],
    [ox + 3.65, oz - 0.15, 1.9, 0.75], // dining
    [ox - 4.65, oz - 0.55, 0.4, 0.9], // fireplace
    [ox - 4.45, oz + 2.05, 0.4, 0.8], // sideboard
    [ox - 4.65, oz - 2.75, 0.4, 0.4], // palm
    [ox + 4.65, oz + 3.15, 0.35, 0.35],
    [ox - 3.25, oz + 0.15, 0.5, 0.5],
  ];
}

/** Build the finished mansion parlour group (`mansion-parlour`). */
export function buildMansionParlour(): THREE.Group {
  const root = new THREE.Group();
  root.name = 'mansion-parlour';
  buildShell(root);
  for (const place of MANSION_PARLOUR_PIECES) {
    placePiece(root, place);
  }
  root.userData.pieceCount = MANSION_PARLOUR_PIECES.length;
  return root;
}
