/**
 * Step-1 evidence: luxury home parlour with twelve real pieces.
 * Rents a luxury home, enters residence, frames the show parlour in eye view.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch, newPlayer, open, wait, advance, playUntil, closeDialogs } from './lib.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT = process.env.SHOTS || path.resolve(__dirname, '../../docs/evidence/real-homes');
fs.mkdirSync(OUT, { recursive: true });

const PHONES = [
  [1280, 760, 'desk'],
  [360, 780, 'phone'],
];

const LUXURY_IDS = [
  'prop_banana_island_villa',
  'prop_ikoyi_mansion',
  'prop_magodo_estate',
];

const play = async (page, seconds) => {
  for (let t = 0; t < seconds; t += 0.5) {
    await advance(page, 0.5);
    await wait(15);
  }
};

/** Local stand relative to residence origin, eye camera. */
async function standEye(page, x, z, yaw) {
  await page.evaluate(({ x, z, yaw }) => {
    const g = window.game;
    const o = g.world.interiorManager.residence.group.position;
    g.player.stopMoving();
    g.player.mesh.position.set(o.x + x, 0.05, o.z + z);
    g.player.position.copy(g.player.mesh.position);
    g.player.mesh.rotation.y = yaw;
    g.cameraManager.eyeYaw = yaw;
    g.cameraManager.setMode('interior');
    g.cameraManager.setLayerMode('interior');
    g.cameraManager.setInteriorEye(true);
    g.cameraManager.snapToPlayer(g.player, 'interior');
  }, { x, z, yaw });
  await play(page, 1.0);
  await wait(300);
}

async function rentAndEnter(page) {
  await closeDialogs(page);
  await page.evaluate((luxuryIds) => {
    for (const k of Object.keys(localStorage)) {
      if (/furn|decor|home_plan|placed|catalogue/i.test(k)) localStorage.removeItem(k);
    }
    const be = window.game.hud.backend;
    const data = be.getData();
    be.performGig?.(8_000_000, 0, 'show parlour evidence');
    for (const p of data.properties) {
      if (p.ownerId === data.id) {
        p.status = 'available';
        p.ownerId = 'npc';
      }
    }
    const pick =
      luxuryIds.map((id) => data.properties.find((p) => p.id === id)).find(Boolean)
      || data.properties.find((p) => (p.purchasePrice || 0) >= 150_000_000)
      || data.properties[0];
    pick.status = 'rented';
    pick.ownerId = data.id;
  }, LUXURY_IDS);

  await page.evaluate(() => {
    const g = window.game;
    if (g.world.interiorManager.currentInterior) {
      g.world.interiorManager.exitCurrentInterior(g.player, g.cameraManager, g.hud, g.world);
    }
  });
  await playUntil(page, () => (!window.game.world.interiorManager.busy ? true : null), 20);
  await page.evaluate(() => window.game.hud.onNavigateMode('home'));
  await playUntil(page, () => (
    window.game.world.interiorManager.currentInterior?.type === 'residence'
    && !window.game.world.interiorManager.busy
      ? true
      : null
  ), 40);
  await closeDialogs(page);

  await page.evaluate(() => {
    window.game.world.interiorManager.residence?.furnish?.('luxury');
  });
  await play(page, 2);
  await wait(4500);

  const ready = await page.evaluate(() => {
    const res = window.game.world.interiorManager.residence;
    let models = 0;
    let real = 0;
    let parlour = 0;
    res?.group?.traverse((o) => {
      if (o.userData?.realFurniture) real++;
      if (o.name === 'real-furniture-model') models++;
      if (o.userData?.showParlourKind) parlour++;
    });
    return {
      inside: window.game.world.interiorManager.currentInterior?.type,
      visible: !!res?.group?.visible,
      real,
      models,
      parlour,
      standard: res?.standard,
    };
  });
  console.log('enter', JSON.stringify(ready));
  if (ready.inside !== 'residence' || !ready.visible || ready.models < 12) {
    throw new Error(`failed to enter furnished residence: ${JSON.stringify(ready)}`);
  }
}

/** Read show-parlour root local XZ (after syncShowParlour may have moved it). */
async function parlourOrigin(page) {
  return page.evaluate(() => {
    const root = window.game.world.interiorManager.residence?.group?.getObjectByName('show-parlour');
    return root ? { x: root.position.x, z: root.position.z, visible: root.visible } : { x: -6, z: 4, visible: false };
  });
}

/** Frame the twelve-piece show parlour. */
async function frameParlour(page) {
  const o = await parlourOrigin(page);
  console.log('parlour origin', JSON.stringify(o));
  // Stand just south of the coffee table, facing the sofa (+z)
  await standEye(page, o.x, o.z + 0.2, 0);
}

async function framePiece(page, kind) {
  // Hide siblings + catalogue duplicates; aim camera at the piece
  const ok = await page.evaluate((k) => {
    const g = window.game;
    const res = g.world.interiorManager.residence;
    let target = null;
    res.group.traverse((obj) => {
      if (obj.userData?.showParlourKind) {
        obj.visible = obj.userData.showParlourKind === k;
        if (obj.userData.showParlourKind === k) target = obj;
      }
      if (obj.userData?.realFurniture && !obj.userData?.showParlourKind) obj.visible = false;
    });
    if (!target) return false;
    const w = target.getWorldPosition(new (res.group.position.constructor)());
    g.player.stopMoving();
    g.player.mesh.visible = false;
    g.player.mesh.position.set(w.x, 0.05, w.z + 2.5);
    g.player.position.copy(g.player.mesh.position);
    g.player.mesh.rotation.y = Math.PI;
    g.cameraManager.eyeYaw = Math.PI;
    g.cameraManager.setMode('interior');
    g.cameraManager.setLayerMode('interior');
    g.cameraManager.setInteriorEye(true);
    g.cameraManager.camera.position.set(w.x, 1.35, w.z + 2.6);
    g.cameraManager.camera.lookAt(w.x, Math.max(0.45, w.y + 0.4), w.z);
    g.world.skyEnvironment.setHour(13);
    return true;
  }, kind);
  if (!ok) console.warn('no piece', kind);
  await play(page, 0.6);
  await wait(250);
  await page.evaluate(() => { window.game.player.mesh.visible = true; });
}

async function shot(page, name) {
  const file = path.join(OUT, name);
  await page.screenshot({ path: file });
  console.log('wrote', file);
}

async function main() {
  const browser = await launch();
  try {
    for (const [w, h, tag] of PHONES) {
      const ctx = await newPlayer(browser);
      const { page } = await open(ctx);
      await page.setViewport({ width: w, height: h, deviceScaleFactor: 1 });
      await rentAndEnter(page);
      await frameParlour(page);

      await page.evaluate(() => window.game.world.skyEnvironment.setHour(13));
      await play(page, 0.6);
      await shot(page, `parlour-day-${tag}.png`);

      await page.evaluate(() => window.game.world.skyEnvironment.setHour(21.5));
      await play(page, 0.6);
      await shot(page, `parlour-night-${tag}.png`);
      await ctx.close();
    }

    const ctx = await newPlayer(browser);
    const { page } = await open(ctx);
    await page.setViewport({ width: 720, height: 720, deviceScaleFactor: 1 });
    await rentAndEnter(page);
    const pieceKinds = [
      'sofa_emerald', 'armchair', 'coffee_table', 'tv_75', 'potted_plant', 'bookshelf',
      'wall_mirror', 'wall_clock', 'crystal_chandelier', 'ottoman', 'floor_lamp', 'wall_art',
    ];
    for (const kind of pieceKinds) {
      await framePiece(page, kind);
      await shot(page, `piece-${kind}.png`);
    }
    await ctx.close();
    console.log('evidence complete →', OUT);
  } finally {
    await browser.close();
  }
}

await main();
