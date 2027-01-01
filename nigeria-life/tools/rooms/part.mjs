// part.mjs : how a piece of a room's furniture is put together: `part(name, build)` gives `build` the tools to shape it with
// (boxes with soft edges, turned and bent things, in paint `p`, steel `m`, glass `g` or light `l`) and shades it where it meets itself
// and the floor. `finish(file)` writes every part made so far; `finish(file, which)` those, as they are seen from across a room.
import { THREE, V, maker, shade, write } from '../kit.mjs';

const WHITE = 0xe9e9e4, STEEL = 0xc9ced2;
const all = new Map();
export const at = (x, y, z, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V(1, 1, 1));
export const both = (fn) => [-1, 1].forEach(fn);

/** Wax print: a ground with a figure repeated on it, laid on the face of a folded cloth */
export const WAX = [[0xb8231c, 0xf0c030, 0x17181b], [0x1f4a9c, 0xe9e2cd, 0xd9781c], [0x1d7a4a, 0xf0c030, 0x6d1414], [0x6d2f79, 0xf0b0c8, 0xe9e2cd], [0xd9781c, 0x1f2f5e, 0xf4eedd], [0xe9e2cd, 0xa02a24, 0x1f4a9c], [0x17181b, 0xd9a11c, 0xb8231c], [0x0f7f8a, 0xf4eedd, 0xd9457a]];
export const bolt = (k, x, y, z, w, h, d, n, turn = 0) => { const [a, b, c] = WAX[n % 8], M = at(x, y, z, 0, turn); k.p(new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0), a, M); k.p(new THREE.BoxGeometry(w * 0.99, 0.006, d * 1.02).translate(0, h / 2, 0), new THREE.Color(a).multiplyScalar(0.6).getHex(), M); const m = Math.max(2, Math.round(w / 0.1)); for (let i = 0; i < m; i++) { const px = -w / 2 + (w * (i + 0.5)) / m; if (h > 0.06) { k.p(new THREE.CircleGeometry(h * 0.28, n % 2 ? 4 : 7), i % 2 ? b : c, M.clone().multiply(at(px, h / 2, d / 2 + 0.003))); } } };

export function part(name, build, { reach = 0.9 } = {}) {
  const m = maker(false);
  const lay = (mat) => (g, colour = WHITE, t) => m.put(mat === 'plain' ? name : `${name}|${mat}`, 'plain', g, colour, t);
  // (only what is big enough for its rounded edge to be seen has one)
  const box = (w, h, d, x = 0, y = 0, z = 0, r = 0.015, turn = [0, 0, 0]) => (r > 0.007 && Math.max(w, h, d) > 0.12 ? m.box(w, h, d, x, y, z, r, turn) : new THREE.BoxGeometry(w, h, d).applyMatrix4(at(x, y, z, ...turn)));
  const k = { ...m, box, p: lay('plain'), m: lay('metal'), g: lay('glass'), l: lay('glow'), mirror: lay('mirror'), cyl: (r, h, n = 14, r2 = r, open = false) => new THREE.CylinderGeometry(r2, r, h, n, 1, open), ball: (r, a = 12, b = 8) => new THREE.SphereGeometry(r, a, b), lathe: (pts, n = 18) => new THREE.LatheGeometry((pts[0][0] === 0 && pts.at(-1)[1] < pts[0][1] ? [...pts].reverse() : pts).map(([r, y]) => new THREE.Vector2(r, y)), n) };
  /** A box by its middle */
  k.b = (w, h, d, x, y, z, colour = WHITE, r = 0.012, turn) => k.p(box(w, h, d, x, y, z, r, turn), colour);
  k.mb = (w, h, d, x, y, z, colour = STEEL, r = 0.006, turn) => k.m(box(w, h, d, x, y, z, r, turn), colour);
  k.bar = (pts, r = 0.014, colour = STEEL, sides = 7) => k.m(m.tube(pts, r, sides), colour);
  k.post = (a, b, r = 0.014, colour = STEEL, sides = 8) => k.m(m.rod(a, b, r, sides), colour);
  build(k);
  // (what gives light is not darkened by what stands near it)
  const lit = [...m.parts].filter(([n]) => n.endsWith('|glow'));
  for (const [n] of lit) m.parts.delete(n);
  if (!process.env.RAW_KIT) shade(m.parts, { reach, dusty: false });
  for (const [n, mats] of [...m.parts, ...lit]) all.set(n, mats);
}

export const finish = (file, which) => (which ? write(new Map([...all].filter(([n]) => which.test(n))), file, { ratio: 0.12, rough: true }) : write(all, file, { ratio: 0.5 }));
