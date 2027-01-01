// roadside.mjs outdir : what stands along the road to Epe, shaped and shaded with ../kit.mjs: market stalls with what they
// sell, wooden and steel kiosks, a nursery's plants in their black bags, a block maker's yard, settees put out for sale,
// water tanks on their stand, a bus shelter, huts and sunbeds on the beach and clumps of tall grass. Each is a part of
// its own, in metres, the ground at y 0, its front to +z. roadside.glb has them whole, roadside.far.glb plainer, for
// across the road, and (`name~`) as no more than outlines, for down it.
// node roadside.mjs ../../public/models/roadside
import { THREE, TAU, V, maker, shade, write } from '../kit.mjs';

const WOOD = [0x8a6540, 0x9a7248, 0x75563a, 0xa08058], ZINC = [0x9a9a90, 0x8a8880, 0x8b6f55, 0x7a4a30, 0xa5a79f], CLAY = 0x9c5a38, BAG = 0x1a1b1d, STRAW = [0xb59b63, 0xa4874f, 0xc2aa74, 0x957a47];
let seed = 7;
const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const pick = (a) => a[Math.floor(rand() * a.length)];
const span = (a, b) => a + (b - a) * rand();
const both = (fn) => [-1, 1].forEach(fn);
const mix = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), t).getHex();

/** The far ones leave out what is smaller than this; the mere outlines (`OUT`) whatever is not as big as a table */
let FAR = 0, OUT = false;
function bench(node) {
  const m = maker(FAR > 0), { put: lay, sheet, rod, tube, box: round } = m;
  const at = (x, y, z, rx = 0, ry = 0, rz = 0, s = 1) => new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), typeof s === 'number' ? V(s, s, s) : V(...s));
  const put = (g, colour, t, always = false) => { if (OUT || (FAR && !always)) { g.computeBoundingSphere(); if (g.boundingSphere.radius < (OUT ? 0.42 : FAR)) return; } lay(node, 'plain', g, colour, t); };
  const box = (w, h, d, x = 0, y = 0, z = 0, r = 0, turn = [0, 0, 0]) => (r && !FAR ? round(w, h, d, x, y, z, r, turn) : new THREE.BoxGeometry(w, h, d).applyMatrix4(at(x, y, z, ...turn)));
  const cyl = (r, h, n = 9, r2 = r, open = false) => new THREE.CylinderGeometry(r2, r, h, OUT ? 3 : FAR ? Math.min(5, n) : n, 1, open);
  const ball = (r, a = 6, b = 4) => new THREE.SphereGeometry(r, FAR ? 4 : a, FAR ? 2 : b);
  const lathe = (pts, n = 10) => new THREE.LatheGeometry((FAR && pts.length > 4 ? pts.filter((_, i) => i % 2 === 0 || i === pts.length - 1) : pts).map(([r, y]) => new THREE.Vector2(r, y)), FAR ? 6 : n);
  const k = { m, put, sheet, rod, tube, box, cyl, ball, lathe, at };

  /** The big umbrella: eight panels hanging between their ribs, its pole in a paint tin of concrete */
  k.umbrella = (x, z, colour, other, R = 1.45, high = 2.15, tip = 0.05) => {
    const n = 8, T = at(x, 0, z, tip, span(0, 1), tip * 0.6);
    for (let p = 0; p < n; p++) {
      const cut = FAR ? 1 : 2;
      const rows = (FAR ? [0.02, 1] : [0.02, 0.5, 1]).map((t) => Array.from({ length: cut + 1 }, (_, i) => { const a = ((p + i / cut) / n) * TAU, sag = i % cut ? 1 : 0, r = R * t * (1 - 0.06 * sag * t); return V(Math.cos(a) * r, high + 0.58 * (1 - t ** 1.35) - 0.05 * sag * t, Math.sin(a) * r); }));
      if (!FAR) rows.push(rows[rows.length - 1].map((v) => v.clone().add(V(0, -0.13, 0))));
      put(sheet(rows, { crease: 0.6 }), p % 2 ? colour : other, T, true);
    }
    put(cyl(0.024, high + 0.5, 6), 0xaeb0b2, T.clone().multiply(at(0, (high + 0.5) / 2, 0)), true);
    if (!FAR) for (let i = 0; i < n; i++) { const a = (i / n) * TAU; put(rod([0, high - 0.35, 0], [Math.cos(a) * R * 0.55, high + 0.3, Math.sin(a) * R * 0.55], 0.007, 3), 0x8d9092, T); }
    put(lathe([[0, 0.24], [0.15, 0.24], [0.15, 0]], 10), 0xa9a498, at(x, 0, z));
  };
  /** A trader's table, planks on legs, its cloth hanging down the front */
  k.table = (w, d, h, cloth) => {
    if (FAR) { put(box(w, 0.06, d, 0, h - 0.03, 0), cloth ?? WOOD[0], undefined, true); if (cloth) put(box(w, h * 0.55, 0.02, 0, h * 0.7, d / 2), cloth, undefined, true); else both((s) => put(box(0.05, h, d * 0.9, s * w * 0.42, h / 2, 0), WOOD[2], undefined, true)); return; }
    for (let i = 0; i < 4; i++) put(box(w + span(-0.04, 0.04), 0.03, d / 4 - 0.012, 0, h - 0.015, -d / 2 + (d / 4) * (i + 0.5)), pick(WOOD));
    both((s) => { both((e) => put(box(0.055, h, 0.05, s * w * 0.43, h / 2, e * d * 0.38), WOOD[2])); put(box(0.04, 0.06, d * 0.8, s * w * 0.43, h - 0.07, 0), WOOD[1]); });
    if (cloth) { const n = 14; put(sheet([h + 0.006, h - 0.12, h - 0.3, h - 0.46].map((y, r) => Array.from({ length: n + 1 }, (_, i) => V((i / n - 0.5) * w * 1.03, y, d / 2 + 0.01 + r * 0.012 + (i % 2) * 0.022 * r)))), cloth); put(box(w * 1.02, 0.008, d * 1.02, 0, h + 0.004, 0), cloth); }
  };
  k.stool = (x, z, colour) => { put(cyl(0.17, 0.05, 9), colour, at(x, 0.44, z)); for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.785; put(rod([x + Math.cos(a) * 0.13, 0.43, z + Math.sin(a) * 0.13], [x + Math.cos(a) * 0.2, 0, z + Math.sin(a) * 0.2], 0.018, 4), colour); } };
  /** A plastic chair facing `yaw` */
  k.chair = (x, z, yaw, colour) => {
    const T = at(x, 0, z, 0, yaw, 0);
    put(box(0.46, 0.04, 0.44, 0, 0.42, 0, 0.02), colour, T, true); put(sheet([0, 0.5, 1].map((t) => [-1, -0.4, 0.4, 1].map((u) => V(u * (0.23 - t * 0.03), 0.43 + t * 0.44, -0.21 - t * 0.09 - 0.05 * (1 - u * u))))), colour, T, true);
    both((s) => { both((e) => put(rod([s * 0.2, 0.42, e * 0.18], [s * 0.24, 0, e * 0.23], 0.02, 4), colour, T)); put(tube([[s * 0.21, 0.66, -0.25], [s * 0.26, 0.64, 0], [s * 0.25, 0.43, 0.19]], 0.018, 4), colour, T); });
  };
  /** Round things heaped up, in a dome: tomatoes, peppers, oranges */
  k.heap = (x, y, z, r, one, colours) => {
    if (FAR) { put(new THREE.ConeGeometry(r, r * 1.1, 6).translate(0, r * 0.55, 0), colours[0], at(x, y, z), true); return; }
    put(new THREE.ConeGeometry(r * 0.92, r * 0.85, 8).translate(0, r * 0.42, 0), mix(colours[0], 0x000000, 0.45), at(x, y, z));
    for (let ring = 0; ring < 4; ring++) { const R = r * (1 - ring * 0.29), n = Math.max(1, Math.round((TAU * R) / (one * 2.05))); for (let i = 0; i < n; i++) { const a = (i / n) * TAU + ring * 0.5; put(ball(one, 5, 3), pick(colours), at(x + Math.cos(a) * (R - one * 0.5), y + one * 0.7 + ring * r * 0.25, z + Math.sin(a) * (R - one * 0.5), rand(), rand(), 0)); } }
  };
  /** A raffia basket, or an enamel basin */
  k.basket = (x, z, r, h, colour, y = 0) => put(lathe([[r * 0.68, 0], [r * 0.85, h * 0.5], [r, h], [r * 1.05, h], [r * 0.95, h * 0.94], [r * 0.9, h * 0.8]], 11), colour, at(x, y, z), true);
  /** A sack with its neck rolled down, full to the brim */
  k.sack = (x, z, r, h, cloth, fill, y = 0) => {
    put(lathe([[r * 0.8, 0], [r * 1.06, h * 0.25], [r, h * 0.75], [r * 1.06, h * 0.93], [r * 1.0, h], [r * 0.86, h * 0.95]], 11), cloth, at(x, y, z, 0, rand() * 3, 0, [1, 1, 0.92]), true);
    put(lathe([[0, h * 1.2], [r * 0.45, h * 1.1], [r * 0.9, h * 0.93]], 11), fill, at(x, y, z), true);
  };
  /** Waves of zinc from (x0, z0) to (x1, z1), no two sheets the same age */
  k.zinc = (w, rows, colours = ZINC) => { const n = Math.max(1, Math.round(w / 0.85)); for (let i = 0; i < n; i++) { const waves = FAR ? 1 : 4, out = span(0, 0.06); put(sheet(rows.map(([y, z], r) => Array.from({ length: waves * 2 + 1 }, (_, j) => V(-w / 2 + (w * (i + j / (waves * 2))) / n, y + (FAR ? 0 : j % 2 ? 0.028 : 0), z + (r === rows.length - 1 ? out : 0)))), { crease: 1.4, flip: true }), pick(colours), undefined, true); } };
  /** Leaves that arch out from one root: a young palm, a lily, long grass */
  k.spray = (x, y, z, n, long, wide, colours, droop = 0.6, up = 0.9) => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + span(-0.3, 0.3), L = long * span(0.7, 1.1), lift = up * span(0.75, 1.1), c = Math.cos(a), s = Math.sin(a);
      const cut = FAR ? (wide < 0.1 ? [0, 1] : [0, 0.6, 1]) : [0, 0.35, 0.7, 1];
      const rows = cut.map((t) => { const r = L * t * Math.cos(Math.min(1.4, lift)) + L * t * t * 0.25, h = L * (t * Math.sin(Math.min(1.5, lift)) - t * t * droop * 0.6), w = wide * (t < 0.01 ? 0.45 : 1 - t * t) * 0.5 + 0.004; return [V(c * r - s * w, h, s * r + c * w), V(c * r + s * w, h, s * r - c * w)]; });
      put(sheet(rows, { crease: 0.9 }), pick(colours), at(x, y, z), true);
    }
  };
  /** A bush: small leaves standing off a rough ball */
  k.bush = (x, y, z, r, n, leaf, colours, flat = 1) => {
    const core = new THREE.IcosahedronGeometry(r * 0.72, FAR || r < 0.3 ? 0 : 1).applyMatrix4(at(0, 0, 0, 0, 0, 0, [1, flat, 1]));
    put(core, mix(colours[0], 0x0c1206, 0.55), at(x, y, z), true);
    for (let i = 0; i < n; i++) {
      const u = 1 - (2 * (i + 0.5)) / n, a = i * 2.39996, q = Math.sqrt(1 - u * u), d = V(Math.cos(a) * q, u * flat, Math.sin(a) * q), p = d.clone().multiplyScalar(r * span(0.72, 1.02));
      const t = new THREE.Matrix4().compose(V(x, y, z).add(p), new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().add(V(0, 0.45, 0)).normalize()), V(1, 1, 1)).multiply(at(0, 0, 0, span(-0.7, 0.7), rand() * 6, span(-0.5, 0.5)));
      const [L, w] = [leaf * span(0.8, 1.25), leaf * 0.42];
      put(FAR ? sheet([[V(-w, 0, 0), V(w, 0, 0)], [V(0, L, 0), V(0.001, L, 0)]]) : sheet([[V(-0.004, -L * 0.2, 0), V(0.004, -L * 0.2, 0)], [V(-w * 0.5, L * 0.25, 0.01), V(w * 0.5, L * 0.25, 0.01)], [V(-0.004, L * 0.75, 0.05 * L), V(0.004, L * 0.75, 0.05 * L)]], { crease: 1.2 }), pick(colours), t, true);
    }
  };
  return k;
}

/** The stall every trader has: umbrella, table, a stool behind it */
function stall(k, colour, other, cloth) {
  k.umbrella(0, -0.35, colour, other, 1.42, 2.1 + span(0, 0.15));
  k.table(1.6, 0.85, 0.78, cloth);
  k.stool(-0.5, -0.95, pick([0xe8e6e0, 0x2a5fa8, 0x1f6b43]));
}
const RED = [0xc0281c, 0xd03a22, 0xa81f18, 0xd8552a], ORANGE = [0xd98a1e, 0xe29a2a, 0xa9a02c], LEAF = [0x3f6b2a, 0x547f33, 0x2f5522, 0x6b8f3c];

const THINGS = {
  tomato(k) {
    stall(k, 0xb5322a, 0xe9e5da, 0x2b5f8a);
    for (const [x, z, c] of [[-0.56, 0.02, RED], [-0.02, 0.06, RED], [0.52, 0.0, [0x3f7a2b, 0x5b8f30, 0xc9a22a]]]) { k.basket(x, z, 0.23, 0.1, 0xd7dbe0, 0.79); k.heap(x, 0.84, z, 0.22, 0.045, c); }
    k.basket(0.45, 0.85, 0.3, 0.36, 0xa9854d); k.heap(0.45, 0.3, 0.85, 0.28, 0.055, RED); k.basket(-0.35, 0.9, 0.3, 0.36, 0xb8955c); k.heap(-0.35, 0.3, 0.9, 0.28, 0.055, ORANGE);
  },
  yam(k) {
    stall(k, 0x2c6b3f, 0xe9e5da);
    for (let r = 0; r < 4; r++) for (let i = 0; i < 9 - r; i++) k.put(k.cyl(span(0.055, 0.075), span(0.5, 0.66), 7, 0.045).rotateX(Math.PI / 2), pick([0x6b4c33, 0x7a5a3e, 0x5c4029]), k.at(-0.68 + r * 0.075 + i * 0.165, 0.86 + r * 0.11, span(-0.05, 0.05), 0, span(-0.08, 0.08), 0), !(i % 2));
    for (let i = 0; i < 7; i++) k.put(k.cyl(0.07, 0.62, 7, 0.05), pick([0x6b4c33, 0x7a5a3e]), k.at(-0.6 + i * 0.2, 0.3, 0.62, -0.28, 0, span(-0.06, 0.06)), !(i % 2));
  },
  grain(k) {
    stall(k, 0xd9a425, 0x2d4f93, 0x7a2f2a);
    for (const [x, z, f] of [[-0.55, 0.0, 0xe9e1c6], [-0.18, 0.05, 0x8a4a2c], [0.2, 0.0, 0xe3c35a], [0.56, 0.04, 0xf0ead8]]) { k.basket(x, z, 0.17, 0.1, 0xcfd4d8, 0.79); k.put(k.lathe([[0, 0.17], [0.15, 0.08]], 9), f, k.at(x, 0.79, z), true); }
    for (const [x, z, f, c] of [[-0.62, 0.85, 0xece5cd, 0xc9bfa2], [-0.05, 0.9, 0x7d4326, 0xb7ab8c], [0.52, 0.86, 0xe2c155, 0xd2cab2]]) k.sack(x, z, 0.26, 0.55, c, f);
    k.put(k.cyl(0.055, 0.11, 8), 0xb9bcc0, k.at(-0.05, 1.1 - 0.5 + 0.13, 0.9, 0.3, 0, 0.5));
  },
  plantain(k) {
    stall(k, 0xe2e0d8, 0x2a6a9a);
    const bunch = (x, y, z, c, yaw) => { for (let r = 0; r < 3; r++) for (let i = 0; i < 5; i++) { const a = (i - 2) * 0.2; both((e) => k.put(k.cyl(0.03, 0.13, 5, e < 0 ? 0.03 : 0.012).rotateX(1.571 - 0.42 * e).translate(0, 0.02 + (e > 0 ? 0.035 : 0), 0.06 + e * 0.058), pick(c), k.at(x + a * 0.55 * Math.cos(yaw), y + 0.03 + r * 0.07, z - r * 0.03, 0, yaw + a * 1.4, 0), FAR > 0 && i % 2 === 0 && e < 0)); } };
    for (let i = 0; i < 4; i++) bunch(-0.6 + i * 0.4, 0.8, -0.1, i % 2 ? [0xd9b92c, 0xc9a021] : [0x6f9a33, 0x84a83c], span(-0.3, 0.3));
    for (let i = 0; i < 3; i++) bunch(-0.5 + i * 0.5, 0.02, 0.75, [0x6f9a33, 0x7fa23a, 0x5b8529], span(-0.4, 0.4));
    for (let i = 0; i < 4; i++) k.put(k.ball(0.16, 9, 6), i % 2 ? 0x3e6b2c : 0x56813a, k.at(0.62 - (i % 2) * 0.33, 0.15, 1.15 + (i > 1 ? 0.3 : 0), 0, 0, 0, [1, 0.9, 1.25]), true);
  },
  clothes(k) {
    stall(k, 0x6b2d6e, 0xe7c64a, 0x1f2a3a);
    for (let i = 0; i < 7; i++) { const c = pick([0xb3261e, 0x244f9e, 0xe0b53a, 0x1f7a4c, 0xe9e6de, 0x6d2f79, 0x21242a]); k.put(k.box(0.3, 0.07, 0.34, -0.6 + (i % 4) * 0.4, 0.83 + Math.floor(i / 4) * 0.075, 0.04 - Math.floor(i / 4) * 0.1, 0.02), c, undefined, true); }
    both((s) => k.put(k.rod([s * 0.95, 0, 0.55], [s * 0.95, 1.85, 0.55], 0.018, 5), 0x8d9092)); k.put(k.rod([-0.97, 1.85, 0.55], [0.97, 1.85, 0.55], 0.018, 5), 0x8d9092, undefined, true);
    for (let i = 0; i < 9; i++) { const x = -0.84 + i * 0.21, c = pick([0xb3261e, 0x244f9e, 0xd98a1e, 0x1f7a4c, 0xe9e6de, 0x6d2f79, 0xc24a7a]), L = span(0.55, 0.95); k.put(k.sheet([[V(-0.05, 1.8, 0), V(0.05, 1.8, 0)], [V(-0.1, 1.68, -0.16), V(0.1, 1.68, 0.16)], [V(-0.06, 1.8 - L, -0.17), V(0.07, 1.8 - L, 0.17)]], { crease: 1 }), c, k.at(x, 0, 0.55, 0, span(-0.25, 0.25), 0), true); }
  },
  /** A wooden kiosk 2.4 by 1.9 m: painted boards, its hatch propped up, the goods in the dark behind */
  kiosk(k) {
    const P = 0xe4ded0;
    k.put(k.box(2.5, 0.14, 2, 0, 0.07, 0), 0x5b4a38, undefined, true);
    const boards = FAR ? 1 : 9;
    both((s) => { for (let i = 0; i < (FAR ? 1 : 7); i++) { const n = FAR ? 1 : 7; k.put(k.box(0.03, 2.1, 1.86 / n - 0.008, s * 1.19, 1.19, -0.93 + (1.86 / n) * (i + 0.5)), mix(P, 0x8a7a62, rand() * 0.25), undefined, true); } });
    for (let i = 0; i < boards; i++) k.put(k.box(2.38 / boards - 0.008, 2.1, 0.03, -1.19 + (2.38 / boards) * (i + 0.5), 1.19, -0.94), mix(P, 0x8a7a62, rand() * 0.25), undefined, true);
    k.put(k.box(2.38, 0.78, 0.04, 0, 0.53, 0.93), P, undefined, true); k.put(k.box(2.38, 0.3, 0.04, 0, 2.09, 0.93), P, undefined, true); both((s) => k.put(k.box(0.16, 1.05, 0.04, s * 1.11, 1.43, 0.93), P, undefined, true));
    k.put(k.box(2.3, 0.05, 0.42, 0, 0.95, 1.02, 0.01), WOOD[0], undefined, true);
    // what it sells: tins, packets, bread, strings of sachets hanging
    k.put(k.box(2.3, 1.95, 0.02, 0, 1.15, -0.55), 0x2a231c, undefined, true);
    if (FAR) { for (let r = 0; r < 3; r++) k.put(k.box(2.1, 0.17, 0.1, 0, 1.12 + r * 0.34, -0.45), [0xa23b2c, 0xc7b04a, 0x3e6a8c][r], undefined, true); }
    else for (let r = 0; r < 3; r++) { k.put(k.box(2.2, 0.03, 0.24, 0, 1.0 + r * 0.34, -0.43), WOOD[2]); for (let i = 0; i < 15; i++) { const x = -1.03 + i * 0.147, c = pick([0xa23b2c, 0xc7a13a, 0x35618a, 0xe7e1d2, 0x2f6b45, 0x7c4a2d, 0xd9803a]); k.put(rand() < 0.5 ? k.cyl(0.05, span(0.13, 0.19), 7).translate(0, 0.09, 0) : k.box(0.11, span(0.14, 0.23), 0.07, 0, 0.1, 0), c, k.at(x, 1.015 + r * 0.34, -0.42)); } }
    for (let i = 0; i < 6; i++) k.put(k.box(0.07, 0.42, 0.01, -0.95 + i * 0.13, 1.72, 0.82), pick([0xc23a2a, 0xe3c23f, 0x2f6f9f, 0xece7da]), undefined, false);
    k.put(k.sheet([[V(-0.95, 1.93, 0.95), V(0.95, 1.93, 0.95)], [V(-0.95, 2.05, 1.9), V(0.95, 2.05, 1.9)]]), mix(P, 0x6e5f4a, 0.3), undefined, true); both((s) => k.put(k.rod([s * 0.85, 0.98, 1.16], [s * 0.85, 2.03, 1.8], 0.018, 4), WOOD[1]));
    k.zinc(2.95, [[2.72, -1.35], [2.5, 0.4], [2.36, 1.45]]); both((s) => k.put(k.rod([s * 1.2, 2.58, -1.0], [s * 1.2, 2.34, 1.2], 0.03, 4), WOOD[1]));
    k.put(k.box(1.3, 0.05, 0.28, 0.3, 0.42, 1.75), WOOD[1], undefined, true); both((s) => k.put(k.box(0.06, 0.4, 0.24, 0.3 + s * 0.52, 0.2, 1.75), WOOD[2]));
    k.basket(-0.9, 1.45, 0.2, 0.3, 0x2a5fa8);
  },
  /** A shop in a cut-down steel container, its doors open */
  steel(k) {
    const P = 0xdad7cf, n = FAR ? 1 : 11;
    k.put(k.box(2.6, 0.12, 2.1, 0, 0.1, 0), 0x3b3d40, undefined, true);
    const wall = (w, x, z, yaw) => { const rows = [0.15, 2.45].map((y) => Array.from({ length: n * 2 + 1 }, (_, i) => V(-w / 2 + (w * i) / (n * 2), y, i % 4 < 2 ? 0 : 0.035))); k.put(k.sheet(rows, { crease: 0.3 }), P, k.at(x, 0, z, 0, yaw, 0), true); };
    wall(2.6, 0, -1.05, Math.PI); wall(2.1, -1.3, 0, -Math.PI / 2); wall(2.1, 1.3, 0, Math.PI / 2);
    k.put(k.box(2.66, 0.08, 2.16, 0, 2.47, 0), mix(P, 0x555555, 0.35), undefined, true);
    both((s) => { k.put(k.box(0.09, 2.4, 0.09, s * 1.27, 1.28, 1.02), mix(P, 0x333333, 0.3), undefined, true); k.put(k.box(0.6, 2.2, 0.04, s * 1.6, 1.25, 1.14, 0, [0, s * -0.35, 0]), P, undefined, true); for (const y of [0.5, 1.25, 2]) k.put(k.box(0.6, 0.05, 0.03, s * 1.6, y, 1.17, 0, [0, s * -0.35, 0]), mix(P, 0x333333, 0.4)); });
    k.put(k.box(2.5, 2.2, 0.03, 0, 1.25, -0.6), 0x211d1a, undefined, true); k.put(k.box(2.3, 0.95, 0.5, 0, 0.62, 0.55, 0.01), 0x6a4a30, undefined, true); k.put(k.box(2.36, 0.05, 0.56, 0, 1.12, 0.55, 0.01), 0xb9b2a2, undefined, true);
    if (FAR) for (let r = 0; r < 3; r++) k.put(k.box(2.2, 0.2, 0.1, 0, 1.3 + r * 0.38, -0.5), [0x35618a, 0xa23b2c, 0xe3dccb][r], undefined, true);
    else for (let r = 0; r < 3; r++) { k.put(k.box(2.35, 0.03, 0.26, 0, 1.18 + r * 0.38, -0.46), 0x8c8f92); for (let i = 0; i < 14; i++) k.put(rand() < 0.4 ? k.cyl(0.055, 0.24, 7, 0.04).translate(0, 0.13, 0) : k.box(0.12, span(0.16, 0.27), 0.1, 0, 0.12, 0), pick([0xa23b2c, 0xd0a93c, 0x2f5f92, 0xe9e4d8, 0x2c7a4b, 0x222428]), k.at(-1.08 + i * 0.166, 1.195 + r * 0.38, -0.44)); }
    k.put(k.box(0.75, 0.85, 0.6, -1.7, 0.45, 1.75, 0.03), 0xb3261e, undefined, true); k.put(k.box(0.77, 0.06, 0.62, -1.7, 0.9, 1.75, 0.01), 0xe9e4d8, undefined, true); k.chair(1.1, 1.75, 0.2, 0xe9e6df);
  },
  /** POS and airtime: a yellow umbrella, a school desk, the machine on it */
  pos(k) {
    k.umbrella(0, -0.2, 0xd8ad1f, 0xd8ad1f, 1.3, 2.1); k.table(0.95, 0.55, 0.74, 0x1d3f7a); k.chair(0, -0.72, 0, 0xe9e6df); k.chair(0.95, 0.35, -1.9, 0x2a5fa8);
    k.put(k.box(0.1, 0.07, 0.2, 0.15, 0.79, 0.05, 0.01, [0.25, 0.2, 0]), 0x23262b); k.put(k.box(0.24, 0.012, 0.17, -0.2, 0.755, 0.02), 0xf0ede4); k.put(k.sheet([[V(-0.42, 0.72, 0.3), V(0.42, 0.72, 0.3)], [V(-0.42, 0.25, 0.32), V(0.42, 0.25, 0.32)]]), 0xe9c93a, undefined, true);
  },
  /** A nursery by the road, 4 by 3 m of it: crotons, lilies and young palms in black bags, hibiscus and ixora clipped round, clay pots */
  nursery(k) {
    const bag = (x, z, r, h) => k.put(k.lathe([[r * 0.85, 0], [r, h * 0.5], [r * 0.95, h], [r * 0.8, h * 0.95], [0, h * 0.9]], 8), BAG, k.at(x, 0, z), true);
    const pot = (x, z, r, h, c = CLAY) => k.put(k.lathe([[r * 0.62, 0], [r * 0.95, h * 0.8], [r * 1.08, h * 0.82], [r * 1.08, h], [r * 0.9, h], [0, h * 0.88]], 10), c, k.at(x, 0, z), true);
    for (let i = 0; i < 5; i++) { const x = -1.7 + i * 0.85; bag(x, -1.1, 0.19, 0.34); k.put(k.cyl(0.03, 0.6, 5), 0x6b5a3e, k.at(x, 0.6, -1.1)); k.spray(x, 0.8, -1.1, FAR ? 5 : 9, 1.05, 0.17, [0x3c6a2a, 0x4d7e30, 0x2f5a25], 0.75, 1.0); }
    for (let i = 0; i < 6; i++) { const x = -1.75 + i * 0.7; bag(x, -0.25, 0.15, 0.26); k.bush(x, 0.55, -0.25, 0.27, FAR ? 9 : 26, 0.2, pick([[0xb3391f, 0xd98f26, 0x4e6f28, 0x7a2b1c], [0x2f5d25, 0x3f7230, 0xc9b43a], [0x4a7a2c, 0x5e8f35, 0x35601f]])); }
    for (let i = 0; i < 6; i++) { const x = -1.75 + i * 0.7; if (i % 3 === 1) { pot(x, 0.5, 0.21, 0.34); k.spray(x, 0.3, 0.5, FAR ? 5 : 9, 0.6, 0.09, [0x6a8f45, 0x86a552, 0x4c7433], 0.6, 1.1); } else { bag(x, 0.5, 0.13, 0.22); k.bush(x, 0.42, 0.5, 0.2, FAR ? 7 : 20, 0.15, [0x35641f, 0x4a7d2b, 0x2a5119, 0xd23a4e]); } }
    for (let i = 0; i < 4; i++) { const x = -1.5 + i; pot(x, 1.2, 0.26 - (i % 2) * 0.05, 0.42 - (i % 2) * 0.1, i % 2 ? 0xd9d3c6 : CLAY); if (i % 2) k.spray(x, 0.28, 1.2, FAR ? 5 : 8, 0.45, 0.1, [0x8c3d52, 0x5e7f3a, 0x77974a], 0.5, 1.0); }
  },
  /** A block maker's yard, 5 by 3: rows of sandcrete blocks set out to dry, a stack of them, sharp sand with the shovel in it, a barrow */
  blocks(k) {
    const G = [0xa39f95, 0x979389, 0xaeaaa0];
    const block = (x, y, z, yaw = 0) => { if (FAR) return; const t = k.at(x, y, z, 0, yaw, 0); k.put(k.box(0.45, 0.225, 0.225, 0, 0.1125, 0), pick(G), t); both((s) => k.put(k.box(0.15, 0.004, 0.13, s * 0.105, 0.2265, 0), 0x4a4741, t)); };
    for (let r = 0; r < 3; r++) { if (FAR) k.put(k.box(0.5 * 5, 0.225, 0.225, -1.15, 0.11, 1.1 - r * 0.42), G[r], undefined, true); for (let i = 0; i < 5; i++) block(-2.15 + i * 0.5, 0, 1.1 - r * 0.42); }
    const [sx, sz] = [-1.3, -0.95];
    if (FAR) k.put(k.box(1.9, 1.13, 0.7, sx, 0.56, sz), G[0], undefined, true); else { for (let y = 0; y < 5; y++) for (let i = 0; i < 4 - (y === 4 ? 2 : 0); i++) for (let d = 0; d < 1; d++) block(sx - 0.69 + i * 0.46, y * 0.226, sz + 0.23 + d * 0.23); k.put(k.box(1.84, 0.9, 0.46, sx, 0.45, sz - 0.12), 0x8f8b81); for (let y = 0; y < 4; y++) k.put(k.box(1.845, 0.01, 0.47, sx, 0.226 * (y + 1), sz - 0.12), 0x5d5a53); }
    k.put(k.lathe([[0, 0.95], [0.35, 0.78], [0.95, 0.3], [1.35, 0.06], [1.5, 0]], 16), 0xbda377, k.at(1.3, 0, -0.5, 0, 0, 0, [1, 1, 0.85]), true);
    k.put(k.rod([1.1, 0.55, -0.1], [0.7, 1.5, 0.35], 0.02, 5), WOOD[1]); k.put(k.box(0.24, 0.3, 0.02, 1.16, 0.5, -0.18, 0, [0.5, 0.6, 0]), 0x55585b);
    k.put(k.sheet([[V(-0.3, 0.55, -0.45), V(0.3, 0.55, -0.45)], [V(-0.2, 0.28, -0.25), V(0.2, 0.28, -0.25)], [V(-0.2, 0.28, 0.2), V(0.2, 0.28, 0.2)], [V(-0.32, 0.6, 0.5), V(0.32, 0.6, 0.5)]]), 0x3f6a8c, k.at(1.3, 0, 1.0, 0, 0.7, 0), true); k.put(new THREE.TorusGeometry(0.17, 0.045, 5, 10), 0x1c1c1e, k.at(1.65, 0.2, 1.42, 0, 2.25, 0)); both((s) => k.put(k.rod([1.3 + s * 0.2, 0.42, 1.0], [0.75 + s * 0.2, 0.62, 0.35], 0.018, 4), 0x6a5a48));
  },
  /** Heaps of sharp sand and of granite, tipped where the next house goes up */
  sand(k) { k.put(k.lathe([[0, 1.25], [0.4, 1.02], [1.2, 0.4], [1.8, 0.08], [2.05, 0]], 18), 0xc0a67c, k.at(0, 0, 0, 0, 0, 0, [1.15, 1, 0.8]), true); if (!FAR) for (let i = 0; i < 9; i++) k.put(new THREE.IcosahedronGeometry(span(0.05, 0.1), 0), 0x9a8a6c, k.at(span(-2, 2), 0.04, span(1.2, 1.7))); },
  /** Settees, an armchair and a bed head put out for whoever drives by, under a tarpaulin on poles */
  sofas(k) {
    const sofa = (x, z, w, c, yaw) => { const T = k.at(x, 0, z, 0, yaw, 0), p = (g, h = c, a = true) => k.put(g, h, T, a); p(k.box(w, 0.26, 0.82, 0, 0.27, 0, 0.02)); const n = w > 1.2 ? 3 : 1; for (let i = 0; i < n; i++) p(k.box((w - 0.36) / n - 0.02, 0.16, 0.6, -((w - 0.36) / 2) + ((w - 0.36) / n) * (i + 0.5), 0.47, 0.07, 0.02), mix(c, 0xffffff, 0.08)); p(k.box(w, 0.55, 0.2, 0, 0.62, -0.34, 0.02, [-0.12, 0, 0])); both((s) => p(k.box(0.19, 0.46, 0.84, s * (w / 2 - 0.095), 0.42, 0, 0.02))); both((s) => both((e) => p(k.box(0.07, 0.14, 0.07, s * w * 0.44, 0.07, e * 0.33), 0x2b1c12, false))); };
    sofa(-1.15, 0.35, 1.95, 0x6b1f22, 0.06); sofa(1.1, 0.4, 1.0, 0x6b1f22, -0.25); sofa(-1.0, -1.0, 2.1, 0x8a6f52, 0.0); sofa(1.35, -1.0, 1.6, 0x24272c, 0.02);
    both((s) => { k.put(k.rod([s * 2.25, 0, -1.6], [s * 2.25, 2.75, -1.6], 0.035, 5), WOOD[1], undefined, true); k.put(k.rod([s * 2.25, 0, 1.15], [s * 2.25, 2.35, 1.15], 0.035, 5), WOOD[1], undefined, true); });
    k.put(k.sheet([0, 0.33, 0.66, 1].map((t) => [-1, -0.5, 0, 0.5, 1].map((u) => V(u * 2.35, 2.77 - t * 0.42 - 0.16 * (1 - u * u) * Math.sin(t * Math.PI), -1.65 + t * 2.9)))), 0x2c64a0, undefined, true);
  },
  /** Plastic tanks on a steel stand, the pipe and the tap: a borehole's water for sale */
  tank(k) {
    const S = 0x55585b; both((s) => both((e) => k.put(k.rod([s * 0.95, 0, e * 0.95], [s * 0.85, 3.2, e * 0.85], 0.05, 5), S, undefined, true))); for (const y of [1.1, 2.2]) for (const t of [0, 1, 2, 3]) k.put(k.rod([-0.92, y, 0.92], [0.92, y, 0.92], 0.025, 4), S, k.at(0, 0, 0, 0, t * 1.571, 0)); for (const t of [0, 1]) k.put(k.rod([-0.93, 1.1, 0.93], [0.89, 2.2, 0.89], 0.02, 4), S, k.at(0, 0, 0, 0, t * Math.PI, 0));
    k.put(k.box(2, 0.08, 2, 0, 3.22, 0), 0x6b5a45, undefined, true);
    const n = FAR ? 8 : 16; k.put(new THREE.LatheGeometry([[0.9, 3.26], [0.93, 3.5], [0.9, 3.55], [0.93, 3.6], [0.93, 3.95], [0.9, 4.0], [0.93, 4.05], [0.93, 4.5], [0.8, 4.72], [0.3, 4.95], [0.28, 5.05], [0, 5.06]].filter((_, i) => !FAR || ![2, 3, 5, 6].includes(i)).map(([r, y]) => new THREE.Vector2(r, y)), n), 0x1b1d20, undefined, true);
    k.put(k.tube([[0.6, 3.25, 0.6], [0.75, 2, 0.75], [0.8, 0.8, 0.95], [0.8, 0.75, 1.15]], 0.025, 5), 0x3d6fa5); for (let i = 0; i < 4; i++) k.put(k.box(0.28, 0.4, 0.2, -0.4 + i * 0.36, 0.2, 1.35 + (i % 2) * 0.2, 0.04), i % 2 ? 0xd8b23a : 0xe6e1d3);
  },
  /** A bus shelter: a bench under a bent roof, the back glazed, an advert at its end */
  shelter(k) {
    const S = 0x3c4f63; for (const x of [-1.9, 0, 1.9]) k.put(k.tube([[x, 0, -0.75], [x, 2.2, -0.8], [x, 2.55, -0.45], [x, 2.66, 0.75]], 0.045, 6), S, undefined, true);
    k.put(k.sheet([[2.42, -0.9], [2.62, -0.45], [2.72, 0.1], [2.72, 0.9]].map(([y, z]) => [-2.15, 0, 2.15].map((x) => V(x, y, z)))), 0xb9c4cc, undefined, true); k.put(k.box(4.3, 0.16, 0.04, 0, 2.72, 0.9), 0x1f5fa0, undefined, true);
    k.put(k.box(3.5, 0.06, 0.38, 0, 0.48, -0.42, 0.01), 0x9aa3a9, undefined, true); for (const x of [-1.3, 1.3]) k.put(k.box(0.06, 0.46, 0.3, x, 0.23, -0.42), S);
    k.put(k.box(3.7, 1.2, 0.02, 0, 1.45, -0.79), 0x8ea4ad, undefined, true); k.put(k.box(0.1, 1.75, 1.15, 2.1, 1.3, 0.05, 0.02), 0x2b3138, undefined, true); both((s) => k.put(k.box(0.01, 1.6, 1.0, 2.1 + s * 0.056, 1.3, 0.05), 0xd9772a, undefined, true));
    // the advert at its end: a bottle on a sunny ground, its name in a band over it, the small print under it
    both((s) => { const on = (y0, y1, a, b, c, lift = 0) => { const X = 2.1 + s * (0.072 + lift); k.put(k.sheet([[V(X, y0, a), V(X, y0, b)], [V(X, y1, a), V(X, y1, b)]]), c, undefined, true); }; on(1.76, 2.02, -0.4, 0.5, 0xf3ead2); on(0.5, 0.78, -0.45, 0.55, 0x7a2217); if (OUT) return; on(0.86, 1.34, -0.08, 0.18, 0x2c5a35); on(1.34, 1.62, 0, 0.1, 0x2c5a35); on(0.98, 1.2, -0.08, 0.18, 0xf3ead2, 0.01); if (!FAR) { for (let i = 0; i < 5; i++) on(1.82, 1.96, -0.32 + i * 0.15, -0.22 + i * 0.15, 0x7a2217, 0.01); on(0.6, 0.66, -0.35, 0.3, 0xf3ead2, 0.01); } });
    k.put(k.cyl(0.2, 0.6, 8), 0x2f6b45, k.at(-2.3, 0.3, 0.2), true);
  },
  /** A hut on the beach: palm thatch in ragged courses on four poles, a table and two chairs under it */
  hut(k) {
    both((s) => both((e) => k.put(k.rod([s * 1.55, 0, e * 1.55], [s * 1.5, 2.35, e * 1.5], 0.06, 6), WOOD[2], undefined, true))); for (const t of [0, 1, 2, 3]) k.put(k.rod([-1.6, 2.3, 1.5], [1.6, 2.3, 1.5], 0.04, 5), WOOD[2], k.at(0, 0, 0, 0, t * 1.571, 0));
    const n = FAR ? 9 : 26, courses = FAR ? 2 : 4;
    for (let c = 0; c < courses; c++) { const r0 = 0.12 + (2.25 * c) / courses, r1 = r0 + 2.25 / courses + 0.22; const y = (r) => 3.95 - r * 0.8 + 0.06 * c * 0; for (let i = 0; i < n; i++) { const a0 = ((i + c * 0.5) / n) * TAU, a1 = ((i + 1.08 + c * 0.5) / n) * TAU, drop = span(-0.16, 0.06), lift = 0.05 * (courses - c); k.put(k.sheet([[V(Math.cos(a0) * r0, y(r0) + lift, Math.sin(a0) * r0), V(Math.cos(a1) * r0, y(r0) + lift, Math.sin(a1) * r0)], [V(Math.cos(a0) * r1, y(r1) + lift + drop, Math.sin(a0) * r1), V(Math.cos(a1) * r1, y(r1) + lift + span(-0.16, 0.06), Math.sin(a1) * r1)]], { flip: true }), pick(STRAW), undefined, true); } }
    k.put(k.cyl(0.45, 0.05, 10), WOOD[0], k.at(0, 0.72, 0), true); k.put(k.cyl(0.05, 0.7, 6), WOOD[2], k.at(0, 0.36, 0)); k.chair(-0.85, 0.1, 1.6, 0xe9e6df); k.chair(0.85, -0.1, -1.6, 0xe9e6df);
    for (const [x, c] of [[-0.12, 0x2e7a42], [0.1, 0x7a4a1e]]) k.put(k.cyl(0.035, 0.22, 7, 0.02), c, k.at(x, 0.85, 0.05));
  },
  /** Two sunbeds under an umbrella */
  sunbeds(k) {
    k.umbrella(0, 0, 0xe9e5da, 0x2a6a9a, 1.5, 2.05, 0.08);
    both((s) => { const x = s * 0.85; for (let i = 0; i < (FAR ? 1 : 8); i++) { const n = FAR ? 1 : 8; k.put(k.box(0.6, 0.03, 1.25 / n - 0.02, x, 0.32, 0.9 - (1.25 / n) * (i + 0.5)), 0xded8c9, undefined, true); } k.put(k.box(0.6, 0.04, 0.72, x, 0.55, -0.62, 0, [0.72, 0, 0]), 0xded8c9, undefined, true); both((e) => both((t) => k.put(k.box(0.05, 0.32, 0.05, x + e * 0.26, 0.16, t * 0.5 + 0.2), 0xbdb6a5))); k.put(k.box(0.52, 0.06, 1.1, x, 0.37, 0.3, 0.02), s > 0 ? 0x2d6f9e : 0xd07a35, undefined, true); });
  },
  /** Elephant grass, a clump of it */
  grass(k) { k.spray(0, 0, 0, OUT ? 5 : FAR ? 9 : 22, 1.7, 0.07, [0x7f8f3c, 0x94a04a, 0x69802f, 0xb0a558, 0x8a9440], 0.5, 1.38); if (!OUT) k.spray(0.35, 0, 0.2, FAR ? 4 : 12, 1.15, 0.06, [0x7f8f3c, 0xa9a257, 0x69802f], 0.5, 1.3); },
};

const out = process.argv[2];
const make = (k, name) => { seed = 1000 + name.length * 77 + name.charCodeAt(0) * 13 + name.charCodeAt(1); THINGS[name](k); shade(k.m.parts, { reach: 0.9, dusty: !['grass', 'nursery'].includes(name) }); return k.m.parts.get(name); };
for (const levels of [[''], ['', '~']]) {
  const all = new Map(), far = levels.length > 1;
  for (const mark of levels) {
    let n = 0;
    FAR = far ? 0.2 : 0; OUT = mark === '~';
    for (const name of Object.keys(THINGS)) {
      const part = make(bench(name), name);
      all.set(name + mark, part);
      const t = [...part.values()].flat().reduce((s, g) => s + g.attributes.position.count / 3, 0); n += t;
      console.log(OUT ? 'outline' : far ? 'far' : 'near', name, t);
    }
    console.log('all', n);
  }
  await write(all, `${out}/roadside${far ? '.far' : ''}.glb`, { ratio: far ? 0.5 : 0.45 });
}
