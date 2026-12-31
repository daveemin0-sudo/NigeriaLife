// Knocked down: a car driven into someone at speed knocks them down (thrown on and clear of its line,
// falling, lying in the road), the people near come over and stand round them, the traffic stops
// short, and the driver is asked what they will do. A light knock and they get up, have words and
// go; a bad one and they stay down till the ambulance comes along the road: its back doors open, the
// paramedics bring the stretcher out, lift them onto it and load them in, the doors shut, and it takes
// the roads to a hospital, where they are wheeled in; the driver pays the bill. Driving
// off from someone left lying is a hit and run: witnesses give the plate and the police come.
import { open, newPlayer, closeDialogs, advance, wait, playUntil, money } from './lib.mjs';

/** Puts someone out walking in Broad Street's carriageway and drives the sedan up the road into them at `speed` m/s */
const knock = (page, speed) => page.evaluate((speed) => {
  const g = window.game;
  const crowd = g.world.cityPopulation;
  g.world.skyEnvironment.setHour(13);
  const veh = g.world.vehicles.drivableVehicles.find((v) => v.type === 'sedan');
  if (g.player.currentVehicle !== veh) {
    if (g.player.isDriving) g.exitVehicle();
    g.player.stopMoving();
    g.player.mesh.position.copy(veh.mesh.position);
    g.enterVehicle(veh);
  }
  const v = g.player.currentVehicle;
  const a = crowd.agents.find((p, i) => p.mode === 'walk' && !p.away && !p.down && !p.watch && p.gone === undefined && !p.boarding && p.stallOf === undefined && crowd.isOut(p, i) && (!p.life || p.life.state === 'stroll' || p.life.state === 'going'));
  // Standing still in the road, the car coming up behind them
  a.x = 2.2; a.z = -30; a.ox = a.oz = 0; a.speed = 0.0001;
  v.mesh.position.set(2.2, 0, -30 - (speed >= 7 ? 8 : 3.4));
  v.mesh.rotation.y = 0;
  v.currentSpeed = speed;
  v.velocityDirection?.set(0, 1);
  // The run up on an empty road (the traffic comes back after)
  const V = v.constructor;
  const saved = [V.roads, V.kerbs, V.solids];
  V.roads = null; V.kerbs = () => null; V.solids = () => null;
  const ts = g.world.trafficSpawner;
  const cars = ts.cars;
  ts.cars = () => {};
  let speedAtHit = 0;
  for (let i = 0; i < 150 && !a.down; i++) {
    speedAtHit = Math.abs(v.currentSpeed);
    v.update(1 / 60, { w: true });
  }
  [V.roads, V.kerbs, V.solids] = saved;
  ts.cars = cars;
  window.__victim = a.id;
  const box = { x: v.mesh.position.x, halfWidth: 0.9 };
  return {
    id: a.id, down: !!a.down, bad: a.down?.bad ?? null, speedAtHit: +speedAtHit.toFixed(1), speedAfter: +Math.abs(v.currentSpeed).toFixed(1),
    thrown: a.down ? +(a.down.tz - a.down.sz).toFixed(2) : null, clear: a.down ? +Math.abs(a.down.tx - box.x).toFixed(2) : null,
    incidents: g.accidents.incidents.length, told: document.body.innerText.match(/knocked someone down|You hit someone/)?.[0] ?? null,
  };
}, speed);

const scene = (page) => page.evaluate(() => {
  const g = window.game;
  const crowd = g.world.cityPopulation;
  const id = window.__victim;
  const cas = crowd.casualty(id);
  const inc = g.accidents.incidents.find((i) => i.id === id) ?? null;
  const help = inc?.help ?? null;
  const watchers = crowd.watchersOf(id);
  const round = cas ? watchers.filter((w) => w.here && Math.hypot(w.x - cas.x, w.z - cas.z) < 4.5).length : 0;
  // The model drawn for them, and how high its head is (lying: near the road)
  const handle = crowd.models.handleOf(id);
  let headY = null;
  if (handle) {
    let head = null;
    handle.root.traverse((o) => { if (!head && /^head$/i.test(o.name)) head = o; });
    if (head) headY = +head.getWorldPosition(head.position.clone()).y.toFixed(2);
  }
  const amb = help?.ambulance.group.position;
  return {
    cas, log: inc?.log ?? null, over: !inc, watchers: watchers.length, round, headY, drawn: !!handle,
    onRoad: !!cas && crowd.onRoad.some((p) => Math.hypot(p.x - (cas.x), p.z - (cas.z)) < 1.2),
    stage: help?.stage ?? null, ambulanceAt: amb && cas ? +Math.hypot(amb.x - cas.x, amb.z - cas.z).toFixed(1) : null,
    ambulanceShown: !!help && g.accidents.group.children.includes(help.ambulance.group),
    stretcher: !!help?.crew.stretcher.group.visible, medics: help ? help.medics.filter((m) => m.handle && m.holder.visible).length : 0,
    card: document.getElementById('game-dialogue-overlay')?.innerText ?? null,
  };
});
/** Every frame of the rescue noted as it plays: the doors, the stretcher, how far the person moves, whether the van is on the road */
const watch = (page) => page.evaluate(() => {
  const g = window.game;
  const w = (window.__watch = { shutAndOut: 0, step: 0, lift: 0, van: 0, offRoad: 0, driven: 0, turned: 0, doors: 0, last: null, lastVan: null, stages: [], hospital: null });
  const update = g.accidents.update;
  window.__inc = g.accidents.incidents[0];
  g.accidents.update = function (delta) {
    update.call(this, delta);
    const help = this.calls[0];
    if (!help || delta <= 0) return;
    const key = help.stage === 'stopped' || help.stage === 'arrived' ? `${help.stage}:${help.step}` : help.stage;
    if (w.stages[w.stages.length - 1] !== key) w.stages.push(key);
    w.hospital = help.hospital?.name ?? w.hospital;
    w.doors = Math.max(w.doors, help.ambulance.doorsOpen);
    const van = help.ambulance.group;
    const c = g.world.cityPopulation.casualty(window.__victim);
    // Is the stretcher out past the back of the van?
    const s = help.crew.stretcher.group;
    const behind = (s.position.x - van.position.x) * Math.sin(van.rotation.y) + (s.position.z - van.position.z) * Math.cos(van.rotation.y);
    if (s.visible && behind < -2.2 && help.ambulance.doorsOpen < 0.6) w.shutAndOut++;
    if (c && (c.state === 'lying' || c.state === 'carried')) {
      if (w.last && help.stage !== 'leaving') {
        w.step = Math.max(w.step, Math.hypot(c.x - w.last.x, c.z - w.last.z) / delta);
        w.lift = Math.max(w.lift, Math.abs(c.y - w.last.y) / delta);
      }
      w.last = { x: c.x, y: c.y, z: c.z };
    }
    if (help.stage === 'coming' || help.stage === 'leaving') {
      const { x, z } = van.position;
      if (w.lastVan) {
        w.van = Math.max(w.van, Math.hypot(x - w.lastVan.x, z - w.lastVan.z) / delta);
        w.turned = Math.max(w.turned, Math.abs(Math.atan2(Math.sin(van.rotation.y - w.lastVan.yaw), Math.cos(van.rotation.y - w.lastVan.yaw))) / delta);
        if (help.stage === 'leaving') w.driven += Math.hypot(x - w.lastVan.x, z - w.lastVan.z);
      }
      w.lastVan = { x, z, yaw: van.rotation.y };
      if (!this.hooks.canDrive(x, z)) {
        w.offRoad++;
        w.offAt ??= [help.stage, +x.toFixed(1), +z.toFixed(1)];
      }
    }
  };
});
const choose = (page, text) => page.evaluate((t) => [...document.querySelectorAll('#game-dialogue-overlay button')].find((b) => b.textContent.includes(t))?.click(), text);

export async function run(browser, check) {
  const ctx = await newPlayer(browser);
  const { page, log } = await open(ctx);
  await closeDialogs(page);
  // (nothing here is looked at: played without drawing, which a slow machine gets through in time)
  await page.evaluate(() => { window.game.render = () => {}; const be = window.game.hud.backend; be.data.bank.balance += 2_000_000; be.saveData(); });

  // ------------------------------------------------------------------ A bad knock: down, the crowd, the ambulance
  const hit = await knock(page, 9);
  check('knockdown: a car driven into someone at about 30 km/h knocks them down (a bad knock), and the driver is told',
    hit.down && hit.bad === true && hit.speedAtHit >= 7 && hit.incidents === 1 && !!hit.told, hit);
  check('knockdown: they are thrown on along the car\'s way and out clear of its line, and the car is slowed, not stopped dead',
    hit.thrown > 1.5 && hit.clear > 1.3 && hit.speedAfter > 1, hit);
  await advance(page, 3.5);
  const lying = await scene(page);
  check('knockdown: they are drawn lying in the road (the full model, its head near the ground), and the traffic stops for them',
    lying.cas?.state === 'lying' && lying.drawn && lying.headY !== null && lying.headY < 0.7 && lying.onRoad, lying);
  const gathered = await playUntil(page, () => {
    const crowd = window.game.world.cityPopulation;
    const cas = crowd.casualty(window.__victim);
    const here = crowd.watchersOf(window.__victim).filter((w) => w.here && Math.hypot(w.x - cas.x, w.z - cas.z) < 4.5).length;
    return here >= 4 ? here : null;
  }, 20);
  check('knockdown: the people near run over and stand round them', (gathered ?? 0) >= 4, { gathered });
  const asked = await scene(page);
  check('knockdown: the driver is asked: call the ambulance (and pay the bill) or drive off',
    /Call LASAMBUS/.test(asked.card ?? '') && /Drive off/.test(asked.card ?? '') && /65,000/.test(asked.card ?? ''), asked.card);

  const before = await money(page);
  await watch(page);
  await choose(page, 'Call LASAMBUS');
  const coming = await playUntil(page, () => window.game.accidents.incidents[0]?.help?.stage === 'stopped' || null, 40);
  const arrived = await scene(page);
  check('knockdown: the ambulance comes and pulls up beside them, its paramedics with it',
    !!coming && arrived.ambulanceShown && arrived.ambulanceAt !== null && arrived.ambulanceAt < 9 && arrived.log.includes('player called'), arrived);
  // The paramedics at work: the stretcher out, them lifted onto it
  const carried = await playUntil(page, () => { const c = window.game.world.cityPopulation.casualty(window.__victim); return (c?.state === 'carried' && c.y > 0.5) || null; }, 45);
  const work = await scene(page);
  check('knockdown: the paramedics bring a stretcher and lift them onto it', !!carried && work.stretcher && work.medics === 2 && work.cas?.y > 0.5, work);
  const away = await playUntil(page, () => window.__inc.log.includes('taken away') || null, 45);
  const after = await money(page);
  const gone = await scene(page);
  const billed = await page.evaluate(() => window.__inc.log.includes('bill paid'));
  check('knockdown: they are put in the ambulance and taken away, and the driver pays the hospital bill (₦65,000)',
    !!away && gone.cas?.state === 'carried' && before.total - after.total === 65_000 && billed, { gone, billed, paid: before.total - after.total });
  const done = await playUntil(page, () => (window.game.accidents.incidents.length === 0 ? true : null), 40);
  const crowdBack = await page.evaluate(() => window.game.world.cityPopulation.watchersOf(window.__victim).filter((w) => w.here).length);
  check('knockdown: the ambulance drives off, and the people go back to what they were doing', !!done && crowdBack === 0, { done, crowdBack });
  const delivered = await playUntil(page, () => (window.game.world.cityPopulation.casualty(window.__victim)?.state === 'gone' ? true : null), 90);
  const seen = await page.evaluate(() => { const { last, lastVan, ...rest } = window.__watch; return rest; });
  check('knockdown: the back doors are open before the stretcher comes out, and it all goes in order', seen.doors > 0.95 && seen.shutAndOut === 0
    && ['coming', 'stopped:open', 'stopped:out', 'stopped:over', 'stopped:kneel', 'stopped:see', 'stopped:lift', 'stopped:raise', 'stopped:cover', 'stopped:back', 'stopped:in', 'stopped:climb', 'stopped:shut', 'leaving'].every((s, i) => seen.stages[i] === s), seen);
  check('knockdown: they are carried, never jump: they go no faster than a brisk walk, and are lifted gently', seen.step < 2.4 && seen.lift < 1.2, { step: seen.step, lift: seen.lift });
  check('knockdown: the ambulance keeps to the road, all the way to a hospital, and they are wheeled in there',
    !!delivered && /hospital/i.test(seen.hospital ?? '') && seen.driven > 40 && seen.offRoad === 0 && seen.van < 19 && seen.turned < 1.4 && seen.stages.includes('arrived:ward'), seen);

  // ------------------------------------------------------------------ The next call: the same crew goes out again (nothing new built)
  await closeDialogs(page);
  const firstCrew = await page.evaluate(() => { const a = window.game.accidents; window.__crew = a.crews[0] ?? a.calls[0]?.crew ?? null; return !!window.__crew; });
  await knock(page, 9);
  await playUntil(page, () => (document.getElementById('game-dialogue-overlay')?.innerText.includes('Call LASAMBUS') ? true : null), 5);
  await choose(page, 'Call LASAMBUS');
  const again = await playUntil(page, () => { const h = window.game.accidents.incidents[0]?.help; return h?.stage === 'stopped' ? { same: h.crew === window.__crew } : null; }, 60);
  check('knockdown: the next call sends the same ambulance crew out again', firstCrew && again?.same === true, { firstCrew, again });
  await playUntil(page, () => (window.game.accidents.incidents.length === 0 ? true : null), 90);

  // ------------------------------------------------------------------ A light knock: up again, words, gone
  await closeDialogs(page);
  const light = await knock(page, 4.5);
  check('knockdown: at walking-and-a-bit speed it is a light knock', light.down && light.bad === false, light);
  const offered = await playUntil(page, () => document.getElementById('game-dialogue-overlay')?.innerText ?? null, 5);
  check('knockdown: after a light knock the driver can give money for drugs, say sorry, or drive off',
    /drugs/.test(offered ?? '') && /sorry/.test(offered ?? '') && /Drive off/.test(offered ?? ''), offered);
  const m0 = await money(page);
  await choose(page, 'drugs');
  const m1 = await money(page);
  const stood = await playUntil(page, () => window.game.world.cityPopulation.casualty(window.__victim)?.state === 'standing' || null, 20);
  const walked = await playUntil(page, () => (window.game.world.cityPopulation.casualty(window.__victim) === null ? true : null), 20);
  check('knockdown: they take the ₦5,000, get up, have their say, and walk on', m0.total - m1.total === 5_000 && !!stood && !!walked, { paid: m0.total - m1.total, stood, walked });
  await playUntil(page, () => (window.game.accidents.incidents.length === 0 ? true : null), 20);

  // ------------------------------------------------------------------ Driving off: a hit and run
  await closeDialogs(page);
  const run = await knock(page, 9);
  await playUntil(page, () => (document.getElementById('game-dialogue-overlay')?.innerText.includes('Drive off') ? true : null), 5);
  await choose(page, 'Drive off');
  const fled = await scene(page);
  // The police come on the real clock (witnesses, then the patrol van)
  await wait(9500);
  const held = await page.evaluate(() => { const P = window.game.modules.Police.get(); return { custody: P.custody()?.offence ?? null, record: P.record().map((r) => r.offence) }; });
  check('knockdown: driving off from someone left lying is a hit and run: the crowd shouts, and the police come and lock the driver up',
    run.bad && fled.log?.includes('fled') && held.custody === 'hit-and-run' && held.record.includes('hit-and-run'), { log: fled.log, held });

  check('knockdown: no errors in the page', log.errors.length === 0, log.errors.slice(0, 5));
  await ctx.close();
}
