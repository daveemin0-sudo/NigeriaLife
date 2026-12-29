// The road to Epe: the toll gate at Victoria Island's end, the bridge from Ikoyi, and 27 km of road to the
// refinery, of which only what is near the player is there at all. The places along it stand in their real
// order, their doors on the pavement; its traffic and its people are always about the player and never too
// many; nothing is left behind of what has been put away; the toll is paid; and a car drives itself.
import { open, newPlayer, closeDialogs, advance } from './lib.mjs';

/** West to east, as on the map of Lagos */
const ORDER = ['shopwell-mall', 'lekki-phase-1', 'station-lekki', 'lagoon-beach', 'chevron-hq', 'lekki-conservation', 'station-chevron', 'chrisland-school', 'station-ajah', 'greensprings-school', 'station-awoyaya', 'station-eleko', 'station-free-zone', 'dangote-refinery'];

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

  const places = await page.evaluate((order) => {
    const g = window.game;
    const walks = g.modules.zonesFor('lagos').filter((z) => z.kind === 'walkway');
    const at = order.map((id) => {
      const p = g.world.expressway.roadside.interactive.find((o) => o.id === `roadside-${id}`)?.interactionPoint;
      const walk = p && walks.find((w) => p.x > w.minX - 0.3 && p.x < w.maxX + 0.3 && p.z > w.minZ - 0.3 && p.z < w.maxZ + 0.3);
      return { id, x: p && Math.round(p.x), z: p && Math.round(p.z), on: walk?.street ?? null };
    });
    const ride = (name) => { const p = g.rides.destinations().find((d) => name.test(d.name))?.streetPosition; return p && [Math.round(p.x), Math.round(p.z)]; };
    return { at, rides: { beach: ride(/Elegushi/), refinery: ride(/Dangote/), gallery: ride(/Nike Art/) } };
  }, ORDER);
  check('Lekki: from the toll gate to the refinery the places stand in their real order, their doors on the pavement (the beach at the end of its road), and rides go to them',
    places.at.every((p, i) => p.x && (i === 0 || p.x > places.at[i - 1].x - 20) && (p.on === 'Lekki-Epe Expressway' || p.id === 'lagoon-beach')) && places.rides.beach?.[1] > 600 && places.rides.refinery?.[0] > 28_000 && places.rides.gallery?.[1] === 420, places);

  // ------------------------------------------------------------------ Every length of it
  const spots = [1200, 1352, 1620, 2700, 3950, 4772, 6950, 8480, 10_560, 13_160, 14_660, 17_000, 18_300, 20_500, 25_700, 28_400];
  const seen = [];
  for (const x of spots) {
    await go(x, 316 + 12.6);
    seen.push(await page.evaluate((x) => {
      const g = window.game;
      const w = g.world;
      const solids = g.solidsHere();
      const p = g.player.mesh.position;
      const s = w.trafficSpawner;
      const shut = [];
      // The lanes and the pavements either side of here, 200 m each way
      const half = x < 1352 ? 9 : 11;
      for (let u = Math.max(1062, x - 200); u < Math.min(28_550, x + 200); u += 0.5) for (const off of [2.7, 6.4, half + 1.9]) for (const d of [-1, 1]) if (Math.abs(u - 1352) > 8 && solids.at(u, 316 + d * off, 0.3)) shut.push([u, 316 + d * off]);
      const cars = s.lanes.filter((l) => l.roves).reduce((n, l) => n + l.cars.length, 0);
      const people = w.cityPopulation.roamers.filter((a) => !a.roam.none && Math.hypot(a.x - p.x, a.z - p.z) < 130);
      return { x, at: w.getDistrictAtPosition(p).name, lengths: w.lekki.lengths.length, solids: solids.count, shut: shut.slice(0, 4), cars, people: people.length, inWalls: people.filter((a) => solids.at(a.x, a.z, 0.1)).length, y: +p.y.toFixed(2) };
    }, x));
  }
  check('Lekki: wherever the player is on it the road and its pavements are open, the traffic and the people are about them, and no more of it is there than is near',
    seen.every((s) => !s.shut.length && s.lengths >= 2 && s.lengths <= 7 && s.cars > 14 && s.cars < 120 && s.inWalls === 0) && seen.filter((s) => s.people > 6).length >= 8, seen);
  check('Lekki: the game says where you are, place by place', ['Lekki Toll Gate', 'Lekki Phase 1', 'Ikate Elegushi', 'Chevron', 'Ajah', 'Sangotedo', 'Awoyaya', 'Lakowe', 'Eleko', 'Lekki Free Zone', 'Dangote Refinery'].every((n) => seen.some((s) => s.at === n)), seen.map((s) => s.at));

  // ------------------------------------------------------------------ The homes and land let and sold along it
  const homes = [];
  for (const [id, want] of [['prop_lekki_duplex', 'Lekki Phase 1'], ['prop_lekki_boutique', 'Ikate Elegushi'], ['prop_ajah_duplex', 'Ajah'], ['prop_ajah_land', 'Sangotedo']]) {
    const [x, z] = await page.evaluate((id) => { const p = window.game.hud.backend.getData().properties.find((p) => p.id === id).streetPosition; return [p.x, p.z]; }, id);
    await go(x, z);
    homes.push(await page.evaluate(({ id, want, x, z }) => {
      const g = window.game;
      return { id, want, x, z, at: g.world.getDistrictAtPosition(new g.modules.THREE.Vector3(x, 0, z)).name, inWall: !!g.solidsHere().at(x, z, 0.4), onLand: !!g.world.lekki.lengths.length };
    }, { id, want, x, z }));
  }
  check('Lekki: a home, a shop or land there lets out onto open ground on its own street', homes.every((h) => h.at === h.want && !h.inWall && h.onLand), homes);

  // ------------------------------------------------------------------ And nothing left behind
  // (what the renderer counts in all goes up and down with the city's other parts: so each shape the road was made of is followed)
  await page.evaluate(() => {
    window.__held = new Map();
    window.__hold = () => window.game.world.lekki.group.traverse((o) => {
      // (what is drawn many times over, a palm or a house's window, is one shape kept for the whole city)
      if (!o.geometry || o.isInstancedMesh || window.__held.has(o.geometry)) return;
      window.__held.set(o.geometry, false);
      o.geometry.addEventListener('dispose', () => window.__held.set(o.geometry, true));
    });
  });
  await go(300, 330);
  const before = await page.evaluate(() => window.game.solidsHere().count);
  for (const x of [16_000, 9_000]) { await go(x, 328.6); await page.evaluate(() => window.__hold()); }
  await go(300, 330);
  // (a length that was still being dressed as the player left is put away when that is done)
  await page.waitForFunction(() => { const used = new Set(); window.game.scene.traverse((o) => { if (o.geometry) used.add(o.geometry); }); return [...window.__held].every(([g, gone]) => gone || used.has(g)); }, { timeout: 60_000, polling: 500 }).catch(() => {});
  const away = await page.evaluate(() => {
    const used = new Set();
    window.game.scene.traverse((o) => { if (o.geometry) used.add(o.geometry); });
    const held = [...window.__held];
    return { lengths: window.game.world.lekki.lengths.length, solids: window.game.solidsHere().count, shapes: held.length, left: held.filter(([g, gone]) => !gone && !used.has(g)).length };
  });
  check('Lekki: gone back to Victoria Island, all of it is put away: its walls, and what it held of the graphics memory', away.lengths === 0 && away.solids === before && away.shapes > 20 && away.left === 0, { before, away });

  // ------------------------------------------------------------------ Over the bridge from Ikoyi, and through the toll
  const bridge = await page.evaluate(() => {
    const g = window.game;
    const solids = g.solidsHere();
    const T = g.modules.THREE;
    const shut = [];
    for (let x = 800; x < 1700; x += 0.5) for (const z of [-71.3, -67.4, -64.4, -59.6, -56.6, -52.7]) if (solids.at(x, z, 0.35)) shut.push([x, z]);
    return { shut: shut.slice(0, 5), top: g.modules.groundAt(1200, -52.7), name: g.world.getDistrictAtPosition(new T.Vector3(1200, 0, -62)).name };
  });
  check('Lekki: the link bridge from Bourdillon Road to Admiralty Way is open end to end', !bridge.shut.length && bridge.top > 0.2 && bridge.name === 'Lekki-Ikoyi Link Bridge', bridge);

  // Down the fast lane at 200 km/h for 6 km, the lengths coming up in time
  await page.evaluate(() => {
    const g = window.game;
    const veh = g.world.vehicles.drivableVehicles.find((v) => v.type === 'sedan');
    veh.constructor.ignoreBodies = true;
    g.checkpointPassAt = Date.now() + 3_600_000;
    g.player.stopMoving();
    g.player.mesh.position.copy(veh.mesh.position);
    g.enterVehicle(veh);
    veh.fuel = 100;
    veh.mesh.position.set(1250, 0, 322.4);
    veh.mesh.rotation.y = Math.PI / 2;
    const cash = () => g.hud.backend.getData().walletCash + (g.hud.backend.getData().bankBalance ?? 0);
    const before = cash();
    const it = { x: 1250, stopped: 0, bare: 0, paid: 0 };
    window.__down = (frames) => {
      for (let i = 0; i < frames && veh.mesh.position.x < 7_300; i++) {
        veh.currentSpeed = 55;
        veh.mesh.rotation.y = Math.PI / 2;
        // (the empty lane begins past the toll gate)
        veh.mesh.position.z = veh.mesh.position.x < 1_420 ? 322.4 : 325.6;
        const from = veh.mesh.position.x;
        g.advance(1 / 30);
        if (veh.mesh.position.x - from < 0.4) it.stopped++;
        if (!g.world.lekki.lengths.some((l) => veh.mesh.position.x + 200 < 1060 + (l.i + 1) * 275)) it.bare++;
      }
      return Object.assign(it, { x: Math.round(veh.mesh.position.x), paid: before - cash() });
    };
  });
  let trip = { x: 0 };
  for (let k = 0; k < 90 && trip.x < 7_290; k++) trip = await page.evaluate(() => window.__down(60));
  check('Lekki: at 200 km/h down the empty lane the road is always there ahead, and the toll is paid once', trip.x >= 7_290 && trip.stopped < 30 && trip.bare === 0 && trip.paid === 400, trip);
  check('Lekki: no errors', log.errors.length === 0, log.errors.slice(0, 3));
  await ctx.close();
}
