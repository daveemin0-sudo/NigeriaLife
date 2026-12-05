// Every home goes in quickly and plays smoothly: from pressing Home to twenty smooth frames in a row, the
// villa included. A home keeps all its lamps but draws them with a few real lights
// (src/graphics/LightBudget.ts), its rooms' boxes are joined into few pieces (src/graphics/MergeStatic.ts),
// and once the player is out again the street has its own reflections and brightness back.
import { open, newPlayer, closeDialogs, wait } from './lib.mjs';

// [property, name, seconds allowed on the test laptop]
const HOMES = [
  ['prop_banana_island_villa', 'villa', 45],
  ['prop_magodo_estate', 'duplex', 25],
  ['prop_eko_penthouse', 'penthouse', 25],
  ['prop_palm_view', 'flat', 25],
  ['prop_mushin_room', 'self-contain', 25],
];

const ask = (page, fn, arg) => Promise.race([page.evaluate(fn, arg), new Promise((r) => setTimeout(() => r('NO ANSWER'), 30000))]);

export async function run(browser, check) {
  const ctx = await newPlayer(browser);
  const { page, log } = await open(ctx);
  await closeDialogs(page);
  page.setDefaultTimeout(400000);
  await page.evaluate(() => window.game.world.skyEnvironment.setHour(12));

  for (const [pid, label, budget] of HOMES) {
    await ask(page, (pid) => {
      const g = window.game;
      const data = g.hud.backend.getData();
      for (const p of data.properties) if (p.ownerId === data.id) { p.status = 'available'; p.ownerId = 'npc'; }
      const p = data.properties.find((x) => x.id === pid);
      p.status = 'rented';
      p.ownerId = data.id;
      if (g.world.interiorManager.currentInterior) g.world.interiorManager.exitCurrentInterior(g.player, g.cameraManager, g.hud, g.world);
    }, pid);
    // Out of the last home the street is drawn where that home stands, a part of town not seen yet: its
    // shaders are made then. That is the street's time, not this home's, so the clock waits for it
    await wait(3000);
    await ask(page, () => {
      window.__street = 0;
      let last = performance.now();
      const tick = () => { const now = performance.now(); window.__street = now - last < 250 ? window.__street + 1 : 0; last = now; if (window.__street < 20) requestAnimationFrame(tick); };
      requestAnimationFrame(tick);
    });
    for (let s = Date.now(); Date.now() - s < 120000;) {
      await wait(500);
      if ((await ask(page, () => window.__street)) >= 20) break;
    }
    const t0 = Date.now();
    await ask(page, () => { window.game.hud.onNavigateMode('home'); });
    let inside = false;
    while (!inside && Date.now() - t0 < budget * 2000) {
      await wait(500);
      inside = (await ask(page, () => { const im = window.game.world.interiorManager; return !!im.currentInterior && !im.busy; })) === true;
    }
    // Playable: twenty frames in a row, each under a quarter of a second
    await ask(page, () => {
      window.__smooth = 0;
      let last = performance.now();
      const tick = () => { const now = performance.now(); window.__smooth = now - last < 250 ? window.__smooth + 1 : 0; last = now; if (window.__smooth < 20) requestAnimationFrame(tick); };
      requestAnimationFrame(tick);
    });
    while (inside && Date.now() - t0 < budget * 2000) {
      await wait(500);
      if ((await ask(page, () => window.__smooth)) >= 20) break;
    }
    const secs = (Date.now() - t0) / 1000;
    check(`homes load: the ${label} is in and smooth within ${budget} s of pressing Home`, inside && secs <= budget, { secs });

    const m = await ask(page, () => new Promise((done) => requestAnimationFrame(() => {
      const g = window.game;
      const cam = g.cameraManager.camera;
      let lamps = 0, skies = 0;
      g.scene.traverseVisible((o) => {
        if (!o.isLight || !o.layers.test(cam.layers)) return;
        if (o.isPointLight || o.isSpotLight) lamps++;
        else if (o.isHemisphereLight) skies++;
      });
      done({ lamps, skies, calls: g.renderer.info.render.calls, triangles: g.renderer.info.render.triangles });
    })));
    check(`homes load: the ${label} is lit by at most four real lamps and two sky fills`, m.lamps <= 4 && m.skies <= 2, m);
    check(`homes load: the ${label} is drawn in under 1,200 calls`, m.calls < 1200, m);
  }

  // Out again: the street's own sky in its reflections, at full strength
  await ask(page, () => { const g = window.game; g.world.interiorManager.exitCurrentInterior(g.player, g.cameraManager, g.hud, g.world); });
  await wait(4000);
  const sky = await ask(page, () => {
    const s = window.game.world.skyEnvironment;
    const scene = window.game.scene;
    return { own: scene.environment === s.envByPeriod.get(s.currentPeriod), strength: scene.environmentIntensity, sun: s.sunLight.visible };
  });
  check('homes load: back on the street, its own sky lights it at full strength', sky.own && sky.strength === 1 && sky.sun, sky);
  check('homes load: no page errors', log.errors.length === 0, log.errors.slice(0, 3));
}
