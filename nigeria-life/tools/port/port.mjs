// port.mjs outdir [names] : what works at a container port, shaped and shaded with ../kit.mjs: a feeder ship with a real
// hull, a harbour tug, a reach stacker, a forklift, and the tired lorry that waits outside for a week. Each faces +z.
// node port.mjs ../../public/models/port ship tug stacker forklift lorry
import { THREE, TAU, V, maker, shade, write } from '../kit.mjs';

const WHITE = 0xdfe2de, BLACK = 0x17181a, RUBBER = 0x141415, STEEL = 0x8f9396, DARK = 0x2b2d30, GLASS = 0x182027, RUST = 0x6d3b24;
// The far ones, for from across the water: no rounding, plain wheels, and nothing smaller than a hand can hold
let FAR = 0;
const start = () => { const m = maker(FAR > 0); const put = m.put; if (FAR) m.put = (node, mat, g, c, t) => { g.computeBoundingSphere(); if (g.boundingSphere.radius > FAR) put(node, mat, g, c, t); }; return m; };
const both = (fn) => [-1, 1].forEach(fn);
const lerp = (a, b, t) => a + (b - a) * t;
const curve = (keys, t) => {
  let i = 0;
  while (i < keys.length - 2 && t > keys[i + 1][0]) i++;
  const [a, b] = [keys[i], keys[i + 1]];
  const k = Math.min(1, Math.max(0, (t - a[0]) / (b[0] - a[0])));
  const s = k * k * (3 - 2 * k) * 0.5 + k * 0.5;
  return a.slice(1).map((v, j) => lerp(v, b[j + 1], s));
};

/** A hull's plating: `at(t)` gives, stern to bow, [z, half beam at the deck, half beam at the water, keel depth, deck height] */
function hull(m, { at, n, bands }) {
  const { put, sheet, steps } = m;
  // From the keel up: flat of the bottom, round of the bilge, the side, flaring to the deck at the bow
  const section = (t) => {
    const [z, deck, water, keel, high, rake] = at(t);
    return (y) => {
      const u = y <= 0 ? Math.sqrt(Math.max(0, 1 - ((-y / keel) ** 5))) : 1;
      const w = y <= 0 ? water * u : lerp(water, deck, (y / high) ** 1.6);
      return V(w, y, z + rake * Math.max(0, y / high));
    };
  };
  for (const [from, to, rows, colour] of bands) for (const s of [-1, 1]) {
    const grid = steps(0, 1, n).map((t) => {
      const f = section(t), [, , , keel, high] = at(t);
      const [a, b] = [from <= -90 ? -keel : from * (from > 0 ? high : 1), to >= 90 ? high : to * (to > 0 ? high : 1)];
      return steps(a, b, rows).map((y) => { const p = f(y); return V(p.x * s, p.y, p.z); });
    });
    put('body', 'plain', sheet(grid, { flip: s > 0, crease: 0.5 }), colour);
  }
}

/** Glass set in a wall that faces `dir` ('z','-z','x','-x') */
const pane = (m, w, h, x, y, z, dir, colour = GLASS) => {
  const along = dir.includes('x');
  m.put('body', 'plain', m.box(along ? 0.03 : w, h, along ? w : 0.03, x, y, z, 0.004), colour);
};
const rail = (m, pts, y, high = 1, colour = 0xd8dbd6) => {
  for (const h of [high, high * 0.5]) for (let i = 0; i + 1 < pts.length; i++) m.put('body', 'plain', m.rod([pts[i][0], y + h, pts[i][1]], [pts[i + 1][0], y + h, pts[i + 1][1]], 0.035, 4), colour);
  for (let i = 0; i + 1 < pts.length; i++) {
    const long = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]), n = Math.max(1, Math.round(long / 2.4));
    for (let k = 0; k <= n; k++) { const [x, z] = [lerp(pts[i][0], pts[i + 1][0], k / n), lerp(pts[i][1], pts[i + 1][1], k / n)]; m.put('body', 'plain', m.rod([x, y, z], [x, y + high, z], 0.03, 4), colour); }
  }
};
const wheel = (m, node, x, y, z, r, wide, hub = 0xb9a04a, sides = 22, bolts = 8) => {
  if (FAR) { m.put(node, 'plain', new THREE.CylinderGeometry(r, r, wide, 9).rotateZ(Math.PI / 2).translate(x, y, z), RUBBER); return; }
  const { put } = m;
  const p = [[r * 0.5, -wide * 0.5], [r * 0.86, -wide * 0.52], [r * 0.98, -wide * 0.4], [r, -wide * 0.2], [r, wide * 0.2], [r * 0.98, wide * 0.4], [r * 0.86, wide * 0.52], [r * 0.5, wide * 0.5]].map(([a, b]) => new THREE.Vector2(a, b));
  put(node, 'plain', new THREE.LatheGeometry(p, sides).rotateZ(Math.PI / 2).translate(x, y, z), RUBBER);
  both((s) => {
    put(node, 'plain', new THREE.CylinderGeometry(r * 0.52, r * 0.56, 0.02, sides).rotateZ(Math.PI / 2).translate(x + s * wide * 0.28, y, z), hub);
    put(node, 'plain', new THREE.CylinderGeometry(r * 0.2, r * 0.22, wide * 0.5, bolts ? 12 : 7).rotateZ(Math.PI / 2).translate(x + s * wide * 0.2, y, z), DARK);
    for (let i = 0; i < bolts; i++) put(node, 'plain', new THREE.CylinderGeometry(r * 0.035, r * 0.035, 0.05, 5).rotateZ(Math.PI / 2).translate(x + s * wide * 0.3, y + Math.sin((i / 8) * TAU) * r * 0.36, z + Math.cos((i / 8) * TAU) * r * 0.36), 0x4a4c4f);
  });
};

// ================================================================ the ship: 112 m, waterline at y = 0
export const SHIP = { half: 56, beam: 8.6, deck: 5.1, bays: [-27.2, -20.2, -13.2, -6.2, 0.8, 7.8, 14.8, 21.8, 28.8, 35.8], columns: 6 };
function ship() {
  const m = start(); const { put, sheet, box, rod, tube, steps } = m;
  const at = (t) => {
    const z = lerp(-56, 52, t);
    const [deck, water, high, rake] = curve([[0, 7.4, 5.2, 5.4, -1.2], [0.06, 8.4, 7.6, 5.2, -0.5], [0.14, 8.6, 8.5, 5.1, 0], [0.7, 8.6, 8.55, 5.1, 0], [0.8, 8.5, 7.7, 5.3, 0.3], [0.88, 7.6, 5, 6.6, 1.2], [0.95, 5.2, 2, 7.6, 2.6], [1, 0.25, 0.06, 8.2, 4]], t);
    return [z, deck, water, t < 0.05 ? lerp(1.2, 3, t / 0.05) : 3, high, rake];
  };
  hull(m, { at, n: 54, bands: [[-99, 0.12, 6, 0x7c2a22], [0.12, 0.17, 1, 0xd5d8d2], [0.17, 99, 5, 0x1d3550]] });
  // The flat stern, the bulwark's inside at the bow, the decks
  const [z0, d0, w0, k0, h0, r0] = at(0);
  put('body', 'plain', sheet([steps(-1, 1, 8).map((s) => V(s * w0 * 0.9, -k0, z0)), steps(-1, 1, 8).map((s) => V(s * w0, 0, z0)), steps(-1, 1, 8).map((s) => V(s * d0, h0, z0 + r0))], { flip: true }), 0x1d3550);
  put('body', 'plain', sheet(steps(0, 0.8, 24).map((t) => { const [z, d, , , h, r] = at(t); return steps(-1, 1, 2).map((s) => V(s * (d - 0.12), h - 0.06, z + r)); }), { flip: true }), 0x5b4038);
  put('body', 'plain', sheet(steps(0.8, 1, 14).map((t) => { const [z, d, , , h, r] = at(t); return steps(-1, 1, 2).map((s) => V(s * Math.max(0.02, d - 0.15), h - 0.95, z + r * 0.85)); }), { flip: true }), 0x5b4038);
  both((s) => put('body', 'plain', sheet(steps(0.8, 1, 14).map((t) => { const [z, d, , , h, r] = at(t); return [V(s * Math.max(0.01, d - 0.12), h - 1, z + r * 0.85), V(s * Math.max(0.01, d - 0.1), h, z + r)]; }), { flip: s < 0 }), 0xc9ccc6));
  // Breakwater, windlass, bitts and a foremast on the forecastle
  put('body', 'plain', box(13, 1.5, 0.2, 0, 6.1, 35.8 + 4.2, 0.02, [-0.25, 0, 0]), WHITE);
  both((s) => { put('body', 'plain', new THREE.CylinderGeometry(0.55, 0.55, 1.1, 14).rotateZ(Math.PI / 2).translate(s * 1.7, 6.6, 45.5), 0x3f5a46); put('body', 'plain', box(1.6, 0.8, 1.6, s * 1.7, 6, 45.6, 0.05), 0x3f5a46); for (const dz of [0, 0.9]) put('body', 'plain', new THREE.CylinderGeometry(0.2, 0.22, 0.9, 10).translate(s * 4.4, 6, 42.5 + dz), BLACK); });
  put('body', 'plain', rod([0, 5.8, 48], [0, 13.5, 48], 0.16, 8), WHITE); put('body', 'plain', box(1.2, 0.12, 0.3, 0, 12.2, 48), WHITE);
  // Anchors in their hawse pipes
  both((s) => { put('body', 'plain', tube([[s * 5.5, 5.2, 47.6], [s * 5.25, 4.2, 47.9]], 0.16, 6), 0x23262a); put('body', 'plain', box(0.25, 0.3, 1.7, s * 5.05, 3.6, 48, 0.06, [0, 0, s * 0.3]), 0x23262a); });
  // Hatch covers and the lashing bridges between the bays; the cell guides' posts along the sides
  for (const z of SHIP.bays) {
    // (the last one stands where she narrows to the bow: four boxes across)
    const w = z > 35 ? 5.4 : 8.1;
    put('body', 'plain', box(z > 35 ? 10.6 : 15.4, 0.7, 6.3, 0, 5.05 - 0.36, z, 0.05), 0x7b4a35);
    const b = z + 3.5;
    for (const x of [-8.1, -5.4, -2.7, 0, 2.7, 5.4, 8.1]) if (Math.abs(x) <= w) put('body', 'plain', box(0.22, 5.2, 0.35, x, 7.6, b, 0.02), 0xa9aca5);
    for (const y of [7.6, 10.2]) put('body', 'plain', box(w * 2 + 0.4, 0.14, 0.62, 0, y, b, 0.02), 0x8f938c);
    for (const y of [8.6, 11.2]) put('body', 'plain', rod([-w - 0.1, y, b + 0.28], [w + 0.1, y, b + 0.28], 0.035, 4), 0xd8dbd6);
  }
  // The house aft: six decks stepping in, the bridge across the top with its wings
  const house = (y, w, d, z, h, c = WHITE) => put('body', 'plain', box(w, h, d, 0, y + h / 2, z, 0.12), c);
  house(5.1, 15.6, 11.4, -39.2, 2.7); for (let k = 0; k < 5; k++) house(7.8 + k * 2.6, 13.6 - k * 0.3, 9.6 - k * 0.35, -39.2 + k * 0.1, 2.6);
  for (let k = 0; k < 6; k++) {
    const y = 6.5 + k * 2.6, w = k ? 13.6 - (k - 1) * 0.3 : 15.6, front = k ? -39.2 + (k - 1) * 0.1 + (9.6 - (k - 1) * 0.35) / 2 : -33.5, d = k ? 9.6 - (k - 1) * 0.35 : 11.4;
    for (let x = -w / 2 + 1.1; x < w / 2 - 0.6; x += 1.55) { pane(m, 0.72, 0.8, x, y + 0.2, front + 0.01, 'z'); pane(m, 0.72, 0.8, x, y + 0.2, front - d - 0.01, '-z'); }
    both((s) => { for (let i = 0; i < 5; i++) pane(m, 0.7, 0.8, s * (w / 2 + 0.01), y + 0.2, front - 1.2 - i * ((d - 2.4) / 4), 'x'); put('body', 'plain', box(1.25, 0.12, d, s * (w / 2 + 0.6), y - 1.35, front - d / 2, 0.02), 0xb9bdb6); rail(m, [[s * (w / 2 + 1.2), front], [s * (w / 2 + 1.2), front - d]], y - 1.3); });
    if (k) for (let i = 0; i < 9; i++) put('body', 'plain', box(0.7, 0.05, 0.26, 7.5 + 0.35, y - 3.9 + i * 0.3, -44.4 + i * 0.3, 0.01), 0x9a9e98);
  }
  put('body', 'plain', box(17.4, 0.25, 6.2, 0, 20.9, -37.4, 0.06), 0xb9bdb6); house(21, 12.4, 5.4, -37.2, 2.7);
  put('body', 'plain', box(11.9, 1.15, 0.05, 0, 22.75, -34.47, 0.01, [-0.06, 0, 0]), GLASS); both((s) => { put('body', 'plain', box(0.05, 1.1, 4.8, s * 6.22, 22.7, -37.2, 0.01), GLASS); rail(m, [[s * 6.4, -34.4], [s * 8.6, -34.4], [s * 8.6, -40.3], [s * 6.4, -40.3]], 21); });
  for (let x = -5.4; x < 5.6; x += 1.2) put('body', 'plain', box(0.1, 1.2, 0.08, x, 22.75, -34.44, 0.01), WHITE);
  put('body', 'plain', box(13, 0.2, 6, 0, 23.8, -37.2, 0.05), 0x6e7a70);
  // Mast, radars, aerials
  put('body', 'plain', tube([[0, 23.8, -38.5], [0, 30.5, -38.5]], 0.22, 8), WHITE); both((s) => put('body', 'plain', rod([s * 1.1, 23.8, -39.6], [0, 28.5, -38.5], 0.09, 6), WHITE));
  put('body', 'plain', box(3.4, 0.16, 0.3, 0, 27.4, -38.1), WHITE); put('body', 'plain', box(2.4, 0.2, 0.32, 0, 29, -38.1), 0xc9ccc6); put('body', 'plain', new THREE.SphereGeometry(0.75, 14, 10).translate(4.2, 24.9, -38), 0xf0f1ec);
  // The funnel, raked, its band and pipes
  put('body', 'plain', sheet(steps(0, 1, 6).map((t) => steps(0, TAU, 20).map((a) => V(Math.cos(a) * 1.75 * Math.abs(Math.cos(a)) ** -0.25 * 0.9, 5.1 + t * 18.5, -47.6 - t * 0.8 + Math.sin(a) * 2.3))), { crease: 0.9 }), 0x155a3a);
  put('body', 'plain', sheet(steps(0, 1, 2).map((t) => steps(0, TAU, 20).map((a) => V(Math.cos(a) * 1.79 * Math.abs(Math.cos(a)) ** -0.25 * 0.9, 19 + t * 2, -48.2 - t * 0.09 + Math.sin(a) * 2.34))), { crease: 0.9 }), 0xe8e6da);
  for (const [x, dz] of [[-0.6, 0.6], [0.5, 0.5], [0, -0.7]]) put('body', 'plain', rod([x, 23.2, -48.4 + dz], [x, 25.2, -48.7 + dz], 0.24, 9), BLACK);
  put('body', 'plain', box(3, 0.1, 4.2, 0, 23.5, -48.4, 0.02), BLACK);
  // The free-fall boat over the stern and the boats' davits; winches and rails aft
  put('body', 'plain', sheet(steps(0, 1, 12).map((t) => steps(0, TAU, 12).map((a) => { const r = Math.sin(Math.min(1, t * 1.25 + 0.12) * Math.PI * 0.5) * (t > 0.85 ? (1 - t) / 0.15 : 1); return V(3.8 + Math.cos(a) * 1.15 * r, 10.4 - t * 3 + Math.sin(a) * 1.2 * r, -46.5 - t * 6.6); })), { flip: true, crease: 1 }), 0xe2591c);
  both((s) => put('body', 'plain', rod([3.8 + s * 1.1, 11, -45.8], [3.8 + s * 1.1, 6.6, -55], 0.12, 5), WHITE)); for (const z of [-47, -51, -54]) both((s) => put('body', 'plain', rod([3.8 + s * 1.1, 5.2, z], [3.8 + s * 1.1, 10.8 + (z + 46) * 0.47, z], 0.1, 5), WHITE));
  both((s) => { put('body', 'plain', new THREE.CylinderGeometry(0.6, 0.6, 1.4, 12).rotateZ(Math.PI / 2).translate(s * 5 - 2.2, 6, -52), 0x3f5a46); rail(m, [[s * 7.4, -56.3], [s * 8.2, -50], [s * 8.4, -44], [s * 8.45, -31]], 5.1); rail(m, [[s * 8.45, -30], [s * 8.45, 27]], 5.1); });
  rail(m, [[-7.4, -56.6], [7.4, -56.6]], 5.2);
  // Rust that runs from the scuppers and the anchors, tyres' rubs along the side
  both((s) => { for (let i = 0; i < 16; i++) { const t = 0.12 + i * 0.045, f = at(t); put('body', 'plain', box(0.012, 0.8 + (i % 4) * 0.5, 0.05 + (i % 3) * 0.035, s * (f[1] - 0.002), 4.4 - (i % 4) * 0.25, f[0] + (i % 5) * 0.7, 0.003), i % 3 ? 0x43393a : 0x33475a); } });
  for (const [, ms] of m.parts) for (const [, list] of ms) for (const g of list) g.translate(0, 12, 0);
  shade(m.parts, { reach: 2.6, dusty: false });
  for (const [, ms] of m.parts) for (const [, list] of ms) for (const g of list) g.translate(0, -12, 0);
  return m.parts;
}

// ================================================================ the harbour tug: 24 m
function tug() {
  const m = start(); const { put, sheet, box, rod, tube, steps } = m;
  const at = (t) => { const [deck, water, high, rake] = curve([[0, 2.6, 1.8, 1.5, -0.4], [0.12, 3.7, 3.1, 1.4, 0], [0.55, 4, 3.6, 1.7, 0], [0.8, 3.6, 2.6, 2.4, 0.3], [0.93, 2, 0.9, 3, 0.8], [1, 0.3, 0.1, 3.2, 1.1]], t); return [lerp(-12, 11, t), deck, water, 2, high, rake]; };
  hull(m, { at, n: 26, bands: [[-99, 0.1, 4, 0x7c2a22], [0.1, 0.78, 3, 0x18191b], [0.78, 99, 1, 0xd8a31c]] });
  put('body', 'plain', sheet(steps(0, 1, 18).map((t) => { const [z, d, , , h, r] = at(t); return steps(-1, 1, 2).map((s) => V(s * Math.max(0.02, d - 0.1), h - 0.55, z + r * 0.8)); }), { flip: true }), 0x6e3428);
  both((s) => { put('body', 'plain', sheet(steps(0, 1, 18).map((t) => { const [z, d, , , h, r] = at(t); return [V(s * Math.max(0.01, d - 0.08), h - 0.6, z + r * 0.8), V(s * Math.max(0.01, d - 0.06), h, z + r)]; }), { flip: s < 0 }), 0xb58a1c);
    // The rubber along her sides, tyres hung from the rail
    put('body', 'plain', tube(steps(0.02, 0.98, 14).map((t) => { const [z, d, , , h, r] = at(t); return [s * (d + 0.1), h - 0.25, z + r * 0.85]; }), 0.22, 7), RUBBER);
    for (let i = 0; i < 6; i++) { const [z, d, , , h] = at(0.16 + i * 0.12); put('body', 'plain', new THREE.TorusGeometry(0.42, 0.17, 8, 14).rotateY(Math.PI / 2).translate(s * (d + 0.18), h - 0.85, z), 0x1c1c1d); } });
  put('body', 'plain', new THREE.TorusGeometry(1.5, 0.42, 8, 16, Math.PI).rotateX(Math.PI / 2).rotateY(0).translate(0, 2.4, 10.4), RUBBER);
  put('body', 'plain', box(5, 2.4, 8.5, 0, 2.3, 1.4, 0.18), WHITE); put('body', 'plain', box(4.1, 2.2, 4.6, 0, 4.55, 2.2, 0.16), WHITE); put('body', 'plain', box(3.5, 2.1, 3.1, 0, 6.65, 2.5, 0.12), WHITE);
  put('body', 'plain', box(4.2, 0.16, 3.9, 0, 7.78, 2.5, 0.05), 0xd8a31c);
  put('body', 'plain', box(3.3, 0.95, 0.05, 0, 6.95, 4.07, 0.01), GLASS); put('body', 'plain', box(3.3, 0.95, 0.05, 0, 6.95, 0.93, 0.01), GLASS); both((s) => { put('body', 'plain', box(0.05, 0.95, 2.8, s * 1.77, 6.95, 2.5, 0.01), GLASS); for (const z of [-1.5, 0.3, 2.1, 3.9]) put('body', 'plain', new THREE.CylinderGeometry(0.22, 0.22, 0.04, 14).rotateZ(Math.PI / 2).translate(s * 2.51, 2.6, z), GLASS); put('body', 'plain', tube([[s * 1.5, 3.4, -2], [s * 1.5, 7, -2.1], [s * 1.5, 7.6, -2.4]], 0.32, 9), 0x18191b); put('body', 'plain', box(0.75, 1.2, 0.75, s * 1.5, 5, -2.05, 0.05), 0xd8a31c); rail(m, [[s * 2.4, 5.4], [s * 2.4, -2.6]], 3.5, 0.95); });
  put('body', 'plain', rod([0, 7.8, 2], [0, 11.5, 1.8], 0.09, 7), WHITE); put('body', 'plain', box(1.7, 0.12, 0.2, 0, 9.8, 1.95), WHITE); put('body', 'plain', box(1.2, 0.14, 0.22, 0, 8.7, 2.2), 0xc9ccc6);
  // Towing winch and hook aft, a coil of rope
  put('body', 'plain', new THREE.CylinderGeometry(0.75, 0.75, 1.8, 14).rotateZ(Math.PI / 2).translate(0, 1.9, -4.8), 0x3f5a46); both((s) => put('body', 'plain', new THREE.CylinderGeometry(1, 1, 0.12, 16).rotateZ(Math.PI / 2).translate(s * 0.95, 1.9, -4.8), 0x3f5a46));
  for (let i = 0; i < 4; i++) put('body', 'plain', new THREE.TorusGeometry(0.75 - (i % 2) * 0.12, 0.075, 6, 16).rotateX(Math.PI / 2).translate(1.5, 1.05 + i * 0.12, -8), 0xb9a274);
  for (const [, ms] of m.parts) for (const [, list] of ms) for (const g of list) g.translate(0, 6, 0);
  shade(m.parts, { reach: 1.6, dusty: false });
  for (const [, ms] of m.parts) for (const [, list] of ms) for (const g of list) g.translate(0, -6, 0);
  return m.parts;
}

// ================================================================ the reach stacker: body, and the boom that lifts (node 'boom', turning at y 3.3, z -3.1)
function stacker() {
  const m = start(); const { put, box, rod, tube, sheet, steps } = m; const Y = 0xd99a12;
  put('body', 'plain', box(2.3, 0.75, 7.6, 0, 1.45, -0.2, 0.1), 0x3a3c3f); put('body', 'plain', box(3.4, 1.2, 2.2, 0, 1.75, -3.7, 0.25), Y); put('body', 'plain', box(3.1, 0.35, 0.3, 0, 1, -4.85, 0.06), BLACK);
  both((s) => { put('body', 'plain', box(0.95, 0.7, 3.4, s * 1.5, 1.85, -0.9, 0.1), Y); put('body', 'plain', box(1.25, 0.1, 2.1, s * 1.72, 1.78, 2.7, 0.04), Y); put('body', 'plain', box(0.12, 0.5, 2.1, s * 1.12, 1.6, 2.7, 0.03), Y); put('body', 'plain', box(1.25, 0.3, 0.1, s * 1.72, 1.66, 1.62, 0.03, [0.5, 0, 0]), Y); put('body', 'plain', box(0.06, 0.55, 0.06, s * 1.55, 0.85, -0.3), DARK);
    for (let i = 0; i < 3; i++) put('body', 'plain', box(0.5, 0.05, 0.28, s * 1.9, 0.75 + i * 0.4, -0.6, 0.01), DARK);
    put('body', 'plain', box(0.02, 0.3, 1.5, s * 1.99, 1.85, -0.9, 0.004), BLACK);
    wheel(m, 'body', s * 1.32, 0.82, 2.7, 0.82, 0.6, 0xc9c9c2); wheel(m, 'body', s * 2.0, 0.82, 2.7, 0.82, 0.6, 0xc9c9c2); wheel(m, 'body', s * 1.45, 0.82, -3.2, 0.82, 0.62, 0xc9c9c2); });
  // The cab
  const cz = -0.9; put('body', 'plain', box(1.35, 0.35, 1.75, 0, 2.05, cz, 0.05), DARK); put('body', 'plain', box(1.3, 1.45, 1.65, 0, 2.95, cz, 0.12), 0x20262b); put('body', 'plain', box(1.42, 0.12, 1.85, 0, 3.72, cz, 0.05), Y);
  both((s) => { for (const z of [cz + 0.82, cz - 0.82]) put('body', 'plain', rod([s * 0.65, 2.2, z], [s * 0.62, 3.7, z], 0.045, 5), Y); }); put('body', 'plain', new THREE.CylinderGeometry(0.09, 0.1, 0.16, 10).translate(0.4, 3.86, cz), 0xe07818);
  put('body', 'plain', tube([[1.35, 2.3, -3.3], [1.35, 3.3, -3.3], [1.35, 3.5, -3.5]], 0.09, 7), BLACK);
  for (let i = 0; i < 6; i++) put('body', 'plain', box(1.9, 0.05, 0.06, 0, 1.5 + i * 0.12, -4.82), BLACK);
  // The boom: two boxes one in the other, its rams; made level, pointing +z from the pivot
  const at = (g) => g; put('boom', 'plain', at(box(0.75, 0.85, 6.4, 1.05 * 0, 3.75, 0.2, 0.06)), Y); put('boom', 'plain', box(0.56, 0.64, 3.4, 0, 3.75, 4.6, 0.05), 0xc48a10); put('boom', 'plain', box(0.8, 0.9, 0.16, 0, 3.75, 3.4, 0.03), 0xb17c0e);
  put('boom', 'plain', box(0.5, 1.1, 0.5, 0, 3.4, 6.2, 0.06), DARK);
  shade(m.parts, { reach: 1.3 });
  return m.parts;
}

// ================================================================ the forklift
function forklift() {
  const m = start(); const { put, box, rod } = m; const Y = 0xc9471b;
  put('body', 'plain', box(1.1, 0.62, 1.5, 0, 0.62, -0.25, 0.1), Y); put('body', 'plain', box(1.14, 0.75, 0.5, 0, 0.72, -0.98, 0.16), 0x3c3e41); put('body', 'plain', box(0.5, 0.12, 0.45, 0, 1.02, -0.4, 0.05), BLACK); put('body', 'plain', box(0.48, 0.5, 0.1, 0, 1.3, -0.64, 0.04, [-0.12, 0, 0]), BLACK);
  both((s) => { wheel(m, 'body', s * 0.5, 0.33, 0.62, 0.33, 0.24, 0xd8d8d0, 16); wheel(m, 'body', s * 0.46, 0.27, -0.85, 0.27, 0.2, 0xd8d8d0, 16); put('body', 'plain', rod([s * 0.5, 0.9, 0.45], [s * 0.42, 2.08, 0.2], 0.03, 6), BLACK); put('body', 'plain', rod([s * 0.5, 0.95, -1], [s * 0.42, 2.08, -0.75], 0.03, 6), BLACK);
    put('body', 'plain', box(0.09, 2.2, 0.12, s * 0.3, 1.2, 0.98, 0.02), 0x2c2e31); put('fork', 'plain', box(0.11, 0.04, 1.1, s * 0.22, 0.12, 1.62, 0.01), 0x55585c); put('fork', 'plain', box(0.11, 0.55, 0.04, s * 0.22, 0.38, 1.08, 0.01), 0x55585c); });
  put('body', 'plain', box(0.92, 0.05, 1.05, 0, 2.1, -0.28, 0.02), BLACK); for (let i = -3; i <= 3; i++) put('body', 'plain', box(0.03, 0.03, 1, i * 0.13, 2.14, -0.28), BLACK); put('body', 'plain', box(0.7, 0.07, 0.08, 0, 2.28, 0.98), 0x2c2e31); put('fork', 'plain', box(0.95, 0.09, 0.05, 0, 0.6, 1.06), 0x2c2e31); put('fork', 'plain', box(0.95, 0.09, 0.05, 0, 0.2, 1.06), 0x2c2e31);
  put('body', 'plain', new THREE.TorusGeometry(0.17, 0.018, 6, 16).rotateX(-0.9).translate(0, 1.32, 0.12), BLACK); put('body', 'plain', rod([0, 0.95, 0.35], [0, 1.31, 0.13], 0.02, 6), BLACK);
  shade(m.parts, { reach: 0.8 });
  return m.parts;
}

// ================================================================ the lorry: an old cab-over tractor and its skeleton trailer (the paint is given in the game)
function lorry() {
  const m = start(); const { put, box, rod, tube, sheet, steps } = m;
  // The cab, z 3.4 to 5.6: sides, a windscreen that leans, a sun visor, the grille, step and bumper
  const F = 5.62, B = 3.55, W = 1.2;
  const prof = [[B, 1.05], [B, 3.0], [B + 0.25, 3.12], [F - 0.42, 3.1], [F - 0.28, 2.98], [F - 0.02, 1.95], [F, 1.3], [F - 0.03, 0.75], [B + 1.5, 0.75], [B + 1.42, 1.05]];
  const shape = new THREE.Shape(prof.map(([z, y]) => new THREE.Vector2(z, y)));
  const cab = new THREE.ExtrudeGeometry(shape, { depth: W * 2 - 0.12, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelOffset: -0.06, bevelSegments: 2 }).translate(0, 0, -(W - 0.06)).rotateY(-Math.PI / 2);
  put('body', 'paint', cab);
  const lean = Math.atan2(0.26, 1.03);
  put('body', 'plain', box(2.06, 0.92, 0.04, 0, 2.44, F - 0.145, 0.03, [-lean, 0, 0]), GLASS); put('body', 'plain', box(2.2, 0.06, 0.34, 0, 3.02, F - 0.12, 0.02, [0.35, 0, 0]), BLACK); put('body', 'plain', rod([0.1, 1.98, F + 0.02], [0.75, 2.05, F - 0.02], 0.012, 4), BLACK);
  put('body', 'plain', box(1.7, 0.5, 0.05, 0, 1.5, F + 0.01, 0.02), 0x1a1b1c); for (let i = 0; i < 5; i++) put('body', 'plain', box(1.66, 0.025, 0.05, 0, 1.3 + i * 0.1, F + 0.03, 0.005), 0x55585a);
  put('body', 'plain', box(2.42, 0.36, 0.22, 0, 0.72, F - 0.02, 0.06), 0xb9b4a6);
  both((s) => { put('body', 'plain', box(0.03, 0.72, 1.05, s * (W + 0.005), 2.42, F - 0.98, 0.02), GLASS); put('body', 'plain', box(0.02, 1.5, 0.02, s * (W + 0.004), 1.85, F - 1.56), 0x2a2a2a); put('body', 'plain', box(0.02, 1.5, 0.02, s * (W + 0.004), 1.85, F - 0.38), 0x2a2a2a); put('body', 'plain', box(0.03, 0.035, 0.16, s * (W + 0.015), 1.82, F - 1.42), 0x222222);
    put('body', 'plain', box(0.34, 0.2, 0.05, s * 0.93, 0.76, F + 0.09, 0.03), 0xe9e4d2); put('body', 'plain', box(0.12, 0.16, 0.05, s * 1.14, 0.98, F + 0.0, 0.02), 0xd9781c);
    put('body', 'plain', rod([s * W, 2.75, F - 0.25], [s * (W + 0.3), 2.7, F - 0.05], 0.018, 5), BLACK); put('body', 'plain', box(0.2, 0.46, 0.06, s * (W + 0.32), 2.42, F - 0.04, 0.03), BLACK);
    put('body', 'plain', sheet(steps(0, Math.PI, 10).map((a) => [V(s * 0.78, 0.55 + Math.sin(a) * 0.62, 4.5 + Math.cos(a) * 0.62), V(s * 1.22, 0.55 + Math.sin(a) * 0.62, 4.5 + Math.cos(a) * 0.62)]), { flip: s > 0 }), 0x202122);
    wheel(m, 'body', s * 1.02, 0.5, 4.5, 0.5, 0.3, 0x9c6b3e, 16, 6);
    // Twin wheels: one axle under the tractor, three under the trailer
    for (const z of [1.75, -4.1, -5.35]) for (const x of [0.86, 1.16]) wheel(m, 'body', s * x, 0.5, z, 0.5, 0.27, 0x8d5f38, 13, 0);
    put('body', 'plain', box(0.13, 0.24, 5.3, s * 0.42, 0.86, 2.75, 0.02), 0x2a2826); put('body', 'plain', box(0.15, 0.34, 10.6, s * 0.5, 1.18, -1.6, 0.02), RUST);
    put('body', 'plain', box(0.5, 0.4, 0.9, s * 0.86, 0.72, 3.05, 0.08), s > 0 ? 0x6f6a60 : 0x35322e); put('body', 'plain', box(0.1, 0.95, 0.1, s * 0.75, 0.55, 0.2), 0x4c4a46); put('body', 'plain', box(0.28, 0.05, 0.28, s * 0.75, 0.08, 0.2), 0x4c4a46);
    put('body', 'plain', box(0.52, 0.42, 0.02, s * 0.98, 0.55, -6.0), 0x1b1a18); put('body', 'plain', box(0.26, 0.12, 0.05, s * 0.88, 0.98, -6.88), 0xa31d18); });
  for (const z of [3.2, 0.9, -1.4, -3.6, -6.8]) put('body', 'plain', box(2.42, 0.16, 0.2, 0, 1.28, z - 0.05, 0.02), RUST);
  put('body', 'plain', box(2.4, 0.12, 0.1, 0, 0.6, -6.85, 0.02), 0xb9b4a6); put('body', 'plain', tube([[-0.95, 1, 3.35], [-0.95, 2.9, 3.35], [-0.95, 3.15, 3.25]], 0.07, 7), 0x3a342e);
  put('body', 'plain', tube([[0.3, 1.7, 3.5], [0.35, 1.3, 3.2], [0.2, 1.45, 2.9], [0.1, 1.35, 2.7]], 0.025, 5), 0x9c1c1c); put('body', 'plain', tube([[-0.1, 1.7, 3.5], [-0.05, 1.25, 3.2], [0, 1.45, 2.9], [0, 1.35, 2.7]], 0.025, 5), 0x1f3fa0);
  shade(m.parts, { reach: 1.1 });
  return m.parts;
}

const MAKE = { ship: [ship, 0.55, 0.9], tug: [tug, 0.45], stacker: [stacker, 0.5], forklift: [forklift, 0.5], lorry: [lorry, 0.5, 0.3] };
const [out, ...names] = process.argv.slice(2);
for (const n of out ? (names.length ? names : Object.keys(MAKE)) : []) {
  const [make, ratio, skip] = MAKE[n];
  FAR = 0;
  await write(make(), `${out}/${n}.glb`, { ratio, looks: { paint: [[1, 1, 1, 1], 0.55, 0.1] } });
  if (!skip) continue;
  FAR = skip;
  await write(make(), `${out}/${n}.far.glb`, { ratio: 0.4, looks: { paint: [[1, 1, 1, 1], 0.55, 0.1] } });
}
