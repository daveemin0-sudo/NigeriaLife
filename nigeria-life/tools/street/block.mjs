// block.mjs  a Lagos Island building: shops below, offices and flats above, every one a little different
import { V, quad, box, face, picture, wall, window_, reveal, tube, lathe, frame, at, rnd, pick, between, aircon, SIGN } from './kit.mjs';
export function frames(side, x, z0, z1, depth) {
  const E = side === 'E', xl = E ? x : x - depth, xr = E ? x + depth : x; const w = z1 - z0;
  return { front: { ...frame(V(x, 0, E ? z0 : z1), V(0, 0, E ? 1 : -1), V(E ? -1 : 1, 0, 0)), w }, back: { ...frame(V(E ? xr : xl, 0, E ? z1 : z0), V(0, 0, E ? -1 : 1), V(E ? 1 : -1, 0, 0)), w },
    north: { ...frame(V(xr, 0, z0), V(-1, 0, 0), V(0, 0, -1)), w: depth }, south: { ...frame(V(xl, 0, z1), V(1, 0, 0), V(0, 0, 1)), w: depth }, xl, xr, z0, z1 };
}
/** A sign box on the wall, its picture on the face */
export function board(F, u, v, w, id, n = 0.02, d = 0.12) { const h = w / SIGN[id][4]; box(F, u - 0.04, u + w + 0.04, v - 0.04, v + h + 0.04, n, n + d, { layer: 'metal', tint: '#77736a', step: 9 }, 'flrtd'); picture(F, u, v, w, h, n + d + 0.012, id); return h; }
export function shutterShop(F, u, v, w, h, wallO, { open = 0, tint = '#9fb0b8', rust = false, d = 0.28, goods } = {}) {
  reveal(F, u, v, w, h, d, { ...wallO, k: 0.8 }); const down = h * (1 - open);
  if (open > 0.05) { shopInside(F, u, v, w, h, d, goods); }
  face(F, u, v + h - down, w, down, -d + (open ? 0.12 : 0.02), { layer: rust ? 'rustShutter' : 'shutter', tint, size: 1.5 }); box(F, u, u + w, v + h - down, v + h - down + 0.09, -d + 0.02, -d + 0.17, { layer: 'metal', tint: '#6a6a66', step: 9 }, 'flrd');
  box(F, u - 0.05, u + w + 0.05, v + h - 0.02, v + h + 0.34, 0, 0.3, { layer: 'metal', tint: '#8c8a82', step: 9 }, 'flrtd');
}
/** What can be seen past an open shopfront: a dim room with shelves of goods */
export function shopInside(F, u, v, w, h, d, goods = 'mixed') {
  if (making.far) { face(F, u, v, w, h, 0.02, { layer: 'plain', tint: '#3a362e', step: 99 }); return; }
  const D = 2.4, o = { layer: 'plaster', tint: '#8d8574', step: 9, k: 0.5 }; quad(at(F, u, v, -d - D), F.u.clone().multiplyScalar(w), F.v.clone().multiplyScalar(h), { ...o, k: 0.32, at: F.o });
  quad(at(F, u, v, -d - D), F.n.clone().multiplyScalar(D), F.v.clone().multiplyScalar(h), { ...o, at: F.o }); quad(at(F, u + w, v, -d), F.n.clone().multiplyScalar(-D), F.v.clone().multiplyScalar(h), { ...o, at: F.o });
  quad(at(F, u, v, -d), F.u.clone().multiplyScalar(w), F.n.clone().multiplyScalar(-D), { layer: 'tiles', tint: '#9c948a', k: 0.55, at: F.o }); quad(at(F, u, v + h, -d - D), F.u.clone().multiplyScalar(w), F.n.clone().multiplyScalar(D), { ...o, k: 0.3, at: F.o });
  const C = goods === 'cloth' ? ['#c0392b', '#e0a526', '#1f6f8b', '#7d3c98', '#d35400', '#1e8449', '#f0e2c0', '#283593'] : goods === 'phones' ? ['#dfe6ea', '#cfd8dc', '#263238', '#90a4ae'] : ['#c62828', '#f9a825', '#2e7d32', '#1565c0', '#eceff1', '#ef6c00', '#6d4c41', '#fdd835'];
  for (let r = 0; r < 4; r++) { const y = v + 0.35 + r * 0.52; if (y > v + h - 0.3) break; box(F, u + 0.1, u + w - 0.1, y - 0.04, y, -d - D + 0.05, -d - D + 0.42, { layer: 'planks', tint: '#7d6a50', k: 0.7, step: 9 }, 'ft');
    for (let q = u + 0.15; q < u + w - 0.3;) { const s = goods === 'cloth' ? between(0.12, 0.2) : between(0.14, 0.34); const hh = between(0.22, 0.4); box(F, q, q + s - 0.015, y, y + hh, -d - D + 0.08, -d - D + 0.38, { layer: 'plain', tint: pick(C), k: 0.62, step: 9 }, 'flrt'); q += s; } }
  box(F, u + w * 0.12, u + w * 0.62, v, v + 0.95, -d - 1.0, -d - 0.55, { layer: 'planks', tint: '#8a6f4e', k: 0.75, step: 9 }, 'flrt'); face(F, u + w * 0.3, v + h - 0.25, w * 0.4, 0.05, -d - 1.2, { layer: 'plain', tint: [2.4, 2.5, 2.3], step: 9 });
}
export function glassShop(F, u, v, w, h, wallO, { frameTint = '#b9bdbd', bays = 3, door = -1, d = 0.22, goods = 'mixed', deep = true } = {}) {
  reveal(F, u, v, w, h, d, { ...wallO, k: 0.85 }); if (deep) shopInside(F, u, v, w, h, d + 0.02, goods); const fo = { layer: 'metal', tint: frameTint, step: 9 }; const t = 0.06, a = -d, b = -d + 0.06; const bw = w / bays;
  box(F, u, u + w, v + h - t, v + h, a, b, fo, 'fd'); box(F, u, u + w, v + h * 0.76, v + h * 0.76 + t, a, b, fo, 'ftd'); box(F, u, u + w, v, v + 0.12, a, b, fo, 'ft'); for (let i = 0; i <= bays; i++) box(F, u + Math.min(w - t, i * bw), u + Math.min(w - t, i * bw) + t, v, v + h, a, b, fo, 'flr');
  if (!deep) face(F, u, v, w, h, -d + 0.01, { layer: 'window', uv: [0, 0, 1, 1], step: 9 });
  if (door >= 0) { box(F, u + door * bw + bw - 0.2, u + door * bw + bw - 0.16, v + 0.9, v + 1.3, b, b + 0.05, { layer: 'metal', tint: '#e2e2de', step: 9 }, 'flrtd'); }
}
export function door(F, u, v, w, h, { tint = '#5b3a22', layer = 'planks', d = 0.16, wallO, panel = true } = {}) { reveal(F, u, v, w, h, d, { ...wallO, k: 0.8 }); face(F, u, v, w, h, -d, { layer, tint, step: 9 }); if (panel) for (const y of [0.15, 1.15]) box(F, u + 0.14, u + w - 0.14, v + y, v + y + 0.75, -d, -d + 0.03, { layer, tint, k: 0.86, step: 9 }, 'flrt'); box(F, u + w - 0.18, u + w - 0.1, v + 1, v + 1.08, -d + 0.02, -d + 0.09, { layer: 'metal', tint: '#d8c27a', step: 9 }, 'flrt'); }
/** An awning of sheeting or canvas on brackets */
export function awning(F, u, v, w, out, { layer = 'roof', tint = '#b9beb9', drop = 0.45, stripes } = {}) {
  const n = stripes ? Math.round(w / 0.4) : 1; for (let i = 0; i < n; i++) { const a = u + (w * i) / n, s = w / n; const o = { layer, tint: stripes ? stripes[i % 2] : tint, step: 9, at: F.o, spin: !stripes }; const top = at(F, a, v, 0.02), U = F.u.clone().multiplyScalar(s), D = F.n.clone().multiplyScalar(out).addScaledVector(F.v, -drop);
    quad(top.clone().add(D), U, D.clone().multiplyScalar(-1), o); quad(top, U, D, { ...o, k: 0.5 }); if (stripes) face(F, a, v - drop - 0.22, s, 0.22, out + 0.02, o); }
  for (const q of [0.05, w - 0.05]) tube([at(F, u + q, v - 0.9, 0.02), at(F, u + q, v - drop + 0.02, out - 0.05)], 0.018, { layer: 'metal', tint: '#5d5b55', at: F.o }, 4);
}
export function tank(p, r = 0.62, h = 1.35) { lathe(p, [[r * 0.98, 0], [r, 0.06], [r * 0.97, h * 0.25], [r, h * 0.3], [r * 0.97, h * 0.5], [r, h * 0.55], [r * 0.97, h * 0.78], [r * 0.9, h * 0.9], [r * 0.3, h], [r * 0.3, h + 0.07], [0.01, h + 0.08]], { layer: 'plain', tint: '#17191b' }, 14); }
export function dish(p, r, yaw, tilt = 0.9) { const T = p.constructor; const q = new QUAT(); q.setFromEuler(new EUL(tilt, yaw, 0, 'YXZ')); lathe(p, [[0.01, 0], [r * 0.5, r * 0.07], [r, r * 0.28]], { layer: 'metal', tint: '#c9cac4', turn: q }, 14); lathe(p, [[r, r * 0.28], [r * 0.5, r * 0.07 - 0.02], [0.01, -0.02]], { layer: 'metal', tint: '#a9aaa3', turn: q }, 14); const f = new T(0, r * 0.75, 0).applyQuaternion(q).add(p); tube([new T(r, r * 0.28, 0).applyQuaternion(q).add(p), f], 0.012, { layer: 'metal', tint: '#77776f', at: p }, 4); tube([p.clone().add(new T(0, -0.6, 0)), p], 0.03, { layer: 'metal', tint: '#77776f', at: p }, 5); }
import { Quaternion as QUAT, Euler as EUL } from 'three';
/** A pitched roof of iron sheets over a rectangle, its edges hanging a little past the walls */
export function hipRoof(xl, xr, z0, z1, y, rise, { layer = 'rustRoof', tint = '#ffffff', over = 0.55, gable = false } = {}) {
  xl -= over; xr += over; z0 -= over; z1 += over; const w = xr - xl, d = z1 - z0; const inset = gable ? 0 : Math.min(w, d) / 2; const long = d >= w; const ridge = long ? [V((xl + xr) / 2, y + rise, z0 + inset), V((xl + xr) / 2, y + rise, z1 - inset)] : [V(xl + inset, y + rise, (z0 + z1) / 2), V(xr - inset, y + rise, (z0 + z1) / 2)]; const o = { layer, tint, step: 1.4 };
  const plane = (a, b, c, dd) => { // a,b along the eave; c,dd the ridge above b and a
    const U = b.clone().sub(a), len = U.length(), uh = U.clone().normalize(); const up = c.clone().sub(b); up.addScaledVector(uh, -up.dot(uh)); const sl = up.length(), vh = up.clone().normalize(); const N = Math.max(1, Math.round(sl / 1.4)); let prev = [a, b];
    for (let i = 0; i < N; i++) { const t = (i + 1) / N; const p = a.clone().lerp(dd, t), q = b.clone().lerp(c, t); strip(prev[0], prev[1], q, p, uh, vh, o); prev = [p, q]; } void len; };
  const A = V(xl, y, z0), B = V(xr, y, z0), C = V(xr, y, z1), D = V(xl, y, z1); if (long) { plane(D, C, ridge[1], ridge[1]); plane(B, A, ridge[0], ridge[0]); plane(C, B, ridge[0], ridge[1]); plane(A, D, ridge[1], ridge[0]); } else { plane(C, B, ridge[1], ridge[1]); plane(A, D, ridge[0], ridge[0]); plane(B, A, ridge[0], ridge[1]); plane(D, C, ridge[1], ridge[0]); }
  quad(V(xl, y - 0.02, z0), V(w, 0, 0), V(0, 0, d), { layer: 'planks', tint: '#8a8070', k: 0.7, step: 2.5 });
  for (const [p, q] of [[A, B], [B, C], [C, D], [D, A]]) tube([p.clone().add(V(0, -0.06, 0)), q.clone().add(V(0, -0.06, 0))], 0.07, { layer: 'planks', tint: '#d8d2c2' }, 4);
}
import { LAY, lin, making, pieceOf } from './kit.mjs';
function strip(a, b, c, d, uh, vh, o) { const m = quadless(a); const n = uh.clone().cross(vh).normalize(); const S = 2, k = lin(o.tint); const base = m.count; const nu = Math.max(1, Math.round(b.distanceTo(a) / 1.5)); for (const [p, q] of [[a, b], [d, c]]) for (let i = 0; i <= nu; i++) { const w = p.clone().lerp(q, i / nu); m.vert(w, n, w.dot(uh) / S, w.dot(vh) / S, k, LAY[o.layer]); } const w = nu + 1; for (let i = 0; i < nu; i++) { m.i.push(base + i, base + i + 1, base + i + w + 1, base + i, base + i + w + 1, base + i + w); } }
const quadless = (p) => pieceOf('main', p);
export function block(s) {
  const F = frames(s.side, s.x, s.z0, s.z1, s.depth); const w = F.front.w; const base = s.base ?? 3.6, fh = s.fh ?? 3.05, n = s.floors ?? 3; const H = base + fh * n; const wo = { layer: s.wall ?? 'chipped', tint: s.tint ?? '#d9cdb4' }, tr = { layer: s.trimL ?? 'mossy', tint: s.trim ?? '#cfc8ba' }; const over = s.over ?? 0;
  const up = over ? { ...F.front, o: at(F.front, 0, 0, over) } : F.front;
  // The ground floor: what the shop has asked for, the wall cut round it
  const holes = []; const G = { F: F.front, w, wo, hole: (u, v, ww, h) => { holes.push([u, v, ww, h]); return [u, v, ww, h]; } }; s.ground?.(G); wall(F.front, w, base, holes, s.groundO ?? wo);
  if (over) { box(up, 0, w, base - 0.25, base, -over, 0, tr, 'flrd'); }
  // The upper floors
  const bays = s.bays ?? Math.max(2, Math.round(w / 2.6)), bw = w / bays; const st = s.style ?? 'grid';
  for (let f = 0; f < n; f++) {
    const v = base + f * fh; const near = f < 2; const hs = [];
    if (st === 'grid' || st === 'balcony') for (let b = 0; b < bays; b++) {
      const bal = st === 'balcony' && (b % 2 === (s.odd ?? 0)); const ww = Math.min(bw - 0.7, bal ? 2 : s.winW ?? 1.5), wh = bal ? 2.2 : s.winH ?? 1.25, u = b * bw + (bw - ww) / 2, y = v + (bal ? 0.12 : 0.95); hs.push([u, y, ww, wh]); window_(up, u, y, ww, wh, { wallO: wo, frameTint: s.frame ?? '#d8d9d4', mull: s.mull ?? 2, bars: !bal && rnd() < (s.bars ?? 0.4), hood: s.hood ?? 0, ac: bal || f === 0 ? 0 : s.ac ?? 0.5, stain: f === 0 ? 0 : near ? 0.75 : 0.5, near, sill: !bal });
      if (bal) balcony(up, b * bw + 0.15, v, bw - 0.3, s, tr);
    }
    if (st === 'strip') { const y = v + 0.9, h = 1.45; hs.push([0.3, y, w - 0.6, h]); reveal(up, 0.3, y, w - 0.6, h, 0.2, wo); for (let u = 0.3; u < w - 0.4; u += 1.2) { const q = Math.min(1.2, w - 0.3 - u); face(up, u, y, q, h, -0.2, { layer: 'window', uv: rnd() < 0.5 ? [0, 0, 1, 1] : [1, 0, 0, 1], tint: pick(['#dfe7ea', '#ffffff', '#c2ced4']), step: 9 }); box(up, u - 0.03, u + 0.03, y, y + h, -0.2, -0.13, { layer: 'metal', tint: s.frame ?? '#8f9594', step: 9 }, 'flr'); if (near && rnd() < 0.24) aircon(up, u + 0.15, y - 0.72); } box(up, 0, w, y + h, y + h + 0.1, 0, 0.45, tr, 'flrtd'); if (rnd() < 0.9) for (let u = 0.4; u < w - 2; u += 2.3) if (rnd() < 0.7) picture(up, u, y - 1.25, 2.2, 1.25, 0.012, pick(['leak0', 'leak1', 'leak2'])); }
    if (st === 'fins') { const y = v + 0.75, h = 1.75; hs.push([0.2, y, w - 0.4, h]); reveal(up, 0.2, y, w - 0.4, h, 0.35, wo); face(up, 0.2, y, w - 0.4, h, -0.35, { layer: 'window', uv: [0, 0, Math.round((w - 0.4) / 1.3), 1], tint: '#dbe3e6', step: 9 }); for (let u = 0.2; u < w - 0.3; u += w / Math.round(w / 0.86)) box(up, u, u + 0.12, y, y + h, -0.3, 0.32, { layer: 'concrete', tint: s.fin ?? '#d9d6cc', step: 1.8 }, 'flr'); box(up, -0.05, w + 0.05, y + h, y + h + 0.16, -0.05, 0.42, tr, 'flrtd'); box(up, -0.05, w + 0.05, y - 0.16, y, -0.05, 0.42, tr, 'flrtd'); }
    if (st === 'curtain') { if (f === 0) { const top = fh * n; hs.push([0.5, v, w - 1, top]); face(up, 0.5, v, w - 1, top - 0.3, -0.05, { layer: 'glassWall', size: 9.6, tint: '#ffffff' }); box(up, 0, 0.5, v, v + top, -0.1, 0.3, tr, 'flr'); box(up, w - 0.5, w, v, v + top, -0.1, 0.3, tr, 'flr'); } continue; }
    wall(up, w, fh, hs, wo, v); if (s.bands !== false && st !== 'fins') box(up, -0.02, w + 0.02, v - 0.09, v + 0.09, 0, 0.12, tr, 'flrtd');
  }
  // The sides and the back: plainer, stained, a window here and there
  for (const k of ['north', 'south', 'back']) { const A = F[k]; if (s.shut?.includes(k)) continue; const hs = []; const nb = Math.max(1, Math.round(A.w / 3.4)); const so = { layer: s.sideL ?? 'mossy', tint: s.sideT ?? s.tint ?? '#d9cdb4' };
    for (let f = 0; f < n; f++) for (let b = 0; b < nb; b++) if (rnd() < 0.62) { const u = b * (A.w / nb) + A.w / nb / 2 - 0.55, y = base + f * fh + 1; hs.push([u, y, 1.1, 1.1]); window_(A, u, y, 1.1, 1.1, { wallO: so, frameTint: s.frame ?? '#d8d9d4', near: false, ac: 0.25, stain: 0.7, sill: false }); } wall(A, A.w, H, hs, so); }
  if (over) for (const [A, u] of [[F.north, s.side === 'E' ? F.north.w : -over], [F.south, s.side === 'E' ? -over : F.south.w]]) { const lo = s.side === 'E' ? A === F.north : A !== F.north; void lo; face(A, u, base, over, fh * n, 0, wo); }
  // The top
  const x0 = Math.min(F.xl, s.x - (s.side === 'E' ? over : 0)), x1 = Math.max(F.xr, s.x + (s.side === 'W' ? over : 0));
  if (s.roof === 'hip') { hipRoof(x0, x1, s.z0, s.z1, H, s.rise ?? 1.9, { layer: s.roofL ?? 'rustRoof', tint: s.roofT ?? '#ffffff' }); }
  else { quad(V(x0, H, s.z1), V(x1 - x0, 0, 0), V(0, 0, s.z0 - s.z1), { layer: 'dirtyConcrete', tint: '#b9b4a8', step: 2 }); const P = s.parapet ?? 0.9; const FF = frames(s.side, s.side === 'E' ? x0 : x1, s.z0, s.z1, x1 - x0); for (const k of ['front', 'back', 'north', 'south']) { box(FF[k], 0, FF[k].w, H, H + P, -0.18, 0, k === 'front' ? wo : { layer: 'mossy', tint: s.tint ?? '#d9cdb4' }, 'fbt'); box(FF[k], -0.06, FF[k].w + 0.06, H + P, H + P + 0.1, -0.24, 0.08, tr, 'fbtd'); }
    for (let i = 0; i < (s.tanks ?? 2); i++) { const p = V(between(x0 + 1.5, x1 - 1.5), H + 1.2, between(s.z0 + 1.2, s.z1 - 1.2)); tank(p); const A = frame(p.clone().add(V(-0.7, -1.2, 0.7)), V(1, 0, 0), V(0, 0, 1)); box(A, 0, 1.4, 1.1, 1.2, -1.4, 0, { layer: 'metal', tint: '#77655a', step: 9 }, 'fblrt'); for (const [a, b] of [[0, 0], [1.34, 0], [0, -1.34], [1.34, -1.34]]) box(A, a, a + 0.06, 0, 1.1, b - 0.06, b, { layer: 'metal', tint: '#77655a', step: 9 }, 'fblr'); } }
  for (let i = 0; i < (s.dishes ?? 2); i++) dish(V(between(x0 + 0.8, x1 - 0.8), H + (s.roof === 'hip' ? 1.6 : 1.5), s.z0 + 0.6 + rnd() * (w - 1.2)), between(0.45, 0.9), rnd() * 6.28);
  if (s.mast) { const p = V((x0 + x1) / 2, H, (s.z0 + s.z1) / 2); for (const [a, b] of [[-0.35, -0.2], [0.35, -0.2], [0, 0.4]]) tube([p.clone().add(V(a, 0, b)), p.clone().add(V(a * 0.4, s.mast, b * 0.4))], 0.035, { layer: 'metal', tint: '#b2443a' }, 4); for (let y = 0.6; y < s.mast; y += 0.9) { const k = 1 - 0.6 * (y / s.mast); tube([p.clone().add(V(-0.35 * k, y, -0.2 * k)), p.clone().add(V(0.35 * k, y + 0.45, -0.2 * k)), p.clone().add(V(0, y + 0.8, 0.4 * k)), p.clone().add(V(-0.35 * k, y + 0.9, -0.2 * k))], 0.014, { layer: 'metal', tint: '#d9d5cc' }, 3); } }
  // Pipes down the front, wires across it
  for (const u of s.pipes ?? [0.18]) tube([at(up, u, 0.4, 0.07), at(up, u, H, 0.07)], 0.05, { layer: 'plain', tint: pick(['#cfcabb', '#8f8b80']), at: up.o }, 6); return { F, up, H, base, fh };
}
function balcony(F, u, v, w, s, tr) { const d = 1.0; box(F, u, u + w, v - 0.12, v + 0.03, 0, d, tr, 'flrtd'); const o = { layer: 'metal', tint: s.rail ?? '#3a3d40', at: F.o }; if (s.solid) { box(F, u, u + w, v + 0.03, v + 0.95, d - 0.1, d, { layer: s.wall ?? 'chipped', tint: s.trim ?? '#cfc8ba' }, 'fbt'); box(F, u, u + 0.1, v + 0.03, v + 0.95, 0, d, tr, 'lrt'); box(F, u + w - 0.1, u + w, v + 0.03, v + 0.95, 0, d, tr, 'lrt'); } else { for (const y of [0.98, 0.12]) { tube([at(F, u, v + y, 0), at(F, u, v + y, d - 0.04), at(F, u + w, v + y, d - 0.04), at(F, u + w, v + y, 0)], 0.022, o, 4); } picture(F, u, v + 0.1, w, 0.88, d - 0.04, 'grille', { tint: s.rail ?? '#3a3d40' }); if (making.far) box(F, u, u + w, v + 0.1, v + 0.98, d - 0.3, d - 0.05, { ...o, step: 99 }, 'flr'); }
  if (rnd() < 0.5) { const C = ['#e8e4da', '#b23a48', '#3a6ea5', '#e3b23c', '#5b8c5a']; let q = u + 0.2; while (q < u + w - 0.5) { const s2 = between(0.35, 0.7); face(F, q, v + 1.05 - s2 * 0.4 + 0.3, s2, 0.75, d - 0.08 + rnd() * 0.02, { layer: 'plain', tint: pick(C), step: 9 }); q += s2 + 0.08; } tube([at(F, u, v + 1.72, d - 0.07), at(F, u + w, v + 1.72, d - 0.07)], 0.008, { layer: 'plain', tint: '#ddd', at: F.o }, 3); } }
