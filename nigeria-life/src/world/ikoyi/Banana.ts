import * as THREE from 'three';
import { Builder, signBoard } from '../kit/ArchKit';
import type { InteractiveObject } from '../World';
import type { Rect } from '../plan/CityPlan';
import type { Body } from '../density/CityFabric';
import { PlaceActions } from '../../destinations/PlaceActions';
import { openGround } from '../../materials/OpenGround';
import { seededRandom } from '../../graphics/MeshBaker';
import { markStillGroup } from '../../graphics/StillMatrices';
import { addWayOverWater } from '../density/StreetLayout';
import { lampHalos, type LampSpot } from '../street/NightGlow';
import { LAGOS_PLOTS } from '../../realestate/PlotCatalogue';
import { strip } from '../plan/GridRoads';
import { Quarter, SIGHT, TILE } from '../quarters/Quarter';
import { overlaps, type Town } from '../quarters/Grow';
import { PLOT, gateOf, plotsAlong, type Plot } from '../quarters/Plots';
import { AVENUE, BANANA, BANANA_GATE, CAUSEWAY, CLOSES, CLOSE_END, IKOYI_LAND, IKOYI_ROADS, bananaAt, estateRoads, onBanana, rectOnBanana } from './IkoyiLayout';

/**
 * Banana Island: sand pumped up out of the lagoon in the curve of a banana, one road and one gate to it from
 * Ikoyi. An avenue runs down the middle of the curve, short closes off it with a round end each, and along them
 * big houses behind their walls, those by the shore with a pool to the water. At the far end the towers of Ocean
 * Parade, and on the inside of the curve a green by the bay. No poles and no wires: here they are underground.
 * Every house has an address and an owner; at the gate the player can ring and see if anyone is in.
 */
const OWNERS = ['Chief Adebayo Ogunleye', 'Dr. Ngozi Eze', 'Alhaji Musa Danjuma', 'Mrs. Funmilayo Adeyemi', 'Engr. Chukwuemeka Obi', 'Barrister Aisha Bello', 'Mr. Tunde Bakare', 'Hon. Ifeoma Nwosu', 'Otunba Segun Ajayi', 'Mrs. Halima Yusuf', 'Dr. Emeka Okafor', 'Chief Mrs. Bisi Alakija', 'Mr. Kelechi Umeh', 'Alhaja Risikat Balogun', 'Prince Dapo Adeniji'];
const RAD = Math.PI / 180;
const PALE = 0xb3a998;
const TAR = 0x24272c;

/** The green by the bay: nothing is built there */
const GREEN = { deg: 4, out: -58, w: 74, d: 40 };

interface Home { id: string; address: string; owner: string; x: number; z: number; home: boolean; plot: Plot }

function plan(): { town: Town; homes: Home[]; roads: Rect[] } {
  const rand = seededRandom(536);
  const town: Town = { bodies: [], trees: [], yards: [], paved: [], mouths: [], lanes: [] };
  const roads: Rect[] = estateRoads().map(({ minX, maxX, minZ, maxZ }) => ({ minX, maxX, minZ, maxZ }));
  const own = IKOYI_ROADS.find((r) => r.id === 'banana-road')!;
  const taken: Rect[] = [...roads.map((r) => ({ minX: r.minX - 0.8, maxX: r.maxX + 0.8, minZ: r.minZ - 0.8, maxZ: r.maxZ + 0.8 })), strip(own, own.from, own.to, -own.halfRoad - own.walk, own.halfRoad + own.walk)];
  for (const p of LAGOS_PLOTS) taken.push({ minX: p.rect.minX - 1.5, maxX: p.rect.maxX + 1.5, minZ: p.rect.minZ - 1.5, maxZ: p.rect.maxZ + 1.5 });
  const g = bananaAt(GREEN.deg, GREEN.out);
  taken.push({ minX: g.x - GREEN.w / 2, maxX: g.x + GREEN.w / 2, minZ: g.z - GREEN.d / 2, maxZ: g.z + GREEN.d / 2 });
  // Ocean Parade: towers standing round the end of the avenue
  const tip = bananaAt(AVENUE.to + 6);
  for (const [dx, dz, floors] of [[-44, 34, 9], [-20, 58, 13], [12, 62, 13], [40, 44, 13], [54, 14, 9], [50, -18, 13], [-52, 4, 9]] as const) {
    const r = { minX: tip.x + dx - 7, maxX: tip.x + dx + 7, minZ: tip.z + dz - 7.5, maxZ: tip.z + dz + 7.5 };
    if (!rectOnBanana(r, 5) || taken.some((t) => overlaps(t, r, 2))) continue;
    taken.push(r);
    town.bodies.push({ kind: 'tower', floors, height: floors * 3.6, ...r, front: Math.abs(dx) > Math.abs(dz) ? { dx: -Math.sign(dx), dz: 0 } : { dx: 0, dz: -Math.sign(dz) } });
  }
  const homes: Home[] = [];
  const free = (r: Rect) => rectOnBanana(r, 3) && !taken.some((t) => overlaps(t, r, 0.1));
  const water = (x: number, z: number) => onBanana(x, z) < 0;
  const settle = (list: Plot[], street: string) => {
    for (const plot of list) {
      const [c, s] = [Math.cos(plot.yaw), Math.sin(plot.yaw)];
      const [x1, z1] = [plot.x - s * plot.depth, plot.z - c * plot.depth];
      const half = plot.width / 2;
      taken.push({ minX: Math.min(plot.x, x1) - Math.abs(c) * half, maxX: Math.max(plot.x, x1) + Math.abs(c) * half, minZ: Math.min(plot.z, z1) - Math.abs(s) * half, maxZ: Math.max(plot.z, z1) + Math.abs(s) * half });
      const i = homes.length;
      const [x, z] = gateOf(plot);
      homes.push({ id: `estate-house-${i}`, address: `${homes.filter((h) => h.address.endsWith(street)).length + 1} ${street}`, owner: OWNERS[(i * 7 + 3) % OWNERS.length], x, z, home: rand() < 0.45, plot });
    }
  };
  // Down both sides of each close, then across its round end, then whatever fronts the avenue between the closes
  for (const close of CLOSES) {
    const last = { design: -1 };
    const [start, dir] = close.axis === 'z' ? [close.z, close.dir] : [close.x, close.dir];
    const long = Math.abs(close.end - start);
    for (const side of [-1, 1]) settle(plotsAlong({
      from: AVENUE.half + 3, to: long + 4, rand, last, free, water,
      at: (u) => (close.axis === 'z' ? { x: close.x + side * (close.half + 1.3), z: start + dir * u } : { x: start + dir * u, z: close.z + side * (close.half + 1.3) }),
      yaw: close.axis === 'z' ? (-side * Math.PI) / 2 : side > 0 ? Math.PI : 0,
    }), close.name);
  }
  for (let deg = AVENUE.from + 6; deg < AVENUE.to - 3; deg += 1.2) for (const side of [-1, 1]) {
    const p = bananaAt(deg, side * (AVENUE.half + 4.4));
    const flank = Math.abs(deg) > 45;
    settle(plotsAlong({ from: -PLOT.width / 2, to: PLOT.width / 2, rand, free, water, at: () => ({ x: p.x, z: p.z }), yaw: flank ? (Math.sign(-side * deg) * Math.PI) / 2 : side > 0 ? 0 : Math.PI }), AVENUE.name);
  }
  // Trees down both sides of the avenue, on the green and along the shore
  const tree = (x: number, z: number, palm: boolean, size: number, pad = 0.8) => {
    const r = { minX: x - pad, maxX: x + pad, minZ: z - pad, maxZ: z + pad };
    if (onBanana(x, z) < 2.4 || roads.some((t) => overlaps(t, r, 0.9)) || homes.some((h) => inPlot(h.plot, x, z)) || town.bodies.some((t) => overlaps(t, r, 1.5)) || LAGOS_PLOTS.some((l) => overlaps(l.rect, r, 1))) return;
    if (overlaps(strip(own, own.from, own.to, -own.halfRoad - own.walk, own.halfRoad + own.walk), r, 0)) return;
    town.trees.push({ tree: { kind: palm ? 'palm' : 'almond', x: 0, z: 0, size }, at: new THREE.Vector3(x, 0, z) });
  };
  for (let deg = AVENUE.from + 2, k = 0; deg < AVENUE.to; deg += 2.9, k++) for (const side of [-1, 1]) {
    const p = bananaAt(deg, side * (AVENUE.half + 2.9));
    tree(p.x, p.z, true, 0.85 + rand() * 0.25, 0.4);
  }
  for (let k = 0; k < 22; k++) tree(g.x + (rand() - 0.5) * (GREEN.w - 6), g.z + (rand() - 0.5) * (GREEN.d - 6), rand() < 0.5, 0.8 + rand() * 0.4);
  for (let deg = BANANA.from - 6; deg < BANANA.to + 8; deg += 2.2) for (const side of [-1, 1]) if (rand() < 0.75) {
    const p = bananaAt(deg, side * (BANANA.half - 4));
    tree(p.x, p.z, rand() < 0.8, 0.75 + rand() * 0.35);
  }
  // And here and there on the lawns, more of them where nothing is built: round the towers and at the near end
  for (let k = 0; k < 420; k++) {
    const p = bananaAt(BANANA.from - 18 + rand() * (BANANA.to - BANANA.from + 36), (rand() - 0.5) * (BANANA.half * 2 - 14));
    if (rand() < 0.3 || Math.abs((BANANA.from + BANANA.to) / 2 - Math.atan2(p.x - BANANA.x, BANANA.z - p.z) / RAD) > 58) tree(p.x, p.z, rand() < 0.55, 0.8 + rand() * 0.45, 1.6);
  }
  return { town, homes, roads };
}
/** Is a spot on a plot? */
function inPlot(p: Plot, x: number, z: number): boolean {
  const [c, s] = [Math.cos(p.yaw), Math.sin(p.yaw)];
  const [dx, dz] = [x - p.x, z - p.z];
  const back = -(dx * s + dz * c);
  return back > -0.6 && back < p.depth + 0.4 && Math.abs(dx * c - dz * s) < p.width / 2 + 0.4;
}

export class BananaIsland extends Quarter {
  public readonly interactive: InteractiveObject[] = [];
  public readonly houses: Home[];
  private readonly mine: ReturnType<typeof plan>;

  constructor() {
    const mine = plan();
    super('Banana Island', [], mine.town);
    this.mine = mine;
    this.houses = mine.homes;
    this.layLand();
    this.layRoads();
    this.settle();
    this.stand((_: Body) => 'Ocean Parade tower');
    this.buildGate();
    markStillGroup(this.group);
  }

  protected near(x: number, z: number): boolean {
    return x > 340 - SIGHT && z < CAUSEWAY.maxZ + SIGHT && z > -1120 - SIGHT;
  }

  /** The land in its curve, the rocks and the quay round it, the causeway */
  private layLand(): void {
    const shape = new THREE.Shape();
    const { from, to, half } = BANANA;
    const line: Array<[number, number]> = [];
    const step = 3;
    for (let d = from; d <= to; d += step) { const p = bananaAt(d, half); line.push([p.x, p.z]); }
    const end = (deg: number, a0: number, a1: number) => {
      const m = bananaAt(deg);
      for (let k = 1; k < 24; k++) {
        const a = (a0 + ((a1 - a0) * k) / 24) * RAD;
        line.push([m.x + Math.sin(a) * half, m.z - Math.cos(a) * half]);
      }
    };
    end(to, to, to + 180);
    for (let d = to; d >= from; d -= step) { const p = bananaAt(d, -half); line.push([p.x, p.z]); }
    end(from, from + 180, from + 360);
    // (a shape is drawn in x and y: y is -z, so that laid flat it looks up)
    line.forEach(([x, z], i) => (i ? shape.lineTo(x, -z) : shape.moveTo(x, -z)));
    const land = new THREE.Mesh(new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2), openGround('lawn'));
    land.position.y = -0.04;
    land.name = 'banana island';
    land.receiveShadow = true;
    land.userData.surface = true;
    this.group.add(land);
    // Round it a quay of stone, boulders at its foot, and nobody goes over the edge
    const tiles = new Map<string, Builder>();
    const at = (x: number, z: number) => {
      const key = `${Math.floor(x / TILE)},${Math.floor(z / TILE)}`;
      if (!tiles.has(key)) tiles.set(key, new Builder());
      return tiles.get(key)!;
    };
    const gap = (x: number, z: number) => x > CAUSEWAY.minX && x < CAUSEWAY.maxX && z > CAUSEWAY.minZ - 14;
    for (let i = 0; i < line.length; i++) {
      const [x0, z0] = line[i];
      const [x1, z1] = line[(i + 1) % line.length];
      const long = Math.hypot(x1 - x0, z1 - z0);
      if (long < 0.2) continue;
      const [ux, uz] = [(x1 - x0) / long, (z1 - z0) / long];
      const yaw = Math.atan2(-uz, ux);
      for (let d = 0; d < long; d += 3) {
        const l = Math.min(3, long - d);
        const [x, z] = [x0 + ux * (d + l / 2), z0 + uz * (d + l / 2)];
        if (gap(x, z)) continue;
        const b = at(x, z);
        b.box(0xb9b2a4, l + 0.1, 2.6, 0.7, x, -2.3, z, { yaw, solid: false });
        // (outward is to the left of the way the line runs)
        const [ox, oz] = [uz, -ux];
        const k = Math.round(x * 3 + z * 7);
        for (const row of [0, 1]) rock(b, x + ox * (0.9 + row * 1.3) + uz * 0, z + oz * (0.9 + row * 1.3), row, k + row * 5);
        this.solid('The shore of Banana Island', x - Math.abs(ux) * l * 0.5 - 0.3, x + Math.abs(ux) * l * 0.5 + 0.3, z - Math.abs(uz) * l * 0.5 - 0.3, z + Math.abs(uz) * l * 0.5 + 0.3, 1);
      }
    }
    for (const [key, b] of tiles) {
      const [i, j] = key.split(',').map(Number);
      this.put((i + 0.5) * TILE, (j + 0.5) * TILE, b.build('island shore'));
    }
    // Dry ground, as strips, for whoever walks (the lagoon is all round it)
    for (let z = -1112; z < -735; z += 3) {
      let start: number | null = null;
      for (let x = 420; x <= 1112; x += 1.5) {
        const dry = onBanana(x, z + 1.5) > 0.2;
        if (dry && start === null) start = x;
        if ((!dry || x > 1110) && start !== null) {
          addWayOverWater(start, x, z, z + 3);
          start = null;
        }
      }
    }
    // The causeway: a bank of stone with the road on it
    const c = new Builder();
    const [w, l] = [CAUSEWAY.maxX - CAUSEWAY.minX, CAUSEWAY.maxZ - CAUSEWAY.minZ];
    const [mx, mz] = [(CAUSEWAY.minX + CAUSEWAY.maxX) / 2, (CAUSEWAY.minZ + CAUSEWAY.maxZ) / 2];
    c.box(0xa8a093, w, 2.5, l, mx, -2.55, mz, { solid: false });
    for (const s of [-1, 1]) {
      const x = mx + s * (w / 2 - 0.4);
      c.box(0xd9d4c8, 0.35, 0.9, IKOYI_LAND.minZ - CAUSEWAY.minZ - 8, x, 0, (IKOYI_LAND.minZ + CAUSEWAY.minZ) / 2, { solid: false });
      this.solid('Causeway wall', x - 0.2, x + 0.2, CAUSEWAY.minZ + 3, IKOYI_LAND.minZ + 1, 1);
      for (let z = CAUSEWAY.minZ, k = 0; z < IKOYI_LAND.minZ; z += 1.7, k++) for (const row of [0, 1]) rock(c, mx + s * (w / 2 + 0.6 + row * 1.2), z + row * 0.8, row, k * 3 + row * 5);
    }
    this.put(mx, mz, c.build('causeway'));
    addWayOverWater(CAUSEWAY.minX, CAUSEWAY.maxX, CAUSEWAY.minZ, CAUSEWAY.maxZ);
  }

  /** A band of the curve, laid flat: from one angle to another, so far out to so far out */
  private band(from: number, to: number, a: number, b: number): THREE.BufferGeometry {
    const at: number[] = [];
    const step = 1.5;
    for (let d = from; d < to - 0.001; d += step) {
      const e = Math.min(to, d + step);
      const [p, q, r, s] = [bananaAt(d, b), bananaAt(e, b), bananaAt(e, a), bananaAt(d, a)];
      at.push(p.x, 0, p.z, r.x, 0, r.z, q.x, 0, q.z, p.x, 0, p.z, s.x, 0, s.z, r.x, 0, r.z);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
    g.computeVertexNormals();
    g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((at.length / 3) * 2), 2));
    return g;
  }

  /** Is a spot clear of the avenue with its walks, and of every close? */
  private offTheRoads(x: number, z: number): boolean {
    if (Math.abs(Math.hypot(x - BANANA.x, z - BANANA.z) - BANANA.radius) < AVENUE.half + 2.6) return false;
    return !CLOSES.some((c) => (c.axis === 'z' ? Math.abs(x - c.x) : Math.abs(z - c.z)) < c.half + 1.2 && (c.axis === 'z' ? (z - c.z) * c.dir > -4 && (c.end - z) * c.dir > -12 : (x - c.x) * c.dir > -4 && (c.end - x) * c.dir > -12));
  }

  /** The avenue in a band of tar with walks of paving stones, the closes and their round ends, lamps, the green by the bay */
  private layRoads(): void {
    const { from, to, half } = AVENUE;
    const mouths = CLOSES.map((c) => (c.axis === 'z' ? { minX: c.x - c.half - 1, maxX: c.x + c.half + 1, minZ: Math.min(c.z, c.end), maxZ: Math.max(c.z, c.end) } : { minX: Math.min(c.x, c.end), maxX: Math.max(c.x, c.end), minZ: c.z - c.half - 1, maxZ: c.z + c.half + 1 }));
    for (let d = from; d < to; d += 24) {
      const e = Math.min(to, d + 24);
      const b = new Builder();
      const m = bananaAt((d + e) / 2);
      b.shape(TAR, this.band(d, e, -half, half), 0, 0.021, 0, { solid: false });
      for (const s of [-1, 1]) {
        b.shape(PALE, this.band(d, e, s > 0 ? half : -half - 2.2, s > 0 ? half + 2.2 : -half), 0, 0.012, 0, { solid: false });
        // The line along the edge, open where a close comes in
        for (let u = d; u < e; u += 1.5) {
          const p = bananaAt(u + 0.75, s * (half + 1));
          if (!mouths.some((r) => p.x > r.minX && p.x < r.maxX && p.z > r.minZ && p.z < r.maxZ)) b.shape(0xe5e7eb, this.band(u, Math.min(e, u + 1.5), s * (half - 0.3) - 0.07, s * (half - 0.3) + 0.07), 0, 0.027, 0, { solid: false });
        }
      }
      for (let u = d; u < e; u += 1.4) b.shape(0xe5e7eb, this.band(u, u + 0.6, -0.07, 0.07), 0, 0.027, 0, { solid: false });
      this.put(m.x, m.z, b.build('avenue'));
    }
    const disc = (b: Builder, hex: number, r: number, x: number, y: number, z: number) => b.shape(hex, new THREE.CircleGeometry(r, 28).rotateX(-Math.PI / 2), x, y, z, { solid: false });
    for (const c of CLOSES) {
      const b = new Builder();
      const [ex, ez] = c.axis === 'z' ? [c.x, c.end] : [c.end, c.z];
      // (from the middle of the avenue, whose tar lies over it)
      const start = 0;
      const [x0, z0] = c.axis === 'z' ? [c.x, c.z + c.dir * start] : [c.x + c.dir * start, c.z];
      const [mx, mz] = [(x0 + ex) / 2, (z0 + ez) / 2];
      const long = Math.abs(ex - x0) + Math.abs(ez - z0);
      const lay = (hex: number, w: number, y: number) => b.ground(hex, c.axis === 'z' ? w : long, c.axis === 'z' ? long : w, mx, y, mz);
      lay(PALE, c.half * 2 + 2.4, 0.008);
      lay(0x8f867a, c.half * 2, 0.016);
      disc(b, PALE, CLOSE_END + 1.3, ex, 0.01, ez);
      disc(b, 0x8f867a, CLOSE_END, ex, 0.018, ez);
      // The bed in the middle of the round end is left flat: a car turns over it
      disc(b, 0x4f7a38, 2, ex, 0.026, ez);
      this.put(ex, ez, b.build('close'));
      const board = signBoard([c.name.toUpperCase()], 2.2, 0.42, '#14532d', '#fef9c3');
      // On two posts beside the close, on the grass: as near the avenue as is clear of it (it leaves it at an angle)
      let [sx, sz] = [0, 0];
      for (let far = 7.4; far < 30; far += 0.8) {
        [sx, sz] = c.axis === 'z' ? [c.x + c.half + 2.6, c.z + c.dir * far] : [c.x + c.dir * far, c.z + c.half + 2.6];
        if ([-1.3, 1.3].every((o) => this.offTheRoads(sx + (c.axis === 'z' ? o : 0), sz + (c.axis === 'z' ? 0 : o)))) break;
      }
      const posts = new Builder();
      for (const o of [-0.95, 0.95]) posts.box(0x3a3f46, 0.07, 1.75, 0.07, sx + (c.axis === 'z' ? o : 0), 0, sz + (c.axis === 'z' ? 0 : o), { solid: false });
      this.put(ex, ez, posts.build('sign posts'));
      const face = c.axis === 'z' ? [0, -c.dir * 0.05] : [-c.dir * 0.05, 0];
      board.position.set(sx + face[0], 1.5, sz + face[1]);
      board.rotation.y = c.axis === 'z' ? (c.dir < 0 ? 0 : Math.PI) : (-c.dir * Math.PI) / 2;
      this.put(ex, ez, board);
    }
    const e = bananaAt(to);
    const b = new Builder();
    disc(b, PALE, 14.4, e.x, 0.013, e.z);
    disc(b, TAR, 12, e.x, 0.022, e.z);
    // A paved way from there to the door of each tower, with its forecourt
    for (const t of this.mine.town.bodies) {
      const [tx, tz] = [(t.minX + t.maxX) / 2 + t.front!.dx * 11, (t.minZ + t.maxZ) / 2 + t.front!.dz * 11];
      const long = Math.hypot(tx - e.x, tz - e.z);
      b.ground(PALE, t.maxX - t.minX + 4, t.maxZ - t.minZ + 4, (t.minX + t.maxX) / 2 + t.front!.dx * 4, 0.007, (t.minZ + t.maxZ) / 2 + t.front!.dz * 4);
      if (long > 12) b.ground(PALE, 4.2, long, (tx + e.x) / 2, 0.009, (tz + e.z) / 2, { yaw: Math.atan2(tx - e.x, tz - e.z) });
    }
    // Where the road from the gate comes into the avenue, a little askew: one sheet of tar over the corner
    const j = bananaAt(from);
    const corner = new Builder();
    disc(corner, TAR, 5.2, j.x + 0.3, 0.0205, j.z + 1);
    this.put(j.x, j.z, corner.build('avenue corner'));
    const g = bananaAt(GREEN.deg, GREEN.out);
    b.ground(PALE, GREEN.w, 2.4, g.x, 0.012, g.z + GREEN.d / 2 - 4).ground(PALE, 2.2, GREEN.d, g.x, 0.013, g.z);
    for (let k = -3; k <= 3; k++) {
      b.box(0x7a4f2e, 1.8, 0.09, 0.5, g.x + k * 9 + 4, 0.44, g.z + GREEN.d / 2 - 6.4, { solid: false });
      for (const s of [-0.7, 0.7]) b.box(0x3a3f46, 0.08, 0.44, 0.44, g.x + k * 9 + 4 + s, 0, g.z + GREEN.d / 2 - 6.4, { solid: false });
    }
    this.put(e.x, e.z, b.build('ocean parade'));
    // Lamps of its own along the avenue: low, with the wires under the ground
    const lamps: LampSpot[] = [];
    for (let d = from + 3, k = 0; d < to; d += 5.4, k++) {
      const p = bananaAt(d, (k % 2 ? 1 : -1) * (half + 1.9));
      if (this.mine.roads.some((r) => p.x > r.minX - 0.6 && p.x < r.maxX + 0.6 && p.z > r.minZ - 0.6 && p.z < r.maxZ + 0.6)) continue;
      const l = new Builder();
      l.cylinder(0x26292e, 0.07, 4.4, p.x, 0, p.z, { sides: 8, solid: false }).box(0xfff0cf, 0.42, 0.34, 0.42, p.x, 4.4, p.z, { glow: true }).box(0x26292e, 0.54, 0.08, 0.54, p.x, 4.74, p.z, { solid: false });
      this.solid('Lamp on Banana Island', p.x - 0.1, p.x + 0.1, p.z - 0.1, p.z + 0.1, 4.6, false, true);
      lamps.push({ x: p.x, y: 4.5, z: p.z });
      this.put(p.x, p.z, l.build('avenue lamp'));
    }
    // The closes have theirs: half way down, and by the round end
    for (const c of CLOSES) for (const u of [0.45, 1]) {
      const long = Math.abs(c.end - (c.axis === 'z' ? c.z : c.x));
      const s = u < 1 ? -1 : 1;
      const [d, o] = u < 1 ? [long * u, c.half + 0.8] : [long, CLOSE_END + 0.9];
      const [x, z] = c.axis === 'z' ? [c.x + s * o, c.z + c.dir * d] : [c.x + c.dir * d, c.z + s * o];
      if (this.obstructions.some((r) => x > r.minX - 0.3 && x < r.maxX + 0.3 && z > r.minZ - 0.3 && z < r.maxZ + 0.3)) continue;
      const l = new Builder();
      l.cylinder(0x26292e, 0.07, 4.4, x, 0, z, { sides: 8, solid: false }).box(0xfff0cf, 0.42, 0.34, 0.42, x, 4.4, z, { glow: true }).box(0x26292e, 0.54, 0.08, 0.54, x, 4.74, z, { solid: false });
      this.solid('Lamp on Banana Island', x - 0.1, x + 0.1, z - 0.1, z + 0.1, 4.6, false, true);
      lamps.push({ x, y: 4.5, z });
      this.put(x, z, l.build('close lamp'));
    }
    this.group.add(lampHalos(lamps, 3.2, 0xffd9a0));
    // Their light on the ground: the island is flat, the tar, the walks and the grass all within a hand of one another
    this.lightGround(lamps, 9, lamps.map((p) => ({ minX: p.x - 9, maxX: p.x + 9, minZ: p.z - 9, maxZ: p.z + 9, y: 0.05 })));
  }

  /** The houses on their plots, and who is at the gate of each */
  private settle(): void {
    this.gardens(this.houses.map((h) => h.plot), (i) => this.houses[i].address, 1711);
    this.houses.forEach((house, i) => {
      const p = house.plot;
      const marker = new THREE.Object3D();
      marker.position.set(house.x, 1, house.z);
      this.group.add(marker);
      const [ox, oz] = [Math.sin(p.yaw), Math.cos(p.yaw)];
      this.interactive.push({ mesh: marker, id: house.id, name: house.address, category: 'Banana Island · a home', description: `The home of ${house.owner}.`, interactionPoint: new THREE.Vector3(house.x + ox * 1.1, 0, house.z + oz * 1.1) });
      PlaceActions.register(house.id, { label: () => `🏡 ${house.address} · ${house.owner}`, run: (host) => this.ring(i, host) });
    });
  }

  /** The gatehouse on the Ikoyi side: two lanes under a white frame, barriers up, the name over them, guards inside */
  private buildGate(): void {
    const b = new Builder();
    const { x, z } = BANANA_GATE;
    const lamps: LampSpot[] = [];
    for (const s of [-1, 1]) {
      const px = x + s * 8.4;
      b.box(0xf4f2ec, 1.3, 6.2, 2.2, px, 0, z, { solid: false }).box(0xb9ad9b, 1.5, 1.1, 2.4, px, 0, z, { solid: false });
      this.solid('Gate of Banana Island', px - 0.75, px + 0.75, z - 1.2, z + 1.2, 6);
      // The barriers, up
      b.box(0x202327, 0.35, 1.05, 0.35, x + s * 5.6, 0, z + 1.6, { solid: false });
      b.box(0xdc2626, 0.1, 4.2, 0.1, x + s * 5.6, 1, z + 1.6, { roll: s * 0.12, solid: false });
      lamps.push({ x: px, y: 5.4, z: z + 1.4 });
    }
    b.box(0xf4f2ec, 18.4, 1.7, 2.6, x, 6.2, z, { solid: false }).box(0x3a3f47, 19, 0.22, 3.2, x, 7.9, z, { solid: false });
    // The guards' room beside it
    b.box(0xf4f2ec, 3.6, 3, 4, x + 11.6, 0, z, { solid: false }).box(0x86a9bd, 2.6, 1.1, 0.08, x + 11.6, 1.1, z + 2.02, { solid: false, pane: true }).box(0x86a9bd, 0.08, 1.1, 2.6, x + 9.78, 1.1, z, { solid: false, pane: true }).box(0x3a3f47, 4.2, 0.2, 4.6, x + 11.6, 3, z, { solid: false });
    this.solid('Gatehouse of Banana Island', x + 9.8, x + 13.4, z - 2, z + 2, 3.2, true);
    this.put(x, z, b.build('Banana Island Gate', { kept: true }), lampHalos(lamps, 3.4, 0xffd9a0));
    for (const side of [1, -1]) {
      const sign = signBoard(side > 0 ? ['BANANA ISLAND'] : ['IKOYI · VICTORIA ISLAND'], 10.5, 1.2, '#f4f2ec', '#14532d');
      sign.position.set(x, 7.05, z + side * 1.34);
      sign.rotation.y = side > 0 ? 0 : Math.PI;
      this.put(x, z, sign);
    }
  }

  /** At the gate: ring and see who is in, or ask about the house */
  private ring(index: number, host: import('../../destinations/PlaceActions').PlaceHost): void {
    const house = this.houses[index];
    const hour = host.hour();
    const late = hour >= 22 || hour < 6;
    host.ask({
      who: house.address,
      role: `Banana Island · ${house.owner}`,
      text: 'A high white wall, a black gate, a camera over it, the sound of a generator behind.',
      choices: [
        {
          label: '🔔 Ring at the gate',
          pick: () => {
            const done = host.director.perform({ id: `ring ${house.id}`, actor: host.actor, animation: { arms: 'reach' }, seconds: 1.4, effectAt: 0.5, effect: () => {
              if (late) host.say(`The gateman speaks through the grille: "${house.owner.split(' ').slice(-1)[0]} family don sleep. Come back tomorrow."`, 'info');
              else if (house.home) {
                host.backend.modifyNeed('social', 15);
                host.say(`The gateman lets you in. ${house.owner} comes out to the porch: "Welcome! Sit, have a malt." Social +15.`, 'success');
              } else host.say(`The gateman: "Oga no dey house. ${house.owner} travelled to London. Leave a message?"`, 'info');
            } });
            if (!done.ok && done.reason) host.say(done.reason, 'info');
          },
        },
        { label: '🏷️ Ask if it is for sale', pick: () => host.say(`"This house no be for sale." Houses on Banana Island change hands for ₦1.5 to ₦4 billion. Look in the Land app for plots to build your own.`, 'info') },
        { label: 'Walk on', pick: () => undefined },
      ],
    });
  }
}

/** A boulder of the bank: no two the same, the outer row lower in the water */
function rock(b: Builder, x: number, z: number, row: number, k: number): void {
  const n = Math.abs(k * 7919) % 97;
  const r = 0.75 + (n % 7) * 0.07;
  const g = new THREE.DodecahedronGeometry(r, 0).rotateY(n).rotateX(n * 0.7);
  g.scale(1.15, 0.8, 1);
  b.shape([0x6f6b64, 0x7d7870, 0x5f5b55, 0x87827a][n % 4], g, x + ((n % 5) - 2) * 0.12, (row ? -1.15 : -0.72) + (n % 4) * 0.06, z + ((n % 3) - 1) * 0.2, { solid: false });
}
