// okada.mjs out.glb far.glb : the hundred-cc commuter bike that carries Nigeria: a long flat seat for two, a round-shouldered
// tank, a square lamp in its cowl, spoked wheels on thin tyres, a crash bar in front and a carrier behind. Shaped and
// shaded with ../kit.mjs. It faces +z; the hands, hips and feet of whoever rides it are in RIDER_PLACES (BikeRider.ts).
// node okada.mjs okada.glb okada.far.glb
import { THREE, TAU, V, maker, shade, write } from '../kit.mjs';

const BLACK = 0x17181a, VINYL = 0x1f1c1b, STEEL = 0x9a9da0, CHROME = 0xc9ccd0, RUBBER = 0x111112, ENGINE = 0x6f7276, CASE = 0x4a4c4f;
const R = 0.3, FRONT = 0.68, REAR = -0.64;

function make(far) {
  const { parts, put, q, sheet, tube, rod, box, steps } = maker(far);
  const both = (fn) => [-1, 1].forEach(fn);
  /** A body drawn round a line of sections: each [z, middle height, half width, half height up, half height down, squareness] */
  const loft = (keys, n, m) => steps(0, 1, m).map((t) => {
    const f = t * (keys.length - 1), i = Math.min(keys.length - 2, Math.floor(f)), k = f - i, s = far ? k : (k + k * k * (3 - 2 * k)) / 2;
    const [z, y, w, up, down, e] = keys[i].map((v, j) => v + (keys[i + 1][j] - v) * s);
    return steps(0, TAU, n).map((a) => V(w * Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** e, y + (Math.sin(a) > 0 ? up : down) * Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** e, z));
  });

  // ---------------------------------------------------------------- the tank: high in front, tucked in at the knees, a stripe down each side
  const TANK = [[0.33, 0.83, 0.012, 0.01, 0.02, 0.8], [0.31, 0.84, 0.07, 0.06, 0.06, 0.72], [0.22, 0.84, 0.12, 0.1, 0.09, 0.66], [0.08, 0.835, 0.135, 0.108, 0.085, 0.64], [-0.06, 0.82, 0.112, 0.09, 0.07, 0.68], [-0.17, 0.805, 0.085, 0.05, 0.05, 0.75], [-0.2, 0.8, 0.02, 0.012, 0.03, 0.8]];
  put('body', 'paint', sheet(loft(TANK, q(28, 10), q(26, 7)), { flip: true, crease: 1.1 }));
  if (!far) {
    put('body', 'metal', new THREE.CylinderGeometry(0.036, 0.038, 0.016, 18).rotateX(0.05).translate(0, 0.946, 0.1), CHROME);
    put('body', 'plain', box(0.02, 0.006, 0.05, 0, 0.955, 0.1, 0.002), BLACK);
    both((s) => {
      // the rubber the knees hold, and the maker's bright line
      put('body', 'plain', sheet(steps(-0.13, 0.02, 6).map((z) => steps(-0.045, 0.045, 4).map((y) => V(s * (0.131 - Math.abs(z - 0.02) * 0.17 - y * y * 5), 0.8 + y, z))), { flip: s > 0 }), RUBBER);
      put('body', 'plain', tube([[s * 0.105, 0.868, 0.26], [s * 0.139, 0.862, 0.12], [s * 0.126, 0.848, -0.04], [s * 0.09, 0.83, -0.14]], 0.006, 5), 0xe6e3da);
      put('body', 'plain', tube([[s * 0.1, 0.852, 0.26], [s * 0.141, 0.843, 0.12], [s * 0.127, 0.83, -0.04], [s * 0.09, 0.815, -0.14]], 0.0045, 5), 0xd9a514);
    });
  }

  // ---------------------------------------------------------------- the seat: foam for two under pleated vinyl, piped along its edge
  const SEAT = [[-0.12, 0.8, 0.07, 0.03, 0.03, 0.6], [-0.15, 0.808, 0.105, 0.045, 0.04, 0.5], [-0.32, 0.812, 0.135, 0.042, 0.045, 0.42], [-0.5, 0.826, 0.14, 0.046, 0.045, 0.4], [-0.72, 0.84, 0.135, 0.046, 0.045, 0.4], [-0.88, 0.846, 0.12, 0.044, 0.04, 0.45], [-0.93, 0.845, 0.08, 0.022, 0.03, 0.6]];
  put('body', 'plain', sheet(loft(SEAT, q(26, 10), q(30, 6)), { flip: true, crease: 1.1 }), VINYL);
  if (!far) {
    for (let z = -0.24; z > -0.86; z -= 0.055) put('body', 'plain', tube(steps(-0.115, 0.115, 6).map((x) => [x, 0.857 + (z < -0.42 ? 0.013 : 0) + Math.max(0, -0.5 - z) * 0.04 - Math.abs(x) ** 3 * 9, z]), 0.004, 4), 0x2c2826);
    both((s) => put('body', 'plain', tube([[s * 0.1, 0.785, -0.16], [s * 0.139, 0.79, -0.34], [s * 0.144, 0.803, -0.52], [s * 0.138, 0.817, -0.74], [s * 0.115, 0.825, -0.88]], 0.006, 5), 0x8c8983));
  }

  // ---------------------------------------------------------------- side covers, the frame, the box under the seat
  both((s) => {
    const cover = steps(0, 1, q(10, 3)).map((t) => steps(0, 1, q(8, 3)).map((k) => V(s * (0.1 + 0.032 * Math.sin(Math.PI * Math.min(1, k * 1.15)) + 0.012 * t), 0.565 + 0.215 * k + 0.03 * t * k, -0.14 - 0.33 * t + (1 - k) * 0.05 * (1 - t) - 0.1 * (1 - k) * t * -1)));
    put('body', 'paint', sheet(cover, { flip: s < 0, crease: 1 }));
    if (!far) put('body', 'plain', box(0.004, 0.028, 0.17, s * 0.136, 0.705, -0.31, 0.002, [-0.06, 0, 0]), 0xe6e3da);
    put('body', 'plain', tube([[s * 0.03, 0.9, 0.38], [s * 0.05, 0.76, 0.1], [s * 0.09, 0.74, -0.3], [s * 0.1, 0.77, -0.7], [s * 0.09, 0.79, -0.92]], 0.015, 6), BLACK);
    put('body', 'plain', tube([[s * 0.09, 0.74, -0.2], [s * 0.1, 0.5, -0.24], [s * 0.1, 0.33, -0.22]], 0.016, 6), BLACK);
  });
  put('body', 'plain', tube([[0, 0.92, 0.4], [0, 0.66, 0.36], [0, 0.42, 0.27], [0, 0.26, 0.2]], 0.02, 7), BLACK);
  put('body', 'plain', box(0.17, 0.2, 0.3, 0, 0.66, -0.33, 0.02), 0x1b1b1c);

  // ---------------------------------------------------------------- the engine: fins round an upright barrel, polished cases
  put('body', 'metal', box(0.2, 0.17, 0.36, 0, 0.34, -0.02, 0.05), CASE);
  both((s) => {
    put('body', 'metal', new THREE.CylinderGeometry(0.085, 0.092, 0.05, q(24, 8)).rotateZ(Math.PI / 2).translate(s * 0.115, 0.34, s > 0 ? 0.06 : 0.02), ENGINE);
    if (!far) put('body', 'metal', new THREE.CylinderGeometry(0.05, 0.05, 0.06, 18).rotateZ(Math.PI / 2).translate(s * 0.122, 0.33, -0.12), ENGINE);
  });
  if (far) put('body', 'metal', box(0.15, 0.24, 0.17, 0, 0.53, 0.1, 0.01, [0.16, 0, 0]), 0x3f4144);
  else {
    put('body', 'plain', box(0.1, 0.24, 0.11, 0, 0.52, 0.1, 0.01, [0.16, 0, 0]), 0x2a2b2d);
    for (let i = 0; i < 11; i++) { const y = 0.43 + i * 0.0195; put('body', 'metal', box(i > 7 ? 0.17 : 0.155, 0.006, i > 7 ? 0.185 : 0.165, 0, y, 0.085 + (y - 0.43) * 0.16, 0.003, [0.16, 0, 0]), 0x5c5f63); }
    put('body', 'metal', box(0.11, 0.05, 0.13, 0, 0.665, 0.13, 0.02, [0.16, 0, 0]), ENGINE);
    // carburettor and its rubber to the air box
    put('body', 'metal', new THREE.CylinderGeometry(0.026, 0.026, 0.09, 12).rotateX(1.4).translate(0.02, 0.6, -0.03), ENGINE);
    put('body', 'plain', tube([[0.02, 0.6, -0.07], [0.02, 0.61, -0.13], [0.01, 0.63, -0.2]], 0.026, 8), RUBBER);
    // spark lead, kick lever, gear lever
    put('body', 'plain', tube([[0.06, 0.63, 0.2], [0.09, 0.68, 0.24], [0.05, 0.75, 0.2]], 0.005, 4), BLACK);
    put('body', 'metal', tube([[-0.14, 0.34, -0.12], [-0.17, 0.42, -0.17], [-0.17, 0.55, -0.22], [-0.24, 0.56, -0.22]], 0.009, 6), CHROME);
    put('body', 'metal', tube([[0.15, 0.3, -0.02], [0.17, 0.29, 0.08], [0.23, 0.31, 0.1]], 0.007, 6), CHROME);
  }

  // ---------------------------------------------------------------- the exhaust, down the right side
  put('body', 'metal', tube([[-0.03, 0.62, 0.19], [-0.06, 0.55, 0.3], [-0.1, 0.36, 0.28], [-0.13, 0.25, 0.12], [-0.14, 0.24, -0.16], [-0.15, 0.27, -0.36]], 0.019, 9), 0xb9a88f);
  put('body', 'metal', sheet(steps(0, 1, q(12, 3)).map((t) => steps(0, TAU, q(16, 7)).map((a) => { const r = 0.02 + 0.027 * Math.min(1, t * 5) - 0.012 * Math.max(0, t - 0.9) * 10; return V(-0.155 + Math.cos(a) * r, 0.27 + t * 0.075 + Math.sin(a) * r, -0.34 - t * 0.58); })), { crease: 1.2 }), CHROME);
  if (!far) put('body', 'plain', box(0.008, 0.045, 0.26, -0.206, 0.315, -0.62, 0.003, [0.13, 0, 0]), 0x26272a);

  // ---------------------------------------------------------------- the chain in its case, the arm, a spring each side, pegs, stands
  put('body', 'plain', box(0.03, 0.085, 0.5, 0.115, 0.335, -0.4, 0.03, [0.03, 0, 0]), BLACK);
  both((s) => {
    put('body', 'plain', tube([[s * 0.09, 0.33, -0.18], [s * 0.1, 0.31, -0.44], [s * 0.085, R, REAR - 0.03]], 0.017, 6), BLACK);
    const [a, b] = [[s * 0.125, 0.76, -0.55], [s * 0.115, 0.34, REAR + 0.01]];
    put('body', 'metal', rod(a, b, 0.012, 8), CHROME);
    if (far) put('body', 'plain', rod([s * 0.123, 0.72, -0.56], [s * 0.118, 0.45, -0.615], 0.026, 5), 0x8f1d18);
    else put('body', 'plain', tube(steps(0, 1, 60).map((t) => { const y = 0.725 - 0.3 * t, z = -0.558 - 0.064 * t, w = t * TAU * 8.5; return [s * 0.122 + Math.cos(w) * 0.026, y, z + Math.sin(w) * 0.026]; }), 0.0052, 5), 0x9c1f19);
    // front pegs, the passenger's pegs on their brackets
    put('body', 'plain', rod([s * 0.12, 0.315, -0.06], [s * 0.3, 0.32, -0.06], 0.015, 8), RUBBER);
    put('body', 'plain', tube([[s * 0.1, 0.42, -0.3], [s * 0.13, 0.4, -0.42], [s * 0.13, 0.4, -0.46]], 0.01, 5), BLACK);
    put('body', 'plain', rod([s * 0.13, 0.4, -0.46], [s * 0.26, 0.405, -0.46], 0.013, 8), RUBBER);
    if (!far) put('body', 'plain', tube([[s * 0.07, 0.26, -0.2], [s * 0.1, 0.19, -0.32], [s * 0.12, 0.17, -0.42]], 0.011, 6), BLACK);
    // the crash bar every rider bolts on, and the shin guard of wire under it
    put('body', 'metal', tube([[s * 0.03, 0.72, 0.36], [s * 0.2, 0.71, 0.37], [s * 0.285, 0.62, 0.36], [s * 0.285, 0.44, 0.31], [s * 0.18, 0.35, 0.27], [s * 0.03, 0.34, 0.24]], 0.0125, 7), CHROME);
    if (!far) put('body', 'plain', rod([s * 0.25, 0.53, 0.335], [s * 0.3, 0.53, 0.335], 0.02, 8), RUBBER);
  });

  // ---------------------------------------------------------------- the front: legs with rubber gaiters, bars, dials, the lamp in its cowl
  const top = V(0, 1.0, 0.44), foot = V(0, R, FRONT), on = (t, x = 0, out = 0) => { const p = top.clone().lerp(foot, t); return [x, p.y + out * 0.32, p.z + out * 0.95]; };
  both((s) => {
    put('body', 'metal', rod(on(-0.03, s * 0.088), on(0.4, s * 0.088), 0.0155, 9), CHROME);
    put('body', 'metal', rod(on(0.62, s * 0.088), on(1.03, s * 0.088), 0.023, 9), STEEL);
    if (far) put('body', 'plain', rod(on(0.36, s * 0.088), on(0.64, s * 0.088), 0.027, 5), RUBBER);
    else for (let i = 0; i < 9; i++) { const [x, y, z] = on(0.37 + i * 0.031, s * 0.088); put('body', 'plain', new THREE.TorusGeometry(0.021, 0.0085, 6, 14).rotateX(Math.PI / 2 + 0.33).translate(x, y, z), RUBBER); }
    // the bars: up from the clamp, out and back to the grips
    put('body', 'metal', tube([[0, 1.03, 0.41], [s * 0.07, 1.035, 0.41], [s * 0.15, 1.1, 0.41], [s * 0.25, 1.115, 0.37], [s * 0.4, 1.1, 0.31]], 0.0115, 8), CHROME);
    put('body', 'plain', rod([s * 0.3, 1.112, 0.345], [s * 0.42, 1.097, 0.303], 0.0185, 9), RUBBER);
    if (!far) {
      put('body', 'plain', box(0.045, 0.038, 0.042, s * 0.27, 1.114, 0.36, 0.01), BLACK);
      put('body', 'metal', tube([[s * 0.27, 1.11, 0.385], [s * 0.31, 1.105, 0.405], [s * 0.42, 1.085, 0.365]], 0.0055, 5), STEEL);
      put('body', 'plain', tube([[s * 0.26, 1.1, 0.38], [s * 0.18, 1.0, 0.52], [s * 0.08, 0.86, 0.48], [s * 0.05, 0.8, 0.38]], 0.005, 4), BLACK);
    }
    // mirrors on stalks
    put('body', 'plain', tube([[s * 0.265, 1.12, 0.37], [s * 0.29, 1.22, 0.4], [s * 0.33, 1.3, 0.4]], 0.0055, 5), BLACK);
    put('body', 'plain', new THREE.SphereGeometry(0.056, q(16, 7), q(10, 4)).scale(1.15, 0.82, 0.3).translate(s * 0.345, 1.34, 0.405), BLACK);
    if (!far) put('body', 'metal', new THREE.CircleGeometry(0.049, 18).scale(1.15, 0.82, 1).rotateY(Math.PI).translate(s * 0.345, 1.34, 0.386), 0xaeb6bb);
    // winkers
    for (const [y, z] of [[0.86, 0.55], [0.72, -0.93]]) {
      put('body', 'plain', rod([s * 0.06, y, z], [s * 0.17, y, z], 0.008, 5), BLACK);
      put('body', 'plain', new THREE.SphereGeometry(0.03, q(12, 6), q(8, 4)).scale(0.75, 0.9, 1.15).translate(s * 0.185, y, z), 0xe07a12);
    }
  });
  put('body', 'plain', box(0.22, 0.035, 0.07, 0, 0.985, 0.45, 0.012, [0.33, 0, 0]), BLACK);
  put('body', 'plain', box(0.21, 0.03, 0.06, 0, 0.8, 0.51, 0.012, [0.33, 0, 0]), BLACK);
  const COWL = [[0.47, 0.955, 0.105, 0.09, 0.115, 0.55], [0.54, 0.95, 0.118, 0.1, 0.11, 0.5], [0.6, 0.94, 0.11, 0.085, 0.09, 0.5], [0.628, 0.935, 0.095, 0.07, 0.075, 0.5]];
  put('body', 'paint', sheet(loft(COWL, q(26, 10), q(12, 3)), { flip: false, crease: 1.1 }));
  const lamp = steps(0, 1, q(5, 1)).map((t) => steps(0, TAU, q(26, 10)).map((a) => { const k = 1 - t, p = (f) => Math.sign(f(a)) * Math.abs(f(a)) ** 0.5; return V(0.09 * k * p(Math.cos), 0.935 + 0.068 * k * p(Math.sin), 0.63 + 0.022 * Math.sin(t * Math.PI / 2)); }));
  put('body', 'plain', sheet(lamp, { flip: false, crease: 1.2 }), 0xdfe5e8);
  if (!far) {
    for (let i = -3; i <= 3; i++) put('body', 'plain', box(0.003, 0.1 - Math.abs(i) * 0.008, 0.003, i * 0.022, 0.935, 0.655 - Math.abs(i) * 0.004, 0.001), 0xb7c0c4);
    put('body', 'metal', tube(lamp[0].filter((_, i) => i % 2 === 0).slice(0, -1).map((p) => [p.x, p.y, p.z]), 0.006, 5, true), CHROME);
    // the smoked screen, and two dials behind it
    put('body', 'glass', sheet(steps(0, 1, 4).map((t) => steps(-1, 1, 8).map((u) => V(u * (0.1 - 0.035 * t), 1.035 + 0.1 * t, 0.555 - 0.05 * t - 0.05 * u * u)))));
    both((s) => {
      put('body', 'plain', new THREE.CylinderGeometry(0.044, 0.04, 0.05, 20).rotateX(-0.75).translate(s * 0.052, 1.065, 0.47), BLACK);
      put('body', 'plain', new THREE.CircleGeometry(0.037, 20).rotateX(-Math.PI / 2 - 0.75).translate(s * 0.052, 1.0845, 0.4518), 0xd9d6cc);
    });
  }

  // ---------------------------------------------------------------- mudguards, plate, lamp, rail and carrier
  const guard = (z, from, to, r, w, material, colour) => {
    const profile = [[-w, -0.028], [-w * 0.92, -0.004], [-w * 0.55, 0.012], [0, 0.017], [w * 0.55, 0.012], [w * 0.92, -0.004], [w, -0.028]];
    put('body', material, sheet(steps(from, to, q(20, 6)).map((a) => profile.map(([x, d]) => V(x, R + Math.sin(a) * (r + d), z + Math.cos(a) * (r + d)))), { flip: true, crease: 1 }), colour);
  };
  guard(FRONT, 0.3, Math.PI * 0.93, 0.335, 0.052, 'paint', 0xffffff);
  guard(REAR, Math.PI * 0.2, Math.PI * 0.98, 0.35, 0.066, 'plain', BLACK);
  both((s) => { if (!far) for (const a of [1.3, 2.5]) put('body', 'metal', rod([s * 0.052, R + Math.sin(a) * 0.33, FRONT + Math.cos(a) * 0.33], [s * 0.085, R + 0.02, FRONT], 0.005, 5), STEEL); });
  put('body', 'plain', box(0.05, 0.16, 0.008, 0, 0.17, FRONT - 0.335, 0.003, [0.25, 0, 0]), RUBBER);
  put('body', 'paint', sheet(loft([[-0.86, 0.79, 0.105, 0.04, 0.05, 0.5], [-0.95, 0.795, 0.09, 0.038, 0.045, 0.5], [-1.01, 0.79, 0.07, 0.03, 0.04, 0.55]], q(20, 8), q(8, 2)), { flip: true, crease: 1.1 }));
  put('body', 'plain', box(0.12, 0.062, 0.035, 0, 0.782, -1.02, 0.014), 0xa80d0d);
  put('body', 'plain', box(0.2, 0.14, 0.008, 0, 0.6, -1.0, 0.004, [0.22, 0, 0]), 0xe9e8e2);
  if (!far) for (let k = 0; k < 6; k++) { const x = 0.07 - k * 0.028; for (const [dx, dy, w, h] of [[-0.008, 0, 0.004, 0.04], [0.008, k % 2 ? 0 : -0.01, 0.004, k % 2 ? 0.04 : 0.02], [0, 0.018, 0.018, 0.005], ...(k % 3 ? [[0, 0, 0.016, 0.005]] : [])]) put('body', 'plain', box(w, h, 0.003, x + dx, 0.6 + dy, -1.006 - dy * 0.22, 0.001, [0.22, 0, 0]), 0x14306b); }
  put('body', 'metal', tube([[0.13, 0.78, -0.62], [0.155, 0.84, -0.74], [0.15, 0.885, -0.95], [0.07, 0.9, -1.04], [-0.07, 0.9, -1.04], [-0.15, 0.885, -0.95], [-0.155, 0.84, -0.74], [-0.13, 0.78, -0.62]], 0.0105, 8), CHROME);
  if (!far) {
    // the carrier behind, where a load is tied, with the inner tube that ties it
    both((s) => { put('body', 'plain', tube([[s * 0.1, 0.89, -0.93], [s * 0.1, 0.895, -1.14], [s * 0.05, 0.9, -1.2], [0, 0.9, -1.2]], 0.008, 6), BLACK); put('body', 'plain', rod([s * 0.085, 0.6, -0.86], [s * 0.1, 0.89, -1.08], 0.007, 5), BLACK); });
    for (const x of [-0.05, 0, 0.05]) put('body', 'plain', rod([x, 0.895, -0.95], [x, 0.897, -1.19], 0.005, 5), BLACK);
    put('body', 'plain', tube([[0.1, 0.91, -1.0], [0.0, 0.914, -1.06], [-0.1, 0.91, -1.1], [0, 0.914, -1.12], [0.1, 0.91, -1.14]], 0.009, 5), RUBBER);
  }

  // ---------------------------------------------------------------- wheels: a thin ribbed tyre, a bright rim, spokes laced to a drum
  const wheel = (node, z, w) => {
    const n = q(36, 12), at = (g) => g.translate(0, R, z), spin = (g) => at(g.rotateZ(-Math.PI / 2));
    const T = [[R * 0.8, -w * 0.62], [R * 0.86, -w * 0.96], [R * 0.93, -w], [R * 0.98, -w * 0.66], [R, -w * 0.25], [R, w * 0.25], [R * 0.98, w * 0.66], [R * 0.93, w], [R * 0.86, w * 0.96], [R * 0.8, w * 0.62]].map(([r, x]) => new THREE.Vector2(r, x));
    put(node, 'plain', spin(new THREE.LatheGeometry(far ? [T[0], T[2], T[4], T[5], T[7], T[9]] : T, n)), RUBBER);
    if (!far) for (let i = 0; i < 40; i++) for (const s of [-1, 1]) put(node, 'plain', at(new THREE.BoxGeometry(w * 0.6, 0.005, 0.01).rotateY(s * 0.6).translate(s * w * 0.45, R * 0.993, 0).rotateX(((i + (s > 0 ? 0.5 : 0)) / 40) * TAU)), 0x1d1d1e);
    put(node, 'metal', spin(new THREE.LatheGeometry([[R * 0.815, -w * 0.66], [R * 0.775, -w * 0.6], [R * 0.755, -w * 0.2], [R * 0.755, w * 0.2], [R * 0.775, w * 0.6], [R * 0.815, w * 0.66]].map(([r, x]) => new THREE.Vector2(r, x)), n)), CHROME);
    put(node, 'metal', spin(new THREE.CylinderGeometry(0.062, 0.062, 0.1, q(24, 8))), ENGINE);
    if (!far) for (const s of [-1, 1]) put(node, 'metal', spin(new THREE.CylinderGeometry(0.072, 0.072, 0.008, 24).translate(0, s * 0.046, 0)), STEEL);
    put(node, 'metal', spin(new THREE.CylinderGeometry(0.014, 0.014, 0.2, q(10, 5))), STEEL);
    const spokes = q(36, 10);
    for (let i = 0; i < spokes; i++) {
      const a = (i / spokes) * TAU, s = i % 2 ? 1 : -1, b = a + (i % 4 < 2 ? 0.42 : -0.42);
      put(node, 'metal', at(rod([s * 0.044, Math.sin(b) * 0.066, Math.cos(b) * 0.066], [s * w * 0.1, Math.sin(a) * R * 0.77, Math.cos(a) * R * 0.77], far ? 0.004 : 0.0024, 4)), CHROME);
    }
  };
  wheel('wheel_f', FRONT, 0.037);
  wheel('wheel_r', REAR, 0.043);
  return parts;
}

const [, , near = 'okada.glb', away = 'okada.far.glb'] = process.argv;
for (const [file, far] of [[near, false], [away, true]]) {
  const parts = make(far);
  shade(parts);
  await write(parts, file, { far });
}
