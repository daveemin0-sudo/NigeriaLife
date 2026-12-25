// Driving is heard: a continuous engine voice while the player is at the wheel, higher with speed,
// idling at a standstill, and gone when they get out. Each kind of vehicle has its own range.
import { open, newPlayer, closeDialogs, wait } from './lib.mjs';

export async function run(browser, check) {
  const ctx = await newPlayer(browser);
  const { page, log } = await open(ctx);
  await closeDialogs(page);
  // The browser keeps sound off until the player has touched the page
  await page.mouse.click(5, 5);
  await wait(300);

  // Played forward by the game's own steps (drawing is too slow in a test browser to wait for frames)
  const sample = (speed, gas) => page.evaluate(async (speed, gas) => {
    const g = window.game;
    const v = g.player.currentVehicle;
    g.input.keys.w = !!gas;
    for (let i = 0; i < 20; i++) {
      if (g.player.currentVehicle) g.player.currentVehicle.currentSpeed = speed;
      await g.advance(1 / 30);
    }
    g.input.keys.w = false;
    const se = window.__sound;
    return { on: se.engineOn, pitch: Math.round(se.enginePitch), speed: v ? +v.currentSpeed.toFixed(1) : null };
  }, speed, gas);

  const begin = await page.evaluate(async () => {
    const g = window.game;
    window.__sound = g.soundEngine ?? null;
    const v = g.world.vehicles.drivableVehicles.find((c) => c.type === 'sedan');
    v.constructor.ignoreBodies = true;
    v.mesh.position.set(-4.9, 0, -100);
    v.mesh.rotation.y = 0;
    g.player.stopMoving();
    g.player.mesh.position.copy(v.mesh.position);
    const offBefore = window.__sound ? window.__sound.engineOn : null;
    g.enterVehicle(v);
    return { offBefore, found: !!window.__sound, driving: g.player.isDriving };
  });
  check('enginesound: the sound engine is reachable and silent on foot', begin.found && begin.offBefore === false && begin.driving, begin);
  if (!begin.found) return;

  const idle = await sample(0, false);
  check('enginesound: at the wheel, standing still, the engine idles (a voice is playing)', idle.on && idle.pitch > 20, idle);
  const cruise = await sample(14, true);
  const fast = await sample(24, true);
  // (It climbs through gears, dropping back a little at each change as a car does, so two speeds are each compared with the idle)
  check('enginesound: the engine changes with speed (at 50 and at 85 km/h it is well above its idle)', cruise.on && fast.on && cruise.pitch > idle.pitch * 1.4 && fast.pitch > idle.pitch * 1.4, { idle, cruise, fast });

  const out = await page.evaluate(async () => {
    const g = window.game;
    g.player.currentVehicle.currentSpeed = 0;
    g.exitVehicle();
    await g.advance(0.2);
    return { on: window.__sound.engineOn, driving: g.player.isDriving };
  });
  check('enginesound: getting out stops the engine', !out.driving && out.on === false, out);
  check('enginesound: no errors in the page', log.errors.length === 0, log.errors.slice(0, 5));
  await ctx.close();
}
