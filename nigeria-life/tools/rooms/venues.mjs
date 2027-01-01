// venues.mjs outdir : what stands in the clubs and lounges, the fashion house and the pharmacy, as rooms.mjs and places.mjs do for
// the rooms before them. Every bottle and packet is made up, and nothing here is from elsewhere.
// node venues.mjs ../../public/models/rooms
import { THREE, TAU, V } from '../kit.mjs';
import { at, bolt, both, finish, part, WAX } from './part.mjs';

let seed = 53;
const rand = (a = 0, b = 1) => ((seed = (seed * 16807) % 2147483647), a + (b - a) * (seed / 2147483647));
const range = (n, fn) => Array.from({ length: n }, (_, i) => fn(i));
const BLACK = 0x141518, DARK = 0x23262b, GOLD = 0xd4a94a, STEEL = 0xc9ced2, NIGHT = 0x1a1216, WALNUT = 0x4a2c1a;
const H = Math.PI / 2;

// ------------------------------------------------------------------ The club and the lounge
/** Bottles as they are told apart across a bar: tall and thin, round-shouldered, square, a champagne's slope */
const SHAPES = [
  [[0, 0], [0.036, 0], [0.038, 0.17], [0.016, 0.225], [0.014, 0.29]], [[0, 0], [0.045, 0], [0.048, 0.12], [0.03, 0.17], [0.015, 0.19], [0.015, 0.25]],
  [[0, 0], [0.052, 0], [0.052, 0.13], [0.018, 0.165], [0.018, 0.22]], [[0, 0], [0.043, 0], [0.044, 0.13], [0.02, 0.23], [0.016, 0.31]],
];
const bottle = (k, x, y, z, kind, c, label, cap) => {
  const line = SHAPES[kind], top = line.at(-1), n = kind === 2 ? 4 : 7, r = line[2][0], h = line[2][1];
  k.p(k.lathe([...line.slice(1), [0, top[1]]], n).rotateY(Math.PI / n), c, at(x, y, z));
  k.p(new THREE.CylinderGeometry(r * 1.03, r * 1.03, h * 0.5, n, 1, true).rotateY(Math.PI / n), label, at(x, y + h * 0.5, z));
  k.p(k.cyl(top[0] * 1.25, kind === 3 ? 0.07 : 0.03, 5), cap, at(x, y + top[1] - (kind === 3 ? 0.02 : 0), z));
};
const DRINKS = [[0, 0xdff0ee, 0x1f4a9c, 0xd0d4d8], [1, 0x9a4a12, 0xe9dcb4, 0x17181b], [3, 0x1c4a2c, 0xe0c060, 0xd4a94a], [2, 0xb8661a, 0x17181b, 0xd4a94a], [0, 0xe8e4d0, 0xb8231c, 0xb8231c], [1, 0x6d2410, 0xd4a94a, 0xd4a94a], [3, 0xd4a94a, 0xf4eedd, 0xd4a94a], [0, 0x6fb7d8, 0xf4f4f0, 0xd0d4d8], [2, 0xe9eef0, 0x17181b, 0x17181b], [1, 0x3a1c0c, 0xb8231c, 0xd4a94a], [3, 0x17181b, 0xd4a94a, 0xd4a94a], [0, 0xe07a9a, 0xf4eedd, 0xd0d4d8]];
part('barback', (k) => { // 2.4 m of the wall behind a bar, its back at z 0: cupboards, a worktop, three lit shelves of bottles
  k.b(2.4, 2.8, 0.05, 0, 1.4, 0.025, NIGHT, 0.004); k.b(2.4, 0.9, 0.42, 0, 0.45, 0.23, WALNUT, 0.008); k.b(2.4, 0.04, 0.48, 0, 0.92, 0.25, 0x1c1d20, 0.01);
  for (let i = 0; i < 4; i++) { k.b(0.55, 0.74, 0.016, -0.9 + i * 0.6, 0.46, 0.445, 0x573520, 0.008); k.mb(0.016, 0.16, 0.02, -0.9 + i * 0.6 + (i % 2 ? -0.22 : 0.22), 0.66, 0.46, GOLD); }
  both((s) => k.b(0.07, 1.86, 0.3, s * 1.165, 1.87, 0.17, WALNUT, 0.008)); k.b(2.4, 0.12, 0.36, 0, 2.76, 0.2, WALNUT, 0.012);
  for (const [r, y] of [1.06, 1.6, 2.14].entries()) {
    // The glow behind the bottles, brightest at the shelf
    for (const [j, c] of [0xffc27a, 0xd98f45, 0x9c5f2a, 0x5f3818].entries()) k.l(new THREE.PlaneGeometry(2.26, 0.125).translate(0, y + 0.075 + j * 0.125, 0.056), c);
    k.b(2.26, 0.028, 0.28, 0, y, 0.18, 0x2a2024, 0.004); k.l(k.box(2.26, 0.012, 0.012, 0, y - 0.006, 0.324, 0), 0xffdca0);
    for (let i = 0; i < 13; i++) { const d = DRINKS[(i * 5 + r * 7) % 12]; bottle(k, -1.06 + i * 0.177 + rand(-0.012, 0.012), y + 0.014, 0.2 + (i % 2) * 0.05, ...d); }
  }
});
part('barfront', (k) => { // 2.4 m of bar, those who drink at +z: fluted walnut, a dark stone top lit from under, a brass rail for the feet
  k.b(2.4, 1.0, 0.5, 0, 0.5, -0.06, 0x24160e, 0.004); for (let i = 0; i < 20; i++) k.p(k.cyl(0.058, 0.84, 8), i % 2 ? WALNUT : 0x532f1b, at(-1.14 + i * 0.12, 0.54, 0.19));
  k.mb(2.4, 0.03, 0.02, 0, 0.965, 0.25, GOLD); k.mb(2.4, 0.03, 0.02, 0, 0.115, 0.25, GOLD); k.b(2.4, 0.1, 0.42, 0, 0.05, 0, BLACK, 0.004);
  k.b(2.4, 0.055, 0.86, 0, 1.075, 0.03, 0x1b1a1e, 0.014); k.l(k.box(2.4, 0.016, 0.014, 0, 1.038, 0.33, 0), 0xffc98a);
  k.bar([[-1.2, 0.2, 0.36], [1.2, 0.2, 0.36]], 0.022, GOLD); for (const x of [-0.8, 0.8]) k.bar([[x, 0.2, 0.36], [x, 0.2, 0.24]], 0.014, GOLD);
});
const tumbler = (k, x, y, z, c = 0xdfeaec, r = 0.032, h = 0.09) => { k.p(k.lathe([[0, 0], [r * 0.85, 0], [r, h], [r * 0.88, h], [r * 0.8, h * 0.66], [0, h * 0.66]], 10), 0xd7e2e6, at(x, y, z)); k.p(new THREE.CircleGeometry(r * 0.86, 10).rotateX(-H), c, at(x, y + h * 0.7, z)); };
const flute = (k, x, y, z, c = 0xe8c050) => { k.p(k.lathe([[0, 0], [0.03, 0], [0.005, 0.01], [0.004, 0.08], [0.02, 0.12], [0.026, 0.21], [0.02, 0.21]], 9), 0xe6eef0, at(x, y, z)); k.p(new THREE.CircleGeometry(0.021, 9).rotateX(-H), c, at(x, y + 0.185, z)); };
const bucket = (k, x, y, z, c = 0xd4a94a) => { // champagne on ice
  k.m(k.lathe([[0, 0], [0.085, 0], [0.11, 0.2], [0.118, 0.205], [0.112, 0.21], [0.1, 0.19], [0, 0.15]], 18), STEEL, at(x, y, z)); for (let i = 0; i < 12; i++) { const a = i * 2.4, r = 0.035 + (i % 3) * 0.022; k.b(0.035, 0.035, 0.035, x + Math.cos(a) * r, y + 0.175, z + Math.sin(a) * r, 0xe6f2f6, 0, [i, i * 2, 0]); }
  const M = at(x, y + 0.06, z, 0, 0.6, 0.28); k.p(k.lathe([[0, 0], [0.043, 0], [0.044, 0.14], [0.02, 0.24], [0.016, 0.3], [0, 0.3]], 10), 0x1c4a2c, M); k.p(k.cyl(0.02, 0.09, 8), c, M.clone().multiply(at(0, 0.27, 0))); k.p(new THREE.CylinderGeometry(0.0455, 0.0455, 0.06, 10, 1, true), c, M.clone().multiply(at(0, 0.12, 0)));
};
part('barthings', (k) => { // on a bar: a beer tap, a shaker and its jigger, limes, glasses waiting
  k.m(k.lathe([[0, 0], [0.09, 0], [0.09, 0.02], [0.04, 0.05], [0.035, 0.34], [0.05, 0.36], [0, 0.38]], 16), GOLD, at(-0.62, 0, -0.1)); for (const s of [-1, 0, 1]) { k.bar([[-0.62 + s * 0.035, 0.3, -0.06], [-0.62 + s * 0.05, 0.3, 0.03], [-0.62 + s * 0.05, 0.25, 0.05]], 0.01, GOLD); k.b(0.03, 0.13, 0.02, -0.62 + s * 0.05, 0.38, 0.0, [0xb8231c, 0x17181b, 0x1f6a3a][s + 1], 0.008); }
  k.m(k.lathe([[0, 0], [0.036, 0], [0.045, 0.15], [0.03, 0.19], [0.022, 0.24], [0, 0.245]], 14), STEEL, at(-0.2, 0, -0.12)); k.m(k.lathe([[0.022, 0], [0.008, 0.04], [0.024, 0.09]], 10), STEEL, at(-0.1, 0, -0.06));
  k.p(k.lathe([[0, 0], [0.05, 0], [0.085, 0.05], [0.08, 0.05], [0, 0.012]], 14), 0xe9e4da, at(0.08, 0, -0.12)); for (let i = 0; i < 6; i++) k.p(k.ball(0.022, 7, 5), i % 3 ? 0x5a9a2c : 0xe0b020, at(0.08 + Math.cos(i) * 0.035, 0.045 + (i > 3 ? 0.02 : 0), -0.12 + Math.sin(i) * 0.035));
  for (let i = 0; i < 6; i++) tumbler(k, 0.34 + (i % 3) * 0.085, 0, -0.16 + Math.floor(i / 3) * 0.085, 0xd7e2e6); k.b(0.44, 0.008, 0.16, 0.0, 0.004, 0.2, DARK, 0); tumbler(k, -0.1, 0.008, 0.2, 0xb8661a); tumbler(k, 0.1, 0.008, 0.19, 0xd0405a, 0.03, 0.12);
});
part('barstool', (k) => { k.m(k.lathe([[0, 0.04], [0.03, 0.04], [0.19, 0.014], [0.2, 0]], 22), GOLD); k.post([0, 0.03, 0], [0, 0.7, 0], 0.022, GOLD, 10); k.m(new THREE.TorusGeometry(0.15, 0.011, 6, 20).rotateX(H), GOLD, at(0, 0.28, 0)); for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU; k.post([0, 0.28, 0], [Math.cos(a) * 0.15, 0.28, Math.sin(a) * 0.15], 0.008, GOLD, 5); } k.p(k.lathe([[0, 0], [0.18, 0], [0.205, 0.03], [0.2, 0.075], [0.15, 0.095], [0, 0.1]], 22), 0x2a1a1e, at(0, 0.7, 0)); });
/** A booth's sofa, its back to -z: channels down the back, three cushions, a brass line along its foot */
const sofa = (k, W, c, back, d2 = 1) => {
  const shadeOf = (f) => new THREE.Color(c).multiplyScalar(f).getHex(), n = Math.round(W / 0.16);
  k.b(W, 0.2, 0.84 * d2, 0, 0.17, 0.02, shadeOf(0.7), 0.02); k.mb(W - 0.06, 0.035, 0.8 * d2, 0, 0.055, 0.02, GOLD); k.b(W - 0.1, 0.05, 0.74 * d2, 0, 0.02, 0.02, BLACK, 0.004);
  const seats = Math.round(W / 0.75); for (let i = 0; i < seats; i++) k.b((W - 0.34) / seats - 0.012, 0.2, 0.62 * d2, -W / 2 + 0.17 + ((W - 0.34) * (i + 0.5)) / seats, 0.355, 0.1 * d2, c, 0.06);
  // (the back is one skin, in channels, rounded over its top)
  k.p(k.sheet([[0.28, 0.085], [back - 0.07, 0.085], [back - 0.015, 0.06], [back, 0.0], [back - 0.02, -0.075], [0.28, -0.085]].map(([y, d]) => range(n * 5 + 1, (i) => { const u = i / 5, f = 1 - Math.abs(2 * (u - Math.floor(u + 1e-6)) - 1) ** 3; return V(-W / 2 + (u * W) / n, y - (d === 0.085 ? 0 : 0.012 * (1 - f)), -0.3 * d2 - (y - 0.28) * 0.09 + d + (d > 0 ? 0.035 * (f - 1) : 0)); })), { crease: 0.9, flip: true }), c);
  both((s) => k.b(0.17, 0.42, 0.78 * d2, s * (W / 2 - 0.085), 0.44, 0.04, shadeOf(0.92), 0.07));
};
part('booth', (k) => { sofa(k, 3.5, 0x4c1a52, 1.1); both((s) => k.b(0.42, 0.3, 0.13, s * 1.2, 0.6, -0.12, s > 0 ? 0xc79a3c : 0x17181b, 0.06, [-0.3, s * 0.1, 0])); });
part('boothsofa', (k) => { sofa(k, 2.2, 0x1f4a4c, 0.98); k.b(0.4, 0.3, 0.13, 0.66, 0.6, -0.12, 0xc79a3c, 0.06, [-0.3, 0.12, 0]); });
part('gloss', (k) => { // a low round table, 0.44 high
  k.m(k.lathe([[0, 0.03], [0.04, 0.03], [0.24, 0.012], [0.25, 0]], 22), GOLD); k.m(k.lathe([[0.03, 0.02], [0.03, 0.34], [0.09, 0.4]], 14), GOLD); k.p(k.lathe([[0, 0.4], [0.44, 0.4], [0.45, 0.415], [0.44, 0.44], [0, 0.44]], 30), 0x17171b); k.m(new THREE.TorusGeometry(0.448, 0.009, 6, 34).rotateX(H), GOLD, at(0, 0.42, 0));
});
part('service', (k) => { // what a table in the lounge has on it once its bottle has come
  bucket(k, 0, 0, -0.06); flute(k, 0.2, 0, 0.08); flute(k, 0.26, 0, -0.08); flute(k, -0.2, 0, 0.1); tumbler(k, -0.27, 0, -0.06, 0xb8661a); k.p(k.lathe([[0, 0], [0.035, 0], [0.04, 0.05], [0.034, 0.05], [0, 0.03]], 12), 0x3a1c10, at(0.04, 0, 0.22)); k.l(k.ball(0.016, 7, 5), 0xffd27a, at(0.04, 0.05, 0.22));
});
part('shisha', (k) => { // stands on a table: the glass base, its stem and tray, the bowl with live coals, the hose laid round
  k.p(k.lathe([[0, 0], [0.085, 0], [0.105, 0.05], [0.09, 0.12], [0.04, 0.19], [0.034, 0.24]], 20), 0x1f6a8a); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; k.b(0.018, 0.07, 0.004, Math.cos(a) * 0.101, 0.07, Math.sin(a) * 0.101, GOLD, 0, [0, H - a, 0]); }
  k.m(k.lathe([[0.036, 0.24], [0.02, 0.27], [0.03, 0.3], [0.014, 0.33], [0.014, 0.42], [0.026, 0.45], [0.012, 0.48], [0.012, 0.53]], 14), GOLD); k.m(k.lathe([[0, 0.53], [0.1, 0.535], [0.115, 0.55], [0.1, 0.545], [0, 0.545]], 22), GOLD); k.p(k.lathe([[0.016, 0.545], [0.02, 0.58], [0.045, 0.61], [0.046, 0.64], [0, 0.63]], 14), 0x8a3f22); for (let i = 0; i < 3; i++) k.l(k.box(0.026, 0.02, 0.026, Math.cos(i * 2.1) * 0.02, 0.65, Math.sin(i * 2.1) * 0.02, 0), [0xff6a1a, 0xff9a3a, 0xd83c10][i]);
  k.p(k.tube([[0.03, 0.29, 0], [0.12, 0.3, 0.02], [0.22, 0.16, 0.08], [0.24, 0.02, 0.16], [0.1, 0.014, 0.26], [-0.1, 0.014, 0.24], [-0.22, 0.014, 0.12]], 0.011, 6), 0x7a1f2c); k.p(k.tube([[-0.22, 0.014, 0.12], [-0.27, 0.02, 0.0], [-0.27, 0.03, -0.12]], 0.013, 6), GOLD);
});
part('smallchops', (k) => { // puff-puff, samosa, spring rolls and gizzards on sticks, on one tray
  k.p(k.lathe([[0, 0], [0.19, 0], [0.22, 0.02], [0.21, 0.022], [0, 0.008]], 26).scale(1, 1, 0.72), 0xf4f1ea); for (let i = 0; i < 11; i++) k.p(k.ball(0.026, 8, 6), [0xa85a20, 0xb8682a, 0x96501c][i % 3], at(-0.1 + (i % 4) * 0.046, 0.03 + Math.floor(i / 8) * 0.034, -0.08 + Math.floor((i % 8) / 4) * 0.046));
  for (let i = 0; i < 5; i++) k.p(k.cyl(0.05, 0.032, 3), i % 2 ? 0xc07a30 : 0xcc8a3c, at(0.1 + (i % 2) * 0.035, 0.026 + i * 0.01, -0.06 + i * 0.03, rand(-0.2, 0.2), i * 1.3, 0)); for (let i = 0; i < 6; i++) k.p(k.cyl(0.014, 0.085, 7), 0xb87430, at(-0.1 + i * 0.03, 0.026, 0.07, H, 0, rand(-0.15, 0.15))); k.p(k.lathe([[0, 0], [0.03, 0], [0.04, 0.03], [0.034, 0.03], [0, 0.02]], 12), 0xf4f1ea, at(0.02, 0.01, 0.02)); k.p(new THREE.CircleGeometry(0.032, 12).rotateX(-H), 0xa8200f, at(0.02, 0.036, 0.02));
});
const speaker = (k, x, y, w, h, d, cones) => { k.b(w, h, d, x, y + h / 2, 0, 0x17181b, 0.02); k.b(w - 0.07, h - 0.07, 0.02, x, y + h / 2, d / 2 + 0.004, 0x26282c, 0.006); for (const [cx, cy, r] of cones) { k.p(k.lathe([[0, 0.012], [r * 0.3, 0.016], [r * 0.34, 0.002], [r * 0.85, 0.018], [r, 0.022], [r * 1.06, 0.014]], 22).rotateX(H), 0x3a3d42, at(x + cx, y + cy, d / 2 + 0.008)); k.p(k.lathe([[0, 0.03], [r * 0.24, 0.024], [r * 0.3, 0.014]], 14).rotateX(H), 0x5b6067, at(x + cx, y + cy, d / 2 + 0.01)); } };
part('stack', (k) => { // two subs, a horn and a mid over them, 2.5 high
  speaker(k, 0, 0, 1.1, 0.66, 0.86, [[0, 0.33, 0.25]]); speaker(k, 0, 0.67, 1.1, 0.66, 0.86, [[0, 0.33, 0.25]]); speaker(k, 0, 1.34, 0.84, 1.14, 0.66, [[0, 0.32, 0.2]]); k.b(0.56, 0.3, 0.04, 0, 2.14, 0.345, BLACK, 0.02); k.b(0.4, 0.17, 0.02, 0, 2.14, 0.37, 0x2f3237, 0.03); both((s) => { k.mb(0.02, 0.16, 0.05, s * 0.56, 0.34, 0, 0x6b7278); k.mb(0.02, 0.16, 0.05, s * 0.56, 1.0, 0, 0x6b7278); });
  both((s) => k.l(new THREE.PlaneGeometry(0.02, 0.62).translate(s * 0.5, 0.33, 0.446), 0x7a2cff)); both((s) => k.l(new THREE.PlaneGeometry(0.02, 0.62).translate(s * 0.5, 1.0, 0.446), 0x7a2cff));
});
part('decks', (k) => { // 3.6 m, the floor at +z, whoever plays behind at -z: two players and a mixer, a laptop, its front a wall of small lights
  k.b(3.6, 0.98, 0.7, 0, 0.5, -0.04, 0x15151a, 0.012); k.b(3.7, 0.05, 0.84, 0, 1.02, -0.02, 0x24252b, 0.012); both((s) => k.mb(0.04, 1, 0.04, s * 1.79, 0.5, 0.33, 0x8a9097));
  for (let i = 0; i < 30; i++) { const tall = 3 + Math.round(3 + 3 * Math.sin(i * 0.9) + 1.6 * Math.sin(i * 2.3)); for (let j = 0; j < 9; j++) { const on = j < tall, c = new THREE.Color().setHSL(0.92 - (i / 30) * 0.42, 1, on ? 0.56 : 0.06); k.l(new THREE.PlaneGeometry(0.088, 0.068).translate(-1.624 + i * 0.112, 0.14 + j * 0.093, 0.32), c.getHex()); } }
  both((s) => { const x = s * 0.62; k.b(0.42, 0.07, 0.5, x, 1.08, -0.06, 0x1b1c20, 0.012); k.p(k.lathe([[0, 0.012], [0.05, 0.012], [0.055, 0.02], [0.13, 0.02], [0.15, 0.012], [0.155, 0]], 26), 0x33363c, at(x, 1.115, 0.0)); k.m(new THREE.TorusGeometry(0.15, 0.006, 5, 28).rotateX(H), STEEL, at(x, 1.125, 0.0)); k.l(new THREE.CircleGeometry(0.045, 16).rotateX(-H), 0x2fb6ff, at(x, 1.1365, 0)); k.b(0.3, 0.02, 0.12, x, 1.135, -0.24, BLACK, 0.004, [0.4, 0, 0]); k.l(new THREE.PlaneGeometry(0.27, 0.085).rotateX(-H).rotateY(Math.PI), 0x1f86d8, at(x, 1.149, -0.245, 0.4)); for (let i = 0; i < 6; i++) k.l(k.box(0.03, 0.006, 0.02, x - 0.13 + i * 0.05, 1.118, 0.21, 0), [0xff3a4a, 0xffb02a, 0x3aff7a, 0x2fb6ff, 0xb04aff, 0xff3a9a][i]); });
  k.b(0.34, 0.1, 0.44, 0, 1.095, -0.04, 0x202126, 0.012); for (let i = 0; i < 4; i++) { for (let j = 0; j < 4; j++) k.p(k.cyl(0.011, 0.018, 8), 0xc9ced2, at(-0.12 + i * 0.08, 1.153, 0.13 - j * 0.055)); k.b(0.008, 0.004, 0.11, -0.12 + i * 0.08, 1.147, -0.16, BLACK, 0); k.b(0.026, 0.014, 0.014, -0.12 + i * 0.08, 1.153, -0.13 - (i % 3) * 0.025, 0xe6e8ea, 0.002); }
  k.b(0.36, 0.016, 0.25, 1.22, 1.06, -0.02, 0x9aa0a6, 0.006); k.b(0.36, 0.24, 0.012, 1.22, 1.18, 0.14, 0x9aa0a6, 0.006, [0.25, 0, 0]); k.l(new THREE.PlaneGeometry(0.33, 0.2).rotateY(Math.PI), 0x2a5f9a, at(1.22, 1.18, 0.131, 0.25)); k.p(k.tube(range(13, (i) => { const a = (i / 12) * Math.PI; return [-1.2 + Math.cos(a) * 0.09, 1.06 + Math.sin(a) * 0.02, -0.06 + Math.sin(a) * 0.1]; }), 0.012, 6), BLACK); both((s) => k.p(k.cyl(0.042, 0.035, 14), 0x2a2d31, at(-1.2 + s * 0.09, 1.065, -0.07))); bottle(k, -1.5, 1.045, -0.1, 0, 0xbfe3f2, 0x2a6fb0, 0x2a6fb0);
});
part('truss', (k) => { // 9 m along x, hung from the ceiling: four tubes braced, its middle at y 0
  both((s) => both((e) => k.post([-4.5, s * 0.14, e * 0.14], [4.5, s * 0.14, e * 0.14], 0.022, 0x8a9097, 6))); for (let i = 0; i < 18; i++) { const x = -4.5 + i * 0.5, u = i % 2 ? 1 : -1; both((e) => k.post([x, -u * 0.14, e * 0.14], [x + 0.5, u * 0.14, e * 0.14], 0.01, 0x8a9097, 4)); k.post([x, -0.14, -u * 0.14], [x + 0.5, -0.14, u * 0.14], 0.01, 0x8a9097, 4); } both((s) => k.post([s * 3.2, 0.14, 0], [s * 3.2, 0.5, 0], 0.01, 0x3a3f45, 5));
});
part('wash', (k) => { // a lamp under a truss at y 0: yoke, head and lens, looking down at the floor
  k.b(0.24, 0.1, 0.2, 0, -0.2, 0, 0x1b1c20, 0.02); both((s) => k.b(0.035, 0.28, 0.1, s * 0.13, -0.38, 0, 0x1b1c20, 0.012)); k.p(k.lathe([[0, -0.15], [0.1, -0.15], [0.115, -0.05], [0.09, 0.13], [0, 0.15]], 16), 0x24262b, at(0, -0.46, 0, 0.35)); k.l(new THREE.CircleGeometry(0.085, 16).rotateX(H).translate(0, -0.153, 0), 0xfff0ff, at(0, -0.46, 0, 0.35));
});
part('velvetrope', (k) => { k.p(k.tube(range(9, (i) => { const u = i / 8; return [-0.56 + u * 1.12, 0.88 - Math.sin(u * Math.PI) * 0.17, 0]; }), 0.021, 7), 0x8c1426); both((s) => k.bar([[s * 0.56, 0.88, 0], [s * 0.6, 0.9, 0]], 0.014, GOLD)); });
part('doordesk', (k) => { // 2.6 m, whoever is coming in at +z: padded front, a lit foot, a screen, the card machine and the stamp
  k.b(2.6, 1.0, 0.84, 0, 0.5, -0.02, NIGHT, 0.012); for (let i = 0; i < 13; i++) both((s) => k.b(0.19, 0.19, 0.05, -1.17 + i * 0.195, s > 0 ? 0.9 : 0.24 + 0.05, 0.41, 0x2a1a30, 0.05)); k.b(2.7, 0.05, 0.96, 0, 1.025, 0, 0x1b1a1e, 0.014); k.l(k.box(2.5, 0.014, 0.014, 0, 0.992, 0.452, 0), 0xb78aff); k.l(k.box(2.5, 0.014, 0.014, 0, 0.05, 0.42, 0), 0xb78aff);
  k.b(0.4, 0.27, 0.02, -0.5, 1.26, -0.1, BLACK, 0.008, [0.12, 0, 0]); k.b(0.05, 0.1, 0.04, -0.5, 1.08, -0.08, BLACK, 0.006); k.l(new THREE.PlaneGeometry(0.36, 0.23).rotateY(Math.PI), 0x6aa0d8, at(-0.5, 1.26, -0.113, 0.12)); k.b(0.085, 0.05, 0.18, 0.15, 1.085, 0.2, 0x2a2d31, 0.014, [0.14, 0, 0]); k.l(k.box(0.06, 0.003, 0.05, 0.15, 1.116, 0.15, 0, [0.14, 0, 0]), 0x9fe0b0); k.b(0.3, 0.1, 0.24, 0.65, 1.1, -0.1, 0x33363c, 0.012); k.p(k.cyl(0.022, 0.06, 10), 0x8c1426, at(0.42, 1.09, 0.1)); for (let i = 0; i < 12; i++) k.b(0.19, 0.003, 0.018, 0.95, 1.053 + i * 0.003, 0.16, [0xff3a9a, 0xffd02a][i % 2], 0, [0, rand(-0.1, 0.1), 0]);
});
part('pendant', (k) => { k.post([0, 0, 0], [0, -2.7, 0], 0.006, BLACK, 5); k.m(k.lathe([[0.02, 0.06], [0.05, 0.04], [0.13, -0.07], [0.16, -0.16], [0.154, -0.16], [0.12, -0.07], [0.04, 0.02]], 22), GOLD, at(0, -2.7, 0)); k.l(k.ball(0.055, 12, 8), 0xffdfa6, at(0, -2.78, 0)); });
part('litfloor', (k) => { // 6 by 4 m of black gloss squares, light in the seams between them
  k.b(6.1, 0.03, 4.1, 0, 0.015, 0, 0x0c0c10, 0.004); k.l(new THREE.PlaneGeometry(6, 4).rotateX(-H).translate(0, 0.0315, 0), 0x7a35d8); for (let x = 0; x < 6; x++) for (let z = 0; z < 4; z++) k.m(k.box(0.972, 0.012, 0.972, -2.5 + x, 0.034, -1.5 + z, 0), (x + z) % 2 ? 0x2a2a33 : 0x1e1e26);
});
part('wallpanel', (k) => { // 3.6 m of padded wall over a booth, its back at z 0: tall cushions between brass, a lamp at either end
  k.b(3.6, 1.5, 0.03, 0, 1.95, 0.015, NIGHT, 0); for (let i = 0; i < 9; i++) k.p(k.sheet(range(3, (r) => range(5, (j) => { const u = -1 + j / 2; return V(-1.6 + i * 0.4 + u * 0.19, 1.24 + r * 0.71, 0.03 + 0.06 * (1 - u * u)); })), { crease: 1.2 }), i % 2 ? 0x4a1d55 : 0x3d1747);
  both((s) => { k.mb(3.6, 0.025, 0.05, 0, 1.95 + s * 0.74, 0.04, GOLD); k.mb(0.07, 0.3, 0.05, s * 1.4, 2.0, 0.11, GOLD); k.l(k.cyl(0.05, 0.34, 9).translate(s * 1.4, 2.0, 0.17), 0xffd9a0); });
});
part('neonsign', (k) => { // on a wall behind it, its middle at y 0: a dark round board with a palm and a glass drawn on it in light
  k.p(k.cyl(0.82, 0.03, 32).rotateX(H), 0x120c16, at(0, 0, 0.015)); k.l(new THREE.TorusGeometry(0.78, 0.016, 5, 40), 0xff4aa0, at(0, 0, 0.05)); const tube = (pts, c) => k.l(k.tube(pts.map(([x, y]) => [x, y, 0.06]), 0.015, 5), c);
  tube([[-0.34, -0.5], [-0.3, -0.2], [-0.2, 0.12]], 0xffb45a); for (const [x, y, d] of [[-0.62, 0.0, 0.16], [-0.56, 0.32, 0.12], [-0.22, 0.52, 0.06], [0.1, 0.36, 0.12], [0.2, 0.06, 0.16]]) tube([[-0.2, 0.12], [(x - 0.2) / 2, (y + 0.12) / 2 + d], [x, y]], 0x3affa0);
  tube([[0.1, -0.12], [0.5, -0.12], [0.3, -0.36], [0.1, -0.12]], 0x4ad8ff); tube([[0.3, -0.36], [0.3, -0.56]], 0x4ad8ff); tube([[0.18, -0.56], [0.42, -0.56]], 0x4ad8ff); tube([[0.34, -0.2], [0.52, 0.1]], 0xffe07a);
});
// A metre of lit tube on a wall behind it
part('neonpink', (k) => k.l(k.box(1, 0.045, 0.03, 0, 0, 0.02, 0), 0xff4aa0));
part('mirrorball', (k) => { k.post([0, 0, 0], [0, -0.4, 0], 0.008, STEEL, 5); const g = new THREE.SphereGeometry(0.3, 18, 11).toNonIndexed(); g.computeVertexNormals(); k.m(g, 0xa4b0ba, at(0, -0.7, 0)); });

// ------------------------------------------------------------------ The fashion house
part('cuttingtable', (k) => { // 3.6 by 1.6, its top at 0.9: cloth laid and chalked, the pieces cut from it, shears, tape and a long rule
  for (let i = 0; i < 8; i++) k.b(3.6, 0.045, 0.196, 0, 0.872, -0.7 + i * 0.2, i % 3 ? 0xa87444 : 0x9c683a, 0.005); both((s) => both((e) => k.b(0.1, 0.85, 0.1, s * 1.68, 0.425, e * 0.7, 0x6d4426, 0.01))); both((s) => { k.b(3.3, 0.12, 0.04, 0, 0.79, s * 0.72, 0x7a4d2c, 0.006); k.b(0.04, 0.12, 1.4, s * 1.7, 0.79, 0, 0x7a4d2c, 0.006); }); k.b(3.3, 0.03, 1.3, 0, 0.22, 0, 0x8a5730, 0.006);
  for (let i = 0; i < 6; i++) bolt(k, -1.3 + i * 0.52, 0.236, 0.2, 0.46, 0.13, 0.5, i * 3 + 1);
  const cloth = (x, z, w, d, c, hang) => { k.p(k.sheet([-0.5, -0.25, 0, 0.25, 0.5].map((t) => range(13, (j) => { const u = -0.5 + j / 12; return V(x + u * w, 0.9 + Math.sin(j * 2.1 + t * 9) * 0.004 + (Math.abs(u) > 0.49 ? 0 : 0.002), z + t * d); })), { crease: 1, flip: true }), c); if (hang) k.p(k.sheet([0, 0.5, 1].map((t) => range(13, (j) => V(x + (-0.5 + j / 12) * w, 0.905 - t * 0.5, z + d / 2 + 0.01 + Math.sin(j * 1.8) * 0.03 * t))), { crease: 1, flip: true }), new THREE.Color(c).multiplyScalar(0.92).getHex()); };
  cloth(-0.75, 0.05, 1.7, 1.5, 0x5a2a86, true); cloth(1.0, -0.15, 1.1, 1.1, 0xd9a11c, false);
  const chalk = (pts) => k.p(k.tube(pts.map(([x, z]) => [x, 0.909, z]), 0.004, 4), 0xf4eedd); chalk([[-1.35, 0.5], [-1.32, -0.1], [-1.2, -0.42], [-0.98, -0.5], [-0.8, -0.42], [-0.72, -0.1], [-0.68, 0.5], [-1.35, 0.5]]); chalk([[-0.5, 0.5], [-0.42, -0.2], [-0.22, -0.45], [-0.02, -0.2], [0.06, 0.5], [-0.5, 0.5]]);
  both((s) => { k.m(k.box(0.018, 0.005, 0.2, 0.28 + s * 0.016, 0.912, 0.3, 0, [0, s * 0.13, 0]), STEEL); k.p(new THREE.TorusGeometry(0.03, 0.008, 5, 14).rotateX(H), BLACK, at(0.28 - s * 0.035, 0.914, 0.44)); });
  k.b(1.0, 0.006, 0.05, 1.0, 0.912, 0.5, 0xd9b36a, 0); for (let i = 0; i < 20; i++) k.b(0.003, 0.002, i % 5 ? 0.014 : 0.028, 0.53 + i * 0.05, 0.917, 0.486, BLACK, 0); k.p(k.tube(range(22, (i) => { const a = i * 0.55, r = 0.05 + i * 0.006; return [1.35 + Math.cos(a) * r, 0.912 + (i % 2) * 0.003, 0.15 + Math.sin(a) * r * 0.8]; }), 0.006, 4), 0xf0d21c); k.p(k.ball(0.045, 12, 8), 0xb8231c, at(0.62, 0.935, 0.28).multiply(new THREE.Matrix4().makeScale(1, 0.75, 1))); for (let i = 0; i < 7; i++) k.p(k.ball(0.006, 5, 4), [0xf4f4f0, 0x2a6fb0, 0xf0c030][i % 3], at(0.62 + Math.cos(i * 1.7) * 0.025, 0.972 - (i % 3) * 0.005, 0.28 + Math.sin(i * 1.7) * 0.025));
});
part('sewing', (k) => { // the black machine on its treadle table, whoever sews at -z, a stool drawn up
  k.b(1.06, 0.04, 0.48, 0, 0.74, 0, 0x8a5730, 0.01); both((s) => { const x = s * 0.4; k.p(k.tube([[x, 0.72, -0.16], [x - s * 0.02, 0.4, 0.0], [x, 0.03, -0.2]], 0.018, 6), 0x1f2226); k.p(k.tube([[x, 0.72, 0.16], [x - s * 0.02, 0.4, 0.0], [x, 0.03, 0.2]], 0.018, 6), 0x1f2226); k.b(0.05, 0.03, 0.46, x, 0.015, 0, 0x1f2226, 0.008); }); k.b(0.8, 0.03, 0.03, 0, 0.4, 0.0, 0x1f2226, 0.006); k.b(0.34, 0.02, 0.24, 0, 0.12, -0.04, 0x1f2226, 0.006, [0.16, 0, 0]); k.p(new THREE.TorusGeometry(0.15, 0.014, 6, 24).rotateY(H), 0x1f2226, at(0.34, 0.33, 0.06)); k.p(new THREE.TorusGeometry(0.15, 0.003, 4, 20).rotateY(H), 0x6b4028, at(0.36, 0.55, 0.06));
  k.b(0.44, 0.04, 0.18, 0.02, 0.78, 0.03, 0x17181b, 0.014); k.b(0.1, 0.24, 0.1, 0.18, 0.9, 0.03, 0x17181b, 0.035); k.b(0.38, 0.085, 0.085, 0.03, 1.03, 0.03, 0x17181b, 0.035); k.b(0.085, 0.16, 0.1, -0.15, 0.985, 0.03, 0x17181b, 0.03); k.post([-0.15, 0.8, 0.03], [-0.15, 0.92, 0.03], 0.006); k.mb(0.04, 0.008, 0.05, -0.15, 0.805, 0.03); k.m(k.cyl(0.06, 0.025, 18), STEEL, at(0.265, 1.02, 0.03, 0, 0, H)); k.m(new THREE.CircleGeometry(0.03, 14), GOLD, at(-0.15, 1.0, 0.0835)); k.mb(0.22, 0.01, 0.003, 0.04, 1.045, 0.074, GOLD); k.mb(0.22, 0.004, 0.003, 0.04, 1.015, 0.074, GOLD); k.mb(0.3, 0.004, 0.003, 0.02, 0.785, 0.121, GOLD);
  for (let i = 0; i < 2; i++) k.p(k.cyl(0.02, 0.05, 10), [0xb8231c, 0xf0c030][i], at(0.06 + i * 0.09, 1.1, 0.03)); k.p(k.sheet(range(6, (r) => range(9, (j) => V(-0.5 + j * 0.05 + (r > 3 ? 0 : 0), r < 4 ? 0.765 + Math.sin(j + r) * 0.005 : 0.765 - (r - 3) * 0.16, 0.0 + r * 0.075 - (r > 3 ? (r - 3) * 0.06 : 0)))), { crease: 1, flip: true }), 0xd9457a);
  k.p(k.cyl(0.17, 0.035, 18), 0x8a5730, at(0.02, 0.5, -0.5)); for (let i = 0; i < 4; i++) { const a = (i + 0.5) * H; k.p(k.rod([0.02 + Math.cos(a) * 0.1, 0.49, -0.5 + Math.sin(a) * 0.1], [0.02 + Math.cos(a) * 0.17, 0, -0.5 + Math.sin(a) * 0.17], 0.016, 6), 0x6d4426); }
});
/** A body of cloth down a form: [height, half width, half depth, how deep its folds are] from the top; `dots` a figure printed on it */
const robe = (k, rings, c, { n = 30, folds = 9, x = 0, z = 0, dots } = {}) => {
  const pt = ([y, w, d, f = 0], a, out = 0) => { const r = 1 + f * Math.sin(a * folds + y * 1.5); return V(x + Math.cos(a) * (w * r + out), y, z + Math.sin(a) * (d * r + out)); };
  k.p(k.sheet(rings.map((r) => range(n + 1, (i) => pt(r, -(i / n) * TAU))), { crease: 1.1, flip: true }), c);
  if (dots) for (let i = 0; i < rings.length - 1; i++) { const [p, q] = [rings[i], rings[i + 1]], rows = Math.max(1, Math.round((p[0] - q[0]) / dots.every)); for (let r = 0; r < rows; r++) { const t = (r + 0.5) / rows, mid = p.map((v, j) => v + ((q[j] ?? 0) - v) * t), round = Math.max(5, Math.round((mid[1] + mid[2]) * Math.PI / dots.every)); for (let j = 0; j < round; j++) { const a = ((j + (r % 2) / 2) / round) * TAU, m = pt(mid, a, 0.004), o = pt(mid, a, 0.1); k.p(new THREE.CircleGeometry(dots.size, dots.sides ?? 8), dots.colours[(r + j) % dots.colours.length], new THREE.Matrix4().lookAt(o, m, V(0, 1, 0)).setPosition(m)); } } }
};
const stand = (k, skin = 0xd9c4a0) => { k.p(k.lathe([[0, 0.05], [0.03, 0.05], [0.17, 0.02], [0.18, 0]], 20), 0x3a2414); k.post([0, 0.03, 0], [0, 0.9, 0], 0.018, 0x3a2414, 8); k.p(k.lathe([[0.1, 1.4], [0.062, 1.5], [0.058, 1.6], [0, 1.6]], 16), skin); k.p(k.lathe([[0.06, 1.6], [0.064, 1.625], [0, 1.64]], 16), 0x3a2414); };
part('formagbada', (k) => { // the great robe over its kaftan, gold thread down the breast, a cap set on the form
  stand(k); both((s) => k.p(k.tube([[s * 0.1, 0.72, 0], [s * 0.11, 0.3, 0.01], [s * 0.11, 0.09, 0.01]], 0.075, 12), 0xe4e4dc));
  robe(k, [[1.52, 0.09, 0.08], [1.47, 0.22, 0.12], [1.4, 0.36, 0.16, 0.02], [1.2, 0.47, 0.2, 0.06], [0.95, 0.52, 0.22, 0.09], [0.7, 0.54, 0.24, 0.1], [0.5, 0.53, 0.25, 0.11], [0.5, 0.4, 0.17, 0.1], [1.2, 0.3, 0.12, 0]], 0xf0eee6, { n: 44, folds: 8 });
  k.p(k.sheet(range(7, (r) => range(7, (j) => { const t = r / 6, u = -1 + j / 3; return V(u * (0.055 + t * 0.07), 1.475 - t * 0.5, 0.137 + Math.sqrt(t) * 0.105 - u * u * 0.02); })), { crease: 1, flip: true }), 0xc79a3c); for (let i = 0; i < 9; i++) both((s) => k.p(new THREE.TorusGeometry(0.02, 0.004, 4, 10), 0xf6e6b0, at(s * 0.036, 1.43 - i * 0.05, 0.142 + Math.sqrt((0.045 + i * 0.05) / 0.5) * 0.105, -0.17))); k.p(k.tube(range(15, (i) => { const a = Math.PI * (i / 14); return [Math.cos(a) * 0.11, 1.5 - Math.sin(a) * 0.05, Math.sin(a) * 0.1 + 0.01]; }), 0.006, 5), 0xc79a3c);
  k.p(k.lathe([[0.104, 0], [0.108, 0.1], [0.085, 0.13], [0, 0.125]], 22), 0xf0eee6, at(0, 1.6, 0, 0.04, 0, -0.1)); k.p(new THREE.TorusGeometry(0.107, 0.005, 4, 22).rotateX(H), 0xc79a3c, at(0, 1.62, 0, 0.04, 0, -0.1));
});
part('formgown', (k) => { // an owambe gown in wax print: close to the knee, flared from there, full sleeves
  const [a, b, c] = WAX[1]; stand(k); robe(k, [[1.44, 0.15, 0.1], [1.36, 0.19, 0.13], [1.24, 0.17, 0.14], [1.08, 0.125, 0.1], [0.9, 0.19, 0.155], [0.55, 0.145, 0.125], [0.42, 0.18, 0.16, 0.05], [0.12, 0.36, 0.32, 0.12], [0.06, 0.38, 0.34, 0.13]], a, { n: 40, folds: 10, dots: { every: 0.085, size: 0.025, sides: 7, colours: [b, c] } });
  both((s) => { k.p(k.ball(0.11, 14, 10), a, at(s * 0.235, 1.36, 0, 0, 0, s * 0.3).multiply(new THREE.Matrix4().makeScale(0.95, 1.25, 0.95))); for (let i = 0; i < 9; i++) { const q = i * 2.1, y = -0.07 + (i % 4) * 0.045, R = Math.sqrt(1 - (y / 0.135) ** 2) * 0.106; k.p(new THREE.CircleGeometry(0.02, 7), i % 2 ? b : c, at(s * 0.235 + Math.sin(q) * R, 1.36 + y, Math.cos(q) * R, 0, q)); } }); k.p(k.tube(range(17, (i) => { const t = (i / 16) * TAU; return [Math.cos(t) * 0.128, 1.08, Math.sin(t) * 0.103]; }), 0.014, 6), 0xd9781c);
});
part('formkaftan', (k) => { // a green kaftan and its trousers, white thread at the neck and down the front
  const c = 0x1c5a3c; stand(k); both((s) => k.p(k.tube([[s * 0.09, 0.75, 0], [s * 0.1, 0.3, 0], [s * 0.1, 0.07, 0.01]], 0.07, 12), c)); robe(k, [[1.5, 0.08, 0.075], [1.46, 0.19, 0.11], [1.36, 0.225, 0.13], [1.1, 0.2, 0.135, 0.01], [0.8, 0.23, 0.15, 0.03], [0.55, 0.25, 0.165, 0.05], [0.55, 0.2, 0.12, 0.04]], c, { n: 32, folds: 7 });
  both((s) => k.p(k.tube([[s * 0.18, 1.42, 0], [s * 0.26, 1.32, 0.01], [s * 0.29, 1.05, 0.02], [s * 0.285, 0.8, 0.05]], 0.058, 12), c)); k.p(k.tube(range(13, (i) => { const a = Math.PI * (i / 12); return [Math.cos(a) * 0.088, 1.5 - Math.sin(a) * 0.03, Math.sin(a) * 0.092]; }), 0.009, 5), 0xf0eee6); k.b(0.05, 0.36, 0.008, 0, 1.29, 0.135, 0xf0eee6, 0, [-0.06, 0, 0]); for (let i = 0; i < 5; i++) k.p(k.ball(0.01, 6, 5), GOLD, at(0, 1.43 - i * 0.07, 0.136 + i * 0.002)); k.b(0.09, 0.1, 0.006, 0.1, 1.3, 0.125, 0x17492f, 0, [0, 0.3, 0]);
});
part('clothrack', (k) => { // 2.4 m of cubby holes against a wall behind it, rolls and folded lengths of every cloth
  k.b(2.4, 2.1, 0.03, 0, 1.05, 0.015, 0xd9cdb8, 0.003); for (const x of [-1.18, -0.39, 0.39, 1.18]) k.b(0.035, 2.1, 0.44, x, 1.05, 0.22, 0xb58a5a, 0.006); for (const y of [0.06, 0.48, 0.9, 1.32, 1.74, 2.09]) k.b(2.4, 0.03, 0.44, 0, y, 0.22, 0xb58a5a, 0.006);
  for (let r = 0; r < 5; r++) for (let c = 0; c < 3; c++) { const x = -0.785 + c * 0.785, y = 0.075 + r * 0.42; if ((r + c) % 2) for (let i = 0; i < 4; i++) bolt(k, x + rand(-0.02, 0.02), y + i * 0.083, 0.23, 0.6, 0.08, 0.34, r * 3 + c * 2 + i); else for (let i = 0; i < 5; i++) { const px = x - 0.26 + (i % 3) * 0.24 + (i > 2 ? 0.12 : 0), py = y + 0.075 + (i > 2 ? 0.13 : 0), q = WAX[(r * 2 + c + i * 3) % 8]; k.p(k.cyl(0.072, 0.38, 12), q[0], at(px, py, 0.25, H)); k.p(new THREE.CircleGeometry(0.02, 8), 0xe6dcc4, at(px, py, 0.4415)); k.p(new THREE.RingGeometry(0.036, 0.046, 12), q[1], at(px, py, 0.441)); } }
});
part('garments', (k) => { // 2 m of rail on its wheels along x, finished clothes waiting for their owners
  both((s) => { k.post([s * 0.98, 0.08, 0], [s * 0.98, 1.62, 0], 0.016); k.post([s * 0.98, 0.1, -0.24], [s * 0.98, 0.1, 0.24], 0.016); both((e) => k.p(k.cyl(0.03, 0.02, 10), BLACK, at(s * 0.98, 0.03, e * 0.22, 0, 0, H))); }); k.post([-0.98, 1.62, 0], [0.98, 1.62, 0], 0.016); k.post([-0.98, 0.1, 0], [0.98, 0.1, 0], 0.012);
  const C = [0xf0eee6, 0x1f3f7a, 0x8c1426, 0x1d7a4a, 0x17181b, 0xd9a11c, 0x6d2f79, 0x9fc4d8, 0xb8661a, 0x0f7f8a, 0xe9e2cd, 0xa02a24]; for (let i = 0; i < 12; i++) { const x = -0.86 + i * 0.157, c = C[i], L = [1.05, 1.2, 0.95, 1.25][i % 4]; k.m(k.tube([[x, 1.63, 0], [x, 1.58, 0], [x, 1.55, 0]], 0.004, 4), STEEL); both((s) => k.p(k.rod([x, 1.55, 0], [x, 1.5, s * 0.19], 0.008, 5), 0x6b4028));
    k.p(k.sheet([[0, 0.05, 0.008], [0.05, 0.2, 0.035], [0.3, 0.19, 0.05], [0.7, 0.21, 0.05], [1, 0.23, 0.045]].map(([t, w, d]) => range(17, (j) => { const a = -(j / 16) * TAU; return V(x + Math.sin(a) * d * (1 + 0.25 * Math.sin(a * 6) * t), 1.545 - t * L, Math.cos(a) * w); })), { crease: 1.1, flip: false }), c); if (i % 3 === 1) for (let r = 0; r < 6; r++) k.b(0.004, 0.02, 0.06, x + 0.052, 1.4 - r * 0.05, 0, GOLD, 0); }
});
part('threefold', (k) => { // a tailor's mirror in three leaves, 1.8 wide, facing +z
  for (const [x, z, a, w] of [[0, 0, 0, 0.8], [-0.66, 0.17, 0.62, 0.6], [0.66, 0.17, -0.62, 0.6]]) { const M = (q) => at(x, 1.05, z, 0, a).multiply(q); k.p(k.box(w, 2.0, 0.04, 0, 0, 0, 0.012), 0x6d4426, M(at(0, 0, 0))); k.mirror(new THREE.PlaneGeometry(w - 0.1, 1.86), 0xffffff, M(at(0, 0, 0.022))); both((s) => k.p(k.box(0.05, 0.05, 0.3, 0, 0, 0, 0.01), 0x6d4426, M(at(s * (w / 2 - 0.06), -1.02, 0)))); }
});
part('ironboard', (k) => { // 1.3 long along x, an iron left standing, a shirt half done
  k.p(k.sheet([0.86, 0.885].map((y) => range(25, (i) => { const a = -(i / 24) * TAU, x = Math.cos(a) * 0.65, t = Math.max(0, x / 0.65); return V(x, y, Math.sin(a) * 0.19 * (1 - 0.55 * t * t)); })), { crease: 1, flip: true }), 0x9fb8c8); k.p(k.sheet([0.001, 1].map((r) => range(25, (i) => { const a = (i / 24) * TAU, x = Math.cos(a) * 0.65, t = Math.max(0, x / 0.65); return V(x * r, 0.886, Math.sin(a) * 0.19 * (1 - 0.55 * t * t) * r); })), { crease: 1, flip: true }), 0xb9cddb);
  both((s) => { k.bar([[-0.45, 0.86, s * 0.1], [0.42, 0.02, s * 0.14]], 0.011); k.bar([[0.4, 0.86, s * 0.08], [-0.42, 0.02, s * 0.14]], 0.011); }); k.b(0.34, 0.012, 0.3, 0.1, 0.895, 0.02, 0xf4f4f0, 0.004, [0, 0.2, 0]); k.p(k.sheet([[0, 1], [0.05, 0.92], [0.07, 0.3]].map(([y, r]) => range(13, (i) => { const a = -(i / 12) * TAU, x = Math.cos(a); return V(-0.4 + y, 1.0 + x * 0.11 * r, Math.sin(a) * 0.055 * r * (x > 0.2 ? 1.25 - x * 0.9 : 1)); })), { crease: 1, flip: false }), 0x2a5f9a); k.p(k.tube([[-0.36, 1.07, 0], [-0.29, 1.06, 0], [-0.28, 0.96, 0], [-0.33, 0.92, 0]], 0.014, 6), BLACK);
});
part('styles', (k) => { // 2.2 m of framed plates on a wall behind it, its middle at y 0: what can be sewn, drawn on figures
  for (let i = 0; i < 3; i++) { const x = -0.76 + i * 0.76; k.b(0.66, 0.96, 0.03, x, 0, 0.015, 0x3a2414, 0.008); const flat = (g, c, n, px = 0, py = 0) => k.p(g, c, at(x + px, py, 0.032 + n * 0.0012)); flat(new THREE.PlaneGeometry(0.6, 0.9), [0xf4ead6, 0xe6eef0, 0xf2e4e6][i], 0);
    for (const s of [-1, 1]) { const px = s * 0.14, g = (pts) => { const q = new THREE.Shape(); pts.forEach(([a, b], j) => (j ? q.lineTo(a, b) : q.moveTo(a, b))); return new THREE.ShapeGeometry(q); }, cl = WAX[(i * 2 + (s > 0 ? 1 : 0) + 2) % 8]; flat(new THREE.CircleGeometry(0.034, 14), 0x5a351f, 2, px, 0.3); flat(g([[-0.014, 0.28], [0.014, 0.28], [0.014, 0.24], [-0.014, 0.24]]), 0x5a351f, 1, px); flat(new THREE.CircleGeometry(0.036, 14, 0, Math.PI), cl[1], 3, px, 0.31);
      flat(g(i === 0 ? [[-0.03, 0.25], [0.03, 0.25], [0.13, 0.17], [0.13, -0.16], [-0.13, -0.16], [-0.13, 0.17]] : i === 1 ? [[-0.05, 0.25], [0.05, 0.25], [0.035, 0.06], [0.06, -0.06], [0.04, -0.2], [0.11, -0.38], [-0.11, -0.38], [-0.04, -0.2], [-0.06, -0.06], [-0.035, 0.06]] : [[-0.06, 0.25], [0.06, 0.25], [0.08, -0.12], [-0.08, -0.12]]), cl[0], 2, px); if (i !== 1) for (const e of [-1, 1]) flat(new THREE.PlaneGeometry(0.045, 0.26), cl[0], 1, px + e * 0.032, -0.25); for (let j = 0; j < 4; j++) flat(new THREE.CircleGeometry(0.011, 8), cl[1], 3, px + (i ? (j % 2 ? 0.018 : -0.018) : 0), 0.2 - j * 0.07); } }
});

// ------------------------------------------------------------------ The pharmacy
part('medshelf', (k) => { // 2.2 m against a wall behind it: white boards at 0.84, 1.14, 1.44, 1.74, drawers under them, a lit band over
  const [W, D] = [2.2, 0.4]; k.b(W, 2.3, 0.03, 0, 1.15, 0.015, 0xeef2f0, 0.003); both((s) => k.b(0.03, 2.3, D, s * (W / 2 - 0.015), 1.15, D / 2, 0xf6f8f7, 0.006)); k.b(0.022, 1.3, D - 0.04, 0, 1.46, D / 2 - 0.01, 0xf6f8f7, 0.004); for (const y of [0.84, 1.14, 1.44, 1.74, 2.04]) { k.b(W - 0.04, 0.02, D - 0.02, 0, y - 0.01, D / 2, 0xffffff, 0.003); k.b(W - 0.04, 0.034, 0.006, 0, y - 0.01, D + 0.002, 0x1f9a58, 0); }
  k.b(W, 0.78, D + 0.04, 0, 0.4, D / 2 + 0.02, 0xdfe7e3, 0.006); for (let r = 0; r < 4; r++) for (let c = 0; c < 5; c++) { k.b(0.41, 0.17, 0.014, -0.88 + c * 0.44, 0.13 + r * 0.185, D + 0.046, 0xfafcfb, 0.005); k.mb(0.1, 0.012, 0.018, -0.88 + c * 0.44, 0.15 + r * 0.185, D + 0.06); k.b(0.14, 0.03, 0.003, -0.88 + c * 0.44, 0.1 + r * 0.185, D + 0.054, [0xbfe0cc, 0xf0e4b0, 0xc4d8ee][(r + c) % 3], 0); }
  k.b(W, 0.26, 0.1, 0, 2.2, D - 0.04, 0x1f9a58, 0.012); k.l(k.box(W - 0.06, 0.016, 0.02, 0, 2.058, D - 0.02, 0), 0xf4fff8);
});
part('greencross', (k) => { k.b(0.5, 0.17, 0.05, 0, 0, 0.03, 0xf4f6f5, 0.01); k.b(0.17, 0.5, 0.05, 0, 0, 0.03, 0xf4f6f5, 0.01); k.l(k.box(0.44, 0.11, 0.01, 0, 0, 0.058, 0), 0x2be07a); k.l(k.box(0.11, 0.44, 0.01, 0, 0, 0.059, 0), 0x2be07a); });
part('bptable', (k) => { // where blood pressure is taken, whoever sits at -x of it: the machine, its cuff and hose, a chart
  k.b(0.5, 0.03, 0.6, 0, 0.74, 0, 0xf2f4f3, 0.01); both((s) => both((e) => k.post([s * 0.21, 0, e * 0.26], [s * 0.21, 0.73, e * 0.26], 0.014))); k.b(0.44, 0.02, 0.54, 0, 0.3, 0, 0xdfe6e4, 0.006); k.b(0.19, 0.08, 0.15, 0.08, 0.795, -0.12, 0xe9edef, 0.02, [0, -H, 0]); k.l(new THREE.PlaneGeometry(0.1, 0.07).rotateX(-0.9).rotateY(-H), 0xb7d8c4, at(-0.01, 0.835, -0.12)); k.p(k.tube([[0.0, 0.79, -0.05], [-0.06, 0.765, 0.02], [0.05, 0.765, 0.1], [-0.02, 0.77, 0.17]], 0.006, 5), 0x3a3f45); k.p(k.lathe([[0.05, -0.06], [0.058, -0.06], [0.06, 0.06], [0.05, 0.06]], 18).rotateX(H), 0x1f3f7a, at(-0.06, 0.82, 0.18)); k.b(0.15, 0.004, 0.21, 0.13, 0.757, 0.16, 0xffffff, 0); k.b(0.14, 0.07, 0.2, 0.05, 0.345, 0.05, 0xb5d3e6, 0.01);
});
part('leaflets', (k) => { k.b(0.7, 1.5, 0.03, 0, 0.78, 0, 0xe6ebe9, 0.01); both((s) => k.b(0.05, 0.03, 0.4, s * 0.3, 0.015, 0.06, 0x8a9297, 0.006)); for (let r = 0; r < 4; r++) { k.b(0.66, 0.1, 0.05, 0, 0.3 + r * 0.33, 0.045, 0xd3dbd8, 0.006); for (let i = 0; i < 4; i++) { const c = [0x1f9a58, 0x2a7fc6, 0xe0a020, 0xd0405a, 0x6d4fb0][(i * 2 + r) % 5]; k.b(0.14, 0.24, 0.012, -0.24 + i * 0.16, 0.4 + r * 0.33, 0.04, 0xfdfdfb, 0, [-0.1, 0, 0]); k.b(0.14, 0.07, 0.003, -0.24 + i * 0.16, 0.48 + r * 0.33, 0.04, c, 0, [-0.1, 0, 0]); k.b(0.1, 0.012, 0.002, -0.24 + i * 0.16, 0.42 + r * 0.33, 0.05, 0x9aa3a8, 0, [-0.1, 0, 0]); } } k.b(0.7, 0.1, 0.035, 0, 1.49, 0.002, 0x1f9a58, 0.006); });

// ------------------------------------------------------------------ A bank's door
part('detector', (k) => { both((s) => { k.b(0.1, 2.16, 0.56, s * 0.46, 1.1, 0, 0x4a5158, 0.02); k.b(0.14, 0.05, 0.64, s * 0.46, 0.025, 0, 0x2a2d31, 0.01); k.b(0.008, 1.5, 0.3, s * 0.405, 1.2, 0, 0x6b7278, 0); k.l(k.box(0.006, 1.7, 0.012, s * 0.406, 1.15, 0.27, 0), 0x3ae07a); }); k.b(1.04, 0.2, 0.56, 0, 2.2, 0, 0x4a5158, 0.02); k.l(k.box(0.2, 0.05, 0.006, 0, 2.2, 0.284, 0), 0x3ae07a); });

await finish(`${process.argv[2]}/venues.glb`);
