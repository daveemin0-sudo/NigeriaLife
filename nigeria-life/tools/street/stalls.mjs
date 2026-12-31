// stalls.mjs out.glb : what a pavement trader stands behind: the big umbrella (open and furled), the plank table and its
// cloth, five kinds of goods laid out on it, the akara and rice woman's pots, the suya man's drum with his sticks over the
// coals, his lantern, and the tarpaulin tied over it all at night. Each is a node of its own; the ground is y 0, the front +z.
import { THREE, TAU, V, maker, shade, write } from '../kit.mjs';

let seed = 41;
const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const pick = (a) => a[Math.floor(rnd() * a.length)];
const WOOD = [0x9a7248, 0x8a6540, 0xa57f55, 0x7b5a39], TOP = 0.76;
const { parts, put, sheet, tube, rod, box: rounded, steps } = maker(false);
// (what is small keeps its plain corners)
const box = (w, h, d, x, y, z, r, turn = [0, 0, 0]) => (Math.max(w, h, d) > 0.3 && h > 0.03 && r > 0.01 ? rounded(w, h, d, x, y, z, r, turn) : new THREE.BoxGeometry(w, h, d).applyMatrix4(new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), V(1, 1, 1))));
const lathe = (pts, n) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), n);
const ball = (r, a = 6, b = 4) => new THREE.SphereGeometry(r, a, b);
const plank = (node, w, h, d, x, y, z, tint, turn = 0) => put(node, 'plain', new THREE.BoxGeometry(w, h, d).rotateY(turn).translate(x, y, z), tint);

// ---------------------------------------------------------------- umbrella: eight panels that hang a little between their ribs
{
  const R = 1.28, RIM = 2.05, N = 8;
  const at = (a, t) => {
    const k = ((a / TAU) * N) % 1, sag = Math.sin(Math.PI * k);
    const r = R * t * (1 - 0.055 * sag * t);
    return V(Math.cos(a) * r, RIM + 0.6 * (1 - Math.pow(t, 1.35)) - 0.035 * sag * t, Math.sin(a) * r);
  };
  for (let p = 0; p < N; p++) {
    const arc = steps(p / N, (p + 1) / N, 4).map((v) => Math.min(v * TAU, ((p + 1) / N) * TAU - 1e-6));
    const rows = [0.02, 0.35, 0.7, 1].map((t) => arc.map((a) => at(a, t)));
    rows.push(arc.map((a, i) => at(a, 1).add(V(0, -0.1 - (i % 2 ? 0.035 : 0), 0))));
    put('umbrella', 'plain', sheet(rows, { crease: 0.6 }), p % 2 ? 0xffffff : 0xd9d9d9);
  }
  put('umbrella', 'plain', new THREE.SphereGeometry(0.04, 6, 4).translate(0, RIM + 0.62, 0), 0xffffff);
  // Pole, ribs, the runner, and the paint tin of concrete it is planted in
  put('pole', 'plain', new THREE.CylinderGeometry(0.022, 0.022, RIM + 0.6, 7).translate(0, (RIM + 0.6) / 2, 0), 0xb4b6b8);
  for (let i = 0; i < N; i++) { const a = (i / N) * TAU; put('ribs', 'plain', rod([0, 1.72, 0], [Math.cos(a) * R * 0.52, RIM + 0.33, Math.sin(a) * R * 0.52], 0.006, 3), 0x8e9194); }
  put('pole', 'plain', new THREE.CylinderGeometry(0.035, 0.035, 0.09, 7).translate(0, 1.7, 0), 0x3a3b3d);
  put('pole', 'plain', lathe([[0.001, 0.24], [0.15, 0.23], [0.155, 0.25], [0.15, 0.24], [0.145, 0]], 12), 0xb9b4a6);
  // Furled: the cloth folded round the pole and tied
  const folds = 10;
  put('furled', 'plain', sheet([[0.05, 2.62], [0.09, 2.3], [0.13, 1.8], [0.1, 1.55], [0.15, 1.18]].map(([r, y]) => steps(0, 1, folds * 2).map((t, i) => V(Math.cos(t * TAU) * r * (i % 2 ? 1.12 : 0.72), y, Math.sin(t * TAU) * r * (i % 2 ? 1.12 : 0.72)))), { flip: true, crease: 0.5 }), 0xffffff);
  put('furled', 'plain', new THREE.TorusGeometry(0.105, 0.012, 4, 10).rotateX(Math.PI / 2).translate(0, 1.56, 0), 0x404040);
}

// ---------------------------------------------------------------- the table: planks nailed on two trestles; and its cloth
for (let i = 0; i < 5; i++) plank('table', 1.36, 0.028, 0.142, (rnd() - 0.5) * 0.03, TOP - 0.014, -0.3 + i * 0.15, WOOD[i % 4], (rnd() - 0.5) * 0.012);
for (const x of [-0.55, 0.55]) {
  for (const z of [-0.28, 0.28]) plank('table', 0.055, TOP - 0.03, 0.05, x, (TOP - 0.03) / 2, z, WOOD[1]);
  plank('table', 0.045, 0.06, 0.66, x, TOP - 0.06, 0, WOOD[3]);
  plank('table', 0.03, 0.05, 0.6, x, 0.24, 0, WOOD[0]);
}
plank('table', 1.2, 0.05, 0.03, 0, 0.3, -0.27, WOOD[2]);
{
  const edge = [];
  const ring = steps(0, 1, 44);
  const along = (t, w, d) => { const P = 2 * (w + d), s = t * P; return s < w ? [s - w / 2, d / 2] : s < w + d ? [w / 2, d / 2 - (s - w)] : s < 2 * w + d ? [w / 2 - (s - w - d), -d / 2] : [-w / 2, -d / 2 + (s - 2 * w - d)]; };
  for (const [y, grow] of [[TOP + 0.006, 0], [TOP - 0.05, 0.012], [TOP - 0.2, 0.025], [TOP - 0.36, 0.035]]) edge.push(ring.map((t, i) => { const [x, z] = along(t, 1.38, 0.78); const g = 1 + grow * (0.6 + (i % 2) * 1.6); return V(x * g, y - (grow > 0.03 ? Math.sin(i * 1.7) * 0.015 : 0), z * (1 + grow * (0.9 + (i % 2) * 2.4))); }));
  put('cloth', 'plain', sheet(edge, { flip: false, crease: 0.9 }), 0xffffff);
  put('cloth', 'plain', sheet([[V(-0.69, TOP + 0.006, 0.39), V(0.69, TOP + 0.006, 0.39)], [V(-0.69, TOP + 0.006, -0.39), V(0.69, TOP + 0.006, -0.39)]]), 0xffffff);
}

// ---------------------------------------------------------------- goods
const TINS = [0xc62828, 0x1565c0, 0xf2f2ee, 0xf9a825, 0x2e7d32, 0x6a1b9a];
const tin = (node, x, y, z, r, h, colour, band = 0xf0ece0) => { put(node, 'plain', new THREE.CylinderGeometry(r, r, h, 9, 1, true).translate(x, y + h / 2, z), colour); put(node, 'plain', new THREE.CircleGeometry(r, 9).rotateX(-Math.PI / 2).translate(x, y + h, z), 0xb9bcbd); put(node, 'plain', new THREE.CylinderGeometry(r * 1.015, r * 1.015, h * 0.3, 9, 1, true).translate(x, y + h * 0.55, z), band); };
const bottle = (node, x, y, z, h, colour, cap) => { const r = h * 0.14; put(node, 'plain', lathe([[r * 0.9, 0], [r, h * 0.05], [r * 0.92, h * 0.35], [r, h * 0.6], [r * 0.45, h * 0.82], [r * 0.4, h * 0.92]], 8).translate(x, y, z), colour); put(node, 'plain', new THREE.CylinderGeometry(r * 0.46, r * 0.46, h * 0.09, 7).translate(x, y + h * 0.95, z), cap); put(node, 'plain', new THREE.CylinderGeometry(r * 1.03, r * 0.98, h * 0.2, 8, 1, true).translate(x, y + h * 0.45, z), 0xf4f0e4); };
{
  // Provisions: tins built up in rows, noodle packets, drinks, sachets on a string
  const n = 'provisions', y = TOP + 0.01;
  for (let r = 0; r < 2; r++) for (let i = 0; i < 5 - r; i++) tin(n, -0.56 + i * 0.095 + r * 0.047, y + r * 0.115, -0.2, 0.042, 0.11, TINS[(i + r) % 2 ? 0 : 2], TINS[(i + r) % 2 ? 3 : 1]);
  for (let i = 0; i < 4; i++) for (let k = 0; k < 3; k++) put(n, 'plain', box(0.14, 0.045, 0.1, -0.5 + i * 0.155, y + 0.022 + k * 0.047, 0.05, 0.008, [0, (rnd() - 0.5) * 0.15, 0]), i % 2 ? 0xd84315 : 0xf6c945);
  for (let i = 0; i < 7; i++) bottle(n, 0.1 + i * 0.085, y, -0.24 + (i % 2) * 0.05, 0.27, [0x5b1d12, 0xe07b1a, 0x2f7d3a][i % 3], [0xc62828, 0xf2f2ee, 0x1b5e20][i % 3]);
  for (let i = 0; i < 6; i++) put(n, 'plain', box(0.075, 0.11, 0.03, 0.14 + i * 0.09, y + 0.055, 0.08, 0.006, [-0.12, 0, 0]), pick(TINS));
  for (let i = 0; i < 9; i++) put(n, 'plain', box(0.12, 0.022, 0.08, -0.52 + i * 0.13, y + 0.012, 0.27, 0.005, [0, (rnd() - 0.5) * 0.3, 0]), pick([0xf2f2ee, 0x1565c0, 0xd84315, 0x6d4c41]));
  for (let i = 0; i < 8; i++) put(n, 'plain', box(0.055, 0.08, 0.012, -0.44 + i * 0.125, 1.62 - Math.sin((i / 7) * Math.PI) * 0.05, 0.42, 0.004), pick(TINS));
  put(n, 'plain', tube([[-0.6, 1.72, 0.42], [0, 1.655, 0.42], [0.6, 1.72, 0.42]], 0.003, 3), 0x3a3a3a);
  for (const x of [-0.6, 0.6]) put(n, 'plain', rod([x, TOP, 0.34], [x, 1.74, 0.42], 0.01, 4), WOOD[3]);
}
{
  // Fruit: oranges built into heaps, a hand of plantain, pineapples, a cut watermelon
  const n = 'fruit', y = TOP + 0.01;
  const heapOf = (x, z, colours, r, base) => { for (let k = 0; k < base; k++) for (let i = 0; i < base - k; i++) for (let j = 0; j < base - k; j++) put(n, 'plain', ball(r).translate(x + (i - (base - k - 1) / 2) * r * 2, y + r + k * r * 1.45, z + (j - (base - k - 1) / 2) * r * 2), pick(colours)); };
  put(n, 'plain', lathe([[0.17, 0], [0.22, 0.05], [0.225, 0.055]], 14).translate(-0.42, y - 0.005, 0.02), 0xe9e7e0);
  heapOf(-0.42, 0.02, [0xe58a1f, 0xd97a16, 0x9aa83a], 0.045, 3);
  heapOf(-0.08, 0.16, [0xb8231c, 0xc8341f, 0x9f1f1a], 0.036, 3);
  heapOf(-0.1, -0.2, [0x86a53a, 0x7a9a34, 0xb5b84a], 0.042, 3);
  for (let i = 0; i < 9; i++) { const a = (i - 4) * 0.13; put(n, 'plain', tube([[0.24 + a * 0.5, y + 0.03, -0.26], [0.23 + a * 0.75, y + 0.055, -0.14], [0.22 + a * 0.95, y + 0.03, -0.02]], 0.021, 5), pick([0xd9b22a, 0xc6a52b, 0x8f9a35])); }
  for (const [x, z] of [[0.52, -0.2], [0.6, -0.04], [0.44, -0.05]]) { put(n, 'plain', ball(0.075, 8, 6).scale(1, 1.4, 1).translate(x, y + 0.1, z), 0xb8822e); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; put(n, 'plain', new THREE.ConeGeometry(0.018, 0.13, 3).translate(0, 0.06, 0).rotateX(0.35).rotateY(a).translate(x, y + 0.19, z), 0x4f7a35); } }
  put(n, 'plain', ball(0.12, 11, 8).scale(1.25, 1, 1).translate(0.36, y + 0.115, 0.2), 0x2f5e2a);
  put(n, 'plain', new THREE.SphereGeometry(0.115, 10, 5, 0, Math.PI).translate(0.6, y + 0.1, 0.18), 0x2f5e2a);
  put(n, 'plain', new THREE.CircleGeometry(0.113, 12).translate(0.6, y + 0.1, 0.181), 0xc8302b);
}
{
  // Phones and what goes with them: a glass-topped box, cards on a board, chargers hanging
  const n = 'phones', y = TOP + 0.01;
  put(n, 'plain', box(0.72, 0.1, 0.44, -0.26, y + 0.05, 0.05, 0.01), 0xd8d5cc);
  put(n, 'plain', box(0.68, 0.012, 0.4, -0.26, y + 0.1, 0.05, 0.004), 0x3b4a50);
  for (let i = 0; i < 5; i++) for (let j = 0; j < 2; j++) { put(n, 'plain', box(0.075, 0.014, 0.15, -0.52 + i * 0.13, y + 0.113, -0.04 + j * 0.18, 0.006), pick([0x101113, 0x20262e, 0xc9ccd0])); put(n, 'plain', new THREE.PlaneGeometry(0.066, 0.13).rotateX(-Math.PI / 2).translate(-0.52 + i * 0.13, y + 0.121, -0.04 + j * 0.18), pick([0x0d1b2a, 0x274690, 0x111111])); }
  put(n, 'plain', box(0.5, 0.62, 0.02, 0.4, y + 0.33, -0.16, 0.005, [-0.16, 0, 0]), 0xe7dfca);
  for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) put(n, 'plain', box(0.075, 0.09, 0.012, 0.22 + i * 0.09, y + 0.12 + j * 0.105, -0.135 - (j - 2) * 0.0165, 0.003, [-0.16, 0, 0]), pick([0xf9a825, 0x2e7d32, 0xc62828, 0x0d47a1, 0xf5f5f0]));
  for (let i = 0; i < 6; i++) put(n, 'plain', box(0.05, 0.05, 0.09, 0.2 + (i % 3) * 0.16, y + 0.025, 0.12 + Math.floor(i / 3) * 0.14, 0.008, [0, rnd(), 0]), i % 2 ? 0xf2f2ee : 0x1c1c1e);
}
{
  // Clothes: folded and piled, some hung along a line
  const n = 'clothes', y = TOP + 0.01, C = [0x8e2430, 0x274060, 0xe3ded0, 0x3c6e47, 0xd08c2e, 0x5a3b6e, 0x1d1f24, 0x9fb7c9];
  for (let i = 0; i < 4; i++) { let h = y; for (let k = 0; k < 5; k++) { const t = 0.028 + rnd() * 0.018; put(n, 'plain', box(0.27, t, 0.32, -0.5 + i * 0.33, h + t / 2, 0.02 + (rnd() - 0.5) * 0.03, 0.012, [0, (rnd() - 0.5) * 0.16, 0]), pick(C)); h += t; } }
  for (const x of [-0.64, 0.64]) put(n, 'plain', rod([x, TOP, -0.34], [x, 1.78, -0.34], 0.012, 4), WOOD[3]);
  put(n, 'plain', rod([-0.66, 1.74, -0.34], [0.66, 1.74, -0.34], 0.008, 4), 0x777777);
  for (let i = 0; i < 6; i++) { const x = -0.5 + i * 0.2, c = pick(C), w = 0.075; put(n, 'plain', sheet([[1.72, 0.5], [1.66, 1.2], [1.45, 0.85], [1.12, 0.95]].map(([yy, k]) => [-1, -0.4, 0.4, 1].map((u) => V(x + Math.sin(u) * 0.035, yy, -0.34 + u * w * k * 1.6))), { crease: 1 }), c); }
}
{
  // Cooked food: basins, the pan of oil on its stove, a tall pot, the cooler, plates
  const n = 'food', y = TOP + 0.01;
  const basin = (x, z, r, inside, rim = 0xe9ecec) => { put(n, 'plain', lathe([[r * 0.62, 0], [r * 0.95, r * 0.45], [r, r * 0.47], [r * 0.96, r * 0.45], [r * 0.93, r * 0.36], [0.001, r * 0.36]], 14).translate(x, y, z), rim); put(n, 'plain', new THREE.CircleGeometry(r * 0.9, 14).rotateX(-Math.PI / 2).translate(x, y + r * 0.385, z), inside); };
  basin(-0.46, 0.08, 0.17, 0xb0672a);
  for (let i = 0; i < 16; i++) { const a = i * 2.4, d = 0.028 * Math.sqrt(i) * 1.15; put(n, 'plain', ball(0.03, 5, 3).scale(1, 0.75, 1).translate(-0.46 + Math.cos(a) * d, y + 0.085 + (i < 6 ? 0.03 : 0), 0.08 + Math.sin(a) * d), pick([0xb8652a, 0xa85a22, 0xc67a36])); }
  basin(-0.1, 0.16, 0.15, 0xc9471f);
  put(n, 'plain', lathe([[0.001, 0.02], [0.14, 0.03], [0.16, 0.1]], 12).translate(-0.12, y - 0.01, -0.2), 0x2a2a2b);
  put(n, 'plain', lathe([[0.16, 0], [0.165, 0.02], [0.165, 0.25], [0.172, 0.262], [0.16, 0.275], [0.08, 0.315], [0.001, 0.32]], 16).translate(0.3, y, -0.06), 0xc3c6c8);
  for (const s of [-1, 1]) put(n, 'plain', tube([[0.3 + s * 0.165, y + 0.17, -0.1], [0.3 + s * 0.205, y + 0.18, -0.06], [0.3 + s * 0.165, y + 0.17, -0.02]], 0.008, 4), 0x9a9da0);
  put(n, 'plain', ball(0.018, 6, 4).translate(0.3, y + 0.335, -0.06), 0x222222);
  for (let i = 0; i < 6; i++) put(n, 'plain', new THREE.CylinderGeometry(0.1, 0.06, 0.014, 12).translate(0.58, y + 0.008 + i * 0.013, 0.16), i % 2 ? 0xf4f4f0 : 0xd8e4ea);
  // on the ground beside it: the cooler, the fire under a black pot on three stones
  put(n, 'plain', box(0.5, 0.36, 0.34, 0.42, 0.18, -0.62, 0.03), 0x1f5fae);
  put(n, 'plain', box(0.52, 0.06, 0.36, 0.42, 0.39, -0.62, 0.02), 0xf0f0ec);
  for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU + 0.5; put(n, 'plain', ball(0.09, 6, 4).scale(1, 0.85, 1).translate(-0.36 + Math.cos(a) * 0.17, 0.07, -0.66 + Math.sin(a) * 0.17), 0x55504a); }
  put(n, 'plain', lathe([[0.001, 0.15], [0.14, 0.17], [0.225, 0.27], [0.23, 0.36], [0.185, 0.45], [0.2, 0.47], [0.18, 0.465], [0.001, 0.44]], 14).translate(-0.36, 0, -0.66), 0x1b1a19);
  for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; put(n, 'plain', rod([-0.36 + Math.cos(a) * 0.05, 0.05, -0.66 + Math.sin(a) * 0.05], [-0.36 + Math.cos(a) * 0.36, 0.035, -0.66 + Math.sin(a) * 0.36], 0.022, 5), WOOD[i % 4]); }
}
{
  // Suya: half an oil drum on angle iron, sticks across the bars, more standing round the fire; onions, tomatoes and pepper on the board
  const n = 'suya', L = 1.16, R = 0.27, y = 0.92;
  const half = (r, flip) => sheet(steps(-L / 2, L / 2, 6).map((x) => steps(0, Math.PI, 12).map((a) => V(x, y - Math.sin(a) * r, Math.cos(a) * r))), { flip, crease: 0.9 });
  put(n, 'plain', half(R, false), 0x3a2a22);
  put(n, 'plain', half(R - 0.012, true), 0x15110f);
  for (const s of [-1, 1]) { const e = steps(0, Math.PI, 12).map((a) => V(s * L / 2, y - Math.sin(a) * R, Math.cos(a) * R)); put(n, 'plain', sheet([e, e.map(() => V(s * L / 2, y - 0.02, 0))], { flip: s < 0 }), 0x4a3226); }
  put(n, 'plain', tube([[-L / 2, y, R], [L / 2, y, R], [L / 2, y, -R], [-L / 2, y, -R]], 0.012, 4, true), 0x2a2522);
  for (const x of [-0.5, 0.5]) for (const s of [-1, 1]) put(n, 'plain', rod([x, y - 0.16, s * 0.2], [x * 1.08, 0, s * 0.33], 0.016, 4), 0x2c2a29);
  for (const s of [-1, 1]) put(n, 'plain', rod([-0.54, 0.3, s * 0.285], [0.54, 0.3, s * 0.285], 0.01, 4), 0x2c2a29);
  for (let i = 0; i < 9; i++) put(n, 'plain', rod([-0.54 + i * 0.135, y + 0.012, -R], [-0.54 + i * 0.135, y + 0.012, R], 0.004, 3), 0x3b3836);
  const stick = (from, to, cooked) => { const [a, b] = [V(...from), V(...to)]; put(n, 'plain', rod(from, to, 0.0045, 3), 0xc7a56c); for (let k = 0; k < 5; k++) { const p = a.clone().lerp(b, 0.42 + k * 0.125); const g = ball(0.024, 5, 3).scale(1.25, 0.55, 1.0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), b.clone().sub(a).normalize())); put(n, 'plain', g.translate(p.x + (rnd() - 0.5) * 0.006, p.y + 0.004, p.z), pick(cooked)); } };
  const DONE = [0x6b2f16, 0x7d3a1b, 0x5a2611, 0x8c4a22];
  for (let i = 0; i < 13; i++) { const x = -0.5 + i * 0.083 + (rnd() - 0.5) * 0.02; stick([x, y + 0.03, 0.4], [x + (rnd() - 0.5) * 0.05, y + 0.024, -0.12], DONE); }
  // the board beside the fire
  put(n, 'plain', box(0.5, 0.03, 0.42, 0.88, 0.86, 0, 0.006), 0xa07a4c);
  for (const [x, z] of [[0.7, -0.16], [1.07, -0.16], [0.7, 0.16], [1.07, 0.16]]) put(n, 'plain', box(0.035, 0.85, 0.035, x, 0.425, z, 0.004), WOOD[1]);
  put(n, 'plain', box(0.34, 0.004, 0.28, 0.85, 0.878, 0.03, 0.001, [0, 0.2, 0]), 0xdcd8ca);
  for (let i = 0; i < 7; i++) put(n, 'plain', new THREE.TorusGeometry(0.02 + (i % 3) * 0.005, 0.0035, 3, 9).rotateX(Math.PI / 2).translate(0.78 + (i % 4) * 0.04, 0.884, 0.08 - Math.floor(i / 4) * 0.05), 0xc9a0c0);
  for (let i = 0; i < 4; i++) put(n, 'plain', ball(0.026, 7, 5).translate(1.03 - (i % 2) * 0.055, 0.9, -0.09 - Math.floor(i / 2) * 0.05), 0xc2331f);
  put(n, 'plain', lathe([[0.05, 0], [0.055, 0.09], [0.05, 0.085], [0.001, 0.08]], 10).translate(0.73, 0.876, -0.13), 0xb9bcbd);
  put(n, 'plain', new THREE.CircleGeometry(0.048, 10).rotateX(-Math.PI / 2).translate(0.73, 0.958, -0.13), 0xa8431a);
  put(n, 'plain', box(0.19, 0.004, 0.032, 0.95, 0.882, 0.12, 0.001, [0, 0.5, 0]), 0xc9cdd0);
  put(n, 'plain', box(0.09, 0.018, 0.026, 1.06, 0.886, 0.06, 0.004, [0, 0.5, 0]), 0x2a1c12);
  for (let i = 0; i < 3; i++) stick([0.76 + i * 0.04, 0.892, 0.18], [0.8 + i * 0.045, 0.892, -0.06], DONE);
  // coals: a bed of lumps, bright in the cracks (they light themselves)
  for (let i = 0; i < 95; i++) { const x = (rnd() - 0.5) * (L - 0.12), z = (rnd() - 0.5) * 0.36, s = 0.022 + rnd() * 0.022; put('coals', 'plain', new THREE.IcosahedronGeometry(s, 0).rotateX(rnd() * 3).rotateY(rnd() * 3).translate(x, y - 0.13 + (0.034 - z * z * 0.25) + rnd() * 0.02, z), pick([0xff5a12, 0xe8420c, 0xb52a08, 0x3a1712, 0x241816, 0xff8a2a, 0x6b2010])); }
  put('coals', 'plain', new THREE.PlaneGeometry(L - 0.06, 0.4).rotateX(-Math.PI / 2).translate(0, y - 0.135, 0), 0xff6a18);
}
{
  // The lantern on its hook, and its flame's glass
  const n = 'lantern';
  put(n, 'plain', lathe([[0.001, 0], [0.065, 0.004], [0.07, 0.04], [0.03, 0.055]], 10), 0x8f2f25);
  put(n, 'plain', lathe([[0.035, 0.17], [0.05, 0.175], [0.03, 0.2], [0.001, 0.21]], 10), 0x8f2f25);
  for (const s of [-1, 1]) put(n, 'plain', tube([[s * 0.055, 0.03, 0], [s * 0.075, 0.11, 0], [s * 0.04, 0.185, 0]], 0.006, 4), 0x8f2f25);
  put(n, 'plain', tube([[-0.07, 0.12, 0], [-0.05, 0.27, 0], [0, 0.31, 0], [0.05, 0.27, 0], [0.07, 0.12, 0]], 0.003, 3), 0x555555);
  put('flame', 'plain', lathe([[0.028, 0.055], [0.05, 0.1], [0.045, 0.14], [0.034, 0.17]], 10), 0xffc163);
}
{
  // Shut: a tarpaulin over the goods, pulled down and roped
  const n = 'tarp', ring = 28;
  const along = (t, w, d) => { const a = t * TAU, c = Math.cos(a), s = Math.sin(a); return [Math.sign(c) * Math.pow(Math.abs(c), 0.28) * w, Math.sign(s) * Math.pow(Math.abs(s), 0.28) * d]; };
  const rows = [[1.1, 0.3, 0.12], [1.04, 0.6, 0.3], [0.94, 0.7, 0.4], [0.7, 0.72, 0.42], [0.52, 0.71, 0.41], [0.3, 0.77, 0.47]].map(([y, w, d], r) => steps(0, 1, ring).map((t, i) => { const [x, z] = along(t, w, d); const k = r > 2 ? 1 + (i % 2 ? 0.035 : -0.02) : 1; return V(x * k, y + Math.sin(i * 2.3 + r) * 0.018, z * k); }));
  rows.unshift(rows[0].map(() => V(0.05, 1.13, 0)));
  put(n, 'plain', sheet(rows, { flip: true, crease: 0.55 }), 0xffffff);
  put(n, 'plain', tube(steps(0, 1, 16).slice(0, 16).map((t) => { const [x, z] = along(t, 0.735, 0.435); return [x, 0.52, z]; }), 0.009, 4, true), 0x6b6250);
}

// The coals and the flame light themselves: no shade in them
const lit = new Map([...parts].filter(([k]) => k === 'coals' || k === 'flame'));
for (const [name, mats] of parts) if (!lit.has(name)) shade(new Map([[name, mats]]), { reach: 0.7, dusty: name !== 'umbrella' && name !== 'furled' });
for (const [name, mats] of parts) { let n = 0; for (const [, l] of mats) for (const g of l) n += g.attributes.position.count / 3; console.log(name, n); }
await write(parts, process.argv[2] ?? 'stalls.glb', { ratio: 0.75 });
