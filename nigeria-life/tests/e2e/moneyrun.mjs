// The money run: a barrow of cash pushed down the pavement and back through every gate before the time is up,
// in all three cities. Walked over the planks and round the corner, nothing falls; run over them, bundles jump
// out, lie in the street and can be picked up again. What gets there is paid for by the bundle. The planks move
// every week. The pushing is stepped directly inside page.evaluate, so the numbers are exact.
import { open, newPlayer, closeDialogs, wait } from './lib.mjs';

export async function run(browser, check) {
  const ctx = await newPlayer(browser);
  const { page, log } = await open(ctx, { w: 360, h: 800, touch: true });
  await closeDialogs(page);
  await page.evaluate(() => {
    const g = window.game;
    g.world.skyEnvironment.setHour(12);
    const { MoneyRun } = g.modules;
    window.__R = MoneyRun;
    // Pushes the barrow along the course by the gates: `pace` says how fast at each point
    window.__push = (pace, most = 90, dt = 1 / 30) => {
      const run = MoneyRun.get();
      const p = g.player;
      const out = { most: 0, least: 20, joltless: true };
      for (let i = 0; i < most / dt && run.active; i++) {
        const gate = run.layout.gates[run.gate];
        const v = pace(p.position, run);
        const dx = gate.x - p.position.x;
        const dz = gate.z - p.position.z;
        const want = Math.atan2(dx, dz);
        const turn = Math.atan2(Math.sin(want - p.mesh.rotation.y), Math.cos(want - p.mesh.rotation.y));
        p.mesh.rotation.y += turn * Math.min(1, dt * 18);
        p.mesh.position.x += (dx / Math.hypot(dx, dz)) * v * dt;
        p.mesh.position.z += (dz / Math.hypot(dx, dz)) * v * dt;
        run.update(dt);
        out.least = Math.min(out.least, run.bundles || out.least);
        out.most = Math.max(out.most, run.onTheGround);
      }
      return out;
    };
    // Straight to holding it, with nobody about (the pushing alone)
    window.__hold = (city) => {
      const run = MoneyRun.get();
      const c = window.__courses[city];
      g.player.stopMoving();
      g.player.mesh.position.set(c.out, 0, c.from - 1.2);
      g.player.mesh.rotation.y = 0;
      run.host = window.__host;
      run.take(c);
      return run.layout;
    };
  });

  // ------------------------------------------------------------------ Found on the pavement, in every city
  const there = {};
  for (const city of ['lagos', 'abuja', 'port_harcourt']) {
    if (city !== 'lagos') {
      await page.evaluate((c) => window.game.arriveInCity(c), city);
      await wait(2500);
    }
    there[city] = await page.evaluate((city) => {
      const g = window.game;
      const id = `${city}-money-run`;
      const card = (city === 'lagos' ? g.world.interactiveObjects : g.world.cityManager.interactive ?? g.world.interactiveObjects).find((o) => o.id === id)
        ?? g.world.interactiveObjects.find((o) => o.id === id);
      const run = window.__R.get();
      const solids = g.solidsHere();
      // The whole way round, walked in the mind: nothing solid on it
      const c = run.constructor.courses[city];
      (window.__courses ??= {})[city] = c;
      const layout = run.constructor.layoutOf(c, run.constructor.weekOf(Date.now()));
      let from = { x: c.out, z: c.from - 1.2 };
      const blocked = [];
      for (const gate of layout.gates) {
        const n = Math.ceil(Math.hypot(gate.x - from.x, gate.z - from.z) / 0.4);
        for (let i = 0; i <= n; i++) {
          const x = from.x + ((gate.x - from.x) * i) / n;
          const z = from.z + ((gate.z - from.z) * i) / n;
          if (solids.at(x, z, 0.25)) blocked.push([+x.toFixed(1), +z.toFixed(1)]);
        }
        from = gate;
      }
      // Nor on the trader, their board and the spare barrow
      g.scene.getObjectByName(`${city} money run`).children.forEach((o) => { if (o.position.x && o.name !== 'figure' && solids.at(o.position.x, o.position.z, 0.1)) blocked.push([o.name || o.type, +o.position.x.toFixed(1), +o.position.z.toFixed(1)]); });
      const reach = card ? g.player.wayfinder(g.player.position.x, g.player.position.z, card.interactionPoint.x, card.interactionPoint.z) : null;
      return { card: !!card, gates: layout.gates.length, planks: layout.planks.length, seconds: layout.seconds, metres: Math.round(layout.metres), blocked: blocked.slice(0, 6), blockedCount: blocked.length, reaches: !!reach?.reaches, far: Math.round(reach?.metres ?? -1) };
    }, city);
  }
  check('moneyrun: there is one in Lagos, Abuja and Port Harcourt, a walk from where the player arrives', Object.values(there).every((t) => t.card && t.reaches && t.far < 60), there);
  check('moneyrun: eight gates down the pavement and back, five planks, and nothing standing in the way', Object.values(there).every((t) => t.gates === 8 && t.planks === 5 && t.blockedCount === 0), there);

  // ------------------------------------------------------------------ Asked for, taken hold of, given up
  await page.evaluate(() => window.game.arriveInCity('lagos'));
  await wait(2500);
  const asked = await page.evaluate(async () => {
    const g = window.game;
    const c = window.__courses.lagos;
    const card = g.world.interactiveObjects.find((o) => o.id === 'lagos-money-run');
    g.player.stopMoving();
    g.player.mesh.position.set(card.interactionPoint.x, 0, card.interactionPoint.z);
    g.hud.backend.modifyNeed('energy', 100);
    g.hud.backend.modifyNeed('hunger', 100);
    g.input.approachAndInteract?.(card);
    g.hud.showInteractionCard?.(card);
    return { out: c.out };
  });
  await wait(1200);
  await page.evaluate(() => document.getElementById('card-action-btn')?.click());
  await wait(900);
  const choice = await page.evaluate(() => {
    const b = [...document.querySelectorAll('button')].find((x) => /Push the barrow/.test(x.textContent) && x.offsetParent);
    b?.click();
    return !!b;
  });
  let held = null;
  for (let i = 0; i < 40 && !held; i++) {
    await wait(500);
    held = await page.evaluate(() => { const r = window.__R.get(); return r.active ? { phase: r.phase, bundles: r.bundles, carried: window.game.player.actor.carried?.name, panel: !document.getElementById('nl-money-run')?.hidden } : null; });
  }
  await page.evaluate(() => { window.__host = window.__R.get().host; });
  check('moneyrun: asked for on the trader\'s card, the player walks to the barrow and takes hold of it, with its clock on the screen', choice && held?.phase === 'ready' && held.bundles === 20 && held.carried === 'money barrow' && held.panel, { asked, choice, held });
  // Pushed with the real keys for a moment
  const z0 = await page.evaluate(() => window.game.player.position.z);
  await page.keyboard.down('w');
  // (as long as a loaded machine needs to draw a few frames)
  for (let i = 0; i < 40; i++) {
    await wait(500);
    if (await page.evaluate((z) => window.game.player.position.z > z + 1, z0)) break;
  }
  await page.keyboard.up('w');
  const pushed = await page.evaluate(() => { const r = window.__R.get(); return { z: window.game.player.position.z, phase: r.phase, left: r.left, all: r.layout.seconds, pose: window.game.player.actor.pose?.arms }; });
  check('moneyrun: up pushes it off down the pavement, and the clock starts', pushed.z > z0 + 0.8 && pushed.phase === 'running' && pushed.left < pushed.all, { z0, pushed });
  const quit = await page.evaluate(() => { document.querySelector('#nl-money-run [data-quit]').click(); const r = window.__R.get(); return { active: r.active, carried: !!window.game.player.actor.carried, panel: document.getElementById('nl-money-run').hidden, left: !!window.game.scene.getObjectByName('money run course') }; });
  check('moneyrun: given up, the hands are empty and the gates are gone', !quit.active && !quit.carried && quit.panel && !quit.left, quit);

  // ------------------------------------------------------------------ How it goes (nobody else on the pavement)
  await page.evaluate(() => { const { Bodies } = window.game.modules; window.__near = Bodies.peopleNear; Bodies.peopleNear = () => []; });
  const careful = await page.evaluate(async () => {
    const g = window.game;
    const cash = g.hud.backend.getData().walletCash;
    window.__hold('lagos');
    // Runs the straights, walks the planks and the turn
    const o = window.__push((p, r) => {
      const plank = r.layout.planks.some((k) => Math.abs(k.z - p.z) < 3.4 && Math.abs(k.x - p.x) < 1.5);
      const gate = r.layout.gates[r.gate];
      const last = r.layout.gates[r.gate - 1];
      const turn = (last && last.x !== gate.x) || (r.layout.gates[r.gate + 1] && r.layout.gates[r.gate + 1].x !== gate.x && Math.abs(gate.z - p.z) < 3);
      return plank || turn ? 3.6 : 6.4;
    });
    await new Promise((r) => setTimeout(r, 300));
    const r = window.__R.get().result;
    return { o, r, paid: g.hud.backend.getData().walletCash - cash, card: !document.getElementById('nl-money-run-result').hidden };
  });
  check('moneyrun: run on the straights and walked over the planks, every bundle gets there with time to spare, and ₦5,000 is paid', careful.r?.done && careful.r.bundles === 20 && careful.r.left > 4 && careful.r.pay === 5000 && careful.card && careful.r.medal === 'gold', careful);
  const rushed = await page.evaluate(async () => {
    document.querySelector('#nl-money-run-result [data-run="close"]').click();
    const g = window.game;
    const cash = g.hud.backend.getData().walletCash;
    window.__hold('lagos');
    const o = window.__push(() => 6.6);
    await new Promise((r) => setTimeout(r, 300));
    const r = window.__R.get().result;
    return { o, r, paid: g.hud.backend.getData().walletCash - cash };
  });
  check('moneyrun: run flat out over everything it is quicker, bundles go over the side, and only what gets there is paid for', rushed.r?.done && rushed.r.seconds < careful.r.seconds && rushed.r.bundles < 18 && rushed.r.bundles > 3 && rushed.r.pay === rushed.r.bundles * 250, rushed);
  const slow = await page.evaluate(async () => {
    document.querySelector('#nl-money-run-result [data-run="close"]').click();
    const cash = window.game.hud.backend.getData().walletCash;
    window.__hold('lagos');
    window.__push(() => 1.6);
    await new Promise((r) => setTimeout(r, 300));
    return { r: window.__R.get().result, paid: window.game.hud.backend.getData().walletCash - cash };
  });
  check('moneyrun: too slow and the time runs out: nothing is paid', slow.r && !slow.r.done && slow.paid === 0, slow);
  const back = await page.evaluate(() => {
    document.querySelector('#nl-money-run-result [data-run="close"]').click();
    const g = window.game;
    const run = window.__R.get();
    window.__hold('lagos');
    const p = g.player;
    const plank = run.layout.planks.find((k) => k.x === window.__courses.lagos.out) ?? run.layout.planks[0];
    p.mesh.position.set(plank.x, 0, plank.z - 5);
    run.was.copy(p.position);
    p.mesh.rotation.y = 0;
    for (let i = 0; i < 40; i++) { p.mesh.position.z += 6.4 / 30; run.update(1 / 30); }
    for (let i = 0; i < 30; i++) run.update(1 / 30);
    const lost = run.bundles;
    const ground = run.onTheGround;
    for (const l of [...run.loose]) { p.mesh.position.set(l.mesh.position.x, 0, l.mesh.position.z); run.was.copy(p.position); run.update(1 / 30); }
    const again = run.bundles;
    run.stop('done');
    return { lost, ground, again };
  });
  check('moneyrun: what falls lies in the street and is picked up again by going over it', back.lost < 20 && back.ground === 20 - back.lost && back.again === 20, back);
  await page.evaluate(() => { window.game.modules.Bodies.peopleNear = window.__near; });

  // ------------------------------------------------------------------ New every week, and on a phone
  const weeks = await page.evaluate(() => {
    const R = window.__R;
    const c = window.__courses.lagos;
    const w = R.weekOf(Date.now());
    const a = R.layoutOf(c, w);
    const same = JSON.stringify(a) === JSON.stringify(R.layoutOf(c, w));
    return { same, moved: JSON.stringify(a.planks) !== JSON.stringify(R.layoutOf(c, w + 1).planks), monday: R.weekOf(Date.UTC(2026, 11, 27, 23)) + 1 === R.weekOf(Date.UTC(2026, 11, 28, 1)) };
  });
  check('moneyrun: the planks are the same all week and move the next (from Monday)', weeks.same && weeks.moved && weeks.monday, weeks);
  const fits = [];
  for (const w of [316, 360, 430]) {
    await page.setViewport({ ...page.viewport(), width: w, height: 740 });
    await wait(200);
    fits.push(await page.evaluate((w) => {
      window.__hold('lagos');
      window.__R.get().update(1 / 30);
      const b = document.getElementById('nl-money-run').getBoundingClientRect();
      const q = document.querySelector('#nl-money-run [data-quit]').getBoundingClientRect();
      window.__R.get().stop('done');
      return { w, in: b.left >= 0 && b.right <= w && b.top >= 0, tall: Math.round(q.height), h: Math.round(b.height) };
    }, w));
  }
  check('moneyrun: its panel fits at 316, 360 and 430 px', fits.every((f) => f.in && f.tall >= 28), fits);
  check('moneyrun: no errors in the page', log.errors.length === 0, log.errors.slice(0, 5));
}
