import * as THREE from 'three';
import { RigRegistry } from '../graphics/people/RigRegistry';

/** How see-through something standing in the way becomes (0 = gone, 1 = solid) */
const SEE_THROUGH = 0.2;
/** How tall a cut-away outer wall is left */
const CUT_WALL_HEIGHT = 1.2;
/** In dollhouse (high aerial) overview, leave only a stub so room divisions stay clear */
const DOLLHOUSE_WALL_HEIGHT = 0.75;
/** Only things at least this tall can hide a standing person */
const MIN_BLOCKER_HEIGHT = 1.4;
/** Seconds between checks of what stands in the way */
const CHECK_EVERY = 0.08;
/** Something that was in the way stays see-through this long after it stops being, so it does not flicker */
const LINGER = 0.3;
/** Each piece's box is measured this much larger than it is, so a thing that moves a little between measurements is still caught */
const BOX_MARGIN = 0.25;
/** Milliseconds between measurements of where each piece stands (real furniture arrives and settles a moment late) */
const MEASURE_EVERY = 1500;

/** Anything that reaches this high is in the way of an eye standing behind the player; a desk or a bench is looked over, a shelf is not */
const EYE_CLEARS = 1.7;
/** The squares of floor that what is tall is kept by (metres) */
const TALL_CELL = 0.25;
/** Milliseconds after coming in that what is tall is looked for again: real furniture arrives late */
const LATE = 3000;

type Materials = THREE.Material | THREE.Material[];

/** One piece of furniture or structure in a room, faded as a whole. */
interface Piece {
  root: THREE.Object3D;
  meshes: THREE.Mesh[];
  /** 1 = solid, 0 = invisible; eased toward `target` */
  fade: number;
  target: number;
  linger: number;
  swapped: boolean;
  solid: Map<THREE.Mesh, Materials>;
  clear: Map<THREE.Material, THREE.Material>;
  /** Hung on an outer wall or standing against it: goes when that wall is cut away */
  wall: Wall | null;
  /** Hung on the wall with nothing under it (a window, a banner): disappears with the wall instead of fading */
  mounted: boolean;
  /** Where it stands in the world, a little larger, measured now and then (see boxesMeasuredAt) */
  box: THREE.Box3;
}

interface Wall {
  mesh: THREE.Object3D;
  axis: 'x' | 'z';
  /** Which side of the room it is on: -1 or 1 along its axis */
  side: number;
  /** 0 = full height, 1 = cut away; eased toward `want` */
  cut: number;
  want: number;
}

/**
 * Keeps the player in view inside a room. Outer walls between the camera and the room are
 * lowered, and anything else tall that comes between the camera and the player (a partition,
 * a shelf, a hanging light) turns see-through. Both ease in and out, hold for a moment before
 * coming back, and nothing but what is actually in the way is touched.
 */
export class RoomCutaway {
  private room: THREE.Object3D | null = null;
  private origin = new THREE.Vector3();
  private size = { width: 0, length: 0, height: 0 };
  private pieces: Piece[] = [];
  private targets: THREE.Mesh[] = [];
  private owner = new Map<THREE.Object3D, Piece>();
  private walls: Wall[] = [];
  /** Ceiling tiles and the lamps on them: shown only to an eye that is under them */
  private overhead: THREE.Object3D | null = null;
  /**
   * What hangs from the ceiling (a ceiling fan, a chandelier, a pendant lamp): seen from above the walls there
   * is no ceiling to hang it from (it is drawn one-sided, facing down), so it would float over the room. Shown,
   * like the ceiling, only to an eye under it. Found again now and then: real furniture arrives a moment late.
   */
  private hangers: THREE.Object3D[] = [];
  private hangersFoundAt = -1;
  private static readonly HANGS = /^real:(ceiling_fan|crystal_chandelier|chandelier|pendant_lamp|lantern_chandelier|crystal_chandelier_ring)/;
  private sinceCheck = CHECK_EVERY;
  /** True when the camera is high enough that the whole plan should read as a cutaway dollhouse */
  private dollhouse = false;
  private readonly raycaster = new THREE.Raycaster();
  private readonly from = new THREE.Vector3();
  private readonly to = new THREE.Vector3();
  private readonly direction = new THREE.Vector3();
  /** The meshes worth a close look this check: those of the pieces whose box the line of sight crosses */
  private readonly near: THREE.Mesh[] = [];
  private readonly crossing = new THREE.Vector3();
  private boxesMeasuredAt = -1;
  /** The squares of floor with something tall on them; null in a home, whose floor map speaks for its walls */
  private tall: Set<number> | null = null;
  private tallAgainAt = Infinity;

  /** Is there something here that would stand before an eye at head height? Null where that is not kept. */
  public tallAt(worldX: number, worldZ: number): boolean | null {
    if (!this.tall) return null;
    return this.tall.has(Math.floor((worldX - this.origin.x) / TALL_CELL) * 4096 + Math.floor((worldZ - this.origin.z) / TALL_CELL));
  }

  /** Marks the floor under every shelf, curtain, screen and inner wall, by the edges of their triangles */
  private markTall(): void {
    const room = this.room;
    if (!room) return;
    const tall = (this.tall = new Set<number>());
    const [hw, hl] = [this.size.width / 2 - 0.45, this.size.length / 2 - 0.45];
    const mark = (x: number, z: number) => {
      if (Math.abs(x) > hw || Math.abs(z) > hl) return;
      for (const dx of [-0.15, 0.15]) for (const dz of [-0.15, 0.15]) tall.add(Math.floor((x + dx) / TALL_CELL) * 4096 + Math.floor((z + dz) / TALL_CELL));
    };
    const box = new THREE.Box3(), p = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    const look = (o: THREE.Object3D) => {
      // (people move about, and what is overhead or an outer wall is not in the way)
      if (!o.visible || o === this.overhead || /^(shell_wall_|interior_floor|inside view|interior_npc_|interior_ground_plot)/.test(o.name) || RigRegistry.entryOfGroup(o)) return;
      for (const child of o.children) look(child);
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh || (mesh as THREE.SkinnedMesh).isSkinnedMesh || (mesh as unknown as THREE.InstancedMesh).isInstancedMesh) return;
      const mat = mesh.material as THREE.Material;
      if (!Array.isArray(mat) && (!mat.visible || (mat.transparent && mat.opacity === 0))) return;
      const geo = mesh.geometry, at = geo?.getAttribute('position');
      if (!at) return;
      if (!geo.boundingBox) geo.computeBoundingBox();
      box.copy(geo.boundingBox!).applyMatrix4(mesh.matrixWorld);
      if (box.max.y - this.origin.y < EYE_CLEARS || box.min.y - this.origin.y > 2.2) return;
      const count = geo.index ? geo.index.count : at.count;
      for (let i = 0; i + 2 < count; i += 3) {
        for (let k = 0; k < 3; k++) p[k].fromBufferAttribute(at, geo.index ? geo.index.getX(i + k) : i + k).applyMatrix4(mesh.matrixWorld).sub(this.origin);
        const [top, foot] = [Math.max(p[0].y, p[1].y, p[2].y), Math.min(p[0].y, p[1].y, p[2].y)];
        if (top < EYE_CLEARS || foot > 2.2) continue;
        for (let k = 0; k < 3; k++) {
          const [a, b] = [p[k], p[(k + 1) % 3]], n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.2);
          for (let s = 0; s <= n; s++) mark(a.x + ((b.x - a.x) * s) / (n || 1), a.z + ((b.z - a.z) * s) / (n || 1));
        }
      }
    };
    look(room);
  }

  /** Begin looking after a room. Call when the player has been placed in it. */
  public attach(room: THREE.Object3D, origin: THREE.Vector3, home = false): void {
    this.detach();
    const shell = room.getObjectByName('interior_room_shell');
    const size = shell?.userData.size as { width: number; length: number; height: number } | undefined;
    if (!shell || !size) return;

    this.room = room;
    this.origin.copy(origin);
    this.size = size;
    room.updateWorldMatrix(true, true);

    const wall = (name: string, axis: 'x' | 'z', side: number) => {
      const mesh = shell.getObjectByName(name);
      if (mesh) this.walls.push({ mesh, axis, side, cut: 0, want: 0 });
    };
    wall('shell_wall_back', 'z', -1);
    wall('shell_wall_left', 'x', -1);
    wall('shell_wall_right', 'x', 1);

    this.overhead = room.getObjectByName('room_overhead') ?? null;

    const box = new THREE.Box3();
    const center = new THREE.Vector3();
    // The floor upstairs in a two-storey home: its walls and furniture faded one by one, like those downstairs
    const roots: THREE.Object3D[] = [];
    for (const root of room.children) {
      if (root.name === 'interior_upper_storey') roots.push(...root.children);
      else roots.push(root);
    }
    for (const root of roots) {
      if (root === shell || root === this.overhead || root.name === 'interior_ground_plot' || root.name === 'lit_room' || root.name.startsWith('interior_npc_') || root.name.startsWith('upper_wall_')) continue;
      // People are never cut away (faded, a person showed as a head over a pair of legs): staff, guests, anyone
      let person = false;
      root.traverse((child) => { if ((child as THREE.SkinnedMesh).isSkinnedMesh || RigRegistry.entryOfGroup(child)) person = true; });
      if (person) continue;
      // Measured from its own floor
      const base = root.parent && root.parent !== room ? root.parent.position.y : 0;
      const meshes: THREE.Mesh[] = [];
      root.traverse((child) => {
        const mesh = child as THREE.Mesh;
        if (mesh.isMesh && mesh.geometry) meshes.push(mesh);
      });
      if (meshes.length === 0) continue;
      box.setFromObject(root);
      if (box.isEmpty() || box.max.y - origin.y - base < MIN_BLOCKER_HEIGHT) continue;

      box.getCenter(center);
      const piece: Piece = {
        root, meshes, fade: 1, target: 1, linger: 0, swapped: false,
        solid: new Map(), clear: new Map(),
        // (a room's door in the corridor, the lift: what the player came to use stays to be seen)
        wall: /^(room door|lift)/.test(root.name) ? null : this.wallBeside(center.x - origin.x, center.z - origin.z),
        mounted: box.min.y - origin.y - base > 0.9,
        box: box.clone().expandByScalar(BOX_MARGIN),
      };
      this.pieces.push(piece);
      for (const mesh of meshes) {
        this.targets.push(mesh);
        this.owner.set(mesh, piece);
      }
    }
    this.sinceCheck = CHECK_EVERY;
    if (!home) {
      this.markTall();
      this.tallAgainAt = performance.now() + LATE;
    }
  }

  /** Shown, and everything it is in shown too */
  private shown(object: THREE.Object3D): boolean {
    for (let o: THREE.Object3D | null = object; o && o !== this.room; o = o.parent) if (!o.visible) return false;
    return true;
  }

  /** The outer wall this spot is hard up against, if any. */
  private wallBeside(x: number, z: number): Wall | null {
    for (const wall of this.walls) {
      const half = (wall.axis === 'x' ? this.size.width : this.size.length) / 2;
      const along = wall.axis === 'x' ? x : z;
      if (Math.abs(along - wall.side * half) < 0.7) return wall;
    }
    return null;
  }

  /** Stop looking after the room and put everything back exactly as it was. */
  public detach(): void {
    for (const piece of this.pieces) {
      this.restore(piece);
      piece.root.visible = true;
      for (const material of piece.clear.values()) material.dispose();
    }
    for (const wall of this.walls) this.applyWall(wall, 0);
    if (this.overhead) this.overhead.visible = true;
    this.overhead = null;
    for (const h of this.hangers) h.visible = true;
    this.hangers = [];
    this.hangersFoundAt = -1;
    this.boxesMeasuredAt = -1;
    this.room = null;
    this.tall = null;
    this.tallAgainAt = Infinity;
    this.pieces = [];
    this.targets = [];
    this.owner.clear();
    this.walls = [];
  }

  /**
   * Call every frame while inside. `snap` jumps straight to the right state, for the first
   * frame in a room, when nobody should see things fading into place.
   */
  public update(delta: number, camera: THREE.Camera, player: THREE.Vector3, snap = false): void {
    if (!this.room) return;

    // Outer walls: cut the ones the camera is looking over. A wall that has been cut stays cut
    // until the camera is well clear of it, so turning the view slowly cannot make it flicker.
    // High aerial / isometric dollhouse: cut the outer walls so the full multi-room plan is inspectable.
    const camY = camera.position.y - this.origin.y;
    this.dollhouse = camY > this.size.height + 5.5;
    const overhead = (camera.position.y - player.y) / Math.max(0.01, camera.position.distanceTo(player)) > 0.93;
    if (this.overhead) this.overhead.visible = camY < 2.6;
    const now = performance.now();
    if (now - this.boxesMeasuredAt > MEASURE_EVERY) {
      this.boxesMeasuredAt = now;
      for (const piece of this.pieces) piece.box.setFromObject(piece.root).expandByScalar(BOX_MARGIN);
    }
    if (now > this.tallAgainAt) {
      this.tallAgainAt = Infinity;
      this.markTall();
    }
    if (now - this.hangersFoundAt > 1500) {
      this.hangersFoundAt = now;
      const found: THREE.Object3D[] = [];
      this.room.traverse((o) => {
        if (RoomCutaway.HANGS.test(o.name)) found.push(o);
      });
      for (const h of this.hangers) if (!found.includes(h)) h.visible = true;
      this.hangers = found;
    }
    for (const h of this.hangers) h.visible = camY < 2.6;
    const dx = camera.position.x - this.origin.x;
    const dz = camera.position.z - this.origin.z;
    for (const wall of this.walls) {
      const half = (wall.axis === 'x' ? this.size.width : this.size.length) / 2;
      const beyond = (wall.axis === 'x' ? dx : dz) * wall.side;
      if (this.dollhouse) {
        // Looking straight down on the plan, all of them. Otherwise not the wall on the far side: it hides
        // nothing, and has the boards and the signs on it
        if (overhead) wall.want = 1;
        else if (beyond > half * 0.3) wall.want = 1;
        else if (beyond < half * 0.12) wall.want = 0;
        continue;
      }
      // An eye in the room itself sees walls on every side, as anybody does
      if (camY < 2.9) { wall.want = beyond > half ? 1 : 0; continue; }
      if (beyond > half - 2) wall.want = 1;
      else if (beyond < half - 3.5) wall.want = 0;
    }

    // What stands between the camera and the player
    this.sinceCheck += delta;
    if (snap || this.sinceCheck >= CHECK_EVERY) {
      this.sinceCheck = 0;
      for (const piece of this.pieces) piece.target = 1;
      this.from.copy(camera.position);
      for (const height of [1.55, 0.95]) {
        this.to.set(player.x, player.y + height, player.z);
        this.direction.subVectors(this.to, this.from);
        const distance = this.direction.length();
        if (distance < 0.5) continue;
        this.raycaster.set(this.from, this.direction.divideScalar(distance));
        this.raycaster.near = 0;
        this.raycaster.far = distance - 0.35;
        this.raycaster.layers.enableAll();
        // Only the pieces whose box the line crosses are looked at closely, mesh by mesh: a home holds
        // hundreds of meshes, and testing every one of them was most of a slow phone's frame indoors
        const near = this.near;
        near.length = 0;
        const ray = this.raycaster.ray;
        for (const piece of this.pieces) {
          if (!piece.root.visible) continue;
          const at = ray.intersectBox(piece.box, this.crossing);
          if (at === null || at.distanceTo(this.from) > this.raycaster.far) continue;
          for (const mesh of piece.meshes) near.push(mesh);
        }
        if (near.length === 0) continue;
        for (const hit of this.raycaster.intersectObjects(near, false)) {
          const piece = this.owner.get(hit.object);
          // Not what is not shown: the floor upstairs while the player is downstairs, furniture put away
          if (piece && piece.root.visible && this.shown(hit.object)) {
            piece.target = SEE_THROUGH;
            piece.linger = LINGER;
          }
        }
      }
    }

    const ease = snap ? 1 : 1 - Math.exp(-delta * 9);
    for (const wall of this.walls) {
      wall.cut += (wall.want - wall.cut) * ease;
      if (Math.abs(wall.want - wall.cut) < 0.004) wall.cut = wall.want;
      this.applyWall(wall, wall.cut);
    }

    for (const piece of this.pieces) {
      let target = piece.target;
      if (target === 1 && piece.linger > 0) {
        piece.linger -= delta;
        target = SEE_THROUGH;
      }
      // Whatever is fixed to a wall that has been cut away goes with it
      if (piece.wall && piece.wall.want === 1) target = piece.mounted ? 0 : Math.min(target, SEE_THROUGH);

      if (piece.fade === target) continue;
      piece.fade += (target - piece.fade) * ease;
      if (Math.abs(target - piece.fade) < 0.01) piece.fade = target;
      this.applyFade(piece);
    }
  }

  private applyWall(wall: Wall, cut: number): void {
    const stub = this.dollhouse ? DOLLHOUSE_WALL_HEIGHT : CUT_WALL_HEIGHT;
    const height = THREE.MathUtils.lerp(this.size.height, stub, cut);
    wall.mesh.scale.y = height / this.size.height;
    wall.mesh.position.y = height / 2;
  }

  private applyFade(piece: Piece): void {
    if (piece.fade >= 0.995) {
      this.restore(piece);
      piece.root.visible = true;
      return;
    }
    piece.root.visible = piece.fade > 0.03;
    if (!piece.root.visible) return;

    if (!piece.swapped) {
      piece.swapped = true;
      for (const mesh of piece.meshes) {
        piece.solid.set(mesh, mesh.material);
        mesh.material = Array.isArray(mesh.material)
          ? mesh.material.map((material) => this.clearVersion(piece, material))
          : this.clearVersion(piece, mesh.material);
      }
    }
    for (const [solid, clear] of piece.clear) {
      clear.opacity = solid.opacity * piece.fade;
    }
  }

  /** A see-through copy of a material, made once per piece: the room's materials are shared and must not change. */
  private clearVersion(piece: Piece, solid: THREE.Material): THREE.Material {
    let clear = piece.clear.get(solid);
    if (!clear) {
      clear = solid.clone();
      clear.transparent = true;
      clear.depthWrite = false;
      piece.clear.set(solid, clear);
    }
    return clear;
  }

  private restore(piece: Piece): void {
    if (!piece.swapped) return;
    piece.swapped = false;
    for (const [mesh, material] of piece.solid) mesh.material = material;
    piece.solid.clear();
  }

  /** For tests and debugging: what is cut away or see-through right now. */
  public state(): { cutWalls: string[]; seeThrough: string[]; hidden: string[] } {
    return {
      cutWalls: this.walls.filter((wall) => wall.cut > 0.5).map((wall) => wall.mesh.name),
      seeThrough: this.pieces.filter((piece) => piece.fade < 0.6 && piece.root.visible).map((piece) => piece.root.name || piece.root.type),
      hidden: this.pieces.filter((piece) => !piece.root.visible).map((piece) => piece.root.name || piece.root.type),
    };
  }

  /** Every piece is solid and every wall is at its full height or fully cut: nothing is mid-change. */
  public get settled(): boolean {
    return this.walls.every((wall) => wall.cut === wall.want)
      && this.pieces.every((piece) => piece.fade === 1 || piece.fade === SEE_THROUGH || piece.fade === 0);
  }
}
