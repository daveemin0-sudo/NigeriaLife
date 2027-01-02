// film.mjs outdir : what a film crew brings into a room: a cinema camera on its legs, a soft lamp on a stand, a chair for the
// director, a board on the floor. All of it is made here and nothing is from elsewhere.   node film.mjs ../../public/models/rooms
import { THREE, TAU, V } from '../kit.mjs';
import { at, both, finish, part } from './part.mjs';
const H = Math.PI / 2, BLACK = 0x17181b, GREY = 0x3a3d42, STEEL = 0xaab0b5;
const range = (n, fn) => Array.from({ length: n }, (_, i) => fn(i));
const sandbag = (k, x, z, turn = 0) => both((s) => k.p(new THREE.SphereGeometry(0.11, 10, 6), 0x2a2c30, at(x + Math.cos(turn) * s * 0.1, 0.055, z - Math.sin(turn) * s * 0.1, 0, turn).multiply(new THREE.Matrix4().makeScale(1, 0.5, 1.25))));

// It looks along +z, its lens at 1.5 m
part('filmcamera', (k) => {
  for (const a of [0, TAU / 3, -TAU / 3]) {
    const [x, z] = [Math.sin(a + Math.PI), Math.cos(a + Math.PI)], foot = [x * 0.52, 0.03, z * 0.52], knee = [x * 0.27, 0.68, z * 0.27], top = [x * 0.06, 1.2, z * 0.06];
    both((s) => k.bar([[top[0] + z * s * 0.025, top[1], top[2] - x * s * 0.025], [knee[0] + z * s * 0.035, knee[1], knee[2] - x * s * 0.035]], 0.013, 0x202226, 8));
    k.bar([[knee[0], knee[1] + 0.08, knee[2]], foot], 0.014, STEEL, 8); k.b(0.09, 0.05, 0.07, ...knee, BLACK, 0.01, [0, a, 0]); k.p(k.cyl(0.03, 0.03, 10), BLACK, at(foot[0], 0.015, foot[2]));
    k.bar([[knee[0], 0.42, knee[2]], [0, 0.4, 0]], 0.007, GREY, 6);
  }
  k.p(k.cyl(0.07, 0.05, 18), BLACK, at(0, 1.22, 0)); k.p(k.cyl(0.05, 0.09, 16), GREY, at(0, 1.28, 0)); k.b(0.11, 0.03, 0.26, 0, 1.345, 0, BLACK, 0.008); k.bar([[0.07, 1.3, -0.02], [0.13, 1.24, -0.24], [0.14, 1.2, -0.42]], 0.009, GREY, 7); k.p(k.cyl(0.016, 0.12, 10), BLACK, at(0.14, 1.19, -0.45, H - 0.25));
  k.b(0.15, 0.17, 0.26, 0, 1.45, -0.03, 0x24262a, 0.014); k.b(0.152, 0.05, 0.18, 0, 1.47, -0.04, 0x31343a, 0.006); k.b(0.10, 0.14, 0.09, 0, 1.45, -0.205, BLACK, 0.01);     // (body, battery)
  k.p(k.cyl(0.055, 0.08, 20), BLACK, at(0, 1.45, 0.135, H)); k.p(k.cyl(0.062, 0.05, 24), 0x2b2d31, at(0, 1.45, 0.19, H)); k.p(k.cyl(0.058, 0.07, 24), BLACK, at(0, 1.45, 0.25, H)); k.p(k.cyl(0.0575, 0.006, 24), 0xb8862f, at(0, 1.45, 0.222, H)); k.mirror(new THREE.CircleGeometry(0.046, 22), 0x223040, at(0, 1.45, 0.2865));
  for (const [w, h, x, y] of [[0.24, 0.02, 0, 0.085], [0.24, 0.02, 0, -0.085], [0.02, 0.19, -0.11, 0], [0.02, 0.19, 0.11, 0]]) k.b(w, h, 0.05, x, 1.45 + y, 0.315, BLACK, 0.004);      // (matte box and its flag)
  k.b(0.25, 0.006, 0.15, 0, 1.585, 0.39, BLACK, 0, [-0.5, 0, 0]); both((s) => k.bar([[s * 0.035, 1.35, -0.16], [s * 0.035, 1.35, 0.34]], 0.0075, STEEL, 8)); k.p(k.cyl(0.034, 0.026, 20), GREY, at(-0.085, 1.42, 0.2, 0, 0, H));
  k.bar([[0, 1.54, -0.1], [0, 1.61, -0.08], [0, 1.62, 0.02], [0, 1.54, 0.05]], 0.011, BLACK, 8); k.b(0.15, 0.095, 0.02, -0.16, 1.58, -0.02, BLACK, 0.005, [0, 0.5, 0]); k.l(new THREE.PlaneGeometry(0.13, 0.076), 0x5a88a8, at(-0.166, 1.58, -0.031, 0, Math.PI + 0.5)); k.bar([[-0.05, 1.53, 0], [-0.13, 1.55, -0.01]], 0.006, GREY, 6); k.p(k.cyl(0.021, 0.08, 14), BLACK, at(0.07, 1.53, -0.15, H)); k.l(k.ball(0.007, 8, 6), 0xff2a1a, at(0.05, 1.55, 0.09));
  sandbag(k, 0, 0, 0.6);
});

// A lamp in a square of white cloth, looking along +z and a little down
part('softbox', (k) => {
  for (const a of [0.3, 0.3 + TAU / 3, 0.3 - TAU / 3]) { const [x, z] = [Math.sin(a), Math.cos(a)]; k.bar([[0, 0.34, 0], [x * 0.46, 0.02, z * 0.46]], 0.011, GREY, 8); k.bar([[0, 0.12, 0], [x * 0.3, 0.15, z * 0.3]], 0.007, GREY, 6); }
  k.m(k.cyl(0.017, 1.0, 12), STEEL, at(0, 0.62, 0)); k.m(k.cyl(0.013, 0.9, 12), STEEL, at(0, 1.5, 0)); for (const y of [1.1, 1.72]) { k.p(k.cyl(0.026, 0.06, 12), BLACK, at(0, y, 0)); k.p(k.cyl(0.018, 0.03, 8), BLACK, at(0.035, y, 0, 0, 0, H)); }
  const M = at(0, 1.98, 0.02, 0.28); const put = (g, c, t) => k.p(g, c, M.clone().multiply(t));
  put(k.box(0.15, 0.15, 0.22, 0, 0, 0, 0.02), BLACK, at(0, 0, -0.14)); put(k.cyl(0.075, 0.06, 18), GREY, at(0, 0, 0, H));
  const [a, b, d] = [0.09, 0.42, 0.36], q = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  q.forEach(([x, y], i) => { const [u, v] = q[(i + 1) % 4], g = new THREE.BufferGeometry(); const P = [[x * a, y * a, 0], [u * a, v * a, 0], [u * b, v * b * 0.78, d], [x * a, y * a, 0], [u * b, v * b * 0.78, d], [x * b, y * b * 0.78, d]]; g.setAttribute('position', new THREE.Float32BufferAttribute(P.flat(), 3)); g.computeVertexNormals(); const back = g.clone(); put(g, 0x1d1f23, at(0, 0, 0.02)); const p = back.attributes.position; for (let t = 0; t < 6; t += 3) { const s = [p.getX(t + 1), p.getY(t + 1), p.getZ(t + 1)]; p.setXYZ(t + 1, p.getX(t + 2), p.getY(t + 2), p.getZ(t + 2)); p.setXYZ(t + 2, ...s); } back.computeVertexNormals(); put(back, 0xcfd2d4, at(0, 0, 0.015)); });
  k.l(new THREE.PlaneGeometry(0.82, 0.64), 0xfff0d2, M.clone().multiply(at(0, 0, 0.37))); for (const [w, h, x, y] of [[0.86, 0.02, 0, 0.33], [0.86, 0.02, 0, -0.33], [0.02, 0.66, 0.42, 0], [0.02, 0.66, -0.42, 0]]) put(k.box(w, h, 0.03, 0, 0, 0, 0.004), BLACK, at(x, y, 0.38));
  k.bar([[0, 1.9, -0.16], [0.06, 1.2, -0.12], [0.03, 0.3, -0.16], [0.2, 0.012, -0.34], [0.5, 0.012, -0.5]], 0.006, BLACK, 6); sandbag(k, 0.18, 0.3, 0.3);
});

// The director's folding chair, and a board that says what is being shot (its words are painted in the game)
part('directorchair', (k) => {
  const wood = 0x8a5a34; both((s) => { for (const [a, b] of [[-0.2, 0.2], [0.2, -0.2]]) k.b(0.03, 0.66, 0.03, s * 0.27, 0.3, 0, wood, 0.005, [Math.atan2(b - a, 0.6), 0, 0]); k.b(0.04, 0.025, 0.46, s * 0.27, 0.015, 0, wood, 0.006); k.b(0.055, 0.025, 0.44, s * 0.28, 0.66, 0, wood, 0.008); k.b(0.03, 0.5, 0.03, s * 0.27, 0.82, -0.19, wood, 0.006); });
  const seat = range(7, (i) => { const u = i / 6, y = 0.46 - 0.035 * Math.sin(u * Math.PI); return [V(-0.26 + 0.52 * u, y, -0.19), V(-0.26 + 0.52 * u, y, 0.19)]; }); k.p(k.sheet(seat), 0x1b1d22); k.p(k.sheet(seat, { flip: true }), 0x1b1d22);
  const back = range(7, (i) => { const u = i / 6, z = -0.205 - 0.03 * Math.sin(u * Math.PI); return [V(-0.28 + 0.56 * u, 0.86, z), V(-0.28 + 0.56 * u, 1.05, z)]; }); k.p(k.sheet(back), 0x1b1d22); k.p(k.sheet(back, { flip: true }), 0x1b1d22);
});
part('floorboard', (k) => { both((s) => { k.b(0.62, 0.96, 0.02, 0, 0.475, s * 0.13, 0x202226, 0.006, [-s * 0.27, 0, 0]); }); });
// For a talk in a hotel's hall: a low stage with carpet on it and a lit line along its foot, a wall of screens on a frame, a desk to speak from, gold chairs
const GOLD = 0xd4a94a;
part('goldchair', (k) => { for (const x of [-0.19, 0.19]) { k.m(k.rod([x, 0, 0.19], [x, 0.46, 0.18], 0.013, 6), GOLD); k.m(k.rod([x, 0, -0.2], [x * 0.95, 0.94, -0.24], 0.013, 6), GOLD); } for (const y of [0.56, 0.72, 0.92]) k.m(k.rod([-0.18, y, -0.215 - (y - 0.56) * 0.05], [0.18, y, -0.215 - (y - 0.56) * 0.05], 0.012, 6), GOLD); for (let i = 0; i < 5; i++) k.m(k.rod([-0.12 + i * 0.06, 0.56, -0.215], [-0.12 + i * 0.06, 0.92, -0.235], 0.007, 4), GOLD); k.mb(0.42, 0.025, 0.4, 0, 0.45, 0, GOLD, 0.01); k.b(0.39, 0.05, 0.37, 0, 0.485, 0, 0xf4efe4, 0.022); });
part('riser', (k) => { k.b(5, 0.44, 2.2, 0, 0.22, 0, 0x15161a, 0.006); k.b(5.02, 0.06, 2.22, 0, 0.47, 0, 0x1d2536, 0.012); k.mb(5.03, 0.012, 0.02, 0, 0.44, 1.11, 0xb9bec4, 0); k.l(k.box(4.96, 0.014, 0.012, 0, 0.05, 1.106, 0), 0x6aa8ff); k.b(1.2, 0.24, 0.32, 1.9, 0.12, 1.26, 0x1d2536, 0.012); });
part('screenwall', (k) => { k.b(3.96, 1.9, 0.07, 0, 1.45, 0, 0x0c0d10, 0.006); both((s) => { k.mb(0.05, 2.4, 0.05, s * 1.7, 1.2, -0.12, 0x3a3d42); k.bar([[s * 1.7, 1.6, -0.14], [s * 1.7, 0.03, -0.75]], 0.02, 0x3a3d42); }); });
part('lectern', (k) => { k.b(0.56, 0.05, 0.42, 0, 0.025, 0, 0x2a2c30, 0.006); k.b(0.44, 1.0, 0.06, 0, 0.53, 0.1, 0x5b3a22, 0.006); k.mb(0.45, 0.02, 0.065, 0, 0.9, 0.1, GOLD); k.b(0.6, 0.035, 0.44, 0, 1.07, -0.02, 0x3a2012, 0.008, [0.25, 0, 0]); k.p(k.tube([[0.16, 1.08, 0.1], [0.16, 1.28, 0.06], [0.08, 1.37, -0.08]], 0.006, 5), BLACK); k.p(k.ball(0.022, 8, 6).scale(1, 1, 1.6), 0x2a2c30, at(0.076, 1.372, -0.09, 0.5)); k.b(0.3, 0.018, 0.2, -0.06, 1.1, -0.02, 0x9aa0a6, 0.004, [0.25, 0, 0]); });
await finish(`${process.argv[2]}/film.glb`);
