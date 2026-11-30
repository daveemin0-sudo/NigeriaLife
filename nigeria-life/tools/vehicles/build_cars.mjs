// Makes the game's vehicles out of licensed models (docs/ASSETS_VEHICLES.md).
//   node tools/vehicles/build_cars.mjs SOURCE_DIR TOOLS_DIR [id ...]
// SOURCE_DIR holds <uid>.glb as downloaded; TOOLS_DIR is a folder with @gltf-transform/cli@4.5.1 installed.
// Each vehicle is turned to face +z, scaled to its true length, stood on the ground, and split into a
// body and its wheels (each on its own hub). Plain materials are merged into vertex colours to save draws.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';
import { CARS } from './cars.mjs';

const [SRC, GT, ...only] = process.argv.slice(2);
const req = createRequire(pathToFileURL(path.join(path.resolve(GT), 'x.js')));
const { NodeIO, Document } = req('@gltf-transform/core');
const { ALL_EXTENSIONS } = req('@gltf-transform/extensions');
const { dequantize } = req('@gltf-transform/functions');
const { MeshoptSimplifier } = req('meshoptimizer');
const sharp = req('sharp');
await MeshoptSimplifier.ready;
const OUT = fileURLToPath(new URL('../../public/models/vehicles/', import.meta.url));
fs.mkdirSync(OUT, { recursive: true });
const CLI = path.join(GT, 'node_modules/@gltf-transform/cli/bin/cli.js');
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);

const tf = (m, [x, y, z], w) => [
  m[0] * x + m[4] * y + m[8] * z + m[12] * w,
  m[1] * x + m[5] * y + m[9] * z + m[13] * w,
  m[2] * x + m[6] * y + m[10] * z + m[14] * w,
];
const norm = (v) => {
  const l = Math.hypot(...v) || 1;
  return v.map((a) => a / l);
};
const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const wide = () => [[1e9, 1e9, 1e9], [-1e9, -1e9, -1e9]];
const grow = ([a, b], v) => {
  for (let d = 0; d < 3; d++) {
    a[d] = Math.min(a[d], v[d]);
    b[d] = Math.max(b[d], v[d]);
  }
};
const pack = (from, to, more) => execFileSync(process.execPath, [CLI, 'optimize', from, to, '--compress', 'meshopt', '--join', 'false', '--flatten', 'false', '--simplify', 'false', '--palette', 'false', '--instance', 'false', ...more], { stdio: 'pipe' });

/** A material's colour picture, small, to read colours from */
async function pictureOf(mat) {
  const t = mat?.getBaseColorTexture();
  if (!t) return null;
  const { data, info } = await sharp(Buffer.from(t.getImage())).ensureAlpha().resize(256, 256, { fit: 'fill' }).raw().toBuffer({ resolveWithObject: true });
  return { data, w: info.width, h: info.height };
}
const readAt = (im, u, v) => {
  u = ((u % 1) + 1) % 1;
  v = ((v % 1) + 1) % 1;
  const at = (Math.min(im.h - 1, Math.floor(v * im.h)) * im.w + Math.min(im.w - 1, Math.floor(u * im.w))) * 4;
  return [0, 1, 2].map((d) => lin(im.data[at + d] / 255));
};

async function build(id, car) {
  const doc = await io.read(path.join(SRC, car.uid + '.glb'));
  await doc.transform(dequantize());

  // 1. Every triangle, in the world, by material
  const parts = [];
  for (const node of doc.getRoot().listNodes()) {
    const mesh = node.getMesh();
    if (!mesh || car.dropNodes?.test(node.getName())) continue;
    const m = node.getWorldMatrix();
    for (const prim of mesh.listPrimitives()) {
      const mat = prim.getMaterial();
      const name = mat?.getName() ?? 'none';
      if (prim.getMode() !== 4 || car.drop?.test(name)) continue;
      const P = prim.getAttribute('POSITION');
      const N = prim.getAttribute('NORMAL');
      const U = prim.getAttribute('TEXCOORD_0');
      const I = prim.getIndices();
      const n = P.getCount();
      const pos = [];
      const nor = [];
      const uv = [];
      for (let i = 0; i < n; i++) {
        pos.push(tf(m, P.getElement(i, []), 1));
        nor.push(N ? norm(tf(m, N.getElement(i, []), 0)) : [0, 1, 0]);
        uv.push(U ? U.getElement(i, []).slice(0, 2) : [0, 0]);
      }
      parts.push({ mat, name, pos, nor, uv, idx: I ? Array.from(I.getArray()) : [...Array(n).keys()] });
    }
  }

  // 2. Facing +z, true length, standing on the ground
  const box = () => {
    const w = wide();
    for (const p of parts) for (const i of p.idx) grow(w, p.pos[i]);
    return w;
  };
  let [a, b] = box();
  let turn = ((car.turn ?? 0) * Math.PI) / 180;
  if (b[0] - a[0] > b[2] - a[2]) turn += Math.PI / 2;
  const c = Math.cos(turn);
  const s = Math.sin(turn);
  const rot = ([x, y, z]) => [x * c + z * s, y, -x * s + z * c];
  for (const p of parts) {
    p.pos = p.pos.map(rot);
    p.nor = p.nor.map(rot);
  }
  [a, b] = box();
  const k = car.length / (b[2] - a[2]);
  for (const p of parts) p.pos = p.pos.map((v) => [(v[0] - (a[0] + b[0]) / 2) * k, (v[1] - a[1]) * k, (v[2] - (a[2] + b[2]) / 2) * k]);

  // 3. Pieces that hang together, per material
  const pieces = [];
  for (const p of parts) {
    const key = new Map();
    const at = p.pos.map((v) => {
      const q = v.map((x) => Math.round(x * 2000)).join();
      if (!key.has(q)) key.set(q, key.size);
      return key.get(q);
    });
    const up = [...Array(key.size).keys()];
    const find = (x) => {
      while (up[x] !== x) {
        up[x] = up[up[x]];
        x = up[x];
      }
      return x;
    };
    for (let i = 0; i < p.idx.length; i += 3) {
      const r = find(at[p.idx[i]]);
      up[find(at[p.idx[i + 1]])] = r;
      up[find(at[p.idx[i + 2]])] = r;
    }
    const groups = new Map();
    for (let i = 0; i < p.idx.length; i += 3) {
      const r = find(at[p.idx[i]]);
      if (!groups.has(r)) groups.set(r, []);
      groups.get(r).push(p.idx[i], p.idx[i + 1], p.idx[i + 2]);
    }
    for (const idx of groups.values()) {
      const w = wide();
      for (const i of idx) grow(w, p.pos[i]);
      pieces.push({ p, idx, A: w[0], B: w[1] });
    }
  }

  // 4. The wheels: round pieces that stand on the ground, and all that turns with them
  let hubs = car.hubs;
  if (!hubs) {
    const found = {};
    for (const q of pieces) {
      const h = q.B[1] - q.A[1];
      const d = q.B[2] - q.A[2];
      if (h < 0.45 || h > 1 || Math.abs(h - d) > 0.12 * h || q.A[1] > 0.07) continue;
      const z = (q.A[2] + q.B[2]) / 2;
      const x = (q.A[0] + q.B[0]) / 2;
      if (!car.bike && (Math.abs(x) < 0.4 || q.B[0] - q.A[0] > 0.6)) continue;
      const w = car.bike ? (z > 0 ? 'f' : 'r') : (z > 0 ? 'f' : 'r') + (x > 0 ? 'l' : 'r');
      if (!found[w] || found[w].r < h / 2) found[w] = { r: h / 2, x, y: (q.A[1] + q.B[1]) / 2, z, x0: q.A[0], x1: q.B[0] };
    }
    hubs = found;
  }
  const inside = (q, h) =>
    q.A[0] > h.x0 - 0.1 && q.B[0] < h.x1 + 0.1 && q.A[1] > h.y - h.r * 1.04 && q.B[1] < h.y + h.r * 1.04 && q.A[2] > h.z - h.r * 1.04 && q.B[2] < h.z + h.r * 1.04;

  const kinds = new Map();
  for (const p of parts) {
    if (kinds.has(p.mat)) continue;
    const f = p.mat?.getBaseColorFactor() ?? [0.6, 0.6, 0.6, 1];
    const o = car.mats?.find((r) => r.m.test(p.name)) ?? {};
    const tex = !!p.mat?.getBaseColorTexture() && !o.colour;
    const blend = o.glass || (p.mat?.getAlphaMode() === 'BLEND' && !o.colour);
    const col = o.colour ?? f.slice(0, 3);
    const metal = o.metal ?? p.mat?.getMetallicFactor() ?? 0;
    const rough = Math.max(0.12, o.rough ?? p.mat?.getRoughnessFactor() ?? 0.6);
    let kind = 'plain';
    if (o.paint) kind = 'paint';
    else if (blend) kind = !o.glass && col[0] > 0.3 && col[0] > col[1] * 2 ? 'lens' : 'glass';
    else if (tex) kind = 'tex_' + kinds.size;
    else if (metal > 0.5 && rough < 0.6) kind = 'metal';
    kinds.set(p.mat, { kind, col, img: await pictureOf(tex ? p.mat : null), mat: p.mat, metal, rough });
  }
  const buckets = new Map();
  for (const q of pieces) {
    const wheel = Object.entries(hubs).find(([, h]) => inside(q, h));
    const part = wheel ? 'wheel_' + wheel[0] : 'body';
    const hub = wheel?.[1] ?? { x: 0, y: 0, z: 0 };
    const C = kinds.get(q.p.mat);
    if (!buckets.has(part)) buckets.set(part, new Map());
    const g = buckets.get(part);
    if (!g.has(C.kind)) g.set(C.kind, { C, pos: [], nor: [], uv: [], col: [], idx: [] });
    const o = g.get(C.kind);
    const seen = new Map();
    for (const i of q.idx) {
      if (!seen.has(i)) {
        seen.set(i, o.pos.length / 3);
        const v = q.p.pos[i];
        o.pos.push(v[0] - hub.x, v[1] - hub.y, v[2] - hub.z);
        o.nor.push(...q.p.nor[i]);
        o.uv.push(...q.p.uv[i]);
        o.col.push(...C.col);
      }
      o.idx.push(seen.get(i));
    }
  }

  // 5. The near model
  const fewer = (o, ratio, error) => {
    if (o.idx.length < 600 || ratio >= 1) return o.idx;
    const target = Math.floor((o.idx.length * ratio) / 3) * 3;
    return Array.from(MeshoptSimplifier.simplify(new Uint32Array(o.idx), new Float32Array(o.pos), 3, target, error)[0]);
  };
  let total = 0;
  for (const g of buckets.values()) for (const o of g.values()) total += o.idx.length / 3;
  const ratio = Math.min(1, (car.tris ?? 22000) / total);
  const out = new Document();
  const buf = out.createBuffer();
  const scene = out.createScene(id);
  const mats = new Map();
  const copied = new Map();
  const acc = (type, arr) => out.createAccessor().setType(type).setArray(arr).setBuffer(buf);
  const copy = (t) => {
    if (!t) return null;
    if (!copied.has(t)) copied.set(t, out.createTexture(t.getName()).setImage(t.getImage()).setMimeType(t.getMimeType()));
    return copied.get(t);
  };
  let tris = 0;
  for (const [part, g] of buckets) {
    const mesh = out.createMesh(part);
    for (const [kind, o] of g) {
      const idx = fewer(o, ratio, car.error ?? 0.004);
      if (!idx.length) continue;
      tris += idx.length / 3;
      const map = new Map();
      const P = [];
      const N = [];
      const U = [];
      const K = [];
      const I = idx.map((i) => {
        if (!map.has(i)) {
          map.set(i, map.size);
          P.push(...o.pos.slice(i * 3, i * 3 + 3));
          N.push(...o.nor.slice(i * 3, i * 3 + 3));
          U.push(...o.uv.slice(i * 2, i * 2 + 2));
          K.push(...o.col.slice(i * 3, i * 3 + 3));
        }
        return map.get(i);
      });
      if (!mats.has(kind)) {
        const m = out.createMaterial(kind).setDoubleSided(true);
        const C = o.C;
        if (C.img && kind !== 'glass' && kind !== 'lens') {
          m.setBaseColorFactor(C.mat.getBaseColorFactor()).setBaseColorTexture(copy(C.mat.getBaseColorTexture()));
          m.setMetallicFactor(C.metal).setRoughnessFactor(C.rough).setMetallicRoughnessTexture(copy(C.mat.getMetallicRoughnessTexture()));
          m.setNormalTexture(copy(C.mat.getNormalTexture()));
          if (C.mat.getAlphaMode() === 'MASK') m.setAlphaMode('MASK');
        } else if (kind === 'glass') m.setBaseColorFactor([0.02, 0.025, 0.03, 0.72]).setAlphaMode('BLEND').setMetallicFactor(0).setRoughnessFactor(0.06);
        else if (kind === 'lens') m.setBaseColorFactor([0.55, 0.02, 0.02, 0.9]).setAlphaMode('BLEND').setMetallicFactor(0).setRoughnessFactor(0.15);
        else if (kind === 'metal') m.setMetallicFactor(0.95).setRoughnessFactor(0.22);
        else if (kind === 'plain') m.setMetallicFactor(0.05).setRoughnessFactor(0.6);
        else m.setBaseColorFactor([...(car.paint ?? [0.03, 0.03, 0.035]), 1]).setMetallicFactor(0.35).setRoughnessFactor(0.28);
        mats.set(kind, m);
      }
      const prim = out.createPrimitive().setMaterial(mats.get(kind)).setIndices(acc('SCALAR', map.size > 65535 ? new Uint32Array(I) : new Uint16Array(I)));
      prim.setAttribute('POSITION', acc('VEC3', new Float32Array(P))).setAttribute('NORMAL', acc('VEC3', new Float32Array(N)));
      if (o.C.img && kind !== 'glass') prim.setAttribute('TEXCOORD_0', acc('VEC2', new Float32Array(U)));
      if (kind === 'metal' || kind === 'plain') prim.setAttribute('COLOR_0', acc('VEC3', new Float32Array(K)));
      mesh.addPrimitive(prim);
    }
    const node = out.createNode(part).setMesh(mesh);
    const h = part === 'body' ? null : hubs[part.slice(6)];
    if (h) node.setTranslation([h.x, h.y, h.z]);
    scene.addChild(node);
  }
  const raw = path.join(SRC, id + '.raw.glb');
  await io.write(raw, out);
  const near = path.join(OUT, id + '.glb');
  pack(raw, near, ['--texture-compress', 'webp', '--texture-size', String(car.tex ?? 512)]);

  // 6. The far model, for traffic and car parks: vertex colours only, the paint apart from the rest
  const far = new Document();
  const farBuf = far.createBuffer();
  const farScene = far.createScene();
  const F = { paint: { pos: [], col: [], idx: [] }, rest: { pos: [], col: [], idx: [] } };
  const keyDir = car.key && norm(car.key.map((x) => x - Math.min(...car.key)));
  const keyed = (q) => {
    const hi = Math.max(...q);
    const lo = Math.min(...q);
    if (hi < 0.05 || (hi - lo) / hi < 0.45) return false;
    const d = norm(q.map((x) => x - lo));
    return d[0] * keyDir[0] + d[1] * keyDir[1] + d[2] * keyDir[2] > 0.92;
  };
  const farRatio = Math.min(1, (car.far ?? 1800) / total);
  for (const [part, g] of buckets) {
    const h = part === 'body' ? { x: 0, y: 0, z: 0 } : hubs[part.slice(6)];
    for (const [kind, o] of g) {
      const target = Math.floor((o.idx.length * farRatio) / 3) * 3;
      // joined by place alone, so loose corners do not keep it heavy
      const same = new Map();
      const joined = o.idx.map((i) => {
        const q = [0, 1, 2].map((d) => Math.round(o.pos[i * 3 + d] * 250)).join();
        if (!same.has(q)) same.set(q, i);
        return same.get(q);
      });
      let ri = joined;
      if (joined.length > 150) ri = MeshoptSimplifier.simplify(new Uint32Array(joined), new Float32Array(o.pos), 3, target, 0.05, ['Prune'])[0];
      if (ri.length > target * 1.6 + 300) ri = MeshoptSimplifier.simplify(new Uint32Array(joined), new Float32Array(o.pos), 3, target, 0.3, ['Prune', 'Permissive'])[0];
      for (let t = 0; t < ri.length; t += 3) {
        const cols = [0, 1, 2].map((n) => {
          const i = ri[t + n];
          if (kind === 'glass') return [0.012, 0.015, 0.02];
          if (kind === 'lens') return [0.35, 0.01, 0.01];
          return o.C.img ? readAt(o.C.img, o.uv[i * 2], o.uv[i * 2 + 1]) : o.col.slice(i * 3, i * 3 + 3);
        });
        const T = (kind === 'paint' && !o.C.img) || (keyDir && cols.filter(keyed).length >= 2) ? F.paint : F.rest;
        for (let n = 0; n < 3; n++) {
          const i = ri[t + n];
          T.idx.push(T.pos.length / 3);
          T.pos.push(o.pos[i * 3] + h.x, o.pos[i * 3 + 1] + h.y, o.pos[i * 3 + 2] + h.z);
          T.col.push(...(T === F.paint ? [1, 1, 1] : cols[n]));
        }
      }
    }
  }
  let farTris = 0;
  for (const [name, o] of Object.entries(F)) {
    if (!o.idx.length) continue;
    farTris += o.idx.length / 3;
    const A = (type, x) => far.createAccessor().setType(type).setArray(x).setBuffer(farBuf);
    const prim = far.createPrimitive().setMaterial(far.createMaterial(name).setRoughnessFactor(name === 'paint' ? 0.3 : 0.5).setMetallicFactor(0.1));
    prim.setIndices(A('SCALAR', new Uint32Array(o.idx))).setAttribute('POSITION', A('VEC3', new Float32Array(o.pos))).setAttribute('COLOR_0', A('VEC3', new Float32Array(o.col)));
    farScene.addChild(far.createNode(name).setMesh(far.createMesh(name).addPrimitive(prim)));
  }
  const farRaw = path.join(SRC, id + '.far.raw.glb');
  await io.write(farRaw, far);
  const farOut = path.join(OUT, id + '.far.glb');
  pack(farRaw, farOut, []);

  const size = wide();
  for (const q of pieces) {
    grow(size, q.A);
    grow(size, q.B);
  }
  const kb = (f) => (fs.statSync(f).size / 1024).toFixed(0);
  console.log(id.padEnd(13), `${kb(near)} KB, far ${kb(farOut)} KB, triangles ${tris | 0} of ${total | 0}, far ${farTris | 0}, materials ${[...mats.keys()].join(' ')}, size`,
    size[1].map((v, i) => (v - size[0][i]).toFixed(2)).join(' x '), '| hubs', Object.entries(hubs).map(([n, h]) => `${n} ${h.x.toFixed(2)} ${h.z.toFixed(2)} r${h.r.toFixed(2)}`).join(', '));
}

for (const [id, car] of Object.entries(CARS)) {
  if (only.length && !only.includes(id)) continue;
  try {
    await build(id, car);
  } catch (e) {
    console.log(id, 'FAILED', e.message);
  }
}
