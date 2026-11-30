// The light model of a car, for traffic and car parks: vertex colours only, the paint apart from the rest.
// Only what can be seen from outside is kept (looked at from all round), then made lighter; each triangle
// takes its colour from the nearest one of the full model.
const norm = (v) => {
  const l = Math.hypot(...v) || 1;
  return v.map((a) => a / l);
};
const CLASSES = ['paint', 'glass', 'dark', 'light', 'red'];

function plainWheel(all, h) {
  const n = 16;
  const out = Math.sign(h.x) || 1;
  const x1 = out > 0 ? h.x1 : h.x0;
  const x0 = out > 0 ? h.x0 : h.x1;
  const at = (a, r, x) => [x, h.y + Math.cos(a) * r, h.z + Math.sin(a) * r];
  const tyre = [0.015, 0.015, 0.016];
  const rim = [0.5, 0.51, 0.53];
  const gap = [0.03, 0.03, 0.032];
  const put = (cls, col, a, b, c) => all.push({ v: out > 0 ? [a, b, c] : [a, c, b], cls, col, keep: true });
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const b = ((i + 1) / n) * Math.PI * 2;
    const R = h.r;
    const q = h.r * 0.72;
    put('dark', tyre, at(a, R, x0), at(b, R, x0), at(b, R, x1));
    put('dark', tyre, at(a, R, x0), at(b, R, x1), at(a, R, x1));
    put('dark', tyre, at(a, R, x1), at(b, R, x1), at(b, q, x1 - out * 0.01));
    put('dark', tyre, at(a, R, x1), at(b, q, x1 - out * 0.01), at(a, q, x1 - out * 0.01));
    const spoke = i % 2 === 0;
    put(spoke ? 'light' : 'dark', spoke ? rim : gap, at(a, q, x1 - out * 0.01), at(b, q, x1 - out * 0.01), [x1 - out * 0.04, h.y, h.z]);
  }
}

/** Every triangle with its colour and what it is of */
function triangles(buckets, hubs, car, readAt) {
  const all = [];
  const keyDir = car.key && norm(car.key.map((x) => x - Math.min(...car.key)));
  for (const [part, g] of buckets) {
    // A wheel of many thousand spokes and bolts: a plain one stands for it
    if (car.plainWheels && part !== 'body') {
      plainWheel(all, hubs[part.slice(6)]);
      continue;
    }
    const h = part === 'body' ? { x: 0, y: 0, z: 0 } : hubs[part.slice(6)];
    for (const [kind, o] of g) {
      for (let t = 0; t < o.idx.length; t += 3) {
        const ids = [o.idx[t], o.idx[t + 1], o.idx[t + 2]];
        const v = ids.map((i) => [o.pos[i * 3] + h.x, o.pos[i * 3 + 1] + h.y, o.pos[i * 3 + 2] + h.z]);
        const uv = (d) => (o.uv[ids[0] * 2 + d] + o.uv[ids[1] * 2 + d] + o.uv[ids[2] * 2 + d]) / 3;
        let col = o.C.img ? readAt(o.C.img, uv(0), uv(1)) : o.col.slice(ids[0] * 3, ids[0] * 3 + 3);
        let cls;
        if (kind === 'glass') {
          cls = 'glass';
          col = [0.012, 0.015, 0.02];
        } else if (kind === 'lens') {
          cls = 'red';
          col = [0.35, 0.01, 0.01];
        } else if (kind === 'paint' && !o.C.img) cls = 'paint';
        else {
          const hi = Math.max(...col);
          const lo = Math.min(...col);
          const d = norm(col.map((x) => x - lo));
          const strong = hi > 0.02 && (hi - lo) / hi > 0.4;
          if (keyDir && strong && d[0] * keyDir[0] + d[1] * keyDir[1] + d[2] * keyDir[2] > 0.88) cls = 'paint';
          else if (car.whitePaint && v[0][1] > 0.25 && hi > 0.25 && (hi - lo) / hi < 0.25) cls = 'paint';
          else if (strong && d[0] > 0.85) cls = 'red';
          else cls = hi > 0.18 ? 'light' : 'dark';
        }
        all.push({ v, cls, col });
      }
    }
  }
  return all;
}

/** Those seen from outside: every triangle drawn from many sides, the nearest at each dot kept */
function outside(all, length) {
  const N = 420;
  const R = Math.hypot(length, 2.6, 2.2) / 2;
  const seen = new Uint8Array(all.length);
  const dirs = [[0.01, 1, 0.01]];
  for (const el of [0.03, 0.4, 0.85]) {
    for (let q = 0; q < 12; q++) {
      const a = (q * Math.PI) / 6 + el;
      dirs.push([Math.sin(a) * Math.cos(el), Math.sin(el), Math.cos(a) * Math.cos(el)]);
    }
  }
  for (const d0 of dirs) {
    const d = norm(d0);
    const r = norm([d[2], 0, -d[0]]);
    const u = [d[1] * r[2] - d[2] * r[1], d[2] * r[0] - d[0] * r[2], d[0] * r[1] - d[1] * r[0]];
    const Z = new Float32Array(N * N).fill(-1e9);
    const ID = new Int32Array(N * N).fill(-1);
    for (let t = 0; t < all.length; t++) {
      const p = all[t].v.map((w) => {
        const q = [w[0], w[1] - 0.8, w[2]];
        const dot = (e) => q[0] * e[0] + q[1] * e[1] + q[2] * e[2];
        return [((dot(r) / R) * 0.5 + 0.5) * N, ((dot(u) / R) * 0.5 + 0.5) * N, dot(d)];
      });
      const [A, B, C] = p;
      const den = (B[1] - C[1]) * (A[0] - C[0]) + (C[0] - B[0]) * (A[1] - C[1]);
      if (Math.abs(den) < 1e-9) continue;
      const x0 = Math.max(0, Math.floor(Math.min(A[0], B[0], C[0])));
      const x1 = Math.min(N - 1, Math.ceil(Math.max(A[0], B[0], C[0])));
      const y0 = Math.max(0, Math.floor(Math.min(A[1], B[1], C[1])));
      const y1 = Math.min(N - 1, Math.ceil(Math.max(A[1], B[1], C[1])));
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          const a = ((B[1] - C[1]) * (x + 0.5 - C[0]) + (C[0] - B[0]) * (y + 0.5 - C[1])) / den;
          const b = ((C[1] - A[1]) * (x + 0.5 - C[0]) + (A[0] - C[0]) * (y + 0.5 - C[1])) / den;
          const c = 1 - a - b;
          if (a < -0.001 || b < -0.001 || c < -0.001) continue;
          const z = a * A[2] + b * B[2] + c * C[2];
          const at = y * N + x;
          if (z > Z[at]) {
            Z[at] = z;
            ID[at] = t;
          }
        }
      }
    }
    for (const t of ID) if (t >= 0) seen[t] = 1;
  }
  return all.filter((_, t) => seen[t]);
}

/** The colour of the nearest of the full model's triangles of the same sort */
function colourer(all) {
  const S = 0.12;
  const cells = new Map();
  const mid = (v) => [0, 1, 2].map((d) => (v[0][d] + v[1][d] + v[2][d]) / 3);
  for (const t of all) {
    const m = mid(t.v);
    const q = t.cls + m.map((x) => Math.floor(x / S)).join();
    if (!cells.has(q)) cells.set(q, []);
    cells.get(q).push([m, t.col]);
  }
  return (cls, v) => {
    const m = mid(v);
    const c = m.map((x) => Math.floor(x / S));
    let best = null;
    let bestD = 1e9;
    for (let r = 1; r <= 4 && !best; r++) {
      for (let x = -r; x <= r; x++) for (let y = -r; y <= r; y++) for (let z = -r; z <= r; z++) {
        for (const [p, col] of cells.get(cls + [c[0] + x, c[1] + y, c[2] + z].join()) ?? []) {
          const d = (p[0] - m[0]) ** 2 + (p[1] - m[1]) ** 2 + (p[2] - m[2]) ** 2;
          if (d < bestD) {
            bestD = d;
            best = col;
          }
        }
      }
    }
    return best ?? (cls === 'light' ? [0.5, 0.5, 0.5] : [0.03, 0.03, 0.03]);
  };
}

export function buildFar({ buckets, hubs, car, readAt, MeshoptSimplifier, Document }) {
  const every = outside(triangles(buckets, hubs, car, readAt), car.length);
  const all = every.filter((t) => !t.keep);
  const pos = [];
  const att = [];
  const idx = [];
  const at = new Map();
  for (const t of all) {
    for (const v of t.v) {
      const key = v.map((x) => Math.round(x * 220)).join() + t.cls;
      if (!at.has(key)) {
        at.set(key, pos.length / 3);
        pos.push(...v);
        for (const c of CLASSES) att.push(c === t.cls ? 1 : 0);
      }
      idx.push(at.get(key));
    }
  }
  const want = (car.far ?? 2200) * 3;
  let lite = new Uint32Array(idx);
  for (const error of [0.01, 0.02, 0.04, 0.07, 0.1]) {
    lite = MeshoptSimplifier.simplifyWithAttributes(new Uint32Array(idx), new Float32Array(pos), 3, new Float32Array(att), 5, Array(5).fill(car.edge ?? 0.35), null, want, error, car.plainWheels ? ['Permissive'] : ['Prune', 'Permissive'])[0];
    if (lite.length <= want * 1.15) break;
  }
  const colourOf = colourer(all);
  const faces = [];
  for (let t = 0; t < lite.length; t += 3) {
    const ids = [lite[t], lite[t + 1], lite[t + 2]];
    const v = ids.map((i) => pos.slice(i * 3, i * 3 + 3));
    const cls = CLASSES[att.slice(ids[0] * 5, ids[0] * 5 + 5).indexOf(1)];
    const a = v[1].map((x, d) => x - v[0][d]);
    const b = v[2].map((x, d) => x - v[0][d]);
    const n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    if (Math.hypot(...n) > 1e-9) faces.push({ v, cls, n, u: norm(n), col: colourOf(cls, v) });
  }
  for (const t of every) {
    if (!t.keep) continue;
    const a = t.v[1].map((x, d) => x - t.v[0][d]);
    const b = t.v[2].map((x, d) => x - t.v[0][d]);
    const n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    faces.push({ v: t.v, cls: t.cls, n, u: norm(n), col: t.col });
  }
  // Smooth where it bends gently, sharp at its edges
  const spot = (v) => v.map((x) => Math.round(x * 200)).join();
  const round = new Map();
  for (const f of faces) for (const v of f.v) {
    if (!round.has(spot(v))) round.set(spot(v), []);
    round.get(spot(v)).push(f);
  }
  const doc = new Document();
  const buf = doc.createBuffer();
  const scene = doc.createScene();
  for (const name of ['paint', 'rest']) {
    const P = [];
    const N = [];
    const K = [];
    const I = [];
    const same = new Map();
    for (const f of faces) {
      if ((f.cls === 'paint') !== (name === 'paint')) continue;
      for (const v of f.v) {
        const n = [0, 0, 0];
        for (const o of round.get(spot(v))) if (o.u[0] * f.u[0] + o.u[1] * f.u[1] + o.u[2] * f.u[2] > 0.76) for (let d = 0; d < 3; d++) n[d] += o.n[d];
        const unit = norm(n);
        const col = name === 'paint' ? [1, 1, 1] : f.col;
        const q = [...v, ...unit, ...col].map((x) => Math.round(x * 100)).join();
        if (!same.has(q)) {
          same.set(q, P.length / 3);
          P.push(...v);
          N.push(...unit);
          K.push(...col);
        }
        I.push(same.get(q));
      }
    }
    if (!I.length) continue;
    const acc = (type, x) => doc.createAccessor().setType(type).setArray(x).setBuffer(buf);
    const material = doc.createMaterial(name).setDoubleSided(true).setRoughnessFactor(name === 'paint' ? 0.3 : 0.5).setMetallicFactor(0.1);
    const prim = doc.createPrimitive().setMaterial(material).setIndices(acc('SCALAR', new Uint16Array(I)));
    prim.setAttribute('POSITION', acc('VEC3', new Float32Array(P))).setAttribute('NORMAL', acc('VEC3', new Float32Array(N))).setAttribute('COLOR_0', acc('VEC3', new Float32Array(K)));
    scene.addChild(doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(prim)));
  }
  return { doc, triangles: faces.length };
}
