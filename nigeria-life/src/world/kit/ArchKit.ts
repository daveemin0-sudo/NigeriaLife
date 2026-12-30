import type { TreeAt } from './Trees';
import type { Body } from '../density/CityFabric';
import * as THREE from 'three';
import { surface } from '../../materials/SurfaceDetail';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Obstruction } from '../plan/CityPlan';
import { shouldSolidify } from '../plan/CollisionSpace';
import { WindowSheet, windowCell, windowMaterial, type WindowKind } from '../../materials/WindowPictures';

/**
 * The building kit: the one way large structures are put together.
 *
 * A landmark is described as parts (walls, slabs, columns, roofs, stands, tanks, containers)
 * added to a `Builder`. The builder bakes each part's colour into its vertices and merges
 * everything into one mesh, so a whole stadium or terminal costs the graphics card one draw
 * call instead of hundreds. Parts that glow (windows at night, floodlights) go into a second
 * mesh. Things that move are kept out and made separately.
 *
 * Because the result is one mesh, it cannot be measured for the city plan the way a hand-built
 * group is. So each part says whether it stands on the ground, and the builder keeps the
 * list of what does: those are the building's footprints, handed to the plan directly.
 *
 * Floor-standing mass is solid by default (see CollisionSpace.shouldSolidify). Pass
 * `{ solid: false }` for rugs, floor markings, open doorways and other walk-over dressing.
 */

const colour = new THREE.Color();

function paint(geometry: THREE.BufferGeometry, hex: number): THREE.BufferGeometry {
  colour.setHex(hex);
  const count = geometry.attributes.position.count;
  const colours = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    colours[i * 3] = colour.r;
    colours[i * 3 + 1] = colour.g;
    colours[i * 3 + 2] = colour.b;
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colours, 3));
  return geometry;
}

export interface PartOptions {
  /** Turn about the vertical axis, radians */
  yaw?: number;
  /** Tilt about the x axis (ramps, sloping stands), radians */
  pitch?: number;
  /** Tilt about the z axis, radians */
  roll?: number;
  /**
   * A body people and cars cannot pass through. Recorded as a footprint for the city plan.
   * Omit to use the default: floor-standing mass is solid; rugs/glow/elevated trim are not.
   */
  solid?: boolean;
  /** Lit from within: stays bright at night */
  glow?: boolean;
  /** A sheet of glass on a wall: panes, mullions and the rooms lit behind them come from a photograph once it is here */
  pane?: boolean;
  /** One room with its light on, drawn on glass: makes way for the photograph's own */
  room?: boolean;
}

export class Builder {
  private solidParts: THREE.BufferGeometry[] = [];
  private glowParts: THREE.BufferGeometry[] = [];
  /** Trees are drawn apart from the rest, so that real ones can take their place */
  private treeParts: THREE.BufferGeometry[] = [];
  private trees: TreeAt[] = [];
  private growing = false;
  /** Glass, and the lit rooms drawn on it; and whole buildings a real one can stand in for (see body) */
  private paneParts: THREE.BufferGeometry[] = [];
  private roomParts: THREE.BufferGeometry[] = [];
  private bodyParts: THREE.BufferGeometry[] | null = null;
  private drawnBodies: THREE.BufferGeometry[] = [];
  private readonly panes = new WindowSheet();
  private panesMade = 0;
  private readonly matrix = new THREE.Matrix4();
  private readonly euler = new THREE.Euler();
  private readonly quaternion = new THREE.Quaternion();
  private readonly one = new THREE.Vector3(1, 1, 1);
  /** What stands on the ground, in the builder's own coordinates */
  public readonly footprints: Array<{ minX: number; maxX: number; minZ: number; maxZ: number; height: number }> = [];

  private originX = 0;
  private originZ = 0;

  /**
   * Says where the drawing's origin is. A place designed in the coordinates of the city it
   * was first built for can then be put down anywhere: its parts are given as drawn, and come
   * out measured from this point.
   */
  public around(x: number, z: number): this {
    this.originX = x;
    this.originZ = z;
    return this;
  }

  private place(geometry: THREE.BufferGeometry, hex: number, x: number, y: number, z: number, options: PartOptions): void {
    // Every part is flattened to the same kind of geometry so they can be merged
    const flat = geometry.index ? geometry.toNonIndexed() : geometry;
    flat.deleteAttribute('uv');
    this.euler.set(options.pitch ?? 0, options.yaw ?? 0, options.roll ?? 0, 'YXZ');
    this.matrix.compose(new THREE.Vector3(x - this.originX, y, z - this.originZ), this.quaternion.setFromEuler(this.euler), this.one);
    flat.applyMatrix4(this.matrix);
    paint(flat, hex);
    (this.growing ? this.treeParts : this.bodyParts ?? (options.room ? this.roomParts : options.pane ? this.paneParts : options.glow ? this.glowParts : this.solidParts)).push(flat);
    if (flat !== geometry) geometry.dispose();
  }

  /** A tree as `draw` draws it, written down so that a real one can stand there instead (world/street/real/RealBlocks) */
  public tree(kind: TreeAt['kind'], x: number, z: number, size: number, draw: () => void): this {
    this.trees.push({ kind, x: x - this.originX, z: z - this.originZ, size });
    this.growing = true;
    draw();
    this.growing = false;
    return this;
  }

  /**
   * A whole building as `draw` draws it, kept apart so that a real one can stand there instead. The real one is
   * put there by whoever sketched it (expressway/Roadside: SKETCH), so nothing is written down here.
   */
  public body(_bodies: Body[], draw: () => void): this {
    this.bodyParts = this.drawnBodies;
    draw();
    this.bodyParts = null;
    return this;
  }

  /** A box, given by its size and the point at the middle of its base. */
  public box(hex: number, width: number, height: number, depth: number, x: number, baseY: number, z: number, options: PartOptions = {}): this {
    this.place(new THREE.BoxGeometry(width, height, depth), hex, x, baseY + height / 2, z, options);
    if (shouldSolidify(height, baseY, options)) {
      const turned = Math.abs(Math.sin(options.yaw ?? 0)) > 0.7;
      const w = turned ? depth : width;
      const d = turned ? width : depth;
      this.footprints.push({ minX: x - w / 2 - this.originX, maxX: x + w / 2 - this.originX, minZ: z - d / 2 - this.originZ, maxZ: z + d / 2 - this.originZ, height });
    }
    return this;
  }

  /** An upright cylinder (a column, a tank, a mast), by its radius and the middle of its base. */
  public cylinder(hex: number, radius: number, height: number, x: number, baseY: number, z: number, options: PartOptions & { topRadius?: number; sides?: number } = {}): this {
    this.place(new THREE.CylinderGeometry(options.topRadius ?? radius, radius, height, options.sides ?? 14), hex, x, baseY + height / 2, z, options);
    if (shouldSolidify(height, baseY, options)) this.footprints.push({ minX: x - radius - this.originX, maxX: x + radius - this.originX, minZ: z - radius - this.originZ, maxZ: z + radius - this.originZ, height });
    return this;
  }

  /** A cone or pyramid (a roof, a spire), by its base radius and the middle of its base. */
  public cone(hex: number, radius: number, height: number, x: number, baseY: number, z: number, sides = 4, options: PartOptions = {}): this {
    this.place(new THREE.ConeGeometry(radius, height, sides), hex, x, baseY + height / 2, z, options);
    return this;
  }

  /** A dome or half-ball. */
  public dome(hex: number, radius: number, x: number, baseY: number, z: number, options: PartOptions = {}): this {
    this.place(new THREE.SphereGeometry(radius, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), hex, x, baseY, z, options);
    return this;
  }

  /**
   * A tube lying on its side along x, its front toward +x: a fuselage, an engine, a tank on a
   * lorry. Given by its middle. The two ends may differ, which makes a nose or a tail cone.
   */
  public tube(hex: number, radiusBack: number, radiusFront: number, length: number, x: number, y: number, z: number, options: PartOptions & { sides?: number } = {}): this {
    const tube = new THREE.CylinderGeometry(radiusFront, radiusBack, length, options.sides ?? 16);
    tube.rotateZ(-Math.PI / 2);
    this.place(tube, hex, x, y, z, options);
    return this;
  }

  /** Any shape, given by its own middle: an extruded profile, a curved panel, a half-cylinder */
  public shape(hex: number, geometry: THREE.BufferGeometry, x: number, y: number, z: number, options: PartOptions = {}): this {
    this.place(geometry, hex, x, y, z, options);
    return this;
  }

  /** A flat ring painted on the ground: a centre circle, a helipad mark. */
  public ring(hex: number, inner: number, outer: number, x: number, y: number, z: number): this {
    const ring = new THREE.RingGeometry(inner, outer, 40);
    ring.rotateX(-Math.PI / 2);
    this.place(ring, hex, x, y, z, {});
    return this;
  }

  /** A flat sheet on the ground: tarmac, paint, grass, water. Never solid. */
  public ground(hex: number, width: number, depth: number, x: number, y: number, z: number, options: PartOptions = {}): this {
    const sheet = new THREE.PlaneGeometry(width, depth);
    sheet.rotateX(-Math.PI / 2);
    this.place(sheet, hex, x, y, z, options);
    return this;
  }

  /**
   * One window (or shutter, shop display, glass door) on a wall: a picture from the city's sheet, by its
   * size, the middle of its foot and the way it looks (0 toward +z, π/2 toward +x). Lit or dark by itself
   * at night. `out` is how far it stands off the wall it is on.
   */
  public picture(kind: WindowKind, width: number, height: number, x: number, baseY: number, z: number, facing: number, out = 0.05, tint = 0xffffff): this {
    this.euler.set(0, facing, 0);
    this.matrix.compose(
      new THREE.Vector3(x - this.originX + Math.sin(facing) * out, baseY + height / 2, z - this.originZ + Math.cos(facing) * out),
      this.quaternion.setFromEuler(this.euler),
      this.one
    );
    this.panes.pane(this.matrix, width, height, windowCell(kind, this.panesMade++), tint);
    return this;
  }

  /**
   * A wall of windows on one face of a building: `columns` by `rows` panes set just proud of
   * the wall. `facing` is the way the wall looks: 0 toward +z, π/2 toward +x, and so on.
   */
  public windows(columns: number, rows: number, wallWidth: number, baseY: number, wallHeight: number, x: number, z: number, facing: number, kind: WindowKind = 'office'): this {
    // Curtain wall has only its mullions between panes; other walls have wall between their windows
    const paneW = (wallWidth / columns) * (kind === 'glass' ? 0.94 : 0.62);
    const paneH = (wallHeight / rows) * (kind === 'glass' ? 0.9 : 0.56);
    const alongX = Math.abs(Math.cos(facing)) > 0.5; // the wall runs along x when it faces ±z
    for (let c = 0; c < columns; c++) {
      for (let r = 0; r < rows; r++) {
        const along = -wallWidth / 2 + ((c + 0.5) * wallWidth) / columns;
        const y = baseY + ((r + 0.5) * wallHeight) / rows - paneH / 2;
        this.picture(kind, paneW, paneH, x + (alongX ? along : 0), y, z + (alongX ? 0 : along), facing);
      }
    }
    return this;
  }

  /**
   * Says a block of ground is taken, without drawing anything: for a body made of many small
   * parts (a stand of stepped tiers, a stack of containers) that is one thing to walk round.
   */
  public occupy(minX: number, maxX: number, minZ: number, maxZ: number, height: number): this {
    this.footprints.push({ minX: minX - this.originX, maxX: maxX - this.originX, minZ: minZ - this.originZ, maxZ: maxZ - this.originZ, height });
    return this;
  }

  /** Finishes the building: one mesh for everything, and one for what glows if anything does. */
  public build(name: string, finish: { roughness?: number; metalness?: number; scattered?: boolean; kept?: boolean } = {}): THREE.Group {
    const group = new THREE.Group();
    group.name = name;
    if (this.solidParts.length > 0) {
      const look = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: finish.roughness ?? 0.85, metalness: finish.metalness ?? 0.04 });
      // The grain of real ground, grass and plaster (not on what is polished: an aircraft, a glass case)
      const mesh = new THREE.Mesh(mergeGeometries(this.solidParts), look.roughness >= 0.5 ? surface(look) : look);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      // Measured for the city plan through its footprints, not through this one big mesh
      mesh.userData.surface = true;
      if (finish.kept) mesh.userData.kept = true;
      group.add(mesh);
      for (const part of this.solidParts) part.dispose();
    }
    const extra = (parts: THREE.BufferGeometry[], called: string, look: THREE.Material) => {
      if (!parts.length) return;
      const mesh = new THREE.Mesh(mergeGeometries(parts), look);
      mesh.name = called;
      mesh.receiveShadow = true;
      mesh.userData.surface = true;
      group.add(mesh);
      for (const part of parts) part.dispose();
    };
    extra(this.paneParts, 'panes', new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.25, metalness: 0.3 }));
    extra(this.roomParts, 'lit rooms', new THREE.MeshBasicMaterial({ vertexColors: true }));
    extra(this.drawnBodies, 'drawn bodies', new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0.04 }));
    this.paneParts = [];
    this.roomParts = [];
    this.drawnBodies = [];
    if (this.glowParts.length > 0) {
      const mesh = new THREE.Mesh(mergeGeometries(this.glowParts), new THREE.MeshBasicMaterial({ vertexColors: true }));
      mesh.userData.surface = true;
      group.add(mesh);
      for (const part of this.glowParts) part.dispose();
    }
    if (this.treeParts.length > 0) {
      const mesh = new THREE.Mesh(mergeGeometries(this.treeParts), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0.04 }));
      mesh.name = 'drawn trees';
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.userData.surface = true;
      mesh.userData.trees = this.trees;
      group.add(mesh);
      for (const part of this.treeParts) part.dispose();
    }
    const panes = this.panes.build();
    if (panes) {
      const mesh = new THREE.Mesh(panes, windowMaterial());
      mesh.name = `${name} windows`;
      mesh.userData.surface = true;
      group.add(mesh);
    }
    this.solidParts = [];
    this.glowParts = [];
    this.treeParts = [];
    this.trees = [];
    // Many small things far apart, drawn as one: the box round them all is not a thing in the way (see CityFabric)
    if (finish.scattered) for (const child of group.children) child.userData.scattered = true;
    return group;
  }

  /**
   * Finishes a room's furniture, in pieces the room's cutaway can deal with one at a time: what
   * stands low is one mesh, each tall thing (a partition, a fridge, a shelf) is its own, what hangs
   * on an outer wall goes with that wall, and what is overhead is kept apart ('room_overhead':
   * only shown to an eye below it). Merged into one, anything tall in front of the player made
   * every chair and table in the room see-through.
   */
  public buildRoom(name: string, width: number, length: number, finish: { roughness?: number; metalness?: number } = {}): THREE.Group[] {
    const boxOf = (part: THREE.BufferGeometry) => {
      part.computeBoundingBox();
      return part.boundingBox!;
    };
    const sets = new Map<string, { solid: THREE.BufferGeometry[]; glow: THREE.BufferGeometry[] }>();
    const into = (key: string, part: THREE.BufferGeometry, glow: boolean) => {
      let set = sets.get(key);
      if (!set) sets.set(key, (set = { solid: [], glow: [] }));
      (glow ? set.glow : set.solid).push(part);
    };
    const tall: Array<{ part: THREE.BufferGeometry; glow: boolean; box: THREE.Box3; at: number }> = [];
    const all = [...this.solidParts.map((part) => ({ part, glow: false })), ...this.glowParts.map((part) => ({ part, glow: true }))];
    for (const { part, glow } of all) {
      const box = boxOf(part);
      const cx = (box.min.x + box.max.x) / 2;
      const cz = (box.min.z + box.max.z) / 2;
      const wall = Math.abs(cx - width / 2) < 0.7 ? 'right' : Math.abs(cx + width / 2) < 0.7 ? 'left' : Math.abs(cz + length / 2) < 0.95 ? 'back' : Math.abs(cz - length / 2) < 0.7 ? 'front' : '';
      if (box.max.y < 1.4) into('low', part, glow);
      else if (wall && box.min.y > 0.9 && box.max.x - box.min.x < width - 2) into(`wall ${wall}`, part, glow);
      else if (box.min.y >= 2.7) into('overhead', part, glow);
      else tall.push({ part, glow, box, at: tall.length });
    }
    // Tall parts that touch are one thing (a fridge and its glass door); low parts resting on it stay put
    const root = (i: number): number => (tall[i].at === i ? i : (tall[i].at = root(tall[i].at)));
    for (let i = 0; i < tall.length; i++) {
      const grown = tall[i].box.clone().expandByScalar(0.06);
      for (let j = 0; j < i; j++) if (grown.intersectsBox(tall[j].box)) tall[root(j)].at = root(i);
    }
    tall.forEach((t, i) => into(`tall ${root(i)}`, t.part, t.glow));

    const out: THREE.Group[] = [];
    for (const [key, set] of sets) {
      this.solidParts = set.solid;
      this.glowParts = set.glow;
      const group = this.build(key === 'overhead' ? 'room_overhead' : `${name} ${key}`, finish);
      out.push(group);
    }
    return out;
  }

  /** The footprints as the city plan wants them, moved to where the building stands. */
  public obstructions(owner: string, atX: number, atZ: number): Obstruction[] {
    return this.footprints.map((part) => ({
      owner,
      // A wall counts as a building; a bollard or a low kerb is street furniture
      structure: part.height >= 2.4 && Math.min(part.maxX - part.minX, part.maxZ - part.minZ) >= 0.9,
      height: part.height,
      minX: part.minX + atX, maxX: part.maxX + atX, minZ: part.minZ + atZ, maxZ: part.maxZ + atZ,
    }));
  }
}

/** A board with writing on it, for names over doors and signs at gates. It reads from the front only: put something behind it. */
export function signBoard(lines: string[], width: number, height: number, background = '#0f172a', ink = '#f8fafc'): THREE.Mesh {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = Math.max(64, Math.round((1024 * height) / width));
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = ink;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  lines.forEach((line, index) => {
    let size = Math.round((canvas.height / lines.length) * (index === 0 ? 0.62 : 0.44));
    ctx.font = `800 ${size}px system-ui, sans-serif`;
    while (ctx.measureText(line).width > canvas.width - 40 && size > 14) {
      size -= 2;
      ctx.font = `800 ${size}px system-ui, sans-serif`;
    }
    ctx.fillText(line, canvas.width / 2, ((index + 0.5) * canvas.height) / lines.length);
  });
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshBasicMaterial({ map: texture }));
  mesh.userData.surface = true;
  // (its picture is its own: see `dropBoards`)
  mesh.userData.board = true;
  return mesh;
}

/** Frees the pictures of the boards in `root`, which is put away for good */
export function dropBoards(root: THREE.Object3D): void {
  root.traverse((o) => {
    if (!o.userData.board) return;
    const look = (o as THREE.Mesh).material as THREE.MeshBasicMaterial;
    look.map?.dispose();
    look.dispose();
  });
}
