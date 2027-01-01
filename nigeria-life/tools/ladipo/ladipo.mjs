// ladipo.mjs outdir : what Ladipo auto spare parts market is made of, shaped and shaded with ../kit.mjs: lockup shops of
// block and zinc, each crammed with its own trade, and what stands about in the lanes (stripped cars, an engine hoist,
// heaps of tyres). A shop is 6 m wide, its front at z 0 facing +z, its back at z -6. ladipo.glb has each thing as a part of
// its own; ladipo.far.glb has the same parts plainer, for from down the lane.
// node ladipo.mjs ../../public/models/ladipo
import { THREE, TAU, V, maker, shade, write } from '../kit.mjs';

const RUBBER = 0x17171a, IRON = 0x57554f, ALLOY = 0x8d8f8c, OILY = 0x2b2825, RUST = 0x6e3d25, ZINC = 0x9a9a90, WOOD = 0x6f5233, BLACK = 0x1b1b1d;
let seed = 1;
const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const pick = (a) => a[Math.floor(rand() * a.length)];
const span = (a, b) => a + (b - a) * rand();
const mix = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), t).getHex();
const both = (fn) => [-1, 1].forEach(fn);

/** The far ones leave out what is smaller than this, and every rounding */
let FAR = 0;
function bench(node) {
  const m = maker(FAR > 0), { put: lay, box: round, rod, tube, sheet } = m;
  // (rounded only where the rounding is there to be seen)
  const box = (w, h, d, x, y, z, r = 0, turn = [0, 0, 0]) => (r >= 0.04 && !FAR ? round(w, h, d, x, y, z, 0.02, turn) : new THREE.BoxGeometry(w, h, d).applyMatrix4(new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), V(1, 1, 1))));
  const put = (g, colour, t) => { if (FAR) { g.computeBoundingSphere(); if (g.boundingSphere.radius < FAR) return; } lay(node, 'plain', g, colour, t); };
  const at = (x, y, z, rx = 0, ry = 0, rz = 0, s = 1) => new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V(s, s, s));
  const cyl = (r, h, n = 10, r2 = r) => new THREE.CylinderGeometry(r2, r, h, FAR ? Math.min(6, n) : n);
  const it = { m, put, box, rod, tube, sheet, at, cyl };
  /** A tyre lying flat (or turned by `rx`), its tread ribbed by the light on its shoulders */
  it.tyre = (x, y, z, r = 0.33, rx = 0, ry = 0, rim = 0, under = false) => {
    const w = r * 0.62;
    const prof = FAR ? [[r * 0.6, -w / 2], [r, -w / 2], [r, w / 2], [r * 0.6, w / 2]] : under ? [[r * 0.84, -w / 2], [r, -w * 0.28], [r, w * 0.28], [r * 0.84, w / 2]] : [[r * 0.6, -w * 0.34], [r * 0.8, -w / 2], [r, -w * 0.3], [r, w * 0.3], [r * 0.8, w / 2], [r * 0.6, w * 0.34]];
    const t = at(x, y, z, rx, ry, 0);
    put(new THREE.LatheGeometry(prof.map(([a, b]) => new THREE.Vector2(a, b)), FAR ? 7 : under ? 9 : 11), mix(RUBBER, 0x3a352e, rand() * 0.5), t);
    if (rim) { put(cyl(r * 0.6, w * 0.5, 12), rim, t); if (!FAR) put(cyl(r * 0.16, w * 0.62, 8), 0x55575a, t); }
  };
  it.tyres = (x, z, n, r = 0.33) => {
    if (FAR || z < -0.5) { if (!FAR) it.tyre(x, (n - 0.5) * r * 0.62, z, r, 0, 0, 0, false); put(cyl(r * 0.97, (n - 1) * r * 0.62, 9), 0x1d1c1e, at(x, ((n - 1) * r * 0.62) / 2, z)); if (!FAR) return; put(cyl(r, n * r * 0.62, 7), RUBBER, at(x, (n * r * 0.62) / 2, z)); return; }
    for (let i = 0; i < n; i++) it.tyre(x + span(-0.03, 0.03), r * 0.31 + i * r * 0.62, z + span(-0.03, 0.03), r, 0, 0, 0, i < n - 1); };
  /** An engine out of a car: block, sump, head, cam cover, manifold, pulleys, hoses; on a tyre or the ground */
  it.engine = (x, y, z, yaw = 0, s = 1, back = false) => {
    const p = (g, c, dx, dy, dz, rx = 0, ry = 0, rz = 0) => put(g, c, at(x, y, z, 0, yaw, 0, s).multiply(at(dx, dy, dz, rx, ry, rz)));
    if (FAR) { put(box(0.42, 0.62, 0.66, 0, 0.36, 0), 0x55524b, at(x, y, z, 0, yaw, 0, s)); return; }
    const B = (w, h, d, r = 0.02) => box(w, h, d, 0, 0, 0, r);
    const body = pick([IRON, 0x6b6a64, 0x4a4742, 0x7d7f7c]);
    p(B(0.36, 0.3, 0.52, 0.03), body, 0, 0.34, 0);
    p(B(0.3, 0.14, 0.5, 0.05), OILY, 0, 0.13, 0);
    p(B(0.3, 0.12, 0.54, 0.02), ALLOY, 0, 0.55, 0);
    p(B(0.24, 0.09, 0.5, 0.04), pick([0x23262b, 0x8b1d1d, 0x6f7376, 0x1e3a5f]), 0, 0.65, 0);
    p(cyl(0.24, 0.2, 9, 0.15), ALLOY, 0, 0.34, -0.36, Math.PI / 2);
    if (back) return; p(cyl(0.09, 0.05, 10), BLACK, 0.02, 0.24, 0.29, Math.PI / 2); p(cyl(0.06, 0.05, 8), 0x9b9d9f, -0.1, 0.46, 0.29, Math.PI / 2); p(cyl(0.075, 0.15, 8), ALLOY, 0.2, 0.4, 0.2, Math.PI / 2);
    for (let i = 0; i < 4; i++) p(rod([0.15, 0.52, -0.18 + i * 0.12], [0.33, 0.36, -0.06 + i * 0.05], 0.028, 5), RUST, 0, 0, 0);
    p(tube([[-0.16, 0.6, 0.2], [-0.3, 0.7, 0.05], [-0.24, 0.62, -0.25]], 0.024, 5), BLACK, 0, 0, 0);
  };
  it.gearbox = (x, y, z, yaw = 0, tip = 0) => {
    const t = at(x, y, z, tip, yaw, 0);
    put(cyl(0.24, 0.16, 10, 0.17).rotateX(Math.PI / 2).translate(0, 0.24, 0.3), ALLOY, t); put(box(0.28, 0.3, 0.44, 0, 0.22, 0.02, 0.05), mix(ALLOY, OILY, rand() * 0.6), t);
    put(cyl(0.1, 0.34, 8, 0.07).rotateX(-Math.PI / 2).translate(0, 0.2, -0.34), ALLOY, t); put(box(0.3, 0.06, 0.36, 0, 0.06, 0.02), OILY, t);
  };
  /** A car's outer skin as it comes off: a door with its window hole, a bonnet, a bumper */
  it.door = (x, y, z, colour, lean = -0.2, yaw = 0) => {
    const t = at(x, y, z, lean, yaw, 0);
    const skin = (a) => (v) => Math.sin(a * Math.PI) * 0.05 * (1 - v * 0.3);
    const rows = [0, 0.3, 0.6, 1].map((k) => [-0.5, -0.17, 0.17, 0.5].map((u) => V(u * (k > 0.9 ? 1.04 : 1.1), k * 0.68, skin(k)(0) + 0.02)));
    put(sheet(rows), colour, t); put(box(1.06, 0.66, 0.05, 0, 0.34, -0.01, 0.01), mix(colour, 0x24211d, 0.72), t);
    put(tube([[-0.5, 0.68, 0], [-0.38, 1.02, -0.03], [-0.1, 1.1, -0.04], [0.5, 1.1, -0.04], [0.54, 0.68, 0]], 0.03, 5), BLACK, t); put(box(0.16, 0.035, 0.03, -0.34, 0.56, 0.075), 0x1c1d1f, t); put(box(1.02, 0.035, 0.02, 0, 0.24, 0.07), 0x1c1d1f, t);
    // its window, wound up, and the pillar down the back of it
    put(sheet([[V(-0.47, 0.67, 0), V(0.52, 0.67, 0)], [V(-0.37, 1.01, -0.03), V(0.51, 1.08, -0.04)]]), 0x39444a, t); put(box(0.06, 0.42, 0.03, 0.5, 0.88, -0.02), BLACK, t); put(box(0.17, 0.12, 0.1, -0.42, 0.74, 0.1), 0x202225, t);
  };
  it.bonnet = (x, y, z, colour, lean = -0.18, yaw = 0) => put(sheet([0, 0.35, 0.7, 1].map((k) => [-1, -0.5, 0, 0.5, 1].map((u) => V(u * (0.72 - k * 0.06), k * 1.05, 0.07 * (1 - u * u) + 0.02 * Math.sin(k * 3))))), colour, at(x, y, z, lean, yaw, 0));
  it.bumper = (x, y, z, colour, t = [0, 0, 0]) => {
    const row = (dy, out) => [-1, -0.9, -0.6, 0, 0.6, 0.9, 1].map((u) => V(u * 0.84, dy, out - 0.34 * Math.abs(u) ** 5));
    const M = at(x, y, z, ...t);
    put(sheet([row(0, 0.02), row(0.14, 0.1), row(0.3, 0.1), row(0.42, 0.0)]), colour, M); if (!FAR) put(box(0.8, 0.09, 0.04, 0, 0.13, 0.09, 0.01), BLACK, M);
  };
  it.lamp = (x, y, z, yaw = 0, red = false) => { const t = at(x, y, z, 0.05, yaw, 0); put(box(0.42, 0.22, 0.16, 0, 0, 0, FAR ? 0 : 0.06 * (z > 0)), red ? 0x8e1414 : 0xc9d2d6, t); put(box(0.44, 0.24, 0.1, 0, 0, -0.07, 0.03), BLACK, t); if (!FAR && !red) put(new THREE.SphereGeometry(0.075, 6, 4).scale(1, 1, 0.5).translate(-0.08, 0, 0.07), 0xf2f5f6, t); };
  it.shelf = (x, z, w, rows, fill, d = 0.5) => {
    for (let r = 0; r < rows; r++) { const y = 0.25 + r * (2.3 / rows); put(box(w, 0.04, d, x, y, z, 0.004), WOOD); if (FAR) put(box(w * 0.92, 0.26, d * 0.7, x, y + 0.15, z), [0x6b6257, 0x55504a, 0x7a6a50, 0x4f5358, 0x6a5040][r % 5]); else fill(y + 0.02, r); }
    for (const e of [-1, 1]) for (const f of [-1, 1]) put(rod([x + e * w / 2, 0, z + f * d / 2], [x + e * w / 2, 2.55, z + f * d / 2], 0.022, 4), 0x4b4f55);
  };
  return it;
}

/** The lockup itself: block walls with the plaster gone at the foot, a zinc roof run out over the front on bent poles, iron doors folded back */
function lockup(k, { wall, door, n, tarp }) {
  const { put, box, rod, at, sheet } = k;
  const grime = mix(wall, 0x5a4b3a, 0.55);
  for (const s of [-1, 1]) { put(box(0.15, 2.5, 6, s * 2.925, 1.85, -3, 0.01), wall); put(box(0.165, 0.62, 6, s * 2.925, 0.31, -3, 0.01), grime); put(box(0.28, 3.1, 0.24, s * 2.88, 1.55, -0.06, 0.02), mix(wall, 0xffffff, 0.12)); }
  put(box(5.9, 2.5, 0.15, 0, 1.85, -5.92, 0.01), mix(wall, 0x3b342c, 0.3)); put(box(5.9, 0.62, 0.17, 0, 0.31, -5.92, 0.01), grime);
  put(box(5.8, 0.1, 6, 0, 0.0, -3, 0.01), 0x55504a); put(box(5.7, 0.26, 0.2, 0, 2.98, -0.06, 0.01), mix(wall, 0x6b5a45, 0.35));
  // Roof: waves of zinc, no two sheets the same age, out over the front; what holds it down
  const sheets = 7;
  for (let i = 0; i < sheets; i++) {
    const [x0, w] = [-3.02 + (i * 6.04) / sheets, 6.04 / sheets + 0.05];
    const colour = pick([ZINC, 0x8a8880, 0x8b6f55, 0x7a4a30, 0x9c9486, 0x6e4028, 0xa5a79f]);
    const waves = FAR ? 1 : 5, out = span(1.45, 1.72), lift = span(0, 0.03);
    const rows = [-6.25, -2.6, out].map((z) => Array.from({ length: waves * 2 + 1 }, (_, j) => V(x0 + (w * j) / (waves * 2), 3.44 - (z + 6.2) * 0.065 + lift + (FAR ? 0 : j % 2 ? 0.035 : 0), z)));
    put(sheet(rows, { crease: 1.4, flip: true }), colour);
  }
  for (const z of [-4.4, -1.4, 1.3]) put(rod([-3, 3.36 - (z + 6.2) * 0.065, z], [3, 3.36 - (z + 6.2) * 0.065, z], 0.035, 4), WOOD);
  for (const s of [-1, 1]) put(rod([s * 2.8, 0, 1.25 + span(-0.1, 0.1)], [s * 2.82, 2.86, 1.3], 0.035, 5), pick([RUST, 0x5c5f63]));
  for (let i = 0; i < 4; i++) { const [x, z] = [span(-2.6, 2.6), span(-5.5, 0.9)], y = 3.5 - (z + 6.2) * 0.065; if (rand() < 0.5) k.tyre(x, y + 0.09, z, 0.3); else put(box(0.42, 0.18, 0.2, x, y + 0.08, z, 0.02, [0, span(0, 3), 0]), 0x8d877c); }
  // The iron doors, folded back against the posts
  both((s) => { for (let j = 0; j < 2; j++) { const t = at(s * (2.72 - j * 0.07), 0.05, 0.12 + j * 0.03, 0, s * (-1.25 + j * 0.16), 0); put(box(0.72, 2.7, 0.035, s * -0.36 + s * 0.36, 1.35, 0.36, 0.006, [0, Math.PI / 2, 0]), j ? mix(door, 0x2a2420, 0.25) : door, t); } });
  if (tarp) { const rows = [0, 1, 2, 3].map((i) => [-1, -0.5, 0, 0.5, 1].map((u) => V(u * 2.7, 2.78 - i * 0.16 - (i % 3 ? 0.1 : 0) * (1 - u * u), 1.45 + i * 0.3))); put(sheet(rows), tarp); put(sheet(rows, { flip: true }), mix(tarp, 0x000000, 0.35)); both((s) => put(rod([s * 2.62, 0, 2.28], [s * 2.66, 2.34, 2.32], 0.028, 5), WOOD)); }
  void n;
}

const CAR_PAINTS = [0xb9bcc0, 0x1f2226, 0x7e1717, 0x1d3a6b, 0xe3e1da, 0x3d4a3a, 0x8a8d90, 0x5f1f2e, 0xa98a4b];
const THINGS = {
  engines(k) {
    lockup(k, { wall: 0xb9ae98, door: 0x2f5d50, n: 1 });
    for (let r = 0; r < 3; r++) for (let i = 0; i < 6; i++) { const x = -2.35 + i * 0.92 + span(-0.06, 0.06), z = 0.62 - r * 1.05 + span(-0.06, 0.06); if (r === 0 && (i === 2 || i === 3)) continue; k.engine(x, 0.06, z, span(-0.25, 0.25) + (rand() < 0.5 ? Math.PI : 0), span(0.95, 1.12), r > 0); }
    for (let i = 0; i < 6; i++) k.engine(-2.3 + i * 0.9, 1.02, -3.4, span(-0.2, 0.2), 1, true); k.put(k.box(5.5, 0.08, 0.8, 0, 0.98, -3.4, 0.01), WOOD); k.put(k.box(5.5, 0.9, 0.6, 0, 0.5, -3.5, 0.01), 0x2c2723);
  },
  gearboxes(k) {
    lockup(k, { wall: 0x8fa3a0, door: 0x7a2e22, n: 2, tarp: 0x2c5f8f });
    for (let r = 0; r < 3; r++) for (let i = 0; i < 9; i++) { if (r === 0 && i > 3 && i < 6) continue; k.gearbox(-2.5 + i * 0.62, r === 2 ? 0.42 : 0.03, 0.7 - r * 0.72, span(-0.4, 0.4), rand() < 0.2 ? -1.2 : 0); }
    k.put(k.box(5.6, 0.4, 0.8, 0, 0.2, -0.75, 0.02), 0x3a332b);
    k.shelf(0, -4.2, 5.2, 4, (y) => { for (let i = 0; i < 10; i++) k.put(k.cyl(span(0.12, 0.2), 0.16, 9).rotateX(i % 2 ? 1.57 : 0).translate(-2.3 + i * 0.5, y + 0.14, -4.1), pick([ALLOY, IRON, RUST, 0x9da0a2])); });
  },
  tyres(k) {
    lockup(k, { wall: 0xc8b98f, door: 0x2b3a67, n: 3 });
    for (const [x, z, n] of [[-2.45, 0.75, 8], [-1.7, 0.82, 7], [-2.1, 0.08, 9], [2.45, 0.75, 7], [1.72, 0.85, 8], [2.1, 0.08, 9], [-2.4, -0.8, 9], [2.4, -0.8, 9], [-2.4, -1.7, 10], [2.4, -1.7, 10]]) k.tyres(x, z, n, span(0.31, 0.35));
    for (let row = 0; row < 3; row++) for (let i = 0; i < 9; i++) k.tyre(-2.5 + i * 0.62, 0.45 + row * 0.72, -3.6, 0.33, Math.PI / 2, 0.55, row === 1 ? pick([0xb7bcc0, 0x85898c, 0x2a2b2d]) : 0);
    for (let i = 0; i < 5; i++) k.tyre(-1.4 + i * 0.7, 2.62, 1.36, 0.31, Math.PI / 2, span(-0.2, 0.2), i % 2 ? 0xb7bcc0 : 0);
  },
  panels(k) {
    lockup(k, { wall: 0xa9a49a, door: 0x4a4f58, n: 4, tarp: 0x8a8f95 });
    for (let i = 0; i < 7; i++) k.door(-2.3 + (i % 2) * 0.5, 0.06, 1.0 - i * 0.2, pick(CAR_PAINTS), -0.24, 0.1);
    for (let i = 0; i < 6; i++) k.bonnet(2.05 - (i % 2) * 0.12, 0.08, 1.0 - i * 0.17, pick(CAR_PAINTS), -0.26, -0.12);
    for (let i = 0; i < 5; i++) k.bumper(-0.05 + span(-0.1, 0.1), 0.2 + i * 0.44, -2.0, pick(CAR_PAINTS)); for (let i = 0; i < 3; i++) k.bumper(-1.95 + i * 1.95, 2.3, 1.3, pick(CAR_PAINTS), [0.1, 0, span(-0.06, 0.06)]);
    for (let i = 0; i < 4; i++) k.door(-2.2 + i * 1.4, 0.1, -4.6, pick(CAR_PAINTS), -0.18); for (let i = 0; i < 4; i++) k.door(-2.2 + i * 1.4, 1.35, -5.0, pick(CAR_PAINTS), -0.1);
  },
  lamps(k) {
    lockup(k, { wall: 0xd2cbb8, door: 0x8a6a1c, n: 5 });
    both((s) => { for (let r = 0; r < 5; r++) for (let i = 0; i < 4; i++) k.lamp(s * (1.35 + i * 0.44), 0.7 + r * 0.42, -0.5 - (i % 2) * 0.06, span(-0.15, 0.15), (r + i + (s > 0 ? 1 : 0)) % 3 === 0); k.put(k.box(1.9, 2.4, 0.05, s * 2.0, 1.5, -0.66, 0.01), 0x6d5b41); });
    k.put(k.box(2.4, 0.9, 0.62, -1.5, 0.45, 0.55, 0.02), 0x7c6a4f); for (let i = 0; i < 10; i++) k.lamp(-2.5 + (i % 5) * 0.5, 1.02, 0.4 + Math.floor(i / 5) * 0.28, span(-0.3, 0.3), i % 4 === 1);
    for (let i = 0; i < 8; i++) { const x = -2.5 + i * 0.71; k.put(k.rod([x, 2.95, 1.25], [x, 2.55, 1.25], 0.01, 3), BLACK); k.put(k.box(0.24, 0.17, 0.09, x, 2.45, 1.25, 0.04, [0, span(-0.5, 0.5), 0]), pick([0x202225, 0xb9bcc0, 0x7e1717])); }
    k.shelf(0, -4.3, 5.2, 4, (y) => { for (let i = 0; i < 11; i++) k.lamp(-2.4 + i * 0.48, y + 0.14, -4.15, 0, (i * 7) % 5 === 0); });
  },
  exhausts(k) {
    lockup(k, { wall: 0x9c8f86, door: 0x3a3f45, n: 6 });
    for (let i = 0; i < 16; i++) { const x = (i < 8 ? -2.6 : 1.1) + (i % 8) * 0.2, l = span(1.7, 2.3), c = pick([RUST, 0x8b8d8e, 0x6b4a35]); k.put(k.tube([[x, 0.03, 0.95 - (i % 3) * 0.1], [x + 0.04, l * 0.45, 0.6], [x + 0.1, l * 0.7, 0.42], [x, l, 0.1]], 0.032, 6), c); if (i % 2) k.put(k.cyl(0.1, 0.5, 9).scale(1.25, 1, 0.8), mix(c, 0x9a9c9d, 0.4), k.at(x + 0.05, l * 0.5, 0.52, -0.35)); }
    for (let r = 0; r < 4; r++) for (let i = 0; i < 3; i++) { const t = k.at(-1.2 + i * 1.2, 0.35 + r * 0.56, -2.4, -0.1); k.put(k.box(1.05, 0.5, 0.06, 0, 0, 0, 0.005), 0x3d4145, t); k.put(k.box(1.1, 0.06, 0.08, 0, 0.27, 0, 0.01), ALLOY, t); k.put(k.box(1.1, 0.06, 0.08, 0, -0.27, 0, 0.01), BLACK, t); }
    for (let i = 0; i < 9; i++) k.put(k.tube([[-2.5 + i * 0.6, 2.5, 1.3], [-2.4 + i * 0.6, 2.1, 1.34], [-2.55 + i * 0.6, 1.75, 1.3]], 0.03, 5), pick([BLACK, RUST, 0x303236]));
    for (let i = 0; i < 8; i++) k.put(k.cyl(0.055, 0.55, 8).translate(0, 0.28, 0), pick([0x23262b, 0xc79a1f, 0x8b1d1d]), k.at(-0.7 + i * 0.19, 0.03, 0.8 - (i % 2) * 0.16, -0.1, 0, span(-0.08, 0.08)));
  },
  electrics(k) {
    lockup(k, { wall: 0xc2b9c4, door: 0x1f6f5c, n: 7, tarp: 0x3f7d4a });
    k.put(k.box(3.2, 0.85, 0.6, -1.2, 0.43, 0.45, 0.02), 0x5f6b6e); k.put(k.box(3.3, 0.04, 0.7, -1.2, 0.87, 0.45, 0.005), 0xb8b2a2);
    for (let i = 0; i < 12; i++) { const t = k.at(-2.6 + (i % 6) * 0.5, 0.9, 0.3 + Math.floor(i / 6) * 0.28); k.put(k.box(0.28, 0.2, 0.18, 0, 0.1, 0, 0.015), pick([0x1d1f22, 0x20418a, 0xb9bcc0, 0xa51f1f]), t); both((s) => k.put(k.cyl(0.018, 0.05, 6).translate(s * 0.08, 0.22, 0), 0x9ea1a3, t)); }
    k.shelf(0, -3.2, 5.3, 5, (y) => { for (let i = 0; i < 12; i++) k.put(k.box(span(0.2, 0.36), span(0.16, 0.34), 0.32, -2.45 + i * 0.44, y + 0.15, -3.15, 0.008), pick([0xc9a640, 0x2b4f8a, 0xb23a2c, 0xe2ddcf, 0x2f6b46, 0x8a6a45])); });
    for (let i = 0; i < 7; i++) { const x = 0.9 + i * 0.28; k.put(k.tube([[x, 2.85, 1.2], [x - 0.07, 2.2, 1.22], [x + 0.02, 1.8, 1.2], [x + 0.09, 2.2, 1.22], [x + 0.02, 2.85, 1.2]], 0.014, 4), pick([0xa51f1f, BLACK, 0xc79a1f, 0x20418a])); }
    for (let i = 0; i < 6; i++) k.put(k.box(0.34, 0.28, 0.24, 1.0 + (i % 3) * 0.45, 0.14 + Math.floor(i / 3) * 0.29, 0.55, 0.02), pick([0x2a2c2f, 0x3b3f44, 0x20418a]));
  },
  oils(k) {
    lockup(k, { wall: 0xb7a07a, door: 0x9c3b1d, n: 8 });
    for (const [x, z, c] of [[-2.35, 0.6, 0x1f4f8a], [-1.7, 0.66, 0xa51f1f], [-2.05, 0.02, 0x2f6b46], [2.35, 0.5, 0x1f4f8a]]) { k.put(k.cyl(0.29, 0.88, 14).translate(0, 0.44, 0), c, k.at(x, 0.02, z)); if (!FAR) for (const y of [0.3, 0.59]) k.put(new THREE.TorusGeometry(0.292, 0.014, 4, 14).rotateX(1.57), mix(c, 0xffffff, 0.15), k.at(x, y, z)); k.put(k.cyl(0.27, 0.02, 12), mix(c, 0x000000, 0.4), k.at(x, 0.9, z)); }
    k.put(k.box(2.3, 0.95, 0.6, 0.45, 0.48, 0.4, 0.02), 0x6c5237);
    for (let r = 0; r < 2; r++) for (let i = 0; i < 9; i++) k.put(k.box(0.17, 0.27, 0.1, 0, 0.135, 0, 0.02), pick([0xc79a1f, 0xa51f1f, 0x23262b, 0x1f6f5c, 0xe2ddcf]), k.at(-0.55 + i * 0.25, 0.96, 0.28 + r * 0.2, 0, span(-0.1, 0.1)));
    k.shelf(0, -2.9, 5.3, 5, (y) => { for (let i = 0; i < 20; i++) k.put(k.box(0.18, 0.3, 0.2, -2.5 + i * 0.263, y + 0.16, -2.85, 0.01), [0xc79a1f, 0xa51f1f, 0x1f4f8a, 0x2f6b46, 0xe2ddcf][Math.floor(i / 4 + y * 2) % 5]); });
    for (let i = 0; i < 5; i++) k.put(k.box(0.42, 0.3, 0.3, 1.95 + (i % 2) * 0.45, 0.15 + Math.floor(i / 2) * 0.31, -0.35, 0.01), 0x9a7448);
  },
  /** A saloon stripped to its shell on blocks: no doors, no glass, no wheels, the engine bay empty */
  shell(k) {
    const c = 0xb4aca0, in_ = 0x231f1c;
    const prof = [[-2.1, 0.5], [-2.15, 0.86], [-1.5, 0.95], [-0.95, 1.36], [0.35, 1.4], [0.98, 0.98], [2.02, 0.82], [2.1, 0.5]];
    both((s) => { k.put(k.sheet(prof.slice(0, 3).map(([z, y]) => [V(s * 0.82, 0.34, z), V(s * 0.84, (0.34 + y) / 2, z), V(s * 0.76, y, z)]), { flip: s < 0 }), c); k.put(k.sheet(prof.slice(5).map(([z, y]) => [V(s * 0.82, 0.34, z), V(s * 0.84, (0.34 + y) / 2, z), V(s * 0.76, y, z)]), { flip: s < 0 }), c);
      k.put(k.box(0.1, 0.14, 2.6, s * 0.78, 0.38, -0.25, 0.03), c); for (const [a, b] of [[[0.98, 0.95], [0.35, 1.38]], [[-0.3, 0.45], [-0.32, 1.38]], [[-1.5, 0.92], [-0.95, 1.35]]]) k.put(k.rod([s * 0.77, a[1], a[0]], [s * 0.6, b[1], b[0]], 0.045, 6), c); });
    k.put(k.sheet([[-0.95, 1.37], [-0.3, 1.44], [0.35, 1.4]].map(([z, y]) => [V(-0.62, y - 0.02, z), V(0, y + 0.03, z), V(0.62, y - 0.02, z)]), { flip: true }), c); k.put(k.sheet([[-2.12, 0.88], [-1.5, 0.97]].map(([z, y]) => [V(-0.76, y, z), V(0, y + 0.03, z), V(0.76, y, z)]), { flip: true }), c);
    k.put(k.box(1.5, 0.06, 3.9, 0, 0.36, 0, 0.01), in_); k.put(k.box(1.4, 0.5, 0.06, 0, 0.66, 0.98, 0.01), in_); k.put(k.box(1.3, 0.12, 0.5, 0, 0.5, -1.0, 0.05), 0x4c463c); k.put(k.box(1.5, 0.1, 0.14, 0, 0.62, 2.0, 0.02), RUST);
    for (const [x, z] of [[-0.6, 1.3], [0.6, 1.3], [-0.6, -1.3], [0.6, -1.3]]) { k.put(k.box(0.42, 0.18, 0.22, x, 0.09, z, 0.01), 0x8f897e); k.put(k.box(0.22, 0.17, 0.42, x, 0.265, z, 0.01), 0x847d72); }
  },
  /** An engine coming out on a chain hoist under its A-frame, tools on an old mat */
  hoist(k) {
    both((s) => { k.put(k.rod([s * 1.25, 0, -0.75], [s * 1.1, 2.6, 0], 0.045, 6), 0x8a6a1c); k.put(k.rod([s * 1.25, 0, 0.75], [s * 1.1, 2.6, 0], 0.045, 6), 0x8a6a1c); k.put(k.rod([s * 1.2, 0.7, -0.55], [s * 1.2, 0.7, 0.55], 0.03, 5), 0x8a6a1c); });
    k.put(k.rod([-1.2, 2.6, 0], [1.2, 2.6, 0], 0.055, 8), 0x8a6a1c); k.put(k.box(0.2, 0.24, 0.16, 0, 2.4, 0, 0.04), 0xa51f1f); for (const e of [-0.02, 0.02]) k.put(k.rod([e, 2.3, 0], [e * 6, 1.62, e * 8], 0.014, 4), 0x77797c);
    k.engine(0, 0.9, 0, 0.3, 1.15); k.put(k.box(1.3, 0.015, 0.9, 0, 0.01, 0.1, 0.002), 0x3a3a34);
    for (let i = 0; i < 6; i++) k.put(k.rod([-0.45 + i * 0.16, 0.03, -0.1], [-0.42 + i * 0.16, 0.03, 0.14 + (i % 3) * 0.05], 0.012, 4), 0xa5a8aa);
  },
  /** Worn tyres thrown in a heap */
  heap(k) {
    for (let i = 0; i < 26; i++) { const a = span(0, TAU), ring = i < 13 ? 1.05 : i < 21 ? 0.62 : 0.2, y = i < 13 ? 0.14 : i < 21 ? 0.42 : 0.7; k.tyre(Math.cos(a) * ring * span(0.7, 1.1), y + span(0, 0.08), Math.sin(a) * ring * span(0.7, 1.1), span(0.29, 0.36), span(-0.5, 0.5), span(0, 3)); }
  },
  /** The front half of a car, as they come off the ship: lamps, grille, wheels and all, tied up in rope */
  halfcut(k) {
    const c = 0xa9adb0, prof = [[0, 0.98], [0.5, 0.95], [1.15, 0.84], [1.35, 0.7], [1.42, 0.36]];
    both((s) => { k.put(k.sheet([[0, 0.98], [0.5, 0.95], [1.15, 0.84], [1.36, 0.66]].map(([z, y]) => [V(s * 0.84, 0.3, z), V(s * 0.87, 0.62, z), V(s * 0.74, y, z)]), { flip: s < 0 }), c); k.tyre(s * 0.78, 0.31, 0.62, 0.31, Math.PI / 2, Math.PI / 2, 0x8b8f92); k.put(k.box(0.34, 0.17, 0.1, s * 0.56, 0.68, 1.33, 0.05), 0xd6dde0); });
    k.put(k.sheet(prof.map(([z, y]) => [-1, -0.5, 0, 0.5, 1].map((u) => V(u * 0.76, y + 0.05 * (1 - u * u), z))), { flip: true }), c); k.put(k.box(0.62, 0.16, 0.06, 0, 0.62, 1.38, 0.02), BLACK); k.put(k.box(1.56, 0.24, 0.14, 0, 0.36, 1.36, 0.05), mix(c, 0x222222, 0.15)); k.put(k.box(1.6, 0.7, 0.08, 0, 0.6, 0, 0.02), 0x1f1c1a);
    k.put(k.box(1.3, 0.2, 0.4, 0, 0.98, -0.1, 0.06), 0x26282b); k.put(k.tube([[-0.8, 0.5, 0.3], [-0.7, 1.02, 0.35], [0, 1.08, 0.35], [0.7, 1.02, 0.35], [0.8, 0.5, 0.3]], 0.012, 4), 0xc9b27a);
  },
  /** The market's gate on the road: lattice legs and a lattice beam for the board to hang on. 9.6 m between the legs, across x */
  gate(k) {
    const P = 0x5b6168;
    both((s) => { for (const [dx, dz] of [[-0.3, -0.3], [0.3, -0.3], [-0.3, 0.3], [0.3, 0.3]]) k.put(k.rod([s * 4.6 + dx, 0, dz], [s * 4.6 + dx, 8.5, dz], 0.05, 6), P);
      for (let i = 0; i < 9; i++) { const [y, e] = [0.3 + i * 0.9, i % 2 ? 1 : -1]; for (const d of [-0.3, 0.3]) { k.put(k.rod([s * 4.6 - 0.3 * e, y, d], [s * 4.6 + 0.3 * e, y + 0.9, d], 0.022, 4), P); k.put(k.rod([s * 4.6 + d, y, -0.3 * e], [s * 4.6 + d, y + 0.9, 0.3 * e], 0.022, 4), P); } }
      k.put(k.box(1.1, 0.5, 1.1, s * 4.6, 0.25, 0, 0.03), 0x9d978b); });
    for (const y of [6.75, 8.5]) for (const d of [-0.3, 0.3]) k.put(k.rod([-4.9, y, d], [4.9, y, d], 0.05, 6), P);
    for (let i = 0; i < 9; i++) { const e = i % 2 ? 1 : -1; for (const d of [-0.3, 0.3]) k.put(k.rod([-4.3 + i, 7.62 - 0.87 * e, d], [-3.3 + i, 7.62 + 0.87 * e, d], 0.022, 4), P); }
  },
};

const [out] = process.argv.slice(2);
for (const [far, file] of [[0, 'ladipo.glb'], [0.4, 'ladipo.far.glb']]) {
  const parts = new Map();
  let n = 0;
  for (const [name, make] of Object.entries(THINGS)) {
    seed = 977 + n++ * 131;
    // (what is all small pieces keeps more of them)
    FAR = far && ['heap', 'halfcut', 'hoist', 'gate'].includes(name) ? 0.27 : far;
    const k = bench(name);
    make(k);
    shade(k.m.parts, { reach: 1.1, dusty: false });
    parts.set(name, k.m.parts.get(name));
    const t = k.m.parts.get(name).get('plain').reduce((s, g) => s + g.attributes.position.count / 3, 0);
    console.log(name, far ? 'far' : 'near', Math.round(t));
  }
  await write(parts, `${out}/${file}`, { ratio: far ? 0.5 : 0.45 });
}
