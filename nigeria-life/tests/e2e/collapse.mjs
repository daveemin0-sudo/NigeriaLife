// Health at 0 from any cause (hunger or a crash) and the player collapses: they come round outside the
// nearest hospital in the city they are in, with health back at 50 and the treatment paid once. Out of
// the car first (it stays parked where it stopped), and out of a room first. Never the old (0, 0, 0).
import { open, newPlayer, closeDialogs, wait, advance, money, enterInterior } from './lib.mjs';

const switchCity = async (page, city) => {
  await page.evaluate((c) => {
    const g = window.game;
    g.world.cityManager.switchCity(c, g.player, (objs) => { g.world.interactiveObjects = objs; });
  }, city);
  await advance(page, 1);
  await wait(500);
};

/** Health set to 0 by `cause`, then a moment of play: where the player is, how they are, what was paid */
const collapseBy = (page, cause) => page.evaluate(async (cause) => {
  const g = window.game;
  const be = g.hud.backend;
  const bills = () => (be.getData().transactionHistory || []).filter((t) => /treatment/i.test(t.description || '')).length;
  const before = bills();
  if (cause === 'hunger') {
    be.data.stats.hunger = 0;
    be.data.stats.health = 0.01;
  } else {
    be.modifyNeed('health', -1000);
  }
  for (let i = 0; i < 10; i++) {
    await g.advance(0.2);
    await new Promise((r) => setTimeout(r, 120));
  }
  // A room's door takes a moment: wait for it
  for (let i = 0; i < 40 && g.world.interiorManager.isPlayerInside(); i++) await new Promise((r) => setTimeout(r, 150));
  await g.advance(0.2);
  const p = g.player.position;
  const hospitals = g.world.interactiveObjects.filter((o) => /hospital|lasuth/i.test(`${o.name} ${o.category}`) && !/^(interior_|hosp_)/.test(o.id));
  const nearest = hospitals.length ? Math.min(...hospitals.map((o) => Math.hypot(o.interactionPoint.x - p.x, o.interactionPoint.z - p.z))) : null;
  return {
    city: g.world.cityManager.currentCityId,
    at: { x: +p.x.toFixed(1), z: +p.z.toFixed(1) },
    origin: Math.hypot(p.x, p.z) < 0.5,
    inside: g.world.interiorManager.isPlayerInside(),
    driving: g.player.isDriving,
    health: Math.round(be.getData().stats.health),
    hunger: Math.round(be.getData().stats.hunger),
    billsPaid: bills() - before,
    hospitals: hospitals.length,
    fromHospital: nearest === null ? null : +nearest.toFixed(1),
  };
}, cause);

const landed = (r) => !r.origin && !r.inside && !r.driving && r.health === 50 && r.billsPaid === 1 && r.fromHospital !== null && r.fromHospital < 6;

export async function run(browser, check) {
  const ctx = await newPlayer(browser);
  const { page, log } = await open(ctx);
  await closeDialogs(page);
  await page.evaluate(() => {
    const g = window.game;
    g.world.skyEnvironment.setHour(11);
    g.hud.backend.data.walletCash += 200000;
    g.hud.backend.saveData();
  });

  // Lagos, on foot, from hunger (the old cause)
  const hunger = await collapseBy(page, 'hunger');
  check('collapse: in Lagos, hunger at 0 takes health to 0 and the player wakes outside a Lagos hospital with health 50, the bill paid once', hunger.city === 'lagos' && landed(hunger), hunger);

  // Lagos, at the wheel: out of the car, which stays where it stopped
  const drive = await page.evaluate(() => {
    const g = window.game;
    const v = g.world.vehicles.drivableVehicles.find((c) => c.type === 'sedan');
    g.player.stopMoving();
    g.player.mesh.position.copy(v.mesh.position);
    g.enterVehicle(v);
    window.__car = v;
    return { driving: g.player.isDriving, x: v.mesh.position.x, z: v.mesh.position.z };
  });
  const crash = await collapseBy(page, 'injury');
  const carAfter = await page.evaluate(() => ({ x: window.__car.mesh.position.x, z: window.__car.mesh.position.z, driver: !!window.__car.driver }));
  check('collapse: in Lagos at the wheel, a crash that takes health to 0 gets the player out and to the hospital with health 50', drive.driving && landed(crash), crash);
  check('collapse: the car is left parked where it stopped, with nobody in it', !carAfter.driver && Math.hypot(carAfter.x - drive.x, carAfter.z - drive.z) < 3, { drive, carAfter });

  // Lagos, inside a room: out of the room first
  await enterInterior(page, 'buka');
  const inRoom = await page.evaluate(() => window.game.world.interiorManager.isPlayerInside());
  const room = await collapseBy(page, 'injury');
  check('collapse: in Lagos inside a room, the player is brought out and wakes outside the hospital', inRoom && landed(room), { inRoom, ...room });

  // Abuja and Port Harcourt: the hospital in that city, not a ride back to Lagos
  for (const city of ['abuja', 'port_harcourt']) {
    await switchCity(page, city);
    const there = await collapseBy(page, 'injury');
    check(`collapse: in ${city === 'abuja' ? 'Abuja' : 'Port Harcourt'}, the player wakes outside that city's own hospital with health 50`, there.city === city && landed(there), there);
  }

  const m = await money(page);
  check('collapse: the money adds up (five collapses, five bills, nothing negative)', m.cash >= 0, m);
  check('collapse: no errors in the page', log.errors.length === 0, log.errors.slice(0, 5));
  await ctx.close();
}
