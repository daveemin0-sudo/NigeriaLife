// Makes the LASAMBUS ambulance (doors that open, a fitted back) and its stretcher (legs that fold)
// out of two licensed models (public/models/vehicles/CREDITS.txt).
//   node tools/vehicles/ambulance.mjs AMBULANCE.gltf STRETCHER.glb TOOLS_DIR
// TOOLS_DIR is a folder with @gltf-transform/cli@4.5.1 installed (as for build_cars.mjs).
// The van faces +z on the ground; its parts: body, door_l and door_r (each about its own hinge),
// lamp_l and lamp_r on the roof, and four wheels. The stretcher: deck, legs_f and legs_r (from their tops), wheels_f and wheels_r.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';

const [VAN, COT, GT] = process.argv.slice(2);
const req = createRequire(pathToFileURL(path.join(path.resolve(GT), 'x.js')));
const { NodeIO, Document } = req('@gltf-transform/core');
const { ALL_EXTENSIONS } = req('@gltf-transform/extensions');
const { dequantize } = req('@gltf-transform/functions');
const { MeshoptSimplifier } = req('meshoptimizer');
const sharp = req('sharp');
await MeshoptSimplifier.ready;
const OUT = fileURLToPath(new URL('../../public/models/vehicles/', import.meta.url));
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'ambulance-'));
const CLI = path.join(GT, 'node_modules/@gltf-transform/cli/bin/cli.js');
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const tf = (m, [x, y, z], w) => [m[0] * x + m[4] * y + m[8] * z + m[12] * w, m[1] * x + m[5] * y + m[9] * z + m[13] * w, m[2] * x + m[6] * y + m[10] * z + m[14] * w];
const norm = (v) => { const l = Math.hypot(...v) || 1; return v.map((a) => a / l); };

/** Every triangle of a model in the world, as pieces that hang together: { mat, tri: [[p, n, uv] x 3], a, b } */
async function pieces(file, weld) {
  const doc = await io.read(file);
  await doc.transform(dequantize());
  const out = [];
  for (const node of doc.getRoot().listNodes()) {
    const m = node.getWorldMatrix();
    for (const prim of node.getMesh()?.listPrimitives() ?? []) {
      const [P, N, U, I] = [prim.getAttribute('POSITION'), prim.getAttribute('NORMAL'), prim.getAttribute('TEXCOORD_0'), prim.getIndices()];
      const v = Array.from({ length: P.getCount() }, (_, i) => ({ p: tf(m, P.getElement(i, []), 1), n: norm(tf(m, N.getElement(i, []), 0)), uv: U ? U.getElement(i, []).slice(0, 2) : [0, 0] }));
      const key = new Map();
      const at = v.map(({ p }) => { const q = p.map((x) => Math.round(x * weld)).join(); if (!key.has(q)) key.set(q, key.size); return key.get(q); });
      const up = [...Array(key.size).keys()];
      const find = (x) => { while (up[x] !== x) x = up[x] = up[up[x]]; return x; };
      const idx = I ? Array.from(I.getArray()) : [...v.keys()];
      for (let i = 0; i < idx.length; i += 3) { const r = find(at[idx[i]]); up[find(at[idx[i + 1]])] = r; up[find(at[idx[i + 2]])] = r; }
      const groups = new Map();
      for (let i = 0; i < idx.length; i += 3) {
        const r = find(at[idx[i]]);
        if (!groups.has(r)) groups.set(r, { mat: prim.getMaterial().getName(), node: node.getName(), tri: [], a: [1e9, 1e9, 1e9], b: [-1e9, -1e9, -1e9], source: prim.getMaterial() });
        const g = groups.get(r);
        g.tri.push([0, 1, 2].map((k) => v[idx[i + k]]));
        for (let k = 0; k < 3; k++) for (let d = 0; d < 3; d++) { g.a[d] = Math.min(g.a[d], v[idx[i + k]].p[d]); g.b[d] = Math.max(g.b[d], v[idx[i + k]].p[d]); }
      }
      out.push(...groups.values());
    }
  }
  return out;
}

/** Parts of the finished model: each a node with, per material, its vertices */
class Model {
  parts = new Map();
  put(part, mat, tri, { colour = [1, 1, 1], uv } = {}) {
    if (!this.parts.has(part)) this.parts.set(part, new Map());
    const g = this.parts.get(part);
    if (!g.has(mat)) g.set(mat, { pos: [], nor: [], uv: [], col: [], idx: [], seen: new Map() });
    const o = g.get(mat);
    for (const v of tri) {
      const t = uv ? uv(v, tri) : v.uv;
      const k = [...v.p.map((x) => Math.round(x * 1e4)), ...v.n.map((x) => Math.round(x * 30)), ...t.map((x) => Math.round(x * 4096)), ...colour].join();
      if (!o.seen.has(k)) { o.seen.set(k, o.pos.length / 3); o.pos.push(...v.p); o.nor.push(...v.n); o.uv.push(...t); o.col.push(...colour); }
      o.idx.push(o.seen.get(k));
    }
  }
  /** A box, each face with a picture from the sheet (uv per face) or a colour */
  box(part, mat, [x0, x1], [y0, y1], [z0, z1], look = {}, inward = false) {
    const f = [
      ['+x', [1, 0, 0], [[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]]], ['-x', [-1, 0, 0], [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]]],
      ['+y', [0, 1, 0], [[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]]], ['-y', [0, -1, 0], [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]]],
      ['+z', [0, 0, 1], [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]]], ['-z', [0, 0, -1], [[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]]],
    ];
    for (const [name, n, q] of f) {
      const face = look[name] ?? look.all;
      if (face === null || (!face && !look.colour)) continue;
      const [u0, v0, u1, v1] = face ?? [0, 0, 0, 0];
      let c = q.map((p, i) => ({ p, n: inward ? n.map((a) => -a) : n, uv: [i === 0 || i === 3 ? u0 : u1, i < 2 ? v1 : v0] }));
      // (the walls of a van lean in toward its roof)
      if (this.lean) c = c.map((v) => ({ ...v, p: this.lean(v.p) }));
      if (inward) c = [c[1], c[0], c[3], c[2]].map((v, i) => ({ ...v, uv: [i === 0 || i === 3 ? u0 : u1, i < 2 ? v1 : v0] }));
      this.put(part, mat, [c[0], c[1], c[2]], look);
      this.put(part, mat, [c[0], c[2], c[3]], look);
    }
  }
  async write(id, { mats, pivots = {}, keep = 1, sheet, size }) {
    const doc = new Document();
    const buf = doc.createBuffer();
    const scene = doc.createScene(id);
    const acc = (type, arr) => doc.createAccessor().setType(type).setArray(arr).setBuffer(buf);
    const made = {};
    const tex = sheet && doc.createTexture('sheet').setImage(sheet).setMimeType('image/png');
    let tris = 0;
    for (const [part, g] of this.parts) {
      const mesh = doc.createMesh(part);
      const c = pivots[part] ?? [0, 0, 0];
      for (const [mat, o] of g) {
        const spec = mats[mat];
        let idx = o.idx;
        const pos = new Float32Array(o.pos.map((v, i) => v - c[i % 3]));
        const cut = spec.keep ?? keep;
        if (idx.length > 900 && cut < 1) {
          const attr = new Float32Array(o.nor.length / 3 * 5);
          for (let i = 0; i < o.nor.length / 3; i++) { attr.set(o.nor.slice(i * 3, i * 3 + 3), i * 5); attr.set(o.uv.slice(i * 2, i * 2 + 2), i * 5 + 3); }
          idx = Array.from(MeshoptSimplifier.simplifyWithAttributes(new Uint32Array(idx), pos, 3, attr, 5, [0.3, 0.3, 0.3, 1, 1], null, Math.floor((idx.length * cut) / 3) * 3, spec.error ?? 0.006)[0]);
        }
        tris += idx.length / 3;
        const map = new Map();
        for (const i of idx) if (!map.has(i)) map.set(i, map.size);
        const take = (arr, n) => { const out = new Float32Array(map.size * n); for (const [i, j] of map) for (let d = 0; d < n; d++) out[j * n + d] = arr[i * n + d]; return out; };
        if (!made[mat]) {
          const m = (made[mat] = doc.createMaterial(mat).setDoubleSided(spec.both ?? true).setMetallicFactor(spec.metal ?? 0).setRoughnessFactor(spec.rough ?? 0.6));
          if (spec.sheet) m.setBaseColorTexture(tex);
          if (spec.colour) m.setBaseColorFactor(spec.colour);
          if (spec.blend) m.setAlphaMode('BLEND');
          if (spec.glow) m.setEmissiveFactor(spec.glow);
        }
        const prim = doc.createPrimitive().setMaterial(made[mat]).setIndices(acc('SCALAR', new Uint16Array(idx.map((i) => map.get(i)))));
        prim.setAttribute('POSITION', acc('VEC3', take(pos, 3))).setAttribute('NORMAL', acc('VEC3', take(o.nor, 3)));
        if (spec.sheet) prim.setAttribute('TEXCOORD_0', acc('VEC2', take(o.uv, 2)));
        if (spec.vertex) prim.setAttribute('COLOR_0', acc('VEC3', take(o.col, 3)));
        mesh.addPrimitive(prim);
      }
      // (what turns on a hinge hangs under it: packing a shape's numbers moves the node that holds it)
      scene.addChild(pivots[part] && !part.startsWith('wheel_') ? doc.createNode(part).setTranslation(c).addChild(doc.createNode(`${part}_shape`).setMesh(mesh)) : doc.createNode(part).setMesh(mesh).setTranslation(c));
    }
    const raw = path.join(TMP, `${id}.glb`);
    await io.write(raw, doc);
    execFileSync(process.execPath, [CLI, 'optimize', raw, path.join(OUT, `${id}.glb`), '--compress', 'meshopt', '--join', 'false', '--flatten', 'false', '--simplify', 'false', '--palette', 'false', '--instance', 'false', '--texture-compress', 'webp', '--texture-size', String(size)], { stdio: 'pipe' });
    console.log(id, `${(fs.statSync(path.join(OUT, `${id}.glb`)).size / 1024).toFixed(0)} KB, ${Math.round(tris)} triangles, parts ${[...this.parts.keys()].join(' ')}`);
  }
}

// ------------------------------------------------------------------ The van's sheet: its sides, back and front, and the fitted inside
const LONG = 6.1;
const W = 1024;
const GREEN = '#15803d', YELLOW = '#facc15', RED = '#c81e1e', BLUE = '#1d4ed8', WHITE = '#f8fafc';
const font = 'font-family="Liberation Sans, Arial, Helvetica, sans-serif" font-weight="800"';
/** Where each picture is on the sheet, pixels: x, y, w, h */
const AT = { side: [0, 0, 1024, 420], back: [0, 424, 336, 420], front: [340, 424, 336, 150], plate: [340, 578, 200, 46], white: [600, 582, 60, 40], pale: [540, 582, 50, 40], cabin: [340, 630, 420, 214], end: [764, 424, 256, 256], floor: [764, 684, 160, 160], seat: [928, 684, 92, 160], other: [0, 850, 1024, 420] };
const cell = (k, inner) => `<svg x="${AT[k][0]}" y="${AT[k][1]}" width="${AT[k][2]}" height="${AT[k][3]}" viewBox="0 0 ${AT[k][2]} ${AT[k][3]}">${inner}</svg>`;
const chevrons = (w, y, h) => { let s = ''; for (let i = -2; i < 14; i++) for (const m of [0, 1]) { const x = w / 2 + (m ? 1 : -1) * i * 26; const d = m ? 1 : -1; s += `<polygon points="${x},${y + h} ${x + d * 13},${y + h} ${x + d * (13 - h * 0.6)},${y} ${x - d * h * 0.6},${y}" fill="${RED}"/>`; } return `<svg x="0" y="${y}" width="${w}" height="${h}" viewBox="0 ${y} ${w} ${h}"><rect x="0" y="${y}" width="${w}" height="${h}" fill="${YELLOW}"/>${s}</svg>`; };
const drawers = (x, y, w, h, n, fill) => { let s = ''; for (let i = 0; i < n; i++) s += `<rect x="${x + 2}" y="${y + (i * h) / n + 2}" width="${w - 4}" height="${h / n - 4}" rx="3" fill="${fill}" stroke="#94a3b8"/><rect x="${x + w / 2 - 10}" y="${y + ((i + 0.5) * h) / n - 2}" width="20" height="4" rx="2" fill="#64748b"/>`; return s; };
/** One side: the name where the panels behind the sliding door are (the tail is left on one side of the van, right on the other) */
const flank = (x) => `<rect width="1024" height="420" fill="${WHITE}"/><rect y="238" width="1024" height="34" fill="${GREEN}"/><rect y="276" width="1024" height="12" fill="${YELLOW}"/>
  <text x="${x}" y="216" ${font} font-size="88" text-anchor="middle" fill="${RED}" textLength="420">LASAMBUS</text>
  <text x="${x}" y="262" ${font} font-size="21" text-anchor="middle" fill="#fff" textLength="420">LAGOS STATE AMBULANCE SERVICE</text>
  <text x="512" y="330" ${font} font-size="32" text-anchor="middle" fill="${BLUE}">EMERGENCY 112 · 767</text>`;
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="1272"><rect width="100%" height="100%" fill="${WHITE}"/>
${cell('side', flank(262))}
${cell('other', flank(762))}
${cell('back', `<rect width="336" height="420" fill="${WHITE}"/><text x="168" y="76" ${font} font-size="34" text-anchor="middle" fill="${GREEN}" textLength="230">AMBULANCE</text>
  <rect y="238" width="336" height="34" fill="${GREEN}"/><rect y="276" width="336" height="8" fill="${YELLOW}"/>
  <text x="96" y="265" ${font} font-size="24" text-anchor="middle" fill="#fff">LASAMBUS</text><text x="240" y="265" ${font} font-size="26" text-anchor="middle" fill="#fff">112</text>${chevrons(336, 300, 60)}`)}
${cell('front', `<rect width="336" height="150" fill="${WHITE}"/><g transform="translate(336 0) scale(-1 1)"><text x="168" y="92" ${font} font-size="42" text-anchor="middle" fill="${RED}" textLength="250">AMBULANCE</text></g><rect y="112" width="336" height="12" fill="${GREEN}"/>`)}
${cell('plate', `<rect width="200" height="46" rx="5" fill="#f1f5f9" stroke="#1e3a8a" stroke-width="3"/><text x="100" y="35" ${font} font-size="30" text-anchor="middle" fill="#1e3a8a">LSG 112 LA</text>`)}
${cell('pale', '<rect width="50" height="40" fill="#cbd5e1"/>')}
${cell('cabin', `<rect width="420" height="214" fill="#eef2f6"/><rect width="420" height="66" fill="#e2e8f0"/>
  ${[0, 1, 2, 3].map((i) => `<rect x="${8 + i * 102}" y="6" width="96" height="56" rx="4" fill="${['#bfdbfe', '#dcfce7', '#fef3c7', '#bfdbfe'][i]}" stroke="#94a3b8" stroke-width="2"/><rect x="${50 + i * 102}" y="52" width="16" height="5" fill="#64748b"/>`).join('')}
  <rect x="0" y="72" width="420" height="10" fill="#94a3b8"/><rect x="18" y="92" width="86" height="54" rx="4" fill="#0f172a"/><polyline points="24,122 44,122 50,104 58,138 64,122 98,122" fill="none" stroke="#4ade80" stroke-width="3"/>
  <rect x="116" y="96" width="30" height="42" rx="3" fill="#334155"/><circle cx="131" cy="110" r="8" fill="#e2e8f0"/><rect x="160" y="100" width="70" height="36" rx="3" fill="${RED}"/><text x="195" y="125" ${font} font-size="16" text-anchor="middle" fill="#fff">OXYGEN</text>
  ${drawers(8, 156, 98, 54, 2, '#f8fafc')}${drawers(110, 156, 98, 54, 2, '#f8fafc')}${drawers(212, 156, 98, 54, 2, '#f8fafc')}${drawers(314, 156, 98, 54, 2, '#f8fafc')}
  <rect x="250" y="92" width="150" height="50" rx="4" fill="#cbd5e1"/><rect x="256" y="98" width="40" height="38" fill="#fca5a5"/><rect x="302" y="98" width="40" height="38" fill="#93c5fd"/><rect x="348" y="98" width="46" height="38" fill="#fde68a"/>`)}
${cell('end', `<rect width="256" height="256" fill="#e8edf2"/><rect x="16" y="14" width="224" height="86" rx="4" fill="#0f172a" opacity="0.75"/><rect x="16" y="112" width="104" height="132" rx="4" fill="#f8fafc" stroke="#94a3b8" stroke-width="2"/><rect x="136" y="112" width="104" height="132" rx="4" fill="#dcfce7" stroke="#94a3b8" stroke-width="2"/><text x="188" y="184" ${font} font-size="22" text-anchor="middle" fill="${GREEN}">FIRST</text><text x="188" y="208" ${font} font-size="22" text-anchor="middle" fill="${GREEN}">AID</text>`)}
${cell('floor', '<rect width="160" height="160" fill="#64748b"/><rect x="58" width="4" height="160" fill="#cbd5e1"/><rect x="98" width="4" height="160" fill="#cbd5e1"/>')}
${cell('seat', '<rect width="92" height="160" fill="#1e40af"/><rect y="52" width="92" height="3" fill="#172554"/><rect y="106" width="92" height="3" fill="#172554"/>')}
</svg>`;
const sheet = await sharp(Buffer.from(svg)).png().toBuffer();
const H = 1272;
const spot = (k, u, v) => [(AT[k][0] + 1 + (AT[k][2] - 2) * Math.min(1, Math.max(0, u))) / W, (AT[k][1] + 1 + (AT[k][3] - 2) * Math.min(1, Math.max(0, v))) / H];
const face = (k, u0 = 0, v0 = 0, u1 = 1, v1 = 1) => [...spot(k, u0, v0), ...spot(k, u1, v1)];

// ------------------------------------------------------------------ The van
{
  const src = await pieces(VAN, 50);
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (const p of src) for (let d = 0; d < 3; d++) { lo[d] = Math.min(lo[d], p.a[d]); hi[d] = Math.max(hi[d], p.b[d]); }
  const k = LONG / (hi[2] - lo[2]);
  const mid = (lo[2] + hi[2]) / 2;
  const place = (v) => ({ p: [v.p[0] * k, (v.p[1] - lo[1]) * k, (v.p[2] - mid) * k], n: v.n, uv: v.uv });
  const van = new Model();
  const TALL = 2.5;
  /** The livery laid on: the sides, the back and the bonnet each from their picture, the rest white */
  const livery = (v, tri) => {
    const n = [0, 1, 2].map((d) => tri[0].n[d] + tri[1].n[d] + tri[2].n[d]);
    const l = Math.hypot(...n) || 1;
    const [nx, ny, nz] = n.map((a) => a / l);
    const [x, y, z] = v.p;
    if (Math.abs(nx) > 0.55) return spot(nx > 0 ? 'other' : 'side', nx > 0 ? 0.5 - z / LONG : 0.5 + z / LONG, 1 - y / TALL);
    if (nz < -0.45 && z < -2) return spot('back', 0.5 - x / 2, 1 - y / TALL);
    if (nz > 0.2 && y > 0.75 && y < 1.55 && z > 1.7) return spot('front', 0.5 + x / 2, 1 - (y - 0.8) / 0.62);
    return spot('white', 0.5, 0.5);
  };
  const TRIM = { black: [0.012, 0.012, 0.013], Black: [0.02, 0.02, 0.021], glassblk: [0.02, 0.02, 0.02], Metal_Chrome: [0.42, 0.43, 0.45], Metal_Chrome2: [0.55, 0.56, 0.58], interior: [0.1, 0.1, 0.11], mirror: [0.3, 0.34, 0.38], backlght: [0.7, 0.7, 0.7], rearlght: [0.5, 0.012, 0.01], headturn: [0.8, 0.2, 0.02], headlght: [0.75, 0.78, 0.8], Rat_textile_2: [0.016, 0.016, 0.017], frost: [0.5, 0.57, 0.62], strip: [0.05, 0.05, 0.05] };
  const wheels = {};
  for (const p of src) {
    // The maker's badge, the old service's own signs, and a second skin inside the first are left off
    if (/^Material_1[57]$/.test(p.mat) || /^Object_(68|71|74|77)$/.test(p.node)) continue;
    if (p.mat === 'headturn' && p.b[1] - p.a[1] < 0.2) continue;
    const c = [0, 1, 2].map((d) => (p.a[d] + p.b[d]) / 2);
    // The wheels: all that stands within a tyre's round
    const wheel = c[1] < 17.5 && p.b[1] < 18 && Math.abs(c[0]) > 15 && p.b[2] - p.a[2] < 18.5 && (Math.abs(c[2] - 46.5) < 9 || Math.abs(c[2] + 55.5) < 9) && /Rat_textile|Metal_Chrome$|^Black$/.test(p.mat) && Math.min(Math.abs(p.a[0]), Math.abs(p.b[0])) > 12;
    const back = p.a[2] < -86 && p.a[1] > 13 && p.b[1] < 63.5 && p.a[2] > -91 && p.b[2] < -86.5 && Math.max(Math.abs(p.a[0]), Math.abs(p.b[0])) < 22.3;
    const door = back && p.b[0] - p.a[0] < 30 && !/rearlght|backlght/.test(p.mat) ? (c[0] > 0 ? 'door_l' : 'door_r') : null;
    const lamp = p.mat === 'plastik' ? (c[0] > 2 ? 'lamp_l' : c[0] < -2 ? 'lamp_r' : null) : null;
    if (p.mat === 'plastik' && !lamp) { for (const t of p.tri) van.put('body', 'trim', t.map(place), { colour: [0.6, 0.62, 0.64] }); continue; }
    for (const t0 of p.tri) {
      // (the seal down between the two doors would hang in the open doorway)
      if (p.mat === 'black' && p.a[2] < -86 && t0.some((v) => Math.abs(v.p[0]) < 3) && t0.every((v) => Math.abs(v.p[0]) < 20)) continue;
      const t = t0.map(place);
      if (lamp) van.put(lamp, 'lamp', t);
      else if (wheel) {
        const id = 'wheel_' + (c[2] > 0 ? 'f' : 'r') + (c[0] > 0 ? 'l' : 'r');
        const w = (wheels[id] ??= { a: [1e9, 1e9, 1e9], b: [-1e9, -1e9, -1e9] });
        for (const v of t) for (let d = 0; d < 3; d++) { w.a[d] = Math.min(w.a[d], v.p[d]); w.b[d] = Math.max(w.b[d], v.p[d]); }
        van.put(id, 'wheel', t, { colour: TRIM[p.mat] });
      } else if (/^(material|body1|body2|material_14|material_15)$/.test(p.mat)) {
        van.put(door ?? 'body', 'livery', t, { uv: livery });
        if (door) {
          // The door's inside: a grey lining a little in from its skin
          const q = t.map((v) => ({ ...v, p: [v.p[0] * 0.985, v.p[1], v.p[2] + 0.035] }));
          van.put(door, 'livery', [q[0], q[2], q[1]], { uv: () => spot('pale', 0.5, 0.5) });
        }
      } else if (p.mat === 'material_10') {
        const [x0, x1, y0, y1] = [p.a[0] * k, p.b[0] * k, (p.a[1] - lo[1]) * k, (p.b[1] - lo[1]) * k];
        van.put(door ?? 'body', 'livery', t, { uv: (v) => spot('plate', ((v.p[0] - x0) / (x1 - x0) - 0.5) * (c[2] < 0 ? -1 : 1) + 0.5, 1 - (v.p[1] - y0) / (y1 - y0)) });
      } else if (p.mat === 'lamp__car') {
        // The cab's glass is dark; what looks into the back is frosted
        if (c[2] < 20) van.put(door ?? 'body', 'trim', t, { colour: TRIM.frost });
        else van.put('body', 'glass', t);
      } else van.put(door ?? 'body', 'trim', t, { colour: TRIM[p.mat] ?? [0.1, 0.1, 0.1] });
    }
  }
  // The back of the van, fitted: floor, cupboards and counter down one side, a bench down the other, a wall behind the cab, lights
  const F = 0.56, C = 2.2, B = -2.9, E = 1.02, X = 0.8;
  van.lean = ([x, y, z]) => [x * (1 - Math.max(0, y - F) * 0.095), y, z];
  van.box('body', 'livery', [-X, X], [F - 0.04, F], [B, E], { '+y': face('floor'), '-z': face('pale') });
  van.box('body', 'livery', [-X, X], [F, C], [B, E], { '+x': face('cabin'), '-x': face('cabin', 1, 0, 0, 1), '+z': face('end'), '+y': face('white') }, true);
  van.box('body', 'livery', [0.42, X - 0.01], [F, F + 0.62], [B + 0.75, E - 0.02], { '-x': face('cabin', 0, 0.72, 1, 1), '+y': face('white'), '-z': face('pale') });
  van.box('body', 'livery', [0.5, X - 0.01], [1.72, C], [B + 0.45, E - 0.02], { '-x': face('cabin', 0, 0.02, 1, 0.3), '-y': face('white'), '-z': face('pale') });
  van.box('body', 'livery', [-X + 0.01, -0.44], [F, F + 0.4], [B + 0.7, E - 0.5], { '+x': face('pale'), '-z': face('pale') });
  van.box('body', 'livery', [-X + 0.01, -0.42], [F + 0.4, F + 0.5], [B + 0.7, E - 0.5], { all: face('seat') });
  van.box('body', 'livery', [-X + 0.01, -X + 0.1], [F + 0.62, F + 1.05], [B + 0.7, E - 0.5], { all: face('seat') });
  for (const x of [-0.3, 0.3]) van.box('body', 'light', [x - 0.09, x + 0.09], [C - 0.03, C - 0.01], [B + 0.3, E - 0.4], { colour: [1, 1, 1] });
  // The door frame, between the lining and the skin
  for (const m of [-1, 1]) van.box('body', 'livery', [Math.min(m * 0.79, m * 0.9), Math.max(m * 0.79, m * 0.9)], [F - 0.03, C], [B - 0.03, B], { '-z': face('pale') });
  van.box('body', 'livery', [-0.86, 0.86], [C - 0.01, C + 0.22], [B - 0.03, B], { '-z': face('pale') });
  // An oxygen bottle on the wall by the doors, and the rail along the roof
  const rod = (part, colour, r, a, b, n = 8) => {
    const d = [0, 1, 2].map((i) => b[i] - a[i]);
    const [u, w] = Math.abs(d[1]) > Math.abs(d[2]) ? [[1, 0, 0], [0, 0, 1]] : [[1, 0, 0], [0, 1, 0]];
    const at = (p, t) => { const m = [0, 1, 2].map((i) => u[i] * Math.cos(t) + w[i] * Math.sin(t)); return { p: p.map((v, i) => v + m[i] * r), n: m, uv: [0, 0] }; };
    for (let i = 0; i < n; i++) { const [s, t] = [(i / n) * 2 * Math.PI, ((i + 1) / n) * 2 * Math.PI]; van.put(part, 'trim', [at(a, s), at(b, s), at(b, t)], { colour }); van.put(part, 'trim', [at(a, s), at(b, t), at(a, t)], { colour }); }
  };
  rod('body', [0.02, 0.25, 0.08], 0.09, [0.62, F, B + 0.3], [0.62, F + 0.85, B + 0.3], 10);
  rod('body', [0.7, 0.72, 0.74], 0.035, [0.62, F + 0.85, B + 0.3], [0.62, F + 0.98, B + 0.3]);
  rod('body', [0.65, 0.5, 0.05], 0.016, [0, C - 0.1, B + 0.2], [0, C - 0.1, E - 0.2]);

  const pivots = { door_l: [21.9 * k, 0, (-87.2 - mid) * k], door_r: [-21.9 * k, 0, (-87.2 - mid) * k] };
  for (const [id, w] of Object.entries(wheels)) pivots[id] = [0, 1, 2].map((d) => (w.a[d] + w.b[d]) / 2);
  console.log('scale', k, 'pivots', JSON.stringify(pivots));
  await van.write('ambulance', {
    sheet, size: 1024, pivots,
    mats: {
      livery: { sheet: true, rough: 0.34, metal: 0.05, keep: 0.8, error: 0.002 }, trim: { vertex: true, rough: 0.55, keep: 0.42, error: 0.02 }, wheel: { vertex: true, rough: 0.6, metal: 0.1, keep: 0.4, error: 0.03 },
      glass: { colour: [0.02, 0.025, 0.03, 0.8], blend: true, rough: 0.06 }, lamp: { colour: [0.2, 0.3, 1, 1], rough: 0.2 }, light: { colour: [1, 1, 1, 1], glow: [0.95, 0.97, 1] },
    },
  });
}

// ------------------------------------------------------------------ The stretcher
{
  const src = await pieces(COT, 2000);
  const cot = new Model();
  const mat = src[0].source;
  const sheet = await sharp(Buffer.from(mat.getBaseColorTexture().getImage())).png().toBuffer();
  for (const p of src) {
    // What hangs under the deck, in front (toward +z, the head) and behind, folds up as it goes into the van;
    // the castors come up with it. The push bar is at the back
    const end = p.a[2] > 0.25 ? 'f' : 'r';
    const leg = p.b[1] < 0.142 ? `wheels_${end}` : p.a[1] < 0.6 ? `legs_${end}` : 'deck';
    for (const t of p.tri) cot.put(leg, 'cot', t.map((v) => ({ p: v.p, n: v.n, uv: v.uv })));
  }
  await cot.write('stretcher', { sheet, size: 512, pivots: { legs_f: [0, 0.69, 0], legs_r: [0, 0.69, 0], wheels_f: [0, 0, 0], wheels_r: [0, 0, 0] }, mats: { cot: { sheet: true, rough: 0.5, metal: 0.15 } } });
}
fs.rmSync(TMP, { recursive: true });
