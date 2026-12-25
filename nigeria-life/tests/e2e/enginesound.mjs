// Driving is heard: a continuous engine voice while the player is at the wheel, higher with speed,
// idling at a standstill, and gone when they get out. Each kind of vehicle has its own range. Around it, the
// rest of the car: doors, the indicator's relay, tyres that squeal when pushed, and crashes by how hard they are.
import { open, newPlayer, closeDialogs, wait } from './lib.mjs';

export async function run(browser, check) {
  const ctx = await newPlayer(browser);
  const { page, log } = await open(ctx);
  await closeDialogs(page);
  // The browser keeps sound off until the player has touched the page: a key (a click in the corner can land on a
  // button and take the player into their home, where the street's cars are not driven)
  await page.keyboard.press('Shift');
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

  // Back to the start of the street for each test below (the samples above drove it a long way)
  const place = () => page.evaluate(() => { const v = window.game.player.currentVehicle; v.mesh.position.set(-4.9, 0, -100); v.mesh.rotation.y = 0; v.currentSpeed = 0; v.velocityDirection?.set(0, 1); });

  // The doors: opened and shut on the way in (heard by now)
  await wait(600);
  const doorsIn = await page.evaluate(() => ({ open: window.__sound.heard['door-open'] ?? 0, shut: window.__sound.heard['door-shut'] ?? 0 }));
  check('enginesound: getting in, the car door is heard opening and shutting', doorsIn.open >= 1 && doorsIn.shut >= 1, doorsIn);

  // The indicator: its relay ticks in time with the lamp while the car turns at town speed
  await place();
  const ticks = await page.evaluate(async () => {
    const g = window.game;
    const v = g.player.currentVehicle;
    const before = window.__sound.heard.indicator ?? 0;
    g.input.keys.a = true;
    for (let i = 0; i < 60; i++) {
      v.currentSpeed = 6;
      await g.advance(1 / 30);
    }
    g.input.keys.a = false;
    return { n: (window.__sound.heard.indicator ?? 0) - before, indicating: v.indicating };
  });
  // Two seconds of signalling at 0.8 s a blink: about five ticks (on and off)
  check('enginesound: turning at town speed, the indicator ticks with the lamp (on and off, about 5 in 2 s)', ticks.n >= 3 && ticks.n <= 7, { ticks });

  // The tyres: quiet in a straight line, squealing when the car is pushed hard into a bend
  await place();
  const tyres = await page.evaluate(async () => {
    const g = window.game;
    const v = g.player.currentVehicle;
    const level = () => +window.__sound.tyreLevel.toFixed(2);
    for (let i = 0; i < 20; i++) { v.currentSpeed = 20; await g.advance(1 / 30); }
    const straight = level();
    g.input.keys.d = true;
    let bend = 0;
    for (let i = 0; i < 45; i++) { v.currentSpeed = 22; await g.advance(1 / 30); bend = Math.max(bend, level()); }
    g.input.keys.d = false;
    // Hard on the brakes from 70 km/h, back on the straight
    v.mesh.position.set(-4.9, 0, -100); v.mesh.rotation.y = 0;
    for (let i = 0; i < 10; i++) { v.currentSpeed = 20; await g.advance(1 / 30); }
    g.input.keys.s = true;
    let brake = 0;
    for (let i = 0; i < 20; i++) { await g.advance(1 / 30); brake = Math.max(brake, level()); }
    g.input.keys.s = false;
    for (let i = 0; i < 40; i++) { v.currentSpeed = 0; await g.advance(1 / 30); }
    return { straight, bend, brake, after: level() };
  });
  check('enginesound: the tyres are quiet in a straight line, squeal when pushed hard into a bend or braking hard at speed, and go quiet again', tyres.straight < 0.05 && tyres.bend > 0.3 && tyres.brake > 0.2 && tyres.after < 0.05, tyres);
  await place();

  // A crash: a hard knock is a crunch with glass; a glancing one along a wall is a scrape
  const crash = await page.evaluate(async () => {
    const g = window.game;
    const v = g.player.currentVehicle;
    const heard = window.__sound.heard;
    // (A face hit in the last half second is not counted again: wait, and use the back, untouched so far)
    await new Promise((r) => setTimeout(r, 700));
    const before = { ...heard };
    v.impact('rear', 14, false);
    await g.advance(0.1);
    v.impact('left', 6, true);
    await g.advance(0.1);
    const d = (k) => (heard[k] ?? 0) - (before[k] ?? 0);
    return { hard: d('crash-hard') + d('crash'), glass: d('glass'), scrape: d('scrape') };
  });
  check('enginesound: a hard knock is heard as a crash with glass breaking, a glancing one as a scrape (no longer one click)', crash.hard >= 1 && crash.glass >= 1 && crash.scrape >= 1, crash);

  const out = await page.evaluate(async () => {
    const g = window.game;
    g.player.currentVehicle.currentSpeed = 0;
    const shut = window.__sound.heard['door-shut'] ?? 0;
    g.exitVehicle();
    await g.advance(0.2);
    await new Promise((r) => setTimeout(r, 700));
    return { on: window.__sound.engineOn, tyres: window.__sound.tyreLevel, driving: g.player.isDriving, doorShut: (window.__sound.heard['door-shut'] ?? 0) - shut };
  });
  check('enginesound: getting out stops the engine and the tyres, and the door is heard shutting', !out.driving && out.on === false && out.tyres === 0 && out.doorShut === 1, out);
  check('enginesound: no errors in the page', log.errors.length === 0, log.errors.slice(0, 5));
  await ctx.close();
}
