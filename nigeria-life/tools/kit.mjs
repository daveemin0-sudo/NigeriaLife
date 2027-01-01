// kit.mjs : what the shaped models are made with: sheets through rows of points, bent tubes, rounded boxes, each with a
// colour; the shade in their corners from rays cast; and the writing of a small file. Used by vehicles/keke.mjs, street/stalls.mjs
import { writeFileSync } from 'node:fs';
import * as THREE from 'three';
import { mergeGeometries, mergeVertices, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { MeshBVH } from 'three-mesh-bvh';
import { Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { MeshoptEncoder, MeshoptDecoder, MeshoptSimplifier } from 'meshoptimizer';
import { reorder, quantize, simplifyPrimitive, compactPrimitive, weld } from '@gltf-transform/functions';


export const V = (x, y, z) => new THREE.Vector3(x, y, z);
const lin = (hex) => new THREE.Color(hex);
export const TAU = Math.PI * 2;
export { THREE };

/** A set of parts (node -> material -> shapes) and the tools that add to it; `far` makes everything from fewer pieces */
export function maker(far = false) {
  /** node -> material -> geometries with a colour each */
  const parts = new Map();
  const put = (node, material, g, colour = 0xffffff, m) => {
    g = g.index ? g.toNonIndexed() : g;
    if (m) g.applyMatrix4(m);
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    const n = g.attributes.position.count, c = lin(colour), a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    const at = parts.get(node) ?? parts.set(node, new Map()).get(node);
    (at.get(material) ?? at.set(material, []).get(material)).push(g);
    return g;
  };
  const q = (near, away) => (far ? away : near);
  /** A sheet through rows of points; smooth but for real creases */
  const sheet = (rows, { flip = false, keep, crease = 0.7 } = {}) => {
    const p = [];
    for (let i = 0; i + 1 < rows.length; i++) for (let j = 0; j + 1 < rows[i].length; j++) {
      const [a, b, c, d] = [rows[i][j], rows[i][j + 1], rows[i + 1][j + 1], rows[i + 1][j]];
      if (keep && !keep(a, b, c, d)) continue;
      for (const t of flip ? [[a, c, b], [a, d, c]] : [[a, b, c], [a, c, d]]) if (V().subVectors(t[1], t[0]).cross(V().subVectors(t[2], t[0])).lengthSq() > 1e-12) p.push(...t.flatMap((v) => [v.x, v.y, v.z]));
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    return toCreasedNormals(g, crease);
  };
  const tube = (pts, r, sides = 6, closed = false) => {
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => V(...p)), closed, 'catmullrom', 0.35);
    return new THREE.TubeGeometry(curve, q(Math.max(4, pts.length * 4), Math.max(2, pts.length)), r, q(sides, 3), closed);
  };
  const rod = (a, b, r, sides = 6) => {
    const [p, s] = [V(...a), V(...b)];
    const g = new THREE.CylinderGeometry(r, r, p.distanceTo(s), q(sides, 3), 1);
    return g.applyMatrix4(new THREE.Matrix4().compose(p.clone().add(s).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), s.clone().sub(p).normalize()), V(1, 1, 1)));
  };
  const box = (w, h, d, x, y, z, r = 0.015, turn = [0, 0, 0]) => {
    const g = far ? new THREE.BoxGeometry(w, h, d) : new RoundedBoxGeometry(w, h, d, Math.max(w, h, d) > 0.2 && r > 0.02 ? 2 : 1, Math.min(r, w / 2.05, h / 2.05, d / 2.05));
    return g.applyMatrix4(new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), V(1, 1, 1)));
  };
  const steps = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);
  return { parts, put, q, sheet, tube, rod, box, steps };
}

/** How much sky each vertex sees, with the ground below it: into its colour */
export function shade(parts, { reach = 1.1, dusty = true } = {}) {
  const all = [];
  for (const [, mats] of parts) for (const [name, list] of mats) if (name !== 'glass') for (const g of list) { const p = new THREE.BufferGeometry(); p.setAttribute('position', g.attributes.position.clone()); all.push(p); }
  const ground = new THREE.PlaneGeometry(8, 8).rotateX(-Math.PI / 2).toNonIndexed();
  ground.deleteAttribute('uv'); ground.deleteAttribute('normal');
  const bvh = new MeshBVH(mergeGeometries([...all, ground]));
  const dirs = Array.from({ length: 56 }, (_, i) => { const y = 1 - (2 * (i + 0.5)) / 56, r = Math.sqrt(1 - y * y), a = i * 2.39996; return V(Math.cos(a) * r, y, Math.sin(a) * r); });
  const ray = new THREE.Ray(), n = V(), p = V();
  const seen = new Map();
  for (const [, mats] of parts) for (const [name, list] of mats) if (name !== 'glass') for (const g of list) {
    const [P, N, C] = [g.attributes.position, g.attributes.normal, g.attributes.color];
    for (let i = 0; i < P.count; i++) {
      p.fromBufferAttribute(P, i); n.fromBufferAttribute(N, i);
      const key = [p.x, p.y, p.z, n.x, n.y, n.z].map((v) => Math.round(v * 200)).join();
      let k = seen.get(key);
      if (k === undefined) {
        let open = 0, sum = 0;
        for (const d of dirs) {
          const w = d.dot(n);
          if (w <= 0.05) continue;
          sum += w;
          ray.origin.copy(p).addScaledVector(n, 0.006); ray.direction.copy(d);
          const hit = bvh.raycastFirst(ray, THREE.DoubleSide);
          open += w * (!hit ? 1 : Math.min(1, (hit.distance / reach) ** 0.8) * (d.y < 0 ? 0.75 : 0.6));
        }
        k = sum ? open / sum : 1;
        k = 0.32 + 0.68 * Math.min(1, k * 1.12);
        seen.set(key, k);
      }
      // Dust from the road, low down
      const low = dusty ? Math.max(0, 1 - p.y / 0.5) * 0.35 : 0;
      const c = [C.getX(i), C.getY(i), C.getZ(i)];
      const dust = name === 'paint' ? [0.72, 0.6, 0.48] : [0.13, 0.095, 0.062];
      C.setXYZ(i, ...c.map((v, j) => (v + (dust[j] * (name === 'paint' ? v : 1) - v) * low * (name === 'paint' ? 0.8 : 0.5)) * k));
    }
  }
}

/** One file to a part: nine numbers a corner (where, which way it faces, its colour), then the number of its shape */
function raw(dir, name, list) {
  const out = [];
  list.forEach((g, n) => { const [p, q, c] = ['position', 'normal', 'color'].map((k) => g.attributes[k].array); for (let i = 0; i < p.length; i += 3) out.push(p[i], p[i + 1], p[i + 2], q[i], q[i + 1], q[i + 2], c[i], c[i + 1], c[i + 2], n); });
  writeFileSync(`${dir}/${name}.bin`, new Float32Array(out));
}

export async function write(parts, file, { far = false, looks = {}, ratio = 0.3, rough = false } = {}) {
  await MeshoptEncoder.ready; await MeshoptDecoder.ready; await MeshoptSimplifier.ready;
  const doc = new Document();
  const buffer = doc.createBuffer(), scene = doc.createScene();
  const LOOK = { plain: [[1, 1, 1, 1], 0.62, 0.04], paint: [far ? [1, 1, 1, 1] : [0.9, 0.45, 0.01, 1], 0.3, 0.3], glass: [[0.02, 0.025, 0.03, 0.55], 0.06, 0], metal: [[1, 1, 1, 1], 0.3, 0.9], rest: [[1, 1, 1, 1], 0.5, 0.1], ...looks };
  const mats = {};
  const material = (name) => (mats[name] ??= doc.createMaterial(name).setBaseColorFactor(LOOK[name][0]).setRoughnessFactor(LOOK[name][1]).setMetallicFactor(LOOK[name][2]).setDoubleSided(true).setAlphaMode(name === 'glass' ? 'BLEND' : 'OPAQUE'));
  let triangles = 0;
  const node = (name, groups) => {
    const mesh = doc.createMesh(name);
    for (const [m, list] of groups) {
      // The big sheets are made of fewer pieces than they were shaped with; what is small keeps every edge
      // (`rough`: to be seen from across a room, where nothing needs its edges)
      const small = (g) => !rough && (g.computeBoundingSphere(), g.boundingSphere.radius < 0.13);
      const lighter = (g, part = ratio, most = rough ? 0.02 : 0.0012) => {
        const t = new Document(), b = t.createBuffer(), acc = (type, a) => t.createAccessor().setType(type).setArray(a).setBuffer(b);
        const prim = t.createPrimitive().setIndices(acc('SCALAR', new Uint32Array(g.index.array)));
        for (const [k, n] of [['POSITION', 'position'], ['NORMAL', 'normal'], ['COLOR_0', 'color']]) prim.setAttribute(k, acc('VEC3', g.attributes[n].array));
        simplifyPrimitive(prim, { simplifier: MeshoptSimplifier, ratio: part, error: most, lockBorder: false });
        compactPrimitive(prim);
        const o = new THREE.BufferGeometry();
        for (const [k, n] of [['POSITION', 'position'], ['NORMAL', 'normal'], ['COLOR_0', 'color']]) o.setAttribute(n, new THREE.BufferAttribute(prim.getAttribute(k).getArray(), 3));
        o.setIndex(new THREE.BufferAttribute(prim.getIndices().getArray(), 1));
        return o.toNonIndexed();
      };
      // (for tools/rooms/baked: every shape on its own, as it was made and painted)
      if (process.env.RAW_KIT) { raw(process.env.RAW_KIT, name, list.map((g) => { const n = (g.index?.count ?? g.attributes.position.count) / 3; return n < 90 ? g : lighter(mergeVertices(g, 2e-4), n > 150 ? 0.36 : 0.6, n > 150 ? 0.012 : 0.006); })); continue; }
      const whole = [];
      if (far) whole.push(...list);
      else {
        whole.push(...list.filter(small));
        const big = list.filter((g) => !small(g));
        if (big.length) whole.push(lighter(mergeVertices(mergeGeometries(big), 2e-4)));
      }
      const g = mergeVertices(mergeGeometries(whole), 2e-4);
      triangles += g.index.count / 3;
      const acc = (type, a) => doc.createAccessor().setType(type).setArray(a).setBuffer(buffer);
      const prim = doc.createPrimitive().setMaterial(material(m)).setIndices(acc('SCALAR', new Uint32Array(g.index.array))).setAttribute('POSITION', acc('VEC3', g.attributes.position.array)).setAttribute('NORMAL', acc('VEC3', g.attributes.normal.array));
      if (m !== 'glass') prim.setAttribute('COLOR_0', acc('VEC3', g.attributes.color.array));
      mesh.addPrimitive(prim);
    }
    scene.addChild(doc.createNode(name).setMesh(mesh));
  };
  if (far) {
    const got = { paint: [], rest: [] };
    for (const [, ms] of parts) for (const [m, list] of ms) got[m === 'paint' ? 'paint' : 'rest'].push(...list.map((g) => { if (m === 'glass') { const c = g.attributes.color; for (let i = 0; i < c.count; i++) c.setXYZ(i, 0.012, 0.015, 0.02); } return g; }));
    for (const k of ['paint', 'rest']) node(k, [[k, got[k]]]);
  } else for (const [name, ms] of parts) node(name, ms);
  await doc.transform(weld(), reorder({ encoder: MeshoptEncoder }), quantize({ quantizePosition: 13, quantizeNormal: 9, quantizeColor: 8 }));
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
  await io.write(file, doc);
  let after = 0;
  for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) after += p.getIndices().getCount() / 3;
  console.log(file, 'triangles', triangles, '->', after);
}

