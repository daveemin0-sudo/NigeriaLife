/**
 * Rest of the luxury mansion (Phase B) — kitchen, bedrooms, baths, study, stairs/landing, boutique.
 * Same visual bar as the parlour: greige/walnut/marble shells + real GLBs, modest lights.
 * Room centres match `planFor` of Banana Island 6-bed villa (house:6:c:2s:v3).
 */
import * as THREE from 'three';
import { afterStart } from '../../app/LoadTimes';
import { mergeStatic } from '../../graphics/MergeStatic';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';
import { assetUrl } from '../../assets/assetUrl';
import { STOREY_H } from '../HomePlan';
import { buildFurniture } from '../FurnitureModels';
import { hasRealFurniture, resolveRealSpec, REAL_SPECS } from './RealFurniture';
import {
  applyDecorMaps,
  dressFloorPbr,
  loadDecorSurface,
  SURFACE_METRES,
} from './RoomMaterials';
import {
  PARLOUR_WALL,
  PARLOUR_CEILING,
  PARLOUR_WALNUT,
  PARLOUR_H,
  PARLOUR_EMERALD,
} from './MansionParlour';

export interface WingPiece {
  kind: string;
  x: number;
  z: number;
  y?: number;
  yaw?: number;
}

export interface WingRoomDef {
  id: string;
  /** World position of room centre (residence-local). */
  x: number;
  z: number;
  storey: 0 | 1;
  w: number;
  d: number;
  floor: 'marble' | 'wood' | 'tile';
  wall: number;
  feature?: number;
  windowWall?: 'north' | 'south' | 'east' | 'west';
  pieces: WingPiece[];
}

function mat(color: number, roughness = 0.6, metalness = 0): THREE.MeshStandardMaterial {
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
      roughness: opts?.roughness ?? 0.6,
      metalness: opts?.metalness ?? 0,
      emissive: opts?.emissive ?? 0x000000,
      emissiveIntensity: opts?.emissiveIntensity ?? 0,
    }),
  );
  mesh.position.set(x, y, z);
  mesh.receiveShadow = true;
  if (opts?.name) mesh.name = opts.name;
  parent.add(mesh);
  return mesh;
}

function fabricNormalMap(): THREE.CanvasTexture {
  const c = typeof document !== 'undefined' ? document.createElement('canvas') : null;
  if (!c) {
    const data = new Uint8Array([128, 128, 255, 255]);
    const tex = new THREE.DataTexture(data, 1, 1);
    tex.needsUpdate = true;
    return tex as unknown as THREE.CanvasTexture;
  }
  c.width = c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = '#8080ff';
  g.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 8) {
    g.fillStyle = x % 16 === 0 ? '#a0a0ff' : '#6060e8';
    g.fillRect(x, 0, 4, 256);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

/** Drop grey contact discs — soft scene shadows only. */
function stripContactDiscs(root: THREE.Object3D): void {
  const kill: THREE.Object3D[] = [];
  root.traverse((n) => {
    if (n.name === 'real-furniture-shadow' || n.name === 'mansion-contact-shadow') kill.push(n);
  });
  for (const n of kill) n.parent?.remove(n);
}

function raisedPanels(
  g: THREE.Group,
  _wall: number,
  W: number,
  D: number,
  H: number,
  skip?: 'north' | 'south' | 'east' | 'west',
): void {
  const panel = 0xcfc4b4;
  const rail = 0xb8ab98;
  const add = (pw: number, ph: number, px: number, py: number, pz: number, yaw = 0) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(pw, ph, 0.04), mat(panel, 0.82));
    m.position.set(px, py, pz);
    m.rotation.y = yaw;
    m.name = 'mansion-wing-panel';
    g.add(m);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(pw + 0.06, ph + 0.06, 0.02), mat(rail, 0.75));
    frame.position.set(px, py, pz + (yaw === 0 ? -0.025 : yaw === Math.PI ? 0.025 : 0));
    if (Math.abs(yaw) === Math.PI / 2) frame.position.set(px + (yaw > 0 ? 0.025 : -0.025), py, pz);
    frame.rotation.y = yaw;
    g.add(frame);
  };
  // Back (−Z) and front (+Z) walls — two panels each (skip window wall)
  if (skip !== 'north') {
    const z = -D / 2 + 0.12;
    add(W * 0.28, H * 0.5, -W * 0.28, H * 0.42, z, 0);
    add(W * 0.28, H * 0.5, W * 0.28, H * 0.42, z, 0);
  }
  if (skip !== 'south') {
    const z = D / 2 - 0.12;
    add(W * 0.28, H * 0.5, -W * 0.28, H * 0.42, z, Math.PI);
    add(W * 0.28, H * 0.5, W * 0.28, H * 0.42, z, Math.PI);
  }
  // Side walls
  if (skip !== 'west') {
    const x = -W / 2 + 0.12;
    add(D * 0.24, H * 0.5, x, H * 0.42, -D * 0.22, Math.PI / 2);
    add(D * 0.24, H * 0.5, x, H * 0.42, D * 0.22, Math.PI / 2);
  }
  if (skip !== 'east') {
    const x = W / 2 - 0.12;
    add(D * 0.24, H * 0.5, x, H * 0.42, -D * 0.22, -Math.PI / 2);
    add(D * 0.24, H * 0.5, x, H * 0.42, D * 0.22, -Math.PI / 2);
  }
}

/** Build a wall as three slabs with a window gap in the middle. */
function wallWithWindow(
  g: THREE.Group,
  color: number,
  wall: 'north' | 'south' | 'east' | 'west',
  W: number,
  D: number,
  H: number,
  t: number,
): { paneW: number; paneH: number } {
  const paneW = Math.min(2.4, W * 0.42);
  const paneH = H * 0.52;
  const sill = 0.9;
  const head = sill + paneH;
  if (wall === 'north' || wall === 'south') {
    const z = wall === 'north' ? -D / 2 + t / 2 : D / 2 - t / 2;
    const side = (W - paneW) / 2;
    box(g, color, side, H, t, -W / 2 + side / 2, H / 2, z, { roughness: 0.78, name: 'mansion-wing-wall' });
    box(g, color, side, H, t, W / 2 - side / 2, H / 2, z, { roughness: 0.78, name: 'mansion-wing-wall' });
    box(g, color, paneW, sill, t, 0, sill / 2, z, { roughness: 0.78, name: 'mansion-wing-wall' });
    box(g, color, paneW, H - head, t, 0, head + (H - head) / 2, z, { roughness: 0.78, name: 'mansion-wing-wall' });
  } else {
    const x = wall === 'west' ? -W / 2 + t / 2 : W / 2 - t / 2;
    const side = (D - paneW) / 2;
    box(g, color, t, H, side, x, H / 2, -D / 2 + side / 2, { roughness: 0.78, name: 'mansion-wing-wall' });
    box(g, color, t, H, side, x, H / 2, D / 2 - side / 2, { roughness: 0.78, name: 'mansion-wing-wall' });
    box(g, color, t, sill, paneW, x, sill / 2, 0, { roughness: 0.78, name: 'mansion-wing-wall' });
    box(g, color, t, H - head, paneW, x, head + (H - head) / 2, 0, { roughness: 0.78, name: 'mansion-wing-wall' });
  }
  return { paneW, paneH };
}

function roomWindow(
  g: THREE.Group,
  W: number,
  D: number,
  H: number,
  wall: 'north' | 'south' | 'east' | 'west',
  paneW: number,
  paneH: number,
): void {
  const glass = new THREE.Mesh(
    new THREE.PlaneGeometry(paneW, paneH),
    // Plain see-through glass: "transmission" makes the renderer draw the whole house again each frame
    new THREE.MeshStandardMaterial({
      color: 0xdce8f0,
      roughness: 0.05,
      metalness: 0,
      transparent: true,
      opacity: 0.3,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  glass.name = 'mansion-wing-window-pane';
  const sill = 0.9;
  if (wall === 'south') glass.position.set(0, sill + paneH / 2, D / 2 - 0.06);
  else if (wall === 'north') glass.position.set(0, sill + paneH / 2, -D / 2 + 0.06);
  else if (wall === 'east') {
    glass.position.set(W / 2 - 0.06, sill + paneH / 2, 0);
    glass.rotation.y = Math.PI / 2;
  } else {
    glass.position.set(-W / 2 + 0.06, sill + paneH / 2, 0);
    glass.rotation.y = Math.PI / 2;
  }
  g.add(glass);

  // Folded velvet + sheer on the window wall (12+ folds, scale variation, fabric normals)
  const curtains = new THREE.Group();
  curtains.name = 'mansion-wing-curtains';
  const velvet = new THREE.MeshStandardMaterial({
    color: PARLOUR_EMERALD,
    roughness: 0.88,
    metalness: 0,
    normalMap: fabricNormalMap(),
    normalScale: new THREE.Vector2(0.7, 0.7),
  });
  const sheerMat = new THREE.MeshStandardMaterial({
    color: 0xf5f0e6,
    roughness: 0.95,
    transparent: true,
    opacity: 0.32,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const alongX = wall === 'north' || wall === 'south';
  const z0 = wall === 'south' ? D / 2 - 0.22 : wall === 'north' ? -D / 2 + 0.22 : 0;
  const x0 = wall === 'east' ? W / 2 - 0.22 : wall === 'west' ? -W / 2 + 0.22 : 0;
  for (const side of [-1, 1] as const) {
    for (let i = 0; i < 14; i++) {
      const sw = 0.055 + (i % 3) * 0.018;
      const sd = 0.08 + (i % 4) * 0.015;
      const fold = new THREE.Mesh(new THREE.BoxGeometry(sw, H - 0.2, sd), velvet.clone());
      const along = side * (0.78 + i * 0.062);
      if (alongX) fold.position.set(along, H / 2 - 0.05, z0 + (i % 2) * 0.025);
      else fold.position.set(x0 + (i % 2) * 0.025, H / 2 - 0.05, along);
      fold.scale.y = 1 + (i % 5) * 0.012;
      fold.name = 'mansion-wing-curtain-fold';
      curtains.add(fold);
    }
  }
  const sheer = new THREE.Mesh(new THREE.PlaneGeometry(paneW * 0.95, H - 0.25), sheerMat);
  sheer.position.copy(glass.position);
  sheer.position.y = H / 2 - 0.05;
  if (wall === 'south') sheer.position.z -= 0.04;
  if (wall === 'north') sheer.position.z += 0.04;
  if (wall === 'east') { sheer.position.x -= 0.04; sheer.rotation.y = Math.PI / 2; }
  if (wall === 'west') { sheer.position.x += 0.04; sheer.rotation.y = Math.PI / 2; }
  sheer.name = 'mansion-wing-sheer';
  curtains.add(sheer);
  g.add(curtains);
}

function roomShell(def: WingRoomDef): THREE.Group {
  const g = new THREE.Group();
  g.name = `mansion-wing-${def.id}`;
  g.position.set(def.x, def.storey * STOREY_H, def.z);
  g.userData.mansionWing = def.id;
  g.userData.storey = def.storey;

  const H = PARLOUR_H - 0.1;
  const t = 0.1;

  // Floor — thick MeshStandard box with herringbone / marble / tile maps
  const floorCol = def.floor === 'wood' ? 0xd2b48c : def.floor === 'tile' ? 0xc4b8a8 : 0xe4ddd2;
  const floorMat = new THREE.MeshStandardMaterial({
    color: floorCol,
    roughness: def.floor === 'marble' ? 0.18 : def.floor === 'wood' ? 0.55 : 0.7,
    metalness: def.floor === 'marble' ? 0.06 : 0.02,
  });
  const floor = new THREE.Mesh(new THREE.BoxGeometry(def.w - 0.2, 0.08, def.d - 0.2), floorMat);
  floor.position.y = 0.04;
  floor.name = 'mansion-wing-floor';
  floor.receiveShadow = true;
  floor.renderOrder = 2;
  g.add(floor);

  const floorStyle =
    def.floor === 'marble' ? 'marble_vein' : def.floor === 'wood' ? 'herringbone' : 'marble';
  dressFloorPbr(floorMat, floorStyle, def.w - 0.2, def.d - 0.2);

  // Dark border for marble / wood
  box(g, 0x3f3a36, def.w - 0.15, 0.025, 0.12, 0, 0.02, def.d / 2 - 0.18, { roughness: 0.7 });
  box(g, 0x3f3a36, def.w - 0.15, 0.025, 0.12, 0, 0.02, -def.d / 2 + 0.18, { roughness: 0.7 });
  box(g, 0x3f3a36, 0.12, 0.025, def.d - 0.15, def.w / 2 - 0.18, 0.02, 0, { roughness: 0.7 });
  box(g, 0x3f3a36, 0.12, 0.025, def.d - 0.15, -def.w / 2 + 0.18, 0.02, 0, { roughness: 0.7 });

  if (def.floor === 'marble' || def.floor === 'tile') {
    const joint = def.floor === 'marble' ? 1.2 : 0.9;
    const jCol = def.floor === 'marble' ? 0xb0a89c : 0xb8b2a8;
    for (let x = -def.w / 2 + joint; x < def.w / 2 - 0.3; x += joint) {
      box(g, jCol, 0.02, 0.008, def.d - 0.4, x, 0.015, 0, { roughness: 0.85, name: 'mansion-wing-joint' });
    }
    for (let z = -def.d / 2 + joint; z < def.d / 2 - 0.3; z += joint) {
      box(g, jCol, def.w - 0.4, 0.008, 0.02, 0, 0.015, z, { roughness: 0.85, name: 'mansion-wing-joint' });
    }
  }

  // Four walls — window wall is cut with a gap
  const ww = def.windowWall;
  if (ww !== 'north') box(g, def.wall, def.w, H, t, 0, H / 2, -def.d / 2 + t / 2, { roughness: 0.78, name: 'mansion-wing-wall' });
  if (ww !== 'south') box(g, def.feature ?? def.wall, def.w, H, t, 0, H / 2, def.d / 2 - t / 2, { roughness: 0.7, name: 'mansion-wing-wall' });
  if (ww !== 'west') box(g, def.wall, t, H, def.d, -def.w / 2 + t / 2, H / 2, 0, { roughness: 0.78, name: 'mansion-wing-wall' });
  if (ww !== 'east') box(g, def.wall, t, H, def.d, def.w / 2 - t / 2, H / 2, 0, { roughness: 0.78, name: 'mansion-wing-wall' });

  let paneW = 2.2;
  let paneH = H * 0.52;
  if (ww) {
    const cut = wallWithWindow(g, ww === 'south' ? (def.feature ?? def.wall) : def.wall, ww, def.w, def.d, H, t);
    paneW = cut.paneW;
    paneH = cut.paneH;
  }

  raisedPanels(g, def.wall, def.w, def.d, H, ww);

  // Tray ceiling: warm white, 0.25 m drop + shadow line
  box(g, PARLOUR_CEILING, def.w - 0.35, 0.04, def.d - 0.35, 0, H - 0.02, 0, { roughness: 0.85, name: 'mansion-wing-tray' });
  box(g, 0xe4ddd2, def.w - 0.55, 0.25, def.d - 0.55, 0, H - 0.27, 0, { roughness: 0.82, name: 'mansion-wing-tray-drop' });
  // Shadow line under tray lip
  box(g, 0x9a9084, def.w - 0.5, 0.02, def.d - 0.5, 0, H - 0.4, 0, { roughness: 0.9, name: 'mansion-wing-tray-shadow' });

  // Cove glow (modest)
  box(g, 0xffe4c4, def.w - 1.4, 0.03, 0.04, 0, H - 0.45, def.d / 2 - 0.75, {
    emissive: 0xffd59a,
    emissiveIntensity: 0.55,
    name: 'mansion-wing-cove',
  });

  if (ww) roomWindow(g, def.w, def.d, H, ww, paneW, paneH);

  // Soft spots — target day mean ~110–160 (not blown white)
  for (const [sx, sz] of [
    [-def.w * 0.28, -def.d * 0.22],
    [def.w * 0.28, -def.d * 0.22],
    [-def.w * 0.28, def.d * 0.22],
    [def.w * 0.28, def.d * 0.22],
  ] as const) {
    const spot = new THREE.SpotLight(0xffe8c8, 0.55, 10, Math.PI / 3.0, 0.65, 1.4);
    spot.position.set(sx, H - 0.3, sz);
    spot.target.position.set(sx, 0, sz);
    spot.name = 'mansion-wing-spot';
    g.add(spot);
    g.add(spot.target);
  }

  // Room lamps — sky residence curves are soft; tune for day ~110–160 / night ~45–90
  const key = new THREE.PointLight(0xffe4c4, 2.1, 14, 1.15);
  key.position.set(0, H - 0.45, 0);
  key.name = 'mansion-wing-key';
  g.add(key);

  const fill = new THREE.HemisphereLight(0xfff1de, 0x4a4038, 0.62);
  fill.name = 'mansion-wing-hemi';
  fill.position.set(0, H * 0.6, 0);
  g.add(fill);
  const amb = new THREE.AmbientLight(0xe8dcc8, 0.72);
  amb.name = 'mansion-wing-ambient';
  g.add(amb);

  for (const place of def.pieces) {
    if (place.kind === 'wall_sconce') {
      const pool = new THREE.PointLight(0xffe0b0, 0.5, 3.2, 1.8);
      pool.position.set(place.x, place.y ?? 1.9, place.z);
      pool.name = 'mansion-wing-sconce-pool';
      g.add(pool);
    } else if (place.kind === 'table_lamp') {
      const pool = new THREE.PointLight(0xffd59a, 0.65, 2.8, 1.9);
      pool.position.set(place.x, (place.y ?? 0.55) + 0.2, place.z);
      pool.name = 'mansion-wing-lamp-pool';
      g.add(pool);
    }
  }

  for (const place of def.pieces) {
    if (!hasRealFurniture(place.kind)) continue;
    const piece = buildFurniture(place.kind);
    if (!piece) continue;
    const spec = resolveRealSpec(place.kind) ?? REAL_SPECS[place.kind];
    piece.position.set(place.x, place.y ?? 0, place.z);
    if (place.y == null && spec?.wall) piece.position.y = spec.elevation ?? 1.8;
    if (place.yaw != null) piece.rotation.y = place.yaw;
    piece.userData.mansionWing = def.id;
    piece.userData.showParlourKind = place.kind;
    piece.userData.modelType = place.kind;
    // Sketchfab GLBs often ship metalness=1 → neon purple under SwiftShader / weak IBL
    piece.traverse((n) => {
      if (!(n as THREE.Mesh).isMesh) return;
      const mats = Array.isArray((n as THREE.Mesh).material)
        ? ((n as THREE.Mesh).material as THREE.Material[])
        : [(n as THREE.Mesh).material as THREE.Material];
      for (const raw of mats) {
        const m = raw as THREE.MeshStandardMaterial;
        if (m && typeof m.metalness === 'number' && m.metalness > 0.35) m.metalness = 0.08;
        if (m && typeof m.envMapIntensity === 'number') m.envMapIntensity = 0.15;
      }
    });
    stripContactDiscs(piece);
    g.add(piece);
  }

  // Master / bedroom2: duvet + six pillows at true bed size (GLB bed is frame-only)
  if (def.id === 'master' || def.id === 'bedroom2') {
    const bedding = new THREE.Group();
    bedding.name = def.id === 'master' ? 'mansion-wing-master-bedding' : 'mansion-wing-bed2-bedding';
    bedding.position.set(def.id === 'master' ? -1.5 : 0, 0, def.id === 'master' ? -1.6 : -1.5);
    bedding.rotation.y = Math.PI;
    const duvetCol = def.id === 'master' ? 0xe8e0d4 : 0xd8e2dc;
    const foldCol = def.id === 'master' ? 0xd8cfc2 : 0xa8c0b4;
    const duvet = new THREE.Mesh(
      new THREE.BoxGeometry(def.id === 'master' ? 2.35 : 2.05, 0.12, def.id === 'master' ? 2.05 : 1.95),
      mat(duvetCol, 0.82, 0.02),
    );
    duvet.position.set(0, 0.72, 0.05);
    duvet.name = 'mansion-wing-duvet';
    bedding.add(duvet);
    const fold = new THREE.Mesh(
      new THREE.BoxGeometry(def.id === 'master' ? 2.35 : 2.05, 0.06, 0.45),
      mat(foldCol, 0.78, 0.02),
    );
    fold.position.set(0, 0.8, -0.85);
    bedding.add(fold);
    const accents =
      def.id === 'master'
        ? [0xc45c26, 0xd8cfc2, 0xe8e0d4, 0xb45309, 0xf5f0e8, 0xd4c4b0]
        : [0x2f4f4f, 0x6b8f71, 0xd8e2dc, 0x3d5c5c, 0xc9d2c4, 0x8fbc8f];
    const pillowPos: Array<[number, number, number, number, number, number]> = [
      [-0.55, 0.92, -0.85, 0.55, 0.18, 0.38],
      [0.55, 0.92, -0.85, 0.55, 0.18, 0.38],
      [-0.55, 1.05, -0.7, 0.42, 0.14, 0.3],
      [0.55, 1.05, -0.7, 0.42, 0.14, 0.3],
      [-0.15, 1.0, -0.55, 0.38, 0.12, 0.28],
      [0.2, 1.0, -0.5, 0.36, 0.12, 0.26],
    ];
    pillowPos.forEach(([x, y, z, w, h, d], i) => {
      const p = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(accents[i], 0.78, 0.02));
      p.position.set(x, y, z);
      p.rotation.y = (i % 3 - 1) * 0.08;
      p.name = 'mansion-wing-pillow';
      bedding.add(p);
    });
    g.add(bedding);
  }

  // Closet (boutique): full-height wardrobes with hanging clothes, shoe wall, bag shelves, island
  if (def.id === 'boutique') {
    const closet = new THREE.Group();
    closet.name = 'mansion-wing-closet-build';
    const wood = mat(0x6b5344, 0.55, 0.06);
    const carcassMat = mat(0xe8dfd2, 0.7, 0.04); // light carcass — dark walnut crushed mean
    // Full-height wardrobe carcasses left / right
    for (const sx of [-2.9, 2.9] as const) {
      const carcass = new THREE.Mesh(new THREE.BoxGeometry(0.55, 2.85, 3.4), carcassMat);
      carcass.position.set(sx, 1.45, 0.2);
      carcass.name = 'mansion-wing-closet-wardrobe';
      closet.add(carcass);
      // Hanging rail + clothes (simple hanging rectangles)
      const rail = new THREE.Mesh(
        new THREE.CylinderGeometry(0.015, 0.015, 2.8, 8),
        new THREE.MeshStandardMaterial({ color: 0xc0c0c0, metalness: 0.85, roughness: 0.25 }),
      );
      rail.rotation.z = Math.PI / 2;
      rail.position.set(sx + (sx < 0 ? 0.12 : -0.12), 2.35, 0.2);
      closet.add(rail);
      const colours = [0x1e3a5f, 0x7c2d12, 0x365314, 0x4c1d95, 0x44403c, 0xb45309, 0x0f172a, 0xd6d3d1];
      for (let i = 0; i < 8; i++) {
        const garment = new THREE.Mesh(
          new THREE.BoxGeometry(0.08, 0.85 + (i % 3) * 0.12, 0.32),
          mat(colours[i], 0.75, 0.02),
        );
        garment.position.set(sx + (sx < 0 ? 0.12 : -0.12), 1.85 - (i % 2) * 0.05, -1.1 + i * 0.35);
        garment.name = 'mansion-wing-closet-garment';
        closet.add(garment);
      }
    }
    // Shoe wall (north) — stepped shelves + shoe blocks
    for (let row = 0; row < 4; row++) {
      const shelf = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.04, 0.35), wood);
      shelf.position.set(0, 0.35 + row * 0.45, -def.d / 2 + 0.35);
      shelf.name = 'mansion-wing-shoe-shelf';
      closet.add(shelf);
      for (let c = 0; c < 6; c++) {
        const shoe = new THREE.Mesh(
          new THREE.BoxGeometry(0.28, 0.12, 0.18),
          mat([0x1c1917, 0x7f1d1d, 0xf5f5f4, 0x292524, 0x44403c, 0xb45309][c], 0.6, 0.08),
        );
        shoe.position.set(-1.25 + c * 0.5, 0.45 + row * 0.45, -def.d / 2 + 0.35);
        shoe.name = 'mansion-wing-shoe';
        closet.add(shoe);
      }
    }
    // Bag shelves (south bay)
    for (let row = 0; row < 3; row++) {
      const shelf = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.04, 0.4), wood);
      shelf.position.set(0, 1.2 + row * 0.55, def.d / 2 - 0.45);
      shelf.name = 'mansion-wing-bag-shelf';
      closet.add(shelf);
      for (let c = 0; c < 3; c++) {
        const bag = new THREE.Mesh(
          new THREE.BoxGeometry(0.35, 0.28, 0.22),
          mat([0x78350f, 0x1e293b, 0x9a3412][c], 0.55, 0.1),
        );
        bag.position.set(-0.7 + c * 0.7, 1.38 + row * 0.55, def.d / 2 - 0.45);
        bag.name = 'mansion-wing-bag';
        closet.add(bag);
      }
    }
    // Island dresser in centre
    const island = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.85, 0.7), wood);
    island.position.set(0, 0.425, 0.3);
    island.name = 'mansion-wing-closet-island';
    closet.add(island);
    const islandTop = new THREE.Mesh(
      new THREE.BoxGeometry(1.7, 0.04, 0.78),
      new THREE.MeshStandardMaterial({ color: 0xe8e2d8, roughness: 0.2, metalness: 0.08 }),
    );
    islandTop.position.set(0, 0.87, 0.3);
    closet.add(islandTop);
    // Extra fill — wardrobe mass pulls mean down
    const closetKey = new THREE.PointLight(0xffe4c4, 2.0, 11, 1.3);
    closetKey.position.set(0, 2.4, 0.3);
    closetKey.name = 'mansion-wing-closet-key';
    closet.add(closetKey);
    for (const [lx, lz] of [[-2.2, 0.2], [2.2, 0.2], [0, -2.2], [0, 2.0]] as const) {
      const pool = new THREE.PointLight(0xffe8c8, 0.85, 5.0, 1.6);
      pool.position.set(lx, 2.2, lz);
      pool.name = 'mansion-wing-closet-pool';
      closet.add(pool);
    }
    g.add(closet);
  }

  // Bathrooms: wall tiles to ceiling + glass shower enclosure (not a dark slab)
  if (def.id === 'bathroom' || def.id === 'ensuite' || def.id === 'bathroom2') {
    const bath = new THREE.Group();
    bath.name = 'mansion-wing-bath-build';
    const tileMat = new THREE.MeshStandardMaterial({
      color: 0xf5f0e8,
      roughness: 0.35,
      metalness: 0.05,
    });
    void loadDecorSurface('marble').then((maps) => {
      if (!maps) return;
      applyDecorMaps(tileMat, maps, 0.4, 0.4);
      tileMat.color.setHex(0xf5f0e8);
      tileMat.roughness = 0.38;
    });
    // Tile the four walls to ceiling height
    const Htile = H - 0.15;
    const tw = 0.04;
    const walls: Array<[number, number, number, number, number, number]> = [
      [def.w - 0.3, Htile, tw, 0, Htile / 2, -def.d / 2 + 0.14],
      [def.w - 0.3, Htile, tw, 0, Htile / 2, def.d / 2 - 0.14],
      [tw, Htile, def.d - 0.3, -def.w / 2 + 0.14, Htile / 2, 0],
      [tw, Htile, def.d - 0.3, def.w / 2 - 0.14, Htile / 2, 0],
    ];
    for (const [w, h, d, x, y, z] of walls) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), tileMat.clone());
      m.position.set(x, y, z);
      m.name = 'mansion-wing-bath-tile';
      bath.add(m);
    }
    // Glass shower — sized to the room (ensuite is only ~3.7 m); chrome head, not a dark slab
    const sx = def.id === 'ensuite' ? 0.7 : 0.95;
    const sz = def.id === 'ensuite' ? 0.85 : Math.min(2.0, def.d / 2 - 0.6);
    // Standard + opacity — MeshPhysical transmission often vanishes under SwiftShader
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0xc8e0f0,
      roughness: 0.08,
      metalness: 0.05,
      transparent: true,
      opacity: 0.38,
      depthWrite: false,
    });
    const glass = new THREE.Mesh(new THREE.BoxGeometry(0.04, 2.05, 1.05), glassMat);
    glass.position.set(sx, 1.05, sz);
    glass.name = 'mansion-wing-shower-glass';
    bath.add(glass);
    const glass2 = new THREE.Mesh(new THREE.BoxGeometry(1.0, 2.05, 0.04), glassMat.clone());
    glass2.position.set(sx + 0.5, 1.05, sz - 0.52);
    glass2.name = 'mansion-wing-shower-glass';
    bath.add(glass2);
    const chrome = new THREE.MeshStandardMaterial({ color: 0xc0c0c0, metalness: 0.85, roughness: 0.25 });
    for (const [fx, fz] of [
      [sx, sz + 0.52],
      [sx, sz - 0.52],
      [sx + 1.0, sz - 0.52],
    ] as const) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.04, 2.1, 0.04), chrome);
      post.position.set(fx, 1.05, fz);
      bath.add(post);
    }
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.45, 8), chrome);
    arm.rotation.z = Math.PI / 2;
    arm.position.set(sx + 0.55, 2.15, sz - 0.15);
    bath.add(arm);
    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.04, 16), chrome);
    head.position.set(sx + 0.35, 2.05, sz - 0.15);
    bath.add(head);
    // Hide dark rain_shower GLBs once placed
    queueMicrotask(() => {
      g.traverse((n) => {
        if (n.userData?.showParlourKind === 'rain_shower' || /rain_shower/i.test(n.name || '')) {
          n.visible = false;
        }
      });
    });
    // Double basin — centred on the south wall of this room
    const vx = def.id === 'ensuite' ? -0.35 : -1.4;
    const vz = -def.d / 2 + 0.5;
    const vw = def.id === 'ensuite' ? 1.35 : 1.6;
    const vanityTop = new THREE.Mesh(
      new THREE.BoxGeometry(vw, 0.05, 0.48),
      new THREE.MeshStandardMaterial({ color: 0xe8e2d8, roughness: 0.2, metalness: 0.08 }),
    );
    vanityTop.position.set(vx, 0.92, vz);
    bath.add(vanityTop);
    for (const bx of [-0.32, 0.32]) {
      const basin = new THREE.Mesh(
        new THREE.CylinderGeometry(0.16, 0.14, 0.1, 16),
        new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.25, metalness: 0.05 }),
      );
      basin.position.set(vx + bx, 0.98, vz);
      bath.add(basin);
    }
    const mirror = new THREE.Mesh(
      new THREE.PlaneGeometry(vw - 0.1, 0.8),
      new THREE.MeshStandardMaterial({ color: 0xdbeafe, metalness: 0.7, roughness: 0.12 }),
    );
    mirror.position.set(vx, 1.7, -def.d / 2 + 0.18);
    bath.add(mirror);
    const strip = new THREE.Mesh(
      new THREE.BoxGeometry(vw - 0.1, 0.04, 0.04),
      new THREE.MeshStandardMaterial({
        color: 0xffe8c8,
        emissive: 0xffd59a,
        emissiveIntensity: def.id === 'ensuite' ? 0.65 : 0.85,
        roughness: 0.9,
      }),
    );
    strip.position.set(vx, 2.15, -def.d / 2 + 0.2);
    strip.name = 'mansion-wing-vanity-light';
    bath.add(strip);
    if (def.id === 'ensuite') {
      const ek = g.getObjectByName('mansion-wing-key') as THREE.PointLight | null;
      if (ek?.isLight) {
        ek.intensity = 1.35;
        ek.userData.dayIntensity = 1.35;
        ek.userData.nightIntensity = 0.32;
      }
      const eh = g.getObjectByName('mansion-wing-hemi') as THREE.HemisphereLight | null;
      if (eh?.isLight) {
        eh.intensity = 0.4;
        eh.userData.dayIntensity = 0.4;
        eh.userData.nightIntensity = 0.09;
      }
      const ea = g.getObjectByName('mansion-wing-ambient') as THREE.AmbientLight | null;
      if (ea?.isLight) {
        ea.intensity = 0.45;
        ea.userData.dayIntensity = 0.45;
        ea.userData.nightIntensity = 0.07;
      }
      // Dim vanity strip + sconce pools in this small room
      g.traverse((n) => {
        if (n.name === 'mansion-wing-vanity-light' && (n as THREE.Mesh).isMesh) {
          const m = (n as THREE.Mesh).material as THREE.MeshStandardMaterial;
          if (m?.emissive) {
            m.emissiveIntensity = 0.4;
            m.userData.dayEmissive = 0.4;
            m.userData.nightEmissive = 0.55;
          }
        }
        if (n.name === 'mansion-wing-sconce-pool' && (n as THREE.PointLight).isLight) {
          (n as THREE.PointLight).intensity = 0.28;
          (n as THREE.PointLight).userData.dayIntensity = 0.28;
          (n as THREE.PointLight).userData.nightIntensity = 0.16;
        }
      });
    } else if (def.id === 'bathroom') {
      // Soften so corner B day stays ≤160
      const bk = g.getObjectByName('mansion-wing-key') as THREE.PointLight | null;
      if (bk?.isLight) {
        bk.intensity = 1.65;
        bk.userData.dayIntensity = 1.65;
        bk.userData.nightIntensity = 0.42;
      }
      const bh = g.getObjectByName('mansion-wing-hemi') as THREE.HemisphereLight | null;
      if (bh?.isLight) {
        bh.intensity = 0.5;
        bh.userData.dayIntensity = 0.5;
        bh.userData.nightIntensity = 0.16;
      }
      g.traverse((n) => {
        if (n.name === 'mansion-wing-vanity-light' && (n as THREE.Mesh).isMesh) {
          const m = (n as THREE.Mesh).material as THREE.MeshStandardMaterial;
          if (m?.emissive) {
            m.emissiveIntensity = 0.55;
            m.userData.dayEmissive = 0.55;
            m.userData.nightEmissive = 0.7;
          }
        }
      });
    }
    g.add(bath);
  }

  // Kitchen: cabinets on two walls + stone tops, hob, hood, sink/tap, island
  if (def.id === 'kitchen') {
    const kit = new THREE.Group();
    kit.name = 'mansion-wing-kitchen-build';
    const stone = () => {
      const m = new THREE.MeshStandardMaterial({ color: 0xe8e2d8, roughness: 0.2, metalness: 0.06 });
      void loadDecorSurface('marble_vein').then((maps) => {
        if (!maps) return;
        applyDecorMaps(m, maps, 1.2 / SURFACE_METRES.marble_vein, 0.6 / SURFACE_METRES.marble_vein);
        m.color.setHex(0xe8e2d8);
        m.roughness = 0.18;
      });
      return m;
    };
    const cab = (w: number, h: number, d: number, x: number, y: number, z: number) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(0xf3eee6, 0.72, 0.04));
      mesh.position.set(x, y, z);
      mesh.name = 'mansion-wing-cabinet';
      kit.add(mesh);
    };
    // North wall run (window wall): base cabinets + stone worktop
    cab(4.4, 0.82, 0.58, -0.2, 0.41, -def.d / 2 + 0.42);
    const northTop = new THREE.Mesh(new THREE.BoxGeometry(4.5, 0.05, 0.64), stone());
    northTop.position.set(-0.2, 0.84, -def.d / 2 + 0.42);
    northTop.name = 'mansion-wing-worktop';
    kit.add(northTop);
    // East wall run
    cab(0.58, 0.82, 3.6, def.w / 2 - 0.42, 0.41, -0.4);
    const eastTop = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.05, 3.7), stone());
    eastTop.position.set(def.w / 2 - 0.42, 0.84, -0.4);
    eastTop.name = 'mansion-wing-worktop';
    kit.add(eastTop);
    // Upper cabinets (two walls)
    cab(2.2, 0.7, 0.38, -1.4, 2.35, -def.d / 2 + 0.32);
    cab(1.6, 0.7, 0.38, 1.0, 2.35, -def.d / 2 + 0.32);
    cab(0.38, 0.7, 2.4, def.w / 2 - 0.32, 2.35, 0.2);
    // Hob (4 rings) on north worktop
    const hob = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.04, 0.52), mat(0x1c1917, 0.35, 0.4));
    hob.position.set(-1.5, 0.9, -def.d / 2 + 0.42);
    hob.name = 'mansion-wing-hob';
    kit.add(hob);
    for (const [hx, hz] of [[-0.18, -0.12], [0.18, -0.12], [-0.18, 0.12], [0.18, 0.12]] as const) {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.08, 0.012, 8, 16),
        mat(0x44403c, 0.4, 0.55),
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.set(-1.5 + hx, 0.93, -def.d / 2 + 0.42 + hz);
      kit.add(ring);
    }
    // Hood above hob
    const hood = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.35, 0.5), mat(0xd6d3d1, 0.45, 0.35));
    hood.position.set(-1.5, 2.05, -def.d / 2 + 0.4);
    hood.name = 'mansion-wing-hood';
    kit.add(hood);
    const hoodStem = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.7, 0.28), mat(0xd6d3d1, 0.45, 0.35));
    hoodStem.position.set(-1.5, 2.55, -def.d / 2 + 0.35);
    kit.add(hoodStem);
    // Sink + tap on east run
    const sink = new THREE.Mesh(
      new THREE.BoxGeometry(0.48, 0.16, 0.4),
      new THREE.MeshStandardMaterial({ color: 0xc0c0c0, metalness: 0.85, roughness: 0.25 }),
    );
    sink.position.set(def.w / 2 - 0.42, 0.78, -1.2);
    sink.name = 'mansion-wing-sink';
    kit.add(sink);
    const tap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.015, 0.018, 0.28, 8),
      new THREE.MeshStandardMaterial({ color: 0xc9a227, metalness: 0.9, roughness: 0.22 }),
    );
    tap.position.set(def.w / 2 - 0.55, 1.05, -1.2);
    kit.add(tap);
    const spout = new THREE.Mesh(
      new THREE.CylinderGeometry(0.012, 0.012, 0.18, 8),
      new THREE.MeshStandardMaterial({ color: 0xc9a227, metalness: 0.9, roughness: 0.22 }),
    );
    spout.rotation.z = Math.PI / 2;
    spout.position.set(def.w / 2 - 0.46, 1.16, -1.2);
    kit.add(spout);
    // Island + stone top
    const island = new THREE.Group();
    island.name = 'mansion-wing-kitchen-island';
    const base = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.78, 1.0), mat(PARLOUR_WALNUT, 0.55, 0.05));
    base.position.y = 0.39;
    island.add(base);
    const top = new THREE.Mesh(new THREE.BoxGeometry(2.25, 0.06, 1.1), stone());
    top.position.y = 0.81;
    top.name = 'mansion-wing-island-top';
    island.add(top);
    island.position.set(0, 0, 0.55);
    kit.add(island);
    g.add(kit);
  }

  return g;
}

/**
 * Room centres for the 6-bed duplex banana-island plan (residence-local).
 * From planFor({ kind:'house', bedrooms:6, carport:true, storeys:2 }).
 */
export const MANSION_WING_ROOMS: WingRoomDef[] = [
  {
    id: 'kitchen',
    x: -3.25,
    z: -5.8,
    storey: 0,
    w: 5.7,
    d: 7.2,
    floor: 'tile',
    wall: PARLOUR_WALL,
    feature: PARLOUR_WALNUT,
    windowWall: 'north',
    pieces: [
      // Code build: cabinets ×2 walls, stone tops, hob, hood, sink/tap, island
      { kind: 'double_door_fridge', x: 2.2, z: -2.9, yaw: Math.PI },
      { kind: 'cooker', x: 0.4, z: -3.05, yaw: Math.PI }, // oven under north run
      { kind: 'microwave_oven', x: 1.4, z: -2.95, y: 0.95 },
      { kind: 'electric_kettle', x: 1.0, z: -2.95, y: 0.9 },
      { kind: 'blender_toaster', x: 2.0, z: -0.2, y: 0.9 },
      { kind: 'bar_stool', x: -0.85, z: 1.35 },
      { kind: 'bar_stool', x: -0.15, z: 1.35 },
      { kind: 'bar_stool', x: 0.55, z: 1.35 },
      { kind: 'bar_stool', x: 1.25, z: 1.35 },
      { kind: 'pendant_lamp', x: -0.55, z: 0.55, y: 2.35 },
      { kind: 'pendant_lamp', x: 0.2, z: 0.55, y: 2.35 },
      { kind: 'pendant_lamp', x: 0.95, z: 0.55, y: 2.35 },
      { kind: 'painted_cabinet', x: -2.2, z: 2.9 },
      { kind: 'wooden_sideboard', x: 0.2, z: 2.9 },
      { kind: 'wine_cabinet', x: 0.2, z: 2.9, y: 0.95 },
      { kind: 'potted_palm', x: 2.2, z: 2.4 },
      { kind: 'ceramic_vase', x: -2.2, z: 2.9, y: 1.65 },
      { kind: 'wall_art', x: 0, z: 3.5, yaw: 0 },
    ],
  },
  {
    id: 'study',
    x: 9.25,
    z: -5.8,
    storey: 0,
    w: 7.7,
    d: 7.2,
    floor: 'wood',
    wall: PARLOUR_WALL,
    feature: PARLOUR_WALNUT,
    windowWall: 'north',
    pieces: [
      { kind: 'executive_desk', x: 0, z: -1.8, yaw: Math.PI },
      { kind: 'ergonomic_chair', x: 0, z: -0.7, yaw: Math.PI },
      { kind: 'bookshelf', x: -3.0, z: -2.8 },
      { kind: 'bookshelf', x: 3.0, z: -2.8 },
      { kind: 'bookshelf', x: -3.0, z: 0.5 },
      { kind: 'floor_lamp', x: 3.0, z: 1.8 },
      { kind: 'wall_art', x: 0, z: -3.45, yaw: Math.PI },
      // 0.35 m clock on bookshelf (not floating desk-sized on the desk)
      { kind: 'mantel_clock', x: -3.0, z: -2.8, y: 1.55 },
      { kind: 'pachira_aquatica', x: -3.0, z: 2.6 },
      { kind: 'wall_sconce', x: -3.7, z: -1.0, yaw: Math.PI / 2 },
      { kind: 'wall_sconce', x: -3.7, z: 1.0, yaw: Math.PI / 2 },
      { kind: 'chess_set', x: 2.2, z: 2.0, y: 0.45 },
      { kind: 'side_table', x: 2.2, z: 2.0 },
      { kind: 'modern_lounge', x: -2.2, z: 2.2, yaw: Math.PI / 4 },
      { kind: 'modern_lounge', x: 2.0, z: 2.4, yaw: -Math.PI / 5 },
      { kind: 'parlour_rug', x: 0, z: 1.0 },
    ],
  },
  {
    id: 'bathroom',
    x: 2.5,
    z: -5.8,
    storey: 0,
    w: 5.2,
    d: 7.2,
    floor: 'marble',
    wall: 0xe8e0d4,
    windowWall: 'north',
    pieces: [
      { kind: 'bathtub', x: -1.4, z: 2.0, yaw: Math.PI / 2 },
      { kind: 'rain_shower', x: 1.5, z: 2.2 },
      { kind: 'toilet_wc', x: 1.6, z: -2.4, yaw: Math.PI },
      { kind: 'bathroom_vanity', x: -1.5, z: -2.4 },
      { kind: 'bathroom_vanity', x: -0.4, z: -2.4 },
      { kind: 'full_length_mirror', x: -1.0, z: -3.35, yaw: Math.PI },
      { kind: 'towel_rack', x: -2.3, z: 0.2, yaw: Math.PI / 2 },
      { kind: 'towel_rack', x: 2.3, z: 0.4, yaw: -Math.PI / 2 },
      { kind: 'wall_sconce', x: -2.4, z: -2.4, yaw: Math.PI / 2 },
      { kind: 'wall_sconce', x: -0.6, z: -2.4, yaw: Math.PI / 2 },
      { kind: 'pendant_lamp', x: 0, z: 0, y: 2.5 },
      { kind: 'pachira_aquatica', x: -2.0, z: 2.8 },
      { kind: 'ceramic_vase', x: 1.6, z: -2.4, y: 0.95 },
      { kind: 'wall_art', x: 2.4, z: 0, yaw: -Math.PI / 2 },
    ],
  },
  {
    id: 'master',
    x: -1.38,
    z: -5.8,
    storey: 1,
    w: 9.4,
    d: 7.2,
    floor: 'wood',
    wall: 0xd4c8b8,
    feature: PARLOUR_WALNUT,
    windowWall: 'north',
    pieces: [
      // King bed + pillows; bedside tables; lit lamps; bench; rug; wardrobe; dresser;
      // mirror; two armchairs; curtains; art; pendant (+ sconces / plant)
      { kind: 'super_king_bed', x: -1.5, z: -1.6, yaw: Math.PI },
      { kind: 'throw_pillows_set', x: -1.5, z: -2.35, y: 0.85 },
      { kind: 'nightstand', x: -3.2, z: -1.6 },
      { kind: 'nightstand', x: 0.2, z: -1.6 },
      { kind: 'table_lamp', x: -3.2, z: -1.6, y: 0.68 },
      { kind: 'table_lamp', x: 0.2, z: -1.6, y: 0.68 },
      { kind: 'ottoman', x: -1.5, z: -0.15 }, // foot-of-bed bench
      { kind: 'parlour_rug', x: -1.5, z: 0.55 },
      { kind: 'wardrobe', x: 3.6, z: 2.0, yaw: -Math.PI / 2 },
      { kind: 'drawer_chest', x: 3.5, z: -2.4, yaw: -Math.PI / 2 },
      { kind: 'full_length_mirror', x: 4.0, z: 0.2, yaw: -Math.PI / 2 },
      { kind: 'armchair', x: -3.6, z: 1.8, yaw: Math.PI / 2 },
      { kind: 'armchair', x: -2.4, z: 2.5, yaw: Math.PI },
      { kind: 'curtains_velvet', x: -2.4, z: -3.35 },
      { kind: 'curtains_velvet', x: -0.6, z: -3.35 },
      { kind: 'wall_art', x: -1.5, z: -3.45, yaw: Math.PI },
      { kind: 'pendant_lamp', x: -1.5, z: -0.4, y: 2.55 },
      { kind: 'wall_sconce', x: -4.5, z: -1.2, yaw: Math.PI / 2 },
      { kind: 'wall_sconce', x: -4.5, z: 1.0, yaw: Math.PI / 2 },
      { kind: 'pachira_aquatica', x: -3.9, z: 2.7 },
      { kind: 'ceramic_vase', x: 3.5, z: -2.4, y: 0.95 },
    ],
  },
  {
    id: 'ensuite',
    x: 1.5,
    z: -4.05,
    storey: 1,
    w: 3.7,
    d: 3.7,
    floor: 'marble',
    wall: 0xe8e0d4,
    pieces: [
      // Glass shower is code-built; no dark rain_shower slab
      { kind: 'bathtub', x: -1.0, z: 0.85, yaw: Math.PI / 2 },
      { kind: 'toilet_wc', x: 1.15, z: -1.15, yaw: Math.PI },
      { kind: 'towel_rack', x: -1.65, z: 0.2, yaw: Math.PI / 2 },
      { kind: 'towel_rack', x: 1.65, z: 0.35, yaw: -Math.PI / 2 },
      { kind: 'wall_sconce', x: -1.65, z: -0.9, yaw: Math.PI / 2 },
      { kind: 'wall_sconce', x: 0.4, z: -1.55, yaw: Math.PI },
      { kind: 'pendant_lamp', x: 0, z: 0, y: 2.35 },
      { kind: 'potted_plant', x: -1.4, z: 1.2 },
      { kind: 'ceramic_vase', x: -0.35, z: -1.35, y: 0.95 },
      { kind: 'wall_art', x: 1.7, z: 0.6, yaw: -Math.PI / 2 },
      { kind: 'full_length_mirror', x: -0.35, z: -1.7, yaw: Math.PI },
      { kind: 'ottoman', x: 0.2, z: -0.15 },
    ],
  },
  {
    id: 'bedroom2',
    x: 8.38,
    z: -5.8,
    storey: 1,
    w: 9.4,
    d: 7.2,
    floor: 'wood',
    // Own palette vs master warm beige — cool sage walls + deep teal feature
    wall: 0xc9d2c4,
    feature: 0x2f4f4f,
    windowWall: 'north',
    pieces: [
      // As master, slightly smaller layout; own colours
      { kind: 'king_bed', x: 0, z: -1.5, yaw: Math.PI },
      { kind: 'throw_pillows_set', x: 0, z: -2.2, y: 0.85 },
      { kind: 'nightstand', x: -1.55, z: -1.5 },
      { kind: 'nightstand', x: 1.55, z: -1.5 },
      { kind: 'table_lamp', x: -1.55, z: -1.5, y: 0.68 },
      { kind: 'table_lamp', x: 1.55, z: -1.5, y: 0.68 },
      { kind: 'ottoman', x: 0, z: -0.15 },
      { kind: 'parlour_rug', x: 0, z: 0.6 },
      { kind: 'wardrobe', x: 3.8, z: 1.6, yaw: -Math.PI / 2 },
      { kind: 'wardrobe', x: 3.8, z: -0.4, yaw: -Math.PI / 2 },
      { kind: 'drawer_chest', x: 3.6, z: -2.5, yaw: -Math.PI / 2 },
      { kind: 'full_length_mirror', x: 4.1, z: -1.4, yaw: -Math.PI / 2 },
      { kind: 'armchair', x: -3.5, z: 1.6, yaw: Math.PI / 2 },
      { kind: 'armchair', x: -2.3, z: 2.4, yaw: Math.PI },
      { kind: 'curtains_velvet', x: -1.2, z: -3.35 },
      { kind: 'curtains_velvet', x: 1.0, z: -3.35 },
      { kind: 'wall_art', x: 0, z: -3.45, yaw: Math.PI },
      { kind: 'wall_art', x: -4.5, z: 0.4, yaw: Math.PI / 2 },
      { kind: 'pendant_lamp', x: 0, z: -0.3, y: 2.55 },
      { kind: 'wall_sconce', x: -4.5, z: -1.2, yaw: Math.PI / 2 },
      { kind: 'wall_sconce', x: -4.5, z: 1.0, yaw: Math.PI / 2 },
      { kind: 'potted_plant', x: -3.8, z: 2.6 },
      { kind: 'side_table', x: -3.2, z: 1.9 },
      { kind: 'ceramic_vase', x: 3.6, z: -2.5, y: 0.95 },
    ],
  },
  {
    id: 'bathroom2',
    x: 10.5,
    z: 4.55,
    storey: 1,
    w: 5.2,
    d: 7.6,
    floor: 'tile',
    wall: 0xe8e0d4,
    windowWall: 'south',
    pieces: [
      { kind: 'bathtub', x: -1.5, z: 2.2, yaw: Math.PI / 2 },
      { kind: 'rain_shower', x: 1.5, z: 2.5 },
      { kind: 'toilet_wc', x: 1.6, z: -2.6, yaw: Math.PI },
      { kind: 'bathroom_vanity', x: -1.5, z: -2.6 },
      { kind: 'bathroom_vanity', x: -0.4, z: -2.6 },
      { kind: 'full_length_mirror', x: -1.0, z: -3.5, yaw: Math.PI },
      { kind: 'towel_rack', x: -2.3, z: 0, yaw: Math.PI / 2 },
      { kind: 'towel_rack', x: 2.3, z: 0.2, yaw: -Math.PI / 2 },
      { kind: 'wall_sconce', x: -2.3, z: -2.6, yaw: Math.PI / 2 },
      { kind: 'wall_sconce', x: -0.7, z: -2.6, yaw: Math.PI / 2 },
      { kind: 'pendant_lamp', x: 0, z: 0, y: 2.5 },
      { kind: 'pachira_aquatica', x: -2.0, z: 3.0 },
      { kind: 'ceramic_vase', x: 1.6, z: -2.6, y: 0.95 },
      { kind: 'wall_art', x: 2.4, z: 0, yaw: -Math.PI / 2 },
    ],
  },
  {
    id: 'boutique',
    x: -9.75,
    z: 4.55,
    storey: 1,
    w: 6.7,
    d: 7.6,
    floor: 'wood',
    wall: 0xe5d9c8,
    feature: PARLOUR_WALNUT,
    windowWall: 'south',
    pieces: [
      // Code build: full-height wardrobes+clothes, shoe wall, bag shelves, island
      { kind: 'walkin_closet', x: -2.9, z: -1.8, yaw: Math.PI / 2 },
      { kind: 'walkin_closet', x: 2.9, z: -1.8, yaw: -Math.PI / 2 },
      { kind: 'boutique_shelves', x: -2.4, z: -3.2 },
      { kind: 'boutique_shelves', x: 0, z: -3.2 },
      { kind: 'boutique_shelves', x: 2.4, z: -3.2 },
      { kind: 'full_length_mirror', x: 0, z: 3.4, yaw: 0 },
      { kind: 'full_length_mirror', x: -3.2, z: 2.0, yaw: Math.PI / 2 },
      { kind: 'ottoman', x: 0, z: 1.2 },
      { kind: 'drawer_chest', x: 0, z: 0.3 },
      { kind: 'brass_palm_vase', x: -1.8, z: 3.0, y: 0.9 },
      { kind: 'wall_sconce', x: -3.2, z: -0.5, yaw: Math.PI / 2 },
      { kind: 'wall_sconce', x: 3.2, z: -0.5, yaw: -Math.PI / 2 },
      { kind: 'wall_sconce', x: -3.2, z: 1.8, yaw: Math.PI / 2 },
      { kind: 'wall_sconce', x: 3.2, z: 1.8, yaw: -Math.PI / 2 },
      { kind: 'pendant_lamp', x: 0, z: 0.3, y: 2.5 },
      { kind: 'pendant_lamp', x: -1.2, z: 0.3, y: 2.5 },
      { kind: 'pendant_lamp', x: 1.2, z: 0.3, y: 2.5 },
      { kind: 'pachira_aquatica', x: 2.6, z: 3.1 },
      { kind: 'parlour_rug', x: 0, z: 1.0 },
      { kind: 'wall_art', x: 0, z: -3.55, yaw: Math.PI },
    ],
  },
  {
    id: 'landing',
    x: -9.75,
    z: -5.8,
    storey: 1,
    w: 6.7,
    d: 7.2,
    floor: 'marble',
    wall: PARLOUR_WALL,
    windowWall: 'north',
    pieces: [
      { kind: 'wooden_sideboard', x: -2.5, z: 2.6 },
      { kind: 'brass_palm_vase', x: -2.5, z: 2.6, y: 0.92 },
      { kind: 'wooden_sideboard', x: 2.5, z: 2.6 },
      { kind: 'antique_vase', x: 2.5, z: 2.6, y: 0.92 },
      { kind: 'wall_sconce', x: -3.2, z: 0.2, yaw: Math.PI / 2 },
      { kind: 'wall_sconce', x: 3.2, z: 0.2, yaw: -Math.PI / 2 },
      { kind: 'wall_sconce', x: -3.2, z: 2.2, yaw: Math.PI / 2 },
      { kind: 'wall_sconce', x: 3.2, z: 2.2, yaw: -Math.PI / 2 },
      { kind: 'crystal_chandelier_ring', x: 0, z: 0.4, y: 2.55 },
      { kind: 'pendant_lamp', x: -1.8, z: -2.0, y: 2.45 },
      { kind: 'pendant_lamp', x: 1.8, z: -2.0, y: 2.45 },
      { kind: 'potted_plant', x: 2.6, z: -0.4 },
      { kind: 'potted_plant', x: -2.6, z: -0.6 },
      { kind: 'wall_art', x: 0, z: 3.45, yaw: 0 },
      { kind: 'wall_art', x: -3.25, z: -1.2, yaw: Math.PI / 2 },
      { kind: 'wall_art', x: 3.25, z: -1.2, yaw: -Math.PI / 2 },
      { kind: 'parlour_rug', x: 0, z: 0.8 },
      { kind: 'ottoman', x: 1.2, z: 1.4 },
      { kind: 'armchair', x: -1.4, z: 1.5, yaw: 0.4 },
      { kind: 'armchair', x: 0.2, z: 1.7, yaw: -0.35 },
      { kind: 'full_length_mirror', x: 3.2, z: 1.6, yaw: -Math.PI / 2 },
      { kind: 'wooden_sideboard', x: 0, z: 3.15 },
      { kind: 'brass_palm_vase', x: 0, z: 3.15, y: 0.92 },
    ],
  },
];

let wingHdriLoaded = false;

function attachWingHdri(root: THREE.Group): void {
  if (wingHdriLoaded) return;
  wingHdriLoaded = true;
  // Fetched once the street is playable, not during the splash (2.5 MB a phone does not need to start)
  afterStart(() => loadWingHdri(root));
}

function loadWingHdri(root: THREE.Group): void {
  const loader = new RGBELoader();
  loader.load(assetUrl('textures/decor/suburban_garden_1k.hdr'), (tex) => {
    tex.mapping = THREE.EquirectangularReflectionMapping;
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(36, 32, 16),
      new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide }),
    );
    dome.name = 'mansion-wing-hdri-day';
    // Far behind the north windows so rooms are not inside the sphere
    dome.position.set(0, 6, -48);
    dome.scale.set(1, 0.6, 1);
    root.add(dome);
  });
  loader.load(assetUrl('textures/decor/courtyard_night_1k.hdr'), (tex) => {
    tex.mapping = THREE.EquirectangularReflectionMapping;
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(36, 32, 16),
      new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide }),
    );
    dome.name = 'mansion-wing-hdri-night';
    dome.position.set(0, 6, -48);
    dome.scale.set(1, 0.6, 1);
    dome.visible = false;
    root.add(dome);
  });
}

export function buildMansionWing(): THREE.Group {
  const root = new THREE.Group();
  root.name = 'mansion-wing';
  for (const def of MANSION_WING_ROOMS) {
    root.add(roomShell(def));
  }

  // Stair flight — walls enclose the run (no sky/void), marble treads, runner, handrail, art, pendant
  const stairs = new THREE.Group();
  stairs.name = 'mansion-wing-stairs';
  stairs.userData.mansionWing = 'stairs';
  stairs.position.set(-9.75, 0, -8.7);
  const H_WELL = STOREY_H * 2 - 0.15;
  const WELL_D = 2.2;
  const WELL_W = 5.4;
  const stairWallMat = mat(PARLOUR_WALL, 0.78, 0);
  void loadDecorSurface('plaster').then((maps) => {
    if (!maps) return;
    applyDecorMaps(stairWallMat, maps, WELL_W / SURFACE_METRES.plaster, H_WELL / SURFACE_METRES.plaster);
  });
  // Full-height side walls — close the void on both storeys
  const wallL = new THREE.Mesh(new THREE.BoxGeometry(WELL_W, H_WELL, 0.12), stairWallMat);
  wallL.position.set(0, H_WELL / 2, -WELL_D / 2);
  wallL.name = 'mansion-wing-stair-wall';
  wallL.receiveShadow = true;
  stairs.add(wallL);
  const wallR = new THREE.Mesh(new THREE.BoxGeometry(WELL_W, H_WELL, 0.12), stairWallMat.clone());
  wallR.position.set(0, H_WELL / 2, WELL_D / 2);
  wallR.name = 'mansion-wing-stair-wall';
  wallR.receiveShadow = true;
  stairs.add(wallR);
  // End walls (bottom hall + upper landing return)
  const wallBot = new THREE.Mesh(new THREE.BoxGeometry(0.12, STOREY_H - 0.05, WELL_D), stairWallMat.clone());
  wallBot.position.set(-WELL_W / 2 + 0.05, (STOREY_H - 0.05) / 2, 0);
  wallBot.name = 'mansion-wing-stair-wall';
  stairs.add(wallBot);
  const wallTop = new THREE.Mesh(new THREE.BoxGeometry(0.12, STOREY_H - 0.2, WELL_D), stairWallMat.clone());
  wallTop.position.set(WELL_W / 2 - 0.05, STOREY_H + (STOREY_H - 0.2) / 2, 0);
  wallTop.name = 'mansion-wing-stair-wall';
  stairs.add(wallTop);
  // Ceiling over the well — no sky
  const stairCeil = new THREE.Mesh(
    new THREE.BoxGeometry(WELL_W + 0.2, 0.1, WELL_D + 0.15),
    mat(PARLOUR_CEILING, 0.85, 0),
  );
  stairCeil.position.set(0, H_WELL + 0.05, 0);
  stairCeil.name = 'mansion-wing-stair-ceiling';
  stairs.add(stairCeil);
  // Landing plate under feet at top of flight
  const topPlate = new THREE.Mesh(
    new THREE.BoxGeometry(1.1, 0.08, WELL_D - 0.2),
    mat(0xe8e2d8, 0.22, 0.05),
  );
  topPlate.position.set(WELL_W / 2 - 0.7, STOREY_H - 0.04, 0);
  topPlate.name = 'mansion-wing-stair-landing-plate';
  stairs.add(topPlate);
  void loadDecorSurface('marble_vein').then((maps) => {
    if (!maps) return;
    applyDecorMaps(
      topPlate.material as THREE.MeshStandardMaterial,
      maps,
      1.1 / SURFACE_METRES.marble_vein,
      (WELL_D - 0.2) / SURFACE_METRES.marble_vein,
    );
  });
  // Bottom hall floor so the foot of the stairs is not void
  const botFloor = new THREE.Mesh(
    new THREE.BoxGeometry(1.4, 0.08, WELL_D - 0.25),
    mat(0xe8e2d8, 0.22, 0.05),
  );
  botFloor.position.set(-WELL_W / 2 + 0.85, 0.04, 0);
  botFloor.name = 'mansion-wing-stair-floor';
  botFloor.receiveShadow = true;
  stairs.add(botFloor);
  void loadDecorSurface('marble_vein').then((maps) => {
    if (!maps) return;
    applyDecorMaps(
      botFloor.material as THREE.MeshStandardMaterial,
      maps,
      1.4 / SURFACE_METRES.marble_vein,
      (WELL_D - 0.25) / SURFACE_METRES.marble_vein,
    );
  });

  const treadMat = mat(0xe8e2d8, 0.22, 0.05);
  void loadDecorSurface('marble_vein').then((maps) => {
    if (!maps) return;
    applyDecorMaps(treadMat, maps, 0.28 / SURFACE_METRES.marble_vein, 1.35 / SURFACE_METRES.marble_vein);
  });
  const steps = 18;
  for (let i = 0; i < steps; i++) {
    const tread = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.08, 1.45), treadMat);
    tread.position.set(-2.4 + i * 0.26, 0.08 + i * (STOREY_H / steps), 0);
    tread.name = 'mansion-wing-tread';
    tread.castShadow = true;
    tread.receiveShadow = true;
    stairs.add(tread);
    const runner = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.018, 0.7),
      mat(0x7c2d12, 0.85, 0.02),
    );
    runner.position.set(-2.4 + i * 0.26, 0.13 + i * (STOREY_H / steps), 0);
    runner.name = 'mansion-wing-runner';
    stairs.add(runner);
  }
  const rail = new THREE.Mesh(
    new THREE.BoxGeometry(4.8, 0.06, 0.06),
    mat(0xb45309, 0.35, 0.7),
  );
  rail.position.set(0, STOREY_H * 0.55, 0.72);
  rail.rotation.z = -Math.atan2(STOREY_H, 4.7);
  rail.name = 'mansion-wing-handrail';
  stairs.add(rail);
  for (let i = 0; i < 14; i++) {
    const bal = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.02, 0.9, 8),
      mat(0xb45309, 0.35, 0.65),
    );
    const t = i / 13;
    bal.position.set(-2.25 + t * 4.5, 0.48 + t * (STOREY_H - 0.95), 0.72);
    stairs.add(bal);
  }
  for (const nx of [-2.55, 2.1] as const) {
    const post = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.06, 1.15, 10),
      mat(0xb45309, 0.35, 0.7),
    );
    post.position.set(nx, nx < 0 ? 0.58 : STOREY_H - 0.35, 0.72);
    stairs.add(post);
  }

  // ≥12 dressed pieces: pendant, 2 art, 2 sconces, plant, sideboard, vase, rug, 2 more art, console lamp feel
  const stairDress: Array<{
    kind: string;
    x: number;
    y: number;
    z: number;
    yaw?: number;
  }> = [
    { kind: 'pendant_lamp', x: -0.3, y: STOREY_H * 0.78, z: 0 },
    { kind: 'crystal_chandelier_ring', x: 0.6, y: STOREY_H * 1.15, z: 0 },
    { kind: 'wall_art', x: -0.4, y: 1.7, z: -WELL_D / 2 + 0.08, yaw: Math.PI },
    { kind: 'wall_art', x: 0.9, y: STOREY_H * 0.55, z: -WELL_D / 2 + 0.08, yaw: Math.PI },
    { kind: 'wall_art', x: -1.2, y: 1.55, z: WELL_D / 2 - 0.08, yaw: 0 },
    { kind: 'wall_sconce', x: -1.8, y: 1.85, z: -WELL_D / 2 + 0.1, yaw: Math.PI },
    { kind: 'wall_sconce', x: 0.4, y: STOREY_H * 0.55, z: WELL_D / 2 - 0.1, yaw: 0 },
    { kind: 'wooden_sideboard', x: -2.15, y: 0, z: -0.35 },
    { kind: 'brass_palm_vase', x: -2.15, y: 0.92, z: -0.35 },
    { kind: 'pachira_aquatica', x: -2.2, y: 0, z: 0.55 },
    { kind: 'parlour_rug', x: -2.0, y: 0, z: 0 },
    { kind: 'antique_vase', x: -2.0, y: 0.95, z: -0.55 },
  ];
  for (const place of stairDress) {
    if (!hasRealFurniture(place.kind)) continue;
    const piece = buildFurniture(place.kind);
    if (!piece) continue;
    const spec = resolveRealSpec(place.kind) ?? REAL_SPECS[place.kind];
    piece.position.set(place.x, place.y, place.z);
    if (place.y === 0 && spec?.wall) piece.position.y = spec.elevation ?? 1.8;
    if (place.yaw != null) piece.rotation.y = place.yaw;
    piece.userData.mansionWing = 'stairs';
    piece.userData.showParlourKind = place.kind;
    piece.traverse((n) => {
      if (!(n as THREE.Mesh).isMesh) return;
      const mats = Array.isArray((n as THREE.Mesh).material)
        ? ((n as THREE.Mesh).material as THREE.Material[])
        : [(n as THREE.Mesh).material as THREE.Material];
      for (const raw of mats) {
        const m = raw as THREE.MeshStandardMaterial;
        if (m && typeof m.metalness === 'number' && m.metalness > 0.35) m.metalness = 0.08;
        if (m && typeof m.envMapIntensity === 'number') m.envMapIntensity = 0.15;
      }
    });
    stripContactDiscs(piece);
    stairs.add(piece);
    if (place.kind === 'wall_sconce') {
      const pool = new THREE.PointLight(0xffe0b0, 0.28, 2.6, 2.0);
      pool.position.set(place.x, place.y, place.z + (place.z < 0 ? 0.25 : -0.25));
      pool.name = 'mansion-wing-stair-sconce';
      stairs.add(pool);
    }
  }

  const stairLight = new THREE.PointLight(0xffe4c4, 0.9, 8, 1.6);
  stairLight.position.set(0.2, STOREY_H * 0.68, 0);
  stairLight.name = 'mansion-wing-stair-light';
  stairs.add(stairLight);
  const stairHemi = new THREE.HemisphereLight(0xfff1de, 0x4a4038, 0.3);
  stairHemi.name = 'mansion-wing-stair-hemi';
  stairHemi.position.set(0, STOREY_H * 0.5, 0);
  stairs.add(stairHemi);
  const stairAmb = new THREE.AmbientLight(0xe8dcc8, 0.26);
  stairAmb.name = 'mansion-wing-stair-ambient';
  stairs.add(stairAmb);
  root.add(stairs);

  // Each room's hundreds of boxes drawn as a few (src/graphics/MergeStatic.ts); what lights up or moves stays apart
  for (const room of root.children) mergeStatic(room, /cove|pane|hdri|sky-dome|tv-led|tv_screen|glow|floor-curtains|fire|coal|flare|bath|water|door|screen|piano|mirror|ceiling|tray/i);
  attachWingHdri(root);
  root.userData.roomCount = MANSION_WING_ROOMS.length;
  return root;
}

export function setMansionWingNight(root: THREE.Object3D, night: boolean): void {
  root.traverse((n) => {
    if (n.name === 'mansion-wing-key' && (n as THREE.PointLight).isLight) {
      const L = n as THREE.PointLight;
      const day = (L.userData.dayIntensity as number) ?? 2.1;
      const nit = (L.userData.nightIntensity as number) ?? 0.5;
      L.intensity = night ? nit : day;
    }
    if ((n as THREE.SpotLight).isSpotLight && n.name === 'mansion-wing-spot') {
      (n as THREE.SpotLight).intensity = night ? 0.22 : 0.55;
    }
    if (n.name === 'mansion-wing-hemi' && (n as THREE.HemisphereLight).isLight) {
      const L = n as THREE.HemisphereLight;
      const day = (L.userData.dayIntensity as number) ?? 0.62;
      const nit = (L.userData.nightIntensity as number) ?? 0.2;
      L.intensity = night ? nit : day;
    }
    if (n.name === 'mansion-wing-ambient' && (n as THREE.AmbientLight).isLight) {
      const L = n as THREE.AmbientLight;
      const day = (L.userData.dayIntensity as number) ?? 0.72;
      const nit = (L.userData.nightIntensity as number) ?? 0.12;
      L.intensity = night ? nit : day;
    }
    if (n.name === 'mansion-wing-sconce-pool' && (n as THREE.PointLight).isLight) {
      const L = n as THREE.PointLight;
      const day = (L.userData.dayIntensity as number) ?? 0.5;
      const nit = (L.userData.nightIntensity as number) ?? 0.65;
      L.intensity = night ? nit : day;
    }
    if (n.name === 'mansion-wing-vanity-light' && (n as THREE.Mesh).isMesh) {
      const m = (n as THREE.Mesh).material as THREE.MeshStandardMaterial;
      if (m?.emissive && m.userData.dayEmissive != null) {
        m.emissiveIntensity = night
          ? (m.userData.nightEmissive as number)
          : (m.userData.dayEmissive as number);
      }
    }
    if (n.name === 'mansion-wing-lamp-pool' && (n as THREE.PointLight).isLight) {
      (n as THREE.PointLight).intensity = night ? 0.8 : 0.65;
    }
    if (n.name === 'mansion-wing-closet-key' && (n as THREE.PointLight).isLight) {
      (n as THREE.PointLight).intensity = night ? 0.55 : 2.0;
    }
    if (n.name === 'mansion-wing-closet-pool' && (n as THREE.PointLight).isLight) {
      (n as THREE.PointLight).intensity = night ? 0.3 : 0.85;
    }
    if (n.name === 'mansion-wing-stair-light' && (n as THREE.PointLight).isLight) {
      (n as THREE.PointLight).intensity = night ? 0.32 : 0.9;
    }
    if (n.name === 'mansion-wing-stair-sconce' && (n as THREE.PointLight).isLight) {
      (n as THREE.PointLight).intensity = night ? 0.18 : 0.28;
    }
    if (n.name === 'mansion-wing-stair-hemi' && (n as THREE.HemisphereLight).isLight) {
      (n as THREE.HemisphereLight).intensity = night ? 0.07 : 0.3;
    }
    if (n.name === 'mansion-wing-stair-ambient' && (n as THREE.AmbientLight).isLight) {
      (n as THREE.AmbientLight).intensity = night ? 0.05 : 0.26;
    }
    if (n.name === 'mansion-wing-cove' && (n as THREE.Mesh).isMesh) {
      const m = (n as THREE.Mesh).material as THREE.MeshStandardMaterial;
      if (m.emissive) m.emissiveIntensity = night ? 0.85 : 0.45;
    }
    if (n.name === 'mansion-wing-hdri-day') n.visible = !night;
    if (n.name === 'mansion-wing-hdri-night') n.visible = night;
  });
}

export function mansionWingRoomIds(): string[] {
  return MANSION_WING_ROOMS.map((r) => r.id);
}

export function mansionWingRoomDef(id: string): WingRoomDef | undefined {
  return MANSION_WING_ROOMS.find((r) => r.id === id);
}
