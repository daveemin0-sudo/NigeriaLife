// On a phone's levels (Low, Very Low) the ride, the flight and the airport terminal are built when first needed,
// not in the background during play (each was a 2 to 3 s freeze on a phone in the first minute). This checks
// that nothing of them is built while standing on the street, and that each still comes up whole when used.
import { newPlayer, open, closeDialogs, wait, advance, GAME_URL } from './lib.mjs';

const withQuery = (q) => GAME_URL + (GAME_URL.includes('?') ? '&' : '?') + q;

export async function run(browser, check) {
  const ctx = await newPlayer(browser);
  const { page, log } = await open(ctx, { w: 360, h: 800, url: withQuery('quality=veryLow') });
  await closeDialogs(page);
  // Long enough for the background queue (the map, the crowd, the expressway) to finish
  await page.waitForFunction(() => { const g = window.game; return !g.warming && g.idleShaderTasks.length === 0 && !g.idleQueueRunning && true; }, { timeout: 150000, polling: 1000 }).catch(() => {});
  await wait(1500);
  const idle = await page.evaluate(() => {
    const g = window.game;
    return {
      level: g.graphics.level,
      queueEmpty: g.idleShaderTasks.length === 0,
      expresswayNear: g.world.expressway.pendingChunks.filter((c) => Math.abs((c.z0 + c.z1) / 2 - g.player.position.z) < 1000).length,
      expresswayFar: g.world.expressway.pendingChunks.length,
      rideStreets: g.roadRideExperience.streets.size,
      flightWorld: !!g.flightExperience.world,
      cabin: !!g.flightExperience.cabin,
      terminal: g.world.interiorManager.airport.isBuilt,
    };
  });
  check('tripsondemand: on Very Low the background work finishes (map, crowd, the road near by) without building the far road, a ride, the flight or the terminal',
    idle.level === 'veryLow' && idle.queueEmpty && idle.expresswayNear === 0 && idle.expresswayFar > 20 && idle.rideStreets === 0 && !idle.flightWorld && !idle.cabin && !idle.terminal, idle);

  // A ride: its street and car are built as it starts, and it draws
  const ride = await page.evaluate(() => {
    const g = window.game;
    const r = g.roadRideExperience;
    const t0 = performance.now();
    r.startRide({ vehicleName: 'Taxi', vehicleType: 'taxi', originName: 'Broad Street', destinationName: 'Yaba', durationSeconds: 12, trafficCondition: 'Clear', weatherCondition: 'Sunny', destinationCityId: 'lagos' });
    const ms = Math.round(performance.now() - t0);
    g.render();
    return { active: r.isActive, street: r.streets.size, ms, calls: g.renderer.info.render.calls };
  });
  await advance(page, 1);
  check('tripsondemand: a ride builds its street and car when it starts, and is drawn', ride.active && ride.street === 1 && ride.calls > 5, ride);
  await page.evaluate(() => window.game.roadRideExperience.skipRide());
  await wait(1500);

  // The flight: its world, airliner and cabin built as it starts
  const flight = await page.evaluate(() => {
    const g = window.game;
    const f = g.flightExperience;
    const t0 = performance.now();
    g.world.setStreetModeVisibility(false);
    f.startFlight({ flightCode: 'NL 100', airlineName: 'Test', travelClass: 'Economy · seat 12C', tailNumber: '5N-TST', originId: 'lagos', destinationId: 'abuja', originCode: 'LOS', destinationCode: 'ABV', originName: 'Lagos MMIA', destinationName: 'Abuja NAIA', durationSeconds: 120 });
    const ms = Math.round(performance.now() - t0);
    g.render();
    return { active: f.isActive, world: !!f.world, airliner: !!f.airliner, cabin: !!f.cabin, ms, calls: g.renderer.info.render.calls };
  });
  check('tripsondemand: a flight builds its world, airliner and cabin when it starts, and is drawn', flight.active && flight.world && flight.airliner && flight.cabin && flight.calls > 5, flight);

  check('tripsondemand: no errors in the page', log.errors.length === 0, log.errors.slice(0, 4));
  await ctx.close();
}
