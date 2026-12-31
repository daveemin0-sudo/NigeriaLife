// Lagos laid out afresh (the expressway now runs north off Broad Street): a save made anywhere in the
// old Lagos opens at the same place in the new one (for a place that has gone to Victoria Island or Lekki, there), facing the same way along the road, and the save as
// it was is kept. The road, the maps and the south end of Broad Street agree with each other.
import { open, reload, newPlayer, closeDialogs, advance } from './lib.mjs';

const SAVE_KEY = 'nigeria_life_account_data_v1';
const REGISTRY_KEY = 'nigeria_life_world_registry_v1';

/** Where somebody stood in the old Lagos (z grew up the road), and where that is now */
const STOOD = [
  { area: 'Broad Street', x: 10, z: 20, yaw: 1, to: { x: 10, z: 20, yaw: 1 } },
  { area: 'the toll', x: 13, z: 700, yaw: 0, to: { x: 13, z: -700, yaw: Math.PI } },
  { area: '1004 Estate, now on Ozumba Mbadiwe', x: -13.5, z: 976, yaw: -Math.PI / 2, to: { x: 360, z: 327.5, yaw: 0 } },
  { area: 'Third Mainland Bridge', x: 13, z: 1900, yaw: Math.PI, to: { x: 13, z: -1900, yaw: 0 } },
  { area: 'the airfield', x: 40, z: 2810, yaw: 0, to: { x: 40, z: -5235, yaw: 0 } },
  { area: 'Lekki Phase 1, now down the road to Epe', x: -13.5, z: 2950, yaw: 0, to: { x: 2710, z: 302.5, yaw: Math.PI / 2 } },
  { area: 'Computer Village', x: 13.5, z: 4320, yaw: Math.PI / 2, to: { x: 13.5, z: -5905, yaw: Math.PI / 2 } },
  { area: 'the airport', x: -14, z: 6320, yaw: 0, to: { x: -14, z: -5143, yaw: Math.PI } },
  { area: 'the Ikeja end', x: 13, z: 6790, yaw: 0, to: { x: 13, z: -6790, yaw: Math.PI } },
];
const turn = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

export async function run(browser, check) {
  const base = { id: 'usr_eko_001', username: 'Ada', walletCash: 4321, schemaVersion: 5, originDestiny: 'tech_bro', destinyTitle: 'Yaba Tech Bro' };
  const landed = [];
  let kept = null;
  for (const s of STOOD) {
    const text = JSON.stringify({ ...base, worldState: { cityId: 'lagos', x: s.x, z: s.z, rotationY: s.yaw, savedAt: Date.now() } });
    const ctx = await newPlayer(browser);
    const { page, log } = await open(ctx, { settle: 600, before: `if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem('${SAVE_KEY}', ${JSON.stringify(text)}); }` });
    const at = await page.evaluate((key) => {
      const g = window.game;
      const p = g.player.mesh;
      return { x: +p.position.x.toFixed(2), z: +p.position.z.toFixed(2), yaw: +p.rotation.y.toFixed(3), inside: g.solidsHere().at(p.position.x, p.position.z, 0.3), cash: g.hud.backend.getData().walletCash, version: g.hud.backend.getData().schemaVersion, old: localStorage.getItem(`${key}__backup_old_lagos`) };
    }, SAVE_KEY);
    landed.push({ area: s.area, at, to: s.to, ok: Math.hypot(at.x - s.to.x, at.z - s.to.z) < 1 && turn(at.yaw, s.to.yaw) < 0.05 && !at.inside && at.cash === 4321 && at.version === 11 && at.old === text && !log.errors.length, errors: log.errors.slice(0, 2) });
    // The last of them: closed and opened again, it is moved once only
    if (s === STOOD[STOOD.length - 1]) {
      await advance(page, 1);
      await page.evaluate(() => { window.game.saveWorldState(); window.game.hud.backend.saveData(); });
      await reload(page);
      kept = await page.evaluate((key) => { const p = window.game.player.mesh.position; return { x: +p.x.toFixed(1), z: +p.z.toFixed(1), old: localStorage.getItem(`${key}__backup_old_lagos`) }; }, SAVE_KEY);
      kept.sameOld = kept.old === text;
      delete kept.old;
    }
    await ctx.close();
  }
  for (const l of landed) l.at.old = l.at.old ? 'kept' : null;
  check('new Lagos: a save made in any part of the old Lagos opens at the same place in the new one, facing the same way, out of the walls, with its money and the old save kept',
    landed.every((l) => l.ok), landed.filter((l) => !l.ok));
  check('new Lagos: opened a second time, the player is where they were left (the move is made once) and the old copy is still the old one',
    Math.abs(kept.x - 13) < 1.5 && Math.abs(kept.z + 6790) < 1.5 && kept.sameOld, kept);

  // ------------------------------------------------------------------ What else is kept as a spot on the ground
  const car = (id, parkedAt) => ({ id, ownerId: 'usr_eko_001', parkedAt });
  const registry = { vehicles: { a: car('a', { x: 16, z: 490, yaw: 0 }), b: car('b', { x: 14, z: 10, yaw: 2 }), c: car('c', { x: 50, z: 300, yaw: 1, city: 'abuja' }), d: car('d', { x: 16, z: -500, yaw: 0, map: 2 }), e: car('e', { x: 92, z: -30, yaw: 1, map: 3 }), f: car('f', { x: 520, z: -700, yaw: 1, map: 4 }) }, buildings: { 'lag-banana-w1': { plotId: 'lag-banana-w1', typeId: 'duplex', x: 92, z: -36, turns: 3, builderId: 'usr_eko_001', cost: 1, hoursNeeded: 1, startedAt: 1 } } };
  const save = { ...base, businesses: [{ id: 'reg_mine', name: 'Ada Stores', owned: true, cityId: 'lagos', streetPosition: { x: -18, y: 0, z: 500 } }, { id: 'reg_ikoyi', name: 'Ada Ikoyi', owned: true, cityId: 'lagos', districtId: 'Ikoyi', streetPosition: { x: 72, y: 0, z: 8 } }] };
  const ctx = await newPlayer(browser);
  const { page, log } = await open(ctx, { before: `if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem('${SAVE_KEY}', ${JSON.stringify(JSON.stringify(save))}); localStorage.setItem('${REGISTRY_KEY}', ${JSON.stringify(JSON.stringify(registry))}); }` });
  await closeDialogs(page);
  const rest = await page.evaluate((key) => {
    const reg = window.game.registry.peek().vehicles;
    const biz = window.game.hud.backend.getData().businesses.find((b) => b.id === 'reg_mine');
    const house = window.game.registry.peek().buildings['lag-banana-w1'];
    const plot = window.game.land.plot('lag-banana-w1').rect;
    const ikoyi = window.game.hud.backend.getData().businesses.find((b) => b.id === 'reg_ikoyi')?.streetPosition;
    return { house: house && [house.x, house.z], onPlot: house && house.x > plot.minX && house.x < plot.maxX && house.z > plot.minZ && house.z < plot.maxZ, ikoyi, cars: Object.fromEntries(Object.entries(reg).map(([id, v]) => [id, v.parkedAt ?? null])), shop: biz?.streetPosition ?? null, old: localStorage.getItem(`${key}__backup_old_lagos`) };
  }, REGISTRY_KEY);
  check('new Lagos: a parked car and a registered shop go with the road; a car on the island, one in Abuja and one parked since the move stay put; the old registry is kept',
    Math.abs(rest.cars.a?.z + 490) < 0.1 && Math.abs(rest.cars.b?.z - 10) < 0.1 && rest.cars.c?.z === 300 && rest.cars.d?.z === -500
      && Math.abs(rest.shop?.z + 500) < 0.1 && rest.shop.x === -18 && rest.old === JSON.stringify(registry) && !log.errors.length, { ...rest, errors: log.errors.slice(0, 2) });

  check('new Lagos: a house built on Banana Island Road and a car parked by it went with the land to the real Banana Island, and a shop registered in Ikoyi stands in Ikoyi',
    rest.house?.join() === '496,-832' && rest.onPlot && rest.cars.e?.x === 496 && rest.cars.e.z === -826 && rest.cars.f?.x === 520 && rest.cars.f.z === -700 && rest.ikoyi?.x === 306.5 && rest.ikoyi.z === -78, rest);

  // ------------------------------------------------------------------ One compass
  const lie = await page.evaluate(() => {
    const g = window.game;
    const at = (id) => g.rides.destinations().find((d) => d.id === id || new RegExp(id, 'i').test(d.name))?.streetPosition ?? null;
    const lanes = g.world.trafficSpawner.lanes.filter((l) => l.axis === 'z' && Math.abs(l.fixed) < 20 && Math.min(l.uMin, -l.uMax) < -1000);
    return { airport: at('murtala|mmia|airport'), north: lanes.filter((l) => l.dir === -1).every((l) => l.fixed > 0), south: lanes.filter((l) => l.dir === 1).every((l) => l.fixed < 0), lanes: lanes.length };
  });
  check('new Lagos: the road runs north (the airport up at the -z end), and traffic keeps right on it',
    !!lie.airport && lie.airport.z < -4900 && lie.lanes > 0 && lie.north && lie.south, lie);

  // ------------------------------------------------------------------ Saved since the road was turned, before Victoria Island was built
  const since = await page.evaluate(async () => {
    const { carryLagosSpot, parseSavedAccount } = window.game.modules.saves ?? {};
    if (!carryLagosSpot) return null;
    const saved = JSON.parse(localStorage.getItem('nigeria_life_account_data_v1'));
    const from = (x, z, yaw) => {
      const w = parseSavedAccount(JSON.stringify({ ...saved, schemaVersion: 6, worldState: { cityId: 'lagos', x, z, rotationY: yaw } })).account.worldState;
      return [+w.x.toFixed(1), +w.z.toFixed(1), +w.rotationY.toFixed(2)];
    };
    return { quilox: from(14.8, 103, Math.PI / 2), hotel: from(14, -3330, Math.PI / 2), library: from(14, -640, Math.PI / 2), broad: from(10, 20, 1), road: from(5, -1090, 0), again: carryLagosSpot({ x: 648, z: 331, yaw: 0 }, 3) };
  });
  check('new Lagos: a save made before Victoria Island was built opens at Quilox, the hotel and the library where they are now, facing their doors; one made on the road stays there',
    !!since && Math.hypot(since.quilox[0] - 648, since.quilox[1] - 331.2) < 0.2 && Math.abs(since.quilox[2]) < 0.05 && Math.hypot(since.hotel[0] - 500, since.hotel[1] - 649.6) < 0.2
      && Math.hypot(since.library[0] - 120, since.library[1] - 630.4) < 0.2 && since.broad.join() === '10,20,1' && since.road.join() === '5,-1090,0' && since.again.x === 648 && since.again.z === 331, since);
  const east = await page.evaluate(() => {
    const { parseSavedAccount } = window.game.modules.saves;
    const saved = JSON.parse(localStorage.getItem('nigeria_life_account_data_v1'));
    const from = (v, x, z, yaw) => { const w = parseSavedAccount(JSON.stringify({ ...saved, schemaVersion: v, worldState: { cityId: 'lagos', x, z, rotationY: yaw } })).account.worldState; return [+w.x.toFixed(1), +w.z.toFixed(1), +w.rotationY.toFixed(2)]; };
    const free = (p) => !window.game.solidsHere().at(p[0], p[1], 0.3);
    const out = { gym: from(7, 14, -720, Math.PI / 2), passport: from(7, 14, -880, Math.PI / 2), plot: from(7, 110, -36, 1), estate: from(7, 230, -66, 0), oldest: from(5, 14, 720, Math.PI / 2), quilox: from(7, 648, 331, 0), since: from(8, 92, -36, 1) };
    return { ...out, free: Object.entries(out).filter(([k, p]) => k !== 'since' && !free(p)).map(([k]) => k) };
  });
  check('new Lagos: a save made before Ikoyi was built opens at the gym and the passport office in Ikoyi, on Banana Island if it was there, and otherwise where it was; never in a wall, and moved once',
    Math.hypot(east.gym[0] - 449, east.gym[1] + 52.4) < 0.3 && Math.hypot(east.passport[0] - 215, east.passport[1] + 206.6) < 0.3 && east.plot.join() === '514,-832,1' && east.estate[0] === 522.2 && east.oldest.join() === east.gym.join()
      && east.quilox.join() === '648,331,0' && east.since.join() === '92,-36,1' && !east.free.length, east);
  const north = await page.evaluate(() => {
    const { parseSavedAccount } = window.game.modules.saves;
    const saved = JSON.parse(localStorage.getItem('nigeria_life_account_data_v1'));
    const from = (v, x, z, yaw = 0) => { const w = parseSavedAccount(JSON.stringify({ ...saved, schemaVersion: v, worldState: { cityId: 'lagos', x, z, rotationY: yaw } })).account.worldState; return [+w.x.toFixed(1), +w.z.toFixed(1), +w.rotationY.toFixed(2)]; };
    const out = { ladipo: from(9, -13.5, -5350), mall: from(9, -13.5, -4440), allen: from(9, 60, -4613), stadium: from(9, -44, 5), park: from(9, 92.5, -72, 0), amala: from(9, -13.5, -425, -Math.PI / 2), hub: from(9, -13, -24), road: from(9, 5, -5000), since: from(10, 13.5, -4350) };
    return { ...out, shut: Object.entries(out).filter(([, p]) => window.game.solidsHere().at(p[0], p[1], 0.3)).map(([k]) => k) };
  });
  check('new Lagos: a save made before the mainland was put in order opens at Ladipo, the mall, Allen Avenue, the stadium, the motor park and Amala Shitta where they are now, never in a wall',
    north.ladipo.join() === '-13.5,-4350,0' && north.mall.join() === '-13.5,-6158,0' && north.allen.join() === '60,-6043,0' && north.stadium.join() === '-36,-3763,0' && north.park.slice(0, 2).join() === '22.4,-3805' && Math.hypot(north.amala[0] + 60, north.amala[1] + 3713.5) < 0.3
      && north.road.join() === '5,-5000,0' && north.since.join() === '13.5,-4350,0' && !north.shut.length, north);
  const port = await page.evaluate(() => {
    const { parseSavedAccount } = window.game.modules.saves;
    const saved = JSON.parse(localStorage.getItem('nigeria_life_account_data_v1'));
    const from = (v, x, z, yaw = 0) => { const w = parseSavedAccount(JSON.stringify({ ...saved, schemaVersion: v, worldState: { cityId: 'lagos', x, z, rotationY: yaw } })).account.worldState; return [+w.x.toFixed(1), +w.z.toFixed(1), +w.rotationY.toFixed(2)]; };
    const out = { inside: from(10, -50, 48, Math.PI / 2), before: from(10, -40, 48), since: from(11, -50, 48) };
    return { ...out, shut: ['inside', 'before'].filter((k) => window.game.solidsHere().at(out[k][0], out[k][1], 0.3)) };
  });
  check('new Lagos: a save made in the port before it moved over the harbour opens inside its gate at Apapa; one made in the street before it stays there',
    port.inside.join() === '-484,130.5,-1.57' && port.before.join() === '-40,48,0' && port.since.join() === '-50,48,0' && !port.shut.length, port);
  await ctx.close();
}
