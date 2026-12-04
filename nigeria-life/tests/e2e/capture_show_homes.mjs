/**
 * Step-2 evidence: five show homes (self-contain → mansion), day + night, desk + phone.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch, newPlayer, open, wait, advance, playUntil, closeDialogs } from './lib.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT = process.env.SHOTS || path.resolve(__dirname, '../../docs/evidence/real-homes');
fs.mkdirSync(OUT, { recursive: true });

const HOMES = [
  { id: 'prop_mushin_room', tag: 'selfcontain', label: 'self-contain' },
  { id: 'prop_palm_view', tag: 'flat2', label: '2-bed flat' },
  { id: 'prop_magodo_estate', tag: 'duplex4', label: '4-bed duplex' },
  { id: 'prop_eko_penthouse', tag: 'penthouse', label: 'penthouse' },
  { id: 'prop_banana_island_villa', tag: 'mansion', label: 'estate mansion' },
];

const play = async (page, seconds) => {
  for (let t = 0; t < seconds; t += 0.5) {
    await advance(page, 0.5);
    await wait(15);
  }
};

async function enterHome(page, propId) {
  await page.evaluate((pid) => {
    for (const k of Object.keys(localStorage)) {
      if (/furn|decor|home_plan|placed|catalogue|handed/i.test(k)) localStorage.removeItem(k);
    }
    const g = window.game;
    const be = g.hud.backend;
    const data = be.getData();
    be.performGig?.(20_000_000, 0, 'show homes evidence');
    for (const p of data.properties) {
      if (p.ownerId === data.id) {
        p.status = 'available';
        p.ownerId = 'npc';
      }
    }
    const p = data.properties.find((x) => x.id === pid);
    if (!p) throw new Error(`missing property ${pid}`);
    p.status = 'rented';
    p.ownerId = data.id;
    if (g.world.interiorManager.currentInterior) {
      g.world.interiorManager.exitCurrentInterior(g.player, g.cameraManager, g.hud, g.world);
    }
  }, propId);
  await playUntil(page, () => (!window.game.world.interiorManager.busy ? true : null), 20);
  await page.evaluate(() => window.game.hud.onNavigateMode('home'));
  await playUntil(page, () => (
    window.game.world.interiorManager.currentInterior?.type === 'residence'
    && !window.game.world.interiorManager.busy
      ? true
      : null
  ), 40);
  await closeDialogs(page);
  await play(page, 2);
  await wait(3500);
}

async function standEye(page, localX, localZ, yaw) {
  await page.evaluate(({ x, z, yaw }) => {
    const g = window.game;
    const o = g.world.interiorManager.residence.group.position;
    g.player.stopMoving();
    g.player.mesh.position.set(o.x + x, 0.05, o.z + z);
    g.player.position.copy(g.player.mesh.position);
    g.player.mesh.rotation.y = yaw;
    g.cameraManager.eyeYaw = yaw;
    g.cameraManager.setInteriorEye(true);
    g.cameraManager.snapToPlayer(g.player, 'interior');
  }, { x: localX, z: localZ, yaw });
  await play(page, 1.0);
}

async function shot(page, name) {
  const file = path.join(OUT, name);
  await page.screenshot({ path: file });
  console.log('wrote', file);
}

async function main() {
  const browser = await launch();
  try {
    for (const home of HOMES) {
      for (const [w, h, view] of [[1280, 760, 'desk'], [360, 780, 'phone']]) {
        const ctx = await newPlayer(browser);
        const { page } = await open(ctx);
        await page.setViewport({ width: w, height: h, deviceScaleFactor: 1 });
        await enterHome(page, home.id);
        const meta = await page.evaluate(() => {
          const r = window.game.world.interiorManager.residence;
          const sofa = r.plan?.spots?.sofa || { x: 0, z: 0 };
          return { key: r.plan?.key, standard: r.standard, sofa };
        });
        console.log(home.tag, view, JSON.stringify(meta));
        await standEye(page, meta.sofa.x, meta.sofa.z - 2.2, 0);

        await page.evaluate(() => window.game.world.skyEnvironment.setHour(13));
        await play(page, 0.5);
        await shot(page, `${home.tag}-day-${view}.png`);

        await page.evaluate(() => window.game.world.skyEnvironment.setHour(21.5));
        await play(page, 0.5);
        await shot(page, `${home.tag}-night-${view}.png`);
        await ctx.close();
      }
    }
    console.log('five show homes evidence →', OUT);
  } finally {
    await browser.close();
  }
}

await main();
