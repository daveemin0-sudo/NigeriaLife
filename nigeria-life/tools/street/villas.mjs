// villas.mjs  the big houses behind the walls of Ikoyi and Banana Island: six of them, as they are built there now and as they were thirty years ago
import { V, quad, box, face, wall, window_, reveal, tube, lathe, frame, at, rnd, pick, between, aircon, making } from './kit.mjs';
import { edges, prism } from './fine.mjs'; import { hipRoof, tank, dish, door } from './block.mjs';
// Laid out as the house is seen from its street: x to the right, y up, z out towards you. (In the file every building looks to -x.)
const O = V(0, 0, 0); export const Fr = (x, y, z) => frame(V(-z, y, x), V(0, 0, 1), V(-1, 0, 0));
export const B = (x, y, z, w, h, d, o, faces = 'flrbt') => box(Fr(x - w / 2, y, z + d / 2 - d), 0, w, 0, h, 0, d, { step: 4, ...o, at: O }, faces);
const DARK = '#2c3135', WHITE = '#f3f1ea', SLATE = '#4a4f55', STONE = '#b7a78e', TIMBER = '#9a6a42';
export const plaster = (tint, k) => ({ layer: 'plaster', tint, step: 4, ...(k ? { k } : {}) }); export const plain = (tint) => ({ layer: 'plain', tint, step: 4 });
/** A part of the house: a box with its openings cut in each side. An opening: [middle, height, width, tall, what] measured along that side as you face it */
export function part(x, y, z, w, h, d, wo, open = {}) {
  const E = edges([[-z - d / 2, x - w / 2], [-z - d / 2, x + w / 2], [-z + d / 2, x + w / 2], [-z + d / 2, x - w / 2]]);
  ['front', 'right', 'back', 'left'].forEach((side, i) => {
    const e = E[i], holes = []; e.o = e.o.clone().setY(y);
    for (const [c, v, ww, hh, what = 'sash', o = {}] of open[side] ?? []) {
      const u = e.w / 2 + c - ww / 2; holes.push([u, v, ww, hh]);
      if (what === 'slide') { if (making.far) { face(e, u, v, ww, hh, 0.03, { layer: 'window', uv: [0, 0, Math.max(1, Math.round(ww / 1.3)), 1], step: 99 }); continue; } window_(e, u, v, ww, hh, { wallO: wo, frameTint: DARK, mull: Math.max(2, Math.round(ww / 1.05)), depth: 0.16, stain: 0, sill: false, near: true, transom: hh > 3 ? 0.62 : 0 }); }
      else if (what === 'door') { if (making.far) { face(e, u, v, ww, hh, 0.03, { layer: 'planks', tint: o.tint ?? '#5b3a22', step: 99 }); continue; } door(e, u, v, ww, hh, { tint: o.tint ?? '#5b3a22', wallO: wo, panel: hh < 2.4 }); }
      else if (what === 'garage') { if (!making.far) reveal(e, u, v, ww, hh, 0.2, wo); face(e, u, v, ww, hh, making.far ? 0.03 : -0.2, { layer: 'shutter', tint: o.tint ?? '#8b9196', size: 1.6, spin: true, step: 9 }); }
      else { window_(e, u, v, ww, hh, { wallO: wo, frameTint: o.frame ?? '#eceae2', mull: 2, depth: 0.15, hood: o.hood ?? 0.3, stain: 0.25, bars: !!o.bars, near: true, ac: o.ac ?? 0, sill: true }); if (o.shut && !making.far) for (const q of [u - ww * 0.36 - 0.06, u + ww + 0.06]) box(e, q, q + ww * 0.36, v, v + hh, 0, 0.05, { layer: 'planks', tint: o.shut, step: 9 }, 'flrt'); }
    }
    wall(e, e.w, h, holes, wo);
  });
}
export const slab = (x, y, z, w, h, d, tint = SLATE) => B(x, y, z, w, h, d, plain(tint), 'flrbtd');
export const flat = (x, y, z, w, d) => quad(V(-z - d / 2, y, x + w / 2), V(d, 0, 0), V(0, 0, -w), { layer: 'dirtyConcrete', tint: '#b9b4a8', step: 4, at: O });
export function rail(x, y, z, w, d, glass) { const F = Fr(x - w / 2, y, z); // a balcony: its slab, a rail round three sides
  slab(x, y - 0.2, z + d / 2, w, 0.2, d, '#f3f1ea'); const g = { ...plain('#aac0c8'), step: 9, at: O }; if (glass) { box(F, 0.05, w - 0.05, 0.06, 0.92, d - 0.07, d - 0.03, g, 'fb'); for (const u of [0.03, w - 0.07]) box(F, u, u + 0.04, 0.06, 0.92, 0, d - 0.05, g, 'lr'); box(F, 0, w, 0.92, 0.98, d - 0.1, d, { layer: 'metal', tint: '#9aa1a5', step: 9 }, 'fbt'); }
  else { if (making.far) { face(F, 0, 0, w, 0.9, d, { ...plain('#dcd8cc') }); return; } for (let u = 0.12; u < w - 0.08; u += 0.3) lathe(at(F, u, 0, d - 0.1), [[0.09, 0], [0.09, 0.08], [0.05, 0.14], [0.1, 0.34], [0.05, 0.6], [0.08, 0.76]], { layer: 'plain', tint: WHITE, at: O }, 6); box(F, 0, w, 0.76, 0.9, d - 0.2, d, plain(WHITE), 'flrtbd'); for (const u of [0, w - 0.18]) box(F, u, u + 0.18, 0, 0.9, 0, d, plain(WHITE), 'flrt'); } }
export const lamp = (x, y, z) => { if (!making.far) box(Fr(x, y, z), 0, 0.14, 0, 0.3, 0, 0.14, { layer: 'plain', tint: [2.2, 1.9, 1.3], step: 9, at: O }, 'flrtd'); };
/** What stands behind every such house: the tank on its frame, the generator in its box, the air conditioners, a dish */
export function behind(w, back, h) {
  const F = Fr(-w / 2 + 1.2, 0, back - 1.5); if (!making.far) { for (const [u, n] of [[0, 0], [1.6, 0], [0, 1.2], [1.6, 1.2]]) box(F, u, u + 0.1, 0, 3.4, n, n + 0.1, { layer: 'metal', tint: '#6d6f70', step: 9, at: O }, 'flrb'); box(F, -0.1, 1.8, 3.4, 3.5, -0.1, 1.4, { layer: 'metal', tint: '#6d6f70', step: 9, at: O }, 'flrbtd'); }
  tank(at(F, 0.85, 3.5, 0.65), 0.78, 1.7); B(w / 2 - 2, 0, back - 0.95, 2.1, 1.35, 1.1, { layer: 'metal', tint: '#d9b23a', step: 9 }, 'flrbt'); dish(V(-back - 1, h + 0.62, w / 2 - 2.4), 0.55, 2.4);
}
const cond = (e) => { if (!making.far) aircon(e.F, e.u, e.v); };
export const sideWins = (d, floors, st, o = {}) => Array.from({ length: floors }, (_, f) => [[-d * 0.26, 1.0 + f * st, 1.3, 1.45, 'sash', o], [d * 0.22, 1.0 + f * st, 1.3, 1.45, 'sash', { ...o, ac: 0.6 }]]).flat();
export const backWins = (w, floors, st, o = {}) => Array.from({ length: floors }, (_, f) => [[-w * 0.32, 1.0 + f * st, 1.5, 1.45, 'sash', { ...o, ac: 0.5 }], [0, (f ? 1.0 : 0.05) + f * st, f ? 1.5 : 1, f ? 1.45 : 2.2, f ? 'sash' : 'door', o], [w * 0.3, 1.0 + f * st, 1.5, 1.45, 'sash', o]]).flat();
export const VILLAS = [
  // Contemporary: two white boxes, the upper one out over the drive, tall glass, a screen of timber
  ['v1', 15, 12, 7.6, () => {
    const wo = plaster(WHITE), up = plaster('#fbfaf5'); part(0, 0, -0.5, 15, 3.5, 11, wo, { front: [[-4.6, 0.12, 4.6, 2.8, 'slide'], [0.1, 0.05, 1.3, 2.5, 'door', { tint: '#4a2f1c' }], [5.6, 0.02, 3, 2.6, 'garage', { tint: '#5a6066' }]], left: sideWins(11, 1, 3.5), right: sideWins(11, 1, 3.5), back: backWins(15, 1, 3.5) });
    part(-2.4, 3.7, 0.1, 10.2, 3.4, 11.6, up, { front: [[-1, 0.35, 6.6, 2.65, 'slide']], left: [[2.6, 0.9, 3.2, 1.5, 'slide'], [-2.6, 0.9, 1.3, 1.5]], right: [[-2, 0.9, 2.4, 1.6, 'slide']], back: [[-2.6, 0.9, 1.6, 1.5], [2.6, 0.9, 1.6, 1.5]] });
    slab(-2.4, 7.1, 0.2, 10.9, 0.32, 12.4); slab(-2.4, 3.5, 0.1, 10.3, 0.2, 11.7, '#e9e6dc'); flat(5.1, 3.52, -0.5, 4.9, 11); for (const [x, z, w, d] of [[5.1, 4.9, 4.9, 0.2], [7.4, -0.5, 0.2, 11], [5.1, -5.9, 4.9, 0.2]]) B(x, 3.5, z, w, 0.6, d, wo); flat(-2.4, 7.44, 0.2, 10.4, 11.9);
    B(3.4, 0, 5.15, 2.2, 7.7, 0.55, { layer: 'slabs', tint: STONE }); if (!making.far) for (let x = -1.95; x < 2.2; x += 0.2) if (x < -0.75 || x > 0.95) B(x, 0.06, 5.13, 0.09, 3.36, 0.1, { layer: 'planks', tint: TIMBER, step: 9 }, 'flr'); rail(-3.4, 3.72, 5.85, 6.9, 1.15, true);
    for (const x of [-7.05, 2]) B(x, 0, 6.5, 0.35, 3.5, 0.35, plain('#e9e6dc'), 'flrb'); if (!making.far) for (const z of [-3, -0.4]) { const F = frame(V(-z, 3.75, 3.4), V(0, 0, 1), V(-0.94, 0.34, 0)); F.v = V(0.34, 0.94, 0); quad(V(-z, 3.7, 3.3), V(0, 0, 3.6), V(1.9, 0.75, 0), { layer: 'glassWall', size: 13, at: O }); void F; }
    lamp(-1.6, 2.3, 5.05); lamp(3.95, 2.3, 5.05); behind(15, -6, 3.55);
  }],
  // Columns: the mansion of the nineties, a porch two floors high under a hipped roof
  ['v2', 14.4, 11.6, 9.6, () => {
    const wo = plaster('#efe8d8'), sh = { hood: 0, frame: '#ffffff', shut: '#4d5b52' }; B(0, 0, 0, 14.8, 0.35, 11.6, { layer: 'slabs', tint: '#a99e8b' }, 'flrbt');
    part(0, 0.35, -0.8, 14.4, 6.95, 10, wo, { front: [[-5.6, 0.85, 1.3, 1.9, 'sash', sh], [-3.6, 0.85, 1.3, 1.9, 'sash', sh], [0, 0.03, 1.9, 2.7, 'door', { tint: '#3f2716' }], [3.6, 0.85, 1.3, 1.9, 'sash', sh], [5.6, 0.85, 1.3, 1.9, 'sash', sh], [-5.6, 4.3, 1.3, 1.7, 'sash', sh], [-3.6, 4.3, 1.3, 1.7, 'sash', sh], [0, 3.75, 2.3, 2.4, 'slide'], [3.6, 4.3, 1.3, 1.7, 'sash', sh], [5.6, 4.3, 1.3, 1.7, 'sash', sh]], left: sideWins(10, 2, 3.4), right: sideWins(10, 2, 3.4), back: backWins(14.4, 2, 3.4) });
    for (const x of [-2.9, -1.15, 1.15, 2.9]) { if (making.far) B(x, 0.35, 5.2, 0.5, 6.4, 0.5, plain(WHITE), 'flr'); else lathe(V(-5.2, 0.35, x), [[0.42, 0], [0.42, 0.14], [0.31, 0.24], [0.29, 3.2], [0.25, 6], [0.38, 6.2], [0.42, 6.42]], { layer: 'plain', tint: WHITE, at: O }, 12); }
    slab(0, 6.78, 4.75, 7.2, 0.55, 2.4, WHITE); slab(0, 7.1, -0.8, 15, 0.22, 10.6, WHITE); if (!making.far) slab(0, 3.72, 4.25, 14.5, 0.16, 0.14, WHITE);
    hipRoof(-4.2, 5.8, -7.2, 7.2, 7.32, 2.3, { layer: 'roof', tint: '#6a4a40', over: 0.6 }); hipRoof(-6, -3, -3.4, 3.4, 7.32, 1.3, { layer: 'roof', tint: '#6a4a40', over: 0.35 });
    rail(0, 4.05, 4.2, 4.2, 0.95, false); for (let i = 0; i < 3; i++) B(0, 0, 6.2 - i * 0.3, 5 - i * 0.5, 0.12 + i * 0.12, 0.34, { layer: 'concrete', tint: '#cfc7b8' }, 'flrt'); lamp(-1.5, 2.6, 4.2); lamp(1.36, 2.6, 4.2); behind(14.4, -5.8, 7.9);
  }],
  // Flats of three floors: long balconies of glass, a dark top floor set back
  ['v3', 15.4, 12, 10.6, () => {
    const wo = plaster('#f1efe8'); const pair = (y, h) => [[-4.7, y, 4.7, h, 'slide'], [4.7, y, 4.7, h, 'slide']];
    part(0, 0, -0.5, 15.4, 7, 11, wo, { front: [...pair(0.15, 2.7), ...pair(3.72, 2.6)], left: [...sideWins(11, 2, 3.5)], right: sideWins(11, 2, 3.5), back: backWins(15.4, 2, 3.5) });
    part(0, 7, -1.4, 12.4, 3.25, 8.6, plaster('#6b7075'), { front: [[0, 0.2, 9.8, 2.5, 'slide']], left: [[0, 0.9, 2, 1.5, 'slide']], right: [[0, 0.9, 2, 1.5, 'slide']], back: [[-3, 1, 1.5, 1.4], [3, 1, 1.5, 1.4]] }); slab(0, 10.25, -1.2, 13.4, 0.26, 9.8, '#f6f4ee'); flat(0, 10.53, -1.2, 13, 9.4); flat(0, 7.02, -0.5, 15.3, 10.9);
    for (const x of [-4.7, 4.7]) rail(x, 3.6, 5, 5.8, 1.5, true); rail(0, 7.05, 4.75, 15.2, 0.3, true); if (!making.far) for (const s of [-1, 1]) box(frame(V(-5 + 0, 7.05, s * 7.6), V(1, 0, 0), V(0, 0, s)), 0, 9, 0.05, 0.95, -0.04, 0, { ...plain('#aac0c8'), at: O }, 'fb');
    B(0, 0, 5.1, 3.1, 7.9, 0.7, { layer: 'slabs', tint: STONE }); const F = Fr(-0.85, 0, 5.46); face(F, 0, 0.08, 1.7, 2.5, 0.02, { layer: 'window', uv: [0, 0, 2, 1], step: 9, at: O }); face(F, 0.3, 3.3, 1.1, 3.6, 0.02, { layer: 'glassWall', size: 6, step: 9, at: O }); slab(0, 2.8, 6, 3.6, 0.2, 1.9); lamp(-1.35, 2.2, 5.46); lamp(1.2, 2.2, 5.46); behind(15.4, -6, 10.5);
  }],
  // Terracotta: cream walls, a tiled roof on two heights, a porch
  ['v4', 15, 11.6, 9, () => {
    const wo = plaster('#ecd9b0'), o = { hood: 0, frame: '#6b4a2f', shut: '#7a4b2c' }; part(-2.6, 0, -0.6, 9.4, 6.6, 10, wo, { front: [[-3.3, 0.9, 1.4, 1.6, 'sash', o], [3.5, 0.9, 1.4, 1.6, 'sash', o], [-3.3, 4.2, 1.2, 1.5, 'sash', o], [0, 3.62, 2.2, 2.2, 'slide'], [3.4, 4.2, 1.2, 1.5, 'sash', o]], left: sideWins(10, 2, 3.3), right: [[-2, 4.2, 1.3, 1.4], [2, 4.2, 1.3, 1.4]], back: backWins(9.4, 2, 3.3) });
    part(4.6, 0, -0.4, 5.8, 3.6, 9, wo, { front: [[0.1, 0.02, 3.6, 2.6, 'garage', { tint: '#8a6040' }]], right: sideWins(9, 1, 3.3), back: [[0, 1, 1.5, 1.4]] }); part(-2.6, 0, 5, 4.8, 3.2, 1.7, wo, { front: [[0, 0.03, 2.4, 2.5, 'door', { tint: '#4a2c17' }]] });
    hipRoof(-4.4, 5.6, -7.3, 2.1, 6.6, 2.1, { layer: 'roof', tint: '#b5512f', over: 0.65 }); hipRoof(-4.1, 4.9, 1.7, 7.5, 3.6, 1.5, { layer: 'roof', tint: '#b5512f', over: 0.55 }); hipRoof(-5.85, -4.1, -5, -0.2, 3.2, 0.8, { layer: 'roof', tint: '#b5512f', over: 0.4 });
    rail(-2.6, 3.62, 4.4, 3.2, 0.9, false); lamp(-4.5, 2.2, 5.86); lamp(-0.9, 2.2, 5.86); behind(14.8, -5.6, 4.1);
  }],
  // Three floors of clean lines: grey stone below, white over it, a lit stair of glass
  ['v5', 14.6, 12, 10.9, () => {
    const st = { layer: 'slabs', tint: '#a8a196', step: 4 }, wo = plaster('#f5f3ec'); part(0, 0, -0.4, 14.6, 3.4, 11.2, st, { front: [[-4.6, 0.5, 4, 2.4, 'slide'], [-0.6, 0.05, 1.7, 2.6, 'door', { tint: '#3a2616' }], [5.6, 0.02, 2.8, 2.5, 'garage', { tint: '#50565c' }]], left: sideWins(11.2, 1, 3.4), right: sideWins(11.2, 1, 3.4), back: backWins(14.6, 1, 3.4) });
    part(0, 3.4, -0.4, 14.6, 3.5, 11.2, wo, { front: [[-3.8, 0.4, 5.6, 2.5, 'slide'], [5.6, 0.9, 2, 1.7, 'slide']], left: sideWins(11.2, 1, 3.4), right: sideWins(11.2, 1, 3.4), back: [[-4, 1, 1.5, 1.4], [0, 1, 1.5, 1.4], [4, 1, 1.5, 1.4]] }); part(-2.6, 6.9, -1.2, 9, 3.3, 9, wo, { front: [[-1.2, 0.3, 5.6, 2.5, 'slide']], left: [[0, 0.9, 2.4, 1.5, 'slide']], right: [[1, 0.9, 2, 1.5, 'slide']], back: [[0, 1, 1.8, 1.4]] });
    slab(-2.6, 10.2, -1, 10, 0.26, 10.2); flat(-2.6, 10.48, -1, 9.6, 9.8); slab(0, 6.8, -0.3, 15, 0.2, 11.8); flat(0, 7.02, -0.3, 14.8, 11.6); const F = Fr(2.15, 0, 5.2); box(F, -0.15, 2.05, 0.2, 7.6, 0, 0.35, { layer: 'plain', tint: DARK, at: O }, 'flrt'); face(F, 0, 0.35, 1.9, 7.1, 0.37, { layer: 'glassWall', size: 9, step: 4, at: O });
    slab(-0.6, 3, 6, 5.4, 0.22, 2, '#eceae2'); for (const x of [1.85, -3.05]) B(x, 0, 6.8, 0.24, 3, 0.24, plain(DARK), 'flrb'); rail(-3.8, 3.75, 5.2, 6.2, 1.2, true); rail(0, 7.05, 5.1, 14.6, 0.3, true); lamp(0.6, 2.2, 5.2); behind(14.6, -6, 7.02);
  }],
  // Two houses in one, the gables side by side: the staff houses of old Ikoyi, repainted
  ['v6', 15, 12, 8, () => {
    for (const s of [-1, 1]) { const c = s * 3.75, wo = plaster(s < 0 ? '#e9e3d2' : '#d9dccb'), o = { hood: 0.35, bars: true }; part(c, 0, -0.6, 7.5, 6, 10.4, wo, { front: [[-1.9, 0.75, 2.4, 1.7, 'sash', o], [-1.9, 3.85, 1.5, 1.5, 'sash', { hood: 0.35 }], [1.4, 3.15, 1.6, 2.2, 'slide']], [s < 0 ? 'left' : 'right']: sideWins(10.4, 2, 2.95), back: backWins(7.5, 2, 2.95) }); part(c + 1.4, 0, 5.2, 3.2, 2.9, 1.5, { layer: 'chipped', tint: s < 0 ? '#cdbb98' : '#b3ab93', step: 4 }, { front: [[0, 0.03, 1.1, 2.2, 'door', { tint: s < 0 ? '#4a2c17' : '#2f4a3c' }]] }); slab(c + 1.4, 2.9, 5.3, 3.8, 0.2, 2.1, '#d8d2c2');
      hipRoof(-4.6, 5.8, c - 3.7, c + 3.7, 6, 1.9, { layer: 'roof', tint: s < 0 ? '#6f747a' : '#8d4a38', over: 0.45 }); rail(c + 1.4, 3.15, 4.6, 3.3, 1.45, false); lamp(c + 0.5, 2.3, 5.95); }
    behind(15, -5.8, 6.7);
  }],
];
void prism; void tube; void rnd; void pick; void between; void cond; void reveal;
