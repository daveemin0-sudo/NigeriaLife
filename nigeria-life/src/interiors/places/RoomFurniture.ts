import * as THREE from 'three';
import type { Builder } from '../../world/kit/ArchKit';
import { curvedPanel, soft } from '../../world/kit/SoftKit';

/**
 * The furniture of the rooms along the roads, drawn as furniture: chairs with legs, a padded seat
 * and a back; tables with a rounded top on a foot; benches of slats; sofas with arms and cushions;
 * counters with panels and an overhanging top. Every seat's cushion is 0.46 m high with its back
 * where a sitter's back comes (see SitFit), and everything says what floor it takes up.
 */

const shade = (hex: number, by: number): number => new THREE.Color(hex).multiplyScalar(by).getHex();

/** Turns a point of a piece (x across, z forward) by the way the piece faces */
const turn = (x: number, z: number, yaw: number, lx: number, lz: number): [number, number] => {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  return [x + c * lx + s * lz, z - s * lx + c * lz];
};

/** A chair: four splayed legs, a padded seat, a curved back on two posts. Faces `yaw`. */
export function chair(b: Builder, x: number, z: number, yaw: number, cushion = 0x1f2937, frame = 0x3f3f46): void {
  for (const [lx, lz] of [[-0.18, -0.17], [0.18, -0.17], [-0.18, 0.17], [0.18, 0.17]]) {
    const [px, pz] = turn(x, z, yaw, lx, lz);
    b.cylinder(frame, 0.018, 0.41, px, 0, pz, { sides: 8, topRadius: 0.022, solid: false });
  }
  b.shape(shade(cushion, 0.8), soft(0.43, 0.04, 0.42, 0.02, 2), x, 0.405, z, { yaw });
  b.shape(cushion, soft(0.44, 0.06, 0.43, 0.028, 2), x, 0.432, z, { yaw });
  for (const lx of [-0.18, 0.18]) {
    const [px, pz] = turn(x, z, yaw, lx, -0.225);
    b.cylinder(frame, 0.015, 0.46, px, 0.42, pz, { sides: 8, solid: false });
  }
  const [bx, bz] = turn(x, z, yaw, 0, -0.235);
  b.shape(cushion, curvedPanel(0.42, 0.3, 0.035, 0.03, 0.016), bx, 0.74, bz, { yaw });
  b.occupy(x - 0.22, x + 0.22, z - 0.22, z + 0.22, 0.5);
}

/** A moulded plastic chair with arms, as at every Nigerian party and viewing centre. Faces `yaw`. */
export function plasticChair(b: Builder, x: number, z: number, yaw: number, colour = 0xf8fafc): void {
  for (const [lx, lz] of [[-0.21, -0.19], [0.21, -0.19], [-0.21, 0.2], [0.21, 0.2]]) {
    const [px, pz] = turn(x, z, yaw, lx, lz);
    b.cylinder(shade(colour, 0.92), 0.03, 0.43, px, 0, pz, { sides: 6, topRadius: 0.022, solid: false });
  }
  b.shape(colour, soft(0.46, 0.035, 0.45, 0.016, 2), x, 0.444, z, { yaw });
  const [bx, bz] = turn(x, z, yaw, 0, -0.23);
  b.shape(colour, curvedPanel(0.48, 0.4, 0.025, 0.05, 0.012), bx, 0.68, bz, { yaw });
  for (const lx of [-0.25, 0.25]) {
    const [ax, az] = turn(x, z, yaw, lx, -0.02);
    b.shape(colour, soft(0.04, 0.025, 0.42, 0.012, 2), ax, 0.69, az, { yaw });
    const [fx, fz] = turn(x, z, yaw, lx, 0.17);
    b.cylinder(colour, 0.014, 0.23, fx, 0.45, fz, { sides: 6, solid: false });
  }
  b.occupy(x - 0.25, x + 0.25, z - 0.25, z + 0.25, 0.5);
}

/** A round table on a foot, with chairs round it facing in */
export function roundTable(b: Builder, x: number, z: number, top = 0x92400e, chairs = 4, cushion = 0x1f2937): void {
  b.cylinder(0x3f3f46, 0.27, 0.02, x, 0, z, { sides: 20, topRadius: 0.25, solid: false });
  b.cylinder(0x52525b, 0.05, 0.7, x, 0.02, z, { sides: 12, topRadius: 0.04, solid: false });
  b.cylinder(shade(top, 0.75), 0.6, 0.02, x, 0.705, z, { sides: 26, solid: false });
  b.cylinder(top, 0.62, 0.028, x, 0.725, z, { sides: 26, solid: false });
  b.occupy(x - 0.62, x + 0.62, z - 0.62, z + 0.62, 0.77);
  for (let i = 0; i < chairs; i++) {
    const a = (i / chairs) * Math.PI * 2;
    chair(b, x + Math.sin(a) * 0.98, z + Math.cos(a) * 0.98, a + Math.PI, cushion);
  }
}

/** An oblong table with a rounded top and turned legs (along x when yaw is 0) */
export function longTable(b: Builder, x: number, z: number, w: number, d: number, top = 0x92400e, yaw = 0): void {
  b.shape(top, soft(w, 0.045, d, 0.02, 2), x, 0.735, z, { yaw });
  b.shape(shade(top, 0.78), soft(w - 0.16, 0.08, d - 0.14, 0.015, 2), x, 0.675, z, { yaw });
  for (const [lx, lz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const [px, pz] = turn(x, z, yaw, lx * (w / 2 - 0.1), lz * (d / 2 - 0.09));
    b.cylinder(shade(top, 0.7), 0.026, 0.64, px, 0, pz, { sides: 8, topRadius: 0.036, solid: false });
  }
  const across = Math.abs(Math.sin(yaw)) > 0.7;
  const hw = (across ? d : w) / 2;
  const hd = (across ? w : d) / 2;
  b.occupy(x - hw, x + hw, z - hd, z + hd, 0.76);
}

/** A bench of three slats on two trestles (along x when yaw is 0): no back, sat on from either side */
export function slatBench(b: Builder, x: number, z: number, len: number, colour = 0x78350f, yaw = 0): void {
  for (const lz of [-0.135, 0, 0.135]) {
    const [px, pz] = turn(x, z, yaw, 0, lz);
    b.shape(lz ? colour : shade(colour, 1.08), soft(len, 0.04, 0.12, 0.014, 2), px, 0.44, pz, { yaw });
  }
  for (const lx of [-len / 2 + 0.22, len / 2 - 0.22]) {
    for (const lz of [-0.14, 0.14]) {
      const [px, pz] = turn(x, z, yaw, lx, lz);
      b.box(shade(colour, 0.7), 0.06, 0.42, 0.05, px, 0, pz, { yaw, solid: false });
    }
    const [px, pz] = turn(x, z, yaw, lx, 0);
    b.box(shade(colour, 0.7), 0.05, 0.05, 0.3, px, 0.18, pz, { yaw, solid: false });
  }
  const across = Math.abs(Math.sin(yaw)) > 0.7;
  b.occupy(x - (across ? 0.21 : len / 2), x + (across ? 0.21 : len / 2), z - (across ? len / 2 : 0.21), z + (across ? len / 2 : 0.21), 0.5);
}

/** Joined waiting-room seats on one rail (along x when yaw is 0), facing `yaw` */
export function waitingRow(b: Builder, x: number, z: number, seats: number, yaw: number, colour = 0x1d4ed8): void {
  const pitch = 0.56;
  const len = seats * pitch;
  b.shape(0x6b7280, soft(len, 0.05, 0.06, 0.015, 2), x, 0.36, z, { yaw });
  for (const lx of [-len / 2 + 0.2, len / 2 - 0.2]) {
    const [px, pz] = turn(x, z, yaw, lx, 0);
    b.box(0x6b7280, 0.05, 0.34, 0.05, px, 0, pz, { yaw, solid: false }).box(0x4b5563, 0.06, 0.03, 0.46, px, 0, pz, { yaw, solid: false });
  }
  for (let i = 0; i < seats; i++) {
    const lx = -len / 2 + (i + 0.5) * pitch;
    const [sx, sz] = turn(x, z, yaw, lx, 0);
    b.shape(colour, soft(0.5, 0.05, 0.45, 0.022, 2), sx, 0.437, sz, { yaw });
    const [bx, bz] = turn(x, z, yaw, lx, -0.24);
    b.shape(colour, curvedPanel(0.5, 0.42, 0.035, 0.03, 0.016), bx, 0.7, bz, { yaw });
    b.occupy(sx - 0.24, sx + 0.24, sz - 0.24, sz + 0.24, 0.5);
  }
}

/** Where the seats of a waiting row are, and the way they face */
export const waitingSeats = (x: number, z: number, seats: number, yaw: number): Array<{ x: number; z: number; yaw: number }> =>
  Array.from({ length: seats }, (_, i) => {
    const [sx, sz] = turn(x, z, yaw, -(seats * 0.56) / 2 + (i + 0.5) * 0.56, 0);
    return { x: sx, z: sz, yaw };
  });

/** A sofa (or an armchair): a base on short legs, arms, a back, a cushion to each seat. Faces `yaw`. */
export function loungeSofa(b: Builder, x: number, z: number, seats: number, yaw: number, cloth = 0x1e3a8a, cushion?: number): void {
  const each = 0.64;
  const arm = 0.16;
  const inside = seats * each;
  const w = inside + arm * 2;
  const soft2 = cushion ?? shade(cloth, 1.15);
  const put = (hex: number, geo: THREE.BufferGeometry, lx: number, y: number, lz: number) => {
    const [px, pz] = turn(x, z, yaw, lx, lz);
    b.shape(hex, geo, px, y, pz, { yaw });
  };
  for (const [lx, lz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const [px, pz] = turn(x, z, yaw, lx * (w / 2 - 0.08), lz * 0.28);
    b.cylinder(0x2a1c10, 0.022, 0.1, px, 0, pz, { sides: 8, topRadius: 0.03, solid: false });
  }
  put(shade(cloth, 0.9), soft(w, 0.26, 0.74, 0.04, 2), 0, 0.23, 0);
  put(cloth, soft(w, 0.52, 0.17, 0.06, 3), 0, 0.58, -0.335);
  for (const s of [-1, 1]) put(cloth, soft(arm, 0.4, 0.74, 0.06, 3), s * (w / 2 - arm / 2), 0.42, 0);
  for (let i = 0; i < seats; i++) {
    const lx = -inside / 2 + (i + 0.5) * each;
    put(soft2, soft(each - 0.02, 0.13, 0.56, 0.05, 3), lx, 0.4, 0.07);
    put(soft2, soft(each - 0.04, 0.34, 0.1, 0.045, 3), lx, 0.62, -0.21);
  }
  const across = Math.abs(Math.sin(yaw)) > 0.7;
  const hw = (across ? 0.74 : w) / 2;
  const hd = (across ? w : 0.74) / 2;
  b.occupy(x - hw, x + hw, z - hd, z + hd, 0.55);
}

/** A low glass-topped coffee table */
export function coffeeTable(b: Builder, x: number, z: number, w = 1.1, d = 0.6, wood = 0x5b3a1e): void {
  b.shape(0xcbd5e1, soft(w, 0.03, d, 0.012, 2), x, 0.4, z);
  b.shape(wood, soft(w - 0.08, 0.04, d - 0.08, 0.015, 2), x, 0.2, z);
  for (const [lx, lz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) b.cylinder(wood, 0.025, 0.39, x + lx * (w / 2 - 0.07), 0, z + lz * (d / 2 - 0.07), { sides: 8, solid: false });
  b.occupy(x - w / 2, x + w / 2, z - d / 2, z + d / 2, 0.42);
}

/** A service counter: a panelled front on a dark plinth, a top that overhangs it */
export function serviceCounter(b: Builder, x: number, z: number, w: number, colour = 0x7c4a1e, top = 0xe7e5e4, d = 0.9, h = 1.05): void {
  b.box(0x1f2937, w - 0.08, 0.1, d - 0.12, x, 0, z, { solid: false });
  b.shape(colour, soft(w, h - 0.1, d, 0.03, 2), x, 0.1 + (h - 0.1) / 2, z);
  const panels = Math.max(1, Math.round(w / 0.9));
  const pw = w / panels;
  for (let i = 0; i < panels; i++) {
    for (const s of [-1, 1]) b.shape(shade(colour, 1.18), soft(pw - 0.14, h - 0.42, 0.025, 0.01, 2), x - w / 2 + (i + 0.5) * pw, 0.1 + (h - 0.1) / 2, z + s * (d / 2 + 0.004));
  }
  b.shape(top, soft(w + 0.12, 0.06, d + 0.12, 0.022, 2), x, h + 0.03, z);
  b.occupy(x - w / 2, x + w / 2, z - d / 2, z + d / 2, h + 0.05);
}

/** An office desk with drawers, a screen and a keyboard, and the worker's chair behind it (toward +z) */
export function officeDesk(b: Builder, x: number, z: number, colour = 0xd6d3d1): void {
  b.shape(colour, soft(1.6, 0.04, 0.78, 0.016, 2), x, 0.735, z);
  for (const s of [-1, 1]) b.box(shade(colour, 0.8), 0.04, 0.715, 0.7, x + s * 0.74, 0, z, { solid: false });
  b.box(shade(colour, 0.85), 1.44, 0.4, 0.03, x, 0.3, z - 0.3, { solid: false });
  b.box(shade(colour, 0.9), 0.4, 0.55, 0.6, x + 0.5, 0.15, z, { solid: false });
  for (const y of [0.2, 0.38, 0.56]) b.box(0x9ca3af, 0.14, 0.015, 0.02, x + 0.5, y, z + 0.31, { solid: false });
  b.cylinder(0x1f2937, 0.1, 0.015, x - 0.1, 0.757, z - 0.16, { sides: 14, solid: false }).box(0x1f2937, 0.04, 0.14, 0.03, x - 0.1, 0.77, z - 0.18, { solid: false });
  b.shape(0x0f172a, soft(0.6, 0.36, 0.03, 0.012, 2), x - 0.1, 1.07, z - 0.18).box(0x38bdf8, 0.54, 0.3, 0.01, x - 0.1, 0.92, z - 0.16, { glow: true, solid: false });
  b.shape(0x111827, soft(0.42, 0.02, 0.14, 0.008, 2), x - 0.1, 0.767, z + 0.12).shape(0x111827, soft(0.06, 0.025, 0.1, 0.01, 2), x + 0.22, 0.767, z + 0.12);
  b.occupy(x - 0.8, x + 0.8, z - 0.4, z + 0.4, 0.78);
  officeChair(b, x - 0.1, z + 0.78, Math.PI);
}

/** A swivel chair: a star foot on castors, a gas column, a padded seat and back. Faces `yaw`. */
export function officeChair(b: Builder, x: number, z: number, yaw: number, cloth = 0x1f2937): void {
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    b.box(0x27272a, 0.04, 0.03, 0.26, x + Math.sin(a) * 0.13, 0.06, z + Math.cos(a) * 0.13, { yaw: a, solid: false });
    b.cylinder(0x18181b, 0.03, 0.05, x + Math.sin(a) * 0.25, 0, z + Math.cos(a) * 0.25, { sides: 8, solid: false });
  }
  b.cylinder(0x52525b, 0.03, 0.34, x, 0.07, z, { sides: 10, solid: false });
  b.shape(cloth, soft(0.48, 0.09, 0.46, 0.04, 3), x, 0.42, z, { yaw });
  const [bx, bz] = turn(x, z, yaw, 0, -0.26);
  b.shape(cloth, curvedPanel(0.44, 0.5, 0.06, 0.04, 0.028), bx, 0.78, bz, { yaw });
  const [sx, sz] = turn(x, z, yaw, 0, -0.26);
  b.box(0x27272a, 0.06, 0.3, 0.03, sx, 0.4, sz, { yaw, solid: false });
  b.occupy(x - 0.24, x + 0.24, z - 0.24, z + 0.24, 0.5);
}

/** A potted plant: a tapered glazed pot, soil, and long leaves that arch out */
export function pottedPlant(b: Builder, x: number, z: number, pot = 0x9a3412): void {
  b.cylinder(pot, 0.2, 0.46, x, 0, z, { sides: 18, topRadius: 0.29, solid: false });
  b.cylinder(shade(pot, 1.15), 0.31, 0.05, x, 0.44, z, { sides: 18, solid: false });
  b.cylinder(0x3b2416, 0.27, 0.02, x, 0.475, z, { sides: 14, solid: false });
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4;
    const out = 0.12 + (i % 3) * 0.07;
    const leaf = new THREE.SphereGeometry(0.5, 8, 6);
    leaf.scale(0.17, 0.95 + (i % 3) * 0.16, 0.05);
    leaf.rotateX(0.25 + (i % 3) * 0.28);
    b.shape([0x15803d, 0x166534, 0x22863a][i % 3], leaf, x + Math.sin(a) * out, 0.92 + (i % 2) * 0.1, z + Math.cos(a) * out, { yaw: a });
  }
  b.occupy(x - 0.32, x + 0.32, z - 0.32, z + 0.32, 1.2);
}

/** Shelving with goods on it: two uprights, four boards, cartons and tins in rows */
export function goodsShelf(b: Builder, x: number, z: number, w: number, goods: number[], yaw = 0): void {
  for (const lx of [-w / 2 + 0.03, w / 2 - 0.03]) {
    const [px, pz] = turn(x, z, yaw, lx, 0);
    b.box(0x52525b, 0.05, 2.1, 0.46, px, 0, pz, { yaw, solid: false });
  }
  const [kx, kz] = turn(x, z, yaw, 0, -0.22);
  b.box(0x71717a, w - 0.06, 2.0, 0.02, kx, 0.05, kz, { yaw, solid: false });
  for (const y of [0.16, 0.74, 1.32, 1.94]) b.shape(0xa8a29e, soft(w - 0.04, 0.035, 0.46, 0.012, 1), x, y, z, { yaw });
  for (let row = 0; row < 3; row++) {
    const n = Math.floor((w - 0.12) / 0.2);
    for (let i = 0; i < n; i++) {
      const hex = goods[(i + row * 2) % goods.length];
      const lx = -((n - 1) * 0.2) / 2 + i * 0.2;
      const [px, pz] = turn(x, z, yaw, lx, 0.06);
      const y = 0.18 + row * 0.58;
      const kind = (Math.floor(i / 3) + row) % 3;
      if (kind === 0) b.cylinder(hex, 0.08, 0.24, px, y, pz, { sides: 10, solid: false }).cylinder(0xe5e7eb, 0.075, 0.02, px, y + 0.24, pz, { sides: 10, solid: false });
      else if (kind === 1) b.box(hex, 0.16, 0.32, 0.22, px, y, pz, { yaw, solid: false }).box(0xf8fafc, 0.13, 0.08, 0.225, px, y + 0.14, pz, { yaw, solid: false });
      else b.cylinder(hex, 0.06, 0.26, px, y, pz, { sides: 10, topRadius: 0.05, solid: false }).cylinder(shade(hex, 0.6), 0.028, 0.08, px, y + 0.26, pz, { sides: 8, solid: false });
    }
  }
  const across = Math.abs(Math.sin(yaw)) > 0.7;
  b.occupy(x - (across ? 0.25 : w / 2), x + (across ? 0.25 : w / 2), z - (across ? w / 2 : 0.25), z + (across ? w / 2 : 0.25), 2.1);
}

/** A barber's or a stylist's chair before its mirror (the mirror toward -z): a chrome foot, a padded seat with arms, a back with a headrest, a footrest */
export function styleChair(b: Builder, x: number, z: number): void {
  const leather = 0x1c1917;
  b.cylinder(0xd1d5db, 0.34, 0.04, x, 0, z, { sides: 24, topRadius: 0.3, solid: false }).cylinder(0xe5e7eb, 0.06, 0.38, x, 0.04, z, { sides: 14, solid: false });
  b.shape(leather, soft(0.58, 0.13, 0.54, 0.05, 3), x, 0.46, z);
  b.shape(leather, soft(0.54, 0.62, 0.1, 0.045, 3), x, 0.84, z + 0.29).shape(leather, soft(0.26, 0.16, 0.1, 0.045, 3), x, 1.25, z + 0.3);
  for (const s of [-1, 1]) b.shape(leather, soft(0.07, 0.05, 0.44, 0.02, 2), x + s * 0.32, 0.76, z).cylinder(0xd1d5db, 0.018, 0.24, x + s * 0.32, 0.5, z - 0.15, { sides: 8, solid: false });
  b.box(0xd1d5db, 0.05, 0.22, 0.04, x, 0.18, z - 0.36, { solid: false }).shape(0x9ca3af, soft(0.4, 0.03, 0.16, 0.012, 2), x, 0.16, z - 0.48);
  b.occupy(x - 0.36, x + 0.36, z - 0.34, z + 0.36, 0.6);
  // The mirror in its lit frame over a shelf with bottles, combs and clippers
  b.shape(0x78350f, soft(1.2, 0.07, 0.4, 0.02, 2), x, 0.92, z - 1.15);
  for (const s of [-1, 1]) b.box(0x5b3a1e, 0.06, 0.88, 0.34, x + s * 0.55, 0, z - 1.15, { solid: false });
  b.occupy(x - 0.6, x + 0.6, z - 1.36, z - 0.95, 0.95);
  b.box(0x3b2416, 1.12, 1.32, 0.05, x, 1.04, z - 1.32, { solid: false }).box(0xcfe6f2, 0.98, 1.18, 0.02, x, 1.11, z - 1.29, { solid: false });
  for (let i = 0; i < 5; i++) for (const s of [-1, 1]) b.cylinder(0xfff1cf, 0.035, 0.05, x + s * 0.53, 1.16 + i * 0.26, z - 1.28, { sides: 8, glow: true, solid: false });
  for (let i = 0; i < 5; i++) b.cylinder([0x1d4ed8, 0xf8fafc, 0xdb2777, 0x111827, 0x15803d][i], 0.03, 0.16, x - 0.42 + i * 0.12, 0.955, z - 1.24, { sides: 8, solid: false });
  b.shape(0x111827, soft(0.07, 0.06, 0.18, 0.02, 2), x + 0.35, 0.985, z - 1.1);
}
