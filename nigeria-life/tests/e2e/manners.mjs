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

  // ------------------------------------------------------------------ The trafficator and the horn; and nobody cutting in
  const bridge = await page.evaluate(() => {
    const g = window.game;
    g.update = () => {};
    const t = g.world.trafficSpawner;
    t.setHour(12);
    t.walkers = [];
    const v = g.world.vehicles.drivableVehicles.find((x) => x.type === 'sports_car');
    g.player.mesh.position.copy(v.mesh.position);
    g.enterVehicle(v);
    const [mine, next] = [-1.8, -5].map((x) => t.lanes.find((l) => l.axis === 'z' && l.dir === 1 && Math.abs(l.fixed - x) < 0.6 && l.uMin < -4000));
    const put = (u) => { v.mesh.position.set(mine.fixed, 0, u); v.mesh.rotation.y = 0; };
    let [asked, room] = [0, 0];
    for (let k = 0; k < 16; k++) {
      let u = -4600 + k * 180;
      t.playerWas = t.letting = null;
      for (let i = 0; i < 20; i++) { put((u += 14 / 30)); t.update(1 / 30, v.mesh.position); }
      const c = next.cars.find((x) => x.u < u - 3);
      const before = next.cars[next.cars.indexOf(c) - 1];
      if (!c || (before && before.u < u + 8)) continue;
      c.u = Math.max(c.u, u - 4 - c.length / 2);
      c.v = 14;
      v.signal = 0;
      v.putSignal(1);
      v.honk();
      asked += 1;
      let open = false;
      for (let i = 0; i < 240; i++) {
        put((u += 14 / 30));
        // (a few say no the first time: the horn again)
        if (i === 60 && !t.letting && !open) v.honk();
        t.update(1 / 30, v.mesh.position);
        open ||= u - c.u - c.length / 2 - 2.3 > 4.5;
      }
      if (open) room += 1;
    }
    v.signal = 0;
    // At full speed down the bridge: who moves into the player's lane in front of them, how hard they would have to brake, and whether it was signalled
    let [moved, hard, unsaid] = [0, 0, 0];
    for (const lane of [mine, next]) {
      const signed = new Map();
      const over = new Set();
      t.playerWas = null;
      for (let u = -5200, i = 0; u < -700; i++) {
        v.mesh.position.set(lane.fixed, 0, (u += 58 / 30));
        for (const l of t.lanes) for (const c of l.cars) if (c.signs && !signed.has(c)) signed.set(c, i);
        t.update(1 / 30, v.mesh.position);
        for (const { car: c } of t.leaving) {
          if (over.has(c)) continue;
          over.add(c);
          // (those the player could see, and not the ones already on their way over when this began)
          if (i < 60 || Math.abs(c.u - u) > 400) continue;
          moved += 1;
          if (!(i - (signed.get(c) ?? i) > 30)) unsaid += 1;
          const gap = c.u - u - 2.3 - c.length / 2;
          if (lane.cars.includes(c) && gap > 0 && (58 - c.v) ** 2 / (2 * gap) > 4.5) hard += 1;
        }
        for (const c of over) if (!c.off) { over.delete(c); signed.delete(c); }
      }
    }
    return { asked, room, moved, hard, unsaid };
  });
  check('drivers: with a trafficator on and the horn, the driver on that side falls back and makes room', bridge.asked >= 8 && bridge.room >= bridge.asked * 0.75, bridge);
  check('drivers: whoever changes lane signals for a second first, and nobody moves over in front of a car at full speed', bridge.moved > 10 && bridge.unsaid === 0 && bridge.hard === 0, bridge);

  check('drivers: no errors on the page', log.errors.length === 0, log.errors.slice(0, 3));
  await ctx.close();
}
