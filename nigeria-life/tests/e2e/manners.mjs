// How the other drivers behave. After dark, the first car at a red light stands, looks, and goes on over when nothing at
// all is coming, but never in front of a car, somebody on foot or the player, and never by day. With a trafficator on
// and the horn, the driver on that side falls back and lets the player in. And nobody swings out of their lane without
// signalling first, or so close in front of a fast car that it would have to brake hard.
//
// The traffic is stepped directly inside page.evaluate, so the game loop does not run in between.
import { open, newPlayer, closeDialogs } from './lib.mjs';

export async function run(browser, check) {
  const ctx = await newPlayer(browser);
  const { page, log } = await open(ctx, { before: 'window.__still = true;' });
  await closeDialogs(page);

  // ------------------------------------------------------------------ The light at Broad Street and Martins Street
  const light = (o) => page.evaluate((o) => {
    const g = window.game;
    const t = g.world.trafficSpawner;
    t.setHour(o.hour);
    t.abroad = 1;
    t.walkers = o.walker ? [{ x: 0, z: -62 }] : [];
    const at = g.player.mesh.position.clone().set(o.player?.[0] ?? 12, 0, o.player?.[1] ?? -20);
    t.playerWas = null;
    // Cross street green, Broad Street at red for the next twelve seconds or so
    let s = 0;
    for (; s < 90; s += 0.1) { t.signalTime = s; if (t.signalState('cross') === 'go') break; }
    const lane = t.lanes.find((l) => l.axis === 'z' && l.fixed < 0 && l.dir === 1 && l.stops.some((p) => Math.abs(p.u + 62) < 14));
    const stop = lane.stops.find((p) => Math.abs(p.u + 62) < 14);
    for (const l of t.lanes) for (const c of l.cars) { c.goes = undefined; c.stood = 0; c.committed = false; c.signs = undefined; c.dwell = 0; c.shown = true; }
    // One car at the line, the road before it clear, and on the cross street nobody (or one coming)
    const car = lane.cars[2];
    lane.kept ??= lane.cars.slice();
    lane.cars.splice(0, lane.cars.length, car);
    car.u = stop.u - car.length / 2 - 0.05;
    car.v = 0;
    for (const { lane: l } of stop.over) { l.cars.splice(1); for (const c of l.cars) { c.u = o.coming ? stop.over.find((x) => x.lane === l).u - 45 : l.uMax - 1; c.v = o.coming ? 9 : 0; c.hit = o.coming ? undefined : { along: 0, over: 0, spin: 0, side: 0, turned: 0, wait: 99 }; } }
    let went = null;
    let left = 0;
    for (let i = 0; i < 360 && t.signalState('cross') === 'go'; i++) {
      if (car.patient) car.patient = false;
      t.update(1 / 30, at);
      left = +(i / 30).toFixed(1);
      if (went === null && car.u + car.length / 2 > stop.u + 1.5) went = left;
    }
    return { went, left, beyond: +(car.u - stop.u).toFixed(1), over: stop.over.length };
  }, o);
  const night = await light({ hour: 23 });
  check('drivers: at night, with nothing coming, a car at a red light stands a moment, looks and goes on over', night.went !== null && night.went >= 1.5, night);
  const day = await light({ hour: 12 });
  check('drivers: by day it waits for green', day.went === null && day.left > 8, day);
  const coming = await light({ hour: 23, coming: true });
  check('drivers: at night it waits while a car is coming on the other street', coming.went === null || coming.went > 4, coming);
  const walker = await light({ hour: 23, walker: true });
  check('drivers: at night it waits while somebody is crossing the road there', walker.went === null, walker);
  const mine = await light({ hour: 23, player: [-6, -62] });
  check('drivers: at night it waits while the player is on the junction', mine.went === null, mine);

  check('drivers: no errors on the page', log.errors.length === 0, log.errors.slice(0, 3));
  await ctx.close();
}
