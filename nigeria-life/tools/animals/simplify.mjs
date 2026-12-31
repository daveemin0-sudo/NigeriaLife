// Fewer triangles, the same picture: edges are folded away one at a time, cheapest first (how far the surface
// moves), each point only ever onto another that is already there, so its place, its picture and its joints stay
// true. Where the picture is cut into pieces the cut is kept: a point on a cut only slides along it.
export function simplify({ position, uv, index, skinIndex, skinWeight }, target, { keep = null } = {}) {
  const n = position.length / 3;
  const key = new Map(), at = new Int32Array(n);
  const P = [];
  for (let i = 0; i < n; i++) {
    const k = `${Math.round(position[i * 3] * 2e4)},${Math.round(position[i * 3 + 1] * 2e4)},${Math.round(position[i * 3 + 2] * 2e4)}`;
    let p = key.get(k);
    if (p === undefined) { p = P.length; key.set(k, p); P.push([position[i * 3], position[i * 3 + 1], position[i * 3 + 2]]); }
    at[i] = p;
  }
  // Corners that are the same in place and picture are one corner
  const wkey = new Map(), wedge = new Int32Array(n), wAt = [], wOf = [];
  for (let i = 0; i < n; i++) {
    const k = `${at[i]}|${uv ? `${Math.round(uv[i * 2] * 8192)},${Math.round(uv[i * 2 + 1] * 8192)}` : ''}`;
    let w = wkey.get(k);
    if (w === undefined) { w = wAt.length; wkey.set(k, w); wAt.push(at[i]); wOf.push(i); }
    wedge[i] = w;
  }
  const T = [];
  for (let i = 0; i < index.length; i += 3) {
    const t = [wedge[index[i]], wedge[index[i + 1]], wedge[index[i + 2]]];
    if (wAt[t[0]] !== wAt[t[1]] && wAt[t[1]] !== wAt[t[2]] && wAt[t[2]] !== wAt[t[0]]) T.push(t);
  }
  const alive = new Uint8Array(T.length).fill(1);
  const tris = P.map(() => new Set());
  T.forEach((t, i) => t.forEach((w) => tris[wAt[w]].add(i)));
  const Q = P.map(() => new Float64Array(10));
  const plane = (q, a, b, c, d, w) => { q[0] += w * a * a; q[1] += w * a * b; q[2] += w * a * c; q[3] += w * a * d; q[4] += w * b * b; q[5] += w * b * c; q[6] += w * b * d; q[7] += w * c * c; q[8] += w * c * d; q[9] += w * d * d; };
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const face = (a, b, c) => cross(sub(b, a), sub(c, a));
  const edges = new Map();
  T.forEach((t, i) => {
    const [a, b, c] = t.map((w) => P[wAt[w]]);
    const m = face(a, b, c), l = Math.hypot(...m) || 1e-12, u = m.map((v) => v / l), d = -dot(u, a);
    for (const w of t) plane(Q[wAt[w]], ...u, d, l / 2);
    for (let k = 0; k < 3; k++) {
      const x = t[k], y = t[(k + 1) % 3], lo = Math.min(wAt[x], wAt[y]), hi = Math.max(wAt[x], wAt[y]), e = `${lo}_${hi}`;
      let s = edges.get(e);
      if (!s) edges.set(e, (s = { a: lo, b: hi, sides: [] }));
      s.sides.push([wAt[x] === lo ? x : y, wAt[x] === lo ? y : x, u]);
    }
  });
  // An open edge or a cut in the picture holds its line
  for (const e of edges.values()) {
    const cut = e.sides.length === 1 || e.sides.some((s) => s[0] !== e.sides[0][0] || s[1] !== e.sides[0][1]);
    if (!cut) continue;
    const d = sub(P[e.b], P[e.a]), l2 = dot(d, d);
    for (const s of e.sides) {
      const m = cross(d, s[2]), l = Math.hypot(...m) || 1e-12, u = m.map((v) => v / l), w = l2 * (e.sides.length === 1 ? 6 : 0.6);
      plane(Q[e.a], ...u, -dot(u, P[e.a]), w);
      plane(Q[e.b], ...u, -dot(u, P[e.a]), w);
    }
  }
  const err = (q, p) => q[0] * p[0] * p[0] + 2 * q[1] * p[0] * p[1] + 2 * q[2] * p[0] * p[2] + 2 * q[3] * p[0] + q[4] * p[1] * p[1] + 2 * q[5] * p[1] * p[2] + 2 * q[6] * p[1] + q[7] * p[2] * p[2] + 2 * q[8] * p[2] + q[9];
  const gone = new Uint8Array(P.length), stamp = new Int32Array(P.length);
  const heap = [];
  const push = (h) => { heap.push(h); let i = heap.length - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { let c = i * 2 + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[i][0] <= heap[c][0]) break; [heap[i], heap[c]] = [heap[c], heap[i]]; i = c; } } return top; };
  const bones = (p) => { const i = wOf[first[p]]; const m = new Map(); for (let k = 0; k < 4; k++) { const w = skinWeight[i * 4 + k]; if (w) m.set(skinIndex[i * 4 + k], w); } return m; };
  const first = new Int32Array(P.length).fill(-1);
  wAt.forEach((p, w) => { if (first[p] < 0) first[p] = w; });
  const apart = (a, b) => { if (!skinIndex) return 0; const x = bones(a), y = bones(b); let d = 0; for (const k of new Set([...x.keys(), ...y.keys()])) d += Math.abs((x.get(k) ?? 0) - (y.get(k) ?? 0)); return d; };
  /** Which corner of v each corner of u becomes, or null if that would tear the picture */
  const match = (u, v) => {
    const m = new Map(), mine = new Set();
    for (const i of tris[u]) {
      const t = T[i], x = t.find((w) => wAt[w] === u), y = t.find((w) => wAt[w] === v);
      mine.add(x);
      if (y === undefined) continue;
      if (m.has(x) && m.get(x) !== y) return null;
      m.set(x, y);
    }
    for (const x of mine) if (!m.has(x)) return null;
    return m;
  };
  const cost = (u, v) => {
    const q = Q[u].map((x, i) => x + Q[v][i]);
    const l2 = dot(sub(P[u], P[v]), sub(P[u], P[v]));
    return (Math.max(0, err(q, P[v])) + l2 * l2 * 1e-3) * (1 + 3 * apart(u, v)) * (keep ? keep(P[u]) : 1);
  };
  const offer = (u, v) => push([cost(u, v), u, v, stamp[u], stamp[v]]);
  for (const e of edges.values()) { offer(e.a, e.b); offer(e.b, e.a); }
  let count = T.length;
  while (count > target && heap.length) {
    const [, u, v, su, sv] = pop();
    if (gone[u] || gone[v] || stamp[u] !== su || stamp[v] !== sv) continue;
    const m = match(u, v);
    if (!m) continue;
    // Nothing may be turned over, and nothing pinched
    const ring = (p) => { const s = new Set(); for (const i of tris[p]) for (const w of T[i]) if (wAt[w] !== p) s.add(wAt[w]); return s; };
    const ru = ring(u), rv = ring(v);
    let shared = 0, share = 0, bad = false;
    for (const x of ru) if (rv.has(x)) shared++;
    for (const i of tris[u]) {
      const t = T[i];
      if (t.some((w) => wAt[w] === v)) { share++; continue; }
      const a = t.map((w) => P[wAt[w]]), b = t.map((w) => P[wAt[w] === u ? v : wAt[w]]);
      const x = face(...a), y = face(...b);
      if (dot(x, y) < 0.25 * Math.hypot(...x) * Math.hypot(...y)) { bad = true; break; }
    }
    if (bad || shared > share) continue;
    for (const i of [...tris[u]]) {
      const t = T[i];
      if (t.some((w) => wAt[w] === v)) { alive[i] = 0; count--; for (const w of t) tris[wAt[w]].delete(i); } else {
        for (let k = 0; k < 3; k++) if (wAt[t[k]] === u) t[k] = m.get(t[k]);
        tris[v].add(i);
      }
    }
    gone[u] = 1;
    for (let k = 0; k < 10; k++) Q[v][k] += Q[u][k];
    stamp[v]++;
    for (const x of ring(v)) { offer(v, x); offer(x, v); }
  }
  // The corners still used, in the order they are met
  const out = [], where = new Map(), idx = [];
  T.forEach((t, i) => { if (alive[i]) for (const w of t) { if (!where.has(w)) { where.set(w, out.length); out.push(wOf[w]); } idx.push(where.get(w)); } });
  return { from: out, place: out.map((i) => at[i]), index: idx, triangles: idx.length / 3 };
}
