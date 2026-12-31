// layers.mjs  packs the photo surfaces into two sheets: colour (alpha = how much the paint colour takes) and
// surface (normal x, normal y, roughness)
import { createRequire } from 'module';
const req = createRequire(import.meta.url);
const sharp = req('sharp');
import fs from 'fs';
const S = './src/';
const N = +(process.argv[2] ?? 512);
const acg = (id) => ({ c: `${id}/1K-JPG/${id}_1K-JPG_Color.jpg`, n: `${id}/1K-JPG/${id}_1K-JPG_NormalGL.jpg`, r: `${id}/1K-JPG/${id}_1K-JPG_Roughness.jpg` });
const ph = (id) => ({ c: `${id}/1k/${id}_diff_1k.jpg`, n: `${id}/1k/${id}_nor_gl_1k.jpg`, r: `${id}/1k/${id}_rough_1k.jpg` });
// tint: 0 none, 1 all, 'paint' where the surface is grey paint (not the bare patches). grey: brought to a neutral mid grey first
export const LAYERS = [
  ['pavers', acg('PavingStones037'), 1.7, 1, 0.62], ['asphalt', acg('Asphalt026A'), 3, 1, 0.44], ['slabs', acg('PavingStones029'), 2.4, 1, 0.54], ['concrete', ph('concrete_wall_008'), 3, 1, 0.76],
  ['dirtyConcrete', ph('dirty_concrete'), 2.6, 0.9, 0.68], ['plaster', { ...acg('PaintedPlaster017'), wide: 1 }, 4, 1, 0.78], ['chipped', acg('PaintedPlaster015'), 4, 'paint', 0.8], ['peeling', acg('PaintedPlaster014'), 4, 'paint', 0.76],
  ['mossy', ph('worn_mossy_plasterwall'), 3.4, 1, 0.76], ['roof', ph('worn_corrugated_iron'), 2, 0.5, 0.64], ['rustRoof', ph('rusty_corrugated_iron'), 2, 0, 0], ['shutter', ph('painted_metal_shutter'), 2, 1, 0.6],
  ['rustShutter', ph('rusted_shutter'), 2, 0, 0], ['metal', ph('green_metal_rust'), 2, 1, 0.76], ['planks', ph('weathered_planks'), 1.6, 1, 0.62], ['glassWall', acg('Facade001'), 13, 0, 0],
  ['facadeWhite', acg('Facade006'), 24, 0, 0], ['facadeGrid', acg('Facade018A'), 17, 'brick', 0.6], ['facadeFins', acg('Facade021A'), 24, 0, 0], ['tiles', ph('square_tiles'), 1.2, 1, 0.74],
  ['laterite', ph('red_laterite_soil_stones'), 3, 0, 0], ['ground', ph('dry_ground_01'), 2.6, 0.3, 0.45], ['window', null, 1, 0, 0], ['plain', null, 1, 1, 0.8], ['grass', acg('Grass004'), 2.6, 0.2, 0.36],
  // sandcrete blocks, laid nine inches by eighteen: worn concrete with the joints and the odd darker block put in
  ['blocks', ph('dirty_concrete'), 2.7, 1, 0.7],
];
const raw = async (f, w = N, h = N) => (await sharp(S + f).removeAlpha().resize(w, h, { fit: 'fill', kernel: 'lanczos3' }).raw().toBuffer());
const lum = (r, g, b) => 0.3 * r + 0.59 * g + 0.11 * b;
/** Six blocks across and twelve courses to a sheet, half a block over from one course to the next */
async function blocks(f) {
  const C = Buffer.alloc(N * N * 4), M = Buffer.alloc(N * N * 3); const [c, r] = await Promise.all([raw(f.c), raw(f.r)]);
  const rnd = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x, row = Math.floor((y * 12) / N), u = (x * 6) / N + (row % 2) * 0.5, col = Math.floor(u) % 6, fx = u - Math.floor(u), fy = (y * 12) / N - row;
    const wob = (rnd(col, row) - 0.5) * 0.02, ex = Math.min(fx, 1 - fx) * 2 + wob, ey = Math.min(fy, 1 - fy) + wob; const e = Math.min(ex, ey);
    const joint = e < 0.055, l = lum(c[i * 3], c[i * 3 + 1], c[i * 3 + 2]) / 150, grit = rnd(x, y) * 14 - 7, tone = 0.88 + rnd(col + 9, row + 3) * 0.22;
    let v = joint ? 150 + grit * 1.4 : (158 * tone * (0.72 + 0.3 * l) + grit); if (!joint && e < 0.1) v *= 0.86;
    C.set([v * 1.02, v, v * 0.95].map((q) => Math.max(0, Math.min(255, q))).concat(255), i * 4);
    const tilt = (d) => (e >= 0.055 && e < 0.12 ? d * 46 : 0);
    M.set([128 + tilt(ex < ey ? (fx < 0.5 ? -1 : 1) : 0), 128 + tilt(ey <= ex ? (fy < 0.5 ? 1 : -1) : 0), Math.min(255, r[i * 3] * 0.3 + 178)], i * 3);
  }
  return [C, M];
}
async function one([name, f, , tint, grey]) {
  const C = Buffer.alloc(N * N * 4), M = Buffer.alloc(N * N * 3);
  if (name === 'plain') { for (let i = 0; i < N * N; i++) { const v = 200 + (Math.random() * 8 - 4); C.set([v, v, v, 255], i * 4); M.set([128, 128, 150], i * 3); } return [C, M]; }
  if (name === 'window') {
    // Behind the glass: a dark room, a curtain drawn part of the way, the sky faint in the pane
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const u = x / N, v = y / N, i = y * N + x; const cur = u < 0.3 + 0.03 * Math.sin(v * 9) || u > 0.74;
      const fold = 0.6 + 0.4 * Math.sin(u * 150 + Math.sin(v * 5)) * 0.6; let k = 46 + 20 * (1 - v);
      let c = [k * 0.95, k, k * 1.12]; if (cur) c = [88 * fold + 20, 82 * fold + 18, 72 * fold + 16].map((q) => q * (0.62 + 0.3 * (1 - v)));
      C.set([...c.map((q) => Math.max(0, Math.min(255, q))), 40], i * 4); M.set([128, 128, 22], i * 3);
    } return [C, M];
  }
  if (name === 'blocks') return blocks(f);
  const H = f.wide ? N / 2 : N; const calm = { mossy: 0.3, dirtyConcrete: 0.5, chipped: 0.6, concrete: 0.5, peeling: 0.8, plaster: 0.9 }[name] ?? 1;
  const [c, n, r] = await Promise.all([raw(f.c, N, H), raw(f.n, N, H), raw(f.r, N, H)]);
  let sum = 0, cnt = 0; const T = new Float32Array(N * H);
  for (let i = 0; i < N * H; i++) {
    const [R, G, B] = [c[i * 3], c[i * 3 + 1], c[i * 3 + 2]]; const sat = Math.max(R, G, B) - Math.min(R, G, B);
    let t = typeof tint === 'number' ? tint : tint === 'paint' ? 1 - Math.min(1, Math.max(0, (R - B - 14) / 16)) : Math.min(1, Math.max(0, (R - B - 8) / 24));
    T[i] = t; if (t > 0.5) { sum += lum(R, G, B); cnt++; }
  }
  const k = grey && cnt ? (grey * 255) / (sum / cnt) : 1;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = (y % H) * N + x, o = y * N + x, t = T[i]; let l = lum(c[i * 3], c[i * 3 + 1], c[i * 3 + 2]) * k; if (calm < 1) l = grey * 255 + (l - grey * 255) * calm; l = Math.min(255, l);
    for (let q = 0; q < 3; q++) C[o * 4 + q] = Math.min(255, c[i * 3 + q] * (1 - t) + l * t); C[o * 4 + 3] = Math.round(40 + t * 215); // (never clear: a picture drops the colour of clear spots)
    M[o * 3] = n[i * 3]; M[o * 3 + 1] = n[i * 3 + 1]; M[o * 3 + 2] = r[i * 3];
  }
  return [C, M];
}
if (process.argv[1]?.endsWith('layers.mjs')) {
  fs.mkdirSync('out', { recursive: true }); const L = await Promise.all(LAYERS.map(one));
  // One tall picture each, a layer under a layer
  const n = L.length; const all = Buffer.concat(L.map((l) => l[0])); const rgb = Buffer.alloc(N * N * n * 3), mask = Buffer.alloc(N * N * n); for (let i = 0; i < N * N * n; i++) { rgb[i * 3] = all[i * 4]; rgb[i * 3 + 1] = all[i * 4 + 1]; rgb[i * 3 + 2] = all[i * 4 + 2]; mask[i] = Math.round(((all[i * 4 + 3] - 40) * 255) / 215); }
  await sharp(rgb, { raw: { width: N, height: N * n, channels: 3 } }).webp({ quality: 82, effort: 5 }).toFile('out/colour.webp');
  await sharp(Buffer.concat(L.map((l) => l[1])), { raw: { width: N, height: N * n, channels: 3 } }).resize(N / 2, (N / 2) * n, { fit: 'fill' }).webp({ quality: 84, effort: 5 }).toFile('out/surface.webp');
  // How much of its paint colour each spot takes, small and grey (the game reads it into the colour's alpha)
  await sharp(mask, { raw: { width: N, height: N * n, channels: 1 } }).resize(N / 2, (N / 2) * n, { fit: 'fill' }).webp({ quality: 70, effort: 5 }).toFile('out/mask.webp');
  for (const f of ['colour', 'surface', 'mask']) console.log(f, fs.statSync(`out/${f}.webp`).size);
}
