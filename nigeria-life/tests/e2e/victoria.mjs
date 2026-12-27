// Victoria Island, over the bridge from the south end of Broad Street: the bridge is walked and driven and
// nobody falls off it; Quilox is on Ozumba Mbadiwe Avenue, with the places that really stand on the island;
// its traffic goes round without a car appearing, vanishing or driving through another; and a car drives
// itself there from Broad Street.
import { open, newPlayer, closeDialogs, advance, trafficGoesRound } from './lib.mjs';

const PLACES = {
  'eko-grand-hotel': 'Adetokunbo Ademola Street', 'nicon-hotel': 'Ozumba Mbadiwe Avenue', 'estate-1004': 'Ozumba Mbadiwe Avenue', 'bonny-camp': 'Ozumba Mbadiwe Avenue',
  'ivory-rooftop': 'Adeola Odeku Street', 'bureau-fx': 'Adeola Odeku Street', 'the-library': 'Adetokunbo Ademola Street', 'consular-visa': 'Walter Carrington Crescent',
};

export async function run(browser, check) {
  const ctx = await newPlayer(browser);
  const { page, log } = await open(ctx);
  await closeDialogs(page);

  const bridge = await page.evaluate(() => {
    const g = window.game;
    const solids = g.solidsHere();
    const T = g.modules.THREE;
    const shut = [];
    for (const x of [-8.6, -5, -1.8, 1.8, 5, 8.6]) for (let z = 112; z < 300; z += 0.5) if (solids.at(x, z, 0.35)) shut.push([x, z]);
    const open = [];
    for (const side of [-1, 1]) for (let z = 161; z < 285; z += 1) {
      let stopped = false;
      for (let x = 8.6; x < 11.5; x += 0.1) stopped ||= !!solids.at(side * x, z, 0.3);
      if (!stopped) open.push([side, z]);
    }
    const name = (x, z) => g.world.getDistrictAtPosition(new T.Vector3(x, 0, z));
    return { shut: shut.slice(0, 5), open: open.slice(0, 5), height: g.modules.groundAt(8.4, 220), names: [name(0, 60), name(0, 220), name(300, 316), name(200, 790)] };
  });
  check('Victoria Island: the bridge over the creek is open end to end, on the road and on both pavements', !bridge.shut.length && bridge.height > 0.2, bridge);
  check('Victoria Island: a parapet runs down both sides of the bridge: nobody steps off it into the creek', !bridge.open.length, bridge.open);
  check('Victoria Island: the game says where you are: Broad Street, the bridge, Ozumba Mbadiwe Avenue, Eko Boulevard',
    bridge.names[0].name === 'Lagos Island' && bridge.names[1].name === 'Independence Bridge' && bridge.names[2].name === 'Victoria Island' && bridge.names[2].sub === 'Ozumba Mbadiwe Avenue' && bridge.names[3].name === 'Eko Atlantic', bridge.names);

  const places = await page.evaluate((want) => {
    const g = window.game;
    const T = g.modules.THREE;
    const solids = g.solidsHere();
    const walks = g.modules.zonesFor('lagos').filter((z) => z.kind === 'walkway');
    const look = (id, street, p, building) => {
      const walk = walks.find((w) => p.x > w.minX - 0.3 && p.x < w.maxX + 0.3 && p.z > w.minZ - 0.3 && p.z < w.maxZ + 0.3);
      // Its building is behind its door, away from the road
      const own = g.world.standingOnTheGround().filter((o) => o.owner === building && o.structure);
      const near = Math.min(...own.map((o) => Math.hypot(Math.max(o.minX - p.x, 0, p.x - o.maxX), Math.max(o.minZ - p.z, 0, p.z - o.maxZ))));
      return { id, walk: walk?.street ?? null, inWall: !!solids.at(p.x, p.z, 0.3), near: +near.toFixed(1), district: g.world.getDistrictAtPosition(new T.Vector3(p.x, 0, p.z)).name, ok: null, street };
    };
    const out = Object.entries(want).map(([id, street]) => {
      const card = g.world.expressway.roadside.interactive.find((o) => o.id === `roadside-${id}`);
      return look(id, street, card.interactionPoint, id);
    });
    const door = g.world.landmarks.streetDoors().find((d) => d.buildingId === 'quilox-club').outside;
    const q = look('quilox', 'Ozumba Mbadiwe Avenue', { x: door.x, z: door.z }, 'Quilox');
    const ride = g.rides.destinations().find((d) => d.name === 'Quilox Nightclub').streetPosition;
    return { out, q: { ...q, ride: Math.hypot(ride.x - door.x, ride.z - door.z), toRoad: +(door.z - 325).toFixed(1) } };
  }, PLACES);
  check('Victoria Island: the hotels, 1004, Bonny Camp, the rooftop, the bureau, the library and the visa desk each stand on the street they are really on, the door on its pavement and the building behind it',
    places.out.every((p) => p.walk === p.street && !p.inWall && p.near < 45 && p.district === 'Victoria Island'), places.out);
  check('Victoria Island: Quilox is on Ozumba Mbadiwe Avenue, its door to the road, and a ride goes to that door',
    !places.q.inWall && places.q.near < 3 && places.q.toRoad > 3 && places.q.toRoad < 9 && places.q.ride < 0.5 && places.q.district === 'Victoria Island', places.q);

  // ------------------------------------------------------------------ The traffic goes round
  const flow = await trafficGoesRound(page, { x: 281, z: 456 }, { x: 281, z: 520, r: 330 });
  check('Victoria Island: its traffic goes round the streets for two and a half minutes: every car still there, none jumping from place to place or driving into another, on the street or at a corner, and it is moving',
    flow.lanes === 26 && flow.before > 60 && flow.after === flow.before && flow.jump < 8.5 && flow.turned > 0 && flow.through === 0 && flow.overlaps === 0 && flow.each > 300, flow);

  // ------------------------------------------------------------------ Driving there
  const trip0 = await page.evaluate(() => {
    const g = window.game;
    const T = g.modules.THREE;
    const veh = g.world.vehicles.drivableVehicles.find((v) => v.type === 'sedan');
    g.player.stopMoving();
    g.player.mesh.position.copy(veh.mesh.position);
    g.enterVehicle(veh);
    veh.fuel = 100;
    const free = (z) => { const near = []; g.world.trafficSpawner.cars(-1.9, z, 9, near); return near.every((b) => Math.abs(b.x + 1.9) > 2.4 || Math.abs(b.z - z) > 8); };
    veh.mesh.position.set(-1.9, 0, [100, 96, 104, 92, 108, 88, 112, 84].find(free) ?? 100);
    veh.mesh.rotation.y = 0;
    const way = g.driveTo('Quilox', new T.Vector3(648, 0, 331.2));
    if (way) g.toggleAuto();
    window.__trip = () => { const p = veh.mesh.position; return { way, on: !!veh.constructor.auto, x: +p.x.toFixed(1), z: +p.z.toFixed(1), off: +Math.hypot(p.x - 648, p.z - 331.2).toFixed(1), why: veh.constructor.auto?.why, health: veh.damage?.health ?? 1 }; };
    return window.__trip();
  });
  let trip = trip0;
  for (let t = 0; t < 260 && trip.on; t += 4) {
    await advance(page, 4);
    trip = await page.evaluate(() => window.__trip());
    if (process.env.TRACE) console.log(t, JSON.stringify(trip));
  }
  check('Victoria Island: a car drives itself from Broad Street over the bridge to Quilox', trip0.on && !trip.on && trip.off < 30, { trip0, trip });
  check('Victoria Island: no errors', log.errors.length === 0, log.errors.slice(0, 3));
  await ctx.close();
}
