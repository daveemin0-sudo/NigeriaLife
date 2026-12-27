// keke.mjs out.glb far.glb : the tricycle taxi of every Nigerian street, shaped the way the real one is pressed, bent
// and sewn: a curved cowl and tub, a canvas hood on bows, vinyl seats, black plastic mudguards. How dark each corner
// is comes from rays cast from it, kept in the vertex colours. node keke.mjs keke.glb keke.far.glb
import * as THREE from 'three';
import { mergeGeometries, mergeVertices, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { MeshBVH } from 'three-mesh-bvh';
import { Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { MeshoptEncoder, MeshoptDecoder, MeshoptSimplifier } from 'meshoptimizer';
import { reorder, quantize, simplifyPrimitive, compactPrimitive, weld } from '@gltf-transform/functions';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const lin = (hex) => new THREE.Color(hex);
const TAU = Math.PI * 2;

const BLACK = 0x17181a, VINYL = 0x26201f, CANVAS = 0x1d1e20, STEEL = 0x9a9da0, RUBBER = 0x111112, MAT = 0x2a2a2b;

function make(far) {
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
  const lerpRows = (keys, y) => {
    let i = 0;
    while (i < keys.length - 2 && y > keys[i + 1][0]) i++;
    const [a, b] = [keys[i], keys[i + 1]], t = Math.min(1, Math.max(0, (y - a[0]) / (b[0] - a[0]))), s = t * t * (3 - 2 * t);
    return a.map((v, k) => (k ? v + (b[k] - v) * (far ? t : (t + s) / 2) : y));
  };
  const steps = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);

  // ---------------------------------------------------------------- the cowl: a pressed shield, flat in front, rounded to the doors
  // [height, half width, how far it stands out in front of the door post, squareness]
  const COWL = [[0.3, 0.5, 0.26, 0.62], [0.36, 0.565, 0.33, 0.6], [0.5, 0.6, 0.4, 0.58], [0.66, 0.612, 0.425, 0.56], [0.84, 0.605, 0.41, 0.58], [0.96, 0.592, 0.37, 0.6], [1.03, 0.578, 0.325, 0.62]];
  const DOOR = 0.52;
  const cowlAt = (y, t, inset = 0) => {
    const [, a, b, e] = lerpRows(COWL, y);
    const s = Math.sin(t), c = Math.cos(t);
    return V((a - inset) * Math.sign(c) * Math.pow(Math.abs(c), e), y, DOOR + (b - inset) * Math.pow(Math.abs(s), e));
  };
  const cowlRows = (inset) => steps(0.3, 1.03, q(14, 4)).map((y) => {
    const n = q(30, 8);
    return [V((lerpRows(COWL, y)[1] - inset), y, DOOR - 0.06), ...steps(0, Math.PI, n).map((t) => cowlAt(y, t, inset)), V(-(lerpRows(COWL, y)[1] - inset), y, DOOR - 0.06)];
  });
  put('body', 'paint', sheet(cowlRows(0), { flip: true }));
  if (!far) {
    put('body', 'plain', sheet(cowlRows(0.022)), MAT);
    // the rolled edge at the doors and the seam along the top
    for (const s of [-1, 1]) put('body', 'plain', tube([0.3, 0.42, 0.6, 0.8, 1.02].map((y) => [s * (lerpRows(COWL, y)[1] - 0.01), y, DOOR - 0.06]), 0.013), BLACK);
    // a pressed line across the nose and the vent under the lamps
    for (const y of [0.865]) put('body', 'plain', tube(steps(0.5, Math.PI - 0.5, 10).map((t) => { const p = cowlAt(y, t, -0.002); return [p.x, p.y, p.z]; }), 0.006, 4), BLACK);
    for (let i = 0; i < 4; i++) put('body', 'plain', box(0.26, 0.012, 0.02, 0, 0.49 + i * 0.03, cowlAt(0.49 + i * 0.03, Math.PI / 2).z, 0.004), BLACK);
  }
  // the dash behind the glass
  put('body', 'plain', sheet([steps(0, Math.PI, q(20, 6)).map((t) => cowlAt(1.03, t)), steps(0, Math.PI, q(20, 6)).map((t) => V(cowlAt(1.03, t).x * 0.96, 1.02, DOOR + 0.04 + 0.1 * Math.sin(t)))]), MAT);
  if (!far) {
    put('body', 'plain', box(0.92, 0.1, 0.05, 0, 0.98, DOOR + 0.12, 0.02), BLACK);
    put('body', 'plain', new THREE.CylinderGeometry(0.055, 0.06, 0.05, 16).rotateX(1.2).translate(0, 1.06, DOOR + 0.13), BLACK);
    put('body', 'plain', new THREE.CircleGeometry(0.045, 16).rotateY(Math.PI).rotateX(0.45).translate(0, 1.078, DOOR + 0.105), 0xd9d6cc);
  }

  // Lamps: round glasses in chromed rings, a winker outside each
  for (const s of [-1, 1]) {
    const t = s > 0 ? 1.0 : Math.PI - 1.0;
    const p = cowlAt(0.72, t), out = V(s * 0.24, 0, 1).normalize();
    const turn = new THREE.Matrix4().compose(p.clone().addScaledVector(out, 0.004), new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), out), V(1, 1, 1));
    put('body', 'metal', new THREE.TorusGeometry(0.083, 0.013, q(8, 3), q(24, 8)), 0xc9ccd0, turn);
    put('body', 'plain', new THREE.SphereGeometry(0.084, q(18, 8), q(6, 2), 0, TAU, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(1, 1, 0.42), 0xdfe5e8, turn);
    if (!far) for (let i = -2; i <= 2; i++) put('body', 'plain', box(0.004, 0.13 - Math.abs(i) * 0.02, 0.004, i * 0.026, 0, 0.036 - Math.abs(i) * 0.005, 0.001), 0xb7c0c4, turn);
    const w = cowlAt(0.93, s > 0 ? 0.62 : Math.PI - 0.62);
    put('body', 'plain', box(0.1, 0.055, 0.045, w.x, 0.93, w.z, 0.016, [0, s * 0.75, 0]), 0xe07a12);
  }

  // ---------------------------------------------------------------- windscreen: a bent pane in a rubber bead, between two posts
  const glassAt = (u, v, inset = 0) => {
    const [b, t] = [cowlAt(1.03, Math.PI * (1 - (u * 0.86 + 0.07))), V((u - 0.5) * 2 * 0.53, 1.585, 0.63 + 0.05 * Math.sin(Math.PI * u))];
    return V().lerpVectors(b, t, v).add(V(0, 0, 0.02 * Math.sin(Math.PI * v) - inset));
  };
  // (in traffic the pane is left out: the driver behind it is worth more)
  if (!far) put('body', 'glass', sheet(steps(0.02, 0.98, q(5, 1)).map((v) => steps(0.03, 0.97, q(14, 4)).map((u) => glassAt(u, v)))));
  const bead = [...steps(0, 1, 6).map((u) => glassAt(u, 0)), ...steps(0.15, 0.85, 4).map((v) => glassAt(1, v)), ...steps(1, 0, 6).map((u) => glassAt(u, 1)), ...steps(0.85, 0.15, 4).map((v) => glassAt(0, v))].map((p) => [p.x, p.y, p.z]);
  put('body', 'plain', tube(bead, 0.016, 6, true), BLACK);
  if (!far) {
    const [a, b] = [glassAt(0.46, 0.02, -0.03), glassAt(0.24, 0.62, -0.03)];
    put('body', 'plain', rod([a.x, a.y, a.z], [b.x, b.y, b.z], 0.005), BLACK);
    const [c, d] = [glassAt(0.3, 0.32, -0.028), glassAt(0.17, 0.88, -0.028)];
    put('body', 'plain', rod([c.x, c.y, c.z], [d.x, d.y, d.z], 0.009), RUBBER);
  }
  for (const s of [-1, 1]) {
    put('body', 'paint', tube([[s * 0.578, 1.0, DOOR - 0.03], [s * 0.572, 1.3, DOOR + 0.02], [s * 0.558, 1.6, DOOR + 0.05]], 0.021, 8));
    // Mirrors on bent stalks
    put('body', 'plain', tube([[s * 0.575, 1.02, DOOR + 0.05], [s * 0.67, 1.1, DOOR + 0.13], [s * 0.7, 1.2, DOOR + 0.13]], 0.008, 5), BLACK);
    put('body', 'plain', box(0.12, 0.16, 0.035, s * 0.71, 1.28, DOOR + 0.13, 0.017, [0.05, s * -0.18, 0]), BLACK);
    if (!far) put('body', 'metal', box(0.1, 0.14, 0.006, s * 0.706, 1.28, DOOR + 0.111, 0.003, [0.05, s * -0.18, 0]), 0xaeb6bb);
  }

  // ---------------------------------------------------------------- floor and the sill you step over
  put('body', 'plain', box(1.12, 0.05, 1.75, 0, 0.31, -0.32, 0.01), MAT);
  if (!far) for (let i = -7; i <= 7; i++) put('body', 'plain', box(0.018, 0.012, 0.78, i * 0.06, 0.338, 0.1, 0.004), 0x232324);
  const TAIL = -0.94, SIDE = -0.4;
  for (const s of [-1, 1]) {
    const rows = steps(DOOR - 0.05, SIDE + 0.02, q(8, 1)).map((z) => [[0.55, 0.255], [0.592, 0.275], [0.604, 0.32], [0.6, 0.365], [0.575, 0.385], [0.53, 0.388]].map(([x, y]) => V(s * x, y, z)));
    put('body', 'paint', sheet(rows, { flip: s < 0 }));
  }

  // ---------------------------------------------------------------- the tub behind: sides, round corners, the back panel, open over the wheels
  const WR = far ? 0.2 : 0.205, HUB = { x: 0.575, y: WR, z: -0.9 };
  const TUB = [[0.3, 0.545, 0.27, 0.45], [0.36, 0.6, 0.32, 0.42], [0.55, 0.632, 0.345, 0.4], [0.74, 0.64, 0.345, 0.4], [0.84, 0.628, 0.325, 0.42], [0.88, 0.6, 0.29, 0.45]];
  const ARCH = 0.285;
  const tubAt = (y, s, inset = 0) => {
    // s: 0 at the front edge of the left side, 1 at the front edge of the right
    const [, a, b, e] = lerpRows(TUB, y);
    const A = a - inset, B = b - inset, run = SIDE - TAIL;
    const long = run * 2 + 1.5;
    const d = s * long;
    if (d < run) return V(A, y, SIDE - d);
    if (d > run + 1.5) return V(-A, y, TAIL + (d - run - 1.5));
    const t = ((d - run) / 1.5) * Math.PI;
    return V(A * Math.sign(Math.cos(t)) * Math.pow(Math.abs(Math.cos(t)), e), y, TAIL - B * Math.pow(Math.abs(Math.sin(t)), e));
  };
  const arched = (p) => {
    const d = Math.hypot(p.y - HUB.y - 0.02, p.z - HUB.z);
    if (Math.abs(p.x) < 0.42 || d >= ARCH || p.y > 0.55) return { p, in: false };
    const k = ARCH / Math.max(d, 1e-3);
    return { p: V(p.x, HUB.y + 0.02 + (p.y - HUB.y - 0.02) * k, HUB.z + (p.z - HUB.z) * k), in: true };
  };
  const tubRows = steps(0.3, 0.88, q(18, 5)).map((y) => steps(0, 1, q(64, 18)).map((s) => arched(tubAt(y, s))));
  const drawnRows = tubRows.map((r) => r.map((v) => Object.assign(v.p, { hole: v.in })));
  put('body', 'paint', sheet(drawnRows, { flip: false, keep: (a, b, c, d) => !(a.hole && b.hole && c.hole && d.hole) }));
  if (!far) put('body', 'plain', sheet(steps(0.42, 0.88, 6).map((y) => steps(0, 1, 40).map((s) => tubAt(y, s, 0.025))), { flip: true }), MAT);
  // The shelf behind the seat
  put('body', 'plain', sheet([steps(0, 1, q(40, 12)).map((s) => tubAt(0.88, s)), steps(0, 1, q(40, 12)).map((s) => { const p = tubAt(0.88, s, 0.1); return V(p.x, 0.87, Math.max(p.z, TAIL - 0.16)); })], { flip: false }), BLACK);
  for (const s of [-1, 1]) {
    // wheel wells and the black lip round each opening
    const arc = steps(-0.32, Math.PI + 0.32, q(18, 6));
    put('body', 'plain', sheet([0.36, 0.625].map((x) => arc.map((a) => V(s * x, HUB.y + 0.02 + Math.sin(a) * (ARCH - 0.004), HUB.z + Math.cos(a) * (ARCH - 0.004)))), { flip: s < 0 }), 0x141415);
    const lip = arc.map((a) => { const y = HUB.y + 0.02 + Math.sin(a) * ARCH; return [s * (Math.min(0.64, lerpRows(TUB, Math.max(0.3, y))[1]) + 0.006), y, HUB.z + Math.cos(a) * ARCH]; });
    put('body', 'plain', tube(lip, 0.016, 6), BLACK);
    if (!far) put('body', 'plain', box(0.17, 0.2, 0.008, s * HUB.x, 0.2, HUB.z - 0.31, 0.003, [0.12, 0, 0]), RUBBER);
  }
  // The back: engine louvres, lamps, plate, bumper
  const backZ = (y) => TAIL - lerpRows(TUB, y)[2];
  for (let i = 0; i < q(7, 3); i++) { const y = 0.5 + i * q(0.036, 0.09); put('body', 'plain', box(0.44, q(0.017, 0.045), 0.012, 0, y, backZ(y) - 0.002, 0.005, [-0.5, 0, 0]), BLACK); }
  for (const s of [-1, 1]) {
    put('body', 'plain', box(0.13, 0.2, 0.05, s * 0.44, 0.68, backZ(0.68) + 0.008, 0.02, [0, s * 0.12, 0]), 0x0e0e0f);
    put('body', 'plain', box(0.11, 0.105, 0.03, s * 0.44, 0.715, backZ(0.7) - 0.018, 0.014, [0, s * 0.12, 0]), 0xa80d0d);
    put('body', 'plain', box(0.11, 0.06, 0.03, s * 0.44, 0.62, backZ(0.62) - 0.018, 0.014, [0, s * 0.12, 0]), 0xd9730f);
  }
  put('body', 'plain', box(0.34, 0.13, 0.01, 0, 0.82, backZ(0.82) - 0.014, 0.004), 0xe9e8e2);
  if (!far) {
    // (a registration: strokes that read as letters from where you stand)
    for (let k = 0; k < 8; k++) if (k !== 3) { const x = 0.125 - k * 0.0355; for (const [dx, dy, w, h] of [[-0.009, 0, 0.005, 0.05], [0.009, k % 3 ? 0 : -0.012, 0.005, k % 3 ? 0.05 : 0.026], [0, 0.023, 0.02, 0.006], ...(k % 2 ? [[0, 0, 0.02, 0.006]] : [[0, -0.023, 0.02, 0.006]])]) put('body', 'plain', box(w, h, 0.002, x + dx, 0.812 + dy, backZ(0.82) - 0.0205, 0.0005), 0x8d1414); }
  }
  put('body', 'plain', tube([[0.6, 0.36, TAIL - 0.12], [0.56, 0.35, TAIL - 0.33], [0.3, 0.35, TAIL - 0.385], [0, 0.35, TAIL - 0.39], [-0.3, 0.35, TAIL - 0.385], [-0.56, 0.35, TAIL - 0.33], [-0.6, 0.36, TAIL - 0.12]], 0.022, 8), BLACK);
  if (!far) {
    put('body', 'plain', box(0.4, 0.24, 0.34, 0, 0.32, TAIL - 0.08, 0.05), 0x2c2d2f);
    put('body', 'metal', rod([0.22, 0.24, TAIL - 0.02], [0.24, 0.24, TAIL - 0.37], 0.026, 10), 0x5b5248);
  }

  // ---------------------------------------------------------------- the hood: canvas over three bows, sagging between them, down over the back
  const BOWS = [0.68, 0.18, -0.42, -1.02];
  const sag = (z) => { let i = 0; while (i < BOWS.length - 2 && z < BOWS[i + 1]) i++; const t = Math.min(1, Math.max(0, (BOWS[i] - z) / (BOWS[i] - BOWS[i + 1]))); return Math.sin(Math.PI * t) * 0.016; };
  const roofAt = (z, u) => {
    // u -1..1 across; edge at y 1.55
    const a = Math.PI * (0.5 + u * 0.5), e = 0.5;
    const crown = 1.7 + 0.025 * Math.cos((z + 0.2) * 1.6) - sag(z) * (1 - Math.abs(u));
    const half = 0.606 - (z > 0.4 ? (z - 0.4) * 0.12 : 0);
    const x = half * Math.sign(-Math.cos(a)) * Math.pow(Math.abs(Math.cos(a)), e);
    return V(x, 1.55 + (crown - 1.55) * Math.pow(Math.abs(Math.sin(a)), 0.62), z);
  };
  const across = steps(-1, 1, q(22, 8));
  const roofRows = steps(0.72, -1.0, q(34, 6)).map((z) => across.map((u) => roofAt(z, u)));
  // Round the back and down to the shelf, drawn in a little, creased where it is buttoned
  const back = steps(0, 1, q(14, 3)).slice(1).map((t) => across.map((u) => {
    const top = roofAt(-1.0, u);
    const foot = tubAt(0.88, 0.5 - u * 0.42);
    const bulge = Math.sin(Math.PI * Math.min(1, t * 1.15)) * 0.05;
    const y = top.y + (0.875 - top.y) * Math.pow(t, 1.25);
    const k = Math.pow(t, 0.42);
    const wrinkle = far ? 0 : Math.sin(u * 21 + t * 5) * 0.004 * t;
    return V(top.x + (foot.x - top.x) * t, y, top.z + (foot.z - top.z) * k * (1 - Math.abs(u) * 0.0) - bulge * (1 - Math.abs(u) * 0.8) + wrinkle);
  }));
  put('body', 'plain', sheet([...roofRows, ...back], { flip: false, crease: 0.9 }), CANVAS);
  if (!far) put('body', 'plain', sheet([...roofRows, ...back].map((r) => r.map((p) => V(p.x * 0.975, p.y - 0.022, p.z + (p.z < -1 ? 0.025 : 0)))), { flip: true }), 0x2b2928);
  // The quarters: canvas from the roof's edge down to the tub, behind the passengers' shoulders
  for (const s of [-1, 1]) {
    const rows = steps(0, 1, q(8, 1)).map((t) => steps(0, 1, q(12, 2)).map((k) => {
      const z0 = -0.56 - 0.2 * Math.pow(t, 0.7) * (1 - t * 0.35), z = z0 + (-1.02 - z0) * k;
      const y = 1.555 + (0.875 - 1.555) * t;
      const b = tubAt(0.88, s > 0 ? 0 : 1);
      return V(s * (0.606 + (Math.abs(b.x) - 0.606) * t + (far ? 0 : Math.sin(k * 9 + t * 4) * 0.004)), y, z - (k === 1 ? 0.0 : 0));
    }));
    put('body', 'plain', sheet(rows, { flip: s > 0, crease: 0.9 }), CANVAS);
    if (!far) put('body', 'plain', sheet(rows.map((r) => r.map((p) => V(p.x - s * 0.012, p.y, p.z))), { flip: s < 0 }), 0x2b2928);
    // The hem along the roof, and its trim over the windscreen
    put('body', 'plain', tube(steps(0.72, -0.56, 6).map((z) => [s * (roofAt(z, 1).x + 0.002), 1.55, z]), 0.014, 5), 0x0f0f10);
    // Posts: at the driver's back and where the hood comes down
    put('body', 'plain', rod([s * 0.575, 0.36, -0.12], [s * 0.575, 1.56, -0.12], 0.016, 8), BLACK);
    put('body', 'plain', tube([[s * 0.61, 0.86, SIDE - 0.02], [s * 0.6, 1.1, -0.52], [s * 0.595, 1.55, -0.56]], 0.014, 6), BLACK);
    // The bar across the way in, on the side the traffic passes
    if (s > 0) for (const y of [0.6, 0.86]) put('body', 'plain', tube([[0.59, y, DOOR - 0.06], [0.6, y - 0.015, 0.2], [0.59, y, -0.12]], 0.012, 6), BLACK);
  }
  put('body', 'plain', tube(across.filter((_, i) => i % 2 === 0).map((u) => { const p = roofAt(0.72, u); return [p.x, p.y, p.z]; }), 0.014, 5), 0x0f0f10);
  // A clear window sewn into the back
  const rows = q([3, 4, 5, 6, 7], [0, 1]).map((r) => across.map((u, c) => [u, c]).filter(([u]) => Math.abs(u) < 0.62).map(([, c]) => back[r][c].clone().add(V(0, 0, -0.007))));
  put('body', far ? 'plain' : 'glass', sheet(rows, { flip: false }), 0x39403f);
  if (!far) { const first = rows[0], last = rows[rows.length - 1]; const loop = [...first, ...rows.slice(1, -1).map((r) => r[r.length - 1]), ...[...last].reverse(), ...rows.slice(1, -1).reverse().map((r) => r[0])].map((p) => [p.x, p.y, p.z - 0.002]); put('body', 'plain', tube(loop, 0.007, 4, true), 0x0f0f10); }

  // ---------------------------------------------------------------- seats: vinyl over foam, the passengers' bench in pleats
  const bench = (w, h, d, x, y, z, turn, pleats) => { for (let i = 0; i < q(pleats, 1); i++) { const k = q(pleats, 1), one = w / k; put('body', 'plain', box(one - q(0.004, 0), h, d, x - w / 2 + one * (i + 0.5), y, z, 0.03, turn), VINYL); } };
  bench(1.06, 0.13, 0.5, 0, 0.6, -0.68, [0.06, 0, 0], 7);
  bench(1.04, 0.5, 0.1, 0, 0.9, -0.98, [-0.16, 0, 0], 7);
  put('body', 'plain', box(1.06, 0.22, 0.46, 0, 0.44, -0.7, 0.02), 0x1c1c1d);
  put('body', 'plain', box(0.5, 0.11, 0.36, 0, 0.62, 0.22, 0.04, [0.04, 0, 0]), VINYL);
  put('body', 'plain', box(0.46, 0.26, 0.3, 0, 0.46, 0.2, 0.02), 0x1c1c1d);
  put('body', 'plain', box(0.46, 0.2, 0.055, 0, 0.9, 0.02, 0.026, [-0.12, 0, 0]), VINYL);
  put('body', 'plain', tube([[0.57, 0.98, -0.12], [0.3, 1.0, -0.1], [-0.3, 1.0, -0.1], [-0.57, 0.98, -0.12]], 0.013, 6), STEEL);
  if (!far) for (const s of [-1, 1]) put('body', 'plain', rod([s * 0.2, 0.5, 0.06], [s * 0.2, 0.98, 0.0], 0.012), BLACK);

  // ---------------------------------------------------------------- the front wheel's mudguard and fork
  const F = { x: 0, y: WR, z: 1.0 };
  const guard = steps(-0.35, Math.PI * 0.86, q(16, 5));
  const profile = [[-0.075, -0.03], [-0.07, 0], [-0.045, 0.014], [0, 0.02], [0.045, 0.014], [0.07, 0], [0.075, -0.03]];
  put('body', 'plain', sheet(guard.map((a) => profile.map(([x, r]) => V(x, F.y + 0.015 + Math.sin(a) * (0.245 + r), F.z + Math.cos(a) * (0.245 + r)))), { flip: true, crease: 1 }), BLACK);
  for (const s of [-1, 1]) put('body', 'plain', tube([[s * 0.085, F.y, F.z], [s * 0.09, 0.36, F.z - 0.1], [s * 0.05, 0.52, F.z - 0.19]], 0.018, 6), 0x3a3b3d);

  // ---------------------------------------------------------------- wheels
  const wheel = (node, at) => {
    const n = q(28, 10), R = WR, w = 0.052;
    const T = [[R * 0.6, -w * 0.72], [R * 0.72, -w * 0.98], [R * 0.9, -w], [R * 0.975, -w * 0.78], [R, -w * 0.4], [R, w * 0.4], [R * 0.975, w * 0.78], [R * 0.9, w], [R * 0.72, w * 0.98], [R * 0.6, w * 0.72]].map(([r, x]) => new THREE.Vector2(r, x));
    const spin = (g) => g.rotateZ(-Math.PI / 2).translate(at.x, at.y, at.z);
    put(node, 'plain', spin(new THREE.LatheGeometry(far ? [T[0], T[2], T[4], T[5], T[7], T[9]] : T, n)), RUBBER);
    if (!far) for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU; for (const s of [-1, 1]) put(node, 'plain', new THREE.BoxGeometry(w * 0.5, 0.005, 0.012).rotateY(s * 0.5).translate(s * w * 0.52, R - 0.0005, 0).rotateX(a + s * 0.05).translate(at.x, at.y, at.z), 0x0b0b0c); }
    const rim = [[0.001, 0.028], [R * 0.16, 0.028], [R * 0.2, 0.012], [R * 0.36, 0.004], [R * 0.44, 0.018], [R * 0.54, 0.018], [R * 0.6, w * 0.74]];
    for (const s of [-1, 1]) {
      put(node, far ? 'plain' : 'metal', spin(new THREE.LatheGeometry((far ? [rim[0], rim[3], rim[6]] : rim).map(([r, x]) => new THREE.Vector2(r, x * s)), n)), 0xa9adb0);
      if (!far) for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; put(node, 'plain', new THREE.CircleGeometry(0.0125, 8).rotateY((s * Math.PI) / 2).translate(s * 0.0165, R * 0.49, 0).rotateX(a).translate(at.x, at.y, at.z), 0x050505); }
      if (!far) for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.4; put(node, 'metal', new THREE.CylinderGeometry(0.008, 0.008, 0.02, 6).rotateZ(Math.PI / 2).translate(s * 0.03, R * 0.27, 0).rotateX(a).translate(at.x, at.y, at.z), 0x8a8d90); }
    }
  };
  wheel('wheel_rr', { ...HUB, x: -HUB.x });
  wheel('wheel_rl', HUB);
  wheel('wheel_f', F);
  return parts;
}

/** How much sky each vertex sees, with the ground below it: into its colour */
function shade(parts) {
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
          open += w * (!hit ? 1 : Math.min(1, (hit.distance / 1.1) ** 0.8) * (d.y < 0 ? 0.75 : 0.6));
        }
        k = sum ? open / sum : 1;
        k = 0.32 + 0.68 * Math.min(1, k * 1.12);
        seen.set(key, k);
      }
      // Dust from the road, low down
      const low = Math.max(0, 1 - p.y / 0.5) * 0.35;
      const c = [C.getX(i), C.getY(i), C.getZ(i)];
      const dust = name === 'paint' ? [0.72, 0.6, 0.48] : [0.13, 0.095, 0.062];
      C.setXYZ(i, ...c.map((v, j) => (v + (dust[j] * (name === 'paint' ? v : 1) - v) * low * (name === 'paint' ? 0.8 : 0.5)) * k));
    }
  }
}

async function write(parts, file, far) {
  await MeshoptEncoder.ready; await MeshoptDecoder.ready; await MeshoptSimplifier.ready;
  const doc = new Document();
  const buffer = doc.createBuffer(), scene = doc.createScene();
  const LOOK = { plain: [[1, 1, 1, 1], 0.62, 0.04], paint: [far ? [1, 1, 1, 1] : [0.9, 0.45, 0.01, 1], 0.3, 0.3], glass: [[0.02, 0.025, 0.03, 0.55], 0.06, 0], metal: [[1, 1, 1, 1], 0.3, 0.9], rest: [[1, 1, 1, 1], 0.5, 0.1] };
  const mats = {};
  const material = (name) => (mats[name] ??= doc.createMaterial(name).setBaseColorFactor(LOOK[name][0]).setRoughnessFactor(LOOK[name][1]).setMetallicFactor(LOOK[name][2]).setDoubleSided(true).setAlphaMode(name === 'glass' ? 'BLEND' : 'OPAQUE'));
  let triangles = 0;
  const node = (name, groups) => {
    const mesh = doc.createMesh(name);
    for (const [m, list] of groups) {
      // The big sheets are made of fewer pieces than they were shaped with; what is small keeps every edge
      const small = (g) => (g.computeBoundingSphere(), g.boundingSphere.radius < 0.13);
      const lighter = (g) => {
        const t = new Document(), b = t.createBuffer(), acc = (type, a) => t.createAccessor().setType(type).setArray(a).setBuffer(b);
        const prim = t.createPrimitive().setIndices(acc('SCALAR', new Uint32Array(g.index.array)));
        for (const [k, n] of [['POSITION', 'position'], ['NORMAL', 'normal'], ['COLOR_0', 'color']]) prim.setAttribute(k, acc('VEC3', g.attributes[n].array));
        simplifyPrimitive(prim, { simplifier: MeshoptSimplifier, ratio: 0.3, error: 0.0012, lockBorder: false });
        compactPrimitive(prim);
        const o = new THREE.BufferGeometry();
        for (const [k, n] of [['POSITION', 'position'], ['NORMAL', 'normal'], ['COLOR_0', 'color']]) o.setAttribute(n, new THREE.BufferAttribute(prim.getAttribute(k).getArray(), 3));
        o.setIndex(new THREE.BufferAttribute(prim.getIndices().getArray(), 1));
        return o.toNonIndexed();
      };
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

const [, , near = 'keke.glb', away = 'keke.far.glb'] = process.argv;
for (const [file, far] of [[near, false], [away, true]]) {
  const parts = make(far);
  shade(parts);
  await write(parts, file, far);
}
