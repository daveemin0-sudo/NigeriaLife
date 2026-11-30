// The real car models stand where the kit cars did, and a car drives itself to a place the player chose:
// along the road, in its lane, round the corners, and pulls up; touching a control takes over.
import { open, newPlayer, closeDialogs, wait, advance } from './lib.mjs';

export async function run(browser, check) {
  const ctx = await newPlayer(browser);
  const { page, log } = await open(ctx);
  await closeDialogs(page);
  const models = await page.evaluate(async () => {
    const g = window.game;
    const V = g.world.vehicles.drivableVehicles[0].constructor;
    const T = g.modules.THREE;
    const out = {};
    const cars = ['gwagon', 'luxury_sedan', 'range_rover', 'aventador', 'chiron', 'porsche_911', 'cullinan', 'ghost', 'accord'].map((b) => [b, new V({ id: 't' + b, name: b, type: 'sedan', maxSpeed: 30, reverseSpeed: 8, acceleration: 20, braking: 20, turnSpeed: 3, friction: 2, hornText: '', body: b, paint: 0x1d4ed8 }, new T.Vector3(), 0)]);
    const real = (v) => v.mesh.children.find((c) => c.name.startsWith('real '));
    for (let i = 0; i < 100 && !cars.every(([, v]) => real(v)); i++) await new Promise((r) => setTimeout(r, 200));
    for (const [b, v] of cars) {
      const r = real(v);
      if (!r) { out[b] = null; continue; }
      const box = new T.Box3().setFromObject(r);
      const s = box.getSize(new T.Vector3());
      out[b] = { long: s.z, wide: s.x, high: s.y, low: box.min.y, wheels: v.wheels.length, steer: v.steerWheels.length, front: v.steerWheels.every((w) => w.position.z > 0.8) };
    }
    return out;
  });
  for (const [b, m] of Object.entries(models)) {
    check(`real cars: ${b} wears its real model, true to size, on the ground`, !!m && m.long > 4.2 && m.long < 5.5 && m.wide > 1.7 && m.wide < 2.4 && Math.abs(m.low) < 0.02, m);
    if (b !== 'accord') check(`real cars: ${b} has four wheels that roll, the front two steer`, !!m && m.wheels === 4 && m.steer === 2 && m.front, m);
  }

  // Auto drive, stepped directly so the numbers are exact
  const started = await page.evaluate(() => {
    const g = window.game;
    const T = g.modules.THREE;
    const veh = g.world.vehicles.drivableVehicles.find((v) => v.type === 'sedan');
    const V = veh.constructor;
    g.player.stopMoving();
    g.player.mesh.position.copy(veh.mesh.position);
    g.enterVehicle(veh);
    veh.fuel = 100;
    // On Broad Street, in the lane going south
    // where there is room for it (it is put down among the traffic), facing away from where it is to go
    const free = (z) => { const near = []; g.world.trafficSpawner.cars(-1.9, z, 9, near); return near.every((b) => Math.abs(b.x + 1.9) > 2.4 || Math.abs(b.z - z) > 8); };
    const z0 = [-20, -14, -8, -2, 4, 10, 16, 22, -26, -32].find(free) ?? -20;
    veh.mesh.position.set(-1.9, 0, z0);
    veh.mesh.rotation.y = 0;
    const roads = V.roads();
    const side = roads.filter((r) => r.kind === 'carriageway' && r.axis === 'x');
    const goals = side.slice(0, 40).map((r) => ({ x: (r.minX + r.maxX) / 2 + (r.maxX - r.minX) * 0.3, z: (r.minZ + r.maxZ) / 2, id: r.id }));
    let best = null;
    for (const goal of goals) {
      const d = Math.hypot(goal.x - veh.mesh.position.x, goal.z - veh.mesh.position.z);
      if (d > 90 && d < 420 && (!best || d > best.d) && g.driveTo('the test place', new T.Vector3(goal.x, 0, goal.z))) best = { ...goal, d };
    }
    if (!best) return { best, n: goals.length };
    window.__best = best;
    g.driveTo('the test place', new T.Vector3(best.x, 0, best.z));
    g.toggleAuto();
    const on = !!V.auto;
    const way = [...g.routeGuide.way];
    const end = way[way.length - 2];
    const w = (window.__auto = { on, best, n: 0, offRoad: 0, top: 0, jerk: 0, corners: way.length, end: [end.x, end.z] });
    const step = veh.update.bind(veh);
    let last = veh.mesh.rotation.y;
    veh.update = (dt, keys) => {
      step(dt, keys);
      w.n++;
      if (!V.onRoad(veh.mesh.position.x, veh.mesh.position.z)) w.offRoad++;
      w.top = Math.max(w.top, Math.abs(veh.currentSpeed));
      if (dt > 0.005) w.jerk = Math.max(w.jerk, Math.abs(Math.atan2(Math.sin(veh.mesh.rotation.y - last), Math.cos(veh.mesh.rotation.y - last))) / dt);
      last = veh.mesh.rotation.y;
    };
    window.__end = () => {
      const p = veh.mesh.position;
      return { ...w, over: !V.auto, why: V.auto?.why, off: Math.hypot(p.x - end.x, p.z - end.z), at: [p.x, p.z], yaw: veh.mesh.rotation.y, speed: veh.currentSpeed };
    };
    return window.__end();
  });
  // With the city going on round it: traffic, lights, people
  let trip = started;
  for (let t = 0; t < 200 && started.on && !trip.over; t += 2) {
    await advance(page, 2);
    trip = await page.evaluate(() => window.__end());
    if (process.env.TRACE) console.log(t, trip.at.map((v) => v.toFixed(1)).join(), trip.speed.toFixed(1), trip.why);
  }
  check('auto drive: it takes the wheel', trip.on, trip);
  check('auto drive: it arrives, pulls up and gives the wheel back', trip.over && trip.off < 6, trip);
  check('auto drive: it does not get the driver arrested on the way', await page.evaluate(() => window.game.player.isDriving && !document.getElementById('custody-banner')), trip);
  check('auto drive: it keeps to the road (but for a wheel over a corner backing off)', trip.offRoad < trip.n * 0.01, trip);
  check('auto drive: at a town speed, turning like a car', trip.top > 6 && trip.top < 16 && trip.jerk < 2, trip);

  const taken = await page.evaluate(() => {
    const g = window.game;
    const v = g.player.currentVehicle;
    const V = v.constructor;
    g.driveTo('back', new g.modules.THREE.Vector3(0, 0, -20));
    g.toggleAuto();
    const on = !!V.auto;
    v.update(1 / 30, {});
    v.update(1 / 30, { s: true });
    return { on, off: !V.auto };
  });
  check('auto drive: touching a pedal takes over', taken.on && taken.off, taken);
  const button = await page.evaluate(() => ({ desk: !!document.getElementById('btn-drive-auto'), touch: !!document.querySelector('.drive-chip[data-auto]'), bar: !!document.getElementById('route-guide-auto') }));
  check('auto drive: a button at the wheel, on a phone and in the directions', button.desk && button.touch && button.bar, button);
  await wait(300);
  check('auto drive: no errors', log.errors.length === 0, log.errors.slice(0, 3));
}
