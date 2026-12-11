// The plain way of drawing built people on the Low and Very Low graphics levels (PlainPeople.ts).
// On those levels no built person carries a sheen or see-through material (the shaders that took a
// cheap phone seconds to prepare), yet every person keeps their colours and printed cloth; the
// player's own designed clothes keep the fabric shader; and on High nothing has changed.
import { newPlayer, open, playUntil, closeDialogs, GAME_URL } from './lib.mjs';

const withLevel = (level) => `${GAME_URL}${GAME_URL.includes('?') ? '&' : '?'}quality=${level}`;

/** Built people's fancy materials in the world, and a person built now to look at */
const look = (page) => page.evaluate(() => {
  const g = window.game;
  let fancy = 0, people = 0;
  g.scene.traverse((o) => {
    if (!o.isMesh || o.isSkinnedMesh) return;
    for (const m of [].concat(o.material || [])) {
      if (!m.isMeshPhysicalMaterial) continue;
      if (m.sheen > 0 || m.transmission > 0) fancy += 1;
    }
  });
  const rig = g.modules.HumanMeshBuilder.createHuman({ gender: 'male', username: '', outfit: 'ankara_shirt', outfitColor: 0xeab308, accentColor: 0xdc2626, pattern: 'ankara' });
  const mats = new Set();
  rig.group.traverse((o) => { for (const m of [].concat(o.material || [])) mats.add(m); });
  const list = [...mats];
  people = list.length;
  const physical = list.filter((m) => m.isMeshPhysicalMaterial).length;
  // Nothing on a person lets light through: that made the whole scene be drawn twice a frame
  const seeThrough = list.filter((m) => m.transmission > 0).length;
  const textured = list.filter((m) => m.map).length;
  const colours = list.filter((m) => m.color).map((m) => m.color.getHexString()).sort();
  // The eyes' clear layer: still a faint gloss over the eye
  const faint = list.filter((m) => m.transparent && m.opacity <= 0.2 && m.color && m.color.getHex() === 0xffffff).length;
  // Each person's own list is what is drawn, so disposing of it disposes of what is drawn
  const listed = rig.materials.every((m) => mats.has(m) || !m.isMeshPhysicalMaterial);
  rig.group.removeFromParent();
  return { level: g.graphics.level, fancyInWorld: fancy, materials: people, physical, seeThrough, textured, colours, faint, listed };
});

/** The player's own clothes: still drawn by the fabric shader */
const playerFabric = (page) => playUntil(page, () => {
  const g = window.game;
  let n = 0, fabric = 0;
  g.player.mesh.traverse((o) => {
    if (!o.isSkinnedMesh || !o.visible) return;
    for (const m of [].concat(o.material || [])) {
      // Trims (collars, cuffs) are a plain copy on every level; the garment's own cloth is the fabric shader
      if (!/^Cloth_/.test(m.name || '') || /^Cloth_Trim/.test(m.name)) continue;
      n += 1;
      if (g.modules.SkinnedCharacterApi.fabricUniforms(m)) fabric += 1;
    }
  });
  return n > 0 ? { clothes: n, fabric } : null;
}, 30);

export async function run(browser, check) {
  const ctxLow = await newPlayer(browser);
  const { page: low, log } = await open(ctxLow, { w: 360, h: 780, url: withLevel('veryLow') });
  await closeDialogs(low);
  const plain = await look(low);
  const clothes = await playerFabric(low);
  check('plainpeople: on Very Low no built person in the world has a sheen or see-through material', plain.level === 'veryLow' && plain.fancyInWorld === 0, plain);
  check('plainpeople: a person built on Very Low is drawn plain, keeps the printed cloth and a faint gloss over the eyes, and their own list is what is drawn',
    plain.physical === 0 && plain.textured > 0 && plain.faint > 0 && plain.listed, plain);
  check('plainpeople: the player\'s own clothes keep the fabric shader on Very Low (prints and stitching they design)', !!clothes && clothes.fabric === clothes.clothes, clothes);
  check('plainpeople: no errors in the page on Very Low', log.errors.length === 0, log.errors.slice(0, 5));
  await ctxLow.close();

  const ctxHigh = await newPlayer(browser);
  const { page: high } = await open(ctxHigh, { w: 360, h: 780, url: withLevel('high') });
  await closeDialogs(high);
  const full = await look(high);
  check('plainpeople: on High a built person keeps the sheen of skin and cloth, as before', full.level === 'high' && full.physical > 0, { physical: full.physical, fancyInWorld: full.fancyInWorld });
  check('plainpeople: on High the eyes keep a faint gloss but nothing on a person lets light through (no second drawing of the scene)', full.seeThrough === 0 && full.faint > 0, { seeThrough: full.seeThrough, faint: full.faint });
  check('plainpeople: the same person has the same colours on Very Low as on High', JSON.stringify(full.colours) === JSON.stringify(plain.colours), { high: full.colours, veryLow: plain.colours });
  await ctxHigh.close();
}
