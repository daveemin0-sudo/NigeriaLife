/**
 * Finished Nigerian luxury mansion parlour — architecture shell + real GLB pieces.
 * Code geometry is walls / floors / ceilings / mouldings / glass / lit strips only.
 * Furniture is licensed GLBs (Poly Haven CC0, ABO CC BY 4.0) via buildFurniture.
 */
import * as THREE from 'three';
import { buildFurniture } from '../FurnitureModels';
import { hasRealFurniture, REAL_SPECS, resolveRealSpec } from './RealFurniture';
import { applyDecorMaps, loadDecorSurface } from './RoomMaterials';

export const PARLOUR_W = 11;
export const PARLOUR_D = 9;
export const PARLOUR_H = 3.2;
export const MANSION_MARBLE_METRES = 1.2;

export interface MansionPiece {
  kind: string;
  x: number;
  z: number;
  y?: number;
  yaw?: number;
}

/**
 * Layout: everything faces the TV (−Z). Sofa 3.2 m from the TV wall.
 * Matching armchairs opposite; coffee 1.4 m; rug 3×4 under seat fronts.
 * No wine rack / mismatched chairs / floating tea sets beside the TV.
 */
export const MANSION_PARLOUR_PIECES: MansionPiece[] = [
  // —— Seating (faces −Z toward TV). TV wall at z ≈ −4.4; sofa centre ≈ −1.2 (3.2 m away) ——
  { kind: 'sectional_sofa', x: -0.2, z: -1.2, yaw: Math.PI },
  // Matching modern lounge chairs opposite each other (no mixed old chairs)
  { kind: 'modern_lounge', x: -2.65, z: 0.2, yaw: Math.PI / 2 },
  { kind: 'modern_lounge', x: 2.25, z: 0.2, yaw: -Math.PI / 2 },
  { kind: 'ottoman', x: 0.1, z: -0.2 },
  { kind: 'coffee_table_marble', x: 0, z: -2.4 },
  { kind: 'throw_pillows_set', x: -0.45, z: -1.0, y: 0.48 },
  { kind: 'parlour_rug', x: 0, z: -0.7 },

  // Side tables + real table lamps at both sofa ends
  { kind: 'side_table', x: -1.95, z: -0.65 },
  { kind: 'side_table', x: 1.65, z: -0.65 },
  { kind: 'table_lamp', x: -1.95, z: -0.65, y: 0.55 },
  { kind: 'table_lamp', x: 1.65, z: -0.65, y: 0.55 },

  // —— TV wall GLBs: media unit 3 m, TV 1.9 m, lit shelf contents (no wine rack / wardrobe) ——
  { kind: 'home_cinema', x: 0, z: -4.15 },
  { kind: 'tv_75', x: 0, z: -4.0, y: 0.58 },
  { kind: 'bookshelf', x: -1.55, z: -4.2 },
  { kind: 'bookshelf', x: 1.55, z: -4.2 },
  { kind: 'ceramic_vase', x: -1.55, z: -4.05, y: 0.55 },
  { kind: 'antique_vase', x: -1.55, z: -4.05, y: 1.15 },
  { kind: 'hanging_frame', x: -1.55, z: -4.0, y: 1.85 },
  { kind: 'ceramic_vase', x: 1.55, z: -4.05, y: 0.55 },
  { kind: 'marble_bust', x: 1.55, z: -4.05, y: 1.2 },
  { kind: 'brass_palm_vase', x: 1.55, z: -4.05, y: 1.75 },
  { kind: 'antique_vase', x: -1.55, z: -4.05, y: 2.2 },

  // —— Ceiling chandelier 1.4 m, centred over the rug ——
  { kind: 'ring_chandelier', x: 0, z: -0.7, y: 2.55 },

  // —— Wall sconces (two a wall) ——
  { kind: 'wall_sconce', x: -5.2, z: -1.5, yaw: Math.PI / 2 },
  { kind: 'wall_sconce', x: -5.2, z: 1.5, yaw: Math.PI / 2 },
  { kind: 'wall_sconce', x: 5.2, z: -1.5, yaw: -Math.PI / 2 },
  { kind: 'wall_sconce', x: 5.2, z: 1.5, yaw: -Math.PI / 2 },

  // —— Dining: 3 m table, 6 chairs pushed in, laid, pendant above (table readable) ——
  { kind: 'dining_table_10', x: 3.55, z: -0.15, yaw: Math.PI / 2 },
  // Chairs pushed in tight against the 3 m table (table readable, not buried)
  { kind: 'dining_chair', x: 3.12, z: -0.95, yaw: Math.PI / 2 },
  { kind: 'dining_chair', x: 3.12, z: -0.15, yaw: Math.PI / 2 },
  { kind: 'dining_chair', x: 3.12, z: 0.65, yaw: Math.PI / 2 },
  { kind: 'dining_chair', x: 3.98, z: -0.95, yaw: -Math.PI / 2 },
  { kind: 'dining_chair', x: 3.98, z: -0.15, yaw: -Math.PI / 2 },
  { kind: 'dining_chair', x: 3.98, z: 0.65, yaw: -Math.PI / 2 },
  // tea_set GLB floats mid-air — laid setting is code geometry on the table instead
  { kind: 'pendant_lamp', x: 3.55, z: -0.15, y: 2.4 },

  // —— West console + mirror + flowers; tall plants; large art; bar corner (not by TV) ——
  { kind: 'wooden_sideboard', x: -4.55, z: 2.15, yaw: Math.PI / 2 },
  { kind: 'wall_mirror', x: -5.2, z: 2.15, yaw: Math.PI / 2 },
  { kind: 'brass_palm_vase', x: -4.55, z: 2.15, y: 0.92 },
  { kind: 'pachira_aquatica', x: -4.55, z: -2.55 },
  { kind: 'pachira_aquatica', x: 4.55, z: 3.05 },
  { kind: 'wall_art', x: -5.2, z: -0.2, yaw: Math.PI / 2 },
  { kind: 'hanging_frame', x: -5.2, z: 0.85, yaw: Math.PI / 2 },
  { kind: 'wooden_sideboard', x: 4.45, z: -2.85, yaw: -Math.PI / 2 },
  { kind: 'wine_cabinet', x: 4.45, z: -2.85, y: 0.95 },
  { kind: 'ceramic_vase', x: 4.45, z: -2.5, y: 0.95 },
  { kind: 'fireplace_mantel', x: -4.55, z: -0.85, yaw: Math.PI / 2 },
  { kind: 'mantel_clock', x: -4.55, z: -0.85, y: 1.35 },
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

/** Large-vein marble canvas so the TV slab never reads as flat white while PBR loads. */
function largeVeinMarbleMap(): THREE.CanvasTexture {
  const n = 512;
  const c = typeof document !== 'undefined'
    ? document.createElement('canvas')
    : (null as unknown as HTMLCanvasElement);
  if (!c) {
    const data = new Uint8Array([244, 241, 236, 255]);
    const tex = new THREE.DataTexture(data, 1, 1);
    tex.needsUpdate = true;
    return tex as unknown as THREE.CanvasTexture;
  }
  c.width = c.height = n;
  const g = c.getContext('2d')!;
  g.fillStyle = '#f7f4ef';
  g.fillRect(0, 0, n, n);
  // Bold grey veins — must read at eye height on a bright parlour wall
  for (let i = 0; i < 10; i++) {
    g.strokeStyle = `rgba(${40 + (i % 3) * 18},${45 + (i % 2) * 12},${55},${0.55 + (i % 4) * 0.1})`;
    g.lineWidth = 6 + (i % 5) * 3;
    g.beginPath();
    const x0 = (i * 73) % n;
    g.moveTo(x0, 0);
    for (let y = 0; y <= n; y += 24) {
      g.lineTo(x0 + Math.sin(y * 0.018 + i * 0.7) * 55 + (i % 3) * 18, y);
    }
    g.stroke();
  }
  for (let i = 0; i < 7; i++) {
    g.strokeStyle = `rgba(30,35,45,${0.4 + (i % 3) * 0.12})`;
    g.lineWidth = 4 + (i % 4) * 2;
    g.beginPath();
    const y0 = (i * 71) % n;
    g.moveTo(0, y0);
    for (let x = 0; x <= n; x += 22) {
      g.lineTo(x, y0 + Math.cos(x * 0.016 + i) * 40);
    }
    g.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** One 4 m TV wall: veined marble slab, LED line, tall lit shelves, 3 m media plinth. */
function buildTvWall(shell: THREE.Group): void {
  const wall = new THREE.Group();
  wall.name = 'mansion-tv-wall';
  const z = -PARLOUR_D / 2 + 0.08;
  // Veined marble slab 4 × 3.2 m — canvas veins first (always visible), PBR upgrade when ready
  const slabMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.12,
    metalness: 0.08,
    map: largeVeinMarbleMap(),
    envMapIntensity: 1.2,
  });
  slabMat.map!.repeat.set(1.4, 1.2);
  const slab = new THREE.Mesh(new THREE.BoxGeometry(4.0, PARLOUR_H, 0.12), slabMat);
  slab.position.set(0, PARLOUR_H / 2, z);
  slab.name = 'mansion-tv-marble';
  slab.receiveShadow = true;
  wall.add(slab);
  void loadDecorSurface('marble_vein').then((maps) => {
    if (!maps) return;
    applyDecorMaps(slabMat, maps, 1.4, 1.2);
    slabMat.color.setHex(0xffffff);
    slabMat.roughness = 0.12;
    slabMat.metalness = 0.06;
    slabMat.envMapIntensity = 1.2;
  });
  // LED line behind / above the TV
  box(wall, 0xfff7ed, 3.6, 0.05, 0.05, 0, 2.2, z + 0.1, {
    emissive: 0xffe4c4,
    emissiveIntensity: 2.8,
    roughness: 0.9,
    name: 'mansion-tv-led',
  });
  // Tall lit shelf cabinets left / right of the slab (warm wood, not black boxes)
  for (const sx of [-1.55, 1.55]) {
    box(wall, 0x44403c, 0.95, 2.7, 0.4, sx, 1.4, z + 0.24, { roughness: 0.48 });
    for (const sy of [0.4, 1.0, 1.6, 2.2, 2.75]) {
      box(wall, 0xfff7ed, 0.88, 0.025, 0.34, sx, sy, z + 0.24, {
        emissive: 0xffe4c4,
        emissiveIntensity: 1.35,
        roughness: 0.9,
        name: 'mansion-shelf-glow',
      });
    }
  }
  // Low media plinth 3 m (architecture under the GLB console)
  box(wall, 0x1c1917, 3.0, 0.1, 0.55, 0, 0.05, z + 0.3, { roughness: 0.32, metalness: 0.28 });
  shell.add(wall);
}

/** Simple laid place settings on the dining table — no floating tea_set GLB. */
function buildDiningSetting(shell: THREE.Group): void {
  const set = new THREE.Group();
  set.name = 'mansion-dining-setting';
  const tx = 3.55;
  const tz = -0.15;
  const top = 0.78;
  const plate = (x: number, z: number) => {
    const p = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.12, 0.015, 24),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35, metalness: 0.05 }),
    );
    p.position.set(tx + x, top, tz + z);
    set.add(p);
    const glass = new THREE.Mesh(
      new THREE.CylinderGeometry(0.035, 0.03, 0.12, 12),
      new THREE.MeshPhysicalMaterial({
        color: 0xe0f2fe,
        roughness: 0.05,
        transmission: 0.7,
        transparent: true,
        opacity: 0.55,
      }),
    );
    glass.position.set(tx + x + 0.16, top + 0.06, tz + z);
    set.add(glass);
  };
  for (const z of [-0.7, 0, 0.7]) {
    plate(-0.25, z);
    plate(0.25, z);
  }
  // Centre runner
  box(set, 0x7f1d1d, 0.28, 0.01, 2.2, tx, top + 0.005, tz, { roughness: 0.9 });
  shell.add(set);
}

/** Floor-to-ceiling curtain panels at both sides of each south window (code fabric — not doll drapes). */
function buildFloorCurtains(shell: THREE.Group): void {
  const curtains = new THREE.Group();
  curtains.name = 'mansion-floor-curtains';
  const fabric = () =>
    new THREE.MeshStandardMaterial({
      color: 0x7f1d1d,
      roughness: 0.92,
      metalness: 0,
    });
  const z = PARLOUR_D / 2 - 0.18;
  // Each window opening ~2.4 m wide centred at ±2.2 — full-height panels at BOTH sides
  for (const wx of [-2.2, 2.2]) {
    for (const side of [-1, 1]) {
      const panel = new THREE.Mesh(new THREE.BoxGeometry(0.95, PARLOUR_H - 0.06, 0.1), fabric());
      panel.position.set(wx + side * 1.2, (PARLOUR_H - 0.06) / 2, z);
      panel.name = 'mansion-curtain-panel';
      curtains.add(panel);
      const fold = new THREE.Mesh(new THREE.BoxGeometry(0.45, PARLOUR_H - 0.1, 0.08), fabric());
      fold.position.set(wx + side * 0.75, (PARLOUR_H - 0.1) / 2, z + 0.05);
      curtains.add(fold);
    }
    // Ceiling rod spanning the opening
    box(curtains, 0x292524, 2.7, 0.05, 0.05, wx, PARLOUR_H - 0.04, z, { metalness: 0.55, roughness: 0.35 });
  }
  shell.add(curtains);
}

function buildTrayCeiling(shell: THREE.Group): void {
  const ceiling = new THREE.Group();
  ceiling.name = 'mansion-parlour-ceiling';
  const H = PARLOUR_H;
  // Outer band 0.8 m wide, 0.25 m lower than the centre tray
  const band = 0.8;
  const drop = 0.25;
  box(ceiling, 0xfafaf9, PARLOUR_W - 0.1, 0.06, PARLOUR_D - 0.1, 0, H - 0.03, 0, { roughness: 0.88 });
  // Dropped outer ring
  box(ceiling, 0xe7e5e4, PARLOUR_W - 0.1, drop, band, 0, H - 0.03 - drop / 2, PARLOUR_D / 2 - band / 2, { roughness: 0.75 });
  box(ceiling, 0xe7e5e4, PARLOUR_W - 0.1, drop, band, 0, H - 0.03 - drop / 2, -PARLOUR_D / 2 + band / 2, { roughness: 0.75 });
  box(ceiling, 0xe7e5e4, band, drop, PARLOUR_D - band * 2, -PARLOUR_W / 2 + band / 2, H - 0.03 - drop / 2, 0, { roughness: 0.75 });
  box(ceiling, 0xe7e5e4, band, drop, PARLOUR_D - band * 2, PARLOUR_W / 2 - band / 2, H - 0.03 - drop / 2, 0, { roughness: 0.75 });
  // Crown moulding
  box(ceiling, 0xf5f5f4, PARLOUR_W - 0.3, 0.08, 0.08, 0, H - drop - 0.08, PARLOUR_D / 2 - band, { roughness: 0.7 });
  box(ceiling, 0xf5f5f4, PARLOUR_W - 0.3, 0.08, 0.08, 0, H - drop - 0.08, -PARLOUR_D / 2 + band, { roughness: 0.7 });
  box(ceiling, 0xf5f5f4, 0.08, 0.08, PARLOUR_D - band * 2, -PARLOUR_W / 2 + band, H - drop - 0.08, 0, { roughness: 0.7 });
  box(ceiling, 0xf5f5f4, 0.08, 0.08, PARLOUR_D - band * 2, PARLOUR_W / 2 - band, H - drop - 0.08, 0, { roughness: 0.7 });
  // Warm LED cove on the tray's inner edge
  const coveY = H - drop - 0.02;
  box(ceiling, 0xfff7ed, PARLOUR_W - band * 2 - 0.2, 0.03, 0.05, 0, coveY, PARLOUR_D / 2 - band - 0.05, {
    emissive: 0xffe4c4,
    emissiveIntensity: 2.6,
    roughness: 0.9,
    name: 'mansion-cove-s',
  });
  box(ceiling, 0xfff7ed, PARLOUR_W - band * 2 - 0.2, 0.03, 0.05, 0, coveY, -PARLOUR_D / 2 + band + 0.05, {
    emissive: 0xffe4c4,
    emissiveIntensity: 2.6,
    roughness: 0.9,
    name: 'mansion-cove-n',
  });
  box(ceiling, 0xfff7ed, 0.05, 0.03, PARLOUR_D - band * 2 - 0.2, -PARLOUR_W / 2 + band + 0.05, coveY, 0, {
    emissive: 0xffe4c4,
    emissiveIntensity: 2.4,
    roughness: 0.9,
  });
  box(ceiling, 0xfff7ed, 0.05, 0.03, PARLOUR_D - band * 2 - 0.2, PARLOUR_W / 2 - band - 0.05, coveY, 0, {
    emissive: 0xffe4c4,
    emissiveIntensity: 2.4,
    roughness: 0.9,
  });
  // 12 downlights that light the floor
  const spots: Array<[number, number]> = [
    [-3.2, 2.4], [-1.1, 2.4], [1.1, 2.4], [3.2, 2.4],
    [-3.2, 0.2], [-1.1, 0.2], [1.1, 0.2], [3.2, 0.2],
    [-3.2, -2.2], [-1.1, -2.2], [1.1, -2.2], [3.2, -2.2],
  ];
  for (const [x, z] of spots) {
    const d = new THREE.Mesh(
      new THREE.CircleGeometry(0.09, 16),
      new THREE.MeshStandardMaterial({
        color: 0xfffbeb,
        emissive: 0xffe4a0,
        emissiveIntensity: 1.8,
        roughness: 0.5,
      }),
    );
    d.rotation.x = Math.PI / 2;
    d.position.set(x, H - drop - 0.06, z);
    d.name = 'mansion-downlight';
    ceiling.add(d);
    const spot = new THREE.SpotLight(0xfff1c8, 0.55, 8, Math.PI / 5, 0.45, 1.4);
    spot.position.set(x, H - drop - 0.1, z);
    spot.target.position.set(x, 0, z);
    spot.castShadow = false;
    ceiling.add(spot);
    ceiling.add(spot.target);
  }
  shell.add(ceiling);
}

function buildShell(root: THREE.Group): void {
  const shell = new THREE.Group();
  shell.name = 'mansion-parlour-shell';

  // —— Polished white marble floor, 1.2 m tiles, dark border, roughness 0.12 ——
  const floorMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.12,
    metalness: 0.08,
    map: largeVeinMarbleMap(),
    envMapIntensity: 1.2,
  });
  floorMat.map!.repeat.set(
    (PARLOUR_W - 0.35) / MANSION_MARBLE_METRES,
    (PARLOUR_D - 0.35) / MANSION_MARBLE_METRES,
  );
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(PARLOUR_W - 0.35, PARLOUR_D - 0.35), floorMat);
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
      (PARLOUR_W - 0.35) / MANSION_MARBLE_METRES,
      (PARLOUR_D - 0.35) / MANSION_MARBLE_METRES,
    );
    floorMat.color.setHex(0xffffff);
    floorMat.roughness = 0.12;
    floorMat.metalness = 0.08;
    floorMat.envMapIntensity = 1.2;
  });
  const bw = 0.38;
  for (const [w, d, x, z] of [
    [PARLOUR_W, bw, 0, PARLOUR_D / 2 - bw / 2],
    [PARLOUR_W, bw, 0, -PARLOUR_D / 2 + bw / 2],
    [bw, PARLOUR_D - bw * 2, -PARLOUR_W / 2 + bw / 2, 0],
    [bw, PARLOUR_D - bw * 2, PARLOUR_W / 2 - bw / 2, 0],
  ] as const) {
    const b = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat(0x1c1917, 0.35, 0.08));
    b.rotation.x = -Math.PI / 2;
    b.position.set(x, 0.018, z);
    b.name = 'mansion-floor-border';
    shell.add(b);
  }

  // —— Clean warm-white panelled walls + mouldings ——
  const wallCol = 0xfaf8f5;
  const wallT = 0.12;
  const walls = new THREE.Group();
  walls.name = 'mansion-parlour-walls';
  // North flanks beside the 4 m TV slab
  const flank = (PARLOUR_W - 4.0) / 2;
  box(walls, wallCol, flank, PARLOUR_H, wallT, -PARLOUR_W / 2 + flank / 2, PARLOUR_H / 2, -PARLOUR_D / 2 + wallT / 2);
  box(walls, wallCol, flank, PARLOUR_H, wallT, PARLOUR_W / 2 - flank / 2, PARLOUR_H / 2, -PARLOUR_D / 2 + wallT / 2);

  // South wall with floor-to-ceiling window openings (no bars, no teal shutters)
  box(walls, wallCol, 2.0, PARLOUR_H, wallT, -PARLOUR_W / 2 + 1.0, PARLOUR_H / 2, PARLOUR_D / 2 - wallT / 2);
  box(walls, wallCol, 2.0, PARLOUR_H, wallT, PARLOUR_W / 2 - 1.0, PARLOUR_H / 2, PARLOUR_D / 2 - wallT / 2);
  box(walls, wallCol, 1.2, PARLOUR_H, wallT, 0, PARLOUR_H / 2, PARLOUR_D / 2 - wallT / 2);
  for (const wx of [-2.2, 2.2]) {
    // Slim black frame only (not bars)
    box(walls, 0x0f172a, 2.5, 0.05, 0.06, wx, 0.05, PARLOUR_D / 2 - 0.02, { metalness: 0.6, roughness: 0.3 });
    box(walls, 0x0f172a, 2.5, 0.05, 0.06, wx, PARLOUR_H - 0.08, PARLOUR_D / 2 - 0.02, { metalness: 0.6, roughness: 0.3 });
    box(walls, 0x0f172a, 0.05, PARLOUR_H - 0.1, 0.06, wx - 1.22, PARLOUR_H / 2, PARLOUR_D / 2 - 0.02, {
      metalness: 0.6,
      roughness: 0.3,
    });
    box(walls, 0x0f172a, 0.05, PARLOUR_H - 0.1, 0.06, wx + 1.22, PARLOUR_H / 2, PARLOUR_D / 2 - 0.02, {
      metalness: 0.6,
      roughness: 0.3,
    });
    const pane = new THREE.Mesh(
      new THREE.PlaneGeometry(2.35, PARLOUR_H - 0.2),
      new THREE.MeshPhysicalMaterial({
        color: 0xe0f2fe,
        roughness: 0.05,
        metalness: 0,
        transmission: 0.92,
        transparent: true,
        opacity: 0.28,
        thickness: 0.02,
      }),
    );
    pane.position.set(wx, PARLOUR_H / 2, PARLOUR_D / 2 - 0.05);
    pane.name = 'mansion-window-pane';
    walls.add(pane);
  }

  // Outside: sky + garden (not flat grey-green)
  const garden = new THREE.Group();
  garden.name = 'mansion-garden-view';
  const lawn = new THREE.Mesh(
    new THREE.PlaneGeometry(16, 12),
    new THREE.MeshStandardMaterial({ color: 0x3f6212, roughness: 0.95 }),
  );
  lawn.rotation.x = -Math.PI / 2;
  lawn.position.set(0, -0.02, PARLOUR_D / 2 + 5);
  garden.add(lawn);
  // Hedge / shrubs
  for (const hx of [-4, -1.5, 1.5, 4]) {
    const bush = new THREE.Mesh(
      new THREE.SphereGeometry(0.7, 10, 8),
      new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.95 }),
    );
    bush.position.set(hx, 0.55, PARLOUR_D / 2 + 2.2);
    bush.scale.set(1.2, 0.85, 1);
    garden.add(bush);
  }
  const sky = new THREE.Mesh(
    new THREE.PlaneGeometry(20, 10),
    new THREE.MeshBasicMaterial({ color: 0x7dd3fc, side: THREE.DoubleSide }),
  );
  sky.position.set(0, 4.2, PARLOUR_D / 2 + 10);
  sky.name = 'mansion-sky-card';
  garden.add(sky);
  // Soft cloud bands
  for (const [cx, cy] of [[-3, 5.2], [2.5, 4.6], [0, 5.8]] as const) {
    const cloud = new THREE.Mesh(
      new THREE.SphereGeometry(1.1, 8, 6),
      new THREE.MeshBasicMaterial({ color: 0xf8fafc, transparent: true, opacity: 0.85 }),
    );
    cloud.position.set(cx, cy, PARLOUR_D / 2 + 9.5);
    cloud.scale.set(1.8, 0.55, 0.6);
    cloud.name = 'mansion-cloud';
    garden.add(cloud);
  }
  shell.add(garden);

  // West entrance with double doors 2.1 m + columns
  box(walls, wallCol, wallT, PARLOUR_H, 2.6, -PARLOUR_W / 2 + wallT / 2, PARLOUR_H / 2, -PARLOUR_D / 2 + 1.3);
  box(walls, wallCol, wallT, PARLOUR_H, 2.6, -PARLOUR_W / 2 + wallT / 2, PARLOUR_H / 2, PARLOUR_D / 2 - 1.3);
  box(walls, wallCol, wallT, 0.9, 3.4, -PARLOUR_W / 2 + wallT / 2, PARLOUR_H - 0.45, 0);
  box(walls, 0x1c1917, 0.08, 2.1, 0.9, -PARLOUR_W / 2 + 0.16, 1.05, -0.5, { roughness: 0.4 });
  box(walls, 0x1c1917, 0.08, 2.1, 0.9, -PARLOUR_W / 2 + 0.16, 1.05, 0.5, { roughness: 0.4 });

  // East dining wall
  box(walls, wallCol, wallT, PARLOUR_H, PARLOUR_D, PARLOUR_W / 2 - wallT / 2, PARLOUR_H / 2, 0);

  // Skirting + crown (warm white — not black boxes)
  for (const zWall of [-PARLOUR_D / 2 + 0.1, PARLOUR_D / 2 - 0.1]) {
    box(walls, 0xfffdf8, PARLOUR_W - 0.3, 0.12, 0.05, 0, 0.06, zWall, { roughness: 0.65 });
    box(walls, 0xfffdf8, PARLOUR_W - 0.3, 0.1, 0.06, 0, PARLOUR_H - 0.08, zWall, { roughness: 0.65 });
  }
  for (const xWall of [-PARLOUR_W / 2 + 0.1, PARLOUR_W / 2 - 0.1]) {
    box(walls, 0xfffdf8, 0.05, 0.12, PARLOUR_D - 0.4, xWall, 0.06, 0, { roughness: 0.65 });
    box(walls, 0xfffdf8, 0.06, 0.1, PARLOUR_D - 0.4, xWall, PARLOUR_H - 0.08, 0, { roughness: 0.65 });
  }
  // Vertical panel mouldings
  for (const x of [-3.5, -1.2, 1.2, 3.5]) {
    box(walls, 0xf5f0e8, 0.04, PARLOUR_H - 0.4, 0.02, x, PARLOUR_H / 2, -PARLOUR_D / 2 + 0.14, { roughness: 0.7 });
  }

  shell.add(walls);
  buildTvWall(shell);
  buildFloorCurtains(shell);

  // Glass partition to dining
  const glass = new THREE.Group();
  glass.name = 'mansion-glass-partition';
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xe2e8f0,
    roughness: 0.05,
    metalness: 0,
    transmission: 0.85,
    transparent: true,
    opacity: 0.45,
    thickness: 0.05,
  });
  const divider = new THREE.Mesh(new THREE.BoxGeometry(0.04, 2.5, 3.4), glassMat);
  divider.position.set(2.15, 1.3, -0.1);
  glass.add(divider);
  box(glass, 0x0f172a, 0.06, 2.55, 0.06, 2.15, 1.3, -1.75, { metalness: 0.7, roughness: 0.25 });
  box(glass, 0x0f172a, 0.06, 2.55, 0.06, 2.15, 1.3, 1.55, { metalness: 0.7, roughness: 0.25 });
  box(glass, 0x0f172a, 0.06, 0.06, 3.4, 2.15, 2.55, -0.1, { metalness: 0.7, roughness: 0.25 });
  shell.add(glass);

  // Columns at entrance
  for (const z of [-1.35, 1.35]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, PARLOUR_H - 0.2, 16), mat(0xfaf8f5, 0.55));
    col.position.set(-PARLOUR_W / 2 + 0.55, (PARLOUR_H - 0.2) / 2, z);
    shell.add(col);
  }

  buildTrayCeiling(shell);
  buildDiningSetting(shell);

  // Day fill lights (night mode dims these)
  const key = new THREE.PointLight(0xffe4c4, 1.05, 14, 2);
  key.position.set(0, 2.5, -0.4);
  key.name = 'mansion-key-light';
  key.castShadow = false;
  shell.add(key);
  const fill = new THREE.PointLight(0xfff7ed, 0.45, 12, 2);
  fill.position.set(3.2, 2.3, -0.2);
  fill.name = 'mansion-fill-light';
  fill.castShadow = false;
  shell.add(fill);
  // Warm lamp pool near side tables (boosted at night)
  const lampPool = new THREE.PointLight(0xffd59a, 0.35, 5, 2);
  lampPool.position.set(0, 1.2, -0.55);
  lampPool.name = 'mansion-lamp-pool';
  shell.add(lampPool);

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
  root.add(piece);
}

export function mansionParlourBlocks(ox: number, oz: number): Array<[number, number, number, number]> {
  return [
    [ox - 0.35, oz - 1.15, 1.6, 1.55],
    [ox - 2.55, oz + 0.35, 0.55, 0.55],
    [ox + 2.15, oz + 0.35, 0.55, 0.55],
    [ox, oz - 2.35, 0.75, 0.4],
    [ox, oz - 4.1, 1.6, 0.45],
    [ox + 3.55, oz - 0.2, 1.6, 0.9],
    [ox - 4.55, oz - 0.85, 0.4, 0.9],
    [ox - 4.55, oz + 2.15, 0.4, 0.8],
    [ox - 4.55, oz - 2.55, 0.45, 0.45],
    [ox + 4.55, oz + 3.05, 0.45, 0.45],
  ];
}

/** Dim room fill and warm the lamps for night evidence shots. */
export function setMansionParlourNight(root: THREE.Object3D, night: boolean): void {
  root.traverse((n) => {
    if (n.name === 'mansion-key-light' && (n as THREE.PointLight).isLight) {
      (n as THREE.PointLight).intensity = night ? 0.08 : 1.05;
    }
    if (n.name === 'mansion-fill-light' && (n as THREE.PointLight).isLight) {
      (n as THREE.PointLight).intensity = night ? 0.04 : 0.45;
    }
    if (n.name === 'mansion-lamp-pool' && (n as THREE.PointLight).isLight) {
      (n as THREE.PointLight).intensity = night ? 2.1 : 0.35;
      (n as THREE.PointLight).color.setHex(night ? 0xffb347 : 0xffd59a);
    }
    if (n.name === 'mansion-sky-card' && (n as THREE.Mesh).isMesh) {
      ((n as THREE.Mesh).material as THREE.MeshBasicMaterial).color.setHex(night ? 0x020617 : 0x7dd3fc);
    }
    if (n.name === 'mansion-cloud' && (n as THREE.Mesh).isMesh) {
      (n as THREE.Mesh).visible = !night;
    }
    if (n.name === 'mansion-window-pane' && (n as THREE.Mesh).isMesh) {
      const mat = (n as THREE.Mesh).material as THREE.MeshPhysicalMaterial;
      mat.color.setHex(night ? 0x0f172a : 0xe0f2fe);
      mat.opacity = night ? 0.72 : 0.28;
      mat.transmission = night ? 0.15 : 0.92;
    }
    if ((n.name === 'mansion-tv-led' || n.name === 'mansion-shelf-glow' || /^mansion-cove-/.test(n.name))
      && (n as THREE.Mesh).isMesh) {
      const mat = (n as THREE.Mesh).material as THREE.MeshStandardMaterial;
      if (mat.emissive) mat.emissiveIntensity = night ? 3.2 : (n.name === 'mansion-tv-led' ? 2.8 : 1.35);
    }
    if ((n as THREE.SpotLight).isSpotLight) {
      (n as THREE.SpotLight).intensity = night ? 0.04 : 0.55;
    }
    // Warm table-lamp / sconce meshes if they carry emissive materials
    if ((n as THREE.Mesh).isMesh && /lamp|sconce|bulb|shade/i.test(n.name || '')) {
      const mats = Array.isArray((n as THREE.Mesh).material)
        ? ((n as THREE.Mesh).material as THREE.Material[])
        : [(n as THREE.Mesh).material as THREE.Material];
      for (const mat of mats) {
        const std = mat as THREE.MeshStandardMaterial;
        if (std?.emissive) std.emissiveIntensity = night ? Math.max(std.emissiveIntensity, 1.8) : std.emissiveIntensity;
      }
    }
  });
}

export function buildMansionParlour(): THREE.Group {
  const root = new THREE.Group();
  root.name = 'mansion-parlour';
  buildShell(root);
  for (const place of MANSION_PARLOUR_PIECES) placePiece(root, place);
  root.userData.pieceCount = MANSION_PARLOUR_PIECES.length;
  return root;
}
