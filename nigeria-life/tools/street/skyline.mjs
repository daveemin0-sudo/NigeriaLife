// skyline.mjs <game url> <out.webp>  photographs the game's own Lagos from the side, for the city that shows on the
// horizon (src/world/expressway/Skyline.ts): the city all round on the top half; the low far shore with the island's
// towers on it on the bottom half. Run from tests/e2e's setting: CHROME_PATH and puppeteer-core as the tests use them.
import { launch, newPlayer, open, closeDialogs, wait } from '../../tests/e2e/lib.mjs';
import { createRequire } from 'module';
const sharp = createRequire(process.env.SHARP_FROM ?? import.meta.url)('sharp');
const [, , url, out] = process.argv;
const b = await launch();
const { page } = await open(await newPlayer(b), { url, w: 1024, h: 256, before: `localStorage.setItem('nigerialife.graphics',JSON.stringify({level:'veryLow',chosen:true,version:2}))` });
await closeDialogs(page).catch(() => {});
await page.waitForFunction('window.game.world.realStreet.group.children.some((c) => c.name === "real city") && window.game.world.realStreet.shadeTriangles > 0', { timeout: 60000 });
await page.evaluate(() => window.game.world.skyEnvironment.setHour(10.5));
await wait(1500);
/** A stretch of the city seen level from the west, 512 m long and 80 m high, on magenta */
const shot = (z, from) => page.evaluate(async (z, from) => {
  const g = window.game;
  g.render = () => {};
  const w = g.world;
  const Ortho = w.skyEnvironment.sunLight.shadow.camera.constructor;
  const cam = new Ortho(-256, 256, 76, -4, 1, 700);
  cam.layers.enableAll();
  cam.position.set(from, 0, z);
  cam.lookAt(1000, 0, z);
  cam.updateMatrixWorld();
  const blocks = w.realStreet.blocks;
  blocks.lookedFrom.x = Infinity;
  blocks.update(cam.position.clone().set(0, 2, z));
  const scene = g.scene;
  const was = [scene.background, scene.fog];
  scene.background = new w.skyEnvironment.sunLight.color.constructor(1, 0, 1);
  scene.fog = null;
  // Only the buildings and the trees
  const hid = [];
  const keep = new Set();
  blocks.group.traverse((o) => keep.add(o));
  for (let o = blocks.group; o; o = o.parent) keep.add(o);
  scene.traverse((o) => { if ((o.isMesh || o.isPoints || o.isSprite || o.isLine) && !keep.has(o) && o.visible) { hid.push(o); o.visible = false; } });
  g.renderer.toneMapping = 0;
  g.renderer.setPixelRatio(2);
  g.renderer.setSize(1024, 128, false);
  g.renderer.render(scene, cam);
  const png = g.renderer.domElement.toDataURL('image/png');
  for (const o of hid) o.visible = true;
  [scene.background, scene.fog] = was;
  return png;
}, z, from);
const cut = async (png) => {
  const { data, info } = await sharp(Buffer.from(png.split(',')[1], 'base64')).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let i = 0; i < data.length; i += 4) {
    const [r, g, b] = [data[i], data[i + 1], data[i + 2]];
    const pink = Math.min(r, b) - g;
    // (an edge half on the magenta is half see-through, in the grey of what stands there)
    if (pink > 14) data.set([130, 130, 126, Math.max(0, 255 - pink * 1.6)], i);
  }
  return sharp(data, { raw: info }).png().toBuffer();
};
const land = [];
for (const [z, from] of [[3000, -140], [3400, -140], [3950, -140], [4500, -140], [5150, -60], [5800, -60], [5150, -140], [4100, -60]]) land.push(await cut(await shot(z, from)));
const towers = [];
for (const [z, from] of [[-40, -140], [420, -140], [840, -60], [420, 10]]) towers.push(await cut(await shot(z, from)));
await b.close();
const [W, H] = [512, 128];
const small = (img, w, h) => sharp(img).resize(w, h, { fit: 'fill' }).png().toBuffer();
const parts = [];
for (let i = 0; i < 8; i++) parts.push({ input: await small(land[i], W, H), left: i * W, top: 0 });
// The far shore: the same city half the size, twice over; and the island's towers in the middle of it
for (let i = 0; i < 16; i++) parts.push({ input: await small(land[(i * 3) % 8], W / 2, H / 2), left: i * (W / 2), top: H + H / 2 - 4 });
for (let i = 0; i < 4; i++) parts.push({ input: await small(towers[i], W * 0.75, H), left: Math.round(2048 + (i - 2) * W * 0.62), top: H });
await sharp({ create: { width: 4096, height: 256, channels: 4, background: { r: 150, g: 150, b: 145, alpha: 0 } } }).composite(parts).webp({ quality: 72, alphaQuality: 80, effort: 6 }).toFile(out);
console.log('made', out);
