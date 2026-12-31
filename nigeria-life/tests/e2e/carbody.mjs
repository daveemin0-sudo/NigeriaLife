// Cars have weight (plan R4.1): the body dips under braking, leans out in a bend and settles on its springs,
// while the wheels stay on the road. A knock throws the body and is felt through the camera. Checked for the
// sedan, the SUV, the danfo and the sports car, on an empty road (no walls, no traffic), driven by the game's
// own vehicle step.
import { open, newPlayer, closeDialogs } from './lib.mjs';

const KINDS = ['sedan', 'suv', 'danfo', 'sports_car'];
const deg = (r) => +(r * 180 / Math.PI).toFixed(2);

export async function run(browser, check) {
  const ctx = await newPlayer(browser);
  const { page, log } = await open(ctx, { w: 360, h: 800 });
  await closeDialogs(page);

  for (const kind of KINDS) {
    const r = await page.evaluate((kind) => {
      const g = window.game;
      const v = g.world.vehicles.drivableVehicles.find((c) => c.type === kind);
      if (!v) return null;
      if (g.player.isDriving) g.exitVehicle();
      g.player.stopMoving();
      g.player.mesh.position.copy(v.mesh.position);
      g.enterVehicle(v);
      const V = v.constructor;
      // (on a flat empty field, wherever the city has put its kerbs and barriers)
      const names = ['solids', 'kerbs', 'water', 'onRoad'];
      const saved = names.map((n) => V[n]);
      names.forEach((n) => { V[n] = null; });
      V.ignoreBodies = true;
      const dt = 1 / 60;
      const reset = (speed) => {
        v.mesh.position.set(0, 0, -400);
        v.mesh.rotation.y = 0;
        v.currentSpeed = speed;
        v.steerInput = 0;
        v.velocityDirection.set(0, 1);
        for (let i = 0; i < 90; i++) { v.currentSpeed = speed; v.update(dt, {}); }
      };
      // Each wheel's height in the world, against the car's own height
      const wheelDrop = () => {
        const p = new v.mesh.position.constructor();
        return v.wheels.map((w) => w.getWorldPosition(p).y - v.mesh.position.y);
      };

      // 1. Full braking from 50 km/h, then a second after the stop
      reset(13.9);
      const level = wheelDrop();
      let dip = 0;
      let wheelMove = 0;
      let t = 0;
      while (v.currentSpeed > 0.05 && t < 6) {
        v.update(dt, { s: true });
        t += dt;
        dip = Math.max(dip, v.pitch);
        const now = wheelDrop();
        v.mesh.updateMatrixWorld(true);
        wheelMove = Math.max(wheelMove, ...now.map((y, i) => Math.abs(y - level[i])));
      }
      const stopAfter = +t.toFixed(2);
      // Off the brake once stopped (held on, it would start to reverse)
      for (let i = 0; i < 60; i++) { v.currentSpeed = 0; v.update(dt, {}); }
      const settled = Math.abs(v.pitch);

      // 2. A steady bend: the speed that gives about 0.5 g with the wheel held over
      let bend = null;
      for (const speed of [3, 4, 5, 6, 7, 9, 11, 13]) {
        reset(speed);
        let roll = 0, lateral = 0, last = v.mesh.rotation.y;
        for (let i = 0; i < 150; i++) {
          v.currentSpeed = speed;
          v.update(dt, { d: true });
          const yawRate = (v.mesh.rotation.y - last) / dt;
          last = v.mesh.rotation.y;
          if (i > 110) { roll = v.roll; lateral = Math.abs(speed * yawRate); }
        }
        const g05 = Math.abs(lateral - 4.9);
        if (!bend || g05 < bend.off) bend = { speed, roll, lateral, off: g05 };
      }

      // 3. A knock on the front throws the body back on its springs, and the camera feels it
      reset(0);
      const before = v.pitch;
      g.cameraManager.shakeLeft = 0;
      const camBefore = 0;
      v.impact('front', 9, false);
      let thrown = 0;
      for (let i = 0; i < 20; i++) { v.update(dt, {}); thrown = Math.max(thrown, Math.abs(v.pitch - before)); }
      const shook = g.cameraManager.shakeLeft > camBefore;

      names.forEach((n, i) => { V[n] = saved[i]; });
      V.ignoreBodies = false;
      return { stopAfter, dip, settled, wheelMove, bend, thrown, shook };
    }, kind);
    if (!r) { check(`carbody: ${kind} is in the street`, false, null); continue; }
    check(`carbody: ${kind}: under full braking from 50 km/h the nose dips 1 to 4 degrees, and is level again within 1 s of the stop`,
      deg(r.dip) >= 1 && deg(r.dip) <= 4 && deg(r.settled) < 0.25, { dip: deg(r.dip), settledAfter1s: deg(r.settled), stopAfter: r.stopAfter });
    check(`carbody: ${kind}: the wheels stay on the road while the body dips over them (each within 1 cm)`, r.wheelMove < 0.01, { wheelMove: +r.wheelMove.toFixed(4) });
    check(`carbody: ${kind}: in a steady bend at about 0.5 g the body leans out 1 to 5 degrees`,
      Math.abs(r.bend.lateral - 4.9) < 1.6 && deg(Math.abs(r.bend.roll)) >= 1 && deg(Math.abs(r.bend.roll)) <= 5, { lateralG: +(r.bend.lateral / 9.81).toFixed(2), roll: deg(r.bend.roll), speed: r.bend.speed });
    check(`carbody: ${kind}: a knock throws the body on its springs and is felt through the camera`, deg(r.thrown) > 0.5 && r.shook, { thrown: deg(r.thrown), shook: r.shook });
  }
  check('carbody: no errors in the page', log.errors.length === 0, log.errors.slice(0, 4));
  await ctx.close();
}
