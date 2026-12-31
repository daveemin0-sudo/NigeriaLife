// A taxi, a keke and an okada, ridden: a real vehicle with a driver holding the wheel or the
// handlebars as they turn, the player sitting in it as themselves, the city's own streets going by with
// real traffic that never drives into the ride, and the three camera views each framing it.
import { open, newPlayer, closeDialogs, advance, playUntil } from './lib.mjs';

const MODES = [
  { mode: 'taxi', label: 'taxi' },
  { mode: 'keke', label: 'keke' },
  { mode: 'bike', label: 'okada' },
];

export async function run(browser, check) {
  const ctx = await newPlayer(browser);
  const { page } = await open(ctx);
  await closeDialogs(page);

  for (const { mode, label } of MODES) {
    const booked = await page.evaluate((m) => {
      const g = window.game;
      // (far enough that the trip lasts as long as the look round it)
      const place = g.rides.destinations().find((d) => d.id === 'dest_lagos_airport' && d.transportAvailability.some((o) => o.mode === m));
      if (!place) return { ok: false, reason: 'no place offers it' };
      return { ...g.rides.book(place.id, m), place: place.id };
    }, mode);
    const started = await playUntil(page, () => (window.game.roadRideExperience.isActive ? true : null), 20);
    if (!booked.ok || !started) {
      check(`a ${label} can be booked and the ride starts`, false, { booked, started });
      continue;
    }
    // Long enough to look round it properly
    await page.evaluate(() => { window.game.roadRideExperience.totalDuration = 120; });
    await advance(page, 1);

    const body = await page.evaluate(() => {
      const r = window.game.roadRideExperience;
      const v = r.ride;
      let driverMeshes = 0;
      v.driver.root.traverseVisible((o) => { if (o.isMesh) driverMeshes++; });
      return { shown: v.body.visible && r.group.visible, driver: driverMeshes, passenger: v.passenger.children.length, lane: v.lane, kind: v.body.children[0]?.name ?? '' };
    });
    check(`the ${label} is drawn with its driver in it and the player sitting in it as themselves`, body.shown && body.driver >= 2 && body.passenger === 1, body);

    // Ride along for a while, watching the hands, the wheel, the road and the traffic
    const watch = await page.evaluate(async () => {
      const g = window.game;
      const r = g.roadRideExperience;
      const v = r.ride;
      const way = r.real;
      if (!way) return { real: false };
      let worstGrip = 0;
      let closest = Infinity;
      let minSteer = Infinity;
      let maxSteer = -Infinity;
      let went = 0;
      let by = '';
      const cars = [];
      for (let i = 0; i < 70; i++) {
        const was = way.at.clone();
        await g.advance(0.1);
        // (let down: the traffic goes on past)
        if (way.done || !r.isActive) break;
        const step = way.at.distanceTo(was);
        // (the cut from one end of the trip to the other is no driving)
        if (step < 5) went += step;
        worstGrip = Math.max(worstGrip, v.gripError ?? 1);
        const turn = v.lane === 'kerb' ? v.steer.rotation.y : v.steer.rotation.z;
        minSteer = Math.min(minSteer, turn);
        maxSteer = Math.max(maxSteer, turn);
        cars.length = 0;
        g.world.trafficSpawner.cars(way.at.x, way.at.z, 14, cars);
        const [sin, cos] = [Math.sin(way.yaw), Math.cos(way.yaw)];
        for (const car of cars) {
          const [dx, dz] = [car.x - way.at.x, car.z - way.at.z];
          const [across, along] = [Math.abs(dx * cos - dz * sin), Math.abs(dx * sin + dz * cos)];
          // How far apart the two are, bumper to bumper or side to side
          if (Math.abs(Math.cos(car.yaw - way.yaw)) <= 0.9) continue;
          const gap = Math.max(across - car.halfWidth - 0.4, along - car.halfLength - 1);
          if (gap < closest) [closest, by] = [gap, `${across.toFixed(1)} across, ${(dx * sin + dz * cos).toFixed(1)} along, ${car.speed.toFixed(1)} m/s, after ${(i / 10).toFixed(1)} s, dark ${way.dark.toFixed(1)}, at ${way.at.z.toFixed(0)}`];
        }
      }
      return { worstGrip: +worstGrip.toFixed(3), turned: +(maxSteer - minSteer).toFixed(3), went: +went.toFixed(1), real: true, closest: +closest.toFixed(2), by };
    });
    check(`the ${label} driver's hands stay on the ${label === 'taxi' ? 'wheel' : 'handlebars'} as they turn, the vehicle goes down the road, and no traffic drives into it`,
      watch.real && watch.worstGrip < 0.06 && watch.turned > 0.01 && watch.went > 15 && watch.closest > 0, watch);

    // The three views
    const views = {};
    for (const view of ['inside', 'chase', 'side']) {
      await page.evaluate((v) => window.game.roadRideExperience.setCameraView(v), view);
      await advance(page, 0.3);
      views[view] = await page.evaluate(() => {
        const g = window.game;
        const r = g.roadRideExperience;
        const v = r.ride;
        const cam = r.rideCamera;
        const THREE = window.game.modules.THREE;
        const box = new THREE.Box3().setFromObject(v.body);
        const inside = box.containsPoint(cam.position);
        const centre = box.getCenter(new THREE.Vector3());
        cam.updateMatrixWorld();
        const p = centre.clone().project(cam);
        // What the camera sees first in the vehicle's direction: the vehicle itself, not something in front of it
        const ray = new THREE.Raycaster();
        ray.setFromCamera(new THREE.Vector2(p.x, p.y), cam);
        const shown = (o) => { for (; o; o = o.parent) if (!o.visible) return false; return true; };
        const hits = ray.intersectObjects(r.group.children, true).filter((h) => shown(h.object) && !(h.object.material?.transparent));
        // Nothing that is not the vehicle (or the people in it) between the camera and the vehicle
        // (an open keke may be seen through: what is behind it is not in front of it)
        const entry = ray.ray.intersectBox(box, new THREE.Vector3());
        const reach = entry ? entry.distanceTo(cam.position) : Infinity;
        const isOurs = (o) => { for (; o; o = o.parent) if (o === v.body || o === v.passenger || o === v.driver?.root) return true; return false; };
        const ours = !!entry && !hits.some((h) => h.distance < reach - 0.05 && !isOurs(h.object));
        g.renderer.render(g.scene, cam);
        const all = g.renderer.info.render.calls;
        // The ride's own share, without the street it goes down (its traffic, people and stalls are on layer 1): the rest is what driving there costs
        cam.layers.disable(1);
        g.renderer.render(g.scene, cam);
        const calls = g.renderer.info.render.calls;
        cam.layers.enable(1);
        return { all, inside, onScreen: Math.abs(p.x) < 1 && Math.abs(p.y) < 1 && p.z < 1, ours, passengerShown: v.passenger.visible, calls };
      });
    }
    check(`the ${label}'s inside view is from a seat in it, with the player's own figure out of the way`, views.inside.inside && !views.inside.passengerShown, views.inside);
    check(`the ${label}'s chase and side views frame the vehicle from outside, nothing in front of it, the player seen riding`,
      ['chase', 'side'].every((v) => !views[v].inside && views[v].onScreen && views[v].ours && views[v].passengerShown), { chase: views.chase, side: views.side });
    check(`the ${label} ride stays light enough for a phone (under 220 draws a frame, but for the street's own traffic and people)`, Object.values(views).every((v) => v.calls < 220), Object.fromEntries(Object.entries(views).map(([k, v]) => [k, v.calls])));
    check(`the ${label} goes through the city's traffic and people, not an empty street`, views.chase.all > views.chase.calls, { all: views.chase.all, own: views.chase.calls });

    await page.evaluate(() => window.game.roadRideExperience.skipRide());
    const done = await playUntil(page, () => (!window.game.roadRideExperience.isActive && !window.game.rides.ride ? { shown: window.game.player.mesh.visible } : null), 20);
    await closeDialogs(page);
    check(`the ${label} ride ends with the player back on their feet`, done && done.shown, done);
  }
}
