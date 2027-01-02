// homes.mjs  the houses a player puts on their own land, built like the villas round them (villas.mjs): first the duplex
import fs from 'node:fs';
import { V, LAY, lathe, tube, at, frame, box, quad, face, lin, pick, between, making, pieces, pieceOf, reseed } from './kit.mjs';
import { part, slab, flat, rail, lamp, B, Fr, plaster, plain, backWins, sideWins, behind } from './villas.mjs';
const WHITE = '#f6f3ec', STONE = '#b9aa92', TIMBER = '#9c6b43', DARK = '#2b3034', O = V(0, 0, 0);
/** A bush in a pot, and a low light in the ground before a wall */
const pot = (x, z, h = 0.9) => { const p = V(-z, 0, x); lathe(p, [[0.2, 0], [0.27, 0.06], [0.31, 0.5], [0.34, 0.56], [0.29, 0.56], [0.28, 0.5]], { layer: 'plain', tint: '#3a3d3f', at: O }, 14); void h; };
export const HOMES = {
  // 10 m along the street and 8 deep, two floors: a white box on a stone one, glass to the street, a screen of timber by the door
  duplex: () => {
    const st = { layer: 'slabs', tint: STONE, step: 3 }, wo = plaster(WHITE), up = plaster('#fcfaf5'), far = making.far;
    // the ground floor: stone, glass to the left, the door in the middle behind a porch, a window to the right
    B(0, 0, 0, 10.3, 0.3, 8.3, { layer: 'slabs', tint: '#a39a8a' }, 'flrbt');
    part(0, 0.3, -0.45, 10, 3.25, 7.1, st, { front: [[-3.1, 0.15, 3.0, 2.6, 'slide'], [0.15, 0.03, 1.5, 2.55, 'door', { tint: '#4a2e1b' }], [3.35, 0.15, 2.4, 2.6, 'slide']], left: [[-1.6, 0.9, 1.5, 1.6, 'slide'], [1.6, 0.9, 1.5, 1.6, 'slide']], right: [[-1.6, 0.9, 1.5, 1.6, 'slide'], [1.6, 0.9, 1.5, 1.6, 'slide']], back: [[-3, 0.9, 1.6, 1.5, 'slide'], [0.2, 0.03, 1, 2.2, 'door', { tint: '#5a4a3c' }], [3, 0.9, 1.6, 1.5, 'slide']] });
    // the floor above: white, out over the left of the ground floor by a metre and a quarter
    part(-1.55, 3.75, 0.1, 6.9, 3.25, 7.9, up, { front: [[-0.25, 0.12, 5.5, 2.75, 'slide']], left: [[2.2, 0.9, 2.2, 1.6, 'slide'], [-2, 0.9, 1.4, 1.6, 'slide']], right: [[-2.3, 1.1, 1.3, 1.2, 'slide']], back: [[-1.8, 0.9, 1.6, 1.5, 'slide'], [1.6, 0.9, 1.6, 1.5, 'slide']] });
    part(3.45, 3.55, -0.95, 3.1, 3.05, 6.1, wo, { front: [[0.1, 0.1, 2.1, 2.5, 'slide']], right: [[-1.5, 0.9, 1.4, 1.5, 'slide'], [1.4, 0.9, 1.4, 1.5, 'slide']], back: [[0, 0.9, 1.5, 1.5, 'slide']] });
    slab(-1.55, 3.55, 0.1, 7.05, 0.2, 8.0, '#e4dfd3'); slab(-1.55, 7.0, 0.2, 7.7, 0.28, 8.7, '#43484d'); flat(-1.55, 7.3, 0.2, 7.3, 8.3); slab(3.5, 6.6, -0.85, 3.5, 0.24, 6.7, '#43484d'); flat(3.5, 6.86, -0.85, 3.2, 6.4);
    // a white frame round the great window upstairs, and the underside of the roof in timber
    for (const [x, y, w, h] of [[-4.9, 3.75, 0.22, 3.25], [1.8, 3.75, 0.22, 3.25]]) B(x, y, 4.28, w, h, 0.5, plain('#f6f3ec'), 'flr'); B(-1.55, 6.88, 4.25, 6.9, 0.12, 0.55, { layer: 'planks', tint: TIMBER, step: 3 }, 'fd');
    rail(-1.55, 3.78, 3.95, 6.45, 0.62, true); rail(3.45, 3.58, 2.1, 3.05, 1.05, true);
    // the wall of stone that stands through both floors beside the door, and the timber screen before the hall
    B(1.42, 0.3, 3.35, 0.55, 7.15, 1.0, { layer: 'slabs', tint: '#a2937c', step: 3 }); if (!far) for (let x = -1.42; x < -0.72; x += 0.17) B(x, 0.32, 3.34, 0.075, 3.2, 0.09, { layer: 'planks', tint: TIMBER, step: 9 }, 'flr');
    // the porch: its roof on one thin dark post, two steps, a mat of light
    slab(0.1, 3.05, 4.15, 3.0, 0.2, 1.6, '#43484d'); B(0.1, 3.03, 4.15, 2.9, 0.03, 1.5, { layer: 'planks', tint: TIMBER, step: 3 }, 'd'); B(-1.25, 0, 4.8, 0.13, 3.05, 0.13, plain(DARK), 'flrb'); for (let i = 0; i < 2; i++) B(0.15, 0, 4.62 - i * 0.32, 2.5 - i * 0.2, 0.15 + i * 0.15, 0.4, { layer: 'slabs', tint: '#c9c0ae' }, 'flrt');
    lamp(-0.62, 2.2, 3.12); lamp(0.98, 2.2, 3.12); lamp(4.72, 2.3, 3.12); lamp(-4.85, 2.3, 3.12);
    // planters under the windows
    if (!far) for (const [x, w] of [[-3.1, 3.1], [3.35, 2.5]]) { B(x, 0, 3.55, w, 0.42, 0.46, plain('#55595c'), 'flrt'); } pot(2.1, 4.35); pot(-1.75, 4.5);
    // on the roof: panels that lean to the sun, and behind, the tank and the dish
    if (!far) for (const x of [-4.0, -2.2, -0.4]) for (const z of [-2.4, 0.3]) { const F = frame(V(-z, 7.42, x), V(0, 0, 1), V(-0.96, 0.28, 0)); quad(V(-z, 7.38, x), V(0, 0, 1.6), V(1.9, 0.56, 0), { layer: 'glassWall', size: 13, at: O }); void F; }
    behind(10, -4.0, 6.9);
  },
};
void at; void box; void face; void backWins; void sideWins; void fs;
for (const far of [false, true]) for (const [id, build] of Object.entries(HOMES)) { making.name = `${id}${far ? '_far' : ''}`; making.far = far; reseed(5100); build(); }

// ------------------------------------------------------------------ what a gardener on the island plants: ixora, bougainvillea, a clipped hedge, a coconut palm
/** A bush of real leaves, `n` of them on a ball `r` wide and `h` high, each a folded blade; blooms in heads near the outside */
const bush = (name, n, r, h, greens, blooms, share, leaf) => {
  making.name = name; reseed(6100 + n); const m = pieceOf('main', V(0, 0, 0)); const l = LAY.plain;
  const blade = (p, out, long, wide, c) => { const up = V(between(-0.5, 0.5), between(-0.1, 0.9), between(-0.5, 0.5)); const d = out.clone().multiplyScalar(0.8).add(up).normalize(); const s = V().crossVectors(d, V(0, 1, 0.01)).normalize(); const nn = V().crossVectors(s, d).normalize(); if (nn.y < 0) nn.negate(); const soft = nn.lerp(out, 0.55).lerp(V(0, 1, 0), 0.2).normalize(); const i = m.count; const tip = p.clone().addScaledVector(d, long), mid = p.clone().addScaledVector(d, long * 0.45); m.vert(p, soft, 0, 0, c, l); m.vert(mid.clone().addScaledVector(s, wide), soft, 0.3, 0.5, c, l); m.vert(tip, soft, 0.5, 1, c, l); m.vert(mid.clone().addScaledVector(s, -wide), soft, 0.6, 0.5, c, l); const face_ = V().crossVectors(s, d).dot(out) > 0; if (face_) m.i.push(i, i + 1, i + 2, i, i + 2, i + 3); else m.i.push(i, i + 2, i + 1, i, i + 3, i + 2); };
  for (let i = 0; i < n; i++) { const y = 1 - (i + 0.5) / n * 1.25, a = i * 2.39996, w = Math.sqrt(Math.max(0, 1 - y * y)); const out = V(Math.cos(a) * w, y, Math.sin(a) * w); const lump = 1 + 0.16 * Math.sin(a * 3 + y * 5) + between(-0.12, 0.08); const p = V(out.x * r * lump, h * (0.52 + 0.46 * y) * (0.94 + lump * 0.06), out.z * r * lump); const deep = 0.55 + 0.5 * Math.max(0, out.y * 0.5 + 0.5); const bloom = blooms.length && between(0, 1) < share && y > -0.1; blade(p, out, leaf * between(0.75, 1.25) * (bloom ? 0.8 : 1), leaf * (bloom ? 0.42 : 0.26), lin(pick(bloom ? blooms : greens), (bloom ? 1.05 : deep) * between(0.85, 1.15))); }
  // the dark inside of it, and the soil it stands in
  lathe(V(0, 0, 0), [[r * 0.5, 0], [r * 0.74, h * 0.25], [r * 0.78, h * 0.55], [r * 0.5, h * 0.82], [0, h * 0.9]], { layer: 'plain', tint: '#1c2a16', at: V(0, 0, 0) }, 8); lathe(V(0, 0, 0), [[r * 1.25, 0.012], [r * 0.3, 0.03]], { layer: 'ground', tint: '#7a5c40', at: V(0, 0, 0) }, 10);
};
bush('ixora', 190, 0.36, 0.72, ['#3f6b2a', '#4f7d30', '#35591f', '#5c8a38'], ['#d8432a', '#e8603a', '#c93422'], 0.2, 0.17);
bush('bougainvillea', 260, 0.62, 1.3, ['#4b7530', '#5d8638', '#3d6426'], ['#c2246f', '#d8418a', '#a81f6a', '#e06aa0'], 0.46, 0.2);
bush('hedge', 210, 0.42, 0.9, ['#3a6428', '#47742f', '#2f5420', '#557f38'], [], 0, 0.14);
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
making.name = null; making.far = false;
export { pieces };
