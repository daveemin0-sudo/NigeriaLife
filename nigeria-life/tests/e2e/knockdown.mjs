// Knocked down: a car driven into someone at speed knocks them down (thrown on and clear of its line,
// falling, lying in the road), the people near come over and stand round them, the traffic stops
// short, and the driver is asked what they will do. A light knock and they get up, have words and
// go; a bad one and they stay down till the ambulance comes the way the car came: the paramedics
// lift them onto a stretcher and into the back, it drives off, and the driver pays the bill. Driving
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
    stretcher: !!help?.stretcher.visible, medics: help ? help.medics.filter((m) => m.handle && m.holder.visible).length : 0,
    card: document.getElementById('game-dialogue-overlay')?.innerText ?? null,
  };
});
const choose = (page, text) => page.evaluate((t) => [...document.querySelectorAll('#game-dialogue-overlay button')].find((b) => b.textContent.includes(t))?.click(), text);

export async function run(browser, check) {
  const ctx = await newPlayer(browser);
  const { page, log } = await open(ctx);
  await closeDialogs(page);
  await page.evaluate(() => { const be = window.game.hud.backend; be.data.bank.balance += 2_000_000; be.saveData(); });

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
  await choose(page, 'Call LASAMBUS');
  const coming = await playUntil(page, () => window.game.accidents.incidents[0]?.help?.stage === 'stopped' || null, 40);
  const arrived = await scene(page);
  check('knockdown: the ambulance comes and pulls up beside them, its paramedics with it',
    !!coming && arrived.ambulanceShown && arrived.ambulanceAt !== null && arrived.ambulanceAt < 9 && arrived.log.includes('player called'), arrived);
  // The paramedics at work: the stretcher out, them lifted onto it
  const carried = await playUntil(page, () => { const c = window.game.world.cityPopulation.casualty(window.__victim); return (c?.state === 'carried' && c.y > 0.5) || null; }, 20);
  const work = await scene(page);
  check('knockdown: the paramedics bring a stretcher and lift them onto it', !!carried && work.stretcher && work.medics === 2 && work.cas?.y > 0.5, work);
  const away = await playUntil(page, () => (window.game.accidents.incidents[0]?.log ?? []).includes('taken away') || null, 20);
  const after = await money(page);
  const gone = await scene(page);
  check('knockdown: they are put in the ambulance and taken away, and the driver pays the hospital bill (₦65,000)',
    !!away && gone.cas?.state === 'gone' && before.total - after.total === 65_000 && gone.log.includes('bill paid'), { gone, paid: before.total - after.total });
  const done = await playUntil(page, () => (window.game.accidents.incidents.length === 0 ? true : null), 40);
  const crowdBack = await page.evaluate(() => window.game.world.cityPopulation.watchersOf(window.__victim).filter((w) => w.here).length);
  check('knockdown: the ambulance drives off, and the people go back to what they were doing', !!done && crowdBack === 0, { done, crowdBack });

  // ------------------------------------------------------------------ The next call: the same crew goes out again (nothing new built)
  await closeDialogs(page);
  const firstCrew = await page.evaluate(() => { window.__crew = window.game.accidents.crews[0] ?? null; return !!window.__crew; });
  await knock(page, 9);
  await playUntil(page, () => (document.getElementById('game-dialogue-overlay')?.innerText.includes('Call LASAMBUS') ? true : null), 5);
  await choose(page, 'Call LASAMBUS');
  const again = await playUntil(page, () => { const h = window.game.accidents.incidents[0]?.help; return h?.stage === 'stopped' ? { same: h.crew === window.__crew } : null; }, 40);
  check('knockdown: the next call sends the same ambulance crew out again', firstCrew && again?.same === true, { firstCrew, again });
  await playUntil(page, () => (window.game.accidents.incidents.length === 0 ? true : null), 60);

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
