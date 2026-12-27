import * as THREE from 'three';
import type { Builder } from '../kit/ArchKit';

/** Where the private airfield's apron, runway and stands are, along the expressway */
export const AIRFIELD = { apronX: 70, runwayX: 132, stands: [-2925, -2870, -2815, -2760], from: -2948, to: -2712 };

type Solid = (minX: number, maxX: number, minZ: number, maxZ: number, height: number) => void;

const CONCRETE = 0xb4b3ae;
const JOINT = 0x96958f;
const ASPHALT = 0x2d2e31;
const YELLOW = 0xe8b923;
const WHITE = 0xf4f4f1;
const STEEL = 0xc9ced3;
const NAVY = 0x1b2f5e;

/**
 * Eko Executive Airfield, laid out as a private terminal really is: a concrete apron cast in
 * slabs, painted lead-in lines and wingtip-safe boxes at each stand, a short runway with its
 * threshold, numbers and edge lights, a glass terminal under a deep canopy, two arched hangars with
 * their doors run open, floodlight masts, a fuel truck, a tow tug, a power cart, cones, and the
 * security fence.
 */
export function drawAirfield(b: Builder, solid: Solid): void {
  const { apronX, runwayX, stands, from, to } = AIRFIELD;
  const long = to - from, mid = (from + to) / 2;
  const west = 18, east = runwayX + 14;

  // The apron, its slabs, and the grass between it and the runway
  b.box(CONCRETE, 112 - west, 0.062, long, (112 + west) / 2, 0, mid);
  for (let z = from + 12; z < to; z += 12) b.box(JOINT, 112 - west, 0.066, 0.12, (112 + west) / 2, 0, z);
  for (let x = west + 12; x < 112; x += 12) b.box(JOINT, 0.12, 0.066, long, x, 0, mid);
  b.box(0x6f8f45, 9, 0.062, long, 116.5, 0, mid);
  b.box(CONCRETE, 9, 0.066, 18, 116.5, 0, from + 16).box(CONCRETE, 9, 0.066, 18, 116.5, 0, to - 16);
  // The runway: shoulders, the threshold's piano keys, its number, the centre line, the edge lights
  b.box(0x47484b, east - 121, 0.062, long, (121 + east) / 2, 0, mid);
  b.box(ASPHALT, 21, 0.072, long, runwayX, 0, mid);
  for (const [end, dir] of [[from, 1], [to, -1]] as const) {
    for (let k = 0; k < 8; k++) b.box(WHITE, 1.1, 0.082, 11, runwayX - 7.7 + k * 2.2, 0, end + dir * 9);
    // 18 at one end, 36 at the other, in bars
    const digits = dir > 0 ? ['1', '8'] : ['3', '6'];
    digits.forEach((d, i) => digit(b, d, runwayX + (i ? -1.9 : 1.9) * dir, end + dir * 23, dir));
  }
  for (let z = from + 34; z < to - 30; z += 13) b.box(WHITE, 0.5, 0.082, 7.5, runwayX, 0, z);
  for (const side of [-1, 1]) {
    b.box(WHITE, 0.4, 0.082, long - 4, runwayX + side * 9.7, 0, mid);
    for (let z = from + 6; z < to; z += 14) b.cylinder(0x9aa0a6, 0.09, 0.2, runwayX + side * 11.4, 0.06, z, { sides: 6 }).box(0xfff4cf, 0.16, 0.12, 0.16, runwayX + side * 11.4, 0.26, z, { glow: true });
  }
  // The taxi line along the apron, and one to each stand with its nose-wheel bar and red box
  b.box(YELLOW, 0.22, 0.076, long - 26, 102, 0, mid);
  for (const z of stands) {
    b.box(YELLOW, 102 - apronX + 18, 0.076, 0.22, (102 + apronX - 18) / 2, 0, z);
    b.box(YELLOW, 0.22, 0.076, 3.4, apronX - 12, 0, z);
    for (const dz of [-18.5, 18.5]) b.box(0xc43b32, 40, 0.074, 0.18, apronX + 2, 0, z + dz);
    b.box(0xc43b32, 0.18, 0.074, 37, apronX - 18, 0, z);
  }

  terminal(b, solid);
  hangar(b, solid, 30, -2903, 40);
  hangar(b, solid, 30, -2757, 40);

  // Floodlight masts at the back of the apron
  for (const z of [-2948 + 4, -2855, -2804, -2716]) {
    b.cylinder(0x8b949c, 0.16, 14, 41, 0, z, { sides: 8 }).box(0x5b636b, 0.5, 0.25, 3, 41, 13.9, z);
    for (const dz of [-1.1, -0.35, 0.4, 1.15]) b.box(0xfff8e3, 0.08, 0.42, 0.6, 41.28, 13.4, z + dz, { glow: true });
    solid(40.7, 41.3, z - 0.3, z + 0.3, 14);
  }
  // What works round the aircraft
  fuelTruck(b, solid, 97, -2898);
  b.box(0xf2c230, 2.9, 0.75, 1.6, 49, 0.35, -2843).box(0x22262b, 1.0, 0.75, 1.5, 48.4, 1.1, -2843).box(0x22262b, 1.6, 0.12, 0.14, 51, 0.5, -2843);
  for (const dx of [-0.95, 0.95]) for (const dz of [-0.75, 0.75]) b.cylinder(0x141518, 0.36, 0.26, 49 + dx, 0.18, -2843 + dz, { sides: 10, pitch: Math.PI / 2 });
  b.box(0xe7e9eb, 2.0, 1.2, 1.2, 49, 0.35, -2787).box(0x2d3e6b, 2.02, 0.3, 1.22, 49, 0.9, -2787).box(0x141518, 1.6, 0.3, 1.1, 49, 0.06, -2787);
  for (const z of stands) for (const [dx, dz] of [[-17, 6], [-17, -6], [4, 17.2], [4, -17.2]]) {
    b.cone(0xea580c, 0.2, 0.62, apronX + dx, 0.07, z + dz, 8).box(0x1f2328, 0.42, 0.04, 0.42, apronX + dx, 0.06, z + dz);
  }
  // The windsock
  b.cylinder(0x9ca3af, 0.07, 6.4, 142, 0, from + 24, { sides: 8 });
  for (let k = 0; k < 5; k++) b.tube(k % 2 ? WHITE : 0xf97316, 0.42 - k * 0.055, 0.42 - (k + 1) * 0.055, 0.55, 142.4 + k * 0.55, 6.1 - k * 0.06, from + 24);
  // The fence: along the back by the road (open at the terminal), and at both ends
  const fence = (x0: number, z0: number, x1: number, z1: number) => {
    const n = Math.round(Math.hypot(x1 - x0, z1 - z0) / 4);
    for (let k = 0; k <= n; k++) b.box(0x8f979e, 0.08, 2.4, 0.08, x0 + ((x1 - x0) * k) / n, 0, z0 + ((z1 - z0) * k) / n);
    for (const y of [0.25, 1.25, 2.3]) b.box(0xa7afb6, Math.abs(x1 - x0) + 0.05, 0.05, Math.abs(z1 - z0) + 0.05, (x0 + x1) / 2, y, (z0 + z1) / 2);
  };
  fence(west, from, east, from);
  fence(west, to, east, to);
  fence(west, from, west, -2854);
  fence(west, -2806, west, to);
}

/** A runway numeral 7 m tall in painted bars, read by a pilot coming in from its end */
function digit(b: Builder, d: string, x: number, z: number, dir: number): void {
  const bar = (u: number, v: number, w: number, h: number) => b.box(WHITE, w, 0.082, h, x + u * dir * -1, 0, z + v * dir);
  const H = 3.2, W = 1.1, t = 0.55;
  if (d === '1') { bar(0, 0, t, H * 2); return; }
  const [top, middle, bottom] = [H - t / 2, 0, -H + t / 2];
  for (const v of [top, middle, bottom]) bar(0, v, W * 2, t);
  const left = { '8': [1, 1], '3': [0, 0], '6': [1, 1] }[d]!, right = { '8': [1, 1], '3': [1, 1], '6': [0, 1] }[d]!;
  const half = H - t;
  if (left[0]) bar(-W + t / 2, half / 2 + t / 4, t, half);
  if (left[1]) bar(-W + t / 2, -half / 2 - t / 4, t, half);
  if (right[0]) bar(W - t / 2, half / 2 + t / 4, t, half);
  if (right[1]) bar(W - t / 2, -half / 2 - t / 4, t, half);
}

/** The terminal: a long low building, all glass to the apron, under a roof that runs out over the way to the jets */
function terminal(b: Builder, solid: Solid): void {
  const x = 26, z = -2830, w = 16, l = 40;
  b.box(0xe9e6df, w, 0.5, l, x, 0, z);
  b.box(0xf3f1ec, w - 0.6, 4.6, l - 0.6, x - 0.3, 0.5, z);
  b.box(NAVY, w + 0.1, 0.55, l + 0.1, x, 5.1, z).box(0xf3f1ec, w - 1, 0.9, l - 1, x - 0.6, 5.65, z);
  // The glass, dark with the lit hall behind it, in white frames
  const face = x + w / 2 - 0.02;
  b.box(0x22384a, 0.1, 3.9, l - 2.4, face, 0.75, z);
  for (let k = 0; k <= 12; k++) b.box(WHITE, 0.16, 4.1, 0.12, face + 0.04, 0.7, z - (l - 2.4) / 2 + ((l - 2.4) * k) / 12);
  b.box(WHITE, 0.16, 0.12, l - 2.4, face + 0.04, 3.1, z);
  for (let k = 0; k < 12; k++) if (k !== 5 && k !== 6) b.box(0xffe2ac, 0.02, 0.24, 1.9, face + 0.06, 4.1, z - (l - 2.4) / 2 + ((l - 2.4) * (k + 0.5)) / 12, { glow: true });
  // The way out, open and warm
  b.box(0xffd899, 0.04, 2.25, 2.6, face + 0.07, 0.75, z, { glow: true }).box(0x3a2a1c, 0.06, 1.0, 1.5, face + 0.08, 0.75, z - 0.2);
  // The canopy on slim columns
  b.box(WHITE, 8, 0.32, 24, face + 4, 4.75, z).box(NAVY, 8.05, 0.12, 24.05, face + 4, 5.0, z).box(0xc79a5b, 7.8, 0.05, 23.6, face + 4, 4.71, z);
  for (const dz of [-10.5, -3.5, 3.5, 10.5]) {
    b.cylinder(STEEL, 0.13, 4.75, face + 7.2, 0, z + dz, { sides: 10 });
    b.box(0xfff1cf, 0.5, 0.03, 0.5, face + 4, 4.69, z + dz, { glow: true });
    // Planters by the glass
    b.box(0x3f4245, 0.9, 0.7, 2.4, face + 1.2, 0, z + dz + (dz > 0 ? 1.6 : -1.6));
    for (let k = -2; k <= 2; k++) b.dome(k % 2 ? 0x3f7d3a : 0x4f9145, 0.42, face + 1.2, 0.62, z + dz + (dz > 0 ? 1.6 : -1.6) + k * 0.46);
  }
  // A red carpet out from the door
  b.box(0xa61b2b, 9, 0.075, 2.2, face + 4.6, 0, z);
  solid(18, 34, -2850, -2810, 6);
}

/** An arched hangar, its doors run back to show the lit floor inside */
function hangar(b: Builder, solid: Solid, x: number, z: number, l: number): void {
  const w = 22, eaves = 7, rise = 4.2;
  const x0 = x - w / 2 + 1.5, x1 = x0 + w;
  const cx = (x0 + x1) / 2;
  // Side walls, the back, the arched roof over them (the arch runs across the opening)
  for (const side of [-1, 1]) b.box(0xd4d8db, w, eaves, 0.35, cx, 0, z + side * (l / 2));
  b.box(0xc3c8cc, 0.35, eaves + rise * 0.6, l, x0, 0, z);
  const N = 12;
  const arch = (t: number) => ({ z: -Math.cos(t * Math.PI) * (l / 2 + 0.4), y: eaves + Math.sin(t * Math.PI) * rise });
  for (let k = 0; k < N; k++) {
    const p = arch(k / N), q = arch((k + 1) / N);
    const len = Math.hypot(q.z - p.z, q.y - p.y);
    const roll = Math.atan2(q.y - p.y, q.z - p.z);
    b.shape(k % 2 ? 0x9fb0bf : 0xa9b9c7, new THREE.BoxGeometry(w + 1.2, 0.22, len + 0.05).rotateX(-roll), cx, (p.y + q.y) / 2, z + (p.z + q.z) / 2);
    // The gable over the opening
    b.box(0xd9dde0, 0.2, (p.y + q.y) / 2 - eaves + 0.1, len + 0.06, x1 - 0.1, eaves - 0.1, z + (p.z + q.z) / 2);
  }
  b.box(NAVY, 0.3, 1.1, l + 0.8, x1 + 0.05, eaves - 0.9, z);
  // Its doors, folded back at both sides, and the floor and back wall inside
  for (const side of [-1, 1]) for (let k = 0; k < 3; k++) b.box(k % 2 ? 0xb7bec4 : 0xc8ced3, 0.16, eaves - 0.9, 3.4, x1 + 0.18 + k * 0.2, 0, z + side * (l / 2 - 1.8 - k * 0.8));
  b.box(0x8d9196, w - 0.6, 0.075, l - 0.6, cx, 0, z);
  b.box(0x59626b, 0.1, eaves - 0.4, l - 0.8, x0 + 0.3, 0, z);
  for (const dz of [-12, -4, 4, 12]) b.box(0xf6f9ff, 1.8, 0.06, 0.5, cx + 2, eaves - 0.3, z + dz, { glow: true });
  // Shelves, a workbench, a stair stand, drums
  b.box(0xb4462f, 1.0, 2.2, 5, x0 + 1.1, 0, z - 13).box(0x3d4b5c, 1.1, 1.0, 7, x0 + 1.2, 0, z + 11);
  for (let k = 0; k < 4; k++) b.cylinder(k % 2 ? 0x1d4e89 : 0xb7bec4, 0.32, 0.9, x0 + 1.5, 0, z - 6 + k * 0.8, { sides: 12 });
  solid(x0, x1, z - l / 2 - 0.3, z - l / 2 + 0.3, eaves);
  solid(x0, x1, z + l / 2 - 0.3, z + l / 2 + 0.3, eaves);
  solid(x0 - 0.3, x0 + 1.8, z - l / 2, z + l / 2, eaves);
}

function fuelTruck(b: Builder, solid: Solid, x: number, z: number): void {
  // Nose toward -z
  b.box(0x22262b, 2.2, 0.3, 8.6, x, 0.65, z);
  b.box(0xf4f5f6, 2.4, 1.9, 2.1, x, 0.85, z - 3.3).box(0x18222c, 2.2, 0.8, 0.08, x, 1.75, z - 4.37).box(0x18222c, 2.44, 0.7, 1.0, x, 1.8, z - 3.6);
  b.shape(0xf4f5f6, new THREE.CylinderGeometry(1.12, 1.12, 5.9, 16).rotateX(Math.PI / 2).scale(1.05, 0.88, 1), x, 1.98, z + 1.25);
  b.box(0xb91c1c, 2.38, 0.28, 5.7, x, 1.85, z + 1.25);
  b.box(0x9aa2a9, 2.2, 0.7, 1.4, x, 0.7, z + 3.6);
  for (const dz of [-3.2, 1.9, 3.1]) for (const dx of [-1, 1]) b.shape(0x141518, new THREE.CylinderGeometry(0.48, 0.48, 0.34, 14).rotateZ(Math.PI / 2), x + dx, 0.54, z + dz);
  b.box(0xffb020, 0.3, 0.16, 0.3, x, 2.76, z - 3.2, { glow: true });
  solid(x - 1.3, x + 1.3, z - 4.5, z + 4.5, 3);
}
