// The west of Lagos: Eko Bridge from the end of Martins Street over the harbour to Ijora, Apapa with its port
// and fuel depot south of it, and Funsho Williams Avenue north to Surulere, coming out on Ikorodu Road at Jibowu.
// Its road is open from end to end, its traffic and people are about the player, only what is near is there at
// all, and what is put away is let go.
import { open, newPlayer, closeDialogs } from './lib.mjs';

export async function run(browser, check) {
  const ctx = await newPlayer(browser);
  const { page, log } = await open(ctx);
  await closeDialogs(page);
  await page.waitForFunction('!!window.game.world.expressway.real', { timeout: 120_000 }).catch(() => {});

  const go = (x, z, seconds = 1.5) => page.evaluate(async ([x, z, seconds]) => {
    const g = window.game;
    g.player.stopMoving?.();
    g.player.mesh.position.set(x, 0.3, z);
    for (let i = 0; i < seconds * 30; i++) { g.advance(1 / 30); if (i % 6 === 0) await new Promise((r) => setTimeout(r, 4)); }
  }, [x, z, seconds]);

  // ------------------------------------------------------------------ The bridge
  await go(-300, -52.6);
  const bridge = await page.evaluate(() => {
    const g = window.game;
    const solids = g.solidsHere();
    const T = g.modules.THREE;
    const shut = [];
    for (let x = -612; x < -20; x += 0.5) for (const z of [-67.6, -64.2, -59.8, -56.4]) if (x < -118 || Math.abs(z + 62) < 3.4) if (solids.at(x, z, 0.35)) shut.push([x, z]);
    for (let x = -450; x < -160; x += 0.5) for (const z of [-71.3, -52.7]) if (solids.at(x, z, 0.3)) shut.push([x, z]);
    const wet = [[-300, -90], [-300, 100], [-300, -900]].map(([x, z]) => g.modules.onWater?.(x, z));
    const name = (x, z) => g.world.getDistrictAtPosition(new T.Vector3(x, 0, z));
    return { shut: shut.slice(0, 6), top: g.modules.groundAt(-300, -52.7), wet, dry: g.modules.onWater?.(-300, -62), names: [name(-300, -62), name(-560, -62), name(-100, -62)].map((n) => n.name) };
  });
  check('Eko Bridge: open from Martins Street over the harbour to Ijora, on the road and both pavements, water either side of it, and the game says so',
    !bridge.shut.length && bridge.top > 0.2 && bridge.names[0] === 'Eko Bridge' && bridge.names[1] === 'Ijora' && bridge.names[2] === 'Lagos Island' && bridge.wet.every((w) => w !== false) && bridge.dry !== true, bridge);

  // ------------------------------------------------------------------ Up the avenue
  const seen = [];
  for (const z of [200, 20, -150, -500, -1050, -1700, -2350, -2900, -3400, -3700]) {
    await go(-620 + 11.4, z);
    seen.push(await page.evaluate((z) => {
      const g = window.game;
      const w = g.world;
      const solids = g.solidsHere();
      const p = g.player.mesh.position;
      const shut = [];
      for (let u = Math.max(-3714, z - 200); u < Math.min(250, z + 200); u += 0.5) for (const off of [2.7, 6.4, 11.4]) for (const d of [-1, 1]) if (solids.at(-620 + d * off, u, 0.3)) shut.push([-620 + d * off, u]);
      const cars = w.trafficSpawner.lanes.filter((l) => l.roves && l.axis === 'z').reduce((n, l) => n + l.cars.length, 0);
      const people = w.cityPopulation.roamers.filter((a) => !a.roam.none && Math.hypot(a.x - p.x, a.z - p.z) < 130);
      return { z, at: w.getDistrictAtPosition(p).name, lengths: w.west.lengths.length, solids: solids.count, shut: shut.slice(0, 4), cars, people: people.length, inWalls: people.filter((a) => solids.at(a.x, a.z, 0.1)).length, y: +p.y.toFixed(2) };
    }, z));
  }
  check('Funsho Williams Avenue: from Apapa to Surulere the road and its pavements are open, the traffic and the people are about the player, and no more of it is there than is near',
    seen.every((s) => !s.shut.length && s.lengths >= 2 && s.lengths <= 7 && s.cars > 10 && s.cars < 120 && s.inWalls === 0) && seen.filter((s) => s.people > 6).length >= 7, seen);
  check('Funsho Williams Avenue: Apapa, Ijora, Iganmu, Costain, Iponri and Surulere, in that order', ['Apapa', 'Ijora', 'Iganmu', 'Costain', 'Iponri', 'Surulere'].every((n, i, all) => { const k = seen.findIndex((s) => s.at === n); return k >= 0 && (i === 0 || k > seen.findIndex((s) => s.at === all[i - 1])); }), seen.map((s) => s.at));

  // On to Ikorodu Road: the street from its corner to the long road
  const on = await page.evaluate(() => {
    const solids = window.game.solidsHere();
    const shut = [];
    for (let x = -612; x < -20; x += 0.5) for (const z of [-3722.2, -3717.8]) if (solids.at(x, z, 0.35)) shut.push([x, z]);
    return shut.slice(0, 6);
  });
  check('Funsho Williams Avenue comes out on Ikorodu Road: nothing stands across it', !on.length, on);

  // ------------------------------------------------------------------ Apapa: the port and the depot
  await go(-494, 130.5);
  const apapa = await page.evaluate(() => {
    const g = window.game;
    const T = g.modules.THREE;
    const solids = g.solidsHere();
    const ride = (name) => { const p = g.rides.destinations().find((d) => name.test(d.name))?.streetPosition; return p && { x: Math.round(p.x), z: Math.round(p.z), inWall: !!solids.at(p.x, p.z, 0.3), at: g.world.getDistrictAtPosition(new T.Vector3(p.x, 0, p.z)).name }; };
    const port = g.world.landmarks.port;
    const way = g.wayOn(-494, 130.5, port.interactive[1].interactionPoint.x, port.interactive[1].interactionPoint.z);
    return { port: ride(/^Apapa Port/), depot: ride(/Fuel Depot/), foreman: port.interactive.map((o) => [Math.round(o.interactionPoint.x), Math.round(o.interactionPoint.z), !!solids.at(o.interactionPoint.x, o.interactionPoint.z, 0.3)]), reaches: way?.reaches ?? null, metres: way && Math.round(way.metres) };
  });
  check('Apapa: rides go to the port on Creek Road and to the fuel depot on Burma Road, and the loading bay is reached on foot through the gate',
    apapa.port && apapa.depot && !apapa.port.inWall && !apapa.depot.inWall && apapa.port.at === 'Apapa' && apapa.depot.at === 'Apapa' && apapa.foreman.every((f) => !f[2]) && apapa.reaches === true, apapa);

  // ------------------------------------------------------------------ Down it at speed, and nothing left behind
  await page.evaluate(() => {
    const g = window.game;
    const veh = g.world.vehicles.drivableVehicles.find((v) => v.type === 'sedan');
    veh.constructor.ignoreBodies = true;
    g.checkpointPassAt = Date.now() + 3_600_000;
    veh.mesh.position.copy(g.player.mesh.position);
    g.enterVehicle(veh);
    veh.fuel = 100;
    veh.mesh.position.set(-620 + 6.4, 0, 180);
    veh.mesh.rotation.y = Math.PI;
    veh.velocityDirection.set(0, -1);
    const it = { z: 180, stopped: 0, bare: 0 };
    window.__up = (frames) => {
      for (let i = 0; i < frames && veh.mesh.position.z > -3_640; i++) {
        veh.currentSpeed = 55;
        veh.mesh.rotation.y = Math.PI;
        veh.mesh.position.x = -613.6;
        const from = veh.mesh.position.z;
        g.advance(1 / 30);
        if (from - veh.mesh.position.z < 0.4) it.stopped++;
        if (!g.world.west.lengths.some((l) => veh.mesh.position.z - 200 > -3857 + l.i * 275) && veh.mesh.position.z > -3600) it.bare++;
      }
      return Object.assign(it, { z: Math.round(veh.mesh.position.z) });
    };
  });
  let trip = { z: 999 };
  for (let k = 0; k < 60 && trip.z > -3_630; k++) trip = await page.evaluate(() => window.__up(60));
  check('Funsho Williams Avenue: at 200 km/h from Apapa to Surulere the road is always there ahead', trip.z <= -3_630 && trip.stopped < 30 && trip.bare === 0, trip);
  await page.evaluate(() => {
    const g = window.game;
    g.exitVehicle();
    window.__held = new Map();
    g.world.west.group.traverse((o) => {
      if (!o.geometry || o.isInstancedMesh || window.__held.has(o.geometry)) return;
      window.__held.set(o.geometry, false);
      o.geometry.addEventListener('dispose', () => window.__held.set(o.geometry, true));
    });
  });
  await go(300, 330);
  await page.waitForFunction(() => { const used = new Set(); window.game.scene.traverse((o) => { if (o.geometry) used.add(o.geometry); }); return [...window.__held].every(([g, gone]) => gone || used.has(g)); }, { timeout: 60_000, polling: 500 }).catch(() => {});
  const away = await page.evaluate(() => {
    const used = new Set();
    window.game.scene.traverse((o) => { if (o.geometry) used.add(o.geometry); });
    const held = [...window.__held];
    return { lengths: window.game.world.west.lengths.length, shapes: held.length, left: held.filter(([g, gone]) => !gone && !used.has(g)).length };
  });
  check('the west: gone to Victoria Island, all of it is put away, and what it held of the graphics memory', away.lengths === 0 && away.shapes > 20 && away.left === 0, away);
  // The guide's ride goes to the one it is for, a walk too far is refused with a word, and the west ends at a wall
  await go(-494, 130);
  await page.evaluate(() => window.game.firstStepsHost().walkTo('suya-master'));
  const suya = await page.evaluate(async () => {
    const g = window.game;
    const p = g.player.mesh.position;
    for (let i = 0; i < 40 * 30 && Math.abs(p.x) > 60; i++) { g.advance(1 / 30); if (i % 10 === 0) await new Promise((r) => setTimeout(r, 4)); }
    return Math.abs(p.x) < 60 ? [Math.round(p.x), Math.round(p.z)] : null;
  });
  check('from the port, the guide to the suya man takes the player back to Broad Street', !!suya, suya);
  // (the ride goes on to the kerb: whoever is on it cannot be put down somewhere else until it is over)
  await page.evaluate(async () => { const g = window.game; for (let i = 0; i < 40 * 30 && (g.roadRideExperience.isActive || g.rides.ride); i++) { g.advance(1 / 30); if (i % 10 === 0) await new Promise((r) => setTimeout(r, 4)); } });
  await go(10, 0);
  const far = await page.evaluate(() => { const g = window.game; g.hud.onWalkTo({ x: -491, z: 130 }); g.advance(0.1); return { moving: g.player.isMoving, said: document.body.textContent.includes('too far to walk') }; });
  check('a walk from the island to Apapa is refused, and the player told why', !far.moving && far.said, far);
  await go(-608, -3800);
  const end = await page.evaluate(() => {
    const g = window.game;
    const wall = g.world.west.lengths.flatMap((l) => l.obstructions).filter((o) => o.owner === 'Wall' && o.minZ > -3858 && o.maxZ < -3855);
    return { from: Math.min(...wall.map((o) => o.minX)), to: Math.max(...wall.map((o) => o.maxX)) };
  });
  check('the west ends in the north at a wall from side to side', end.from <= -980 && end.to >= -150, end);
  check('the west: no errors', log.errors.length === 0, log.errors.slice(0, 3));
  await ctx.close();
}
