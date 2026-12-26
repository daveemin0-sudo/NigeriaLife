import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { HumanMeshBuilder, type HumanRig } from '../../graphics/HumanMeshBuilder';
import { Skin, block, coloured, rod, sheet, sill, windowY, type JetSpec } from '../../world/expressway/PrivateJet';
import { seatFigure } from '../RideModels';
import type { Pose } from './FlightPlan';
import { PrivateJetPlane } from './PrivateJetPlane';
import { drawRouteMap, type Journey } from './RouteMap';

/**
 * Inside the player's own jet: a curved cabin the true width of the aircraft, its real windows cut
 * through the wall and looking out on the wing and the ground, big leather seats facing each other
 * in fours over folding tables, a long wooden ledge under the windows, a sofa and a dining table in
 * the jets long enough for them, a galley and a screen with the way there at the front, and light
 * hidden along the ceiling. In the jets a person can stand up in, a flight attendant welcomes the
 * player and brings the food; in the two light jets it is in the drawer beside the seat.
 *
 * It is laid out as the jet is drawn (nose +x, left side -z, the ground at y = 0) and turned to lie
 * in the flight.
 */

const CREAM = 0xefe9df;
const LEATHER = 0xd9c7a8;
const TAN = 0xb89a73;
const WOOD = 0x3b2417;
const GOLD = 0xc9a24a;
const DARK = 0x1c1d21;

/** A soft carpet: a fleck of three close colours, repeated */
function carpet(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  g.fillStyle = '#a08e76';
  g.fillRect(0, 0, 128, 128);
  let n = 5;
  const next = () => (n = (n * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  for (let i = 0; i < 260; i++) {
    g.fillStyle = ['rgba(196,180,152,0.5)', 'rgba(118,100,80,0.4)', 'rgba(150,132,108,0.6)'][i % 3];
    g.beginPath();
    g.ellipse(next() * 128, next() * 128, 3 + next() * 9, 2 + next() * 4, next() * 3, 0, Math.PI * 2);
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class PrivateCabin {
  public readonly group = new THREE.Group();
  public readonly seatEye = new THREE.Vector3();
  public readonly aisleEye = new THREE.Vector3();
  public readonly windowSide: 1 | -1 = 1;
  /** The way the player looks from their seat: out of the window just ahead of them */
  public readonly seatView = { yaw: 1.2, pitch: -0.08 };
  public onServed: (() => void) | null = null;

  private readonly inner = new THREE.Group();
  private readonly solid: THREE.BufferGeometry[] = [];
  private readonly glow: THREE.BufferGeometry[] = [];
  private readonly map = document.createElement('canvas');
  private readonly mapTexture: THREE.CanvasTexture;
  private readonly meal = new THREE.Group();
  private readonly sp: JetSpec;
  private readonly skin: Skin;
  private readonly floor: number;
  private readonly from: number;
  private readonly to: number;
  private player: THREE.Object3D | null = null;
  private host: { rig: HumanRig; root: THREE.Group } | null = null;
  private seatA = 0;
  private served = false;
  private mapTimer = 0;

  constructor(sp: JetSpec, passengerLook: (() => HumanRig) | null) {
    this.sp = sp;
    this.skin = new Skin(sp);
    this.floor = sp.centreY + sill(sp);
    this.from = sp.door.at + sp.door.wide / 2 + 0.12;
    // (short of where the fin's foot runs forward into the top of the body)
    this.to = Math.min(sp.length - sp.tailLen * 0.72, sp.fin.rootX - sp.fin.rootChord * 0.52, sp.windows.from + (sp.windows.count - 1) * sp.windows.pitch + 1.7);
    this.group.name = 'private cabin';
    this.group.add(this.inner);
    this.inner.position.y = -sp.centreY;
    PrivateJetPlane.intoFlight(this.group, sp);

    this.shell();
    const room = this.furnish();
    this.front();

    const look = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.46, metalness: 0.04, emissive: 0x3d3426, name: 'cabin' });
    const all = new THREE.Mesh(mergeGeometries(this.solid)!, look);
    all.name = 'cabin fittings';
    const lit = new THREE.Mesh(mergeGeometries(this.glow)!, new THREE.MeshBasicMaterial({ vertexColors: true }));
    lit.name = 'cabin lights';
    this.inner.add(all, lit);

    // The screen on the front wall
    this.map.width = 512;
    this.map.height = 320;
    this.mapTexture = new THREE.CanvasTexture(this.map);
    this.mapTexture.colorSpace = THREE.SRGBColorSpace;
    const wide = Math.min(0.78, sp.w * 0.62);
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(wide, wide * 0.625), new THREE.MeshBasicMaterial({ map: this.mapTexture }));
    screen.position.set(this.x(this.from) - 0.075, this.floor + this.head() * 0.66, sp.w * 0.47);
    screen.rotation.y = -Math.PI / 2;
    this.inner.add(screen);

    // Where the player sits, and what they see from there and from the aisle
    const z = -room.seatZ;
    const eyeHigh = Math.min(1.16, this.head() - 0.2);
    this.toFlight(this.seatEye.set(this.x(this.seatA) + 0.02, this.floor + eyeHigh, -(Math.abs(this.wall(this.seatA, windowY(sp), 1).z) - 0.6)));
    // The window nearest a little ahead of them
    const w = sp.windows;
    let window = w.from;
    for (let i = 0; i < w.count; i++) if (Math.abs(w.from + i * w.pitch - (this.seatA - 0.3)) < Math.abs(window - (this.seatA - 0.3))) window = w.from + i * w.pitch;
    const pane = this.toFlight(this.wall(window, windowY(sp), -1));
    this.seatView.yaw = Math.atan2(pane.x - this.seatEye.x, pane.z - this.seatEye.z);
    this.seatView.pitch = Math.atan2(pane.y - this.seatEye.y, Math.hypot(pane.x - this.seatEye.x, pane.z - this.seatEye.z)) * 0.7 - 0.05;
    this.toFlight(this.aisleEye.set(this.x(Math.min(this.to - 0.3, this.seatA + 2.6)), this.floor + Math.min(1.62, this.head() - 0.16), 0.02));
    if (passengerLook) {
      const small = sp.r < 1;
      const seated = seatFigure(passengerLook(), small ? 0.84 : 0.92);
      seated.root.position.set(this.x(this.seatA) + (small ? 0.12 : 0.04), this.floor + (small ? 0.44 : 0.5), z);
      seated.root.rotation.y = Math.PI / 2;
      this.inner.add(seated.root);
      this.player = seated.root;
    }
    this.setMeal(z);
    if (this.head() > 1.7) this.attendant();
  }

  public setPlayerVisible(visible: boolean): void {
    if (this.player) this.player.visible = visible;
  }

  /** Whether someone brings the food, or it is in the drawer */
  public get attended(): boolean {
    return this.host !== null;
  }

  // --- Measures ---------------------------------------------------------------------------

  /** Along the jet: metres back from the nose, as x */
  private x(a: number): number {
    return this.sp.length / 2 - a;
  }

  /** Floor to ceiling on the aisle */
  private head(): number {
    return this.sp.r * 0.95 - sill(this.sp);
  }

  /** A point laid out as the jet is, as the flight's cameras want it (inside the aircraft's body) */
  private toFlight(p: THREE.Vector3): THREE.Vector3 {
    p.y -= this.sp.centreY;
    p.applyAxisAngle(new THREE.Vector3(0, 1, 0), -Math.PI / 2);
    p.z -= this.sp.length / 2 - this.sp.gear.main;
    return p;
  }

  /** On the inside of the wall, `y` above the centre line */
  private wall(a: number, y: number, side: number, out = -0.09): THREE.Vector3 {
    return this.skin.at(a, this.skin.angleAt(a, y), side, out);
  }

  // --- The shell --------------------------------------------------------------------------

  private shell(): void {
    const { sp } = this;
    const w = sp.windows;
    const wy = windowY(sp);
    const low = wy - w.high * 0.5 - 0.13, high = wy + w.high * 0.5 + 0.13;
    const roof = sp.r * 0.93;
    const outside = (a: number, side: number) => new THREE.Vector3(this.x(a), sp.centreY, side * 6);
    // (the body narrows behind the last windows, so the walls and the ceiling follow it in short lengths)
    const lengths = (a0: number, a1: number) => { const n = Math.max(1, Math.ceil((a1 - a0) / 0.6)); return Array.from({ length: n + 1 }, (_, i) => a0 + ((a1 - a0) * i) / n); };
    const roofAt = (a: number) => this.skin.section(a).top * 0.93;
    const strip = (a0: number, a1: number, y0: number, y1: number | null, side: number, colour: number, steps = 4) =>
      this.solid.push(sheet(Array.from({ length: steps + 1 }, (_, k) => lengths(a0, a1).map((a) => this.wall(a, y0 + (((y1 ?? roofAt(a) * 0.985) - y0) * k) / steps, side))), colour, outside((a0 + a1) / 2, side)));
    for (const side of [-1, 1]) {
      // Under the ledge, leather; above it the pale lining, up and over to the ceiling
      strip(this.from, this.to, sill(sp), low, side, TAN, 3);
      strip(this.from, this.to, high, null, side, CREAM, 6);
      // The band of windows: round each a panel with its opening cut out, and the deep reveal out to the glass
      const first = w.from - w.pitch / 2, last = w.from + (w.count - 0.5) * w.pitch;
      strip(this.from, first, low, high, side, CREAM, 2);
      strip(last, this.to, low, high, side, CREAM, 2);
      for (let i = 0; i < w.count; i++) {
        const a = w.from + i * w.pitch;
        const N = 32; // (a multiple of eight, so that the panel's corners are points of it)
        const open = (k: number, grow: number): [number, number] => {
          const t = (k / N) * Math.PI * 2, pow = w.oval ? 1 : 0.62;
          const bend = (v: number) => Math.sign(v) * Math.abs(v) ** pow;
          return [bend(Math.cos(t)) * (w.wide / 2 + grow), bend(Math.sin(t)) * (w.high / 2 + grow)];
        };
        const edge = (k: number): [number, number] => {
          const t = (k / N) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t);
          const m = Math.max(Math.abs(c), Math.abs(s));
          return [(c / m) * (w.pitch / 2), wy + (s / m) * ((high - low) / 2)];
        };
        const ring = (f: (k: number) => THREE.Vector3) => Array.from({ length: N + 1 }, (_, k) => f(k));
        const rim = ring((k) => { const [u, v] = open(k, 0.045); return this.wall(a + u, wy + v, side); });
        this.solid.push(sheet([ring((k) => { const [u, v] = edge(k); return this.wall(a + u, v, side); }), rim], CREAM, outside(a, side)));
        const glass = ring((k) => { const [u, v] = open(k, -0.01); return this.wall(a + u, wy + v, side, -0.005); });
        // The reveal faces in toward the middle of the opening
        const centre = this.wall(a, wy, side, -0.05);
        const reveal = sheet([rim, glass], 0xd9d3c8, centre);
        const idx = reveal.index!;
        for (let q = 0; q < idx.count; q += 3) { const t = idx.getX(q + 1); idx.setX(q + 1, idx.getX(q + 2)); idx.setX(q + 2, t); }
        reveal.computeVertexNormals();
        this.solid.push(reveal);
        // A thin bright ring round it
        this.solid.push(sheet([rim, ring((k) => { const [u, v] = open(k, 0.06); return this.wall(a + u, wy + v, side, -0.097); })], GOLD, outside(a, side)));
      }
      // The ledge of dark wood under the windows, with a gold line along its lip
      const ledgeY = sp.centreY + low - 0.05;
      const inwards = this.wall(this.from + 0.5, low, side).z;
      const long = this.to - this.from;
      const mid = this.x((this.from + this.to) / 2);
      this.solid.push(block(long, 0.05, 0.2, mid, ledgeY, inwards - side * 0.08, WOOD));
      this.solid.push(block(long, 0.012, 0.206, mid, ledgeY - 0.03, inwards - side * 0.08, GOLD));
      this.solid.push(block(long, 0.16, 0.05, mid, ledgeY - 0.12, inwards - side * 0.13, WOOD));
      // Light washing up from behind the edge of the ceiling, and down by the floor
      const edgeZ = side * sp.w * 0.42;
      this.glow.push(block(long, 0.018, 0.035, mid, sp.centreY + roof * 0.915, edgeZ * 1.12, 0xfff1d0));
      this.glow.push(block(long, 0.012, 0.012, mid, this.floor + 0.05, side * (Math.abs(this.wall(this.from + 0.5, sill(sp) + 0.05, side).z) - 0.03), 0xf3d9a0));
      // Reading lamps and air vents over the seats
      for (let i = 0; i < w.count; i += 2) this.glow.push(block(0.05, 0.01, 0.05, this.x(w.from + i * w.pitch), sp.centreY + roof * 0.905, side * sp.w * 0.3, 0xfff8e4));
    }
    // The ceiling, a shallow dropped panel along the aisle
    this.solid.push(sheet([-1, -0.4, 0.4, 1].map((k) => lengths(this.from, this.to).map((a) => new THREE.Vector3(this.x(a), sp.centreY + roofAt(a) * (0.92 - 0.02 * Math.abs(k)), k * this.skin.section(a).half * 0.5))), CREAM, new THREE.Vector3(this.x((this.from + this.to) / 2), sp.centreY + 6, 0)));
    // The floor, carpeted
    const half = Math.abs(this.wall(this.from + 0.5, sill(sp), 1).z) + 0.05;
    const cloth = new THREE.PlaneGeometry(this.to - this.from + 1.6, half * 2).rotateX(-Math.PI / 2);
    const uv = cloth.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (this.to - this.from + 1.6), uv.getY(i) * half * 2);
    const floor = new THREE.Mesh(cloth, new THREE.MeshStandardMaterial({ map: carpet(), roughness: 0.95 }));
    floor.position.set(this.x((this.from + this.to) / 2) + 0.8, this.floor + 0.002, 0);
    this.inner.add(floor);
  }

  /** The walls at the two ends: shaped to the cabin, polished wood, with a way through in the middle */
  private bulkhead(a: number, facing: 1 | -1, way: boolean): void {
    const { sp } = this;
    const steps = 9;
    const y0 = sill(sp), y1 = sp.r * 0.93;
    const gap = way ? Math.min(0.34, sp.w * 0.34) : 0;
    for (const side of [-1, 1]) {
      const rows = Array.from({ length: steps + 1 }, (_, k) => {
        const y = y0 + ((y1 - y0) * k) / steps;
        const wallZ = this.wall(a, y, side, -0.07).z;
        return [new THREE.Vector3(this.x(a), sp.centreY + y, side * Math.min(gap, Math.abs(wallZ))), new THREE.Vector3(this.x(a), sp.centreY + y, wallZ)];
      });
      this.solid.push(sheet(rows, WOOD, new THREE.Vector3(this.x(a) - facing * 3, sp.centreY, side * 0.5)));
      if (way) this.solid.push(block(0.05, (y1 - y0) * 0.9, 0.035, this.x(a), sp.centreY + y0 + (y1 - y0) * 0.45, side * gap, GOLD));
    }
    if (way) this.solid.push(block(0.05, 0.16, gap * 2, this.x(a), sp.centreY + y1 - 0.09, 0, WOOD));
  }

  private front(): void {
    const { sp } = this;
    // Seen from the seats: the front wall looks aft, the way through it to the door and the flight deck
    this.bulkhead(this.from, -1, true);
    this.bulkhead(this.to, 1, true);
    // Through the front way: the galley's lit shelf, and the flight deck's door beyond
    const a = this.from - 0.9;
    const tall = sp.r * 0.9 - sill(sp);
    this.solid.push(block(0.06, tall, sp.w * 1.2, this.x(a) + 0.2, this.floor + tall / 2, 0, 0x5a4331));
    this.solid.push(block(0.03, tall * 0.86, 0.6, this.x(a) + 0.16, this.floor + tall * 0.43, 0, 0xd7d0c3));
    this.solid.push(block(0.05, 0.05, 0.05, this.x(a) + 0.13, this.floor + tall * 0.42, 0.22, GOLD));
    this.glow.push(block(0.02, 0.02, 0.5, this.x(a) + 0.14, this.floor + tall * 0.9, 0, 0xfff1d0));
    // Past the back way: the washroom's door, or on the biggest jets the bedroom
    const back = this.to + 0.9;
    this.solid.push(block(0.06, tall, sp.w * 1.1, this.x(back), this.floor + tall / 2, 0, 0x6b5140));
    if (sp.length > 28) {
      this.solid.push(coloured(new RoundedBoxGeometry(0.7, 0.5, 1.1, 2, 0.08).translate(this.x(back - 0.4), this.floor + 0.25, 0), 0xf4f1ea));
      this.solid.push(coloured(new RoundedBoxGeometry(0.16, 0.24, 0.9, 2, 0.07).translate(this.x(back - 0.1), this.floor + 0.62, 0), GOLD));
    }
  }

  // --- Furniture --------------------------------------------------------------------------

  /** An executive seat: `facing` 1 looks forward. All soft edges, stitched back, wooden arms with a gold line. */
  private seat(a: number, z: number, facing: 1 | -1, size: number): void {
    const soft = (w: number, h: number, d: number, dx: number, y: number, dz: number, colour: number, tilt = 0) => {
      const g = new RoundedBoxGeometry(w * size, h * size, d * size, 2, Math.min(w, h, d) * size * 0.3);
      if (tilt) g.rotateZ(tilt * facing);
      this.solid.push(coloured(g.translate(this.x(a) + facing * dx * size, this.floor + y * size, z + dz * size), colour));
    };
    soft(0.34, 0.16, 0.36, 0, 0.1, 0, DARK);
    soft(0.6, 0.2, 0.52, 0.03, 0.29, 0, LEATHER);
    soft(0.56, 0.13, 0.48, 0.05, 0.42, 0, 0xe6d6ba);
    soft(0.18, 0.72, 0.52, -0.3, 0.78, 0, LEATHER, 0.16);
    soft(0.09, 0.5, 0.36, -0.215, 0.74, 0, 0xe6d6ba, 0.16);
    soft(0.14, 0.22, 0.4, -0.37, 1.14, 0, 0xe6d6ba, 0.16);
    for (const s of [-1, 1]) {
      soft(0.5, 0.3, 0.1, 0.0, 0.42, s * 0.31, LEATHER);
      soft(0.46, 0.035, 0.105, 0.02, 0.585, s * 0.31, WOOD);
      soft(0.36, 0.02, 0.012, 0.0, 0.46, s * 0.364, GOLD);
    }
  }

  /** The folding table between two seats that face each other: polished wood on a wall arm */
  private table(a: number, z: number, deep: number, wide = 0.6): void {
    const top = new RoundedBoxGeometry(deep, 0.035, wide, 2, 0.015).translate(this.x(a), this.floor + 0.66, z);
    this.solid.push(coloured(top, WOOD));
    this.solid.push(block(deep * 1.01, 0.008, wide * 1.01, this.x(a), this.floor + 0.645, z, GOLD));
    this.solid.push(rod(new THREE.Vector3(this.x(a), this.floor + 0.64, z + Math.sign(z) * wide * 0.36), new THREE.Vector3(this.x(a), this.floor, z + Math.sign(z) * wide * 0.36), 0.025, GOLD));
  }

  private furnish(): { seatZ: number } {
    const { sp } = this;
    const size = sp.r < 1 ? 0.84 : 1;
    const seatZ = Math.min(sp.w * 0.6, Math.abs(this.wall(sp.windows.from, sill(sp) + 0.4, 1).z) - 0.42 * size);
    const pairs = 1.62 * size + (sp.r < 1 ? 0.1 : 0.2);
    const room = this.to - this.from;
    // The first four, face to face; the player has the forward-facing seat on the left
    const first = this.from + 0.62;
    this.seatA = first + pairs;
    for (const side of [-1, 1]) {
      this.seat(first, side * seatZ, -1, size);
      this.seat(this.seatA, side * seatZ, 1, size);
      this.table(first + pairs * 0.5 - 0.02, side * (seatZ + 0.05), 0.5 * size, 0.56 * size);
    }
    let at = this.seatA + 0.75;
    if (room > 6.5 && at + 2.4 < this.to) {
      // A sofa along the right, a long low cabinet with flowers across from it
      const long = 1.95;
      const z = Math.abs(this.wall(at, sill(sp) + 0.3, 1).z);
      const soft = (w: number, h: number, d: number, a: number, y: number, dz: number, colour: number) =>
        this.solid.push(coloured(new RoundedBoxGeometry(w, h, d, 2, Math.min(w, h, d) * 0.28).translate(this.x(a), this.floor + y, dz), colour));
      soft(long, 0.3, 0.62, at + long / 2, 0.2, z - 0.36, TAN);
      for (let i = 0; i < 3; i++) {
        soft(long / 3 - 0.02, 0.14, 0.56, at + long * ((i + 0.5) / 3), 0.4, z - 0.38, LEATHER);
        soft(long / 3 - 0.02, 0.44, 0.15, at + long * ((i + 0.5) / 3), 0.62, z - 0.13, LEATHER);
      }
      soft(0.34, 0.3, 0.14, at + 0.3, 0.6, z - 0.28, GOLD);
      soft(0.34, 0.3, 0.14, at + long - 0.3, 0.6, z - 0.28, DARK);
      soft(long, 0.56, 0.3, at + long / 2, 0.28, -(z - 0.2), WOOD);
      this.solid.push(block(long * 0.98, 0.015, 0.31, this.x(at + long / 2), this.floor + 0.56, -(z - 0.2), GOLD));
      const pot = new THREE.Vector3(this.x(at + long / 2), this.floor + 0.57, -(z - 0.2));
      this.solid.push(coloured(new THREE.CylinderGeometry(0.05, 0.035, 0.13, 10).translate(pot.x, pot.y + 0.065, pot.z), 0xf4f1ea));
      for (let i = 0; i < 9; i++) {
        const t = i * 2.4;
        this.solid.push(coloured(new THREE.SphereGeometry(0.035, 6, 5).translate(pot.x + Math.cos(t) * 0.06, pot.y + 0.19 + (i % 3) * 0.03, pot.z + Math.sin(t) * 0.05), i % 2 ? 0xffffff : 0xf1b7c4));
      }
      at += long + 0.55;
    }
    while (at + pairs + 0.45 < this.to) {
      for (const side of [-1, 1]) {
        this.seat(at + 0.1, side * seatZ, -1, size);
        this.seat(at + 0.1 + pairs, side * seatZ, 1, size);
        this.table(at + 0.08 + pairs * 0.5, side * (seatZ + 0.05), 0.5 * size, 0.56 * size);
      }
      at += pairs + 1.1;
    }
    return { seatZ };
  }

  /** What is on the player's table once it is served */
  private setMeal(z: number): void {
    const list: THREE.BufferGeometry[] = [];
    const a = this.seatA - 0.78;
    const x = this.x(a), y = this.floor + 0.68;
    list.push(coloured(new THREE.CylinderGeometry(0.115, 0.085, 0.016, 20).translate(x, y + 0.008, z), 0xfafafa));
    // Jollof, plantain, grilled chicken
    list.push(coloured(new THREE.SphereGeometry(0.055, 10, 6).scale(1, 0.45, 1).translate(x - 0.03, y + 0.018, z - 0.03), 0xc2410c));
    for (let i = 0; i < 4; i++) list.push(coloured(new THREE.CylinderGeometry(0.02, 0.02, 0.012, 8).translate(x + 0.05, y + 0.022 + i * 0.004, z - 0.05 + i * 0.024), 0xd98e1f));
    list.push(coloured(new THREE.SphereGeometry(0.035, 8, 6).scale(1.3, 0.7, 0.9).translate(x - 0.02, y + 0.03, z + 0.05), 0x7c3f14));
    // A tall glass, and the napkin with its cutlery
    list.push(coloured(new THREE.CylinderGeometry(0.03, 0.024, 0.13, 12).translate(x + 0.1, y + 0.065, z - 0.17), 0x9f1239));
    list.push(coloured(new THREE.CylinderGeometry(0.0305, 0.03, 0.03, 12, 1, true).translate(x + 0.1, y + 0.143, z - 0.17), 0xe8eef2));
    list.push(block(0.16, 0.006, 0.07, x, y + 0.003, z + 0.17, 0xffffff), block(0.14, 0.006, 0.008, x, y + 0.009, z + 0.16, 0xcbd5e1), block(0.14, 0.006, 0.008, x, y + 0.009, z + 0.18, 0xcbd5e1));
    const mesh = new THREE.Mesh(mergeGeometries(list)!, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4 }));
    this.meal.add(mesh);
    this.meal.visible = false;
    this.inner.add(this.meal);
  }

  private attendant(): void {
    const rig = HumanMeshBuilder.createHuman({ gender: 'female', username: '', outfit: 'peplum_skirt', outfitColor: 0x7a1f35, secondaryColor: GOLD, trousersColor: 0x7a1f35, shoeColor: 0x111827, hairstyle: 'ponytail', lod: 'street' });
    rig.nameTag.visible = false;
    const root = new THREE.Group();
    rig.group.scale.setScalar(Math.min(0.92, (this.head() - 0.1) / 1.86));
    root.add(rig.group);
    // The cabin's hidden lights fall on them too (a glow of their own colours; no light is added to the scene)
    rig.group.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || !(m.material instanceof THREE.MeshStandardMaterial)) return;
      const lit = m.material.clone();
      lit.emissive.copy(lit.color).multiplyScalar(0.38);
      m.material = lit;
    });
    this.inner.add(root);
    this.host = { rig, root };
  }

  // --- Through the flight -----------------------------------------------------------------

  public update(delta: number, time: number, pose: Pose, journey: Journey): void {
    if (this.host) this.wait(time, pose);
    else if (pose.stage === 'cruise' && pose.inStage > 5) this.serve();
    if (pose.stage === 'descent' && pose.inStage > 6) this.meal.visible = false;
    this.mapTimer -= delta;
    if (this.mapTimer <= 0) {
      this.mapTimer = 0.5;
      drawRouteMap(this.map, journey, pose);
      this.mapTexture.needsUpdate = true;
    }
  }

  private serve(): void {
    if (this.served) return;
    this.served = true;
    this.meal.visible = true;
    this.onServed?.();
  }

  /** Where the attendant is: at the front to welcome and see the player off, to their table and back in the cruise */
  private wait(time: number, pose: Pose): void {
    const { rig, root } = this.host!;
    const front = this.from + 0.28, table = this.seatA - 1.5;
    const s = pose.inStage;
    let a = front, walking = false, aft = true;
    root.visible = true;
    if (pose.stage === 'cruise') {
      const out = THREE.MathUtils.clamp((s - 2) / 2.4, 0, 1), back = THREE.MathUtils.clamp((s - 7.5) / 2.4, 0, 1);
      a = THREE.MathUtils.lerp(front, table, out - back);
      walking = (out > 0 && out < 1) || (back > 0 && back < 1);
      aft = back === 0;
      if (s > 5) this.serve();
    } else if (pose.stage !== 'gate' && pose.stage !== 'taxi-in' && pose.stage !== 'pushback' && pose.stage !== 'taxi') {
      root.visible = false; // in the jump seat behind the front wall
    }
    root.position.set(this.x(a), this.floor, 0);
    root.rotation.y = aft ? -Math.PI / 2 : Math.PI / 2;
    rig.updateAnimation(time, walking ? 'walk' : false);
  }

  public dispose(): void {
    this.group.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose();
    });
    this.mapTexture.dispose();
  }
}
