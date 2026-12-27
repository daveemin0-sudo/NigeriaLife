// tree.mjs  a tree from a scan: its own trunk and boughs, its crown put together from pictures of its leaves
import * as THREE from 'three'; import fs from 'fs'; import { V, rnd, between, lin, LAY, pieceOf } from './kit.mjs';
const TREE = JSON.parse(fs.readFileSync(new URL('./out/tree.json', import.meta.url)));
export function tree(x, y, z, s, ry) {
  const M = new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), ry), V(s, s, s)); const m = pieceOf('main', V(x, y, z));
  for (const [k, g] of Object.entries(TREE.wood)) { const b = m.count; const c = lin(k === 'trunk' ? '#8d8172' : '#6b6152'); for (let i = 0; i < g.p.length / 3; i++) m.vert(V(g.p[i * 3], g.p[i * 3 + 1], g.p[i * 3 + 2]).applyMatrix4(M), V(...g.n.slice(i * 3, i * 3 + 3)).transformDirection(M), g.uv[i * 2] * 3, g.uv[i * 2 + 1] * 3, c, LAY.planks); for (const q of g.i) m.i.push(q + b); }
  const mid = V(0, 0, 0); let n = 0; for (const c of TREE.cells) { mid.add(V(c[1], c[2], c[3])); n++; } mid.divideScalar(n); const L = pieceOf('things', V(x, y, z));
  const cs = TREE.cells.filter((c) => c[0] > 700 && c[2] > 5); for (const [i, c] of cs.entries()) { if (rnd() < 0.12) continue; const p = V(c[1], c[2], c[3]); const out = p.clone().sub(mid).setY((p.y - mid.y) * 1.2 + 1.5).normalize(); const r = between(2.0, 2.9); const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(between(-0.9, 0.5), rnd() * 6.28, between(-0.5, 0.5), 'YXZ')); const U = V(1, 0, 0).applyQuaternion(q), Vv = V(0, 1, 0).applyQuaternion(q); const b = L.count; const k = i % 4; const shade = 1.3 + 0.75 * Math.min(1, Math.max(0, (p.y - 5) / 11)); const tint = [shade * 0.98, shade * 1.02, shade * 0.72]; for (const [a, d] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const w = p.clone().addScaledVector(U, a * r).addScaledVector(Vv, d * r); const nn = w.clone().sub(mid).normalize().lerp(out, 0.5).normalize().transformDirection(M); L.vert(w.applyMatrix4(M), nn, (k + (a + 1) / 2) / 4, 0.5 + ((1 - d) / 2) * 0.25, tint, 9); } L.i.push(b, b + 1, b + 2, b, b + 2, b + 3); }
}
/** The same photos again from nearer the corner of the picture, where a file has no room for how far along they are */
export function drawnIn(m) {
  const n = { p: [], n: [], uv: [], c: [], l: [], i: [] };
  for (let t = 0; t < m.i.length; t += 3) { const at = m.i.slice(t, t + 3); const by = [0, 1].map((a) => Math.floor(Math.min(...at.map((q) => m.uv[q * 2 + a])))); for (const q of at) { n.i.push(n.p.length / 3); n.p.push(...m.p.slice(q * 3, q * 3 + 3)); n.n.push(...m.n.slice(q * 3, q * 3 + 3)); n.uv.push(Math.min(6, m.uv[q * 2] - by[0]), Math.min(6, m.uv[q * 2 + 1] - by[1])); n.c.push(...m.c.slice(q * 3, q * 3 + 3)); n.l.push(m.l[q]); } }
  Object.assign(m, n);
}
