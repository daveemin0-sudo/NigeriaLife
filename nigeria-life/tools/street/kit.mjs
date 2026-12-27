// kit.mjs  what a street is put together from: walls with openings, windows, shutters, roofs, poles, wires
import * as THREE from 'three';
import { LAYERS } from './layers.mjs'; import fs from 'fs';
export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const LAY = Object.fromEntries(LAYERS.map((l, i) => [l[0], i])); const SIZE = LAYERS.map((l) => l[2]);
export const SIGN = JSON.parse(fs.readFileSync(new URL('./out/atlas.json', import.meta.url)));
let seed = 7; export const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296); export const reseed = (s) => (seed = s);
export const pick = (a) => a[Math.floor(rnd() * a.length)]; export const between = (a, b) => a + rnd() * (b - a);
const col = new THREE.Color();
export const lin = (hex, k = 1) => { col.set(hex); return [col.r * k, col.g * k, col.b * k]; };
export class Mesh {
  constructor(name) { this.name = name; this.p = []; this.n = []; this.uv = []; this.c = []; this.l = []; this.i = []; }
  get count() { return this.p.length / 3; }
  vert(p, n, u, v, c, l) { this.p.push(p.x, p.y, p.z); this.n.push(n.x, n.y, n.z); this.uv.push(u, v); this.c.push(c[0], c[1], c[2]); this.l.push(l); return this.count - 1; }
}
// The street is cut in pieces so what is out of view is not drawn
export const pieces = new Map();
/** Building models are made one at a time under a name of their own; `far` makes the plain one drawn at a distance */
export const making = { name: null, far: false };
export const pieceOf = (kind, p) => { const k = `${kind}_${making.name ?? (p.z < -8 ? 'n' : p.z < 16 ? 'm' : 's')}`; if (!pieces.has(k)) pieces.set(k, new Mesh(k)); return pieces.get(k); };
const T1 = V(), T2 = V(), T3 = V(), T4 = V();
/** A flat piece: corner o, along U, up V. The photo runs on across neighbouring pieces */
export function quad(o, U, Vv, { layer = 'plain', tint = '#ffffff', k = 1, uv, step = 1.3, at, size, spin, shade, flip } = {}) {
  const l = LAY[layer]; if (l === undefined) throw new Error('layer ' + layer);
  const n = T1.crossVectors(U, Vv).normalize().clone(); const lu = U.length(), lv = Vv.length(); const uh = U.clone().divideScalar(lu), vh = Vv.clone().divideScalar(lv);
  if (making.far) step = Math.max(step, 7); const nu = Math.max(1, Math.round(lu / step)), nv = Math.max(1, Math.round(lv / step)); const m = pieceOf('main', at ?? o); const c = typeof tint === 'string' ? lin(tint, k) : tint; const s = size ?? SIZE[l];
  const base = m.count; let ou = o.dot(uh), ov = o.dot(vh); if (making.name) { ou -= Math.floor(ou / s) * s; ov -= Math.floor(ov / s) * s; }
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const a = i / nu, b = j / nv; T2.copy(o).addScaledVector(U, a).addScaledVector(Vv, b);
    let u, v; if (uv) { u = uv[0] + (uv[2] - uv[0]) * a; v = uv[1] + (uv[3] - uv[1]) * b; } else { u = (ou + a * lu) / s; v = (ov + b * lv) / s; if (spin) [u, v] = [v, u]; }
    const cc = shade ? shade(T2, c) : c; m.vert(T2, n, u, v, cc, l);
  }
  const w = nu + 1; for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = base + j * w + i; m.i.push(a, a + 1, a + w + 1, a, a + w + 1, a + w); }
}
/** A picture off the sheet laid just over a surface */
export function sign(o, U, Vv, id, { tint = '#ffffff', part, at } = {}) {
  if (making.far) return; const [x, y, w, h] = SIGN[id]; const m = pieceOf('sheet', at ?? o); const n = T1.crossVectors(U, Vv).normalize(); const c = lin(tint); const b = m.count; const p = part ?? [0, 0, 1, 1];
  for (const [i, j] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { T2.copy(o).addScaledVector(U, i).addScaledVector(Vv, j); m.vert(T2, n, x + w * (p[0] + (p[2] - p[0]) * i), y + h * (1 - (p[1] + (p[3] - p[1]) * j)), c, 0); }
  m.i.push(b, b + 1, b + 2, b, b + 2, b + 3);
}
/** A wall's own directions: along it, up, and out of it */
export const frame = (o, u, n) => ({ o, u, v: V(0, 1, 0), n, w: undefined });
export const at = (F, u, v, n) => F.o.clone().addScaledVector(F.u, u).addScaledVector(F.v, v).addScaledVector(F.n, n);
const S = (d, k) => d.clone().multiplyScalar(k);
/** A box standing on a wall's directions. faces: f front, b back, l r sides, t top, d underside */
export function box(F, u0, u1, v0, v1, n0, n1, o = {}, faces = 'flrtd') {
  const du = u1 - u0, dv = v1 - v0, dn = n1 - n0; if (making.far) { if (n1 <= 0.02 || Math.min(du, dv) < 0.11 || (du < 0.3 && dv < 0.7)) return; faces = faces.replace(dn < 0.2 ? /[lrtd]/g : /[b]/g, ''); } const q = (p, U, Vv) => quad(p, U, Vv, { ...o, at: o.at ?? F.o });
  if (faces.includes('f')) q(at(F, u0, v0, n1), S(F.u, du), S(F.v, dv)); if (faces.includes('b')) q(at(F, u1, v0, n0), S(F.u, -du), S(F.v, dv));
  if (faces.includes('r')) q(at(F, u1, v0, n1), S(F.n, -dn), S(F.v, dv)); if (faces.includes('l')) q(at(F, u0, v0, n0), S(F.n, dn), S(F.v, dv));
  if (faces.includes('t')) q(at(F, u0, v1, n1), S(F.u, du), S(F.n, -dn)); if (faces.includes('d')) q(at(F, u0, v0, n0), S(F.u, du), S(F.n, dn));
}
export const face = (F, u, v, w, h, n, o) => quad(at(F, u, v, making.far ? Math.max(n, 0.015) : n), S(F.u, w), S(F.v, h), { ...o, at: F.o });
export const picture = (F, u, v, w, h, n, id, o = {}) => sign(at(F, u, v, n), S(F.u, w), S(F.v, h), id, { ...o, at: F.o });
/** A wall with openings cut in it: [u, v, w, h] each */
export function wall(F, w, h, holes, o, v0 = 0) {
  if (making.far) { quad(at(F, 0, v0, 0), S(F.u, w), S(F.v, h), { ...o, at: F.o }); return; }
  const us = [...new Set([0, w, ...holes.flatMap((q) => [q[0], q[0] + q[2]])])].filter((q) => q >= 0 && q <= w).sort((a, b) => a - b); const inside = (u, v) => holes.some((q) => u > q[0] && u < q[0] + q[2] && v > q[1] && v < q[1] + q[3]);
  for (let i = 0; i + 1 < us.length; i++) {
    const a = us[i], b = us[i + 1]; if (b - a < 1e-3) continue; const mid = (a + b) / 2;
    const vs = [...new Set([v0, v0 + h, ...holes.filter((q) => mid > q[0] && mid < q[0] + q[2]).flatMap((q) => [q[1], q[1] + q[3]])])].filter((q) => q >= v0 && q <= v0 + h).sort((p, q) => p - q);
    for (let j = 0; j + 1 < vs.length; j++) if (vs[j + 1] - vs[j] > 1e-3 && !inside(mid, (vs[j] + vs[j + 1]) / 2)) face(F, a, vs[j], b - a, vs[j + 1] - vs[j], 0, o);
  }
}
/** The sides of an opening going back into the wall */
export function reveal(F, u, v, w, h, d, o) {
  if (making.far) return;
  quad(at(F, u, v, -d), S(F.n, d), S(F.v, h), { ...o, at: F.o }); quad(at(F, u + w, v, 0), S(F.n, -d), S(F.v, h), { ...o, at: F.o });
  quad(at(F, u, v, 0), S(F.u, w), S(F.n, -d), { ...o, at: F.o }); quad(at(F, u, v + h, -d), S(F.u, w), S(F.n, d), { ...o, at: F.o });
}
const pane = (F, u, v, w, h, n) => { const f = rnd() < 0.5, o = rnd() * 0.12; face(F, u, v, w, h, n, { layer: 'window', uv: f ? [1 - o, 0, o, 1] : [o, 0, 1 - o, 1], tint: pick(['#ffffff', '#cfd8dc', '#e8dcc8', '#b9c4c9']), step: 9 }); };
/** A sliding aluminium window set back in the wall, with its sill, and now and then bars, an air conditioner, a stain */
export function window_(F, u, v, w, h, { depth = 0.17, frameTint = '#c9ccca', wallO, sill = true, bars = false, hood = 0, mull = 2, ac = 0, stain = 0.5, near = true, transom = 0 } = {}) {
  if (making.far) { box(F, u - 0.06, u + w + 0.06, v - 0.06, v + h + 0.06, -0.1, 0.03, { layer: 'plain', tint: frameTint, step: 99 }, 'f'); face(F, u, v, w, h, 0.045, { layer: 'window', uv: [0, 0, 1, 1], step: 99 }); if (hood) box(F, u - 0.12, u + w + 0.12, v + h + 0.06, v + h + 0.18, 0, hood, { layer: 'mossy', tint: '#cfc8b8', step: 99 }, 'fd'); return; }
  reveal(F, u, v, w, h, depth, { ...wallO, k: (wallO.k ?? 1) * 0.92, step: 9 }); pane(F, u, v, w, h, -depth);
  const fo = { layer: 'plain', tint: frameTint, step: 9 }, t = 0.055, a = -depth, b = -depth + 0.045; const fs = near ? 'flr' : 'f';
  box(F, u, u + w, v, v + t, a, b, fo, near ? 'ft' : 'f'); box(F, u, u + w, v + h - t, v + h, a, b, fo, 'f'); box(F, u, u + t, v + t, v + h - t, a, b, fo, near ? 'fr' : 'f'); box(F, u + w - t, u + w, v + t, v + h - t, a, b, fo, near ? 'fl' : 'f');
  for (let i = 1; i < mull; i++) box(F, u + (w * i) / mull - t / 2, u + (w * i) / mull + t / 2, v + t, v + h - t, a, b + 0.01, fo, fs); if (transom) box(F, u + t, u + w - t, v + h * transom, v + h * transom + t, a, b, fo, 'f');
  if (sill) box(F, u - 0.08, u + w + 0.08, v - 0.08, v, -0.02, 0.09, { layer: 'concrete', tint: '#c8c2b4', step: 9 }, near ? 'flrtd' : 'ftd');
  if (hood) box(F, u - 0.12, u + w + 0.12, v + h + 0.06, v + h + 0.14, 0, hood, { layer: 'mossy', tint: '#cfc8b8', step: 9 }, 'flrtd');
  if (bars) picture(F, u, v, w, h, 0.015, 'grille', { tint: pick(['#ffffff', '#4a4f52', '#ffffff', '#6c3d2a']), part: [0, 0, 1, 1] });
  if (stain && rnd() < stain) picture(F, u - 0.15, v - 1.15 - rnd() * 0.5, w + 0.3, 1.1 + rnd() * 0.5, 0.012, pick(['leak0', 'leak1', 'leak2']));
  if (rnd() < ac) aircon(F, u + w * between(0.1, 0.5), v - 0.78);
}
export function aircon(F, u, v) {
  if (making.far) { box(F, u, u + 0.86, v, v + 0.6, 0, 0.4, { layer: 'plain', tint: '#cfcdc2', step: 99 }, 'flrt'); return; }
  const w = 0.86, h = 0.6, d = 0.34; box(F, u, u + w, v, v + h, 0.06, 0.06 + d, { layer: 'plain', tint: '#cfcdc2', step: 9 }, 'flrtd'); picture(F, u, v, w, h, 0.075 + d, 'ac');
  for (const q of [0.12, 0.7]) box(F, u + q, u + q + 0.04, v - 0.05, v, 0, 0.42, { layer: 'metal', tint: '#6d6a63', step: 9 }, 'flrd'); if (rnd() < 0.7) picture(F, u + 0.1, v - 1.3, 0.7, 1.28, 0.011, 'leak2');
  tube([at(F, u + 0.8, v + 0.4, 0.06), at(F, u + 0.95, v + 0.7, 0.03), at(F, u + 0.95, v + 1.5, 0.03)], 0.022, { layer: 'plain', tint: '#e4e2da' }, 4);
}
/** A pipe, a wire or a rail through points */
export function tube(pts, r, o = {}, sides = 6, closed = false) {
  if (making.far) return;
  const l = LAY[o.layer ?? 'metal'], c = lin(o.tint ?? '#888888', o.k ?? 1), m = pieceOf(o.kind ?? 'main', o.at ?? pts[0]); const base = m.count; const N = pts.length; let up = V(0, 1, 0);
  for (let i = 0; i < N; i++) {
    const d = T1.copy(pts[Math.min(N - 1, i + 1)]).sub(pts[Math.max(0, i - 1)]).normalize(); if (Math.abs(d.dot(up)) > 0.95) up = Math.abs(d.y) > 0.9 ? V(1, 0, 0) : V(0, 1, 0);
    const a = T2.crossVectors(d, up).normalize(), b = T3.crossVectors(a, d).normalize(); const R = typeof r === 'function' ? r(i / (N - 1)) : r;
    for (let s = 0; s <= sides; s++) { const q = (s / sides) * Math.PI * 2; const nx = T4.copy(a).multiplyScalar(Math.cos(q)).addScaledVector(b, Math.sin(q)); m.vert(V().copy(pts[i]).addScaledVector(nx, R), nx, (s / sides) * Math.max(0.2, R * 6), i * 0.5, c, l); }
  }
  const w = sides + 1; for (let i = 0; i + 1 < N; i++) for (let s = 0; s < sides; s++) { const a = base + i * w + s; m.i.push(a, a + w, a + 1, a + 1, a + w, a + w + 1); }
}
/** Something turned on a lathe: [radius, height] from the bottom up */
export function lathe(p, prof, o = {}, sides = 14) {
  if (making.far) { sides = 6; prof = prof.length > 6 ? [prof[0], prof[6], prof[8]] : prof; if (Math.max(...prof.map((q) => q[0])) < 0.5) return; }
  const l = LAY[o.layer ?? 'plain'], c = lin(o.tint ?? '#888888', o.k ?? 1), m = pieceOf('main', o.at ?? p); const base = m.count; const w = sides + 1;
  const g = new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), sides); if (o.turn) g.applyQuaternion(o.turn); const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv; const R = Math.max(...prof.map((q) => q[0])); const s = SIZE[l];
  for (let i = 0; i < P.count; i++) m.vert(V(P.getX(i), P.getY(i), P.getZ(i)).add(p), V(N.getX(i), N.getY(i), N.getZ(i)), (U.getX(i) * Math.max(1, Math.round((R * 6.28) / s))) * (o.ru ?? 1), (U.getY(i) * prof.length) / 3 / s, c, l);
  for (const q of g.index.array) m.i.push(q + base); void w;
}
/** A real model, already cut down, put down where it stands */
export function model(g, M, o = {}) {
  const kind = o.kind ?? 'things'; const p0 = V().setFromMatrixPosition(M); const m = pieceOf(kind, p0); const base = m.count; const c = lin(o.tint ?? '#ffffff'); const nm = new THREE.Matrix3().getNormalMatrix(M);
  for (let i = 0; i < g.p.length / 3; i++) m.vert(V(g.p[i * 3], g.p[i * 3 + 1], g.p[i * 3 + 2]).applyMatrix4(M), V(g.n[i * 3], g.n[i * 3 + 1], g.n[i * 3 + 2]).applyMatrix3(nm).normalize(), g.uv[i * 2], g.uv[i * 2 + 1], c, 0);
  for (const q of g.i) m.i.push(q + base);
}
