// The expressway: Broad Street carries on north for seven kilometres, over the lagoon, to a
// roundabout. A car can be driven its length; the toll is paid once passing the plaza; nobody
// walks onto it; the places along it each have something to do; the traffic is out on it.
import { open, newPlayer, closeDialogs, advance, wait, playUntil } from './lib.mjs';

export async function run(browser, check) {
  const ctx = await newPlayer(browser);
  const { page, log } = await open(ctx);
  await closeDialogs(page);
  await page.evaluate(() => window.game.world.skyEnvironment.setHour(12));

  const layout = await page.evaluate(() => {
    const g = window.game;
    const roads = g.world.expressway;
    const zones = g.waysHere ? null : null;
    const traffic = [];
    g.world.trafficSpawner.cars(0, -2000, 2200, traffic);
    return {
      pieces: roads.group.children.length,
      places: roads.roadside.interactive.map((o) => o.id),
      inWorld: roads.roadside.interactive.every((o) => g.world.interactiveObjects.includes(o)),
      carsOut: traffic.filter((c) => c.z < -300 && !c.parked).length,
      barrier: g.solidsHere().at(0, -600, 0),
      lane: !g.solidsHere().at(4.9, -600, 1.2),
    };
  });
  // (the number only grows as places are added)
  // Was 46 (40 along the road + 6 side-street doors). Ikeja/Allen/Awolowo densification
  // added four more roadside cards; still every card must be in the world interactive list.
  check('expressway: it is built in pieces, with its 40 places along it (36 to visit, 4 filling stations) and 6 more on its side streets, on to Ikeja, all of them in the world', layout.pieces > 30 && layout.places.length >= 50 && layout.inWorld, layout);
  check('expressway: traffic is out on it, the barrier down the middle is solid and the lanes are clear', layout.carsOut > 50 && layout.barrier && layout.lane, layout);

  // Drive from Broad Street past the toll and over the bridge, on an empty road
  const drive = await page.evaluate(async () => {
    const g = window.game;
    const v = g.world.vehicles.drivableVehicles.find((x) => x.type === 'sedan');
    g.player.stopMoving();
    g.player.mesh.position.copy(v.mesh.position);
    g.enterVehicle(v);
    v.constructor.ignoreBodies = true;
    v.mesh.position.set(4.9, 0, -700);
    v.mesh.rotation.y = Math.PI;
    v.velocityDirection.set(0, -1);
    const before = g.hud.backend.getData();
    const money0 = before.walletCash + before.bank.balance;
    g.input.keys.w = true;
    for (let i = 0; i < 110; i++) await g.advance(0.25);
    g.input.keys.w = false;
    const after = g.hud.backend.getData();
    return { z: +v.mesh.position.z.toFixed(1), x: +v.mesh.position.x.toFixed(2), paid: money0 - (after.walletCash + after.bank.balance), overWater: v.mesh.position.z < -1300 };
  });
  check('expressway: a car driven from before the toll goes on up the expressway and out over the lagoon, keeping its lane', drive.z < -1300 && Math.abs(drive.x - 4.9) < 1.5, drive);
  check('expressway: there is no toll to pay on the way north', drive.paid === 0, drive);

  // The toll is on the way to Lekki: through one of its lanes, between the islands
  const toll = await page.evaluate(async () => {
    const g = window.game;
    const v = g.player.currentVehicle;
    const purse = () => { const d = g.hud.backend.getData(); return d.walletCash + d.bank.balance; };
    g.player.mesh.position.set(1250, 0, 322.4);
    v.mesh.position.set(1250, 0, 322.4);
    v.mesh.rotation.y = Math.PI / 2;
    v.velocityDirection.set(1, 0);
    v.currentSpeed = 0;
    await g.advance(3);
    v.mesh.position.set(1290, 0, 322.4);
    v.mesh.rotation.y = Math.PI / 2;
    const money0 = purse();
    g.input.keys.w = true;
    for (let i = 0; i < 80 && v.mesh.position.x < 1480; i++) await g.advance(0.25);
    g.input.keys.w = false;
    return { x: +v.mesh.position.x.toFixed(1), z: +v.mesh.position.z.toFixed(2), paid: money0 - purse() };
  });
  check('expressway: passing the toll gate to Lekki, by one of its lanes, pays ₦400, once', toll.x > 1400 && toll.paid === 400, toll);

  // Out of the car on the shoulder: no walking across
  const walk = await page.evaluate(async () => {
    const g = window.game;
    g.exitVehicle?.();
    await g.advance(0.5);
    g.player.stopMoving();
    g.player.mesh.position.set(-13, 0.28, -520);
    g.player.targetPosition = new (g.player.mesh.position.constructor)(5, 0.28, -520);
    g.player.isMoving = true;
    g.player.nearest = Infinity;
    g.player.sinceNearer = 0;
    for (let i = 0; i < 12; i++) await g.advance(0.25);
    return { x: +g.player.position.x.toFixed(2), told: /pedestrian bridge/i.test(document.body.innerText) };
  });
  check('expressway: on foot the player cannot walk onto it, and is told to use the footbridge', walk.x < -10.6 && walk.told, walk);

  // A place: the beach's card has things to do
  const card = await page.evaluate(() => {
    const g = window.game;
    const o = g.world.interactiveObjects.find((x) => x.id === 'roadside-lagoon-beach');
    g.player.mesh.position.set(o.interactionPoint.x, 0.28, o.interactionPoint.z);
    g.hud.showInteractionCard(o);
    return { title: document.getElementById('interaction-card')?.innerText.slice(0, 80), action: document.getElementById('card-action-btn')?.textContent };
  });
  check('expressway: the beach has a card with something to do there', /Elegushi Beach/.test(card.title ?? '') && /beach/i.test(card.action ?? ''), card);

  // The places the phone and the map name: each has a building and a card where they send you
  const placed = await page.evaluate(() => {
    const g = window.game;
    const ids = ['dest_lagos_marina_towers', 'dest_lagos_freedom_park', 'dest_lagos_ivory_rooftop', 'dest_lagos_the_library', 'dest_lagos_ifitness', 'dest_lagos_lekki_conservation', 'dest_lagos_refinery', 'dest_lagos_radio', 'dest_lagos_balogun_market', 'dest_lagos_amala_shitta', 'dest_lagos_viewing_centre', 'dest_lagos_polling_unit', 'dest_lagos_afrika_shrine', 'dest_lagos_chapel', 'dest_lagos_central_mosque', 'dest_lagos_elegushi_beach', 'dest_lagos_palms_lekki'];
    const registry = g.modules.DestinationRegistry.getInstance();
    // Places are drawn as the player comes near (roadsidedraw tests that): here, all of them
    g.world.expressway.roadside.drawAll();
    const cards = g.world.interactiveObjects.filter((o) => o.id.startsWith('roadside-'));
    const bad = [];
    for (const id of ids) {
      const d = registry.getById(id);
      const card = d && cards.find((o) => Math.hypot(o.interactionPoint.x - d.streetPosition.x, o.interactionPoint.z - d.streetPosition.z) < 2.5);
      const building = card && g.world.expressway.roadside.group.getObjectByName(card.id.replace('roadside-', ''));
      let meshes = 0;
      building?.traverse((o) => { if (o.isMesh && o.geometry?.attributes.position?.count > 100) meshes++; });
      if (!d || !card || card.name !== d.name || meshes < 1) bad.push({ id, name: d?.name, card: card?.name ?? null, meshes });
    }
    return { count: ids.length, bad };
  });
  check('expressway: every place the phone names (church, shrine, market, refinery, polling unit and the rest) is built, with its card at the spot a ride or a pin takes you to', placed.bad.length === 0, placed);

  const rode = await page.evaluate(async () => {
    const g = window.game;
    g.hud.backend.performGig(100000, 0, 'test: fare');
    g.player.mesh.position.set(9, 0, 40);
    const booked = g.rides.book('dest_lagos_amala_shitta', 'taxi');
    for (let i = 0; i < 80 && (g.rides.ride || g.roadRideExperience.isActive || !booked.ok); i++) {
      await g.advance(0.5);
      if (g.roadRideExperience.isActive) g.roadRideExperience.skipRide();
    }
    const card = g.world.interactiveObjects.find((o) => o.id === 'roadside-amala-shitta');
    await g.advance(0.5);
    const shop = g.world.expressway.roadside.group.getObjectByName('amala-shitta');
    return { booked: booked.ok, away: +Math.hypot(g.player.position.x - card.interactionPoint.x, g.player.position.z - card.interactionPoint.z).toFixed(1), shown: !!shop?.visible };
  });
  check('expressway: a taxi booked to Amala Shitta leaves the player at its door, with the buka there in front of them', rode.booked && rode.away < 3 && rode.shown, rode);

  // Every phone/map destination: a ride sets down at its remapped street door (not a stale city-map pin)
  const arrivals = await page.evaluate(async () => {
    const g = window.game;
    const registry = g.modules.DestinationRegistry.getInstance();
    const ids = ['dest_lagos_marina_towers', 'dest_lagos_freedom_park', 'dest_lagos_ivory_rooftop', 'dest_lagos_the_library', 'dest_lagos_ifitness', 'dest_lagos_lekki_conservation', 'dest_lagos_refinery', 'dest_lagos_radio', 'dest_lagos_balogun_market', 'dest_lagos_amala_shitta', 'dest_lagos_viewing_centre', 'dest_lagos_polling_unit', 'dest_lagos_afrika_shrine', 'dest_lagos_chapel', 'dest_lagos_central_mosque', 'dest_lagos_elegushi_beach', 'dest_lagos_palms_lekki'];
    g.hud.backend.performGig(500000, 0, 'test: dest arrivals');
    const bad = [];
    for (const id of ids) {
      const d = registry.getById(id);
      if (!d) { bad.push({ id, reason: 'missing' }); continue; }
      g.player.mesh.position.set(9, 0, 40);
      g.player.position.copy(g.player.mesh.position);
      const booked = g.rides.book(id, 'taxi');
      for (let i = 0; i < 80 && (g.rides.ride || g.roadRideExperience.isActive || !booked.ok); i++) {
        await g.advance(0.5);
        if (g.roadRideExperience.isActive) g.roadRideExperience.skipRide();
      }
      await g.advance(0.3);
      const away = Math.hypot(g.player.position.x - d.streetPosition.x, g.player.position.z - d.streetPosition.z);
      const mapAway = d.mapPosition ? Math.hypot(d.mapPosition.x - d.streetPosition.x, d.mapPosition.z - d.streetPosition.z) : 0;
      if (!booked.ok || away > 4 || mapAway > 4) bad.push({ id, name: d.name, booked: booked.ok, away: +away.toFixed(1), mapAway: +mapAway.toFixed(1), streetZ: Math.round(d.streetPosition.z) });
    }
    // Dangote must land at the far end of the road to Epe, never Apapa (~z 58 / map -65,70)
    const ref = registry.getById('dest_lagos_refinery');
    const apapa = registry.getById('dest_lagos_apapa_fuel_depot');
    const dangoteOk = !!ref && /dangote/i.test(ref.name) && /lekki/i.test(ref.districtName || '') && ref.streetPosition.x > 27900
      && !!apapa && /apapa/i.test(apapa.name) && Math.abs(apapa.streetPosition.z) < 200;
    return { bad, dangoteOk, refName: ref?.name, refZ: ref ? Math.round(ref.streetPosition.z) : null, apapaName: apapa?.name };
  });
  check('expressway: a ride to every phone destination arrives at its street door (map and street agree)', arrivals.bad.length === 0, arrivals);
  check('expressway: Dangote books to Lekki Free Zone; Apapa Marine Fuel Depot stays a separate place', arrivals.dangoteOk, arrivals);

  // A footbridge over the expressway is climbed from the foot of its stairs, crossed, and come down on the far side
  const crossed = await page.evaluate(async () => {
    const g = window.game;
    const p = g.player;
    const z = -800;
    const S = { stairX: 13.2, foot: z - 1.3 - 12 * 0.7, top: z - 1.3 };
    p.stopMoving();
    p.onBridge = false;
    p.mesh.position.set(-S.stairX, 0, S.foot - 1);
    const go = async (x, zz, seconds) => {
      p.setDestination(new p.position.constructor(x, 0, zz));
      let highest = 0;
      for (let i = 0; i < seconds * 10 && p.isMoving; i++) {
        await g.advance(0.1);
        highest = Math.max(highest, p.mesh.position.y);
      }
      return highest;
    };
    const up = await go(-S.stairX, z, 12);
    const onDeck = { x: +p.position.x.toFixed(1), y: +p.mesh.position.y.toFixed(2), on: p.onBridge };
    await go(S.stairX, z, 14);
    const across = { x: +p.position.x.toFixed(1), y: +p.mesh.position.y.toFixed(2) };
    await go(S.stairX, S.foot - 2, 14);
    const down = { x: +p.position.x.toFixed(1), z: +p.position.z.toFixed(1), y: +p.mesh.position.y.toFixed(2), on: p.onBridge };
    return { up, onDeck, across, down };
  });
  check('expressway: its footbridge is climbed from the stairs on the pavement, crossed over the traffic, and come down on the other side',
    crossed.onDeck.y > 6 && crossed.onDeck.on && crossed.across.x > 10 && crossed.across.y > 6 && crossed.down.x > 10 && crossed.down.y < 0.5 && !crossed.down.on, crossed);

  // On the map: a pin for every place along the road; the map goes up the road to them; a cab takes you there
  await page.evaluate(() => { const g = window.game; g.player.stopMoving(); g.player.mesh.position.set(9, 0, 40); g.hud.backend.performGig(50000, 0, 'test: cab'); });
  await page.click('#nav-btn-map');
  await wait(2000);
  const onMap = await page.evaluate(async () => {
    const g = window.game;
    const pins = [...document.querySelectorAll('.map-pin-road')].map((p) => p.dataset.place);
    g.world.worldMap.focusOn?.(28330, 330);
    g.world.worldMap.frame(28250, 28410, 270, 390, 0);
    for (let i = 0; i < 4; i++) await new Promise((r) => requestAnimationFrame(r));
    const refinery = document.querySelector('.map-pin[data-place="roadside-dangote-refinery"]');
    return { pins: pins.length, refineryShown: !!refinery && refinery.style.display !== 'none', focus: Math.round(g.world.worldMap.focusZ) };
  });
  await page.evaluate(() => document.querySelector('.map-pin[data-place="roadside-afrika-shrine"]')?.click());
  await wait(400);
  const offered = await page.evaluate(() => [...document.querySelectorAll('#game-dialogue-overlay button')].map((b) => b.textContent.trim()));
  await page.evaluate(() => [...document.querySelectorAll('#game-dialogue-overlay button')].find((b) => /cab/i.test(b.textContent))?.click());
  const arrived = await playUntil(page, () => {
    const g = window.game;
    if (g.roadRideExperience.isActive) { g.roadRideExperience.skipRide(); return null; }
    const door = g.world.interactiveObjects.find((o) => o.id === 'roadside-afrika-shrine');
    const away = Math.hypot(g.player.position.x - door.interactionPoint.x, g.player.position.z - door.interactionPoint.z);
    return away < 2 ? { away: +away.toFixed(1), shown: g.player.mesh.visible } : null;
  }, 30);
  check('expressway: the map pins every place along the road, goes along the road to show them (the refinery, at its far end), and a cab from a pin sets the player down at its door',
    onMap.pins >= 40 && onMap.refineryShown && offered.some((t) => /cab/i.test(t)) && !!arrived && arrived.shown, { onMap, offered, arrived });

  check('expressway: no errors in the page', log.errors.length === 0, log.errors.slice(0, 5));
  await ctx.close();
}
