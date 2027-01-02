import * as THREE from 'three';
import type { Zone } from './plan/CityPlan';
import { EXPRESS, SIDE_ROADS } from './expressway/layout';

/**
 * The city's streets as a driver knows them: which street a spot is on, the way from one place to
 * another by road, and what to say at each turn of it. All of it is worked out from the city's own
 * road plan, so a street that is moved or added is right here without anything being written twice.
 */

const crossing = (a: Zone, b: Zone, by = 1) => a.minX <= b.maxX + by && b.minX <= a.maxX + by && a.minZ <= b.maxZ + by && b.minZ <= a.maxZ + by;
const centre = (r: Zone) => ({ x: (r.minX + r.maxX) / 2, z: (r.minZ + r.maxZ) / 2 });
const distTo = (r: Zone, x: number, z: number) => Math.hypot(Math.max(r.minX - x, 0, x - r.maxX), Math.max(r.minZ - z, 0, z - r.maxZ));

/** The long road is one road in the plan; drivers call its stretches by three names */
export function streetLabel(road: Zone, z: number): string {
  if (road.id !== 'express:road') return road.street;
  if (z < EXPRESS.ikeja) return 'Ikorodu Road';
  return z > EXPRESS.lagoonFrom && z < EXPRESS.lagoonTo ? 'Third Mainland Bridge' : 'Third Mainland Expressway';
}

/** The carriageway at a spot (or within `reach` metres of it); where two cross, the one running the way `yaw` points */
export function roadAt(roads: readonly Zone[], x: number, z: number, yaw: number | null = null, reach = 0): Zone | null {
  const along = yaw === null ? null : Math.abs(Math.cos(yaw)) > Math.abs(Math.sin(yaw)) ? 'z' : 'x';
  let best: Zone | null = null;
  let least = Infinity;
  for (const r of roads) {
    if (r.kind !== 'carriageway') continue;
    const d = distTo(r, x, z);
    if (d > reach) continue;
    const score = d + (along && r.axis !== along ? 0.5 : 0);
    if (score < least) {
      least = score;
      best = r;
    }
  }
  return best;
}

/** The name of the street at a spot, or '' off the streets */
export function streetName(roads: readonly Zone[], x: number, z: number, yaw: number | null = null, reach = 14, city = 'lagos'): string {
  if (city === 'lagos') {
    const side = SIDE_ROADS.find((r) => Math.sign(x) === r.side && Math.abs(x) > EXPRESS.half + 1 && Math.abs(x) < EXPRESS.half + EXPRESS.walk + r.length && Math.abs(z - r.z) < r.half + reach);
    if (side) return side.name;
  }
  const road = roadAt(roads, x, z, yaw, reach);
  return road ? streetLabel(road, z) : '';
}

// ------------------------------------------------------------------ The way by road

interface Spot {
  x: number;
  z: number;
}

/** Every corner of the city's roads, and the corners each road passes in order: made once for a list of roads and kept */
interface Corners {
  lanes: Zone[];
  at: Spot[];
  /** The corners on each road, in the order they come along it */
  on: number[][];
  next: Array<Array<{ to: number; cost: number }>>;
  /** Which roads can be driven to from most of the others (a few back streets end short of the road they come out on) */
  joined: boolean[];
}
const kept = new WeakMap<readonly Zone[], Corners>();

function cornersOf(roads: readonly Zone[]): Corners {
  const had = kept.get(roads);
  if (had) return had;
  const lanes = roads.filter((r) => r.kind === 'carriageway');
  const at: Spot[] = [];
  const on: number[][] = lanes.map(() => []);
  for (let i = 0; i < lanes.length; i++) {
    for (let j = i + 1; j < lanes.length; j++) {
      const a = lanes[i];
      const b = lanes[j];
      // (Martins Street and Awolowo Road are one street with two names: the plan leaves three metres between their ends)
      if (!crossing(a, b) && !(a.axis === b.axis && crossing(a, b, 4) && (a.axis === 'x' ? crossing({ ...a, minX: b.minX, maxX: b.maxX }, b, -3) : crossing({ ...a, minZ: b.minZ, maxZ: b.maxZ }, b, -3)))) continue;
      const minX = Math.max(a.minX, b.minX);
      const maxX = Math.min(a.maxX, b.maxX);
      const minZ = Math.max(a.minZ, b.minZ);
      const maxZ = Math.min(a.maxZ, b.maxZ);
      const [ca, cb] = [centre(a), centre(b)];
      on[i].push(at.length);
      on[j].push(at.length);
      if (a.axis === b.axis) {
        // One road carrying on as another (Broad Street into the expressway): joined where they meet
        at.push(a.axis === 'z' ? { x: (Math.max(minX, Math.min(maxX, ca.x)) + cb.x) / 2, z: (minZ + maxZ) / 2 } : { x: (minX + maxX) / 2, z: (Math.max(minZ, Math.min(maxZ, ca.z)) + cb.z) / 2 });
      } else at.push(a.axis === 'z' ? { x: ca.x, z: cb.z } : { x: cb.x, z: ca.z });
    }
  }
  const next: Corners['next'] = at.map(() => []);
  on.forEach((list, r) => {
    const key = lanes[r].axis;
    list.sort((p, q) => at[p][key] - at[q][key]);
    for (let k = 1; k < list.length; k++) {
      const [u, v] = [list[k - 1], list[k]];
      const cost = Math.hypot(at[u].x - at[v].x, at[u].z - at[v].z);
      next[u].push({ to: v, cost });
      next[v].push({ to: u, cost });
    }
  });
  // The largest set of roads that join up
  const set = lanes.map(() => -1);
  const size: number[] = [];
  for (let i = 0; i < lanes.length; i++) {
    if (set[i] >= 0) continue;
    const todo = [i];
    set[i] = size.length;
    size.push(0);
    for (let r = todo.pop(); r !== undefined; r = todo.pop()) {
      size[set[i]]++;
      on.forEach((list, k) => {
        if (set[k] < 0 && list.some((n) => on[r!].includes(n))) {
          set[k] = set[i];
          todo.push(k);
        }
      });
    }
  }
  const most = size.indexOf(Math.max(...size));
  const made = { lanes, at, on, next, joined: set.map((s) => s === most) };
  kept.set(roads, made);
  return made;
}

/** The way along the carriageways from one point to another, as the corners passed on it */
export function driveRoute(roads: readonly Zone[], from: Spot, to: Spot): THREE.Vector3[] | null {
  const { lanes, at, on, next, joined } = cornersOf(roads);
  if (!lanes.length) return null;
  /** A point brought onto a road's middle line */
  const onto = (r: Zone, p: Spot): Spot => (r.axis === 'z' ? { x: centre(r).x, z: Math.min(r.maxZ, Math.max(r.minZ, p.z)) } : { x: Math.min(r.maxX, Math.max(r.minX, p.x)), z: centre(r).z });
  const nearest = (p: Spot, of = lanes.map((_, i) => i)) => of.reduce((best, i) => (distTo(lanes[i], p.x, p.z) < distTo(lanes[best], p.x, p.z) ? i : best), of[0]);
  let [rs, re] = [nearest(from), nearest(to)];
  // To or from a back street that no road runs into: by the road it comes out on
  if (rs !== re && !(joined[rs] && joined[re])) {
    const open = lanes.map((_, i) => i).filter((i) => joined[i]);
    [rs, re] = [nearest(from, open), nearest(to, open)];
  }
  const start = onto(lanes[rs], from);
  const end = onto(lanes[re], to);
  /** The corners either side of a point on a road, and how far they are */
  const beside = (r: number, p: Spot) => {
    const key = lanes[r].axis;
    const i = on[r].findIndex((n) => at[n][key] >= p[key]);
    const pair = i < 0 ? [on[r][on[r].length - 1]] : [on[r][i - 1], on[r][i]];
    return pair.filter((n) => n !== undefined).map((n) => ({ n, cost: Math.hypot(at[n].x - p.x, at[n].z - p.z) }));
  };
  const [out, home] = [beside(rs, start), beside(re, end)];
  // The shortest way through them
  const dist = new Float64Array(at.length).fill(Infinity);
  const prev = new Int32Array(at.length).fill(-1);
  const done = new Uint8Array(at.length);
  for (const { n, cost } of out) dist[n] = Math.min(dist[n], cost);
  let best = Infinity;
  let last = -1;
  // Straight there, with no corner between
  if (rs === re && (out.length + home.length === 0 || out.every((o) => home.some((h) => h.n === o.n)))) best = Math.hypot(start.x - end.x, start.z - end.z);
  for (;;) {
    let u = -1;
    for (let i = 0; i < at.length; i++) if (!done[i] && dist[i] < best && (u < 0 || dist[i] < dist[u])) u = i;
    if (u < 0) break;
    done[u] = 1;
    for (const h of home) if (h.n === u && dist[u] + h.cost < best) [best, last] = [dist[u] + h.cost, u];
    for (const e of next[u]) {
      if (dist[u] + e.cost < dist[e.to]) {
        dist[e.to] = dist[u] + e.cost;
        prev[e.to] = u;
      }
    }
  }
  if (best === Infinity) return null;
  const path = [end];
  for (let n = last; n >= 0; n = prev[n]) path.unshift(at[n]);
  path.unshift(start);
  return path.map((p) => new THREE.Vector3(p.x, 0, p.z));
}

// ------------------------------------------------------------------ What to say on the way

export type TurnKind = 'left' | 'right' | 'round' | 'straight';

export interface Turn {
  kind: TurnKind;
  /** Metres from the start of the line to the turn */
  at: number;
  /** The street it goes into */
  into: string;
}

/** Metres along a line of points to each of them */
export function measured(line: readonly Spot[]): number[] {
  const at = [0];
  for (let i = 1; i < line.length; i++) at.push(at[i - 1] + Math.hypot(line[i].x - line[i - 1].x, line[i].z - line[i - 1].z));
  return at;
}

/** The point so many metres along a line */
export function pointAlong(line: readonly Spot[], at: readonly number[], metres: number): Spot {
  const m = Math.max(0, Math.min(at[at.length - 1], metres));
  let i = 1;
  while (i < at.length - 1 && at[i] < m) i++;
  if (line.length < 2) return line[0];
  const t = (m - at[i - 1]) / (at[i] - at[i - 1] || 1);
  return { x: line[i - 1].x + (line[i].x - line[i - 1].x) * t, z: line[i - 1].z + (line[i].z - line[i - 1].z) * t };
}

/** How far a line looks either way of a corner to see which way it goes: past the kinks of a bend, short of the next corner */
const LOOK = 13;

/**
 * The turns of a way, in order: left, right, or right round, and where the street changes its name
 * under the wheels. The last piece (from the road to the door) is left out.
 */
export function turnsOf(roads: readonly Zone[], line: readonly THREE.Vector3[]): Turn[] {
  const road = line.slice(0, -1);
  if (road.length < 3) return [];
  const at = measured(road);
  const end = at[at.length - 1];
  const turns: Turn[] = [];
  const heading = (a: number, b: number) => {
    const [p, q] = [pointAlong(road, at, a), pointAlong(road, at, b)];
    return Math.atan2(q.x - p.x, q.z - p.z);
  };
  const nameAt = (m: number, yaw: number) => {
    const p = pointAlong(road, at, m);
    return streetName(roads, p.x, p.z, yaw, 6);
  };
  let after = -Infinity;
  for (let i = 1; i < road.length - 1; i++) {
    const m = at[i];
    if (m < after + 9 || m < 1 || end - m < 1) continue;
    const room = Math.min(LOOK, Math.max(3, m - Math.max(0, after)), Math.max(3, end - m));
    const inYaw = heading(m - room, m);
    const outYaw = heading(m, m + room);
    const bend = Math.atan2(Math.sin(outYaw - inYaw), Math.cos(outYaw - inYaw));
    // Turning back through a gap in the barrier: two corners a few metres apart
    const far = Math.min(end - m, 22);
    const back = Math.abs(Math.atan2(Math.sin(heading(m + far * 0.7, m + far) - inYaw), Math.cos(heading(m + far * 0.7, m + far) - inYaw)));
    const was = nameAt(m - room, inYaw);
    const into = nameAt(Math.min(end, m + LOOK + 6), heading(m + room * 0.5, Math.min(end, m + LOOK + 6)));
    if (back > 2.6 && far > 12) {
      turns.push({ kind: 'round', at: m, into });
      after = m + 12;
    } else if (Math.abs(bend) > 0.75 && was !== into) {
      // The heading grows to the left: facing south it is nought, and east, on the left there, is more
      turns.push({ kind: bend > 0 ? 'left' : 'right', at: m, into });
      after = m;
    } else if (Math.abs(bend) > 1.2) {
      turns.push({ kind: bend > 0 ? 'left' : 'right', at: m, into });
      after = m;
    } else if (was && into && was !== into) {
      turns.push({ kind: 'straight', at: m, into });
      after = m;
    }
  }
  return turns;
}

/** Metres along a line to each street that crosses or meets the one it is on (not the bends and joins of one street) */
export function crossingsOf(roads: readonly Zone[], line: readonly THREE.Vector3[]): number[] {
  const at = measured(line);
  const { lanes } = cornersOf(roads);
  const out: number[] = [];
  for (let i = 1; i < line.length - 1; i++) {
    const p = line[i];
    const here = lanes.filter((r) => distTo(r, p.x, p.z) < 1);
    if (new Set(here.map((r) => r.street)).size > 1 && here.some((r) => r.axis === 'x') && here.some((r) => r.axis === 'z') && at[i] - (out[out.length - 1] ?? -99) > 9) out.push(at[i]);
  }
  return out;
}

/** The next street that crosses the one a car is on, the way it is heading: how far, and its name */
export function nextCrossing(roads: readonly Zone[], x: number, z: number, yaw: number): { metres: number; name: string } | null {
  const road = roadAt(roads, x, z, yaw, 6);
  if (!road) return null;
  const { lanes, at, on } = cornersOf(roads);
  const i = lanes.indexOf(road);
  const ahead = road.axis === 'z' ? Math.sign(Math.cos(yaw)) : Math.sign(Math.sin(yaw));
  const mine = road.axis === 'z' ? z : x;
  let best: { metres: number; name: string } | null = null;
  for (const n of on[i]) {
    const metres = (at[n][road.axis] - mine) * ahead;
    if (metres < 6 || (best && metres >= best.metres)) continue;
    const other = lanes.find((r, k) => k !== i && on[k].includes(n) && r.axis !== road.axis);
    if (other) best = { metres, name: other.street };
  }
  return best;
}

/** The shortest way by road to one spot from anywhere: metres from a point, or Infinity. For the signs, which ask from many points */
export function metresTo(roads: readonly Zone[], to: Spot): (from: Spot) => number {
  const { lanes, at, on, next } = cornersOf(roads);
  const dist = new Float64Array(at.length).fill(Infinity);
  const done = new Uint8Array(at.length);
  const under = (p: Spot) => lanes.reduce((best, r, i) => (distTo(r, p.x, p.z) < distTo(lanes[best], p.x, p.z) ? i : best), 0);
  const home = under(to);
  const place = (r: number, p: Spot) => (lanes[r].axis === 'z' ? p.z : p.x);
  for (const n of on[home]) dist[n] = Math.hypot(at[n].x - to.x, at[n].z - to.z);
  for (;;) {
    let u = -1;
    for (let i = 0; i < at.length; i++) if (!done[i] && dist[i] < Infinity && (u < 0 || dist[i] < dist[u])) u = i;
    if (u < 0) break;
    done[u] = 1;
    for (const e of next[u]) dist[e.to] = Math.min(dist[e.to], dist[u] + e.cost);
  }
  return (from) => {
    const r = under(from);
    const direct = r === home ? Math.abs(place(r, from) - place(home, to)) : Infinity;
    return on[r].reduce((best, n) => Math.min(best, Math.hypot(at[n].x - from.x, at[n].z - from.z) + dist[n]), direct);
  };
}
