// Ikoyi, east of Lagos Island, and Banana Island over its causeway: Falomo Bridge joins it to Victoria Island;
// the gym, the EFCC and the passport office stand on the streets they are really on; its traffic goes round
// without a car vanishing or driving through another; Banana Island is an island with one way in, every house
// of it reached; what somebody built there went with it; and a car drives itself there from Broad Street.
import { open, newPlayer, closeDialogs, advance, trafficGoesRound } from './lib.mjs';

const PLACES = { 'i-fitness': 'Bourdillon Road', 'efcc-office': 'Awolowo Road', 'nis-passport': 'Alagbon Close' };

export async function run(browser, check) {
  const ctx = await newPlayer(browser);
  const { page, log } = await open(ctx);
  await closeDialogs(page);

  const land = await page.evaluate(() => {
    const g = window.game;
    const T = g.modules.THREE;
    const solids = g.solidsHere();
    const shut = [];
    const line = (points) => {
      for (let i = 1; i < points.length; i++) {
        const [a, b] = [points[i - 1], points[i]];
        const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) * 2);
        for (let k = 0; k <= n; k++) { const [x, z] = [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]; if (solids.at(x, z, 0.35)) shut.push([+x.toFixed(1), +z.toFixed(1)]); }
      }
    };
    for (const x of [250.2, 254, 257.4, 262.6, 266, 269.8]) line([[x, 130], [x, 300]]);
    for (const x of [513.7, 518.3]) line([[x, -575], [x, -850]]);
    line([[60, -59.5], [250, -60]]);
    const g0 = g.modules.groundAt;
    const name = (x, z) => { const w = g.world.getDistrictAtPosition(new T.Vector3(x, 0, z)); return `${w.name} / ${w.sub}`; };
    // Out from the middle of the island in every direction something stops you before the water
    const wet = [];
    const steps = (x0, z0, from, to) => { for (let a = from; a < to; a += 4) { const [dx, dz] = [Math.sin((a * Math.PI) / 180), -Math.cos((a * Math.PI) / 180)]; let stop = false; for (let r = 0; r < 420 && !stop; r += 0.25) stop = !!solids.at(x0 + dx * r, z0 + dz * r, 0.35); if (!stop) wet.push([Math.round(x0), a]); } };
    steps(760, -1060, 0, 360);
    return { shut: shut.slice(0, 6), wet: wet.slice(0, 6), names: [name(178, -58), name(262, 40), name(262, 220), name(500, -66), name(516, -700), name(878, -992), name(640, -430)], onBridge: g0(250.6, 220) };
  });
  check('Ikoyi: Falomo Bridge, the causeway and the way in from Martins Street are open end to end', !land.shut.length && land.onBridge > 0.2, land);
  check('Ikoyi: Banana Island has a wall or its shore wall in every direction: nobody walks off it into the lagoon', !land.wet.length, land.wet);
  check('Ikoyi: the game says where you are, by the street', land.names.join(' | ') === 'Ikoyi / Awolowo Road | Ikoyi / Alfred Rewane Road | Falomo Bridge / Five Cowries Creek | Ikoyi / Bourdillon Road | Banana Island / Banana Island Road | Banana Island / Banana Island Avenue | Ikoyi / Mekunwen Road', land.names);

  const places = await page.evaluate((want) => {
    const g = window.game;
    const solids = g.solidsHere();
    const walks = g.modules.zonesFor('lagos').filter((z) => z.kind === 'walkway');
    const at = Object.entries(want).map(([id, street]) => {
      const p = g.world.expressway.roadside.interactive.find((o) => o.id === `roadside-${id}`).interactionPoint;
      const walk = walks.find((w) => p.x > w.minX - 0.3 && p.x < w.maxX + 0.3 && p.z > w.minZ - 0.3 && p.z < w.maxZ + 0.3);
      return { id, street, walk: walk?.street ?? null, inWall: !!solids.at(p.x, p.z, 0.3) };
    });
    const ride = (name) => g.rides.destinations().find((d) => name.test(d.name))?.streetPosition ?? null;
    const houses = g.world.estate.houses.map((h) => ({ address: h.address, shut: !!solids.at(h.x, h.z, 0.3) }));
    return { at, gym: ride(/i-Fitness/), passport: ride(/Alagbon/), houses: houses.length, shut: houses.filter((h) => h.shut).map((h) => h.address), names: new Set(houses.map((h) => h.address)).size, plan: g.validateCity('lagos').slice(0, 5).map((v) => `${v.rule}: ${v.what}`) };
  }, PLACES);
  check('Ikoyi: the gym, the EFCC and the passport office stand on the streets they are really on, their doors on the pavement, and rides go to them',
    places.at.every((p) => p.walk === p.street && !p.inWall) && Math.abs(places.gym?.x - 449) < 1 && Math.abs(places.passport?.z + 206.6) < 1, places);
  check('Ikoyi: Banana Island has more than sixty houses, each with its own address and a clear gate, and the plan of the city finds nothing on a road', places.houses > 60 && places.names === places.houses && !places.shut.length && !places.plan.length, places);

  const flow = await trafficGoesRound(page, { x: 480, z: -200 }, { x: 480, z: -300, r: 420 });
  check('Ikoyi: its traffic goes round for two and a half minutes: every car still there, none jumping or driving into another, and it is moving',
    flow.lanes === 26 && flow.before > 80 && flow.after === flow.before && flow.jump < 8.5 && flow.turned > 0 && flow.through === 0 && flow.overlaps === 0 && flow.each > 250, flow);

  // ------------------------------------------------------------------ The homes let and sold here
  const homes = await page.evaluate(() => {
    const g = window.game;
    const solids = g.solidsHere();
    const want = { prop_vi_luxury_apt: 'Victoria Island', prop_vi_office_suite: 'Victoria Island', prop_eko_penthouse: 'Eko Atlantic', prop_eko_corp_hq: 'Eko Atlantic', prop_ikoyi_mansion: 'Ikoyi', prop_banana_island_villa: 'Banana Island', prop_villa_estate: 'Lagos Island', prop_palm_view: 'Lagos Island' };
    return g.hud.backend.getData().properties.filter((p) => want[p.id]).map((p) => ({ id: p.id, want: want[p.id], at: g.world.getDistrictAtPosition(new g.modules.THREE.Vector3(p.streetPosition.x, 0, p.streetPosition.z)).name, inWall: !!solids.at(p.streetPosition.x, p.streetPosition.z, 0.4) }));
  });
  check('Ikoyi: a home in Victoria Island, Eko Atlantic, Ikoyi, Banana Island or on Lagos Island lets out onto open ground in its own part of Lagos (they all let out by Broad Street)',
    homes.length === 8 && homes.every((h) => h.at === h.want && !h.inWall), homes);

  // ------------------------------------------------------------------ Driving there
  const trip0 = await page.evaluate(() => {
    const g = window.game;
    const T = g.modules.THREE;
    const veh = g.world.vehicles.drivableVehicles.find((v) => v.type === 'sedan');
    g.player.stopMoving();
    g.player.mesh.position.copy(veh.mesh.position);
    g.enterVehicle(veh);
    veh.fuel = 100;
    veh.mesh.position.set(140, 0, -60.1);
    veh.mesh.rotation.y = Math.PI / 2;
    const way = g.driveTo('Banana Island', new T.Vector3(518.3, 0, -700));
    if (way) g.toggleAuto();
    window.__trip = () => { const p = veh.mesh.position; return { way, on: !!veh.constructor.auto, x: +p.x.toFixed(1), z: +p.z.toFixed(1), off: +Math.hypot(p.x - 518.3, p.z + 700).toFixed(1), why: veh.constructor.auto?.why }; };
    return window.__trip();
  });
  let trip = trip0;
  for (let t = 0; t < 260 && trip.on; t += 4) {
    await advance(page, 4);
    trip = await page.evaluate(() => window.__trip());
    if (process.env.TRACE) console.log(t, JSON.stringify(trip));
  }
  check('Ikoyi: a car drives itself from the end of Martins Street up Awolowo and Rewane Roads, along the lagoon and over the causeway', trip0.on && !trip.on && trip.off < 30, { trip0, trip });
  check('Ikoyi: no errors', log.errors.length === 0, log.errors.slice(0, 3));
  await ctx.close();
}
