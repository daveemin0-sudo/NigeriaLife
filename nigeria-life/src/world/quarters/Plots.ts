import * as THREE from 'three';
import { Builder } from '../kit/ArchKit';
import type { Rect } from '../plan/CityPlan';
import type { Town } from './Grow';
import { overlaps } from './Grow';
import { VILLA_SIZES, type VillaSpot } from './Villas';

/**
 * A plot with a big house on it, as in Ikoyi and on Banana Island: a wall and a gate to the street, a paved
 * drive with the cars, a lawn with trees, the house, and behind it, by the water, a pool and a deck.
 */
export interface Plot {
  /** The middle of its front, on the edge of the street, and which way that front looks */
  x: number;
  z: number;
  yaw: number;
  design: number;
  tint: number;
  width: number;
  depth: number;
  /** Which end of the front the drive is at, and whether water lies behind it */
  hand: 1 | -1;
  pool: boolean;
  wall: number;
}
export const PLOT = { width: 19.4, depth: 25 };
const TINTS = [0xffffff, 0xffffff, 0xf7efdd, 0xece4d6, 0xe8ecef, 0xf3e3cf];
const WALLS = [0xf1eee6, 0xe2dccf, 0xcfc8ba, 0x8d8576, 0xf6f4ee];
const SETBACK = 6.4;

/** A spot of the plot (x along its front, z back from it) in the world */
export function onPlot(p: Plot, x: number, z: number): [number, number] {
  const [c, s] = [Math.cos(p.yaw), Math.sin(p.yaw)];
  // Its own +z looks to the street: back is -z
  return [p.x + x * c - z * s, p.z - x * s - z * c];
}
export function plotRect(p: Plot, x0: number, x1: number, z0: number, z1: number): Rect {
  const [a, b] = [onPlot(p, x0, z0), onPlot(p, x1, z1)];
  return { minX: Math.min(a[0], b[0]), maxX: Math.max(a[0], b[0]), minZ: Math.min(a[1], b[1]), maxZ: Math.max(a[1], b[1]) };
}

/**
 * Plots down one side of a street, wherever there is room: from u to u along it. `line` turns a place along the
 * street into the edge of it. Never the same house, nor the same colour of wall, twice running.
 */
export function plotsAlong(o: { from: number; to: number; at: (u: number) => { x: number; z: number }; yaw: number; free: (r: Rect) => boolean; water?: (x: number, z: number) => boolean; rand: () => number; last?: { design: number } }): Plot[] {
  const out: Plot[] = [];
  let last = o.last?.design ?? -1;
  for (let u = o.from + PLOT.width / 2; u <= o.to - PLOT.width / 2 + 0.01; ) {
    const spot = o.at(u);
    let design = Math.floor(o.rand() * VILLA_SIZES.length);
    if (design === last) design = (design + 1 + Math.floor(o.rand() * (VILLA_SIZES.length - 1))) % VILLA_SIZES.length;
    const p: Plot = { ...spot, yaw: o.yaw, design, tint: TINTS[Math.floor(o.rand() * TINTS.length)], width: PLOT.width, depth: PLOT.depth, hand: o.rand() < 0.5 ? 1 : -1, pool: false, wall: WALLS[Math.floor(o.rand() * WALLS.length)] };
    if (o.free(plotRect(p, -p.width / 2 + 0.2, p.width / 2 - 0.2, 0.2, p.depth))) {
      const [bx, bz] = onPlot(p, 0, p.depth + 16);
      p.pool = o.water?.(bx, bz) ?? o.rand() < 0.4;
      out.push(p);
      last = design;
      u += PLOT.width + 0.4;
    } else u += 3;
  }
  if (o.last) o.last.design = last;
  return out;
}

/** Where the house stands on its plot */
export function villaOn(p: Plot): VillaSpot {
  const size = VILLA_SIZES[p.design];
  const [x, z] = onPlot(p, 0, SETBACK + size.d / 2);
  return { design: p.design, x, z, yaw: p.yaw, tint: p.tint };
}
/** The gate, on the street */
export const gateOf = (p: Plot): [number, number] => onPlot(p, p.hand * (p.width / 2 - 3.6), 0);

/** Draws a plot round its house, and says what of it is solid; its cars and trees go to the town's */
export function layPlot(b: Builder, p: Plot, town: Town, solid: (owner: string, r: Rect, height: number, structure?: boolean) => void, name: string, rand: () => number): void {
  const yaw = p.yaw;
  const W = p.width / 2 - 0.15;
  const drive = p.hand * (p.width / 2 - 3.6);
  const box = (hex: number, w: number, h: number, d: number, x: number, y: number, z: number) => {
    const [wx, wz] = onPlot(p, x, z);
    b.box(hex, w, h, d, wx, y, wz, { yaw, solid: false });
  };
  const flat = (hex: number, w: number, d: number, x: number, y: number, z: number) => {
    const [wx, wz] = onPlot(p, x, z);
    b.ground(hex, w, d, wx, y, wz, { yaw });
  };
  const size = VILLA_SIZES[p.design];
  // The ground: lawn, the drive and the apron before the house, a path round it
  flat(0x4f7a38, p.width - 0.3, p.depth - 0.2, 0, 0.008, p.depth / 2);
  flat(0xaaa193, 5, SETBACK + 0.4, drive, 0.02, SETBACK / 2);
  flat(0xaaa193, size.w + 1.2, 2, 0, 0.024, SETBACK - 0.8);
  // The wall with its coping, piers and gate
  const g0 = drive - 2.3;
  const g1 = drive + 2.3;
  for (const [a, c] of [[-W, g0], [g1, W]]) {
    if (c - a < 0.4) continue;
    box(p.wall, c - a, 2.1, 0.24, (a + c) / 2, 0, 0.4);
    box(0x4a4d52, c - a + 0.1, 0.1, 0.36, (a + c) / 2, 2.1, 0.4);
    solid(`Wall of ${name}`, plotRect(p, a, c, 0.24, 0.56), 2.2);
  }
  for (const x of [g0, g1]) {
    box(p.wall, 0.5, 2.5, 0.5, x, 0, 0.4);
    const [lx, lz] = onPlot(p, x, 0.4);
    b.box(0xffe9b8, 0.26, 0.3, 0.26, lx, 2.5, lz, { glow: true });
  }
  box(0x202327, 4.1, 2, 0.08, drive, 0.08, 0.42);
  for (let x = -1.8; x <= 1.81; x += 0.45) box(0x3a3f46, 0.07, 2, 0.12, drive + x, 0.08, 0.42);
  solid(`Gate of ${name}`, plotRect(p, g0, g1, 0.3, 0.5), 2.2);
  for (const s of [-1, 1]) {
    box(p.wall, 0.22, 1.9, p.depth - 0.6, s * W, 0, p.depth / 2 + 0.2);
    solid(`Wall of ${name}`, plotRect(p, s * W - 0.12, s * W + 0.12, 0.4, p.depth), 1.9);
  }
  if (!p.pool) {
    box(p.wall, p.width - 0.3, 1.9, 0.22, 0, 0, p.depth - 0.1);
    solid(`Wall of ${name}`, plotRect(p, -W, W, p.depth - 0.22, p.depth), 1.9);
  }
  solid(name, plotRect(p, -size.w / 2, size.w / 2, SETBACK, SETBACK + size.d), size.h, true);
  // Behind it the pool, its deck and two loungers
  const back = SETBACK + size.d + 0.4;
  if (p.pool && p.depth - back > 4.6) {
    flat(0xb79a72, 9.6, 4, p.hand * -2, 0.022, back + 4);
    flat(0x2aa7c9, 7, 2.6, p.hand * -2, 0.034, back + 4);
    for (const x of [0.6, 2]) box(0xf8fafc, 0.7, 0.3, 1.8, p.hand * (3.4 + x * 0.9), 0.02, back + 4);
  }
  // Cars on the drive, and trees where the lawn is
  if (rand() < 0.7) {
    const [x, z] = onPlot(p, drive, 3.7);
    town.yards.push({ x, z, yaw: p.yaw });
  }
  const tree = (x: number, z: number, palm: boolean, tall: number) => {
    const [tx, tz] = onPlot(p, x, z);
    town.trees.push({ tree: { kind: palm ? 'palm' : 'almond', x: 0, z: 0, size: tall }, at: new THREE.Vector3(tx, 0, tz) });
  };
  tree(-p.hand * (W - 2), 2.6, rand() < 0.55, 0.7 + rand() * 0.35);
  if (rand() < 0.5) tree(-p.hand * (W - 6.4), 2.4, true, 0.6 + rand() * 0.3);
  // Over the wall of many, an electric fence; and by some gates the gateman's post, its window to the street
  const k = Math.abs(Math.round(p.x * 7 + p.z * 13));
  if (k % 5 < 3) {
    for (const [a, c] of [[-W, g0], [g1, W]]) {
      if (c - a < 0.8) continue;
      for (const y of [2.42, 2.62, 2.82]) box(0x9aa0a4, c - a, 0.018, 0.018, (a + c) / 2, y, 0.4);
      const n = Math.max(1, Math.round((c - a) / 2.8));
      for (let i = 0; i <= n; i++) box(0x55595d, 0.04, 0.72, 0.04, a + ((c - a) * i) / n, 2.2, 0.4);
    }
  }
  if (k % 3 === 0) {
    const x = drive - p.hand * 3.35;
    box(p.wall, 1.7, 2.55, 1.6, x, 0, 1.02);
    box(0x4a4d52, 2.1, 0.12, 2, x, 2.55, 1.02);
    box(0x20262b, 1, 0.8, 0.04, x, 1.15, 0.2);
    box(0x8f9599, 1.1, 0.06, 0.1, x, 1.09, 0.19);
    solid(`Wall of ${name}`, plotRect(p, x - 0.85, x + 0.85, 0.24, 1.82), 2.6);
  }
  // A clipped hedge along the inside of the wall
  box(0x2f5a2a, Math.max(1, W * 2 - 6.6), 0.8, 0.55, -p.hand * 2.6, 0, 0.95);
}

/** Is a rectangle clear of all of these? */
export const clearOf = (taken: readonly Rect[], pad = 0) => (r: Rect): boolean => !taken.some((t) => overlaps(t, r, pad));
