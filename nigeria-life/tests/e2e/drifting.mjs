// Driving with some fight in it: the handbrake (Space, or DRIFT on a phone) lets the back of the car go, it
// slides round a bend with its nose turned in, leaving rubber and smoke, and grips again after; a car in the
// traffic that is hit is pushed off, turned if it was hit off its middle, stands there with its hazards on and
// then drives on; a wall throws the car back a little; the view opens out with speed.
//
// The car and the traffic are stepped directly inside page.evaluate, so the numbers are exact.
import { open, newPlayer, closeDialogs } from './lib.mjs';

export async function run(browser, check) {
  const ctx = await newPlayer(browser);
  const { page, log } = await open(ctx, { w: 360, h: 800, touch: true });
  await closeDialogs(page);
  await page.evaluate(() => {
    const g = window.game;
    g.world.skyEnvironment.setHour(12);
    const v = g.world.vehicles.drivableVehicles.find((x) => x.type === 'sedan');
    const V = v.constructor;
    g.player.stopMoving();
    g.player.mesh.position.copy(v.mesh.position);
    g.enterVehicle(v);
    window.__v = v;
    window.__put = (x, z, h, s) => {
      v.damage?.repair();
      v.fuel = 80;
      v.steerInput = v.slide = v.slip = v.knockedRound = v.slidFor = 0;
      v.mesh.position.set(x, 0, z);
      v.mesh.rotation.y = h;
      v.velocityDirection.set(Math.sin(h), Math.cos(h));
      v.currentSpeed = s;
    };
    // On its own on an endless flat field: how it handles, and nothing else
    window.__free = (speed, seconds, keys) => {
      const names = ['solids', 'water', 'onRoad', 'kerbs'];
      const kept = names.map((n) => V[n]);
      names.forEach((n) => { V[n] = null; });
      V.ignoreBodies = true;
      const laid = V.marks.laid;
      window.__put(-4.9, 1600, 0, speed);
      const out = [];
      for (let i = 0; i <= seconds * 30; i++) {
        v.update(1 / 30, keys(i / 30));
        V.marks.update(1 / 30);
        out.push({ t: i / 30, s: v.currentSpeed, slip: v.slip, slide: v.slide, h: v.mesh.rotation.y, squeal: v.squeal, smoke: V.marks.smoking });
      }
      names.forEach((n, i) => { V[n] = kept[i]; });
      V.ignoreBodies = false;
      return { out, laid: V.marks.laid - laid };
    };
  });

  // ------------------------------------------------------------------ The slide
  const plain = await page.evaluate(() => { const r = window.__free(22, 1.5, () => ({ w: true, a: true })); return { turned: r.out.at(-1).h, slip: Math.max(...r.out.map((o) => Math.abs(o.slip))), smoke: Math.max(...r.out.map((o) => o.smoke)) }; });
  const drift = await page.evaluate(() => {
    const r = window.__free(22, 5, (t) => ({ w: true, a: t < 2, ' ': t < 1 }));
    const at = (t) => r.out[Math.round(t * 30)];
    return { turned: at(1.5).h, slip: Math.max(...r.out.map((o) => o.slip)), speed: at(1.5).s, end: r.out.at(-1), smoke: Math.max(...r.out.map((o) => o.smoke)), squeal: Math.max(...r.out.map((o) => o.squeal)), laid: r.laid };
  });
  check('drifting: without the handbrake the car grips: its nose and the way it goes stay together', plain.slip < 0.05 && plain.smoke === 0, plain);
  check('drifting: with it, the back comes round: the nose turns in 20 to 50 degrees and the car turns at least a third further than on its tyres, still moving', drift.slip > 0.35 && drift.slip < 0.95 && drift.turned > plain.turned * 1.33 && drift.speed > 10, { drift, plain });
  check('drifting: it lays rubber and smokes, and the tyres are heard', drift.laid > 20 && drift.smoke > 4 && drift.squeal > 0.8, drift);
  check('drifting: let go and straightened up, it grips again and drives off straight', Math.abs(drift.end.slip) < 0.02 && drift.end.slide === 0 && drift.end.s > 15, drift.end);
  const spun = await page.evaluate(() => { const r = window.__free(30, 5, () => ({ w: true, a: true, ' ': true })); return Math.max(...r.out.map((o) => Math.abs(o.slip))); });
  check('drifting: held on for ever it slides and does not spin round', spun < 0.95, spun);
  const straight = await page.evaluate(() => { const r = window.__free(22, 4, () => ({ ' ': true })); return { turned: r.out.at(-1).h, end: r.out.at(-1).s, least: Math.min(...r.out.map((o) => o.s)) }; });
  check('drifting: the handbrake on its own stops the car dead straight, and never backs it up', Math.abs(straight.turned) < 0.03 && straight.end === 0 && straight.least >= 0, straight);
  const burn = await page.evaluate(() => { const r = window.__free(0, 1.5, () => ({ w: true, ' ': true })); return { s: r.out.at(-1).s, smoke: r.out.at(-1).smoke }; });
  check('drifting: gas and handbrake together at a standstill spin the wheels: smoke, and no way made', burn.s === 0 && burn.smoke > 3, burn);

  // ------------------------------------------------------------------ The phone's button
  const phone = [];
  for (const w of [316, 360, 430]) {
    await page.setViewport({ ...page.viewport(), width: w, height: 740 });
    await new Promise((r) => setTimeout(r, 250));
    phone.push(await page.evaluate((w) => {
      const box = (s) => document.querySelector(s)?.getBoundingClientRect();
      const b = box('.drive-drift');
      const others = ['.drive-horn', '.drive-out', '.drive-brake', '.drive-gas', '.drive-steer', '.drive-speed'].map((s) => [s, box(s)]);
      return { w, size: b ? Math.round(b.width) : 0, inside: !!b && b.left >= 0 && b.right <= w, over: others.filter(([, o]) => o && b && o.left < b.right - 1 && o.right > b.left + 1 && o.top < b.bottom - 1 && o.bottom > b.top + 1).map(([s]) => s) };
    }, w));
  }
  check('drifting: DRIFT is on the screen at 316, 360 and 430 px, big enough for a thumb and over nothing else', phone.every((p) => p.size >= 48 && p.inside && p.over.length === 0), phone);
  // A real finger on it
  const spot = await page.evaluate(() => { const b = document.querySelector('.drive-drift').getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; });
  await page.touchscreen.touchStart(spot.x, spot.y);
  const during = await page.evaluate(() => {
    const g = window.game;
    const down = !!g.input.keys.drift;
    const r = window.__free(20, 1.2, () => ({ ...g.input.keys, a: true }));
    return { down, slip: Math.max(...r.out.map((o) => o.slip)), end: r.out.at(-1).s };
  });
  await page.touchscreen.touchEnd();
  const pressed = { ...during, up: await page.evaluate(() => !!window.game.input.keys.drift) };
  check('drifting: one thumb on DRIFT slides the car and keeps the power on; lifted, it lets go', pressed.down && !pressed.up && pressed.slip > 0.35 && pressed.end > 12, pressed);

  // ------------------------------------------------------------------ Into the traffic
  const crash = (off, speed) => page.evaluate((off, speed) => {
    const g = window.game;
    const v = window.__v;
    const t = g.world.trafficSpawner;
    t.abroad = 1;
    const p = v.mesh.position;
    const lane = t.lanes.find((l) => l.axis === 'z' && l.dir === 1 && l.fixed === -1.8 && l.uMin < -1000);
    let pick = null;
    lane.cars.forEach((c, i) => {
      const behind = lane.cars[i + 1];
      const ahead = lane.cars[i - 1];
      const clear = (!behind || c.u - behind.u > 24) && (!ahead || ahead.u - c.u > 26);
      const kind = t.batches[c.kind].spec.kind;
      if (!pick && clear && !c.hit && !c.off && !c.dwell && c.u < -500 && c.u > -2600 && /sedan|taxi|suv|pickup|danfo/.test(kind)) pick = c;
    });
    if (!pick) return null;
    window.__put(lane.fixed + off, pick.u - pick.length / 2 - 5, 0, speed);
    const u = pick.u;
    const theirs = pick.v;
    let hit = null;
    let most = 0;
    let turned = 0;
    let inside = 0;
    let slowest = speed;
    let gone = null;
    for (let i = 0; i < 30 * 30; i++) {
      v.update(1 / 30, {});
      t.update(1 / 30, p);
      if (pick.hit && !hit) hit = { mine: v.currentSpeed, theirs: pick.hit.along };
      // Out of its way once they have both come to rest, so its driver can go on
      if (hit && i === 150) window.__put(-8.4, pick.u - 30, 0, 0);
      most = Math.max(most, pick.hit?.along ?? 0);
      turned = Math.max(turned, Math.abs(pick.hit?.turned ?? 0));
      if (i < 150 && Math.abs(p.x - lane.fixed - (pick.off || 0)) < 1.2 && p.z + 1.2 > pick.u - pick.length / 2) inside += 1;
      slowest = Math.min(slowest, v.currentSpeed);
      if (hit && !pick.hit && gone === null) gone = +(i / 30).toFixed(1);
    }
    return { kind: t.batches[pick.kind].spec.kind, theirs: +theirs.toFixed(1), hit, most: +most.toFixed(1), turned: +turned.toFixed(2), inside, pushed: +(pick.u - u).toFixed(1), gone, v: +pick.v.toFixed(1), health: +v.damage.health.toFixed(2) };
  }, off, speed);
  const square = await crash(0, 24);
  check('drifting: run into from behind, a car in the traffic is pushed off faster than it was going, and the one that hit it goes on slower instead of stopping dead',
    !!square?.hit && square.hit.theirs > square.theirs + 3 && square.hit.mine > 1 && square.hit.mine < 20 && square.inside === 0, square);
  // (a driver who saw it coming and moved over in time was not hit: the next one, then)
  let offset = null;
  for (let i = 0; i < 4 && !offset?.hit; i++) offset = await crash(1.0, 26);
  check('drifting: hit on one corner it is turned as well, and never driven through', !!offset?.hit && offset.turned > 0.1 && offset.inside === 0, offset);
  check('drifting: a shaken driver sits there a moment, then straightens up and drives on', square?.gone > 3 && offset?.gone > 3 && square.v > 1, { square: square?.gone, offset: offset?.gone });

  // ------------------------------------------------------------------ Into a wall
  const wall = await page.evaluate(() => {
    const g = window.game;
    const solids = g.solidsHere();
    let x = 8;
    while (x < 40 && !solids.at(x, 30, 0)) x += 0.1;
    const v = window.__v;
    const V = v.constructor;
    V.ignoreBodies = true;
    const kept = [V.onRoad, V.kerbs];
    V.onRoad = V.kerbs = null;
    window.__put(x - 9, 30, Math.PI / 2, 18);
    let back = 0;
    for (let i = 0; i < 45; i++) { v.update(1 / 30, {}); back = Math.min(back, v.currentSpeed); }
    [V.onRoad, V.kerbs] = kept;
    V.ignoreBodies = false;
    return { x: +x.toFixed(1), back: +back.toFixed(2), health: +v.damage.health.toFixed(2) };
  });
  check('drifting: a wall throws the car back a little and hurts it', wall.back < -0.5 && wall.back > -3 && wall.health < 1, wall);

  // ------------------------------------------------------------------ Speed is seen
  const view = await page.evaluate(() => {
    const g = window.game;
    const at = (s) => {
      window.__put(-4.9, 500, 0, s);
      for (let i = 0; i < 90; i++) { window.__v.currentSpeed = s; g.cameraManager.update(g.player, 1 / 30); }
      return +g.cameraManager.camera.fov.toFixed(1);
    };
    const r = { slow: at(6), fast: at(45) };
    window.__v.currentSpeed = 0;
    return r;
  });
  check('drifting: the view opens out with speed, by 5 to 12 degrees flat out', view.fast - view.slow > 5 && view.fast - view.slow < 12, view);
  check('drifting: no errors in the page', log.errors.length === 0, log.errors.slice(0, 5));
}
