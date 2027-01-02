import { bareEarth } from '../materials/OpenGround';
import * as THREE from 'three';
import { blockStack, goingUp, heap, rods, siteLook, siteMesh, stick } from '../world/street/real/BuildingWork';
import type { InteractiveObject } from '../world/World';
import type { Obstruction } from '../world/plan/CityPlan';
import { RENDER_LAYERS } from '../interiors/InteriorTypes';
import { AssetMarket } from './AssetMarket';
import { buildingType, footprintAt, type BuildingType } from './BuildingCatalogue';
import { Land, stageOf, STAGE_LABEL, type Plot } from './Land';
import { STATE_NAME, type PlotCity } from './PlotCatalogue';
import { Registry, MY_ID } from './Registry';
import { hoursDone, isFinished, isLet } from './WorldClock';
import type { ConstructionStage, PlotBuilding } from './types';
import { Builder } from '../world/kit/ArchKit';
import { drawCompound, type CompoundDrawing } from './Compound';
import { dressCompound, homesReady, standHouse, whenHomesReady } from './real/RealHomes';

export interface ActiveCompound {
  plotId: string;
  drawing: CompoundDrawing;
  open: boolean;
  progress: number;
  targetProgress: number;
  plot: Plot;
}

/** A bought generator standing in a compound, and the ground it takes so people walk round it */
interface YardGenerator {
  group: THREE.Group;
  solids: Obstruction[];
}

const CONCRETE = 0x9aa0a6;
const BLOCKWORK = 0x8d9299;
const SCAFFOLD = 0x8a6b3a;

const box = (parent: THREE.Object3D, colour: number, w: number, h: number, d: number, x: number, y: number, z: number, opts: { roughness?: number; shadow?: boolean } = {}) => {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color: colour, roughness: opts.roughness ?? 0.85 }));
  mesh.position.set(x, y, z);
  mesh.castShadow = opts.shadow ?? true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
};

/** A board with a few lines of writing on it. */
function board(lines: string[], background: string, ink: string): THREE.Mesh {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 288;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, 512, 288);
  ctx.strokeStyle = ink;
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 496, 272);
  ctx.fillStyle = ink;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const sizes = [54, 40, 34, 30];
  const total = lines.length;
  lines.forEach((line, index) => {
    let size = sizes[Math.min(index, sizes.length - 1)];
    ctx.font = `800 ${size}px system-ui, sans-serif`;
    while (ctx.measureText(line).width > 470 && size > 18) {
      size -= 2;
      ctx.font = `800 ${size}px system-ui, sans-serif`;
    }
    ctx.fillText(line, 256, 144 + (index - (total - 1) / 2) * 62);
  });
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.46), new THREE.MeshBasicMaterial({ map: texture, side: THREE.DoubleSide }));
  return mesh;
}

/** Which way a plot's street is, as a step from the plot's centre. */
export function towardStreet(plot: Plot): { dx: number; dz: number } {
  switch (plot.frontage) {
    case 'north': return { dx: 0, dz: -1 };
    case 'south': return { dx: 0, dz: 1 };
    case 'east': return { dx: 1, dz: 0 };
    default: return { dx: -1, dz: 0 };
  }
}

/** The middle of the edge of a plot that is on its street. */
export function frontOf(plot: Plot): THREE.Vector3 {
  const { rect } = plot;
  const cx = (rect.minX + rect.maxX) / 2;
  const cz = (rect.minZ + rect.maxZ) / 2;
  const { dx, dz } = towardStreet(plot);
  return new THREE.Vector3(cx + dx * ((rect.maxX - rect.minX) / 2), 0, cz + dz * ((rect.maxZ - rect.minZ) / 2));
}

/**
 * One building at one stage of going up. The same function draws every design: what changes
 * between a bungalow and a hotel is only the numbers in the catalogue.
 */
/**
 * A tower, drawn as one merged mesh however tall it is: while the frame goes up, its slabs and
 * columns floor by floor with a tower crane on top; then a glass shaft banded at every floor,
 * mullions up each face, a double-height lobby, and plant and a mast on the roof.
 */

function effectiveHouseBuilding(plot: Plot, type: BuildingType, building: Pick<PlotBuilding, 'x' | 'z' | 'turns' | 'typeId' | 'startedAt' | 'hoursNeeded' | 'builderId'>): Pick<PlotBuilding, 'x' | 'z' | 'turns' | 'typeId' | 'startedAt' | 'hoursNeeded' | 'builderId'> {
  if (type.look !== 'house' && !type.home && type.id !== 'duplex' && type.id !== 'bungalow') {
    return building;
  }
  const facing = towardStreet(plot);
  const alongX = facing.dz !== 0;
  const I = { x: -facing.dx, z: -facing.dz };
  const D = alongX ? plot.rect.maxZ - plot.rect.minZ : plot.rect.maxX - plot.rect.minX;
  const front = frontOf(plot);
  const fp = footprintAt(type, building.x, building.z, building.turns);
  const houseSpanAlongI = alongX ? (fp.maxZ - fp.minZ) : (fp.maxX - fp.minX);
  const localV = (x: number, z: number) => (x - front.x) * I.x + (z - front.z) * I.z;
  const hv0 = Math.min(localV(fp.minX, fp.minZ), localV(fp.maxX, fp.maxZ));
  const minDepth = houseSpanAlongI + 6.0;
  if (hv0 < 8.5 && D >= minDepth) {
    const targetHv0 = Math.min(D - houseSpanAlongI - 1.5, 10.0);
    if (targetHv0 > hv0) {
      const shiftV = targetHv0 - hv0;
      return {
        ...building,
        x: building.x + I.x * shiftV,
        z: building.z + I.z * shiftV,
      };
    }
  }
  return building;
}

function raiseTower(type: BuildingType, cx: number, cz: number, w: number, d: number, stage: ConstructionStage, done: number, facing: { dx: number; dz: number }): THREE.Group {
  const b = new Builder();
  const fh = type.floorHeight;
  b.box(0x9ca3af, w, 0.35, d, cx, 0, cz);
  if (stage === 'foundation') {
    // Piles being driven: a rig over the plot
    for (let i = 0; i < 9; i++) b.cylinder(0x6b7280, 0.25, 1.2, cx - w / 3 + (i % 3) * (w / 3), 0.35, cz - d / 3 + Math.floor(i / 3) * (d / 3));
    b.box(0xf59e0b, 0.5, 9, 0.5, cx + w / 2 - 1, 0.35, cz - d / 2 + 1);
    return b.build(`${type.name} foundation`);
  }
  const framed = stage === 'structure';
  const through = framed ? Math.min(1, Math.max(0, (done - 0.38) / 0.36)) : 1;
  const floorsUp = Math.max(1, Math.ceil(through * type.floors));
  const top = 0.35 + floorsUp * fh;
  if (framed) {
    for (let floor = 1; floor <= floorsUp; floor++) b.box(0xb8b8b0, w, 0.22, d, cx, 0.35 + floor * fh - 0.22, cz);
    for (const sx of [-1, 0, 1]) for (const sz of [-1, 0, 1]) b.box(0xb8b8b0, 0.5, top - 0.35, 0.5, cx + sx * (w / 2 - 0.3), 0.35, cz + sz * (d / 2 - 0.3));
    // The lift core in the middle, ahead of the floors
    b.box(0x9ca3af, 3.2, Math.min(top + fh, 0.35 + type.floors * fh) - 0.35, 3.2, cx, 0.35, cz);
    // The tower crane, its mast beside the frame and its jib over it
    const craneTop = top + 8;
    const mx = cx + w / 2 + 2;
    b.box(0xfacc15, 1, craneTop, 1, mx, 0, cz).box(0xfacc15, 26, 0.8, 0.8, mx - 6, craneTop, cz).box(0x374151, 2, 1.6, 2, mx + 6, craneTop - 1.2, cz).box(0xfacc15, 1.4, 1.6, 1.4, mx, craneTop - 0.8, cz);
    b.box(0x1f2937, 0.06, 6, 0.06, mx - 14, craneTop - 6, cz);
    return b.build(`${type.name} frame`);
  }
  const finished = stage === 'finished';
  const height = type.floors * fh;
  // The glass shaft, banded at every floor
  b.box(finished ? 0x1e3a5f : 0x6b7280, w - 0.2, height, d - 0.2, cx, 0.35, cz);
  for (let floor = 1; floor < type.floors; floor++) b.box(finished ? 0xe5e7eb : 0x9ca3af, w + 0.04, 0.32, d + 0.04, cx, 0.35 + floor * fh - 0.16, cz);
  for (let i = -2; i <= 2; i++) {
    b.box(0xcbd5e1, 0.12, height, d + 0.08, cx + (i * w) / 5, 0.35, cz);
    b.box(0xcbd5e1, w + 0.08, height, 0.12, cx, 0.35, cz + (i * d) / 5);
  }
  // A double-height lobby on the street side, and a canopy over its door
  const fx = facing.dx * (w / 2);
  const fz = facing.dz * (d / 2);
  b.box(0x93c5fd, facing.dz ? w * 0.7 : 0.1, fh * 1.7, facing.dx ? d * 0.7 : 0.1, cx + fx * 1.01, 0.35, cz + fz * 1.01, { glow: finished });
  b.box(0x1f2937, facing.dz ? 4 : 2, 0.2, facing.dx ? 4 : 2, cx + fx + facing.dx, 3.4, cz + fz + facing.dz);
  // The roof: a parapet, plant rooms, and a mast with a light for aircraft
  const roof = 0.35 + height;
  b.box(0x334155, w, 1, d, cx, roof, cz).box(0x475569, w * 0.45, 2.6, d * 0.45, cx, roof + 1, cz);
  b.cylinder(0xd1d5db, 0.15, 10, cx, roof + 3.6, cz).box(0xef4444, 0.5, 0.5, 0.5, cx, roof + 13.6, cz, { glow: true });
  return b.build(type.name, { roughness: finished ? 0.3 : 0.85, metalness: finished ? 0.2 : 0.04 });
}

export function raise(type: BuildingType, building: Pick<PlotBuilding, 'x' | 'z' | 'turns'>, stage: ConstructionStage, facing: { dx: number; dz: number }, done = 1): THREE.Group {
  const group = new THREE.Group();
  const rect = footprintAt(type, building.x, building.z, building.turns);
  const w = rect.maxX - rect.minX;
  const d = rect.maxZ - rect.minZ;
  const cx = building.x;
  const cz = building.z;
  const height = type.floors * type.floorHeight;
  // The face of the building that looks at the street
  const fx = facing.dx * (w / 2);
  const fz = facing.dz * (d / 2);
  const alongX = facing.dz !== 0; // the street face runs along x

  const scaffold = (upTo: number) => {
    const span = alongX ? w : d;
    for (let s = -span / 2; s <= span / 2 + 0.01; s += Math.max(2, span / 4)) {
      const px = cx + fx + facing.dx * 0.7 + (alongX ? s : 0);
      const pz = cz + fz + facing.dz * 0.7 + (alongX ? 0 : s);
      box(group, SCAFFOLD, 0.1, upTo, 0.1, px, upTo / 2, pz);
    }
    for (let level = type.floorHeight; level <= upTo + 0.01; level += type.floorHeight) {
      box(group, 0xc9a66b, alongX ? span : 0.7, 0.06, alongX ? 0.7 : span, cx + fx + facing.dx * 0.7, level, cz + fz + facing.dz * 0.7);
    }
  };

  // Photographed blocks, timber and concrete for whatever is still going up, once they are there
  if (stage !== 'finished' && type.look !== 'tower') {
    const seed = Math.round(Math.abs(cx * 7 + cz * 3));
    const site = siteMesh(`${type.name}, going up`, (g) => {
      const ground = { x: cx, y: 0.06, z: cz, w, d };
      if (stage === 'cleared') {
        g.flat('earth', ground, 0xe0a876);
        heap(g, 'dirtyConcrete', cx - w / 4, cz - d / 4, 1.25, 0.8, 0xe0bd86, seed);
        blockStack(g, cx + w / 4, cz + d / 5, 1.35, 0.9, 4);
        rods(g, cx, cz + d / 3, Math.min(6, w * 0.7), true);
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) stick(g, new THREE.Vector3(cx + (sx * w) / 2, 0, cz + (sz * d) / 2), new THREE.Vector3(cx + (sx * w) / 2, 0.75, cz + (sz * d) / 2), 0.035, 0xb59d78);
        return;
      }
      const through = Math.min(1, Math.max(0, (done - 0.38) / 0.36));
      const poured = stage === 'foundation' ? 0 : stage === 'structure' ? Math.max(1, Math.ceil(through * type.floors)) : type.floors;
      goingUp(g, {
        x0: rect.minX, x1: rect.maxX, z0: rect.minZ, z1: rect.maxZ, base: 0.35, floors: type.floors, floorHeight: type.floorHeight,
        poured, walled: stage === 'exterior' ? type.floors : Math.max(0, poured - 2), face: facing, seed, scaffold: poured > 0, openFront: stage !== 'exterior',
      });
    });
    if (site) {
      group.add(site);
      return group;
    }
  }

  if (stage === 'cleared') {
    box(group, 0x8a6f47, w, 0.06, d, cx, 0.07, cz, { shadow: false });
    // Sand, a stack of blocks and the pegs that mark out the corners
    const sand = new THREE.Mesh(new THREE.ConeGeometry(1.1, 0.9, 10), new THREE.MeshStandardMaterial({ color: 0xd8bf8a, roughness: 1 }));
    sand.position.set(cx - w / 4, 0.5, cz - d / 4);
    group.add(sand);
    box(group, BLOCKWORK, 1.4, 0.8, 0.9, cx + w / 4, 0.45, cz + d / 5);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(group, 0xdc2626, 0.08, 0.7, 0.08, cx + (sx * w) / 2, 0.35, cz + (sz * d) / 2);
    return group;
  }

  if (type.look === 'tower') {
    group.add(raiseTower(type, cx, cz, w, d, stage, done, facing));
    return group;
  }

  // From here on there is a slab
  box(group, CONCRETE, w, 0.35, d, cx, 0.175, cz);
  const columnsX = Math.max(2, Math.round(w / 4) + 1);
  const columnsZ = Math.max(2, Math.round(d / 4) + 1);
  const eachColumn = (visit: (x: number, z: number) => void) => {
    for (let i = 0; i < columnsX; i++) {
      for (let j = 0; j < columnsZ; j++) visit(cx - w / 2 + 0.3 + (i * (w - 0.6)) / (columnsX - 1), cz - d / 2 + 0.3 + (j * (d - 0.6)) / (columnsZ - 1));
    }
  };

  if (stage === 'foundation') {
    eachColumn((x, z) => box(group, 0x7c5a3a, 0.08, 1.3, 0.08, x, 1.0, z));
    return group;
  }

  if (stage === 'structure') {
    // How many storeys of frame are up depends on how far through this stage the work is
    const through = Math.min(1, Math.max(0, (done - 0.38) / 0.36));
    const floorsUp = Math.max(1, Math.ceil(through * type.floors));
    const top = floorsUp * type.floorHeight;
    eachColumn((x, z) => box(group, CONCRETE, 0.34, top, 0.34, x, 0.35 + top / 2, z));
    for (let floor = 1; floor <= floorsUp; floor++) box(group, CONCRETE, w, 0.22, d, cx, 0.35 + floor * type.floorHeight, cz);
    scaffold(top);
    return group;
  }

  // Walls are up. Bare blockwork until it is finished, then paint.
  const finished = stage === 'finished';
  const wall = finished ? type.colour : BLOCKWORK;
  box(group, wall, w - 0.1, height, d - 0.1, cx, 0.35 + height / 2, cz, { roughness: type.look === 'glass' && finished ? 0.25 : 0.85 });

  // Windows on every floor, on the street face and the two sides
  const glass = finished ? (type.look === 'glass' ? 0x1e3a5f : 0x243447) : 0x3f4650;
  for (let floor = 0; floor < type.floors; floor++) {
    const y = 0.35 + floor * type.floorHeight + type.floorHeight * 0.55;
    const shopFloor = floor === 0 && type.look === 'shopfront';
    const count = Math.max(2, Math.round((alongX ? w : d) / 2.6));
    for (let i = 0; i < count; i++) {
      const along = -((alongX ? w : d) / 2) + ((i + 0.5) * (alongX ? w : d)) / count;
      // The middle of the ground floor is the door
      if (floor === 0 && Math.abs(along) < (alongX ? w : d) / count / 2 + 0.01 && count % 2 === 1) continue;
      const ww = shopFloor ? ((alongX ? w : d) / count) * 0.86 : 1.2;
      const wh = shopFloor ? type.floorHeight * 0.62 : type.floorHeight * 0.42;
      box(group, glass, alongX ? ww : 0.08, wh, alongX ? 0.08 : ww, cx + fx + (alongX ? along : 0), y, cz + fz + (alongX ? 0 : along), { roughness: 0.2, shadow: false });
    }
  }
  // The door, on the street face
  box(group, finished ? 0x5b3a1e : 0x4b5563, alongX ? 1.3 : 0.1, 2.2, alongX ? 0.1 : 1.3, cx + fx, 0.35 + 1.1, cz + fz, { shadow: false });
  box(group, CONCRETE, alongX ? 2 : 0.8, 0.18, alongX ? 0.8 : 2, cx + fx + facing.dx * 0.4, 0.09, cz + fz + facing.dz * 0.4, { shadow: false });

  // The roof
  if (type.look === 'house') {
    const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.hypot(w, d) / 2 + 0.3, 1.9, 4), new THREE.MeshStandardMaterial({ color: finished ? 0x8a4b2f : 0x6b7280, roughness: 0.9 }));
    roof.rotation.y = Math.PI / 4;
    roof.scale.set(w / Math.hypot(w, d) * 1.42, 1, d / Math.hypot(w, d) * 1.42);
    roof.position.set(cx, 0.35 + height + 0.95, cz);
    roof.castShadow = true;
    group.add(roof);
  } else {
    box(group, finished ? new THREE.Color(type.colour).multiplyScalar(0.7).getHex() : 0x6b7280, w + 0.2, 0.5, d + 0.2, cx, 0.35 + height + 0.25, cz);
  }

  if (!finished) {
    scaffold(height);
    return group;
  }

  // Finishing touches by the kind of building
  if (type.look === 'shopfront') {
    const awning = box(group, 0xdc2626, alongX ? w * 0.9 : 1.5, 0.1, alongX ? 1.5 : d * 0.9, cx + fx + facing.dx * 0.75, 0.35 + type.floorHeight * 0.86, cz + fz + facing.dz * 0.75);
    awning.name = 'facade_awning';
  }
  if (type.look === 'house' && type.floors > 1) {
    const balcony = box(group, 0xe5e7eb, alongX ? w * 0.5 : 1.1, 0.14, alongX ? 1.1 : d * 0.5, cx + fx + facing.dx * 0.55, 0.35 + type.floorHeight, cz + fz + facing.dz * 0.55);
    balcony.name = 'facade_balcony';
  }
  if (type.look === 'block' || type.look === 'glass') {
    // A canopy over the entrance, held clear of the pavement
    const canopy = box(group, 0x1f2937, alongX ? 3.2 : 1.6, 0.16, alongX ? 1.6 : 3.2, cx + fx + facing.dx * 0.8, 0.35 + 2.9, cz + fz + facing.dz * 0.8);
    canopy.name = 'facade_canopy';
  }
  return group;
}

/**
 * The plots as they are seen in the city: the bare ground and its boundary, the board saying
 * whose it is and whether it is for sale, and whatever is being built or has been built on it.
 * It draws what the registry says and nothing else, and redraws a plot only when that changes.
 */
export class PlotWorld {
  /** Everything, for all cities. Each city's plots are in a group of their own inside it. */
  public readonly group = new THREE.Group();
  /** Every plot's card, whatever city it is in */
  public readonly interactiveList: InteractiveObject[] = [];
  public readonly compounds = new Map<string, ActiveCompound>();
  /** Generators the owner has bought, standing in the compound rather than in the house */
  private readonly yardGenerators = new Map<string, YardGenerator>();
  public onGateChanged?: (plotId: string, open: boolean) => void;
  private readonly cityGroups = new Map<PlotCity, THREE.Group>();
  private readonly cityCards = new Map<PlotCity, InteractiveObject[]>();
  private readonly land = Land.get();
  private readonly market = AssetMarket.get();
  private readonly roots = new Map<string, { root: THREE.Group; drawn: string }>();
  private ghost: THREE.Group | null = null;

  constructor() {
    this.group.name = 'plots';
    // Houses already standing when the photographs come are changed for the real ones where they stand
    whenHomesReady(() => {
      for (const plot of this.land.plots()) this.dress(plot);
    });
    for (const plot of this.land.plots()) {
      let cityGroup = this.cityGroups.get(plot.city);
      if (!cityGroup) {
        cityGroup = new THREE.Group();
        cityGroup.name = `plots of ${plot.city}`;
        cityGroup.visible = plot.city === 'lagos';
        this.group.add(cityGroup);
        this.cityGroups.set(plot.city, cityGroup);
        this.cityCards.set(plot.city, []);
      }
      const root = new THREE.Group();
      root.name = `Plot ${plot.name}`;
      cityGroup.add(root);
      this.roots.set(plot.id, { root, drawn: '' });
      const front = frontOf(plot);
      const { dx, dz } = towardStreet(plot);
      const card: InteractiveObject = {
        mesh: root,
        id: `plot_${plot.id}`,
        name: plot.name,
        category: 'Land',
        description: '',
        // On the verge between the plot and the pavement
        interactionPoint: new THREE.Vector3(front.x + dx * 1.2, 0, front.z + dz * 1.2),
      };
      this.interactiveList.push(card);
      this.cityCards.get(plot.city)!.push(card);
    }
    Registry.get().subscribe(() => this.refresh());
    this.refresh();
  }

  /** The plots of one city, as a group to show and hide and as cards to walk up to. */
  public of(city: PlotCity): { group: THREE.Group | null; cards: InteractiveObject[] } {
    return { group: this.cityGroups.get(city) ?? null, cards: this.cityCards.get(city) ?? [] };
  }

  /** Shows the plots of the city the player is in and hides the rest. */
  public showCity(city: string): void {
    for (const [name, group] of this.cityGroups) group.visible = name === city;
  }

  /** What a plot's board says. Also what its card in the world says. */
  public describe(plot: Plot): string[] {
    const status = this.land.status(plot.id);
    const owner = this.land.ownerOf(plot.id);
    const state = STATE_NAME[plot.city].replace(/^the /, '');
    const who = owner === MY_ID ? 'YOUR LAND' : owner ? `OWNER: ${this.market.nameOf(owner).toUpperCase()}` : `${state.toUpperCase()} LAND`;
    const size = `${Math.round(plot.area)} m² · ${plot.neighbourhood}`;
    const building = this.land.building(plot.id);
    const type = building ? buildingType(building.typeId) : null;
    if (status === 'available') return ['LAND FOR SALE', `₦${plot.statePrice.toLocaleString()}`, size, `${state} Lands Bureau`];
    if (status === 'listed' || status === 'negotiating') return ['FOR SALE BY OWNER', `Asking ₦${(this.land.askingPrice(plot.id) ?? 0).toLocaleString()}`, size, who];
    if (status === 'reserved') return ['SOLD', 'Subject to completion', size, who];
    if (status === 'building' && building && type) return [`${type.name.toUpperCase()} GOING UP`, STAGE_LABEL[stageOf(building)], `${Math.round((hoursDone(building) / building.hoursNeeded) * 100)}% built`, who];
    if (status === 'developed' && type) {
      const tenancy = this.land.tenancy(plot.id);
      if (isLet(tenancy)) return [type.name.toUpperCase(), who, `LET TO ${tenancy.tenantId === MY_ID ? 'YOU' : this.market.nameOf(tenancy.tenantId).toUpperCase()}`, size];
      if (tenancy && !tenancy.ending) return [`${type.name.toUpperCase()} TO LET`, `₦${tenancy.rentPerWeek.toLocaleString()} a week`, size, who];
      return [type.name.toUpperCase(), who, size, 'Not for sale'];
    }
    return ['PRIVATE LAND', 'Not for sale', size, who];
  }

  public refresh(): void {
    for (const plot of this.land.plots()) {
      const entry = this.roots.get(plot.id)!;
      const building = this.land.building(plot.id);
      const lines = this.describe(plot);
      // Work is redrawn when it reaches the next storey, not for every hour
      const progress = building && !isFinished(building) ? Math.floor((hoursDone(building) / building.hoursNeeded) * 12) : -1;
      const signature = JSON.stringify([lines, building?.typeId, building?.x, building?.z, building?.turns, building ? stageOf(building) : null, progress, progress >= 0 && !!siteLook.material]);
      if (signature === entry.drawn) continue;
      entry.drawn = signature;
      this.draw(plot, entry.root, lines, building);
      const card = this.interactiveList.find((item) => item.id === `plot_${plot.id}`);
      if (card) card.description = lines.join(' · ');
    }
  }

  private draw(plot: Plot, root: THREE.Group, lines: string[], building: PlotBuilding | null): void {
    for (const child of [...root.children]) {
      child.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (!mesh.isMesh) return;
        if (!mesh.userData.shared) mesh.geometry.dispose();
        // (the photographs belong to the whole city, and a real house is one shape for everyone's)
        if (mesh.material === siteLook.material || mesh.userData.shared) return;
        const material = mesh.material as THREE.Material & { map?: THREE.Texture | null };
        if (material === bareEarth()) return;
        material.map?.dispose();
        material.dispose();
      });
      root.remove(child);
    }
    const { rect } = plot;
    const w = rect.maxX - rect.minX;
    const d = rect.maxZ - rect.minZ;
    const cx = (rect.minX + rect.maxX) / 2;
    const cz = (rect.minZ + rect.maxZ) / 2;
    const owner = this.land.ownerOf(plot.id);
    const status = this.land.status(plot.id);

    // The ground itself
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(w, d), building && isFinished(building) ? new THREE.MeshStandardMaterial({ color: 0x9a9186, roughness: 1 }) : bareEarth());
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(cx, 0.04, cz);
    ground.receiveShadow = true;
    root.add(ground);

    // Its boundary: a low kerb all the way round, in a colour that says whose it is
    const edge = owner === MY_ID ? 0x16a34a : owner ? 0x64748b : 0xfacc15;
    // (surveyor's marks: gone once a real house stands behind its own wall, see dress)
    const marks = new THREE.Group();
    marks.name = 'plot marks';
    root.add(marks);
    box(marks, edge, w, 0.16, 0.18, cx, 0.08, rect.minZ, { shadow: false });
    box(marks, edge, w, 0.16, 0.18, cx, 0.08, rect.maxZ, { shadow: false });
    box(marks, edge, 0.18, 0.16, d, rect.minX, 0.08, cz, { shadow: false });
    box(marks, edge, 0.18, 0.16, d, rect.maxX, 0.08, cz, { shadow: false });
    for (const sx of [rect.minX, rect.maxX]) for (const sz of [rect.minZ, rect.maxZ]) box(marks, 0xf8fafc, 0.14, 1.0, 0.14, sx, 0.5, sz);

    // The board, at the street edge, facing the street
    const front = frontOf(plot);
    const { dx, dz } = towardStreet(plot);
    const colours: Record<string, [string, string]> = {
      available: ['#fde047', '#1f2937'], listed: ['#fca5a5', '#450a0a'], negotiating: ['#fca5a5', '#450a0a'], reserved: ['#e5e7eb', '#111827'],
      building: ['#fdba74', '#431407'], developed: ['#bbf7d0', '#052e16'], owned: ['#e2e8f0', '#0f172a'],
    };
    const [paper, ink] = colours[status];
    const sign = board(lines, paper, ink);
    // Off to one side of the frontage, so it does not stand in a doorway
    const side = (dz !== 0 ? w : d) / 2 - 1.9;
    const sx = front.x - dx * 0.5 + (dz !== 0 ? side : 0);
    const sz = front.z - dz * 0.5 + (dx !== 0 ? side : 0);
    sign.position.set(sx, 2.0, sz);
    sign.rotation.y = Math.atan2(dx, dz);
    marks.add(sign);
    for (const offset of [-1.1, 1.1]) box(marks, 0x4b5563, 0.1, 2.7, 0.1, sx + (dz !== 0 ? offset : 0), 1.35, sz + (dx !== 0 ? offset : 0));

    if (building) {
      const type = buildingType(building.typeId);
      if (type) {
        const effBuilding = effectiveHouseBuilding(plot, type, building);
        const drawn = raise(type, effBuilding, stageOf(building), { dx, dz }, hoursDone(building) / building.hoursNeeded);
        drawn.name = 'drawn building';
        root.add(drawn);
        // Residential houses get an authentic gated compound with electric fence, sliding gate, driveway & flowers
        if (type.look === 'house' || type.home || type.id === 'duplex' || type.id === 'bungalow') {
          const comp = drawCompound({
            plotName: plot.name,
            subtitle: `${plot.neighbourhood} · ${plot.city.toUpperCase()}`,
            rect: plot.rect,
            front: frontOf(plot),
            facing: towardStreet(plot),
            house: footprintAt(type, effBuilding.x, effBuilding.z, effBuilding.turns),
            seed: plot.id.split('').reduce((acc, c) => acc + c.charCodeAt(0), 0),
          });
          root.add(comp.group);
          this.compounds.set(plot.id, {
            plotId: plot.id,
            drawing: comp,
            open: false,
            progress: 0,
            targetProgress: 0,
            plot,
          });
          const gateCard: InteractiveObject = {
            mesh: comp.leaf,
            id: `gate_${plot.id}`,
            name: `Gate · ${plot.name}`,
            category: 'Residence Gate',
            description: `The grand sliding security gate of ${plot.name}. Walk up or click to open/close.`,
            interactionPoint: new THREE.Vector3(comp.centre.x + dx * 1.5, 0, comp.centre.z + dz * 1.5),
          };
          this.interactiveList.push(gateCard);
          this.cityCards.get(plot.city)?.push(gateCard);
        }
      }
    }
    this.dress(plot);
    root.traverse((child) => child.layers.set(RENDER_LAYERS.STREET));
  }

  /** A finished house there is a real one for: that in place of the drawn one, and its compound in the same photographs */
  private dress(plot: Plot): void {
    const building = this.land.building(plot.id);
    const comp = this.compounds.get(plot.id);
    const type = building && isFinished(building) ? buildingType(building.typeId) : null;
    const root = this.roots.get(plot.id)?.root;
    if (!homesReady() || !building || !type || !comp || !root || root.getObjectByName(`real ${type.id}`)) return;
    const at = effectiveHouseBuilding(plot, type, building);
    const house = standHouse(type.id, footprintAt(type, at.x, at.z, at.turns), towardStreet(plot));
    if (!house) return;
    root.add(house);
    dressCompound(comp.drawing.group, comp.drawing.plants);
    for (const name of ['plot marks', 'drawn building']) {
      const old = root.getObjectByName(name);
      if (old) old.visible = false;
    }
    root.traverse((child) => child.layers.set(RENDER_LAYERS.STREET));
  }

  public tick(delta: number): void {
    for (const comp of this.compounds.values()) {
      if (comp.progress !== comp.targetProgress) {
        const dir = Math.sign(comp.targetProgress - comp.progress);
        comp.progress = Math.max(0, Math.min(1, comp.progress + dir * (delta * 0.9)));
        comp.drawing.leaf.position.copy(comp.drawing.leafShut).addScaledVector(comp.drawing.leafSlide, comp.progress);
        if ((dir > 0 && comp.progress >= 1) || (dir < 0 && comp.progress <= 0)) {
          comp.progress = comp.targetProgress;
          this.onGateChanged?.(comp.plotId, comp.open);
        }
      }
    }
  }

  public toggleGate(plotId: string): boolean {
    const comp = this.compounds.get(plotId);
    if (!comp) return false;
    comp.open = !comp.open;
    comp.targetProgress = comp.open ? 1 : 0;
    this.onGateChanged?.(plotId, comp.open);
    return comp.open;
  }

  public openGate(plotId: string): void {
    const comp = this.compounds.get(plotId);
    if (!comp || comp.open) return;
    comp.open = true;
    comp.targetProgress = 1;
    this.onGateChanged?.(plotId, true);
  }

  public closeGate(plotId: string): void {
    const comp = this.compounds.get(plotId);
    if (!comp || !comp.open) return;
    comp.open = false;
    comp.targetProgress = 0;
    this.onGateChanged?.(plotId, false);
  }

  /**
   * The generators bought for this house, standing in its compound. An empty list takes them away.
   * Each mesh is a new generator model; this owns it from here.
   */
  public setCompoundGenerators(plotId: string, models: THREE.Object3D[]): void {
    const previous = this.yardGenerators.get(plotId);
    previous?.group.removeFromParent();
    this.yardGenerators.delete(plotId);
    const comp = this.compounds.get(plotId);
    const spots = comp?.drawing.generatorSpots ?? [];
    if (!comp || models.length === 0 || spots.length === 0) return;
    const group = new THREE.Group();
    group.name = 'compound generators';
    const solids: Obstruction[] = [];
    models.forEach((model, i) => {
      const spot = spots[Math.min(i, spots.length - 1)];
      const holder = new THREE.Group();
      holder.position.set(spot.x, 0, spot.z);
      holder.rotation.y = spot.yaw;
      const slab = new THREE.Mesh(
        new THREE.BoxGeometry(2.8, 0.08, 1.55),
        new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.9 }),
      );
      slab.position.y = 0.04;
      holder.add(slab, model);
      group.add(holder);
      if (i < spots.length) solids.push({ owner: `Generator at ${comp.plot.name}`, structure: false, height: 1.6, ...spot.rect });
    });
    group.traverse((child) => child.layers.set(RENDER_LAYERS.STREET));
    comp.drawing.group.add(group);
    this.yardGenerators.set(plotId, { group, solids });
  }

  public nearestGate(x: number, z: number, maxDist = 22): { plotId: string; comp: ActiveCompound; dist: number } | null {
    let best: { plotId: string; comp: ActiveCompound; dist: number } | null = null;
    for (const [plotId, comp] of this.compounds) {
      const dist = Math.hypot(comp.drawing.centre.x - x, comp.drawing.centre.z - z);
      if (dist <= maxDist && (!best || dist < best.dist)) {
        best = { plotId, comp, dist };
      }
    }
    return best;
  }

  /** What stands on the plots, for the city plan: every building, finished or not, is a building. */
  public obstructions(city: PlotCity = 'lagos'): Obstruction[] {
    const out: Obstruction[] = [];
    for (const plot of this.land.plots(city)) {
      const building = this.land.building(plot.id);
      const type = building ? buildingType(building.typeId) : null;
      if (!building || !type) continue;
      const effBuilding = effectiveHouseBuilding(plot, type, building);
      out.push({ owner: `${type.name} at ${plot.name}`, structure: true, height: type.floors * type.floorHeight, ...footprintAt(type, effBuilding.x, effBuilding.z, effBuilding.turns) });
      const comp = this.compounds.get(plot.id);
      if (comp) {
        out.push(...comp.drawing.fixed);
        const yard = this.yardGenerators.get(plot.id);
        if (yard) out.push(...yard.solids);
        // Only solid while gate is shut or mostly shut (< 0.7 open)
        if (comp.progress < 0.7) {
          out.push(comp.drawing.leafSolid);
        }
      }
    }
    return out;
  }

  /** Where a design would go, before it is built: green if it may go there, red if not. */
  public showPreview(plot: Plot, type: BuildingType, x: number, z: number, turns: number, allowed: boolean): void {
    this.clearPreview();
    const rect = footprintAt(type, x, z, turns);
    const w = rect.maxX - rect.minX;
    const d = rect.maxZ - rect.minZ;
    const height = type.floors * type.floorHeight;
    const colour = allowed ? 0x22c55e : 0xef4444;
    const ghost = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, height, d), new THREE.MeshBasicMaterial({ color: colour, transparent: true, opacity: 0.32, depthWrite: false }));
    body.position.set(x, height / 2 + 0.1, z);
    ghost.add(body);
    const outline = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(w, height, d)), new THREE.LineBasicMaterial({ color: colour }));
    outline.position.copy(body.position);
    ghost.add(outline);
    const pad = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ color: colour, transparent: true, opacity: 0.55, depthWrite: false }));
    pad.rotation.x = -Math.PI / 2;
    pad.position.set(x, 0.09, z);
    ghost.add(pad);
    // An arrow of sorts: a bar on the side the door will be
    const { dx, dz } = towardStreet(plot);
    const door = new THREE.Mesh(new THREE.BoxGeometry(dz !== 0 ? 1.6 : 0.3, 2.2, dz !== 0 ? 0.3 : 1.6), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    door.position.set(x + dx * (w / 2), 1.2, z + dz * (d / 2));
    ghost.add(door);
    ghost.traverse((child) => child.layers.set(RENDER_LAYERS.STREET));
    (this.cityGroups.get(plot.city) ?? this.group).add(ghost);
    this.ghost = ghost;
  }

  public clearPreview(): void {
    if (!this.ghost) return;
    this.ghost.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.geometry) mesh.geometry.dispose();
      const material = mesh.material as THREE.Material | undefined;
      material?.dispose();
    });
    this.ghost.parent?.remove(this.ghost);
    this.ghost = null;
  }

  public get previewing(): boolean {
    return this.ghost !== null;
  }
}
