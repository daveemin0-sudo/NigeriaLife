// What a phone must not carry: a car left in Abuja does not build Abuja while the player is in Lagos (and is
// there when they go), the estate mansion is made only for who lives in one, and the far end of the long road
// is built when the player gets there.
import { newPlayer, open, closeDialogs, wait, playUntil, GAME_URL } from './lib.mjs';

const MAIN = 'local:main';
const REGISTRY = {
  version: 1, serial: 3, rev: 4, players: {}, listings: {}, negotiations: {}, sales: [], payouts: {}, tenancies: {}, fittings: {}, buildings: {},
  titles: { 'vehicle:car_here': { assetId: 'vehicle:car_here', ownerId: MAIN }, 'vehicle:car_there': { assetId: 'vehicle:car_there', ownerId: MAIN } },
  vehicles: {
    car_here: { id: 'car_here', modelId: 'suv', condition: 99, mileage: 1, plate: 'LAG-111-AA', boughtNewAt: 1, fuel: 60, parkedAt: { x: 16, z: 40, yaw: 0, city: 'lagos' } },
    car_there: { id: 'car_there', modelId: 'suv', condition: 99, mileage: 1, plate: 'ABJ-222-BB', boughtNewAt: 1, fuel: 60, parkedAt: { x: 12, z: 30, yaw: 0, city: 'abuja' } },
  },
};

export async function run(browser, check) {
  const before = `if (!localStorage.getItem('nigeria_life_world_registry_v1')) localStorage.setItem('nigeria_life_world_registry_v1', ${JSON.stringify(JSON.stringify(REGISTRY))});`;
  const { page, log } = await open(await newPlayer(browser), { w: 360, h: 780, before, url: GAME_URL + '?quality=veryLow' });
  await closeDialogs(page);
  const look = () => page.evaluate(() => {
    const g = window.game;
    return {
      cities: g.world.cityManager.builtCities(), here: g.ownedVehicles.isOut('car_here'), there: g.ownedVehicles.isOut('car_there'),
      mansion: !!g.world.interiorManager.residence.group.getObjectByName('mansion-wing'), farRoad: g.world.expressway.pendingChunks.length,
    };
  });
  const start = await look();
  check('lighterphone: a car parked in Abuja waits there; only Lagos is built, and no mansion', start.cities.join() === 'lagos' && start.here && !start.there && !start.mansion, start);

  // Taking a car off the street must not build the other cities either
  await page.evaluate(() => { const g = window.game; g.hud.backend.performGig(5_000_000, 0, 'x'); return g.ownedVehicles.bringRound('car_here'); });
  await wait(300);
  const moved = await look();
  check('lighterphone: a car brought round comes, and still only Lagos is built', moved.cities.join() === 'lagos' && moved.here, moved);

  // The far road is built on the way
  const far = await page.evaluate(() => {
    const g = window.game; const ex = g.world.expressway; const z = -4300;
    const was = ex.pendingChunks.some((c) => c.z0 <= z && c.z1 > z);
    g.player.mesh.position.set(6, 0, z); g.step(0.05); g.step(0.05);
    return { was, now: ex.pendingChunks.some((c) => Math.abs((c.z0 + c.z1) / 2 - z) < 500), seen: ex.chunks.filter((c) => c.group.visible && c.group.children.length).length };
  });
  check('lighterphone: the far road is not built until the player is there, and then it is', far.was && !far.now && far.seen >= 4, far);

  // In Abuja the car is where it was left
  await page.evaluate(() => { const g = window.game; g.world.cityManager.switchCity('abuja', g.player, (objs) => { g.world.interactiveObjects = objs; }); });
  await playUntil(page, () => (window.game.world.cityManager.currentCityId === 'abuja' ? true : null), 10);
  const abuja = await look();
  check('lighterphone: in Abuja the car left there is there', abuja.cities.includes('abuja') && abuja.there, abuja);
  check('lighterphone: no errors in the page', log.errors.length === 0, log.errors.slice(0, 4));
  await page.browserContext().close();
}
