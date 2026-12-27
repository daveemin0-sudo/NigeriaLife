import type { Builder } from './ArchKit';
import type { SignSheet } from './SignSheet';

/**
 * Ladipo's look, for the market seen from the road and walked inside: rows of lockup shops under
 * corrugated roofs, their fronts piled with what they sell (stacks of tyres, tokunbo engines on
 * pallets, bumpers and doors leaning, exhaust pipes, headlamps on racks), each with its board; and
 * cars up on jacks with their bonnets open where the mechanics work.
 *
 * Shops are laid along a street: `along` gives the point at distance u along the street's line and v
 * out from its middle (to either side), and the shops face the street.
 */

export type Frame = (u: number, v: number) => [number, number];

export const PART_SHOPS: Array<[string, string, string]> = [
  ['ALHAJI PARTS', 'Toyota · Honda · Lexus', '#7c2d12'], ['TOKUNBO ENGINES', 'Engines · Gearboxes', '#1f2937'], ['TYRE WORLD', 'New · Tokunbo · Rims', '#111827'],
  ['HEADLAMP CITY', 'Lights · Mirrors', '#1e3a8a'], ['BRAKE & CLUTCH', 'Pads · Discs · Kits', '#b91c1c'], ['BENZ SPECIALIST', 'Original parts', '#334155'],
  ['SHOCK HOUSE', 'Shocks · Springs', '#065f46'], ['EXHAUST MASTER', 'Pipes · Silencers', '#57534e'], ['BATTERY HOUSE', 'All sizes', '#ca8a04'],
  ['PANEL BEATER', 'Bumpers · Doors · Paint', '#9a3412'], ['AUTO ELECTRICIAN', 'Wiring · AC · Scan', '#0f766e'], ['RADIATOR DOCTOR', 'Repair · Flush', '#0369a1'],
  ['GEARBOX KING', 'Auto · Manual', '#4c1d95'], ['LEXUS PARTS', 'RX · GX · ES', '#0f172a'], ['HONDA ORIGINAL', 'Accord · Civic · CR-V', '#be123c'], ['OIL & FILTER', 'Engine oil · Filters', '#a16207'],
];

/** A stack of tyres standing on the ground */
export function tyreStack(b: Builder, x: number, z: number, count: number): void {
  for (let i = 0; i < count; i++) b.cylinder(0x111111, 0.36, 0.24, x, i * 0.24, z, { sides: 12, solid: false }).cylinder(0x3f3f46, 0.18, 0.25, x, i * 0.24, z, { sides: 10, solid: false });
}

/** An engine block on a wooden pallet: the block, the head, the manifold, oily */
export function engine(b: Builder, x: number, z: number, yaw = 0): void {
  b.box(0xa16207, 1.0, 0.12, 0.9, x, 0, z, { yaw, solid: false });
  b.box(0x52525b, 0.75, 0.55, 0.6, x, 0.12, z, { yaw, solid: false }).box(0x3f3f46, 0.7, 0.18, 0.55, x, 0.67, z, { yaw, solid: false });
  b.box(0x78716c, 0.2, 0.25, 0.6, x + 0.42, 0.4, z, { yaw, solid: false });
}

/**
 * A row of lockup shops on one side of a street: `count` of them, each `width` along it and `deep`
 * into the block, from u0. `side` is which side of the street (v sign), `front` how far out from the
 * street's middle their fronts are. Returns the middles of the shop fronts (for counters and stations).
 */
export function lockups(b: Builder, sheet: SignSheet, at: Frame, faceYaw: number, side: -1 | 1, u0: number, count: number, width: number, front: number, deep: number, seed: number): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  const colours = [0xd6d3d1, 0xe7e5e4, 0xfef3c7, 0xdbeafe, 0xfee2e2];
  for (let i = 0; i < count; i++) {
    const u = u0 + i * width + width / 2;
    const [cx, cz] = at(u, side * (front + deep / 2));
    const [fx, fz] = at(u, side * front);
    const alongX = Math.abs(at(1, 0)[0] - at(0, 0)[0]) > 0.5;
    // The shop's walls and its back, the corrugated roof sloping to the street
    const [lx, lz] = at(u - width / 2 + 0.08, side * (front + deep / 2));
    b.box(colours[(i + seed) % colours.length], alongX ? 0.15 : deep, 3.2, alongX ? deep : 0.15, lx, 0, lz);
    const [bx, bz] = at(u, side * (front + deep - 0.1));
    b.box(colours[(i + seed + 1) % colours.length], alongX ? width : 0.2, 3.2, alongX ? 0.2 : width, bx, 0, bz);
    b.box(0x8a7f72, alongX ? width + 0.1 : deep + 0.8, 0.08, alongX ? deep + 0.8 : width + 0.1, cx, 3.3, cz, { solid: false, pitch: alongX ? side * 0.08 : 0, roll: alongX ? 0 : -side * 0.08 });
    // What it sells, out at the front
    const kind = (i + seed) % 5;
    const [gx, gz] = at(u - width * 0.25, side * (front + 0.8));
    const [hx, hz] = at(u + width * 0.25, side * (front + 0.8));
    if (kind === 0) { tyreStack(b, gx, gz, 6); tyreStack(b, hx, hz, 5); }
    else if (kind === 1) { engine(b, gx, gz, faceYaw); engine(b, hx, hz, faceYaw + 0.3); }
    else if (kind === 2) {
      for (let j = 0; j < 4; j++) { const [px, pz] = at(u - width * 0.35 + j * width * 0.22, side * (front + deep - 0.4)); b.box([0x111827, 0xf8fafc, 0x7f1d1d, 0x1e3a8a][j], alongX ? 1.4 : 0.12, 0.5, alongX ? 0.12 : 1.4, px, 0.4 + j * 0.15, pz, { solid: false }); }
      tyreStack(b, gx, gz, 4);
    } else if (kind === 3) {
      for (let j = 0; j < 6; j++) { const [px, pz] = at(u - width * 0.35 + j * width * 0.14, side * (front + deep - 0.3)); b.cylinder(0xd4d4d8, 0.12, 0.25, px, 1.4 + (j % 2) * 0.3, pz, { sides: 8, solid: false, glow: j % 3 === 0 }); }
      engine(b, gx, gz, faceYaw);
    } else {
      for (let j = 0; j < 5; j++) { const [px, pz] = at(u - width * 0.3 + j * 0.25, side * (front + 0.6)); b.cylinder(0x78716c, 0.05, 2.2, px, 0, pz, { sides: 6, solid: false, pitch: 0.15 }); }
      tyreStack(b, hx, hz, 7);
    }
    // A table of small parts at the front
    const [tx, tz] = at(u, side * (front + 0.5));
    b.box(0x78350f, alongX ? 1.0 : 0.6, 0.8, alongX ? 0.6 : 1.0, tx, 0, tz, { solid: false });
    for (let j = 0; j < 4; j++) b.box([0x52525b, 0xa16207, 0x111827, 0xdc2626][j], 0.14, 0.08, 0.14, tx + (alongX ? -0.35 + j * 0.23 : 0), 0.81, tz + (alongX ? 0 : -0.35 + j * 0.23), { solid: false });
    const [name, sub, bg] = PART_SHOPS[(i + seed) % PART_SHOPS.length];
    const [sx, sz] = at(u, side * (front - 0.47));
    // (clear of the roof's edge, which comes out over the front)
    sheet.add([name, sub], bg, '#ffffff', width - 0.3, 0.7, sx, 3.58, sz, faceYaw);
    b.occupy(Math.min(fx, bx) - (alongX ? width / 2 : 0.1), Math.max(fx, bx) + (alongX ? width / 2 : 0.1), Math.min(fz, bz) - (alongX ? 0.1 : width / 2), Math.max(fz, bz) + (alongX ? 0.1 : width / 2), 3.2);
    out.push([fx, fz]);
  }
  return out;
}

/** A car up on a jack with its bonnet open and a wheel off beside it (the car itself is drawn with the parked cars) */
export function bonnetUp(b: Builder, x: number, z: number, yaw: number): void {
  const fx = Math.sin(yaw);
  const fz = Math.cos(yaw);
  b.box(0x52525b, 1.6, 0.06, 1.0, x + fx * 1.9, 1.35, z + fz * 1.9, { yaw, pitch: -0.9, solid: false });
  b.cylinder(0xdc2626, 0.12, 0.35, x - fx * 1.2 + fz * 0.9, 0, z - fz * 1.2 - fx * 0.9, { sides: 8, solid: false });
  b.cylinder(0x111111, 0.33, 0.22, x + fz * 1.6, 0, z - fx * 1.6, { sides: 12, solid: false, pitch: Math.PI / 2 });
}
