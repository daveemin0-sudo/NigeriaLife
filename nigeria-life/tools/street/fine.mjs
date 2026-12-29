// fine.mjs  the smart buildings of Victoria Island, Eko Atlantic, Ikoyi and Banana Island: flats with balconies all round, offices in glass, every side made to be seen
import { V, quad, box, face, wall, window_, reveal, tube, lathe, frame, at, rnd, pick, between, aircon, making, pieceOf, lin, LAY } from './kit.mjs';
import { tank, glassShop } from './block.mjs';
const SZ = 3;
/** An outline seen from above, the way round that its edges face out: a rectangle `ins` in from the plot, its corners cut or rounded */
export function outline(w, d, ins = 0, corner = 0, r = 0) {
  const a = Array.isArray(ins) ? ins : [ins, ins, ins, ins]; // front, back, north side, south side
  const x0 = -d / 2 + a[0], x1 = d / 2 - a[1], z0 = -w / 2 + a[2], z1 = w / 2 - a[3];
  if (!corner) return [[x0, z0], [x0, z1], [x1, z1], [x1, z0]];
  const seg = corner === 1 ? 1 : making.far ? 2 : corner; const out = [];
  for (const [cx, cz, q] of [[x0 + r, z1 - r, 1], [x1 - r, z1 - r, 0], [x1 - r, z0 + r, 3], [x0 + r, z0 + r, 2]]) for (let i = 0; i <= seg; i++) { const t = ((q + 1) * Math.PI) / 2 - (i / seg) * (Math.PI / 2); out.push([cx + Math.cos(t) * r, cz + Math.sin(t) * r]); }
  return out;
}
/** Every edge of an outline as a wall's own directions, and which way it looks */
export function edges(poly) {
  return poly.map((p, i) => { const q = poly[(i + 1) % poly.length]; const dx = q[0] - p[0], dz = q[1] - p[1], w = Math.hypot(dx, dz); const n = V(-dz / w, 0, dx / w); return { ...frame(V(p[0], 0, p[1]), V(dx / w, 0, dz / w), n), w, to: n.x < -0.9 ? 'front' : n.x > 0.9 ? 'back' : Math.abs(n.z) > 0.9 ? 'side' : 'corner' }; }).filter((e) => e.w > 0.05);
}
function cap(poly, y, up, o) { const m = pieceOf('main', V(0, y, 0)); const b = m.count; const c = lin(o.tint, o.k ?? 1); const n = V(0, up ? 1 : -1, 0); for (const [x, z] of poly) m.vert(V(x, y, z), n, x / SZ, z / SZ, c, LAY[o.layer]); for (let i = 1; i + 1 < poly.length; i++) if (up) m.i.push(b, b + i, b + i + 1); else m.i.push(b, b + i + 1, b + i); }
/** A slab, a parapet, a band: the outline raised from y0 to y1 */
export function prism(poly, y0, y1, o, caps = 'td') { for (const e of edges(poly)) face(e, 0, y0, e.w, y1 - y0, 0, { step: 5, ...o }); if (caps.includes('t')) cap(poly, y1, true, o); if (caps.includes('d')) cap(poly, y0, false, { ...o, k: 0.8 }); }
const GL = (fh, rows = 2) => ({ layer: 'glassWall', size: (10 * fh) / rows, tint: '#ffffff', step: 4 });
const glassy = (tint = '#a9c2cb') => ({ layer: 'plain', tint, step: 9 });
/** One floor of one side, from v up: what the room behind it has to look out of */
const KINDS = {
  glass(e, v, fh, s) { quad(at(e, 0, v, 0), e.u.clone().multiplyScalar(e.w), V(0, fh, 0), { ...GL(fh, s.rows ?? 2), at: e.o }); if (!making.far && s.mullions && e.w > 2) for (let u = 0; u <= e.w + 0.01; u += e.w / Math.max(1, Math.round(e.w / s.mullions))) box(e, u - 0.04, u + 0.04, v, v + fh, 0, 0.14, { layer: 'metal', tint: s.metal ?? '#3b4248', step: 9 }, 'flr'); },
  // a photographed front of glass and white bands: one row to a floor
  bands(e, v, fh, s, f) { const row = (f % 8) / 8; quad(at(e, 0, v, 0), e.u.clone().multiplyScalar(e.w), V(0, fh, 0), { layer: 'facadeWhite', uv: [0.07 * (f % 5), row + 0.01, 0.07 * (f % 5) + Math.max(1, Math.round(e.w / 1.45)) / 14, row + 0.135], step: 9, at: e.o }); void s; },
  plain(e, v, fh, s) { face(e, 0, v, e.w, fh, 0, s.wo); },
  // big sliding doors out to the balcony, with piers between
  doors(e, v, fh, s) { const n = Math.max(1, Math.round(e.w / 4)), bw = e.w / n; const hs = []; for (let i = 0; i < n; i++) { const ww = Math.min(bw - 0.7, 3), h = fh - 0.85, u = i * bw + (bw - ww) / 2; if (ww < 0.7) continue; hs.push([u, v + 0.06, ww, h]); if (making.far) { face(e, u, v + 0.06, ww, h, 0.03, { layer: 'window', uv: [0, 0, Math.max(1, Math.round(ww / 1.4)), 1], step: 99 }); continue; } window_(e, u, v + 0.06, ww, h, { wallO: s.wo, frameTint: s.frame ?? '#33393d', mull: Math.max(2, Math.round(ww / 1.1)), depth: 0.12, sill: false, stain: 0, near: false }); } wall(e, e.w, fh, hs, s.wo, v); },
  // windows in a wall, tall ones
  punch(e, v, fh, s, f) { const n = Math.max(1, Math.round(e.w / (s.pitch ?? 3))), bw = e.w / n; const hs = []; for (let i = 0; i < n; i++) { const slim = s.slim && (i + f) % 2; const ww = Math.min(bw - 0.6, slim ? 0.8 : s.winW ?? 1.7), h = s.winH ?? fh - 1.5, u = i * bw + (bw - ww) / 2; if (ww < 0.5) continue; const y = v + (fh - h) / 2 + 0.1; hs.push([u, y, ww, h]); window_(e, u, y, ww, h, { wallO: s.wo, frameTint: s.frame ?? '#33393d', mull: ww > 1 ? 2 : 1, depth: 0.2, stain: 0, near: false, ac: s.ac ?? 0, sill: false }); if (s.panel && !making.far) box(e, u + ww, u + ww + 0.5, y, y + h, -0.02, 0.05, { layer: s.panelL ?? 'planks', tint: s.panel, step: 9 }, 'flrtd'); } wall(e, e.w, fh, hs, s.wo, v); },
  // one tall slot of glass up the middle (the stairs, the lifts), wall to both sides with a slim window
  slot(e, v, fh, s, f) { if (e.w < 5) return KINDS.punch(e, v, fh, s, f); const g = Math.min(2.6, e.w * 0.24), u = (e.w - g) / 2; const hs = [[u, v, g, fh]]; if (!making.far) reveal(e, u, v, g, fh, 0.25, s.wo); face(e, u, v, g, fh, -0.25, GL(fh)); for (const q of [u / 2 - 0.55, u + g + u / 2 - 0.55]) { hs.push([q, v + 1, 1.1, fh - 1.7]); window_(e, q, v + 1, 1.1, fh - 1.7, { wallO: s.wo, frameTint: s.frame ?? '#33393d', depth: 0.18, stain: 0, near: false, sill: false, ac: s.ac ?? 0.25 }); } wall(e, e.w, fh, hs, s.wo, v); },
};
/** The ground floor of a smart building: a lobby in glass set back behind columns, a canopy, planters; or two showrooms */
function lobby(w, d, h, s) {
  const back = 1.1; const body = outline(w, d, [s.gin?.[0] ?? 0.6 + back, 0.5, 0.5, 0.5]);
  for (const e of edges(body)) {
    if (e.to === 'front') { const n = Math.max(3, Math.round(e.w / 1.7)); if (making.far) face(e, 0, 0, e.w, h, 0, { layer: 'window', uv: [0, 0, n, 1], step: 9 }); else glassShop(e, 0.02, 0.02, e.w - 0.04, h - 0.04, { layer: 'plaster', tint: s.tint }, { bays: n, door: Math.floor(n / 2), deep: false, frameTint: '#2f3438', d: 0.1 }); }
    else if (e.to === 'side') { const cut = e.w * 0.42; const front = e.n.z > 0 ? 0 : e.w - cut; face(e, front, 0, cut, h, 0, { ...GL(h, 3) }); face(e, e.n.z > 0 ? cut : 0, 0, e.w - cut, h, 0, s.wo); }
    else { face(e, 0, 0, e.w, h, 0, s.wo); if (!making.far) for (let i = 0; i < 3; i++) box(e, 1 + i * 3.2, 2.9 + i * 3.2, 0, 2.3, 0, 0.04, { layer: 'shutter', tint: '#7b858b', step: 9 }, 'f'); }
  }
  const F = frame(V(-d / 2 + 0.6, 0, -w / 2 + 0.6), V(0, 0, 1), V(-1, 0, 0)), W = w - 1.2;
  const cols = Math.max(3, Math.round(W / 4)); for (let i = 0; i <= cols; i++) { const u = Math.min(W - 0.45, (i * W) / cols); box(F, u, u + 0.45, 0, h, -0.45, 0, { layer: 'plain', tint: s.trim, step: 3 }, 'flrb'); }
  if (!making.far) {
    box(F, W * 0.32, W * 0.68, 2.75, 2.93, -0.4, 0.55, { layer: 'metal', tint: s.accent ?? '#2f3438', step: 3 }, 'flrtd'); face(F, W * 0.36, 2.95, W * 0.28, 0.34, 0.1, { layer: 'plain', tint: s.name ?? '#e9e4d4', step: 9 });
    for (const [a, b] of [[0.6, W * 0.27], [W * 0.73, W - 0.6]]) if (b - a > 0.8) { box(F, a, b, 0, 0.45, 0.05, 0.5, { layer: 'concrete', tint: '#8a877f', step: 2 }, 'flrt'); for (let u = a + 0.06; u < b - 0.1; u += 0.5) { const q = Math.min(0.52, b - 0.06 - u), h2 = between(0.8, 0.95); box(F, u, u + q, 0.4, h2, 0.1, 0.45, { layer: 'grass', tint: pick(['#4c6b2f', '#587a35', '#426029']), step: 9, size: 0.9 }, 'flrt'); } }
  }
}
function pergola(poly, y, tint) { const xs = poly.map((p) => p[0]), zs = poly.map((p) => p[1]); const x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs); const F = frame(V(x0, y, z0), V(0, 0, 1), V(-1, 0, 0)); const W = z1 - z0, D = x1 - x0; const o = { layer: 'plain', tint, step: 9 };
  for (const u of [0, W - 0.22]) for (const n of [0, -D + 0.22]) box(F, u, u + 0.22, 0, 2.6, n - 0.22, n, o, 'flrb'); box(F, 0, W, 2.6, 2.82, -0.2, 0, o, 'fbtd'); box(F, 0, W, 2.6, 2.82, -D, -D + 0.2, o, 'fbtd'); if (!making.far) for (let u = 0.1; u < W; u += 0.7) box(F, u, u + 0.09, 2.82, 3, -D - 0.2, 0.2, o, 'flrt'); }
/** The whole of it. s.body: the outline of the floors; s.on: what each side is made of; s.slab: ledges round every floor and what stands on them */
export function fine(w, d, floors, fh, s) {
  s = { ...s, wo: { layer: s.wall ?? 'plaster', tint: s.tint, step: 5 } }; const trim = { layer: 'plain', tint: s.trim, step: 5 };
  lobby(w, d, fh, s);
  const top = floors * fh; const pen = s.pent ?? 0; // floors at the top drawn in
  const outer = s.slab ? s.outer() : null; const podium = s.podium ?? 0;
  prism(outline(w, d, 0.3), fh - 0.28, fh, trim);
  for (let f = 1; f < floors; f++) {
    const v = f * fh, last = f >= floors - pen, low = f <= podium;
    const poly = low ? outline(w, d, 0.6) : last ? s.top() : s.body();
    for (const e of edges(poly)) { const k = low ? s.low ?? 'glass' : s.on[e.to] ?? s.on.side; (Array.isArray(k) ? KINDS[k[f % k.length]] : KINDS[k])(e, v, fh, s, f); }
    if (low) { prism(outline(w, d, 0.3), v + fh - 0.3, v + fh, trim); continue; }
    if (last && f === floors - pen) { cap(s.body(), v, true, { layer: 'slabs', tint: '#b9b1a2' }); if (outer) prism(outer, v - 0.02, v + 0.02, { layer: 'slabs', tint: '#b9b1a2', step: 5 }); }
    if (outer && !last) {
      prism(outer, v - 0.26, v, trim); const skip = s.slab.only; const rail = { ...glassy(s.slab.glass), k: 1 };
      for (const e of edges(outer)) { if (skip && !skip.includes(e.to)) continue; if (s.slab.gap && f % 2 === (e.n.x < 0 ? 0 : 1) && e.to !== 'corner' && s.slab.gap === 'alt') { const third = e.w / 3; rails(e, v, third, 2 * third, rail, s); continue; } rails(e, v, 0, e.w, rail, s); }
    } else if (!outer && s.line) prism(outlineOver(poly, s.line), v - 0.2, v + 0.14, trim, making.far ? '' : 'td');
    if (outer && last) prism(outlineOver(poly, 0.25), v + fh - 0.3, v + fh, trim);
  }
  // Fins, frames and cores that run the whole height
  for (const c of s.cores ?? []) { const F = frame(V(c.x + c.d, 0, c.z), V(0, 0, 1), V(-1, 0, 0)); box(F, 0, c.w, c.from ?? fh, top + (c.over ?? 0), 0, c.d, { layer: c.layer ?? 'plaster', tint: c.tint ?? s.tint, step: 5 }, 'flrbt'); }
  // The roof
  const last = pen ? s.top() : s.body(); const roofed = outlineOver(last, outer && !pen ? 0.9 : 0.2);
  prism(roofed, top - 0.25, top + 0.02, { ...trim }, 'td'); const pr = s.parapet ?? 1.1; if (pr) { for (const e of edges(outlineOver(last, 0.1))) { face(e, 0, top, e.w, pr, 0, s.wo); face({ ...e, o: at(e, e.w, 0, -0.2), u: e.u.clone().negate(), n: e.n.clone().negate() }, 0, top, e.w, pr, 0, s.wo); } if (!making.far) for (const e of edges(outlineOver(last, 0.16))) box(e, -0.05, e.w + 0.05, top + pr, top + pr + 0.1, -0.32, 0, trim, 'fbt'); }
  const xs = last.map((p) => p[0]), zs = last.map((p) => p[1]); const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cz = (Math.min(...zs) + Math.max(...zs)) / 2, hx = (Math.max(...xs) - Math.min(...xs)) / 2, hz = (Math.max(...zs) - Math.min(...zs)) / 2;
  // the lift house and the tanks behind it
  const deep = Math.min(3.4, hx), L = frame(V(cx + 0.2 + deep, 0, cz - 2), V(0, 0, 1), V(-1, 0, 0)); box(L, 0, 4, top, top + 2.7, 0, deep, { ...s.wo }, 'flrbt'); if (!making.far) box(L, 1.2, 2.2, top + 0.05, top + 2.05, deep, deep + 0.03, { layer: 'metal', tint: '#4b5257', step: 9 }, 'f');
  for (let i = 0; i < (s.tanks ?? 2); i++) tank(V(cx + hx * 0.55, top + 0.4, cz + (i ? 1 : -1) * hz * 0.55), 0.75, 1.6);
  if (!making.far) for (let i = 0; i < 3; i++) box(frame(V(cx - hx * 0.4, top, cz - hz * 0.5 + i * 1.4), V(0, 0, 1), V(-1, 0, 0)), 0, 1, 0, 0.95, -0.8, 0, { layer: 'metal', tint: '#b8bbb8', step: 9 }, 'flrbt');
  if (s.pergola) pergola(outlineOver(last, -0.8), top, s.trim);
  // The glass carried up past the roof in one clean line, high at the front and falling to the back
  if (s.crown) {
    const c = outlineOver(last, 0.12); const cs = c.map((p) => p[0]); const x0 = Math.min(...cs), x1 = Math.max(...cs); const h = (x) => s.crown * (1 - (0.45 * (x - x0)) / (x1 - x0));
    const m = pieceOf('main', V(0, 0, 0)); const sheared = (draw, size) => { const from = m.count; draw(); for (let i = from; i < m.count; i++) { const y = m.p[i * 3 + 1]; if (y <= top + 0.01) continue; const down = (y - top >= s.crown ? 1 : (y - top) / s.crown) * (s.crown - h(m.p[i * 3])); m.p[i * 3 + 1] -= down; if (size) m.uv[i * 2 + 1] -= down / size; } };
    for (const e of edges(c)) {
      sheared(() => face(e, 0, top, e.w, s.crown, 0, GL(fh, 2)), 5 * fh);
      sheared(() => face({ ...e, o: at(e, e.w, 0, -0.15), u: e.u.clone().negate(), n: e.n.clone().negate() }, 0, top, e.w, s.crown, 0, { layer: 'metal', tint: '#80888c', step: 5 }));
      sheared(() => box(e, 0, e.w, top + s.crown, top + s.crown + 0.25, -0.3, 0.1, trim, making.far ? 'f' : 'fbtd'));
    }
  }
  if (s.mast) { const p = V(cx, top, cz); tube([p, p.clone().add(V(0, s.mast, 0))], (t) => 0.13 * (1 - t) + 0.02, { layer: 'metal', tint: '#c9ced0' }, 6); }
}
/** The outline moved out by so much on every side (its corners go along) */
export function outlineOver(poly, by) { const E = edges(poly); return poly.map((p, i) => { const a = E[(i - 1 + E.length) % E.length].n, b = E[i].n; const k = 1 + a.dot(b); return [p[0] + ((a.x + b.x) / k) * by, p[1] + ((a.z + b.z) / k) * by]; }); }
function rails(e, v, a, b, rail, s) {
  const solid = s.slab.solid; if (solid) { face(e, a, v, b - a, 0.95, 0, s.wo); if (!making.far) face({ ...e, o: at(e, e.w, 0, -0.12), u: e.u.clone().negate(), n: e.n.clone().negate() }, e.w - b, v, b - a, 0.95, 0, s.wo); return; }
  if (making.far) { face(e, a, v + 0.05, b - a, 0.9, -0.04, rail); return; }
  face(e, a, v + 0.1, b - a, 0.85, -0.05, rail); face({ ...e, o: at(e, e.w, 0, -0.07), u: e.u.clone().negate(), n: e.n.clone().negate() }, e.w - b, v + 0.1, b - a, 0.85, 0, rail); box(e, a, b, v + 0.95, v + 1.02, -0.1, 0, { layer: 'metal', tint: s.metal ?? '#8d9498', step: 9 }, 'fbt');
}
void aircon; void between; void rnd;
