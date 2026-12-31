// Jets and yachts: the top menu opens and leads to them; one is bought with a name and a
// colour, paid once, and stands at the airfield or the marina, each jet its own shape; its owner
// goes up the stair, flies the whole way in their own cabin and lands in Abuja (fuel paid once),
// and flies home again to stand beside it; the yacht takes them round the lagoon and back to its berth.
import { open, newPlayer, closeDialogs, wait } from './lib.mjs';

export async function run(browser, check) {
  const ctx = await newPlayer(browser);
  const { page, log } = await open(ctx);
  await closeDialogs(page);
  await page.evaluate(() => { const g = window.game; g.world.skyEnvironment.setHour(12); const d = g.hud.backend.getData(); d.bank.balance = 200_000_000_000; g.hud.backend.saveData(); });
  const money = () => page.evaluate(() => { const d = window.game.hud.backend.getData(); return d.walletCash + d.bank.balance; });

  await page.click('#top-menu-btn');
  await wait(300);
  const menu = await page.evaluate(() => ({ open: !document.getElementById('top-menu').hidden, rows: document.querySelectorAll('#top-menu .tm-row').length, chips: document.querySelectorAll('#top-menu .tm-chip').length }));
  await page.click('#top-menu [data-act="fleet"]');
  await wait(400);
  const sheet = await page.evaluate(() => getComputedStyle(document.getElementById('fleet-sheet')).display !== 'none');
  check('fleet: the top bar has a menu, with the jets and yachts in it', menu.open && menu.rows >= 4 && menu.chips >= 8 && sheet, { menu, sheet });

  const m0 = await money();
  await page.click('#fleet-sheet [data-tab="jet"]');
  await page.click('#fleet-sheet [data-choose="challenger"]');
  await page.type('#fleet-sheet [data-name]', 'oga flies');
  await page.click('#fleet-sheet [data-colour="green"]');
  await page.click('#fleet-sheet [data-buy]');
  await wait(400);
  const jet = await page.evaluate(() => {
    const g = window.game;
    const [mine] = g.world.expressway.roadside.hooks.mine('jet');
    const craft = mine && g.world.expressway.roadside.craft.get(mine.uid);
    return { mine, at: craft ? { x: craft.position.x, z: craft.position.z } : null };
  });
  const m1 = await money();
  check('fleet: a Challenger 350 is bought once, for ₦43bn, with its name painted on, and stands at the airfield', jet.mine?.label === 'OGA FLIES' && m0 - m1 === 43_000_000_000 && jet.at && jet.at.z < -5097 && jet.at.z > -5333, { jet, paid: m0 - m1 });

  // Drawn at her real size, and cheaply
  const shapes = await page.evaluate(() => {
    const g = window.game;
    const craft = [...g.world.expressway.roadside.craft.values()][0];
    let draws = 0, triangles = 0;
    craft.traverse((o) => { if (o.isMesh) { draws++; triangles += (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3; } });
    return { length: craft.userData.length, span: +craft.userData.span.toFixed(1), draws, triangles: Math.round(triangles), parts: craft.children.map((c) => c.name) };
  });
  check('fleet: she is drawn as a Challenger 350 (20.9 m long, 21 m across), with her stair and her name, in no more than 6 draws', Math.abs(shapes.length - 20.9) < 0.1 && Math.abs(shapes.span - 21) < 1.6 && ['body', 'parts', 'lettering', 'stair'].every((p) => shapes.parts.includes(p)) && shapes.draws <= 6 && shapes.triangles < 11000, shapes);

  // Up the stair and away: every stage of a flight, in her own cabin
  const fly = (to) => page.evaluate(async (to) => {
    const g = window.game, f = g.flightExperience;
    g.fleetSheet.close();
    const uid = g.world.expressway.roadside.hooks.mine('jet')[0].uid;
    g.flyJetFrom(uid, to);
    g.flyJetFrom(uid, to); // pressed twice: one flight, one lot of fuel
    let climbed = 0;
    const stages = [], hunger0 = g.hud.backend.getData().stats.hunger;
    g.hud.backend.modifyNeed('hunger', -60);
    const hunger1 = g.hud.backend.getData().stats.hunger;
    let own = false, hunger = 0, seen = null;
    await new Promise((r) => setTimeout(r, 1200));
    for (let i = 0; i < 320; i++) {
      await g.advance(0.5);
      if (!f.isActive) { climbed = Math.max(climbed, g.player.mesh.position.y); if (stages.length) break; continue; }
      const { stage } = f.progress();
      if (stages.at(-1) !== stage) stages.push(stage);
      own ||= !!f.group.getObjectByName('private cabin') && !!f.group.getObjectByName('private jet in flight');
      if (stage === 'cruise') hunger = Math.max(hunger, g.hud.backend.getData().stats.hunger - hunger1);
      if (stage === 'cruise' && !seen) {
        f.setCameraView('seat'); await g.advance(0.05); const seat = f.flightCamera.position.clone();
        f.setCameraView('outside'); await g.advance(0.05); seen = Math.round(f.flightCamera.position.distanceTo(seat));
        f.setCameraView('seat');
      }
    }
    void hunger0;
    return { climbed: +climbed.toFixed(1), stages, own, hunger, outsideFromSeat: seen, city: g.world.cityManager.currentCityId, visible: g.player.mesh.visible, free: !g.player.actor.scripted, y: +g.player.mesh.position.y.toFixed(2) };
  }, to);
  const out = await fly('abuja');
  const m2 = await money();
  check('fleet: her owner goes up the stair to the door', out.climbed > 0.5, out);
  check('fleet: the whole flight is flown, from the apron to the taxi in, in their own jet and its cabin', out.own && ['gate', 'taxi', 'takeoff', 'climb', 'cruise', 'descent', 'final', 'rollout'].every((s) => out.stages.includes(s)) && out.outsideFromSeat > 15, out);
  check('fleet: lunch is served on the way', out.hunger >= 35, out);
  check('fleet: they land in Abuja, on their feet and free to walk; the fuel is ₦2.5m, once', out.city === 'abuja' && out.visible && out.free && out.y < 1 && m1 - m2 === 2_500_000, { out, fuel: m1 - m2 });
  const back = await fly('lagos');
  const beside = await page.evaluate(() => { const g = window.game; const c = [...g.world.expressway.roadside.craft.values()][0]; return Math.round(c.position.distanceTo(g.player.mesh.position)); });
  check('fleet: she brings them home to her own stand', back.city === 'lagos' && back.visible && back.free && beside < 14, { back, beside });

  // Back in Lagos for the yacht
    await page.evaluate(() => window.game.fleetSheet.open('yacht'));
  await page.click('#fleet-sheet [data-choose="speedboat"]');
  await page.click('#fleet-sheet [data-buy]');
  await wait(300);
  const cruise = await page.evaluate(async () => {
    const g = window.game;
    g.fleetSheet.close();
    const uid = g.world.expressway.roadside.hooks.mine('yacht')[0].uid;
    const craft = g.world.expressway.roadside.craft.get(uid);
    const home = craft.position.clone();
    const fun0 = g.hud.backend.getData().stats.fun;
    g.hud.backend.modifyNeed('fun', -50);
    const fun1 = g.hud.backend.getData().stats.fun;
    g.player.mesh.position.set(60, 0.28, -1318);
    g.world.expressway.roadside.hooks.cruise(uid);
    let far = 0;
    for (let i = 0; i < 180; i++) { await g.advance(0.25); far = Math.max(far, craft.position.distanceTo(home)); }
    return { far: Math.round(far), back: craft.position.distanceTo(home) < 0.5, fun: g.hud.backend.getData().stats.fun - fun1, onPier: Math.abs(g.player.position.z + 1322) < 2, fun0 };
  });
  check('fleet: the yacht goes out on the lagoon and comes back to its berth, the player on the pier after, happier', cruise.far > 100 && cruise.back && cruise.fun >= 30 && cruise.onPier, cruise);

  check('fleet: no errors in the page', log.errors.length === 0, log.errors.slice(0, 5));
  await ctx.close();
}
