// Makes public/models/animals from the free models listed in sources.tsv: each animal made thinner, its joints'
// places held for every moment of every movement, and its coats in one picture. Usage: node bake.mjs <folder of sources> <coats folder>
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import { readGlb } from './glb.mjs';
import { simplify } from './simplify.mjs';
import { catPoser, catMoves, CAT_STRIDE } from './cat.mjs';
const [, , SRC, OUT] = process.argv;
/** The models face along x; the game's animals face along z, as its people do */
const FACE = new THREE.Matrix4().makeRotationY(-Math.PI / 2), BACK = FACE.clone().invert();
const animals = [];
const chunks = [];
let size = 0;
const put = (a) => { const b = Buffer.from(a.buffer, a.byteOffset, a.byteLength); const at = size; chunks.push(b); size += b.length; if (size % 4) { chunks.push(Buffer.alloc(4 - (size % 4))); size += 4 - (size % 4); } return [at, a.length]; };

function store({ name, position, normal, uv, colour, index, skinIndex, skinWeight, clips, joints, extra }) {
  const n = position.length / 3;
  let top = 0;
  for (const v of position) top = Math.max(top, Math.abs(v));
  const p = new Int16Array(n * 4), m = new Int8Array(n * 4), w = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < 3; k++) { p[i * 4 + k] = Math.round((position[i * 3 + k] / top) * 32767); m[i * 4 + k] = Math.round(normal[i * 3 + k] * 127); }
    let left = 255;
    const own = [0, 1, 2, 3].map((k) => Math.round(skinWeight[i * 4 + k] * 255));
    const big = own.indexOf(Math.max(...own));
    own.forEach((v, k) => { if (k !== big) left -= v; });
    own[big] = left;
    w.set(own, i * 4);
  }
  const rows = clips.reduce((s, c) => s + c.frames.length, 0);
  const poses = new Uint16Array(rows * joints * 12);
  let row = 0, at = 0;
  const list = clips.map((c) => {
    const first = row;
    for (const f of c.frames) { for (const mx of f) { const e = mx.elements; for (let r = 0; r < 3; r++) for (const k of [r, r + 4, r + 8, r + 12]) poses[at++] = THREE.DataUtils.toHalfFloat(e[k]); } row++; }
    return { name: c.name, row: first, frames: c.frames.length, seconds: +c.seconds.toFixed(3), stride: c.stride };
  });
  animals.push({ name, vertices: n, size: top, joints, position: put(p), normal: put(m), ...(uv ? { uv: put(Uint16Array.from(uv, (v) => Math.round(THREE.MathUtils.clamp(v, 0, 1) * 65535))) } : {}), ...(colour ? { colour: put(Uint8Array.from(colour)) } : {}), skinIndex: put(Uint8Array.from(skinIndex)), skinWeight: put(w), index: put(Uint16Array.from(index)), poses: put(poses), clips: list, ...extra });
  console.log(name, index.length / 3, 'triangles', n, 'points', joints, 'joints', rows, 'poses');
}

/** Points in place, smooth normals worked out again for the thinner shape */
function normals(position, place, index) {
  const sum = new Map();
  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => new THREE.Vector3().fromArray(position, index[i + k] * 3));
    const m = b.sub(a).cross(c.sub(a));
    for (let k = 0; k < 3; k++) { const p = place[index[i + k]]; const s = sum.get(p) ?? new THREE.Vector3(); sum.set(p, s.add(m)); }
  }
  const out = new Float32Array(position.length);
  place.forEach((p, i) => (sum.get(p) ?? new THREE.Vector3(0, 1, 0)).clone().normalize().toArray(out, i * 3));
  return out;
}

function thin(g, prim, target, extra = {}) {
  const at = prim.attributes, position = g.get(at.POSITION), uv = at.TEXCOORD_0 !== undefined ? g.get(at.TEXCOORD_0) : null;
  const skinIndex = g.get(at.JOINTS_0 ?? at._BONES), skinWeight = g.get(at.WEIGHTS_0 ?? at._BLEND);
  let index = g.get(prim.indices);
  if (extra.drop) index = extra.drop(position, index);
  const s = simplify({ position, uv, index, skinIndex, skinWeight }, target, extra);
  const pick = (a, c) => { const o = new Float32Array(s.from.length * c); s.from.forEach((v, i) => { for (let k = 0; k < c; k++) o[i * c + k] = a[v * c + k]; }); return o; };
  const p = pick(position, 3);
  return { position: p, normal: normals(p, s.place, s.index), uv: uv && pick(uv, 2), index: s.index, skinIndex: pick(skinIndex, 4), skinWeight: pick(skinWeight, 4) };
}

/** A model with recorded movements: every joint at each moment */
function recorded(file, name, target, clips, scale = 1) {
  const g = readGlb(path.join(SRC, file));
  const node = g.json.nodes.findIndex((x) => x.mesh !== undefined && x.skin !== undefined);
  const skin = g.json.skins[g.json.nodes[node].skin], inv = g.get(skin.inverseBindMatrices);
  const inverse = skin.joints.map((_, i) => new THREE.Matrix4().fromArray(inv, i * 16));
  const big = new THREE.Matrix4().makeScale(scale, scale, scale);
  // Rest: the shape as its joints hold it, so that the numbers kept are metres
  // (loose cards of fur are left out: they cost more than they show at this size)
  const parts = g.json.meshes[g.json.nodes[node].mesh].primitives.filter((q) => !/FurCards/.test(g.json.materials?.[q.material]?.name ?? ''));
  const all = parts.map((p) => thin(g, p, Math.round((target * g.json.accessors[p.indices].count) / parts.reduce((s, q) => s + g.json.accessors[q.indices].count, 0))));
  const joined = { position: [], normal: [], uv: [], index: [], skinIndex: [], skinWeight: [] };
  for (const a of all) { const base = joined.position.length / 3; for (const k of ['position', 'normal', 'uv', 'skinIndex', 'skinWeight']) for (const v of a[k]) joined[k].push(v); for (const i of a.index) joined.index.push(i + base); }
  const made = clips.map(([as, want, frames, opts = {}]) => {
    const clip = g.clips.find((c) => c.name === want || c.name.endsWith(want));
    if (!clip) throw new Error(`${name}: no ${want} in ${g.clips.map((c) => c.name)}`);
    const list = [];
    const feet = [];
    for (let f = 0; f < frames; f++) {
      clip.pose((f / frames) * clip.seconds);
      list.push(skin.joints.map((j, i) => big.clone().multiply(g.nodes[j].matrixWorld).multiply(inverse[i])));
      feet.push(skin.joints.map((j) => new THREE.Vector3().setFromMatrixPosition(g.nodes[j].matrixWorld)));
    }
    // How far one turn of a walk carries them: the lowest joint slides back as the body goes forward
    let stride;
    if (opts.walk) {
      let best = 0;
      const step = clip.seconds / frames;
      const low = feet[0].map((_, j) => Math.min(...feet.map((x) => x[j].y)));
      const speeds = [], moves = low.map((_, j) => Math.max(...feet.map((x) => x[j].z)) - Math.min(...feet.map((x) => x[j].z)) > 0.1);
      const floor = Math.min(...low.filter((_, j) => moves[j]));
      for (let f = 0; f < frames; f++) for (let j = 0; j < low.length; j++) if (moves[j]) { const a = feet[f][j], b = feet[(f + 1) % frames][j]; if (a.y < floor + 0.006 && b.y < floor + 0.006) { const v = (a.z - b.z) / step; if (v > 0.05) speeds.push(v); } }
      speeds.sort((a, b) => a - b);
      best = speeds[Math.floor(speeds.length / 2)] ?? 0;
      stride = +(best * clip.seconds * scale).toFixed(3);
    }
    return { name: as, seconds: clip.seconds, frames: list, stride };
  });
  store({ name, ...joined, joints: skin.joints.length, clips: made, extra: {} });
  return g;
}

function cat(file, name, target) {
  const g = readGlb(path.join(SRC, file));
  const anchors = g.json.scenes[0].extras.anchors, foot = g.json.scenes[0].extras.foot;
  const prim = g.json.meshes[g.json.nodes[g.json.scenes[0].nodes[0]].mesh].primitives[0];
  // The whiskers are far too fine to be seen from standing height
  const drop = (position, index) => {
    const parent = new Int32Array(position.length / 3).map((_, i) => i);
    const find = (i) => { while (parent[i] !== i) i = parent[i] = parent[parent[i]]; return i; };
    const key = new Map();
    for (let i = 0; i < parent.length; i++) { const k = [0, 1, 2].map((c) => Math.round(position[i * 3 + c] * 5e4)).join(); if (key.has(k)) parent[find(i)] = find(key.get(k)); else key.set(k, i); }
    for (let i = 0; i < index.length; i += 3) { parent[find(index[i])] = find(index[i + 1]); parent[find(index[i + 1])] = find(index[i + 2]); }
    const n = new Map();
    for (let i = 0; i < index.length; i += 3) n.set(find(index[i]), (n.get(find(index[i])) ?? 0) + 1);
    console.log(name, 'pieces', [...n.values()].sort((a, b) => b - a).slice(0, 12).join());
    const out = [];
    for (let i = 0; i < index.length; i += 3) if (n.get(find(index[i])) > 60) out.push(index[i], index[i + 1], index[i + 2]);
    return out;
  };
  const s = thin(g, prim, target, { drop, keep: (p) => (p[0] > 0.17 ? 6 : 1) });
  const pose = catPoser(anchors), moves = catMoves(anchors);
  const up = new THREE.Matrix4().makeTranslation(0, -foot, 0);
  const clips = Object.entries(moves).map(([as, m]) => ({ name: as, seconds: m.seconds, stride: as === 'walk' ? CAT_STRIDE : undefined, frames: Array.from({ length: m.frames }, (_, f) => pose(m.at(f / m.frames)).map((d) => FACE.clone().multiply(as === 'held' ? new THREE.Matrix4() : up).multiply(d))) }));
  store({ name, ...s, joints: anchors.skin, clips, extra: {} });
}

/** A bird from its parts: each part is a joint, coloured point by point */
function bird(file, key, name, opts) {
  const g = readGlb(path.join(SRC, file));
  const sc = g.json.scenes.find((s) => s.extras?.key === key), A = sc.extras.anchors;
  const v = { position: [], normal: [], colour: [], index: [], skinIndex: [], skinWeight: [] };
  const joints = [];
  const add = (part, side) => {
    const i = sc.nodes.find((k) => g.json.nodes[k].extras?.part === part);
    if (i === undefined) return -1;
    const prim = g.json.meshes[g.json.nodes[i].mesh].primitives[0], at = prim.attributes;
    const p = g.get(at.POSITION), m = g.get(at.NORMAL), c = g.get(at.COLOR_0), wide = c.length / (p.length / 3), base = v.position.length / 3;
    const j = joints.length;
    const pivot = new THREE.Vector3().setFromMatrixPosition(g.nodes[i].matrixWorld);
    joints.push({ part, side, pivot });
    for (let k = 0; k < p.length / 3; k++) {
      v.position.push(p[k * 3], p[k * 3 + 1], p[k * 3 + 2]);
      v.normal.push(m[k * 3], m[k * 3 + 1], m[k * 3 + 2]);
      const at0 = [p[k * 3] + pivot.x, p[k * 3 + 1] + pivot.y, p[k * 3 + 2] + pivot.z];
      let rgb = [c[k * wide], c[k * wide + 1], c[k * wide + 2]];
      if (opts.colour) rgb = opts.colour(rgb, part, at0, A) ?? rgb;
      // (kept as the picture files are, so dark feathers do not step)
      v.colour.push(...rgb.map((x) => Math.round(Math.pow(THREE.MathUtils.clamp(x, 0, 1), 1 / 2.2) * 255)), 255);
      v.skinIndex.push(j, 0, 0, 0);
      v.skinWeight.push(1, 0, 0, 0);
    }
    for (const k of g.get(prim.indices)) v.index.push(k + base);
    return j;
  };
  const tucked = !!A.tuckedHead;
  const id = {};
  for (const p of ['body', 'head', 'neck', ...(tucked ? ['tuckedNeck'] : []), 'mantle', 'armL', 'handL', 'armR', 'handR', 'tail']) id[p] = add(p, 0);
  for (const p of ['feet', 'tibia', 'shank', ...(tucked ? ['trailing'] : [])]) for (const s of [-1, 1]) id[p + s] = add(p, s);
  const scale = opts.scale ?? 1, big = new THREE.Matrix4().makeScale(scale, scale, scale);
  const NONE = new THREE.Matrix4().makeScale(0, 0, 0);
  const T = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z), R = (x, y, z) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(x, y, z, 'XYZ'));
  const lateral = A.width[0] * 0.334, hip = A.feet;
  const pose = (s) => {
    const out = joints.map(() => NONE);
    const set = (k, m) => { if (id[k] >= 0 && id[k] !== undefined) out[id[k]] = m; };
    const body = T(0, s.up ?? 0, 0).multiply(R(0, 0, s.pitch ?? 0));
    const on = (part) => body.clone().multiply(T(...joints[id[part]].pivot.toArray()));
    set('body', body.clone());
    set('tail', on('tail').multiply(R(0, 0, s.tail ?? 0)));
    const h = s.fly && tucked ? A.tuckedHead : A.head;
    const nod = s.head ?? [0, 0, 0, 0, 0];
    // (a long neck bends down as one, and carries the head with it)
    if (tucked && !s.fly && nod[4]) { const n = joints[id.neck].pivot; set('head', body.clone().multiply(T(n.x, n.y, 0)).multiply(R(0, 0, nod[4])).multiply(T(h[0] - n.x, h[1] - n.y, 0)).multiply(R(0, 0, nod[2]))); }
    else set('head', body.clone().multiply(T(h[0] + nod[0], h[1] + nod[1], 0)).multiply(R(0, nod[3], nod[2])));
    if (s.fly && tucked) set('tuckedNeck', on('tuckedNeck'));
    else if (id.neck >= 0) set('neck', on('neck').multiply(R(0, 0, nod[4] ?? 0)));
    if (s.fly) {
      for (const [k, side] of [['L', -1], ['R', 1]]) {
        const arm = on('arm' + k).multiply(R(-side * s.fly.arm, side * (s.fly.sweep ?? 0), s.fly.twist ?? 0));
        set('arm' + k, arm);
        const off = joints[id['hand' + k]].pivot.clone().sub(joints[id['arm' + k]].pivot);
        set('hand' + k, arm.clone().multiply(T(off.x, off.y, off.z)).multiply(R(-side * s.fly.hand, side * (s.fly.back ?? 0), 0)));
      }
      if (tucked) for (const side of [-1, 1]) set('trailing' + side, body.clone().multiply(T(hip[0], hip[1], side * lateral)));
    } else {
      set('mantle', body.clone());
      for (const side of [-1, 1]) {
        const swing = s.leg?.(side) ?? { a: 0, lift: 0 };
        // The leg turns at the hip; the foot stays level
        const hipAt = new THREE.Vector3(hip[0], hip[1], side * lateral).applyMatrix4(body);
        const leg = T(hipAt.x, hipAt.y + swing.lift, hipAt.z).multiply(R(0, 0, swing.a));
        set('tibia' + side, leg);
        const hock = leg.clone().multiply(T(A.hock[0], A.hock[1], 0));
        set('shank' + side, hock);
        const ball = new THREE.Vector3(0, A.ball[1], 0).applyMatrix4(leg);
        set('feet' + side, T(ball.x, ball.y - A.ball[1], ball.z).multiply(R(0, 0, 0)));
      }
    }
    return out.map((m) => big.clone().multiply(FACE).multiply(s.fly ? new THREE.Matrix4() : T(0, -sc.extras.foot, 0)).multiply(m));
  };
  const TAU = Math.PI * 2;
  const clip = (name, seconds, frames, at, stride) => ({ name, seconds, stride, frames: Array.from({ length: frames }, (_, f) => pose(at(f / frames))) });
  const { beat = 5, depth = 0.8 } = opts;
  const reach = Math.abs(A.feet[1] - A.stand[1]);
  const clips = [
    clip('fly', 1 / beat, 12, (t) => ({ up: -0.02 * Math.sin(t * TAU), fly: { arm: 0.12 + depth * Math.sin(t * TAU), hand: depth * 0.75 * Math.sin(t * TAU - 1.1) - 0.08, sweep: 0.12 * Math.cos(t * TAU), back: -0.16 - 0.2 * Math.max(0, Math.cos(t * TAU)), twist: -0.12 * Math.cos(t * TAU) } })),
    clip('glide', 2.6, 4, (t) => ({ fly: { arm: 0.16 + 0.03 * Math.sin(t * TAU), hand: -0.07, sweep: -0.03, back: -0.1 }, tail: 0.02 * Math.sin(t * TAU) })),
    clip('stand', 5, 12, (t) => ({ head: [0, 0, 0.04 * Math.sin(t * TAU * 2), t < 0.3 ? 0 : t < 0.6 ? 0.8 : t < 0.8 ? -0.6 : 0, 0] })),
    ...(opts.peck === false ? [] : [clip('peck', 1.5, 12, (t) => { const k = Math.max(0, Math.sin(t * TAU * 2)) ** 0.7; const d = 1; if (tucked) return { pitch: -0.5 * k, head: [0, 0, 0.35 * k, 0, -1.35 * k || -1e-6] }; return { pitch: -0.62 * k * d, up: 0, tail: 0.25 * k, head: [0.012 * k * d, -A.head[1] * 0.75 * k * d, -0.7 * k, 0, -0.75 * k * d] }; })]),
    clip('walk', opts.pace ?? 0.5, 8, (t) => { const bob = Math.abs((t * 2) % 1 - 0.5) * 2; return { up: 0.004 * Math.sin(t * TAU * 2), head: [A.width[0] * 0.35 * (bob - 0.5), 0, 0, 0, 0], leg: (side) => { const a = t * TAU + (side > 0 ? Math.PI : 0); return { a: 0.42 * Math.cos(a), lift: reach * 0.16 * Math.max(0, Math.sin(-a)) }; } }; }, +(reach * 4 * Math.sin(0.42) * scale).toFixed(3)),
  ];
  store({ name, ...v, joints: joints.length, clips, extra: { span: +(sc.extras.span * scale).toFixed(3) } });
}

/** A butterfly or a dragonfly: a body and four wings that turn on it */
function insect(file, key, name, opts) {
  const g = readGlb(path.join(SRC, file));
  const v = { position: [], normal: [], colour: [], index: [], skinIndex: [], skinWeight: [] };
  const pivots = [];
  const parts = ['body', 'foreL', 'foreR', 'hindL', 'hindR'];
  for (const [j, part] of parts.entries()) {
    const i = g.json.nodes.findIndex((n) => n.name === key + part);
    const prim = g.json.meshes[g.json.nodes[i].mesh].primitives[0], at = prim.attributes, base = v.position.length / 3;
    const p = g.get(at.POSITION), m = g.get(at.NORMAL), c = g.get(at.COLOR_0), wide = c.length / (p.length / 3);
    const mw = g.nodes[i].matrixWorld, piv = new THREE.Vector3().setFromMatrixPosition(mw), turn = mw.clone().setPosition(0, 0, 0);
    pivots.push(piv);
    const q = new THREE.Vector3();
    for (let k = 0; k < p.length / 3; k++) {
      q.set(p[k * 3], p[k * 3 + 1], p[k * 3 + 2]).applyMatrix4(turn);
      v.position.push(q.x, q.y, q.z);
      q.set(m[k * 3], m[k * 3 + 1], m[k * 3 + 2]).transformDirection(turn);
      v.normal.push(q.x, q.y, q.z);
      const rgb = opts.colour?.([c[k * wide], c[k * wide + 1], c[k * wide + 2]], part) ?? [c[k * wide], c[k * wide + 1], c[k * wide + 2]];
      v.colour.push(...rgb.map((x) => Math.round(Math.pow(THREE.MathUtils.clamp(x, 0, 1), 1 / 2.2) * 255)), 255);
      v.skinIndex.push(j, 0, 0, 0);
      v.skinWeight.push(1, 0, 0, 0);
    }
    for (const k of g.get(prim.indices)) v.index.push(k + base);
  }
  const s = opts.scale ?? 1, big = new THREE.Matrix4().makeScale(s, s, s), TAU = Math.PI * 2;
  const pose = (fore, hind, up = 0) => pivots.map((p, j) => {
    const side = j === 1 || j === 3 ? -1 : 1, a = j === 0 ? 0 : j < 3 ? fore : hind;
    return big.clone().multiply(FACE).multiply(new THREE.Matrix4().makeTranslation(p.x, p.y + up, p.z)).multiply(new THREE.Matrix4().makeRotationX(j ? -side * a : 0));
  });
  const clips = opts.dragon
    ? [{ name: 'fly', seconds: 0.09, frames: Array.from({ length: 6 }, (_, f) => pose(0.5 * Math.sin((f / 6) * TAU), 0.5 * Math.sin((f / 6) * TAU + 2))) }, { name: 'rest', seconds: 3, frames: [pose(0.05, 0.02), pose(0.02, 0.05)] }]
    : [{ name: 'fly', seconds: 0.16, frames: Array.from({ length: 10 }, (_, f) => { const a = 0.35 + 0.95 * Math.sin((f / 10) * TAU); return pose(a, 0.35 + 0.85 * Math.sin((f / 10) * TAU - 0.35), -0.003 * Math.sin((f / 10) * TAU)); }) }, { name: 'rest', seconds: 3.4, frames: Array.from({ length: 10 }, (_, f) => { const a = 0.75 + 0.62 * Math.sin((f / 10) * TAU); return pose(a, a * 0.97); }) }];
  store({ name, ...v, joints: 5, clips, extra: {} });
}

const LUM = (c) => 0.3 * c[0] + 0.6 * c[1] + 0.1 * c[2];
recorded('barry/barry.glb', 'dog', 3600, [['walk', 'v012_Walk', 20, { walk: true }], ['trot', 'v012_Trot', 14, { walk: true }], ['idle', 'v004_Idle', 14], ['look', 'v004_Look_At_Owner', 14], ['sit', 'v009_Sit', 10]]);
recorded('fur-loop/animals/farm-dog/farm-dog.glb', 'dog2', 3200, [['walk', 'Walk', 20, { walk: true }], ['idle', 'Idle', 14], ['look', 'Idle_2', 14]], 0.86);
cat('animaJS/extras/sculpts/domestic-cat.glb', 'cat', 2800);
const A = 'animaJS/assets/';
bird(A + 'animals-streets-far.glb', 'feral-pigeon', 'pigeon', { beat: 6.5, depth: 0.85 });
// The pied crow of West Africa: black, with a white breast and collar
bird(A + 'animals-streets-far.glb', 'carrion-crow', 'crow', { beat: 4.2, depth: 0.7, pace: 0.62, colour: (c, part, p, k) => (part === 'neck' || (part === 'body' && p[0] > k.width[2] * 0.02) || (part === 'mantle' && p[0] > k.width[2] * 0.32 && p[1] > 0) ? [0.82, 0.81, 0.78] : c) });
// The black kite over every Lagos market is brown all through, paler at the head
bird(A + 'animals-raptors-far.glb', 'red-kite', 'kite', { beat: 2.6, depth: 0.55, peck: false, colour: (c, part) => { const l = LUM(c); return part === 'head' || part === 'neck' ? [0.2 + l * 0.12, 0.14 + l * 0.1, 0.09 + l * 0.07] : [0.05 + l * 0.2, 0.033 + l * 0.14, 0.02 + l * 0.09]; } });
// The cattle egret: the great egret's shape at half its size, with a shorter neck held in
bird(A + 'animals-riverside-far.glb', 'great-egret', 'egret', { beat: 3.6, depth: 0.7, scale: 0.6, pace: 0.9, colour: (c, part) => (part === 'head' || part === 'feet' || part === 'tibia' || part === 'shank' || part === 'trailing' ? c : [0.86, 0.86, 0.83]) });
insect(A + 'insects-butterflies-far.glb', 'small-white-', 'white', { scale: 1.25 });
insect(A + 'insects-butterflies-far.glb', 'old-world-swallowtail-', 'swallowtail', { scale: 1.1 });
// The African monarch: tawny orange, black at the edges
insect(A + 'insects-butterflies-far.glb', 'small-tortoiseshell-', 'monarch', { scale: 1.5, colour: (c, part) => { const l = LUM(c); if (part === 'body') return [0.03, 0.025, 0.02]; return c[2] > c[0] * 0.8 || l < 0.09 ? [0.02, 0.016, 0.014] : [0.62, 0.2, 0.03]; } });
insect(A + 'insects-far.glb', 'SM_dragonfly_', 'dragonfly', { dragon: true, scale: 1.15 });

const head = Buffer.from(JSON.stringify({ animals }));
const pad = Buffer.alloc((4 - ((8 + head.length) % 4)) % 4, 32);
const lead = Buffer.alloc(8);
lead.write('NLAN', 0);
lead.writeUInt32LE(head.length + pad.length, 4);
fs.writeFileSync(path.join(OUT, 'animals.bin'), Buffer.concat([lead, head, pad, ...chunks]));
console.log((fs.statSync(path.join(OUT, 'animals.bin')).size / 1e3).toFixed(0), 'kB');
