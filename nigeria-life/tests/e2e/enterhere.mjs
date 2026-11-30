// Going into places: from anywhere on a place's grounds there is a button to go in, touching its
// building from any side goes straight in, and the player comes out where they went in. At the
// wheel, the same once the car has stopped.
import { open, newPlayer, closeDialogs, playUntil, advance } from './lib.mjs';

const inside = (page) => playUntil(page, () => { const im = window.game.world.interiorManager; return im.currentInterior && !im.isTransitioning ? im.currentInterior.id : null; }, 20);
const leave = async (page) => {
  await page.evaluate(() => { const g = window.game; void g.world.interiorManager.exitCurrentInterior(g.player, g.cameraManager, g.hud, g.world); });
  await playUntil(page, () => (!window.game.world.interiorManager.isPlayerInside() && !window.game.world.interiorManager.isTransitioning) || null, 15);
  await advance(page, 0.3);
};
const put = (page, x, z) => page.evaluate(([x, z]) => { const g = window.game; g.player.stopMoving(); g.player.mesh.position.set(x, 0, z); g.player.position.copy(g.player.mesh.position); }, [x, z]);
const where = (page) => page.evaluate(() => { const p = window.game.player.position; return [p.x, p.z]; });

export async function run(browser, check) {
  const ctx = await newPlayer(browser);
  const { page, log } = await open(ctx);
  await closeDialogs(page);
  await page.evaluate(() => window.game.world.skyEnvironment.setHour(12));

  const all = await page.evaluate(() => {
    const eh = window.game.input.enterHere;
    const wrong = [];
    const list = eh.grounds().filter((g) => g.id.startsWith('roadside-') && g.id !== 'roadside-mmia-terminal');
    for (const g of list) {
      const r = g.rect;
      for (const [x, z] of [[(r.minX + r.maxX) / 2, (r.minZ + r.maxZ) / 2], [r.minX + 1, r.minZ + 1], [r.maxX - 1, r.maxZ - 1], [r.minX + 1, r.maxZ - 1], [r.maxX - 1, r.minZ + 1], [g.door.x, g.door.z]]) {
        const at = eh.at(x, z);
        if (at?.id !== g.id) wrong.push(`${g.id} at ${x.toFixed(0)},${z.toFixed(0)}: ${at?.id}`);
      }
    }
    return { places: list.length, bodies: list.filter((g) => g.bodies.length).length, wrong };
  });
  check('enterhere: every place along the road is offered from its middle, its four corners and its door', all.places >= 45 && all.wrong.length === 0, all);
  check('enterhere: nearly all of them have a building to touch', all.bodies >= all.places - 8, all);

  for (const [name, id, dx, dz] of [["the far end of Greensprings' field", 'roadside-greensprings-school', -70, 20], ["the Eko Grand's car park", 'roadside-eko-grand-hotel', 45, -20]]) {
    const at = await page.evaluate(([id, dx, dz]) => { const o = window.game.world.interactiveObjects.find((x) => x.id === id); return { x: o.interactionPoint.x + dx, z: o.interactionPoint.z + dz }; }, [id, dx, dz]);
    await put(page, at.x, at.z);
    await advance(page, 0.5);
    const from = await where(page);
    const prompt = await page.evaluate(() => ({ label: window.game.hud.currentInteractionTarget?.label ?? null, action: window.game.hud.currentInteractionTarget?.action ?? null }));
    await page.keyboard.press('e');
    const went = await inside(page);
    if (went) await leave(page);
    const out = await where(page);
    check(`enterhere: at ${name} the button says Enter, one press goes in, and they come out where they were`, /^Enter /.test(prompt.label ?? '') && prompt.action === 'enter-interior' && went === `interior_place_${id.slice(9)}` && Math.hypot(out[0] - from[0], out[1] - from[1]) < 1.5, { prompt, went, from, out });
  }

  // Touching the building, from its grounds
  const nicon = await page.evaluate(() => { const o = window.game.world.interactiveObjects.find((x) => x.id === 'roadside-nicon-hotel'); return { x: o.interactionPoint.x - 30, z: o.interactionPoint.z + 25 }; });
  await put(page, nicon.x, nicon.z);
  await advance(page, 0.6);
  const tap = await page.evaluate(() => {
    const g = window.game;
    const T = g.modules.THREE;
    const cam = g.cameraManager.camera;
    cam.updateMatrixWorld();
    const ray = new T.Raycaster();
    for (let y = 0.22; y < 0.75; y += 0.05) for (let x = 0.1; x < 0.95; x += 0.05) {
      const el = document.elementFromPoint(x * innerWidth, y * innerHeight);
      if (el?.tagName !== 'CANVAS') continue;
      ray.setFromCamera(new T.Vector2(x * 2 - 1, 1 - y * 2), cam);
      const floor = ray.intersectObject(g.world.groundMesh, false)[0]?.distance ?? 400;
      const hit = g.input.enterHere.touched(ray.ray, floor);
      if (hit?.ground.id === 'roadside-nicon-hotel' && hit.point.y > 1) return { x: x * innerWidth, y: y * innerHeight };
    }
    return null;
  });
  let touched = null;
  if (tap) {
    await page.mouse.click(tap.x, tap.y);
    touched = await inside(page);
    if (touched) await leave(page);
  }
  check("enterhere: touching the hotel's wall goes straight in", touched === 'interior_place_nicon-hotel', { tap, touched });

  // Driven onto the grounds and stopped
  const drove = await page.evaluate(() => {
    const g = window.game;
    const v = g.world.vehicles.drivableVehicles[0];
    if (!v) return null;
    const o = g.world.interactiveObjects.find((x) => x.id === 'roadside-chop-express');
    v.mesh.position.set(o.interactionPoint.x - 6, 0, o.interactionPoint.z);
    g.enterVehicle(v);
    v.currentSpeed = 0;
    return v.name ?? true;
  });
  if (drove) {
    await advance(page, 0.6);
    const pill = await page.evaluate(() => ({ text: document.getElementById('hud-enter-here').textContent, shown: getComputedStyle(document.getElementById('hud-enter-here')).display !== 'none' }));
    await page.evaluate(() => document.getElementById('hud-enter-here').click());
    const went = await inside(page);
    check('enterhere: stopped there at the wheel, the button gets out of the car and goes in', /Enter Chop Express/.test(pill.text) && pill.shown && went === 'interior_place_chop-express', { pill, went });
    if (went) await leave(page);
  }

  check('enterhere: no errors in the page', log.errors.length === 0, log.errors.slice(0, 5));
  await ctx.close();
}
