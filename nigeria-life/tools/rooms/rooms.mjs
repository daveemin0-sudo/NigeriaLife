// rooms.mjs outdir : what stands in the city's rooms, shaped and shaded with ../kit.mjs: a supermarket's shelves, fridge,
// till and trolleys; a buka's tables, glass warmer, cooker and food coolers; seats, desks and cabinets for banks,
// hospitals and police stations; ward beds, curtains and drips; a cell. Each is a part of its own, in metres, the floor
// at y 0, its front to +z; what is steel or glass of it is named `part|metal`, `part|glass`. Nothing here is from elsewhere.
// node rooms.mjs ../../public/models/rooms
import { THREE, TAU, V, maker, shade, write } from '../kit.mjs';

const all = new Map();
let seed = 11;
const rand = (a = 0, b = 1) => ((seed = (seed * 16807) % 2147483647), a + (b - a) * (seed / 2147483647));
const both = (fn) => [-1, 1].forEach(fn);
const WHITE = 0xe9e9e4, GREY = 0x9aa0a6, DARK = 0x23262b, STEEL = 0xc9ced2, WOOD = 0x8a5a34, WOOD2 = 0x6d4426, BLACK = 0x141518;
const at = (x, y, z, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V(1, 1, 1));

function part(name, build, { reach = 0.9 } = {}) {
  const m = maker(false);
  const lay = (mat) => (g, colour = WHITE, t) => m.put(mat === 'plain' ? name : `${name}|${mat}`, 'plain', g, colour, t);
  // (only what is big enough for its rounded edge to be seen has one)
  const box = (w, h, d, x = 0, y = 0, z = 0, r = 0.015, turn = [0, 0, 0]) => (r > 0.007 && Math.max(w, h, d) > 0.12 ? m.box(w, h, d, x, y, z, r, turn) : new THREE.BoxGeometry(w, h, d).applyMatrix4(at(x, y, z, ...turn)));
  const k = { ...m, box, p: lay('plain'), m: lay('metal'), g: lay('glass'), cyl: (r, h, n = 14, r2 = r, open = false) => new THREE.CylinderGeometry(r2, r, h, n, 1, open), ball: (r, a = 12, b = 8) => new THREE.SphereGeometry(r, a, b), lathe: (pts, n = 18) => new THREE.LatheGeometry((pts[0][0] === 0 && pts.at(-1)[1] < pts[0][1] ? [...pts].reverse() : pts).map(([r, y]) => new THREE.Vector2(r, y)), n) };
  /** A box by its middle */
  k.b = (w, h, d, x, y, z, colour = WHITE, r = 0.012, turn) => k.p(box(w, h, d, x, y, z, r, turn), colour);
  k.mb = (w, h, d, x, y, z, colour = STEEL, r = 0.006, turn) => k.m(box(w, h, d, x, y, z, r, turn), colour);
  k.bar = (pts, r = 0.014, colour = STEEL, sides = 7) => k.m(m.tube(pts, r, sides), colour);
  k.post = (a, b, r = 0.014, colour = STEEL, sides = 8) => k.m(m.rod(a, b, r, sides), colour);
  build(k);
  shade(m.parts, { reach, dusty: false });
  for (const [n, mats] of m.parts) all.set(n, mats);
}

// ------------------------------------------------------------------ A supermarket
const shelf = (k, W, D, levels, face, { H = 1.95, back = true } = {}) => {
  const z0 = face * 0.02;
  for (const y of levels) {
    k.b(W - 0.06, 0.03, D - 0.03, 0, y - 0.015, z0 + face * (D / 2), 0xe4e5e2, 0.004);
    // The price rail along its edge, a few tickets in it
    k.b(W - 0.06, 0.045, 0.012, 0, y - 0.02, z0 + face * (D + 0.004), 0xf4f4f0, 0.003);
    for (let i = 0; i < Math.round(W / 0.32); i++) k.b(0.085, 0.036, 0.003, -W / 2 + 0.2 + i * 0.32 + rand(-0.03, 0.03), y - 0.02, z0 + face * (D + 0.012), rand() < 0.22 ? 0xe8c21a : rand() < 0.3 ? 0xd8362a : 0xffffff, 0);
  }
  k.b(W - 0.04, 0.1, D - 0.06, 0, 0.05, z0 + face * (D / 2), 0x3a3f46, 0.004);
  if (back) for (let y = 0.3; y < H - 0.1; y += 0.16) k.b(W - 0.08, 0.006, 0.004, 0, y, z0 + face * 0.012, 0xc6c8c6, 0);
};
part('gondola', (k) => {
  const [W, D] = [4.4, 0.4];
  k.b(W - 0.05, 1.72, 0.03, 0, 0.9, 0, 0xdcddd9, 0.003);
  both((f) => shelf(k, W, D - 0.03, [0.13, 0.5, 0.86, 1.22], f, { H: 1.7 }));
  for (let i = 0; i <= 4; i++) k.b(0.03, 1.76, 0.06, -W / 2 + 0.02 + (i * (W - 0.04)) / 4, 0.88, 0, GREY, 0.004);
  both((s) => { k.b(0.025, 1.62, D * 2 - 0.02, s * (W / 2 - 0.005), 0.84, 0, 0xe4e5e2, 0.006); });
  k.b(W, 0.05, 0.1, 0, 1.78, 0, 0x1d5fae, 0.01);
});
part('wallshelf', (k) => {
  const [W, D] = [4.4, 0.55];
  k.b(W - 0.04, 2.05, 0.03, 0, 1.03, 0, 0xdcddd9, 0.003);
  shelf(k, W, D, [0.13, 0.5, 0.86, 1.22, 1.58], 1, { H: 2 });
  for (let i = 0; i <= 4; i++) k.b(0.03, 2.05, 0.05, -W / 2 + 0.02 + (i * (W - 0.04)) / 4, 1.03, 0.02, GREY, 0.004);
  both((s) => k.b(0.025, 2.0, D, s * (W / 2 - 0.005), 1.02, D / 2, 0xe4e5e2, 0.006));
  k.b(W, 0.34, 0.06, 0, 2.06, D - 0.02, 0x1d5fae, 0.02);
});
part('chiller', (k) => {
  const [W, D, H] = [4.4, 0.72, 2.1];
  k.b(W, H, 0.05, 0, H / 2, 0.02, 0xf2f6f8, 0.01);
  both((s) => k.b(0.06, H, D, s * (W / 2 - 0.03), H / 2, D / 2, 0x2b3036, 0.02));
  k.b(W, 0.3, D, 0, H - 0.15, D / 2, 0x0d5c9c, 0.03); k.b(W, 0.14, D, 0, 0.07, D / 2, 0x2b3036, 0.02);
  for (let i = 0; i < 9; i++) k.b(W - 0.3, 0.008, 0.01, 0, 0.03 + i * 0.012, D + 0.002, 0x0c0d0f, 0);
  for (const y of [0.17, 0.53, 0.89, 1.25]) { k.b(W - 0.14, 0.012, D - 0.16, 0, y - 0.006, D / 2 - 0.02, 0xdfe6ea, 0.002); k.b(W - 0.14, 0.035, 0.008, 0, y - 0.012, D - 0.1, 0xffffff, 0.002); }
  // Five glass doors, each in its frame with a long handle
  const n = 5, w = (W - 0.14) / n;
  for (let i = 0; i < n; i++) {
    const x = -W / 2 + 0.07 + w * (i + 0.5);
    both((s) => k.mb(0.03, H - 0.46, 0.035, x + s * (w / 2 - 0.018), 0.97, D + 0.0, 0x3a4046));
    for (const y of [0.16, 1.78]) k.mb(w - 0.01, 0.035, 0.035, x, y, D, 0x3a4046);
    k.post([x + (i % 2 ? -1 : 1) * (w / 2 - 0.07), 0.7, D + 0.05], [x + (i % 2 ? -1 : 1) * (w / 2 - 0.07), 1.3, D + 0.05], 0.011);
    k.g(new THREE.PlaneGeometry(w - 0.05, H - 0.5).translate(x, 0.97, D + 0.01), 0xffffff);
  }
});
part('till', (k) => {
  // The customer's side is +z: bagging end left, belt right; the cashier stands behind
  const [W, D, H] = [3.4, 0.9, 0.95];
  k.b(W, H - 0.06, D - 0.1, 0, (H - 0.06) / 2, 0, 0x1d5fae, 0.03); k.b(W + 0.02, 0.1, D - 0.06, 0, 0.05, 0, DARK, 0.01);
  for (let i = 1; i < 7; i++) k.b(0.008, H - 0.24, 0.006, -W / 2 + (i * W) / 7, 0.5, D / 2 - 0.05, 0x154a8a, 0);
  k.b(W, 0.02, 0.012, 0, 0.72, D / 2 - 0.045, 0xf2c200, 0);
  k.mb(W + 0.04, 0.05, D, 0, H - 0.025, 0, 0xbfc4c8, 0.012);
  k.b(1.5, 0.016, 0.52, -0.92, H + 0.004, 0.08, 0x1b1c1f, 0.006); // the belt, at the end where the basket is put
  both((s) => k.mb(1.56, 0.03, 0.025, -0.92, H + 0.014, 0.08 + s * 0.28));
  k.b(0.26, 0.02, 0.3, 0.1, H + 0.006, 0.08, 0x0a0b0d, 0.004); k.g(new THREE.PlaneGeometry(0.2, 0.22).rotateX(-Math.PI / 2).translate(0.1, H + 0.02, 0.08), 0xb02020);
  // The screen on its pole, the cash drawer, the card machine, the number lamp
  k.b(0.4, 0.11, 0.38, 0.72, H + 0.055, -0.16, DARK, 0.012); k.post([0.72, H + 0.1, -0.2], [0.72, H + 0.36, -0.22], 0.018, 0x555a60);
  k.b(0.38, 0.27, 0.03, 0.72, H + 0.46, -0.2, BLACK, 0.012, [-0.16, 0, 0]);
  k.b(0.085, 0.03, 0.17, 0.95, H + 0.03, 0.3, 0x30343a, 0.01, [0.3, 0, 0]);
  k.post([W / 2 - 0.1, H, -0.35], [W / 2 - 0.1, 2.05, -0.35], 0.016); k.b(0.24, 0.24, 0.1, W / 2 - 0.1, 2.14, -0.35, 0xf2c200, 0.03);
  // Carrier bags on their rack; sweets and gum before the customer
  k.bar([[1.1, H, 0.28], [1.1, H + 0.3, 0.28], [1.45, H + 0.3, 0.28], [1.45, H, 0.28]], 0.007); for (let i = 0; i < 5; i++) k.b(0.3, 0.26, 0.006, 1.275, H + 0.15, 0.27 - i * 0.012, i % 2 ? 0xf4f4f0 : 0xe9ecef, 0.002);
});
part('sweets', (k) => {
  // A small rack for the end of the till
  k.b(0.7, 1.15, 0.03, 0, 0.6, 0, 0xe4e5e2, 0.006); both((s) => k.b(0.02, 1.15, 0.26, s * 0.34, 0.6, 0.12, 0xe4e5e2, 0.004));
  for (let r = 0; r < 4; r++) { k.b(0.66, 0.02, 0.24, 0, 0.22 + r * 0.26, 0.12, 0xf2f2ee, 0.003, [0.25, 0, 0]); for (let i = 0; i < 6; i++) k.b(0.09, 0.06, 0.18, -0.27 + i * 0.108, 0.27 + r * 0.26, 0.12, [0xd8262a, 0x2f8f3a, 0xf2b705, 0x7c3aed, 0x1d6fc4, 0xe8841c][(i + r * 2) % 6], 0, [0.25, 0, 0]); }
});
const wire = (k, x, y, z, w, h, d, colour, n = 7) => {
  both((s) => { for (let i = 0; i <= n; i++) k.p(k.rod([x - w / 2 + (w * i) / n, y, z + (s * d) / 2], [x - w / 2 + (w * i) / n, y + h, z + (s * d * 1.06) / 2], 0.004, 4), colour); for (let j = 0; j <= 3; j++) k.p(k.rod([x - w / 2, y + (h * j) / 3, z + (s * d) / 2], [x + w / 2, y + (h * j) / 3, z + (s * d) / 2], 0.004, 4), colour); });
  both((s) => { for (let i = 0; i <= 4; i++) k.p(k.rod([x + (s * w) / 2, y, z - d / 2 + (d * i) / 4], [x + (s * w) / 2, y + h, z - d / 2 + (d * i) / 4], 0.004, 4), colour); });
};
part('baskets', (k) => {
  // Hand baskets stacked by the door, the top one's handles up
  for (let i = 0; i < 6; i++) { const y = 0.02 + i * 0.07; both((s) => { k.b(0.48, 0.2, 0.014, 0, y + 0.1, s * 0.16, 0xc62a22, 0.005, [s * 0.1, 0, 0]); k.b(0.014, 0.2, 0.32, s * 0.235, y + 0.1, 0, 0xc62a22, 0.005, [0, 0, -s * 0.1]); }); k.b(0.44, 0.012, 0.29, 0, y + 0.01, 0, 0xa8201a, 0.003); k.b(0.52, 0.025, 0.36, 0, y + 0.2, 0, 0xb8241c, 0.01); }
  both((s) => k.p(k.tube([[-0.2, 0.58, s * 0.02], [-0.16, 0.72, s * 0.05], [0.16, 0.72, s * 0.05], [0.2, 0.58, s * 0.02]], 0.01, 6), 0x2a2c30));
});
part('basket', (k) => {
  const c = 0xc62a22, [w, d, h] = [0.46, 0.31, 0.2];
  k.b(w, 0.014, d, 0, 0.01, 0, 0xa8201a, 0.003);
  both((s) => { for (let i = 0; i < 3; i++) { k.b(w + 0.01 + i * 0.012, 0.03, 0.01, 0, 0.04 + i * 0.055, s * (d / 2 + i * 0.006), c, 0.003); k.b(0.01, 0.03, d + i * 0.012, s * (w / 2 + i * 0.006), 0.04 + i * 0.055, 0, c, 0.003); } for (let i = 0; i < 7; i++) k.b(0.014, h, 0.008, -w / 2 + 0.01 + (i * (w - 0.02)) / 6, h / 2, s * (d / 2 + 0.005), c, 0.002); });
  both((s) => { k.b(w + 0.05, 0.022, 0.02, 0, h, s * (d / 2 + 0.018), c, 0.003); k.b(0.02, 0.022, d + 0.05, s * (w / 2 + 0.02), h, 0, c, 0.003); });
  both((s) => k.p(k.tube([[-w / 2, h, s * 0.02], [-0.16, h + 0.15, s * 0.03], [0.16, h + 0.15, s * 0.03], [w / 2, h, s * 0.02]], 0.009, 6), 0x2a2c30));
});
part('bag', (k) => {
  // A full carrier bag, its sides pushed out by what is in it
  const ring = (y, x, z, n = 0) => Array.from({ length: 17 }, (_, i) => { const a = (i / 16) * TAU, e = 0.55; const p = (v) => Math.sign(v) * Math.abs(v) ** e; return V(p(Math.cos(a)) * x * (1 + Math.sin(i * 2.3) * n), y + Math.sin(i * 3.1) * n * 0.05, p(Math.sin(a)) * z * (1 + Math.cos(i * 1.7) * n)); });
  k.p(k.sheet([ring(0, 0.14, 0.07), ring(0.05, 0.17, 0.095, 0.03), ring(0.2, 0.178, 0.1, 0.05), ring(0.33, 0.165, 0.07, 0.05), ring(0.4, 0.155, 0.02, 0.03)], { flip: true, crease: 1 }), 0xf3f5f4);
  both((s) => k.p(k.sheet([[-0.1, 0.38], [-0.085, 0.5], [0, 0.55], [0.085, 0.5], [0.1, 0.38]].map(([x, y]) => [-0.018, 0.018].map((e) => V(x + e * (1 - Math.abs(x) * 4), y, s * 0.018))), { crease: 1 }), 0xf3f5f4));
  both((s) => { k.b(0.2, 0.07, 0.003, 0, 0.2, s * 0.103, 0x1d5fae, 0); k.b(0.14, 0.014, 0.003, 0, 0.145, s * 0.103, 0xc62a22, 0); });
});
part('island', (k) => {
  k.b(1.66, 0.05, 1.06, 0, 0.6, 0, 0xf1f1ec, 0.012); both((s) => { k.b(1.6, 0.56, 0.02, 0, 0.3, s * 0.5, 0xc4241c, 0.003); k.b(0.02, 0.56, 1.0, s * 0.8, 0.3, 0, 0xc4241c, 0.003); k.b(1.6, 0.05, 0.024, 0, 0.52, s * 0.5, 0xf2c200, 0); });
  k.post([0.72, 0.6, -0.42], [0.72, 1.95, -0.42], 0.016);
});
part('waterpacks', (k) => {
  // Shrink-wrapped dozens of water on a pallet: the bottles' shoulders and blue caps through the film
  for (let i = 0; i < 5; i++) k.b(1.2, 0.022, 0.15, 0, 0.13, -0.42 + i * 0.21, 0xa87c4c, 0.004); for (const x of [-0.5, 0, 0.5]) k.b(0.09, 0.1, 1.0, x, 0.06, 0, 0x946a3e, 0.004);
  for (let l = 0; l < 3; l++) for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
    const [x, y, z] = [(i - 0.5) * 0.59 + rand(-0.01, 0.01), 0.15 + l * 0.29, (j - 0.5) * 0.49 + rand(-0.01, 0.01)];
    k.b(0.56, 0.19, 0.45, x, y + 0.1, z, 0xb9dcec, 0.03); k.b(0.566, 0.075, 0.456, x, y + 0.1, z, 0x2a7fc6, 0);
    if (l === 2 || i || j) for (let a = 0; a < 6; a++) for (let b = 0; b < 4; b++) if (l === 2 || (i && a === 5) || (j && b === 3)) { k.p(k.cyl(0.036, 0.05, 5, 0.014, true), 0xcfe8f4, at(x - 0.235 + a * 0.094, y + 0.215, z - 0.17 + b * 0.113)); k.p(k.cyl(0.015, 0.03, 4), 0x1d6fc4, at(x - 0.235 + a * 0.094, y + 0.255, z - 0.17 + b * 0.113)); }
  }
});
part('trolley', (k) => {
  const c = 0xb9bec3;
  both((s) => { k.m(k.tube([[s * 0.24, 0.1, 0.42], [s * 0.26, 0.2, -0.3], [s * 0.26, 0.55, -0.38], [s * 0.27, 1.0, -0.46]], 0.012, 6), c); for (const z of [0.42, -0.3]) { k.p(k.cyl(0.06, 0.03, 12), 0x2a2c30, at(s * 0.24, 0.06, z, 0, 0, Math.PI / 2)); } });
  const rows = (y, a, b, w) => k.m(k.tube([[-w, y, a], [-w, y, b], [w, y, b], [w, y, a]], 0.007, 5), c);
  for (let i = 0; i < 6; i++) rows(0.5 + i * 0.09, -0.42, 0.42 + i * 0.02, 0.2 + i * 0.014);
  both((s) => { for (let i = 0; i < 8; i++) k.m(k.rod([s * 0.2, 0.5, -0.4 + i * 0.115], [s * 0.27, 0.95, -0.42 + i * 0.13], 0.004, 4), c); });
  for (let i = 0; i < 6; i++) k.m(k.rod([-0.2 + i * 0.08, 0.5, 0.42], [-0.27 + i * 0.108, 0.95, 0.52], 0.004, 4), c);
  for (let i = 0; i < 7; i++) k.m(k.rod([-0.2 + i * 0.066, 0.5, -0.42], [-0.2 + i * 0.066, 0.5, 0.42], 0.004, 4), c);
  k.p(k.rod([-0.28, 1.0, -0.47], [0.28, 1.0, -0.47], 0.018, 8), 0xc62a22); k.b(0.3, 0.1, 0.012, 0, 0.94, -0.46, 0xf2c200, 0.004);
});
part('freezer', (k) => {
  const [W, D, H] = [1.7, 0.72, 0.9];
  k.b(W, H, D, 0, H / 2, 0, 0xf4f5f4, 0.05); k.b(W - 0.02, 0.1, D - 0.04, 0, 0.05, 0, DARK, 0.01); k.b(W + 0.02, 0.05, D + 0.02, 0, H, 0, 0x1d6fc4, 0.02);
  k.b(W - 0.14, 0.02, D - 0.14, 0, H + 0.022, 0, 0xcfe6f0, 0.004);
  for (let i = 0; i < 26; i++) k.b(rand(0.14, 0.24), 0.03, rand(0.1, 0.18), rand(-0.68, 0.68), H + 0.03, rand(-0.22, 0.22), [0xd8d2c4, 0xc9574a, 0xe8c9a0, 0x3f6fae, 0xd9a24a][i % 5], 0, [0, rand(-0.4, 0.4), 0]);
  both((s) => k.g(new THREE.PlaneGeometry(W / 2 - 0.05, D - 0.1).rotateX(-Math.PI / 2).translate(s * W * 0.235, H + 0.06 + s * 0.008, 0), 0xffffff));
  both((s) => k.mb(0.02, 0.03, D - 0.06, s * 0.02, H + 0.065, 0)); k.b(0.5, 0.16, 0.01, 0, 0.5, D / 2 + 0.004, 0x1d6fc4, 0.02);
});
const fruit = (k, x, y, z, w, d, r, colours) => { k.b(w - 0.03, 0.02, d - 0.03, x, y, z, 0x5a3a20, 0); const [n, m] = [Math.floor(w / (r * 1.95)), Math.floor(d / (r * 1.95))]; for (let l = 1; l < 2; l++) for (let i = 0; i < n - l; i++) for (let j = 0; j < m - l; j++) k.p(new THREE.SphereGeometry(r * rand(0.95, 1.08), 6, 2, 0, TAU, 0, 1.9), colours[Math.floor(rand(0, colours.length))], at(x + (i - (n - l - 1) / 2) * r * 1.98, y + r * (1 + l * 1.5), z + (j - (m - l - 1) / 2) * r * 1.98, rand(-0.2, 0.2), rand(0, 3))); };
part('fruits', (k) => {
  // Crates on a stepped wooden stand: oranges, green peppers and apples, tomatoes, plantain and a heap of yams below. Faces +z
  for (const [y, z, h] of [[0.42, 0.28, 0.42], [0.72, -0.28, 0.72]]) { k.b(3.1, 0.04, 0.56, 0, y, z, WOOD, 0.006); for (const x of [-1.5, 0, 1.5]) k.b(0.06, h, 0.5, x, h / 2, z, WOOD2, 0.006); }
  k.b(3.14, 0.2, 0.03, 0, 0.36, 0.57, WOOD, 0.006);
  const crate = (x, y, z, c, r, w = 0.72) => { for (const s of [-1, 1]) { for (const h of [0.05, 0.13]) { k.b(w, 0.06, 0.014, x, y + h, z + s * 0.24, 0xb58a58, 0.003); k.b(0.014, 0.06, 0.48, x + (s * w) / 2, y + h, z, 0xa87c4c, 0.003); } } fruit(k, x, y + 0.03, z, w, 0.48, r, c); };
  crate(-1.14, 0.44, 0.28, [0xe9891c, 0xf29a24, 0xdc7a14], 0.042); crate(-0.38, 0.44, 0.28, [0xc32418, 0xd6301e, 0xe0482c], 0.034); crate(0.38, 0.44, 0.28, [0x3f8a2c, 0x5aa038, 0x2f7424], 0.036); crate(1.14, 0.44, 0.28, [0xd9b32a, 0xe6c63a, 0x9db03a], 0.038);
  crate(-1.14, 0.74, -0.28, [0xb3161a, 0xc9302a, 0xd8a03a], 0.04); crate(-0.38, 0.74, -0.28, [0xe8d9a8, 0xd9c48a], 0.04); crate(1.14, 0.74, -0.28, [0x6a2a5a, 0x7a3566], 0.034);
  for (let i = 0; i < 7; i++) for (let j = 0; j < 5; j++) { const a = (j - 2) * 0.16; k.p(k.tube([[0.14 + i * 0.075, 0.78 + Math.abs(j - 2) * 0.01, -0.42], [0.15 + i * 0.075 + a * 0.3, 0.83 + j * 0.02, -0.28], [0.14 + i * 0.075 + a, 0.79 + j * 0.02, -0.12]], 0.018, 6), [0xd9b02a, 0x9aa536, 0xe2bf3c][(i + j) % 3]); }
});
part('bread', (k) => {
  for (let i = 0; i < 4; i++) { const y = 0.3 + i * 0.4; k.b(1.3, 0.025, 0.42, 0, y, 0, WOOD, 0.004, [0.1, 0, 0]); for (let j = 0; j < 5; j++) k.p(new THREE.CapsuleGeometry(0.068, 0.19, 2, 7).rotateX(Math.PI / 2).scale(1, 0.95, 1), [0xb9742c, 0xc98338, 0xa9651f][j % 3], at(-0.5 + j * 0.25, y + 0.075, 0, 0.1, rand(-0.08, 0.08))); }
  both((s) => both((e) => k.b(0.05, 1.75, 0.05, s * 0.66, 0.875, e * 0.2, WOOD2, 0.006))); k.b(1.4, 0.26, 0.03, 0, 1.86, 0.2, 0x8a3b12, 0.02);
});

// ------------------------------------------------------------------ A buka
part('oilcloth', (k) => {
  // A round table under a flowered oilcloth that hangs in folds; 1.05 m across its radius, its top at 0.8
  const R = 1.05, n = 48, rows = [];
  for (const [t, y] of [[0.02, 0.806], [0.6, 0.806], [0.985, 0.805], [1.0, 0.79], [1.012, 0.7], [1.03, 0.56]]) rows.push(Array.from({ length: n + 1 }, (_, i) => { const a = (i / n) * TAU, wave = y < 0.78 ? Math.sin(a * 12) * 0.03 * ((0.8 - y) / 0.24) : 0; return V(Math.cos(a) * (R * t + wave), y, Math.sin(a) * (R * t + wave)); }));
  k.p(k.sheet(rows, { flip: true, crease: 0.9 }), 0x8cc7b4);
  for (let i = 0; i < 46; i++) { const a = i * 2.4, r = 0.12 + 0.86 * Math.sqrt(i / 46), x = Math.cos(a) * r, z = Math.sin(a) * r; k.p(k.cyl(0.03, 0.002, 7), i % 2 ? 0xd2452f : 0xe8a32a, at(x, 0.808, z)); k.p(k.cyl(0.018, 0.002, 5), 0x3b7a35, at(x + 0.045, 0.808, z + 0.01)); }
  for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) k.b(0.07, 0.78, 0.07, a * 0.55, 0.39, b * 0.55, WOOD2, 0.01);
});
const chair = (k, colour) => {
  // The moulded plastic armchair of every event and eatery
  k.p(k.sheet([[-0.2, 0.455], [0, 0.44], [0.18, 0.45], [0.215, 0.43]].map(([z, y]) => [-1, -0.5, 0, 0.5, 1].map((u) => V(u * 0.225, y - 0.012 * (1 - u * u), z))), { flip: true, crease: 1 }), colour);
  for (let i = -2; i <= 2; i++) k.p(k.sheet([0, 0.4, 0.8, 1].map((t) => [-1, 1].map((e) => V(i * 0.078 * (1 + t * 0.06) + e * 0.026, 0.47 + t * 0.38, -0.2 - t * 0.085 - 0.03 * (1 - (i / 2) ** 2)))), { crease: 1 }), colour);
  k.p(k.tube([[-0.2, 0.46, -0.2], [-0.21, 0.7, -0.255], [-0.15, 0.875, -0.3], [0, 0.9, -0.32], [0.15, 0.875, -0.3], [0.21, 0.7, -0.255], [0.2, 0.46, -0.2]], 0.017, 6), colour);
  both((s) => { k.p(k.tube([[s * 0.21, 0.66, -0.25], [s * 0.265, 0.665, -0.1], [s * 0.268, 0.655, 0.12], [s * 0.245, 0.56, 0.2], [s * 0.225, 0.43, 0.205]], 0.018, 6), colour); k.p(k.sheet([[0.44, 0.19, 0.04], [0, 0.235, 0.028]].map(([y, z, w]) => [-1, 0, 1].map((u) => V(s * (0.2 + (0.44 - y) * 0.11) + u * w, y, z + (u ? 0 : 0.03)))), { crease: 0.4 }), colour); k.p(k.sheet([[0.45, -0.18, 0.04], [0, -0.27, 0.028]].map(([y, z, w]) => [-1, 0, 1].map((u) => V(s * (0.19 + (0.45 - y) * 0.1) + u * w, y, z - (u ? 0 : 0.03)))), { crease: 0.4 }), colour); });
};
part('plastic', (k) => chair(k, 0xf0efe9)); part('plasticred', (k) => chair(k, 0xb5241d)); part('plasticgreen', (k) => chair(k, 0x1f6b3a));
part('warmer', (k) => {
  // The glass case on the counter, lit, its trays heaped; the counter tiled in front. 4 m long, as the old one stood
  const [W, D, H] = [4, 1.0, 0.95];
  k.b(W, H, D, 0, H / 2, 0, 0xece7da, 0.02);
  for (let i = 0; i < 20; i++) for (let j = 0; j < 4; j++) k.b(0.19, 0.19, 0.012, -W / 2 + 0.1 + i * 0.2, 0.17 + j * 0.2, D / 2 + 0.002, (i + j) % 2 ? 0xe9e3d2 : 0xb7402c, 0.004);
  k.mb(W + 0.06, 0.04, D + 0.06, 0, H + 0.01, 0);
  for (let i = 0; i < 6; i++) {
    const x = -1.65 + i * 0.66; k.mb(0.6, 0.06, 0.5, x, H + 0.06, -0.08, 0xd4d8da, 0.01);
    const c = [[0xd9561a, 0xe0661f, 0xc84812], [0xe3b23a, 0xd9a52c, 0x6a8f2e], [0x6a2a10, 0x7c3414, 0x54200c], [0x4a6a1c, 0x5b7a24, 0x8a3a14], [0xd99a1e, 0xe6ac2c, 0xb87a14], [0xf2ecd8, 0xe9e0c4, 0xf7f2e2]][i];
    k.p(k.lathe([[0, 0.1], [0.12, 0.085], [0.24, 0.03], [0.27, 0]], 14), c[0], new THREE.Matrix4().makeScale(1, 1, 0.82).premultiply(at(x, H + 0.085, -0.08)));
    for (let j = 0; j < 26; j++) { const a = j * 2.4, r = 0.25 * Math.sqrt(j / 26); k.p(i === 2 || i === 4 ? k.box(0.07, 0.03, 0.045, 0, 0, 0, 0) : k.ball(0.022, 5, 3), c[j % 3], at(x + Math.cos(a) * r, H + 0.1 + 0.085 * (1 - (r / 0.26) ** 2), -0.08 + Math.sin(a) * r * 0.8, rand(0, 1), rand(0, 6))); }
  }
  for (const x of [-W / 2 + 0.05, 0, W / 2 - 0.05]) both((s) => k.post([x, H, s * 0.4 - 0.04], [x, H + 0.62, s * 0.3 - 0.06], 0.014));
  k.mb(W, 0.03, 0.66, 0, H + 0.63, -0.06); k.g(new THREE.PlaneGeometry(W - 0.1, 0.6).rotateX(-0.16).translate(0, H + 0.32, 0.31), 0xffffff); both((s) => k.g(new THREE.PlaneGeometry(0.6, 0.58).rotateY(Math.PI / 2).translate(s * (W / 2 - 0.05), H + 0.32, -0.04), 0xffffff));
});
const pot = (k, x, y, z, r, h, colour = 0xa9adb0, lid = true) => { k.m(k.lathe([[0, 0], [r * 0.9, 0], [r, h * 0.12], [r, h * 0.92], [r * 1.06, h], [r * 0.97, h]], 22), colour, at(x, y, z)); both((s) => k.m(k.tube([[r, 0, -0.05], [r + 0.045, 0.01, -0.03], [r + 0.045, 0.01, 0.03], [r, 0, 0.05]].map(([a, b, c]) => [s * a, b, c]), 0.008, 5), colour, at(x, y + h * 0.75, z))); if (lid) { k.m(k.lathe([[0, 0.055], [r * 0.5, 0.045], [r * 1.05, 0]], 22), colour, at(x, y + h, z)); k.p(k.ball(0.022, 8, 6), BLACK, at(x, y + h + 0.07, z)); } };
part('cooker', (k) => {
  // A long gas range with big pots on it, blackened under them
  k.mb(3.2, 0.06, 0.9, 0, 0.82, 0, 0x8b9094, 0.01); for (const x of [-1.5, -0.5, 0.5, 1.5]) both((s) => k.post([x, 0, s * 0.38], [x, 0.8, s * 0.38], 0.022, 0x777c80)); k.mb(3.1, 0.03, 0.8, 0, 0.25, 0, 0x7d8286);
  for (const x of [-1.1, 0, 1.1]) { k.p(k.cyl(0.24, 0.03, 18), 0x1b1a19, at(x, 0.86, 0)); for (let i = 0; i < 4; i++) k.p(k.box(0.5, 0.02, 0.025, 0, 0, 0), 0x22211f, at(x, 0.885, 0, 0, (i * Math.PI) / 4)); k.p(k.cyl(0.025, 0.03, 10), 0x22211f, at(x, 0.76, 0.46, Math.PI / 2)); }
  pot(k, -1.1, 0.9, 0, 0.36, 0.42); pot(k, 0, 0.9, 0, 0.3, 0.34, 0x8f9498, false); pot(k, 1.1, 0.9, 0, 0.33, 0.38); k.p(k.cyl(0.27, 0.02, 20), 0xc84a12, at(0, 1.2, 0)); k.p(k.tube([[0.02, 1.2, 0], [0.14, 1.42, 0.06], [0.24, 1.62, 0.1]], 0.012, 6), WOOD);
  for (const [x, r] of [[-1, 0.2], [-0.45, 0.16], [0.9, 0.22]]) pot(k, x, 0.27, 0, r, r * 1.1, 0x9aa0a4);
});
part('flask', (k) => { k.p(k.lathe([[0, 0], [0.235, 0], [0.25, 0.03], [0.265, 0.34], [0.27, 0.36]], 22), 0xffffff); k.p(k.lathe([[0.275, 0.36], [0.28, 0.4], [0.24, 0.45], [0.08, 0.47], [0, 0.47]], 22), 0xe8e6de); k.p(k.tube([[-0.07, 0.47, 0], [-0.05, 0.52, 0], [0.05, 0.52, 0], [0.07, 0.47, 0]], 0.012, 6), 0x2a2c30); both((s) => k.p(k.box(0.05, 0.06, 0.1, s * 0.29, 0.28, 0, 0.015), 0xe8e6de)); });
part('benchtable', (k) => { k.b(3.2, 0.045, 0.5, 0, 0.745, 0, WOOD, 0.008); k.b(3.2, 0.045, 0.34, 0, 0.44, -0.6, WOOD, 0.008); for (const x of [-1.45, 0, 1.45]) { both((s) => k.b(0.05, 0.72, 0.05, x, 0.36, s * 0.19, WOOD2, 0.006)); both((s) => k.b(0.05, 0.42, 0.05, x, 0.21, -0.6 + s * 0.12, WOOD2, 0.006)); k.b(0.04, 0.05, 0.36, x, 0.2, 0, WOOD2, 0.004); } });
part('minerals', (k) => { for (let c = 0; c < 2; c++) for (let l = 0; l < 3; l++) { const x = c * 0.46, y = l * 0.27, colour = [0xa82020, 0x1d6a35, 0xd8a80e][(l + c) % 3]; both((s) => { k.b(0.43, 0.06, 0.016, x, y + 0.05, s * 0.155, colour, 0.004); k.b(0.43, 0.05, 0.016, x, y + 0.2, s * 0.155, colour, 0.004); k.b(0.016, 0.24, 0.31, x + s * 0.21, y + 0.125, 0, colour, 0.004); }); k.b(0.42, 0.015, 0.3, x, y + 0.012, 0, colour, 0); for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) { if (i % 5 === 0 || j % 3 === 0) k.p(k.cyl(0.027, 0.17, 6, 0.027, true), (i + l) % 3 ? 0x2b1408 : 0xc8620e, at(x - 0.17 + i * 0.068, y + 0.1, -0.11 + j * 0.073)); if (l === 2 || j === 3) k.p(k.cyl(0.013, 0.06, 5), 0xd8d2c0, at(x - 0.17 + i * 0.068, y + 0.22, -0.11 + j * 0.073)); } } });

const PLATE = [[0, 0.008], [0.1, 0.008], [0.115, 0.014], [0.165, 0.026], [0.168, 0.03], [0.112, 0.02], [0.1, 0.014], [0, 0.014]];
part('eaten', (k) => { // what somebody left: a plate with bones on it, a spoon
  k.p(k.lathe(PLATE, 20), 0xf4f4f0); k.p(k.lathe([[0, 0.012], [0.06, 0.008], [0.095, 0]], 11), 0xb8541c, at(0.01, 0.012, 0.01)); for (let i = 0; i < 9; i++) k.p(k.box(0.02, 0.01, 0.014, rand(-0.07, 0.07), 0.03, rand(-0.07, 0.07), 0.003, [0, rand(0, 3), 0]), [0xe8a23c, 0xe9dcc0, 0xc9641e][i % 3]); k.p(k.rod([0.03, 0.035, -0.02], [0.06, 0.035, 0.09], 0.008, 6), 0xe6d4b4); k.p(k.rod([-0.04, 0.03, 0.02], [-0.15, 0.045, 0.1], 0.005, 5), 0xc9ced2); k.p(k.ball(0.022, 7, 5), 0xc9ced2, new THREE.Matrix4().makeScale(1, 0.3, 1.4).premultiply(at(-0.035, 0.03, 0.015, 0, 0.8))); });
part('table4', (k) => { k.b(1.3, 0.035, 0.9, 0, 0.745, 0, 0x94623a, 0.008); both((s) => { k.b(1.16, 0.07, 0.025, 0, 0.69, s * 0.36, WOOD2, 0.004); k.b(0.025, 0.07, 0.72, s * 0.57, 0.69, 0, WOOD2, 0.004); both((e) => k.b(0.055, 0.73, 0.055, s * 0.57, 0.365, e * 0.37, WOOD2, 0.008)); }); });
part('kitchenshelf', (k) => { // against a wall behind it, 4.4 m: two boards on brackets, pots below, plates and bowls above
  for (const y of [1.55, 2.25]) { k.b(4.4, 0.04, 0.42, 0, y, 0.22, WOOD, 0.006); for (const x of [-1.9, -0.6, 0.7, 2]) { k.b(0.04, 0.24, 0.03, x, y - 0.13, 0.02, WOOD2, 0.004); k.p(k.rod([x, y - 0.24, 0.02], [x, y - 0.02, 0.34], 0.014, 5), WOOD2); } }
  [0.17, 0.2, 0.15, 0.22, 0.17, 0.14].forEach((r, i) => pot(k, -1.85 + i * 0.72, 1.57, 0.22, r, r * 1.25, [0xa9adb0, 0x8f9498, 0xb4b8ba][i % 3], i % 3 !== 1));
  for (let i = 0; i < 5; i++) for (let j = 0; j < 6; j++) k.p(k.lathe([[0, 0], [0.09, 0], [0.13, 0.016], [0.125, 0.018], [0, 0.006]], 14), [0xf2f2ee, 0xe9f0f4][i % 2], at(-1.9 + i * 0.62, 2.272 + j * 0.017, 0.22));
  for (let i = 0; i < 4; i++) k.p(k.lathe([[0.05, 0], [0.11, 0.05], [0.125, 0.09], [0.115, 0.09], [0, 0.03]], 14), [0xc03a2a, 0x2a7a46, 0x2a62a8, 0xe0a42a][i], at(1.15 + i * 0.28, 2.272, 0.2)); });
part('gas', (k) => { k.p(k.lathe([[0, 0.02], [0.14, 0.02], [0.155, 0.1], [0.16, 0.16], [0.165, 0.46], [0.14, 0.57], [0.06, 0.62], [0.04, 0.63], [0, 0.63]], 20), 0x2a5fae); k.p(k.cyl(0.13, 0.04, 18, 0.13, true), 0x1d4784, at(0, 0.02, 0)); k.p(k.tube([[0.1, 0.56, 0], [0.11, 0.72, 0], [0, 0.72, 0.11], [-0.11, 0.72, 0], [-0.1, 0.56, 0]], 0.012, 6), 0x1d4784); k.p(k.cyl(0.03, 0.07, 10), 0xb8912a, at(0, 0.66, 0)); k.p(k.tube([[0.03, 0.68, 0], [0.2, 0.7, 0.05], [0.3, 0.4, 0.1], [0.45, 0.25, 0.1], [0.9, 0.3, 0]], 0.012, 6), 0xd2561a); });
part('firewood', (k) => { for (let l = 0; l < 4; l++) for (let i = 0; i < 6 - l; i++) { const r = rand(0.055, 0.08), x = (i - (5 - l) / 2) * 0.15, y = 0.07 + l * 0.125, a = rand(-0.05, 0.05); k.p(k.rod([x + a, y, -0.45 + rand(-0.05, 0.05)], [x - a, y, 0.45 + rand(-0.05, 0.05)], r, 7), [0x6a4a30, 0x7a5638, 0x584028][(i + l) % 3]); } });
part('coolers', (k) => { // six food flasks of different colours on a low bench, 4.4 m along x
  k.b(4.4, 0.05, 0.6, 0, 0.475, 0, WOOD, 0.008); for (const x of [-2.05, -0.7, 0.7, 2.05]) both((s) => k.b(0.06, 0.46, 0.06, x, 0.23, s * 0.22, WOOD2, 0.006));
  [0xc0281f, 0x2358b8, 0x1f8a48, 0xe06a18, 0xeeece4, 0xc0281f].forEach((c, i) => { const s = [1, 1.08, 0.92, 1.05, 1.1, 0.95][i], m = (g) => at(-1.8 + i * 0.72, 0.5, 0).multiply(new THREE.Matrix4().makeScale(s, s, s)).multiply(g ?? new THREE.Matrix4()); k.p(k.lathe([[0, 0], [0.235, 0], [0.25, 0.03], [0.265, 0.34], [0.27, 0.36]], 20), c, m()); k.p(k.lathe([[0.275, 0.36], [0.28, 0.4], [0.24, 0.45], [0.08, 0.47], [0, 0.47]], 20), 0xf1efe8, m()); k.p(k.tube([[-0.07, 0.47, 0], [-0.05, 0.52, 0], [0.05, 0.52, 0], [0.07, 0.47, 0]], 0.012, 6), 0x2a2c30, m()); both((e) => k.p(new THREE.BoxGeometry(0.05, 0.06, 0.1).translate(e * 0.29, 0.28, 0), 0xf1efe8, m())); }); });
part('washstand', (k) => { both((s) => both((e) => k.post([s * 0.22, 0, e * 0.17], [s * 0.22, 0.82, e * 0.17], 0.013))); k.mb(0.46, 0.02, 0.36, 0, 0.3, 0); k.mb(0.5, 0.025, 0.4, 0, 0.82, 0); k.p(k.lathe([[0, 0.03], [0.14, 0.03], [0.2, 0.12], [0.235, 0.125], [0.235, 0.135], [0.19, 0.13], [0.13, 0.045], [0, 0.045]], 22), 0xf2f4f4, at(0, 0.82, 0)); k.p(k.box(0.09, 0.03, 0.055, 0.17, 0.85, 0.15, 0.012), 0xe8d24a); k.p(k.lathe([[0, 0], [0.15, 0], [0.18, 0.24], [0.172, 0.24], [0, 0.02]], 16), 0x2a62a8, at(0, 0.31, 0)); });
part('pass', (k) => { k.mb(1.02, 0.04, 0.92, 0, 1.015, 0); k.mb(0.94, 0.03, 0.82, 0, 0.35, 0); both((s) => both((e) => k.post([s * 0.45, 0, e * 0.4], [s * 0.45, 1.0, e * 0.4], 0.018))); for (let i = 0; i < 2; i++) pot(k, -0.22 + i * 0.44, 0.365, 0, 0.17, 0.2, 0x9aa0a4); });

// ------------------------------------------------------------------ Seats, desks and cabinets
part('seats4', (k) => {
  // Four perforated steel seats on a beam, as in every hall that people wait in; 3.6 m between the ends' middles... 0.9 apart
  k.mb(3.3, 0.06, 0.05, 0, 0.34, -0.02, 0x5b6167); both((s) => { k.mb(0.05, 0.34, 0.05, s * 1.3, 0.17, -0.02, 0x5b6167); k.mb(0.06, 0.03, 0.6, s * 1.3, 0.02, 0, 0x5b6167, 0.012); });
  for (let i = 0; i < 4; i++) { const x = (i - 1.5) * 0.9; k.m(k.sheet([[0.27, 0.41], [0.24, 0.445], [0, 0.43], [-0.18, 0.44], [-0.23, 0.48], [-0.27, 0.66], [-0.32, 0.88], [-0.345, 0.9]].map(([z, y]) => [-1, 0, 1].map((u) => V(x + u * 0.265, y + 0.008 * u * u, z)))), 0xb8bec4); for (let a = 0; a < 5; a++) for (let b = 0; b < 3; b++) { k.p(k.cyl(0.011, 0.002, 5), 0x3a3f44, at(x - 0.19 + a * 0.095, 0.444, -0.1 + b * 0.075)); k.p(k.cyl(0.011, 0.002, 5), 0x3a3f44, at(x - 0.19 + a * 0.095, 0.6 + b * 0.065, -0.248 - b * 0.016, 1.36)); } both((s) => k.bar([[x + s * 0.3, 0.36, -0.1], [x + s * 0.3, 0.64, -0.12], [x + s * 0.3, 0.66, 0.1], [x + s * 0.3, 0.6, 0.18]], 0.013, 0x2a2d31)); }
});
const desk = (k, W, D, colour, top) => { k.b(W, 0.045, D, 0, 0.745, 0, top, 0.012); k.b(W - 0.08, 0.52, 0.025, 0, 0.44, D / 2 - 0.1, colour, 0.006); both((s) => { k.b(0.42, 0.68, D - 0.14, s * (W / 2 - 0.25), 0.37, 0, colour, 0.012); for (let i = 0; i < 3; i++) { k.b(0.38, 0.19, 0.014, s * (W / 2 - 0.25), 0.16 + i * 0.215, -D / 2 + 0.065, top, 0.006); k.mb(0.12, 0.012, 0.02, s * (W / 2 - 0.25), 0.19 + i * 0.215, -D / 2 + 0.05); } }); };
part('desk', (k) => desk(k, 1.9, 0.85, 0x6a4023, 0x8a5730));
part('computer', (k) => { // faces -z, to whoever sits behind the desk; stands on y 0
  k.b(0.5, 0.31, 0.025, 0, 0.29, 0.02, BLACK, 0.01); k.b(0.05, 0.14, 0.03, 0, 0.09, 0.05, 0x2a2d31, 0.006); k.b(0.22, 0.014, 0.17, 0, 0.007, 0.05, 0x2a2d31, 0.01); k.b(0.43, 0.018, 0.14, 0, 0.012, -0.2, 0x25282c, 0.006); for (let r = 0; r < 4; r++) for (let i = 0; i < 13; i++) k.b(0.026, 0.006, 0.022, -0.19 + i * 0.0315, 0.024, -0.245 + r * 0.03, 0x4a4f55, 0.002); k.p(k.ball(0.03, 8, 6), 0x25282c, new THREE.Matrix4().makeScale(0.9, 0.5, 1.5).premultiply(at(0.3, 0.012, -0.2))); });
part('officechair', (k) => { for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; k.p(k.rod([0, 0.1, 0], [Math.cos(a) * 0.3, 0.07, Math.sin(a) * 0.3], 0.018, 6), 0x2a2d31); k.p(k.ball(0.03, 7, 5), BLACK, at(Math.cos(a) * 0.3, 0.03, Math.sin(a) * 0.3)); } k.post([0, 0.1, 0], [0, 0.42, 0], 0.024, 0x6a7076); k.b(0.5, 0.09, 0.48, 0, 0.47, 0, 0x22252a, 0.04); k.b(0.46, 0.58, 0.08, 0, 0.86, -0.25, 0x22252a, 0.04, [-0.1, 0, 0]); both((s) => k.p(k.tube([[s * 0.24, 0.5, -0.1], [s * 0.29, 0.66, -0.12], [s * 0.29, 0.68, 0.12]], 0.018, 6), 0x2a2d31)); });
part('cabinet', (k) => { k.b(0.48, 1.34, 0.62, 0, 0.68, 0, 0x7d8a86, 0.012); for (let i = 0; i < 4; i++) { k.b(0.43, 0.3, 0.014, 0, 0.19 + i * 0.325, 0.315, 0x8a9792, 0.008); k.mb(0.14, 0.022, 0.03, 0, 0.25 + i * 0.325, 0.33); k.b(0.08, 0.04, 0.006, 0, 0.16 + i * 0.325, 0.325, 0xf0eee4, 0); } });
part('papers', (k) => { for (let i = 0; i < 7; i++) k.b(0.23, 0.022, 0.31, rand(-0.02, 0.02), 0.012 + i * 0.023, rand(-0.02, 0.02), [0xd9b47a, 0xe8e4d6, 0xc99f62, 0x6a8fb0, 0xe8e4d6, 0xd9b47a, 0xb04a3a][i], 0.002, [0, rand(-0.15, 0.15), 0]); });
part('pens', (k) => { k.p(k.cyl(0.035, 0.1, 12), 0x2a2d31, at(0, 0.05, 0)); for (let i = 0; i < 4; i++) k.p(k.rod([0, 0.05, 0], [rand(-0.03, 0.03), 0.17, rand(-0.03, 0.03)], 0.004, 5), [0x1d4ed8, 0xb5241d, 0x15181d, 0x1d4ed8][i]); });
part('clock', (k) => { // hung on a wall behind it, its middle at y 0
  k.p(k.cyl(0.2, 0.03, 24), 0xf6f6f2, at(0, 0, 0.018, Math.PI / 2)); k.p(new THREE.TorusGeometry(0.2, 0.016, 6, 28), 0x23262b, at(0, 0, 0.03)); for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; k.b(0.01, i % 3 ? 0.022 : 0.04, 0.004, Math.sin(a) * 0.16, Math.cos(a) * 0.16, 0.036, 0x23262b, 0, [0, 0, -a]); } k.b(0.014, 0.1, 0.004, 0.03, 0.035, 0.038, 0x15171a, 0, [0, 0, -0.75]); k.b(0.009, 0.14, 0.004, -0.045, 0.045, 0.041, 0x15171a, 0, [0, 0, 0.8]); });
part('dispenser', (k) => { k.b(0.32, 0.98, 0.34, 0, 0.49, 0, 0xeef0ef, 0.03); k.b(0.24, 0.24, 0.02, 0, 0.74, 0.165, 0x3a3f45, 0.01); both((s) => k.b(0.03, 0.04, 0.05, s * 0.05, 0.82, 0.18, s < 0 ? 0x1d6fc4 : 0xb5241d, 0.006)); k.b(0.2, 0.02, 0.06, 0, 0.65, 0.19, 0x3a3f45, 0.006); k.p(k.lathe([[0.05, 0.98], [0.06, 1.02], [0.135, 1.08], [0.14, 1.34], [0.13, 1.38], [0, 1.39]], 18), 0x8fc4e0); });

// ------------------------------------------------------------------ A hospital
part('wardbed', (k) => {
  // Head to -z. The back raised a little, a pillow, a green sheet over half of it, rails, wheels
  const frame = 0xb9c0c5;
  both((s) => { k.bar([[s * 0.43, 0.42, -0.98], [s * 0.43, 0.42, 0.98]], 0.02, frame); for (const z of [-0.8, 0.8]) { k.post([s * 0.4, 0.42, z], [s * 0.4, 0.12, z], 0.02, frame); k.p(k.cyl(0.06, 0.035, 12), 0x2a2d31, at(s * 0.4, 0.06, z, 0, 0, Math.PI / 2)); } });
  for (const [z, h] of [[-1.02, 1.0], [1.02, 0.82]]) { k.bar([[-0.44, 0.4, z], [-0.44, h, z], [0.44, h, z], [0.44, 0.4, z]], 0.018, frame); k.b(0.8, h - 0.56, 0.02, 0, (h + 0.5) / 2, z, 0xdfe7ea, 0.01); }
  both((s) => { for (const y of [0.64, 0.74]) k.bar([[s * 0.47, y, -0.35], [s * 0.47, y, 0.3]], 0.011, frame); for (const z of [-0.35, -0.02, 0.3]) k.post([s * 0.47, 0.44, z], [s * 0.47, 0.75, z], 0.01, frame); });
  const over = [[-0.95, 0.68], [-0.9, 0.735], [-0.45, 0.66], [-0.2, 0.585], [0.5, 0.58], [0.95, 0.575], [0.99, 0.52], [0.99, 0.46]];
  k.p(k.sheet(over.map(([z, y]) => [-0.42, -0.4, 0, 0.4, 0.42].map((x, i) => V(x, i === 0 || i === 4 ? y - 0.11 : y, z))), { flip: true, crease: 1 }), 0xf1f3f1);
  k.b(0.82, 0.03, 1.9, 0, 0.455, 0, 0xd4dade, 0.01);
  k.p(k.box(0.56, 0.12, 0.34, 0, 0.79, -0.76, 0.055, [0.16, 0, 0]), 0xf7f8f6);
  const n = 12, folds = [[-0.14, 0.01], [-0.1, 0.03], [0.3, 0.02], [0.75, 0.022], [1.0, 0.012], [1.045, -0.1], [1.05, -0.24]];
  k.p(k.sheet(folds.map(([z, up]) => Array.from({ length: n + 1 }, (_, i) => { const u = (i / n) * 2 - 1, edge = Math.abs(u) > 0.84; return V(u * 0.5, 0.59 + up + (edge ? -0.2 * (Math.abs(u) - 0.84) / 0.16 : 0) + Math.sin(i * 1.9 + z * 5) * 0.006, z); })), { flip: true, crease: 1 }), 0x7fb9a6);
});
part('curtain', (k) => { // 3.2 m along z, gathered in folds, on a rail at 2.5
  const n = 58, row = (y, a) => Array.from({ length: n + 1 }, (_, i) => V(Math.sin(i * 1.05) * a + Math.sin(i * 0.37) * a * 0.5, y, -1.6 + (3.2 * i) / n));
  k.p(k.sheet([row(2.46, 0.03), row(2.3, 0.045), row(1.2, 0.055), row(0.36, 0.062)], { crease: 1.2 }), 0x8fb8cf); k.bar([[0, 2.52, -1.66], [0, 2.52, 1.66]], 0.014); both((s) => k.post([0, 2.52, s * 1.66], [0, 0, s * 1.66], 0.016));
  for (let i = 0; i < 20; i++) k.m(new THREE.TorusGeometry(0.02, 0.003, 5, 9), STEEL, at(0, 2.5, -1.55 + i * 0.163));
});
part('drip', (k) => { for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; k.m(k.rod([0, 0.1, 0], [Math.cos(a) * 0.26, 0.05, Math.sin(a) * 0.26], 0.012, 5), STEEL); k.p(k.ball(0.024, 6, 5), BLACK, at(Math.cos(a) * 0.26, 0.025, Math.sin(a) * 0.26)); } k.post([0, 0.08, 0], [0, 1.95, 0], 0.012); k.bar([[-0.14, 1.9, 0], [-0.12, 1.96, 0], [0.12, 1.96, 0], [0.14, 1.9, 0]], 0.007); k.p(k.box(0.11, 0.2, 0.05, 0.13, 1.77, 0, 0.022), 0xdbe9f0); k.b(0.08, 0.07, 0.003, 0.13, 1.76, 0.027, 0x1d5fae, 0); k.p(k.tube([[0.13, 1.66, 0], [0.13, 1.4, 0.02], [0.2, 1.05, 0.1], [0.34, 0.85, 0.2]], 0.004, 4), 0xe8eef0); k.b(0.12, 0.16, 0.1, 0, 1.3, 0.05, 0x3a6f9c, 0.015); });
part('reception', (k) => { // 3.5 m, its public side to +z, a lower shelf where the clerk works
  k.b(3.5, 1.06, 0.24, 0, 0.53, 0.46, 0xf0f2f0, 0.02); k.b(3.56, 0.045, 0.36, 0, 1.085, 0.46, 0x7a4a28, 0.012); k.b(3.5, 0.05, 0.75, 0, 0.74, -0.02, 0xcfa878, 0.01); both((s) => k.b(0.2, 1.06, 0.9, s * 1.65, 0.53, 0.02, 0xf0f2f0, 0.02)); k.b(3.52, 0.1, 0.9, 0, 0.05, 0.13, 0x4a5056, 0.01);
  for (let i = 0; i < 22; i++) k.b(0.11, 0.8, 0.012, -1.58 + i * 0.1505, 0.6, 0.586, 0x0f7f86, 0.004);
});
part('monitor', (k) => { for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; k.m(k.rod([0, 0.08, 0], [Math.cos(a) * 0.26, 0.05, Math.sin(a) * 0.26], 0.014, 5), 0x8a9096); } k.post([0, 0.06, 0], [0, 1.25, 0], 0.018); k.mb(0.34, 0.1, 0.26, 0, 0.72, 0.05, 0xb9c0c5); k.b(0.46, 0.34, 0.14, 0, 1.42, 0, 0xdfe3e4, 0.03); k.b(0.36, 0.25, 0.012, -0.02, 1.43, 0.072, BLACK, 0.006); for (let i = 0; i < 4; i++) k.p(k.cyl(0.014, 0.02, 8), [0x1d6fc4, 0xb5241d, 0xe8c21a, 0x3a3f45][i], at(0.195, 1.33 + i * 0.06, 0.075, Math.PI / 2)); k.p(k.tube([[-0.2, 1.3, 0.05], [-0.3, 1.0, 0.1], [-0.42, 0.85, 0.3]], 0.006, 4), 0x3a3f45); });
part('wheelchair', (k) => { const f = 0x9aa1a7; both((s) => { k.p(new THREE.TorusGeometry(0.29, 0.018, 7, 28), BLACK, at(s * 0.3, 0.31, -0.05, 0, Math.PI / 2)); k.m(new THREE.TorusGeometry(0.255, 0.009, 6, 24), f, at(s * 0.335, 0.31, -0.05, 0, Math.PI / 2)); for (let i = 0; i < 10; i++) k.m(k.rod([s * 0.3, 0.31, -0.05], [s * 0.3, 0.31 + Math.sin(i * 0.628) * 0.275, -0.05 + Math.cos(i * 0.628) * 0.275], 0.003, 4), f); k.p(new THREE.TorusGeometry(0.07, 0.017, 6, 14), BLACK, at(s * 0.22, 0.088, 0.36, 0, Math.PI / 2)); k.bar([[s * 0.235, 0.9, -0.34], [s * 0.235, 0.88, -0.24], [s * 0.235, 0.3, -0.2], [s * 0.235, 0.28, 0.25], [s * 0.2, 0.14, 0.46]], 0.012, f); k.bar([[s * 0.235, 0.5, -0.2], [s * 0.235, 0.5, 0.24], [s * 0.225, 0.12, 0.36]], 0.012, f); k.p(k.box(0.05, 0.035, 0.34, s * 0.25, 0.73, 0.02, 0.014), 0x22252a); k.post([s * 0.25, 0.5, 0.15], [s * 0.25, 0.72, 0.15], 0.01, f); k.b(0.17, 0.015, 0.16, s * 0.1, 0.13, 0.5, 0x3a3f45, 0.006, [0.2, 0, 0]); k.p(k.rod([s * 0.235, 0.9, -0.34], [s * 0.235, 0.9, -0.44], 0.017, 7), BLACK); }); k.p(k.sheet([-0.2, 0, 0.24].map((z) => [-1, 0, 1].map((u) => V(u * 0.22, 0.5 - 0.02 * (1 - u * u), z))), { flip: true, crease: 1 }), 0x1f3f78); k.p(k.sheet([0.52, 0.7, 0.88].map((y) => [-1, 0, 1].map((u) => V(u * 0.22, y, -0.2 - (y - 0.5) * 0.1 - 0.03 * (1 - u * u)))), { crease: 1 }), 0x1f3f78); });
part('couch', (k) => { both((s) => { for (const z of [-0.8, 0.8]) k.post([s * 0.3, 0, z], [s * 0.3, 0.6, z], 0.02); k.bar([[s * 0.3, 0.58, -0.9], [s * 0.3, 0.58, 0.9]], 0.018); }); k.b(0.7, 0.09, 1.4, 0, 0.66, 0.24, 0x1f4f6a, 0.035); k.b(0.7, 0.09, 0.52, 0, 0.74, -0.7, 0x1f4f6a, 0.035, [0.3, 0, 0]); k.b(0.5, 0.006, 1.38, 0, 0.709, 0.24, 0xf6f6f2, 0); k.b(0.42, 0.2, 0.3, 0.62, 0.1, 0.3, 0xa9b0b5, 0.02); });
part('scale', (k) => { k.b(0.38, 0.07, 0.5, 0, 0.035, 0, 0xdfe3e4, 0.015); k.b(0.3, 0.012, 0.36, 0, 0.076, 0.04, 0x2a2d31, 0.004); k.post([0, 0.05, -0.2], [0, 1.42, -0.2], 0.022, 0xdfe3e4); k.b(0.4, 0.09, 0.06, 0, 1.4, -0.18, 0xdfe3e4, 0.012); k.mb(0.34, 0.012, 0.02, 0, 1.42, -0.145); k.post([0.02, 1.4, -0.22], [0.02, 1.95, -0.22], 0.01); k.mb(0.02, 0.012, 0.24, 0.02, 1.95, -0.1); });
part('locker', (k) => { k.b(0.46, 0.8, 0.42, 0, 0.42, 0, 0xe3e6e4, 0.012); k.b(0.4, 0.2, 0.012, 0, 0.67, 0.212, 0xd3d8d6, 0.006); k.b(0.4, 0.44, 0.012, 0, 0.32, 0.212, 0xd3d8d6, 0.006); k.mb(0.1, 0.014, 0.02, 0, 0.67, 0.225); k.b(0.5, 0.025, 0.46, 0, 0.83, 0, 0xcfa878, 0.006); k.p(k.lathe([[0, 0], [0.033, 0], [0.036, 0.1], [0.03, 0.1]], 12), 0xbfe0f0, at(0.12, 0.845, 0.05)); k.p(k.lathe([[0, 0], [0.04, 0], [0.042, 0.17], [0.018, 0.21], [0.018, 0.24], [0, 0.24]], 12), 0xa9d8ee, at(-0.1, 0.845, -0.05)); });

part('medcounter', (k) => { // 2.1 m glass-fronted counter, its stock showing, the customer at +z
  k.b(2.1, 0.5, 0.5, 0, 0.25, 0, 0x1f7a6a, 0.01); k.b(2.1, 0.04, 0.54, 0, 1.0, 0, 0xe9ecea, 0.01); k.b(2.06, 0.48, 0.02, 0, 0.74, -0.24, 0xdfe6e4, 0.003); both((s) => k.mb(0.03, 0.5, 0.5, s * 1.03, 0.74, 0)); k.b(2.04, 0.012, 0.44, 0, 0.74, 0, 0xe6eeee, 0.002); k.b(2.1, 0.1, 0.44, 0, 0.05, 0, DARK, 0.004);
  k.g(new THREE.PlaneGeometry(2.04, 0.48).translate(0, 0.74, 0.245), 0xffffff); k.b(0.3, 0.06, 0.006, -0.7, 0.3, 0.253, 0xffffff, 0); });
part('gelstand', (k) => { k.m(k.lathe([[0, 0.03], [0.05, 0.03], [0.15, 0.01], [0.155, 0]], 16), STEEL); k.post([0, 0.02, 0], [0, 1.1, 0], 0.016); k.b(0.14, 0.26, 0.11, 0, 1.2, 0, 0xf4f6f5, 0.02); k.b(0.08, 0.05, 0.01, 0, 1.24, 0.056, 0x1f9a58, 0.002); k.b(0.1, 0.012, 0.1, 0, 1.02, 0.03, 0xd3d8d6, 0.004); });
part('trolleymed', (k) => { // a dressing trolley: two trays, bottles, kidney dish
  both((s) => both((e) => { k.post([s * 0.3, 0.08, e * 0.19], [s * 0.3, 0.92, e * 0.19], 0.011); k.p(k.cyl(0.035, 0.025, 10), BLACK, at(s * 0.3, 0.035, e * 0.19, 0, 0, Math.PI / 2)); })); for (const y of [0.34, 0.84]) { k.mb(0.64, 0.015, 0.42, 0, y, 0); both((s) => k.mb(0.64, 0.045, 0.008, 0, y + 0.02, s * 0.21)); }
  k.m(k.lathe([[0, 0.005], [0.09, 0.005], [0.12, 0.04], [0.11, 0.04], [0, 0.012]], 16), STEEL, new THREE.Matrix4().makeScale(1.2, 1, 0.7).premultiply(at(-0.12, 0.85, 0.05))); for (let i = 0; i < 4; i++) { k.p(k.cyl(0.03, 0.11, 10), [0x5a2a10, 0xe8eef0, 0x2a7fc6, 0x5a2a10][i], at(0.05 + i * 0.07, 0.905, -0.1)); k.p(k.cyl(0.014, 0.03, 8), 0xf0f0ea, at(0.05 + i * 0.07, 0.975, -0.1)); } k.b(0.2, 0.07, 0.14, -0.15, 0.39, 0, 0xf2f4f2, 0.01); k.b(0.18, 0.1, 0.16, 0.14, 0.4, 0.02, 0x2f7fd0, 0.008); });

// ------------------------------------------------------------------ A police station
part('flag', (k) => { // the national flag on a standing pole, hanging in its folds
  k.m(k.lathe([[0, 0.04], [0.06, 0.04], [0.18, 0.015], [0.19, 0]], 18), 0xc9a23a); k.p(k.rod([0, 0.02, 0], [0, 2.3, 0], 0.018, 8), WOOD2); k.m(k.ball(0.04, 10, 7), 0xd4ae48, at(0, 2.34, 0));
  const n = 24, w = [0.5, 0.48, 0.42, 0.36], row = (y, j, a, b) => Array.from({ length: n / 3 + 1 }, (_, i) => { const u = a + ((b - a) * i) / (n / 3), sag = u * u * 0.34 * (1 - j * 0.1); return V(0.02 + u * w[j], y - sag, Math.sin(u * 15 + j * 0.4) * 0.05 * (0.3 + u)); });
  for (let c = 0; c < 3; c++) { const [a, b] = [c / 3, (c + 1) / 3]; for (const flip of [true, false]) k.p(k.sheet([2.22, 1.9, 1.5, 1.12].map((y, j) => row(y, j, a, b)), { crease: 1.2, flip }), c === 1 ? 0xf2f2ee : 0x0c7a3e); } });
part('belt', (k) => { k.p(k.sheet(Array.from({ length: 13 }, (_, i) => { const u = i / 12; return [0.9, 0.85].map((y) => V(-1.5 + 3 * u, y - 0.09 * Math.sin(u * Math.PI), 0)); }), { crease: 1 }), 0x1c3f94); });
part('fileshelf', (k) => { const c = 0x8f999b; for (const x of [-2.18, -1.09, 0, 1.09, 2.18]) both((s) => k.b(0.035, 2.1, 0.035, x, 1.05, 0.24 + s * 0.22, c, 0.003)); for (const y of [0.13, 0.5, 0.86, 1.22, 1.58, 2.08]) { k.b(4.4, 0.025, 0.48, 0, y - 0.013, 0.24, 0xa3adae, 0.003); k.b(4.4, 0.04, 0.012, 0, y - 0.02, 0.485, c, 0.003); } });
part('evidence', (k) => { [[0xc8a878, 0.26, 0.3], [0xe6e6e0, 0.3, 0.22], [0xb89868, 0.24, 0.34], [0xdfe8ea, 0.28, 0.2]].forEach(([c, w, h], i) => { const x = -0.54 + i * 0.36; k.p(k.sheet([[0, 1, 0.09], [0.5, 1.02, 0.085], [0.9, 0.96, 0.03], [1, 0.95, 0.012]].map(([v, a, d]) => Array.from({ length: 13 }, (_, q) => { const t = (q / 12) * TAU, p = (v2) => Math.sign(v2) * Math.abs(v2) ** 0.5; return V(x + p(Math.cos(t)) * (w / 2) * a, v * h, p(Math.sin(t)) * d); })), { flip: true, crease: 0.9 }), c); k.b(0.1, 0.07, 0.004, x, h * 0.5, 0.098, 0xf2d23a, 0); k.b(0.06, 0.012, 0.005, x, h * 0.5, 0.0985, 0x23262b, 0); }); k.b(0.075, 0.012, 0.155, 0.02, 0.006, 0.28, 0x16181c, 0.004); k.b(0.075, 0.012, 0.155, 0.16, 0.006, 0.26, 0x2a3a5a, 0.004, [0, 0.3, 0]); });
part('bucket', (k) => { k.p(k.lathe([[0, 0], [0.12, 0], [0.155, 0.28], [0.15, 0.28], [0, 0.02]], 16), 0x2a62a8); k.p(k.tube([[-0.15, 0.27, 0], [-0.1, 0.36, 0.05], [0.1, 0.36, 0.05], [0.15, 0.27, 0]], 0.005, 5), 0x9aa0a6); });
part('phone', (k) => { k.b(0.19, 0.045, 0.2, 0, 0.025, 0, 0x2a2d31, 0.012, [0.12, 0, 0]); k.p(k.tube([[-0.07, 0.07, -0.08], [-0.07, 0.085, 0], [-0.07, 0.07, 0.08]], 0.017, 7), 0x1b1d20); for (let r = 0; r < 4; r++) for (let i = 0; i < 3; i++) k.b(0.018, 0.006, 0.014, 0.01 + i * 0.027, 0.054 - r * 0.003, -0.03 + r * 0.024, 0xd8dadc, 0); });
part('counter', (k) => { // 4 m, the public at +z, wood with a worn top and a raised edge
  k.b(4, 1.1, 0.16, 0, 0.55, 0.42, 0x6a4326, 0.012); k.b(4.1, 0.05, 0.42, 0, 1.125, 0.42, 0x8d5c35, 0.014); k.b(3.96, 0.045, 0.66, 0, 0.8, 0.02, 0x7a4d2c, 0.01); both((s) => k.b(0.12, 1.1, 0.98, s * 1.94, 0.55, 0.01, 0x6a4326, 0.012)); k.b(4.02, 0.12, 0.2, 0, 0.06, 0.42, 0x1e222a, 0.01);
  for (let i = 0; i < 6; i++) { k.b(0.54, 0.72, 0.02, -1.66 + i * 0.664, 0.6, 0.507, 0x7b4e2d, 0.008); k.b(0.42, 0.58, 0.014, -1.66 + i * 0.664, 0.6, 0.517, 0x6a4326, 0.01); }
});
part('bench', (k) => { for (let i = 0; i < 3; i++) { k.b(2.4, 0.032, 0.11, 0, 0.44, -0.13 + i * 0.13, [WOOD, 0x94623a, 0x7d5230][i], 0.006); } for (let i = 0; i < 2; i++) k.b(2.4, 0.11, 0.028, 0, 0.66 + i * 0.15, -0.25 - i * 0.02, [0x94623a, WOOD][i], 0.006, [-0.12, 0, 0]); for (const x of [-1.05, 0, 1.05]) { k.b(0.055, 0.43, 0.055, x, 0.215, 0.13, WOOD2, 0.006); k.b(0.055, 0.88, 0.055, x, 0.44, -0.23, WOOD2, 0.006, [-0.08, 0, 0]); k.b(0.05, 0.06, 0.36, x, 0.39, -0.04, WOOD2, 0.005); } });
part('bars', (k) => { // one 1.3 m length of a cell's front, 2.6 high
  for (let i = 0; i < 10; i++) k.m(k.rod([-0.585 + i * 0.13, 0.03, 0], [-0.585 + i * 0.13, 2.6, 0], 0.011, 7), 0x4b5157); for (const y of [0.08, 1.0, 1.7, 2.56]) k.mb(1.3, 0.05, 0.016, 0, y, 0, 0x454b51); });
part('gate', (k) => { for (let i = 0; i < 7; i++) k.m(k.rod([-0.45 + i * 0.15, 0.1, 0], [-0.45 + i * 0.15, 2.1, 0], 0.011, 7), 0x59605f); for (const y of [0.1, 1.05, 2.1]) k.mb(1.0, 0.05, 0.022, 0, y, 0, 0x4f5654); both((s) => k.mb(0.05, 2.05, 0.03, s * 0.5, 1.1, 0, 0x4f5654)); k.mb(0.16, 0.2, 0.06, 0.42, 1.06, 0.02, 0x3a3f3e, 0.01); k.mb(1.3, 0.05, 0.03, 0, 2.3, 0, 0x454b51); for (let i = 0; i < 10; i++) k.m(k.rod([-0.585 + i * 0.13, 2.3, 0], [-0.585 + i * 0.13, 2.6, 0], 0.011, 6), 0x4b5157); k.m(k.tube([[0.5, 0.98, 0.06], [0.5, 0.9, 0.07], [0.54, 0.86, 0.07], [0.5, 0.82, 0.07]], 0.008, 5), STEEL); k.mb(0.06, 0.07, 0.03, 0.5, 0.8, 0.07, 0xb8912a, 0.008); });
part('mattress', (k) => { k.p(k.box(0.8, 0.13, 1.9, 0, 0.07, 0, 0.05), 0x8a9a86); k.p(k.box(0.5, 0.09, 0.3, 0, 0.17, -0.75, 0.04), 0xb8b4a0); });

// ------------------------------------------------------------------ A bank
part('padseats', (k) => { // 6 m of joined padded seats, 8 places
  k.mb(5.9, 0.06, 0.05, 0, 0.32, 0, 0x5b6167); for (const x of [-2.7, 0, 2.7]) { k.mb(0.06, 0.32, 0.06, x, 0.16, 0, 0x5b6167); k.mb(0.07, 0.03, 0.56, x, 0.02, 0, 0x5b6167, 0.01); }
  for (let i = 0; i < 8; i++) { const x = -2.6 + i * 0.74; k.b(0.66, 0.1, 0.5, x, 0.42, -0.02, 0x27303d, 0.04); k.b(0.66, 0.5, 0.08, x, 0.74, 0.26, 0x27303d, 0.035, [0.12, 0, 0]); } for (let i = 0; i <= 8; i++) { const x = -2.97 + i * 0.74; k.bar([[x, 0.34, 0.18], [x, 0.62, 0.2], [x, 0.64, -0.1], [x, 0.56, -0.18]], 0.012, 0x9aa0a6); }
});
part('teller', (k) => { // 8.8 m of counter, the customers at +z: a wooden front in panels, a stone top, three windows in steel frames
  const L = 8.8; k.b(L, 1.05, 0.66, 0, 0.525, -0.02, WOOD2, 0.012); k.b(L + 0.1, 0.05, 0.9, 0, 1.075, 0, 0x2c2e33, 0.014); k.b(L, 0.12, 0.7, 0, 0.06, -0.01, 0x1b1c1f, 0.006); k.mb(L, 0.03, 0.012, 0, 0.98, 0.318, 0xc9a23a);
  for (let i = 0; i < 9; i++) { k.b(0.86, 0.72, 0.016, -L / 2 + 0.49 + i * 0.977, 0.55, 0.316, 0x6e4528, 0.008); k.b(0.7, 0.56, 0.012, -L / 2 + 0.49 + i * 0.977, 0.55, 0.327, 0x7d5130, 0.01); }
  for (const x of [-4.37, -1.5, 1.5, 4.37]) k.mb(0.06, 1.4, 0.06, x, 1.8, -0.3, 0x6c7278); k.mb(L, 0.07, 0.07, 0, 2.5, -0.3, 0x6c7278);
  for (const x of [-3, 0, 3]) { k.mb(0.56, 0.03, 0.34, x, 1.105, -0.22, 0x9aa0a6, 0.008); k.b(0.4, 0.02, 0.22, x, 1.108, -0.2, 0x1b1c1f, 0); k.m(new THREE.TorusGeometry(0.11, 0.012, 6, 22), 0x9aa0a6, at(x, 1.36, -0.29)); for (let i = 0; i < 7; i++) k.p(k.cyl(0.012, 0.01, 6), 0x3a3f45, at(x + (i ? Math.cos(i) * 0.06 : 0), 1.36 + (i ? Math.sin(i) * 0.06 : 0), -0.283, Math.PI / 2)); k.b(0.3, 0.3, 0.02, x + 0.9, 1.3, -0.26, 0xf4f4f0, 0.003, [-0.2, 0, 0]); }
  k.g(new THREE.PlaneGeometry(L, 1.4).translate(0, 1.8, -0.3), 0xffffff);
});
part('tellerdesk', (k) => { k.b(2.4, 0.04, 0.7, 0, 0.76, 0, 0xb98a5a, 0.008); both((s) => k.b(0.4, 0.72, 0.62, s * 0.95, 0.37, 0, 0x5b6167, 0.01)); k.b(0.24, 0.16, 0.3, 0.55, 0.86, 0, 0x3a3f45, 0.02); k.b(0.2, 0.02, 0.12, 0.55, 0.945, 0.03, 0x1b1c1f, 0); for (let i = 0; i < 6; i++) k.b(0.15, 0.035, 0.075, -0.75 + (i % 3) * 0.17, 0.8 + Math.floor(i / 3) * 0.036, 0.05, [0x7a9a72, 0xb06a4a, 0x6a86a8][i % 3], 0.003, [0, rand(-0.1, 0.1), 0]); });
part('ticket', (k) => { k.b(0.5, 1.25, 0.34, 0, 0.625, 0, 0xe6e9ea, 0.04); k.b(0.5, 0.2, 0.02, 0, 1.12, 0.17, 0x17457f, 0.01); k.b(0.36, 0.26, 0.02, 0, 0.9, 0.172, BLACK, 0.01); k.b(0.3, 0.19, 0.008, 0, 0.91, 0.184, 0x2d7fd0, 0); k.b(0.16, 0.02, 0.02, 0, 0.7, 0.174, BLACK, 0); k.b(0.09, 0.1, 0.004, 0, 0.66, 0.19, 0xfafaf6, 0, [0.25, 0, 0]); });
part('sofa', (k) => { const c = 0x2a2522; k.b(2.2, 0.26, 0.86, 0, 0.27, 0, c, 0.06); both((s) => k.b(0.2, 0.58, 0.88, s * 1.02, 0.36, 0, c, 0.07)); for (let i = 0; i < 3; i++) { k.b(0.6, 0.16, 0.66, -0.62 + i * 0.62, 0.46, 0.08, 0x332d29, 0.055); k.b(0.6, 0.46, 0.2, -0.62 + i * 0.62, 0.7, -0.3, 0x332d29, 0.07, [-0.14, 0, 0]); } both((s) => both((e) => k.post([s * 0.95, 0, e * 0.34], [s * 0.95, 0.15, e * 0.34], 0.02))); });
part('vault', (k) => { // a round steel door in its frame, a wheel and its bolts; the wall behind it at z 0, its middle at y 0
  k.m(new THREE.TorusGeometry(1.12, 0.09, 8, 40), 0x8a9096, at(0, 0, 0.06)); k.m(k.lathe([[0, 0.2], [0.45, 0.2], [0.5, 0.16], [0.98, 0.14], [1.06, 0.08], [1.06, 0]], 44), 0xb4babf, at(0, 0, 0, Math.PI / 2)); for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; k.m(k.cyl(0.04, 0.05, 10), 0x70767c, at(Math.cos(a) * 0.86, Math.sin(a) * 0.86, 0.16, Math.PI / 2)); }
  k.m(new THREE.TorusGeometry(0.3, 0.022, 8, 28), 0xc9a23a, at(0, 0, 0.36)); for (let i = 0; i < 3; i++) k.m(k.rod([-0.42 * Math.cos(i * 1.047), -0.42 * Math.sin(i * 1.047), 0.36], [0.42 * Math.cos(i * 1.047), 0.42 * Math.sin(i * 1.047), 0.36], 0.018, 7), 0xc9a23a); k.m(k.cyl(0.07, 0.2, 14), 0x9aa0a6, at(0, 0, 0.28, Math.PI / 2)); k.m(k.cyl(0.09, 0.05, 18), 0x3a3f45, at(0.62, 0.1, 0.17, Math.PI / 2)); both((s) => k.mb(0.2, 0.34, 0.16, 1.16, s * 0.55, 0.1, 0x70767c, 0.02)); });
part('atm', (k) => { k.b(0.78, 1.85, 0.66, 0, 0.925, 0, 0xd7dbde, 0.05); k.b(0.8, 0.34, 0.68, 0, 1.68, 0.004, 0x17457f, 0.05); k.b(0.6, 0.5, 0.05, 0, 1.24, 0.31, 0x2b3036, 0.02); k.b(0.44, 0.32, 0.02, 0, 1.3, 0.338, BLACK, 0.01); k.b(0.62, 0.05, 0.26, 0, 0.94, 0.38, 0x8f969c, 0.015, [0.14, 0, 0]); for (let r = 0; r < 4; r++) for (let i = 0; i < 3; i++) k.b(0.03, 0.01, 0.024, -0.05 + i * 0.045, 0.99 - r * 0.005, 0.32 + r * 0.035, 0xe8ebed, 0.003, [0.14, 0, 0]); k.b(0.14, 0.03, 0.02, 0.22, 1.02, 0.34, 0x22c55e, 0.004); k.b(0.3, 0.035, 0.02, 0, 0.8, 0.335, BLACK, 0.004); both((s) => k.b(0.02, 0.5, 0.2, s * 0.36, 1.25, 0.42, 0x9aa0a6, 0.008)); });
part('queue', (k) => { k.m(k.lathe([[0, 0.03], [0.05, 0.035], [0.15, 0.012], [0.16, 0]], 18), 0xc9a23a); k.post([0, 0.02, 0], [0, 0.95, 0], 0.024, 0xd4ae48, 12); k.m(k.ball(0.045, 12, 8), 0xd4ae48, at(0, 0.98, 0)); });

await write(all, `${process.argv[2]}/rooms.glb`, { ratio: 0.5 });
