import * as THREE from 'three';
import { Builder, dropBoards, signBoard } from '../kit/ArchKit';
import { surf, waterSheet } from '../../graphics/Water';
import { forgetAtNight } from '../street/NightGlow';
import { openGround } from '../../materials/OpenGround';
import { seededRandom } from '../../graphics/MeshBaker';
import { markStillGroup } from '../../graphics/StillMatrices';
import { addPavement, addWater, addWayOverWater } from '../density/StreetLayout';
import type { Rect } from '../plan/CityPlan';
import type { Solid, Solids, Standing } from '../plan/Solids';
import { between, junctionsOf, strip, type GridRoad } from '../plan/GridRoads';
import { areaThings, type AreaThings } from './AreaLooks';
import type { Paint } from '../street/real/RealBlocks';
import type { InteractiveObject } from '../World';
import { ROADSIDE } from '../expressway/layout';
import { placeGround } from '../expressway/PlaceFrame';
import { Quarter, QUARTER_STYLE, SIGHT, type GroundLaid } from '../quarters/Quarter';
import { growTown, overlaps, streetGround, type StreetLook, type Town } from '../quarters/Grow';
import { plotRect, plotsAlong, type Plot } from '../quarters/Plots';
import { SOUTH_WATER } from '../south/SouthLayout';
import { GALLERY, LEKKI, LEKKI_AREAS, LEKKI_BEACH, LEKKI_LINK, LEKKI_NORTH, LEKKI_ROADS, LEKKI_SITES, LEKKI_TURN, LENGTH, LENGTHS, LINK_BRIDGE, NARROWS, TOLL_X, areaAt, isMain, lengthOf, northShore } from './LekkiLayout';

/**
 * The road to Epe (see LekkiLayout), 27 km of it. Only the lengths near the player are there at all: each is
 * planned, built, dressed in the photographs and made solid as the player comes to it, and put away again once
 * it is well behind, so the road costs a phone no more than Victoria Island does however long it is. What
 * stands in a length comes of its number alone, so it is the same every time.
 */

const PLACES = ROADSIDE.filter((p) => p.at);
/** What the road runs under at the toll gate, and the end of it */
const TOLL: Rect = { minX: TOLL_X - 16, maxX: TOLL_X + 16, minZ: LEKKI.z - 20, maxZ: LEKKI.z + 20 };
const THE_END: Rect = { minX: LEKKI.to - 24, maxX: LEKKI.to, minZ: LEKKI.z - 22, maxZ: LEKKI.z + 22 };

export interface LengthPlan { i: number; town: Town; plots: Plot[]; things: AreaThings }

type Kinds = StreetLook['kinds'];
/** What lines the expressway, place by place: towers at Ikate, low shops at Ajah, bush where the towns thin out */
const FRONTS: Record<string, Kinds> = {
  ikate: [[0.12, 'commercial', 3], [0.32, 'commercial', 5], [0.55, 'commercial', 7], [0.8, 'tower', 9], [0.95, 'tower', 13], [1, 'tower', 18]],
  'phase-1': [[0.2, 'commercial', 3], [0.55, 'commercial', 5], [0.8, 'commercial', 7], [0.97, 'tower', 9], [1, 'tower', 13]],
  jakande: [[0.35, 'commercial', 3], [0.9, 'tenement', 3], [1, 'commercial', 5]],
  agungi: [[0.45, 'commercial', 3], [0.85, 'commercial', 5], [1, 'commercial', 7]],
  chevron: [[0.4, 'commercial', 3], [0.75, 'commercial', 5], [0.95, 'commercial', 7], [1, 'tower', 9]],
  vgc: [[0.6, 'commercial', 3], [1, 'commercial', 5]],
  ikota: [[0.45, 'commercial', 3], [0.85, 'tenement', 3], [1, 'commercial', 5]],
  ajah: [[0.4, 'commercial', 3], [0.7, 'tenement', 2], [0.9, 'tenement', 4], [1, 'commercial', 5]],
  ogombo: [[0.5, 'commercial', 3], [0.9, 'tenement', 3], [1, 'commercial', 5]],
  sangotedo: [[0.45, 'commercial', 3], [0.8, 'tenement', 3], [1, 'tenement', 4]],
  awoyaya: [[0.4, 'tenement', 2], [0.75, 'commercial', 3], [1, 'tenement', 3]],
  bogije: [[0.6, 'tenement', 2], [1, 'commercial', 3]],
  eleko: [[0.55, 'tenement', 2], [0.9, 'commercial', 3], [1, 'tenement', 3]],
};
const COUNTRY: Kinds = [[0.75, 'tenement', 2], [1, 'commercial', 3]];
const TOWN: Kinds = [[0.3, 'commercial', 3], [0.65, 'commercial', 5], [0.88, 'commercial', 7], [0.97, 'tower', 9], [1, 'tower', 13]];
/** Painted all the one colour in the housing estate at Jakande, white in the new estates, every colour from Ajah on */
const PAINT: Record<string, Paint> = { jakande: [1.06, 0.98, 0.7], ikota: 'many', ajah: 'many', sangotedo: 'many', awoyaya: 'many', eputu: 'many', bogije: 'many', 'dangote-road': 'many', eleko: 'many', akodo: 'many' };
export const paintOf = (i: number): Paint | undefined => PAINT[areaAt(LEKKI.from + (i + 0.5) * LENGTH).id];
/** What the land is where nothing stands on it: swept yards in the towns, grass and bush beyond them and along both shores */
const groundOf = (i: number): 'town' | 'lawn' => {
  const a = areaAt(LEKKI.from + (i + 0.5) * LENGTH);
  return a.id === 'refinery' || a.id === 'free-zone' || (a.built >= 0.3 && !a.estate) ? 'town' : 'lawn';
};
/** From here to the lagoon, and from here to the sand, it is bush and coconuts */
const NORTH_BUSH = -56;
const SOUTH_BUSH = 622;

/** Lanes between the rows of houses only where there are houses on them, as far as the first and the last, or to the street they come from */
function trimLanes(town: Town, roads: readonly GridRoad[], x0: number, x1: number): void {
  const rows = new Map<number, Rect[]>();
  for (const r of town.lanes) rows.set(r.minZ, [...(rows.get(r.minZ) ?? []), r]);
  const streets = roads.filter((r) => r.axis === 'z');
  town.lanes = [];
  for (const row of rows.values()) {
    row.sort((a, b) => a.minX - b.minX);
    const runs: Rect[] = [];
    for (const r of row) {
      const last = runs[runs.length - 1];
      if (last && r.minX - last.maxX < 0.5) last.maxX = r.maxX;
      else runs.push({ ...r });
    }
    for (const run of runs) {
      const homes = town.bodies.filter((h) => h.maxX > run.minX && h.minX < run.maxX && h.maxZ > run.minZ - 9 && h.minZ < run.maxZ + 9);
      if (homes.length < 3 || homes.length < (run.maxX - run.minX) / 34) continue;
      let [a, b] = [Math.min(...homes.map((h) => h.minX)) - 1, Math.max(...homes.map((h) => h.maxX)) + 1];
      // On to the street at either end of it, or into the next length
      for (const st of streets) if (run.minZ > st.from - 4 && run.maxZ < st.to + 4) {
        const edge = st.halfRoad + st.walk;
        if (Math.abs(run.minX - st.fixed - edge) < 14) a = st.fixed + edge;
        if (Math.abs(st.fixed - edge - run.maxX) < 14) b = st.fixed - edge;
      }
      if (run.minX - x0 < 13) a = x0;
      if (x1 - run.maxX < 13) b = x1;
      for (let x = a; x < b - 0.5; x += 8) town.lanes.push({ minX: x, maxX: Math.min(b, x + 8), minZ: run.minZ, maxZ: run.maxZ });
    }
  }
}

/** The ends of the side streets that lead nowhere: a barrier stands across them */
export function deadEnds(roads: readonly GridRoad[]): Array<{ road: GridRoad; at: number }> {
  const out: Array<{ road: GridRoad; at: number }> = [];
  for (const road of roads) {
    if (isMain(road) || road.drawn) continue;
    for (const [k, at] of [road.from, road.to].entries()) {
      if (road.goesOn?.[k] || (road.id === 'eleko' && k === 1) || (road.id === 'elegushi' && k === 1) || (road.id.startsWith('admiralty-way') && at === NARROWS.to)) continue;
      const [x, z] = road.axis === 'z' ? [road.fixed, at] : [at, road.fixed];
      const met = roads.some((o) => o !== road && o.axis !== road.axis && Math.abs((o.axis === 'z' ? x : z) - o.fixed) < o.halfRoad + o.walk && (o.axis === 'z' ? z : x) > o.from - 9 && (o.axis === 'z' ? z : x) < o.to + 9);
      if (!met) out.push({ road, at: at + (k ? 0.6 : -0.6) });
    }
  }
  return out;
}

/** What stands in a length */
export function planLength(i: number): LengthPlan {
  const roads = LEKKI_ROADS[i];
  const [x0, x1] = [LEKKI.from + i * LENGTH, LEKKI.from + (i + 1) * LENGTH];
  const here = (r: Rect) => r.maxX > x0 && r.minX < x1;
  const area = areaAt((x0 + x1) / 2);
  const { built, estate } = area;
  const open = built < 0.3;
  const works = area.id === 'free-zone';
  const mainLook: StreetLook = {
    kinds: open ? COUNTRY : FRONTS[area.id] ?? TOWN,
    // (no paved ground before them out in the country: grass comes up to the pavement)
    back: open ? 2.9 : 4.9, built: works ? 0.08 : built * 0.95, gap: open ? 14 : 4, trees: works ? 40 : open ? 13 : 26,
  };
  const side: StreetLook = { kinds: [[0.45, 'tenement', 2], [0.8, 'tenement', 3], [1, 'commercial', 3]], back: 2.6, built: estate ? 0 : built, gap: 2, trees: 22 };
  const places = PLACES.map((p) => placeGround(p)).filter(here);
  const closed = [...PLACES.map((p) => placeGround(p, 4)).filter(here), ...[TOLL, THE_END, ...LEKKI_SITES].filter(here), ...streetGround(roads)];
  const things = areaThings(i, roads, closed);
  const keepOut = [...closed, ...things.keepOut];
  const north = northShore(x0 + 1);
  // (Victoria Island's own ground ends at 1080)
  const onLand = (r: Rect) => r.minX > Math.max(x0 + 2, 1082) && r.maxX < x1 - 2 && r.minZ > north + 8 && r.maxZ < LEKKI_BEACH.from - 8;
  const town = growTown({
    seed: 2600 + i, roads, looks: Object.fromEntries(roads.map((r) => [r.id, isMain(r) ? mainLook : side])), keepOut, noTrees: [...places, ...things.noTrees, ...things.paved, ...things.lakes], onLand, within: [x0, x1],
    shoreside: (road, s) => isMain(road) && s < 0 && x1 <= NARROWS.to + 1,
    rows: {
      x0: x0 + 4, x1: x1 - 4, z0: Math.max(-40, north + 9), z1: 610, built: works ? 0.1 : area.id === 'jakande' ? 0.8 : estate ? built * 0.3 : built * 0.62, trees: area.id === 'refinery' ? 0 : works ? 0.12 : 0.24,
      // (out in the country thick by the road, thinner behind; coconuts toward the ocean)
      palms: open ? 0.55 : 0.35, thick: open && !works ? (z) => (Math.abs(z - LEKKI.z) < 95 ? 2.6 : z > 540 ? 1.8 : 0.9) : undefined,
      kinds: works ? [[1, 'commercial', 3]] : area.id === 'jakande' ? [[1, 'tenement', 3]] : [[0.4, 'tenement', 2], [0.85, 'tenement', 3], [1, 'commercial', 3]],
    },
  });
  town.paved.push(...things.paved);
  town.mouths.push(...things.mouths);
  trimLanes(town, roads, x0, x1);
  // Big houses behind their walls down the streets of the estates, and here and there in the towns
  const rand = seededRandom(3100 + i);
  const taken: Rect[] = [...keepOut, ...town.bodies, ...town.paved];
  const plots: Plot[] = [];
  const junctions = junctionsOf(roads);
  if ((!open || estate) && area.id !== 'jakande') for (const road of roads) {
    if (isMain(road)) continue;
    for (const s of [-1, 1] as const) {
      const off = road.halfRoad + road.walk + 0.3;
      for (const [a, b] of between(road, junctions, 4, s)) {
        const list = plotsAlong({
          from: a, to: b, rand, last: { design: -1 }, free: (r) => onLand(r) && !taken.some((t) => overlaps(t, r, 0.1)),
          at: (u) => (road.axis === 'z' ? { x: road.fixed + s * off, z: u } : { x: u, z: road.fixed + s * off }),
          yaw: road.axis === 'z' ? (-s * Math.PI) / 2 : s > 0 ? Math.PI : 0,
        });
        for (const p of list) taken.push(plotRect(p, -p.width / 2, p.width / 2, 0, p.depth));
        plots.push(...list);
      }
    }
  }
  // (a tree grown in what is now somebody's garden goes)
  town.trees = town.trees.filter(({ at }) => !plots.some((p) => { const r = plotRect(p, -p.width / 2, p.width / 2, 0, p.depth); return at.x > r.minX && at.x < r.maxX && at.z > r.minZ && at.z < r.maxZ; }));
  // Coconuts between the last houses and the sand, bush along the lagoon
  const clear = (x: number, z: number) => ![...keepOut, ...town.bodies].some((t) => x > t.minX - 1.5 && x < t.maxX + 1.5 && z > t.minZ - 1.5 && z < t.maxZ + 1.5);
  for (const [z0, z1, each, palms] of [[626, 699, 11, 0.92], ...(north === LEKKI_NORTH ? [[LEKKI_NORTH + 6, -62, 10, 0.3]] : [])]) for (let x = Math.max(x0, 1084) + 3; x < x1 - 2; x += each * (0.5 + rand())) {
    const z = z0 + rand() * (z1 - z0);
    if (clear(x, z)) town.trees.push({ tree: { kind: rand() < palms ? 'palm' : 'almond', x: 0, z: 0, size: 0.8 + rand() * 0.5 }, at: new THREE.Vector3(x, 0, z) });
  }
  if (i === LENGTHS - 1) for (let k = 0; k < 150; k++) {
    const [x, z] = [LEKKI.to + 8 + rand() * 300, LEKKI.z + (k % 2 ? 1 : -1) * (15 + rand() ** 1.6 * 260)];
    town.trees.push({ tree: { kind: rand() < 0.3 ? 'palm' : 'almond', x: 0, z: 0, size: 0.85 + rand() * 0.55 }, at: new THREE.Vector3(x, 0, z) });
  }
  return { i, town, plots, things };
}

/** A board on a gantry over the side of the road the traffic going `dir` along it is on */
function gantry(q: LekkiLength, x: number, dir: 1 | -1, lines: string[], solid: (r: Rect) => void): void {
  const b = new Builder();
  const half = x < TOLL_X ? 9 : LEKKI.half;
  const post = LEKKI.z + dir * (half + LEKKI.walk - 0.5);
  b.box(0x6b7280, 0.3, 7.6, 0.3, x, 0, post, { solid: false }).box(0x6b7280, 0.28, 0.28, half + LEKKI.walk - 1, x, 7.3, (post + LEKKI.z + dir) / 2, { solid: false });
  solid({ minX: x - 0.2, maxX: x + 0.2, minZ: post - 0.2, maxZ: post + 0.2 });
  const board = signBoard(lines, 9.6, 2.3, '#166534');
  board.position.set(x - dir * 0.2, 6.2, LEKKI.z + dir * 5.8);
  board.rotation.y = (-dir * Math.PI) / 2;
  q.put(x, LEKKI.z, b.build('sign gantry'), board);
}

export class LekkiLength extends Quarter {
  private readonly x0: number;
  public readonly i: number;
  /** What is still to be done of building it, a step at a time so that no frame of a drive waits for the whole */
  private readonly steps: Array<() => void>;

  /** `plain`: its buildings drawn as plain blocks (until the photographs have come) */
  constructor(plan: LengthPlan, plain: boolean) {
    const { i, town, plots, things } = plan;
    const x0 = LEKKI.from + i * LENGTH;
    const area = areaAt(x0 + LENGTH / 2);
    super(area.name, LEKKI_ROADS[i], town);
    this.i = i;
    this.x0 = x0;
    this.steps = [
      () => this.layShores(),
      () => this.layStreets(i === LENGTHS - 1 ? [LEKKI_TURN] : []),
      () => this.gardens(plots, () => `House in ${area.name}`, 4000 + i * 100),
      () => this.stand(undefined, plain),
      () => this.known(things),
      () => this.signs(),
    ];
  }

  /** Does the next step of building it. True once it is whole */
  public build(): boolean {
    this.steps.shift()?.();
    if (this.steps.length) return false;
    markStillGroup(this.group);
    return true;
  }

  /** What the place ahead is called, for whoever comes from either side */
  private signs(): void {
    const { i, x0 } = this;
    const pole = (r: Rect) => this.solid('Sign gantry', r.minX, r.maxX, r.minZ, r.maxZ, 7.6, false, true);
    LEKKI_AREAS.forEach((a, k) => {
      if (k === 0 || lengthOf(a.from) !== i) return;
      const x = Math.min(Math.max(a.from, x0 + 12), x0 + LENGTH - 12);
      const on = LEKKI_AREAS.slice(k + 1).filter((n) => !n.estate).slice(0, 2).map((n) => n.name);
      gantry(this, x, 1, [a.name.toUpperCase(), on.length ? on.join(' · ') : 'Dangote Refinery · Epe'], pole);
      const back = LEKKI_AREAS[k - 1];
      // (only what is still ahead that way)
      const west = [['Sangotedo', 12600], ['Ajah', 9900], ['Lekki', 3700]].filter(([, end]) => back.from > (end as number)).map(([name]) => name).slice(0, 2);
      gantry(this, x + 6, -1, [back.name.toUpperCase(), [...west, 'Victoria Island', ...(west.length ? [] : ['Ikoyi · Ikeja'])].join(' · ')], pole);
    });
    for (const { road, at } of deadEnds(this.roads)) this.closeOff(road, at);
    if (i === LENGTHS - 1) this.endOfTheRoad();
  }

  /** What this place is known by: its market, its gates, its lakes, its tanks */
  private known(it: AreaThings): void {
    for (const { owner, r, height, structure } of it.solids) this.solid(owner, r.minX, r.maxX, r.minZ, r.maxZ, height, structure);
    for (const t of it.things) this.later(t.x, t.z, t.make);
    for (const r of it.lakes) {
      const b = new Builder();
      const [w, d, x, z] = [r.maxX - r.minX, r.maxZ - r.minZ, (r.minX + r.maxX) / 2, (r.minZ + r.maxZ) / 2];
      for (const s of [-1, 1]) b.box(0x8a7f63, w + 1.6, 0.16, 0.8, x, -0.05, z + s * (d / 2 + 0.4), { solid: false }).box(0x8a7f63, 0.8, 0.16, d, x + s * (w / 2 + 0.4), -0.05, z, { solid: false });
      this.put(x, z, b.build('bank of the lake'), waterSheet(w, d, x, 0.012, z, 0x34544c));
    }
  }

  /** The land, the sand and the surf on the ocean, the bank on the lagoon, and the water both sides */
  private layShores(): void {
    const [x0, x1] = [this.x0, this.x0 + LENGTH];
    const mid = (x0 + x1) / 2;
    const north = northShore(x0 + 1);
    const y = SOUTH_WATER.y;
    const sheet = (z0: number, z1: number, y0: number, y1: number, kind: 'town' | 'sand' | 'lawn', name: string) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(LENGTH, Math.hypot(z1 - z0, y1 - y0), 8, Math.max(1, Math.round((z1 - z0) / 40))).rotateX(-Math.PI / 2 + Math.atan2(y0 - y1, z1 - z0)), openGround(kind));
      m.position.set(mid, (y0 + y1) / 2, (z0 + z1) / 2);
      m.name = name;
      m.receiveShadow = true;
      m.userData.surface = true;
      this.group.add(m);
    };
    const ground = groundOf(this.i);
    const [n, s] = ground === 'lawn' ? [north, LEKKI_BEACH.from] : [Math.max(north, NORTH_BUSH), SOUTH_BUSH];
    if (n > north) sheet(north, n, -0.04, -0.04, 'lawn', 'lekki');
    sheet(n, s, -0.04, -0.04, ground, 'lekki');
    if (s < LEKKI_BEACH.from) sheet(s, LEKKI_BEACH.from, -0.04, -0.04, 'lawn', 'lekki');
    sheet(LEKKI_BEACH.from, LEKKI_BEACH.surf, 0, 0, 'sand', 'the beach');
    sheet(LEKKI_BEACH.surf, LEKKI_BEACH.surf + 11, 0, -1.7, 'sand', 'the beach');
    this.group.add(surf(x0, x1, LEKKI_BEACH.surf, 0, LEKKI_BEACH.surf + (11 * -y) / 1.7, y));
    this.solid('The surf', x0, x1, LEKKI_BEACH.surf + 0.4, LEKKI_BEACH.surf + 1, 1);
    // (off Victoria Island the ocean and the lagoon are drawn already)
    if (x0 >= SOUTH_WATER.maxX - LENGTH / 2) this.group.add(waterSheet(LENGTH, 760, mid, y - 0.004, LEKKI_BEACH.surf + 376, 0x2a4c46));
    if (north === LEKKI_NORTH) {
      sheet(north - 9, north, -1.5, -0.04, 'lawn', 'the bank');
      this.solid('Lagoon shore', x0, x1, north - 1, north - 0.4, 1);
      this.group.add(waterSheet(LENGTH, 700, mid, y - 0.004, north - 346, 0x34544c));
    }
  }

  /** Beyond the refinery the road goes on to Epe, for others */
  private endOfTheRoad(): void {
    const x = LEKKI.to - 3;
    const e = new Builder();
    for (let z = LEKKI.z - 16, k = 0; z <= LEKKI.z + 16; z += 2, k++) e.box(k % 2 ? 0xf8fafc : 0xdc2626, 0.4, 0.95, 1.96, x, 0, z, { solid: false });
    for (const z of [LEKKI.z - 4, LEKKI.z + 4]) e.box(0x57534e, 0.2, 4.2, 0.2, x + 1.4, 0, z, { solid: false });
    // On past the barrier: the tar runs away into the bush
    const far = 330;
    const bush = new THREE.Mesh(new THREE.PlaneGeometry(far, LEKKI_BEACH.from - LEKKI_NORTH, 6, 12).rotateX(-Math.PI / 2), openGround('lawn'));
    bush.position.set(LEKKI.to + far / 2, -0.04, (LEKKI_BEACH.from + LEKKI_NORTH) / 2);
    bush.name = 'on to Epe';
    bush.receiveShadow = true;
    bush.userData.surface = true;
    this.group.add(bush);
    e.ground(QUARTER_STYLE.asphalt, far, LEKKI.half * 2, LEKKI.to + far / 2, 0.012, LEKKI.z);
    for (let u = 6; u < far; u += 10) for (const o of [-4.5, 0, 4.5]) e.ground(0xe8eaec, 4, 0.14, LEKKI.to + u, 0.017, LEKKI.z + o);
    this.solid('End of the road', x - 0.4, x + 0.4, LEKKI.z - 30, LEKKI.z + 30, 1);
    const board = signBoard(['EPE · IJEBU ODE', 'Road works ahead: turn back here'], 9, 2.2, '#166534');
    board.position.set(x + 1.25, 3.4, LEKKI.z);
    board.rotation.y = -Math.PI / 2;
    this.put(x, LEKKI.z, e.build('road end'), board);
  }

  protected override alsoLaid(at: (r: Rect) => GroundLaid): void {
    if (this.i === LENGTHS - 1) at(LEKKI_TURN).road.push(LEKKI_TURN);
  }

  /** (all its pavements are known from the start: see LekkiRoad) */
  protected override pave(): void {}

  protected near(x: number, _z: number): boolean {
    return x > this.x0 - SIGHT && x < this.x0 + LENGTH + SIGHT;
  }
}

/** Where the islands of the toll gate are, out from the middle, and the lanes between them */
const TOLL_ISLANDS = [0, 4.55, 8.1, 11.9];
const TOLL_LANES = [2.7, 6.4, 9.9];

/** The toll gate, the narrow land it stands on, the bridge from Ikoyi, and the Nike Art Gallery: there from the start */
export class LekkiGate extends Quarter {
  /** What can be pressed there */
  public readonly interactive: InteractiveObject[] = [];

  constructor() {
    super('Lekki Toll Gate', [LEKKI_LINK], { bodies: [], trees: [], yards: [], paved: [], mouths: [], lanes: [] });
    this.tollGate();
    this.linkBridge();
    this.shores();
    this.gallery();
    markStillGroup(this.group);
  }

  protected near(x: number, z: number): boolean {
    return x > LINK_BRIDGE.from - SIGHT && x < GALLERY.x + SIGHT && z > -900;
  }

  /** Five floors in white, bands of mosaic between the windows, the name down the front, bronze and carved figures at the door */
  private gallery(): void {
    const { x: X, z: Z, half, deep } = GALLERY;
    const b = new Builder();
    const front = X - half;
    const H = 17.5;
    const tiles = [0xb45309, 0x1d4ed8, 0xca8a04, 0x9f1239, 0x15803d, 0xf5f0e6];
    b.box(0xf5f0e6, half * 2, H, deep * 2, X, 0, Z, { solid: false }).box(0xe0d7c5, half * 2 + 0.7, 0.5, deep * 2 + 0.7, X, H, Z, { solid: false });
    for (let f = 0; f < 5; f++) {
      const y = f * 3.5;
      for (let k = -4; k <= 4; k++) if (f > 0 || Math.abs(k) > 1) b.box(0x24323f, 0.1, 1.7, 1.5, front - 0.02, y + 1.1, Z + k * 2.6, { pane: true, solid: false }).box(0xffffff, 0.18, 0.1, 1.8, front - 0.06, y + 1, Z + k * 2.6, { solid: false });
      // The mosaic: a run of small squares in the colours of adire and beads
      if (f > 0) for (let k = 0; k < 40; k++) b.box(tiles[(k * 7 + f * 3) % 6], 0.12, 0.28 + ((k + f) % 3) * 0.12, 0.56, front - 0.05, y - 0.05, Z - deep + 0.6 + k * 0.585, { solid: false });
    }
    // The other three sides: windows floor by floor, and a great panel of mosaic down the back
    for (const s of [-1, 1]) for (let f = 0; f < 5; f++) {
      for (let k = -2; k <= 2; k++) b.box(0x24323f, 1.5, 1.7, 0.1, X + k * 3.3, f * 3.5 + 1.1, Z + s * (deep + 0.02), { pane: true, solid: false }).box(0xffffff, 1.8, 0.1, 0.18, X + k * 3.3, f * 3.5 + 1, Z + s * (deep + 0.06), { solid: false });
      if (f > 0) for (let k = 0; k < 30; k++) b.box(tiles[(k * 5 + f * 2 + (s > 0 ? 1 : 0)) % 6], 0.56, 0.28 + ((k + f) % 3) * 0.12, 0.12, X - half + 0.6 + k * 0.578, f * 3.5 - 0.05, Z + s * (deep + 0.05), { solid: false });
    }
    for (let y = 0; y < 14; y++) for (let k = 0; k < 14; k++) b.box(tiles[(k * k + y * 3 + Math.floor(k / 3) * y) % 6], 0.12, 0.92, 0.92, X + half + 0.05, 1.6 + y, Z - 6.5 + k, { solid: false });
    for (const s of [-1, 1]) for (let f = 0; f < 5; f++) b.box(0x24323f, 0.1, 1.7, 1.5, X + half + 0.02, f * 3.5 + 1.1, Z + s * 9.6, { pane: true, solid: false });
    // The way in, under a canopy on carved posts
    b.box(0x5b3a1e, 0.16, 2.7, 2.6, front - 0.06, 0, Z, { solid: false }).box(0xe0d7c5, 3, 0.22, 6, front - 1.5, 3.1, Z, { solid: false });
    for (const s of [-1, 1]) {
      for (let k = 0; k < 6; k++) b.cylinder([0x5b3a1e, 0x7a4f2a][k % 2], 0.2 + (k % 2) * 0.07, 0.52, front - 2.7, k * 0.52, Z + s * 2.6, { sides: 9, solid: false });
      this.solid('Nike Art Gallery', front - 2.95, front - 2.45, Z + s * 2.6 - 0.25, Z + s * 2.6 + 0.25, 3);
      // A figure on a plinth: robe, shoulders, head and gele
      const [fx, fz] = [front - 2.2, Z + s * 7];
      b.box(0x8d857a, 1.1, 0.7, 1.1, fx, 0, fz, { solid: false }).cone(0x8a5a2b, 0.55, 2.1, fx, 0.7, fz, 12).cylinder(0x8a5a2b, 0.3, 0.6, fx, 2.0, fz, { sides: 10, solid: false }).shape(0x8a5a2b, new THREE.SphereGeometry(0.24, 12, 9), fx, 2.85, fz, { solid: false }).cone(0x9c6a35, 0.38, 0.5, fx, 2.98, fz, 9);
      this.solid('Bronze figure', fx - 0.55, fx + 0.55, fz - 0.55, fz + 0.55, 3);
    }
    this.solid('Nike Art Gallery', front, X + half, Z - deep, Z + deep, H, true);
    const board = signBoard(['NIKE ART GALLERY', 'Adire · Beads · Bronze · Paintings'], 11, 1.9, '#7c2d12', '#fff7ed');
    board.position.set(front - 0.2, H - 2.1, Z);
    board.rotation.y = -Math.PI / 2;
    const built = b.build('nike art gallery');
    this.put(X, Z, built, board);
    this.interactive.push({
      mesh: built, id: 'nike-art-gallery', name: 'Nike Art & Contemporary African Studio', category: 'Arts & Culture',
      description: 'Legendary 5-story cultural gallery showcasing handmade Adire batiks, beadwork, and bronze masterpieces.',
      interactionPoint: new THREE.Vector3(front - 3.4, 0, Z),
    });
  }

  private tollGate(): void {
    const [X, Z] = [TOLL_X, LEKKI.z];
    const b = new Builder();
    const wide = 38;
    // A roof on posts over every lane, a booth beside each, its arm up: cars pay by their tag as they pass
    b.box(0xe5e7eb, 12, 0.8, wide, X, 6.4, Z, { solid: false }).box(0x16a34a, 12.3, 0.3, wide + 0.3, X, 7.2, Z, { solid: false });
    for (const z of [-17, 0, 17]) for (const dx of [-4, 4]) b.cylinder(0x9ca3af, 0.3, 6.4, X + dx, 0, Z + z, { sides: 10, solid: false });
    // The islands between the lanes, each lane with its machine, its bar and its light; a booth in the middle and at each edge
    for (const s of [-1, 1]) {
      TOLL_ISLANDS.forEach((off, k) => {
        const z = Z + s * off;
        const thin = k > 0 && k < TOLL_ISLANDS.length - 1;
        const wide = thin ? 0.44 : 1.5;
        if (k === 0 && s < 0) return;
        b.box(0xb9b4a8, 15, 0.24, wide, X, 0, z, { solid: false });
        for (let u = -7.4; u < 7.5; u += 1.2) b.box(0xf2c230, 0.6, 0.02, wide + 0.02, X + u, 0.24, z, { solid: false });
        // Yellow and black drums at either end of it
        for (const e of [-1, 1]) for (let y = 0; y < 3; y++) b.cylinder(y % 2 ? 0x15181d : 0xf2c230, Math.min(0.36, wide / 2 + 0.1), 0.34, X + e * 7.6, y * 0.34, z, { sides: 12, solid: false });
        if (thin) b.box(0x374151, 0.7, 1.35, 0.36, X - s * 1.6, 0.24, z, { solid: false }).box(0x67e8f9, 0.42, 0.26, 0.38, X - s * 1.6, 1.15, z, { glow: true, solid: false });
        else {
          b.box(0xf1f5f9, 2.7, 1.15, 1.36, X, 0.24, z, { solid: false }).box(0x16324a, 2.6, 1.15, 1.26, X, 1.39, z, { pane: true, solid: false }).box(0x15803d, 3, 0.18, 1.62, X, 2.54, z, { solid: false });
          for (const e of [-1, 1]) b.box(0xf1f5f9, 0.12, 1.15, 1.34, X + e * 1.32, 1.39, z, { solid: false });
        }
        this.obstructions.push({ owner: thin ? 'Toll island' : 'Toll booth', minX: X - 7.6, maxX: X + 7.6, minZ: z - wide / 2, maxZ: z + wide / 2, height: thin ? 1.6 : 2.7, structure: false, between: true });
      });
      // Over each lane its light and its number, beside it its bar, standing up
      TOLL_LANES.forEach((off, k) => {
        const z = Z + s * off;
        const post = Z + s * TOLL_ISLANDS[k + 1];
        b.box(0x111827, 0.2, 0.9, 1.9, X - s * 5.7, 5.35, z, { solid: false }).box(0x22c55e, 0.06, 0.5, 0.5, X - s * 5.84, 5.55, z - 0.5, { glow: true, solid: false }).box(0xf8fafc, 0.06, 0.5, 0.75, X - s * 5.84, 5.55, z + 0.4, { glow: true, solid: false });
        b.box(0x9ca3af, 0.36, 1.05, 0.36, X + s * 3.4, 0.24, post, { solid: false });
        for (let q = 0; q < 6; q++) b.box(q % 2 ? 0xf8fafc : 0xdc2626, 0.09, 0.52, 0.12, X + s * 3.4, 1.1 + q * 0.5, post - s * (0.04 + q * 0.05), { solid: false });
      });
      for (const d of [-4, 4]) this.solid('Toll plaza column', X + d - 0.3, X + d + 0.3, Z + s * 17 - 0.3, Z + s * 17 + 0.3, 6.4);
      const board = signBoard(['LEKKI TOLL PLAZA', 'eTag lanes · cars ₦400 · pay as you pass'], 20, 2.3, '#166534');
      board.position.set(X - s * 6.2, 6.8, Z);
      board.rotation.y = (-s * Math.PI) / 2;
      this.put(X, Z, board);
    }
    this.put(X, Z, b.build('toll plaza'));
  }

  protected override alsoLaid(at: (r: Rect) => GroundLaid): void {
    const L = LINK_BRIDGE;
    for (const s of [-1, 1]) for (let x = L.from; x < L.to; x += 6) {
      const [c, d] = [L.z + s * (L.half + 0.25), L.z + s * (L.half + L.walk)];
      const r = { minX: x, maxX: Math.min(L.to, x + 6), minZ: Math.min(c, d), maxZ: Math.max(c, d) };
      at(r).walk.push(r);
    }
  }

  /** A deck on piers, a tall tower with its legs either side of the road, and the cables fanned from it */
  private linkBridge(): void {
    const L = LINK_BRIDGE;
    const out = L.half + L.walk;
    const top = QUARTER_STYLE.top;
    const b = new Builder();
    const road = new Builder();
    const long = L.to - L.from;
    const mid = (L.from + L.to) / 2;
    road.box(QUARTER_STYLE.asphalt, long, 0.012, L.half * 2, mid, 0, L.z, { solid: false });
    for (let x = L.from + 2; x < L.to - 2; x += 6) road.ground(0xf8fafc, 3, 0.16, x + 1.5, 0.016, L.z);
    for (const s of [-1, 1]) {
      for (let x = L.from + 4; x < L.to - 3; x += 10) road.ground(0xf8fafc, 4, 0.14, x + 2, 0.016, L.z + s * 4.1);
      road.ground(0xf8fafc, long, 0.15, mid, 0.016, L.z + s * (L.half - 0.38));
      b.box(QUARTER_STYLE.pavement, long, top, L.walk, mid, 0, L.z + s * (L.half + L.walk / 2), { solid: false }).box(QUARTER_STYLE.kerb, long, top + 0.02, 0.25, mid, 0, L.z + s * (L.half + 0.12), { solid: false });
      addPavement(L.from, L.to, L.z + Math.min(s * L.half, s * out), L.z + Math.max(s * L.half, s * out), top);
      const [a, c] = [L.shoreWest, L.shoreEast];
      const z = L.z + s * (out + 0.15);
      b.box(0xbdb9b0, c - a, 0.95, 0.3, (a + c) / 2, 0, z, { solid: false }).box(0xa8a398, c - a, 0.9, 0.5, (a + c) / 2, -0.85, z, { solid: false }).box(0x64748b, c - a, 0.08, 0.08, (a + c) / 2, 1.16, z, { solid: false });
      for (let x = a + 1; x < c; x += 4) b.box(0x64748b, 0.08, 0.26, 0.08, x, 0.94, z, { solid: false });
      this.solid('Parapet of the bridge', a - 0.3, c + 0.3, z - 0.2, z + 0.2, 1.3);
      for (let x = L.from + 20; x < L.to - 6; x += 32) {
        const pz = L.z + s * (L.half + 0.6);
        b.cylinder(0x6b7280, 0.1, 7.6, x, top, pz, { sides: 8, solid: false }).box(0x6b7280, 0.1, 0.1, 1.9, x, top + 7.5, pz - s * 0.9, { solid: false }).box(0xfff3c4, 0.3, 0.12, 0.6, x, top + 7.42, pz - s * 1.7, { glow: true });
        this.solid('Lamp on the bridge', x - 0.12, x + 0.12, pz - 0.12, pz + 0.12, 7.6, false, true);
      }
    }
    b.box(0x8a857b, L.shoreEast - L.shoreWest, 0.35, out * 2, (L.shoreEast + L.shoreWest) / 2, -0.38, L.z, { solid: false });
    for (let x = L.shoreWest + 14; x < L.shoreEast - 6; x += 24) if (Math.abs(x - L.pylon) > 14) b.box(0x8f8b82, 1.8, 2.2, out * 2 - 1, x, -2.7, L.z, { solid: false });
    // The tower: two legs that lean together over the road, a beam under the deck and two above
    const H = 62;
    const [foot, head] = [out + 1.6, 3];
    for (const s of [-1, 1]) {
      const [y0, y1] = [-2.5, H];
      const lean = Math.atan2(foot - head, y1 - y0);
      const leg = new THREE.BoxGeometry(3, Math.hypot(foot - head, y1 - y0), 2.2).rotateX(-s * lean);
      b.shape(0xe7e5e0, leg, L.pylon, (y0 + y1) / 2, L.z + (s * (foot + head)) / 2, { solid: false });
      this.solid('Tower of the bridge', L.pylon - 1.6, L.pylon + 1.6, L.z + s * foot - 1.3, L.z + s * foot + 1.3, 20);
    }
    b.box(0xe7e5e0, 3.4, 9, head * 2 + 2.6, L.pylon, H - 6, L.z, { solid: false }).box(0xe7e5e0, 2.4, 2, 15, L.pylon, 27, L.z, { solid: false }).box(0x8f8b82, 9, 1.6, foot * 2 + 7, L.pylon, -2.6, L.z, { solid: false });
    const up = new THREE.Vector3(0, 1, 0);
    for (const s of [-1, 1]) for (const d of [-1, 1]) for (let k = 0; k < 11; k++) {
      const from = new THREE.Vector3(L.pylon, H - 2 - k * 1.7, L.z + s * (head - 0.6));
      const to = new THREE.Vector3(L.pylon + d * (18 + k * 15), 0.9, L.z + s * (out - 0.2));
      const way = to.clone().sub(from);
      const cable = new THREE.CylinderGeometry(0.11, 0.11, way.length(), 5, 1, true).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, way.clone().normalize()));
      const at = from.add(to).multiplyScalar(0.5);
      b.shape(0xf1f5f9, cable, at.x, at.y, at.z, { solid: false });
    }
    const drawn = b.build(L.name);
    const tar = road.build('bridge road');
    this.drawnGround.push(tar);
    this.group.add(tar, drawn);
    this.interactive.push({
      mesh: drawn, id: 'lekki-bridge', name: 'Lekki-Ikoyi Cable-Stayed Link Bridge & Toll Plaza', category: 'Infrastructure Landmark',
      description: 'Iconic suspension bridge connecting Ikoyi to Admiralty Way, Lekki Phase 1. Scenic coastal expressway.',
      interactionPoint: new THREE.Vector3(L.from + 6, 0, L.z + L.half + 1.4),
    });
    for (const [x, dir, lines] of [[L.from - 6, 1, ['LEKKI PHASE 1', 'Admiralty Way · Ajah · Epe']], [L.to + 4, -1, ['IKOYI', 'Bourdillon Road · Victoria Island · Lagos Island']]] as Array<[number, 1 | -1, string[]]>) {
      const post = L.z + dir * (out + 0.6);
      const g = new Builder();
      g.box(0x6b7280, 0.3, 7.6, 0.3, x, 0, post, { solid: false }).box(0x6b7280, 0.28, 0.28, out + 1, x, 7.3, L.z + (dir * out) / 2, { solid: false });
      this.solid('Sign gantry', x - 0.2, x + 0.2, post - 0.2, post + 0.2, 7.6, false, true);
      const board = signBoard(lines, 8.4, 2.1, '#166534');
      board.position.set(x - dir * 0.2, 6.2, L.z + dir * 4.8);
      board.rotation.y = (-dir * Math.PI) / 2;
      this.put(x, L.z, g.build('sign gantry'), board);
    }
  }

  /** The quay along the narrow land by the toll gate, and down the west side of Phase 1 */
  private shores(): void {
    const y = SOUTH_WATER.y;
    const b = new Builder();
    const N = NARROWS;
    const wall = (minX: number, maxX: number, minZ: number, maxZ: number) => {
      const [w, d] = [maxX - minX, maxZ - minZ];
      b.box(0x9a958a, w, 3, d, (minX + maxX) / 2, y - 2, (minZ + maxZ) / 2, { solid: false });
      for (let u = 0; u < Math.max(w, d); u += 4) b.box(0xe5e7eb, 0.09, 1, 0.09, w > d ? minX + u : maxX + 0.5, 0, w > d ? maxZ + 0.5 : minZ + u, { solid: false });
      for (const h of [0.5, 0.92]) b.box(0xe5e7eb, w > d ? w : 0.06, 0.06, w > d ? 0.06 : d, w > d ? (minX + maxX) / 2 : maxX + 0.5, h, w > d ? maxZ + 0.5 : (minZ + maxZ) / 2, { solid: false });
      this.solid('Waterside', minX, maxX + (w > d ? 0 : 0.6), minZ, maxZ + (w > d ? 0.6 : 0), 1);
    };
    const out = LINK_BRIDGE.half + LINK_BRIDGE.walk + 0.3;
    wall(1080, N.to, N.north - 0.5, N.north + 0.5);
    wall(N.to - 0.5, N.to + 0.5, LEKKI_NORTH, LINK_BRIDGE.z - out);
    wall(N.to - 0.5, N.to + 0.5, LINK_BRIDGE.z + out, N.north);
    this.group.add(b.build('shores'));
    // The lagoon, on from where Ikoyi's is drawn to
    const ikoyi = SOUTH_WATER.maxX + 60;
    this.group.add(waterSheet(N.to - ikoyi, N.north + 700, (N.to + ikoyi) / 2, y, (N.north - 700) / 2, 0x34544c));
    this.group.add(waterSheet(ikoyi - SOUTH_WATER.maxX, N.north - SOUTH_WATER.minZ, (ikoyi + SOUTH_WATER.maxX) / 2, y, (N.north + SOUTH_WATER.minZ) / 2, 0x34544c));
  }
}

/** How the photographs are put on a length, and taken off again (street/real/RealStreet) */
export interface Dresser<T> {
  open(quarter: Quarter, seed: number, paint?: Paint): Promise<T | null>;
  close(it: T): void;
}

interface There<T> { quarter: LekkiLength; worn: Promise<T | null> | null }

export class LekkiRoad<T> {
  public readonly group = new THREE.Group();
  public dresser: Dresser<T> | null = null;
  /** Changes whenever a length comes or goes */
  public version = 0;
  private readonly there = new Map<number, There<T>>();
  /** The one being made: planned, then built a step a frame */
  private making: { i: number; plan?: LengthPlan; quarter?: LekkiLength } | null = null;
  private held: { in: Solids; of: Map<LekkiLength, Solid[]> } | null = null;

  constructor() {
    this.group.name = 'the road to Epe';
    // The heights of the pavements and the edges of the water, for the whole road at once: a few numbers each
    for (const roads of LEKKI_ROADS) {
      const junctions = junctionsOf(roads);
      for (const road of roads) for (const s of [-1, 1]) for (const [a, c] of between(road, junctions, 0, s)) {
        const r = strip(road, a, c, s * road.halfRoad, s * (road.halfRoad + road.walk));
        addPavement(r.minX, r.maxX, r.minZ, r.maxZ, QUARTER_STYLE.top);
      }
    }
    const ikoyi = SOUTH_WATER.maxX + 60;
    addWater(1080, LEKKI.to + 400, LEKKI_BEACH.surf + 1, 1500);
    addWater(ikoyi, NARROWS.to - 0.5, -1300, SOUTH_WATER.minZ);
    addWater(SOUTH_WATER.maxX, NARROWS.to - 0.5, SOUTH_WATER.minZ, NARROWS.north - 0.5);
    addWater(NARROWS.to, LEKKI.to + 400, -1300, LEKKI_NORTH - 1);
    const L = LINK_BRIDGE;
    addWayOverWater(L.shoreWest - 1, L.shoreEast + 1, L.z - L.half - L.walk, L.z + L.half + L.walk);
  }

  public get lengths(): LekkiLength[] {
    return [...this.there.values()].map((l) => l.quarter);
  }

  public update(pos: { x: number; z: number }): void {
    // How far from the player a length begins; those that are in it are 0 m off
    const off = (i: number) => Math.max(LEKKI.from + i * LENGTH - pos.x, pos.x - LEKKI.from - (i + 1) * LENGTH, 0);
    for (const [i, l] of this.there) if (off(i) > SIGHT + 200) this.remove(i, l);
    // One length a time, the nearest first, a step of it a frame, unless the player stands at it
    const mine = lengthOf(pos.x);
    const missing = () => {
      for (let d = 0; d < 4; d++) for (const i of [mine + d, mine - d]) if (i >= 0 && i < LENGTHS && !this.there.has(i) && off(i) < SIGHT + 60) return i;
      return -1;
    };
    // (set down there by a ride: every length right round them at once)
    let now = true;
    for (let next = missing(); next >= 0 && now; next = missing()) {
      now = off(next) < 90;
      do {
        if (this.making?.i !== next) this.making = { i: next, plan: planLength(next) };
        else if (!this.making.quarter) this.making.quarter = new LekkiLength(this.making.plan!, !this.dresser);
        else if (this.making.quarter.build()) {
          this.add(next, this.making.quarter);
          this.making = null;
        }
      } while (now && this.making);
    }
    for (const [i, l] of this.there) {
      // (those that were there before the photographs had come wear them now)
      if (!l.worn && this.dresser) l.worn = this.dresser.open(l.quarter, 500 + i, paintOf(i));
      l.quarter.update(pos);
    }
  }

  private add(i: number, quarter: LekkiLength): void {
    this.group.add(quarter.group);
    this.there.set(i, { quarter, worn: null });
    this.version++;
  }

  private remove(i: number, l: There<T>): void {
    this.there.delete(i);
    this.version++;
    this.group.remove(l.quarter.group);
    void (l.worn ?? Promise.resolve(null)).then((it) => {
      if (it) this.dresser!.close(it);
      forgetAtNight(l.quarter.group);
      dropBoards(l.quarter.group);
      l.quarter.group.traverse((o) => {
        const mesh = o as THREE.InstancedMesh;
        if (mesh.isInstancedMesh) mesh.dispose();
        mesh.geometry?.dispose();
      });
    });
  }

  /** What stands in the lengths there now, put among the city's solids; and what has gone, taken out */
  public keep(solids: Solids): void {
    if (this.held?.in !== solids) this.held = { in: solids, of: new Map() };
    const { of } = this.held;
    const now = new Set(this.lengths);
    for (const [length, list] of of) if (!now.has(length)) {
      solids.take(list);
      of.delete(length);
    }
    for (const length of now) if (!of.has(length)) of.set(length, solids.add(length.obstructions as Standing[]));
  }

  /** The dropped kerbs of the lengths there now */
  public mouths(): Rect[] {
    return this.lengths.flatMap((l) => l.mouths());
  }
}
