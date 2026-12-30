// blocks.mjs  the buildings of the rest of Lagos: seventeen of them, stood along the side streets at the sizes the game's plots ask for
import fs from 'fs'; import { fileURLToPath } from 'url';
import { V, quad, box, face, picture, tube, lathe, frame, at, rnd, reseed, pick, between, making, pieceOf, pieces, lin, LAY } from './kit.mjs'; import { tree, drawnIn } from './tree.mjs';
import { block, shutterShop, glassShop, door, awning } from './block.mjs'; import { SMART } from './smart.mjs'; import { fine } from './fine.mjs'; import { VILLAS } from './villas.mjs';
const UP = 0.02; // (their ground is the pavement's own)
/** What faces the street on the ground: shutters some open, a glass shop, the door to the flats upstairs */
const shops = (kinds, { h = 2.45, dt = '#5b3a22', dw = 0.95, canopy } = {}) => ({ F, w, hole, wo }) => {
  const gap = 0.3, free = w - dw - gap * (kinds.length + 2), sw = free / kinds.length; let u = gap;
  kinds.forEach((k, i) => {
    hole(u, UP, sw, h);
    if (k === 'glass') glassShop(F, u, UP, sw, h, wo, { bays: Math.max(2, Math.round(sw / 1.3)), door: 1, goods: pick(['phones', 'mixed', 'cloth']) });
    else if (k === 'open') shutterShop(F, u, UP, sw, h, wo, { open: 0.82, tint: pick(['#9fb0b8', '#7d9a86', '#a7a08e']), goods: pick(['cloth', 'mixed', 'mixed']) });
    else shutterShop(F, u, UP, sw, h, wo, { open: k === 'half' ? 0.35 : 0, rust: k === 'rust', tint: pick(['#8fa3b0', '#5f7f6b', '#9a8f7c', '#6a7f99']) });
    if (canopy === i) awning(F, u - 0.15, 2.86, sw + 0.3, 1.35, { layer: 'roof', tint: pick(['#b9beb9', '#a9a493']), drop: 0.3 });
    u += sw + gap;
    if (i === 0) { hole(u, UP, dw, 2.15); door(F, u, UP, dw, 2.15, { tint: dt, wallO: wo }); u += dw + gap; }
  });
  for (let i = 0; i < 3; i++) if (rnd() < 0.7) picture(F, between(0.1, w - 1), between(0.9, 1.5), 0.5, 0.7, 0.014, pick(['p1', 'p2', 'p3', 'p4']));
};
/** A house front: a door and barred windows, a step */
const home = ({ dt = '#6b4a30' } = {}) => ({ F, w, hole, wo }) => {
  const u = w * 0.5 - 0.5; hole(u, UP, 1, 2.15); door(F, u, UP, 1, 2.15, { tint: dt, wallO: wo }); box(F, u - 0.3, u + 1.3, 0, 0.14, 0, 0.5, { layer: 'dirtyConcrete', tint: '#a39c8e', step: 9 }, 'flrt');
  void hole;
};
const T = 3.2, C = 3.4, W = 3.6;
/** id, what the game calls it, how many floors, frontage, depth, floor height, the look */
export const LIST = [
  ['t2a', 'tenement', 2, 5.4, 5.4, T, { bays: 2, style: 'balcony', odd: 0, wall: 'chipped', tint: '#d9c48f', trim: '#b9ab8c', rail: '#3c4a55', roof: 'hip', roofL: 'rustRoof', rise: 1.5, bars: 0.7, winW: 1.15, ground: shops(['open'], { canopy: 0 }) }],
  ['t2b', 'tenement', 2, 5.4, 5.4, T, { bays: 2, wall: 'peeling', tint: '#8fb0a6', trim: '#d8d2c2', roof: 'hip', roofL: 'roof', roofT: '#9a6a56', rise: 1.6, hood: 0.4, bars: 0.8, ac: 0.3, winW: 1.2, ground: shops(['rust']) }],
  ['t2c', 'tenement', 2, 5.4, 5.4, T, { bays: 2, wall: 'mossy', tint: '#d7a98f', trim: '#c9c0ae', tanks: 1, dishes: 1, parapet: 0.7, hood: 0.35, bars: 0.6, ac: 0.5, winW: 1.2, ground: shops(['shut'], { dt: '#2f4a3c', canopy: 0 }) }],
  ['t2d', 'tenement', 2, 12.5, 11, T, { bays: 4, style: 'balcony', odd: 1, solid: true, wall: 'chipped', tint: '#c9cdb2', trim: '#ece4d0', roof: 'hip', roofL: 'rustRoof', rise: 2.2, bars: 0.5, ac: 0.3, ground: shops(['open', 'shut', 'half'], { canopy: 1 }) }],
  ['t2e', 'tenement', 2, 6.2, 12, T, { bays: 2, wall: 'chipped', tint: '#c3a98a', trim: '#e0d8c6', roof: 'hip', roofL: 'rustRoof', rise: 1.7, hood: 0.4, bars: 0.7, ac: 0.5, winW: 1.2, ground: shops(['half'], { canopy: 0 }) }],
  ['t3a', 'tenement', 3, 5.4, 5.4, T, { bays: 2, wall: 'chipped', tint: '#c7b9a0', trim: '#9f947e', tanks: 1, dishes: 2, hood: 0.4, bars: 0.7, ac: 0.6, winW: 1.15, ground: shops(['open'], { canopy: 0 }) }],
  ['t3b', 'tenement', 3, 5.4, 5.4, T, { bays: 2, style: 'balcony', odd: 1, wall: 'peeling', tint: '#d7c07a', trim: '#d9d2c0', rail: '#7a3b30', roof: 'hip', roofL: 'roof', roofT: '#8c8f93', rise: 1.6, bars: 0.6, ac: 0.4, winW: 1.15, ground: shops(['shut']) }],
  ['t3c', 'tenement', 3, 12, 11, T, { bays: 4, wall: 'mossy', tint: '#dccba6', trim: '#a58f73', over: 0.7, tanks: 2, dishes: 3, hood: 0.45, bars: 0.5, ac: 0.6, ground: shops(['open', 'rust', 'glass'], { canopy: 0 }) }],
  ['t4a', 'tenement', 4, 11, 11, T, { bays: 4, style: 'balcony', odd: 0, wall: 'chipped', tint: '#d8d3c4', trim: '#8a9a86', rail: '#46607a', tanks: 3, dishes: 3, bars: 0.4, ac: 0.6, ground: shops(['shut', 'open', 'open'], { canopy: 2 }) }],
  ['t4b', 'tenement', 4, 11, 12.5, T, { bays: 4, wall: 'peeling', tint: '#c98e6c', trim: '#dccfb6', over: 0.6, tanks: 2, dishes: 3, hood: 0.4, bars: 0.6, ac: 0.7, winW: 1.35, ground: shops(['half', 'glass', 'rust'], { canopy: 0 }) }],
  ['c3a', 'commercial', 3, 12, 11.5, C, { bays: 4, style: 'strip', wall: 'plaster', tint: '#dcdcd4', trim: '#5f7f8f', tanks: 2, dishes: 1, ground: shops(['glass', 'glass'], { h: 2.6, dt: '#39434a' }) }],
  ['c5a', 'commercial', 5, 12, 12, C, { bays: 5, winW: 1.7, winH: 1.5, wall: 'chipped', tint: '#e3d8b6', trim: '#8f8a7a', over: 0.8, tanks: 2, dishes: 3, ac: 0.85, bars: 0.15, ground: shops(['glass', 'open', 'shut'], { h: 2.6 }) }],
  ['c5b', 'commercial', 5, 12, 12, C, { style: 'fins', wall: 'mossy', tint: '#d6d4cc', trim: '#c4c1b6', fin: '#e2dfd5', tanks: 2, dishes: 2, mast: 5, pipes: [], ground: shops(['glass', 'glass'], { h: 2.6, dt: '#39434a' }) }],
  ['c7a', 'commercial', 7, 11.5, 12, C, { style: 'strip', wall: 'mossy', tint: '#cfd6cf', trim: '#bdb8aa', tanks: 3, dishes: 3, frame: '#7d8485', ground: shops(['glass', 'rust'], { h: 2.6 }) }],
  ['w9a', 'tower', 9, 11.5, 11.5, W, { style: 'fins', wall: 'plaster', tint: '#cdc8bb', trim: '#b9b4a6', fin: '#d9d5c9', tanks: 2, dishes: 2, mast: 7, pipes: [], ground: shops(['glass', 'glass'], { h: 2.7, dt: '#39434a' }) }],
  ['w13a', 'tower', 13, 12, 12, W, { style: 'strip', wall: 'plaster', tint: '#c3ccd2', trim: '#aab2b6', tanks: 2, dishes: 2, mast: 7, pipes: [], ground: shops(['glass', 'glass'], { h: 2.7, dt: '#39434a' }) }],
  ['w18a', 'tower', 18, 13, 13, W, { style: 'curtain', wall: 'plaster', tint: '#d3d6d6', trim: '#bfc6c9', tanks: 2, dishes: 1, mast: 9, pipes: [], glassAll: true, ground: shops(['glass', 'glass'], { h: 2.7, dt: '#39434a' }) }],
];
void quad; void face; void tube; void frame; void at; void V; void home;
for (const far of [false, true]) LIST.forEach(([id, , floors, w, d, fh, look], i) => {
  making.name = `${id}${far ? '_far' : ''}`; making.far = far; reseed(3000 + i * 17);
  const base = fh; block({ side: 'E', x: -d / 2, z0: -w / 2, z1: w / 2, depth: d, base, fh, floors: floors - 1, ...look });
});
// The smart ones of Victoria Island, Ikoyi and Eko Atlantic
for (const far of [false, true]) SMART.forEach(([id, , floors, w, d, fh, look], i) => {
  making.name = `${id}${far ? '_far' : ''}`; making.far = far; reseed(7000 + i * 31); fine(w, d, floors, fh, look(w, d));
  if (!far) picture(frame(V(d / 2 - 0.5, 0, w / 2 - 0.5), V(0, 0, -1), V(1, 0, 0)), 0.6, 0.2, 1.4, 1.2, 0.02, 'leak1'); // (every model has a sheet of its own)
});
for (const far of [false, true]) VILLAS.forEach(([id, w, d, , build], i) => {
  making.name = `${id}${far ? '_far' : ''}`; making.far = far; reseed(9000 + i * 13); build();
  if (!far) picture(frame(V(d / 2 - 0.4, 0, w / 2 - 0.5), V(0, 0, -1), V(1, 0, 0)), 0.6, 0.2, 1.2, 1, -0.6, 'leak1');
});
// ------------------------------------------------------------------ what grows there: a coconut palm, and a shade tree from a scan
{
  making.name = 'palm'; making.far = false; reseed(4100);
  const top = V(0.55, 6.6, 0.15), foot = V(0, 0, 0); const bend = (t) => V(top.x * t * t, top.y * t, top.z * t * t);
  tube(Array.from({ length: 10 }, (_, i) => bend(i / 9)), (t) => 0.2 - 0.085 * t + 0.07 * Math.max(0, 0.12 - t) / 0.12, { layer: 'planks', tint: '#a39683' }, 8); void foot;
  const m = pieceOf('main', top); const leafy = LAY.plain;
  const tri = (a, b, c, k) => { for (const s of [1, -1]) { const n = V().crossVectors(V().subVectors(b, a), V().subVectors(c, a)).normalize().multiplyScalar(s).lerp(V(0, 1, 0), 0.45).normalize(); const i = m.count; for (const p of [a, b, c]) m.vert(p, n, p.x, p.y, k, leafy); if (s > 0) m.i.push(i, i + 1, i + 2); else m.i.push(i, i + 2, i + 1); } };
  const F = 19; for (let f = 0; f < F; f++) {
    const yaw = f * 2.39996 + between(-0.2, 0.2), rise = 1.15 - 1.5 * (f / F), long = between(2.5, 3.1); const dir = V(Math.cos(yaw), 0, Math.sin(yaw)), side = V(-Math.sin(yaw), 0, Math.cos(yaw));
    const at_ = (t) => top.clone().addScaledVector(dir, long * t * (1 - 0.12 * t)).add(V(0, long * (rise * t * 0.55 - 0.95 * t * t * (0.75 + 0.25 * f / F)), 0));
    const old = f > F - 4; const N = 15; for (let i = 0; i < N; i++) { const t = 0.12 + (0.88 * i) / N, p = at_(t), q = at_(t + 0.045); const reach = 0.78 * Math.sin(Math.PI * Math.min(1, 0.2 + t * 0.8)) + 0.12; const g = between(0.75, 1.25);
      const k = old ? lin('#8a7440', g) : lin(pick(['#4f6b2a', '#5d7a30', '#466226']), g); for (const s of [-1, 1]) tri(p, q, p.clone().lerp(q, 0.5).addScaledVector(side, s * reach).addScaledVector(dir, reach * 0.55).add(V(0, -reach * between(0.35, 0.62), 0)), k); }
    tube([at_(0), at_(0.33), at_(0.66), at_(0.97)], (t) => 0.03 - 0.022 * t, { layer: 'plain', tint: old ? '#8a7440' : '#7d8a45' }, 3);
  }
  for (let i = 0; i < 6; i++) lathe(top.clone().add(V(0.2 * Math.cos(i * 1.05), -0.28 - 0.1 * (i % 2), 0.2 * Math.sin(i * 1.05))), [[0.02, 0], [0.11, 0.07], [0.12, 0.15], [0.02, 0.25]], { layer: 'plain', tint: i % 3 ? '#6d7a34' : '#a07a3a' }, 6);
}
{ making.name = 'tree'; reseed(4200); tree(0, 0, 0, 0.42, 0.4); drawnIn(pieces.get('main_tree')); }
making.name = null; making.far = false;
export { pieces };
if (process.argv[1] === fileURLToPath(import.meta.url)) { let near = 0, dist = 0; for (const [k, m] of pieces) { const t = m.i.length / 3; if (k.endsWith('_far')) dist += t; else near += t; console.log(k, t); } console.log({ near, dist }); fs.writeFileSync('out/blocks.json', JSON.stringify([...LIST.map(([id, kind, floors, w, d, fh, look]) => ({ id, kind, floors, w, d, h: +(floors * fh).toFixed(2), balcony: look.style === 'balcony' })), ...SMART.map(([id, kind, floors, w, d, fh]) => ({ id, kind, floors, w, d, h: +(floors * fh).toFixed(2), balcony: false, smart: true })), ...VILLAS.map(([id, w, d, h]) => ({ id, kind: 'villa', floors: 0, w, d, h, balcony: false }))])); }
