// Abuja's Wuse 2 places, all gone into: the five clubs on Ademola Crescent (each its own lit floor,
// DJ, bar and booths), Trukadero's bowling lanes, the phone plazas (Banex with its bureau) and City
// Park's garden. The barracks gate has a soldier who turns you back. Every airport's gates are named
// for where their flights go from that city, never for the city you are standing in.
import { open, newPlayer, closeDialogs, wait, playUntil, money } from './lib.mjs';

const SHOTS = process.env.SHOTS || null;
const ROOMS = ['moscow-underground', 'nightlife-345', 'hustle-bustle', 'cubana-lounge', 'play-imperial', 'trukadero', 'banex-plaza', 'emab-plaza', 'city-park-wuse'];

const tapDoor = (page, city, id) => page.evaluate(([c, id]) => {
  const g = window.game;
  if (g.world.cityManager.currentCityId !== c) g.arriveInCity(c);
  const o = g.world.cityManager.thingsIn(c).find((x) => x.id === id);
  if (!o) return null;
  g.world.skyEnvironment.setHour(21);
  g.player.stopMoving();
  g.player.mesh.position.set(o.interactionPoint.x, 0, o.interactionPoint.z);
  g.hud.hideInteractionCard();
  g.hud.showInteractionCard(o);
  const label = document.getElementById('card-action-btn')?.textContent ?? '';
  document.getElementById('card-action-btn')?.click();
  return label;
}, [city, id]);

const leave = async (page) => {
  await page.evaluate(() => { const g = window.game; if (g.world.interiorManager.currentInterior) g.world.interiorManager.exitCurrentInterior(g.player, g.cameraManager, g.hud, g.world); });
  await playUntil(page, () => (!window.game.world.interiorManager.currentInterior && !window.game.world.interiorManager.busy ? true : null), 20);
};

export async function run(browser, check) {
  const ctx = await newPlayer(browser);
  const { page, log } = await open(ctx, { w: 390, h: 780, life: true });
  await closeDialogs(page);
  await page.evaluate(() => { window.game.hud.backend.data.walletCash += 3_000_000; });

  const seen = [];
  for (const key of ROOMS) {
    const label = await tapDoor(page, 'abuja', `roadside-${key}`);
    await playUntil(page, () => (window.game.world.interiorManager.currentInterior && !window.game.world.interiorManager.busy && !window.game.world.interiorManager.isTransitioning ? true : null), 25);
    await wait(500);
    const r = await page.evaluate(() => {
      const g = window.game; const im = g.world.interiorManager;
      const acts = im.getActiveInteractiveObjects().map((o) => o.name);
      return { room: im.currentInterior?.name ?? null, acts };
    });
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/abuja-${key}.png` });
    seen.push({ key, label, room: r.room, n: r.acts.length, acts: r.acts.slice(0, 10) });
    await leave(page);
  }
  const rooms = seen.filter((s) => s.room && s.n >= 5);
  check('townnights: all nine Wuse 2 places are gone into, each a room with people and things to do', rooms.length === ROOMS.length, seen);

  const clubs = seen.slice(0, 5);
  check('townnights: every club has its dance floor, bar, a booth and the spray', clubs.every((c) => ['dance floor', 'The bar', 'booth', 'Spray'].every((w) => c.acts.some((a) => a.includes(w)))), clubs.map((c) => ({ key: c.key, acts: c.acts })));
  check('townnights: Banex has the bureau; Trukadero has the lanes and arcade; City Park has its tables and band',
    seen.find((s) => s.key === 'banex-plaza')?.acts.some((a) => /bureau/.test(a))
    && ['Bowl', 'arcade'].every((w) => seen.find((s) => s.key === 'trukadero')?.acts.some((a) => a.includes(w)))
    && ['garden table', 'band'].every((w) => seen.find((s) => s.key === 'city-park-wuse')?.acts.some((a) => a.includes(w))), seen.slice(5));

  // Dance at Cubana: the gate fee is paid and the night is had
  await tapDoor(page, 'abuja', 'roadside-cubana-lounge');
  await playUntil(page, () => (window.game.world.interiorManager.currentInterior && !window.game.world.interiorManager.busy ? true : null), 25);
  await wait(400);
  const m0 = await money(page);
  const fun0 = await page.evaluate(() => { window.game.hud.backend.modifyNeed('fun', -60); return window.game.hud.backend.getData().stats.fun; });
  await page.evaluate(() => {
    const g = window.game;
    const o = g.world.interiorManager.getActiveInteractiveObjects().find((x) => x.name.includes('dance floor'));
    g.player.stopMoving();
    g.hud.showInteractionCard(o);
    document.getElementById('card-action-btn')?.click();
  });
  await playUntil(page, () => ([...document.querySelectorAll('#game-dialogue-overlay button')].some((b) => /Pay the gate/.test(b.textContent)) ? true : null), 30);
  await page.evaluate(() => [...document.querySelectorAll('#game-dialogue-overlay button')].find((b) => /Pay the gate/.test(b.textContent))?.click());
  await playUntil(page, (total0) => { const d = window.game.hud.backend.getData(); return d.walletCash + d.bank.balance < total0 ? true : null; }, 20, m0.total);
  await playUntil(page, () => (!window.game.player.isBusy?.() ? true : null), 40);
  await wait(2000);
  const m1 = await money(page);
  const fun1 = await page.evaluate(() => window.game.hud.backend.getData().stats.fun);
  check('townnights: dancing at Cubana pays the ₦10,000 gate and lifts fun', m0.total - m1.total === 10_000 && fun1 > fun0, { paid: m0.total - m1.total, fun0, fun1 });
  await leave(page);

  // The National Mosque and the National Christian Centre: gone into, a service under way in each
  const worship = [];
  for (const [door, key] of [['abuja-mosque', 'abuja-national-mosque'], ['abuja-christian-centre', 'abuja-ecumenical-centre']]) {
    const label = await tapDoor(page, 'abuja', door);
    await playUntil(page, () => (window.game.world.interiorManager.currentInterior && !window.game.world.interiorManager.busy && !window.game.world.interiorManager.isTransitioning ? true : null), 25);
    await wait(2500);
    const r = await page.evaluate((k) => {
      const g = window.game;
      const site = g.modules.Worship?.get(k);
      return { room: g.world.interiorManager.currentInterior?.name ?? null, service: site ? JSON.stringify(site.state()).slice(0, 160) : null };
    }, key);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/abuja-${key}.png` });
    await leave(page);
    const out = await page.evaluate(() => { const p = window.game.player.mesh.position; return { x: +p.x.toFixed(1), z: +p.z.toFixed(1), city: window.game.world.cityManager.currentCityId }; });
    worship.push({ door, label, ...r, out });
  }
  check('townnights: the National Mosque and the National Christian Centre are gone into, a service under way in each, and left by their own steps in Abuja',
    /Go into the National Mosque/.test(worship[0].label ?? '') && worship[0].room === 'Abuja National Mosque' && !!worship[0].service
    && /Go into the National Christian Centre/.test(worship[1].label ?? '') && worship[1].room === 'National Christian Centre' && !!worship[1].service
    && worship.every((w) => w.out.city === 'abuja' && Math.abs(w.out.z + 25) < 3), worship);

  // Transcorp Hilton's lobby: real models, the piano, the pool out through the glass doors
  await tapDoor(page, 'abuja', 'roadside-transcorp-hilton');
  await playUntil(page, () => (window.game.world.interiorManager.currentInterior && !window.game.world.interiorManager.busy && !window.game.world.interiorManager.isTransitioning ? true : null), 25);
  await wait(3500);
  const hilton = await page.evaluate(() => {
    const names = new Set(); window.game.scene.traverseVisible((x) => { if (x.name?.startsWith('real:') && x.children.length > 1) names.add(x.name.slice(5)); });
    return { real: [...names], acts: window.game.world.interiorManager.getActiveInteractiveObjects().map((o) => o.name) };
  });
  check('townnights: Transcorp Hilton lobby has real models (grand piano, chandeliers, sofa, loveseat, palms), the piano to request a song, the pool out through the doors, seats to sit on',
    ['grand_piano', 'crystal_chandelier', 'sofa_emerald', 'velvet_looveseat', 'pachira_aquatica'].every((n) => hilton.real.includes(n)) && ['lobby piano', 'Out to the pool', 'Sit down'].every((w) => hilton.acts.some((a) => a.includes(w))), hilton);
  await leave(page);

  // The barracks: a soldier at the gate, not a dead "have a look"
  const gate = await tapDoor(page, 'abuja', 'abuja-mogadishu-cantonment');
  const said = await playUntil(page, () => document.getElementById('game-dialogue-overlay')?.innerText || null, 10);
  check('townnights: at Mogadishu Cantonment a soldier at the gate talks to you', /soldier/.test(gate ?? '') && /barracks/.test(said ?? ''), { gate, said });
  await closeDialogs(page);

  // The airport gates, named from each city
  const gates = {};
  for (const [city, door] of [['abuja', 'abuja-airport'], ['port_harcourt', 'ph-airport']]) {
    await tapDoor(page, city, door);
    await playUntil(page, () => (window.game.world.interiorManager.currentInterior && !window.game.world.interiorManager.busy ? true : null), 25);
    await wait(2600);
    gates[city] = await page.evaluate(() => window.game.world.interiorManager.getActiveInteractiveObjects().filter((o) => /^airport_flight_/.test(o.id)).map((o) => o.name));
    await leave(page);
  }
  check('townnights: Abuja\'s gates go to Lagos and Port Harcourt, Port Harcourt\'s to Lagos and Abuja; none to the city you are in',
    gates.abuja?.join('|') === 'Gate 1: to Lagos|Gate 2: to Port Harcourt' && gates.port_harcourt?.join('|') === 'Gate 1: to Lagos|Gate 2: to Abuja', gates);

  // Port Harcourt's Forces Avenue: Hotel Presidential (check-in and a key card), the lounge,
  // Mama Ibinabo's soups, Isaac Boro Park
  const ph = [];
  let real = [];
  for (const key of ['ph-presidential-town-hotel', 'garden-city-lounge', 'mama-ibinabo', 'isaac-boro-park']) {
    const label = await tapDoor(page, 'port_harcourt', `roadside-${key}`);
    await playUntil(page, () => (window.game.world.interiorManager.currentInterior && !window.game.world.interiorManager.busy && !window.game.world.interiorManager.isTransitioning ? true : null), 25);
    await wait(500);
    const r = await page.evaluate(() => {
      const g = window.game; const im = g.world.interiorManager;
      return { room: im.currentInterior?.name ?? null, city: g.world.cityManager.currentCityId, acts: im.getActiveInteractiveObjects().map((o) => o.name) };
    });
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/ph-${key}.png` });
    if (key === 'ph-presidential-town-hotel') { await wait(3000); real = await page.evaluate(() => { const names = new Set(); window.game.scene.traverseVisible((x) => { if (x.name?.startsWith('real:') && x.children.length > 1) names.add(x.name.slice(5)); }); return [...names]; }); }
    ph.push({ key, label, ...r, acts: r.acts.slice(0, 30) });
    await leave(page);
  }
  const has = (key, words) => words.every((w) => ph.find((p) => p.key === key)?.acts.some((a) => a.includes(w)));
  check('townnights: Port Harcourt\'s Hotel Presidential has its reception, your room, the buffet and the pool bar',
    ph[0].room === 'Hotel Presidential' && has('ph-presidential-town-hotel', ['Reception', 'Your room', 'buffet', 'pool bar']), ph[0]);
  check('townnights: Hotel Presidential lobby is furnished with real models: chandeliers, the emerald sofa, armchairs, a loveseat, palms', ['crystal_chandelier', 'sofa_emerald', 'armchair', 'velvet_looveseat', 'pachira_aquatica', 'bar_stool'].every((n) => real.includes(n)), real);
  check('townnights: the Garden City Lounge, Mama Ibinabo\'s and Isaac Boro Park are each gone into, in Port Harcourt, with their own things to do',
    ph.every((p) => p.room && p.city === 'port_harcourt') && has('garden-city-lounge', ['dance floor', 'booth']) && has('mama-ibinabo', ['Fisherman soup', 'Bole']) && has('isaac-boro-park', ['statue', 'evening walk']), ph.slice(1));
  const back = await page.evaluate(() => { const p = window.game.player.mesh.position; return { x: p.x, z: p.z, city: window.game.world.cityManager.currentCityId }; });
  check('townnights: out of Isaac Boro Park the player is at its gate on Forces Avenue, still in Port Harcourt', back.city === 'port_harcourt' && Math.hypot(back.x + 118, back.z - 15.2) < 4, back);

  // Uniport: gone into; sitting in on the lecture teaches something
  const uLabel = await tapDoor(page, 'port_harcourt', 'ph-uniport');
  await playUntil(page, () => (window.game.world.interiorManager.currentInterior && !window.game.world.interiorManager.busy && !window.game.world.interiorManager.isTransitioning ? true : null), 25);
  await wait(500);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/ph-uniport.png` });
  const a0 = await page.evaluate(() => window.game.hud.backend.getData().skills?.academics ?? 1);
  const uni = await page.evaluate(() => {
    const g = window.game; const im = g.world.interiorManager;
    const acts = im.getActiveInteractiveObjects().map((o) => o.name);
    const o = im.getActiveInteractiveObjects().find((x) => x.name.includes('lecture'));
    g.player.stopMoving(); g.hud.showInteractionCard(o); document.getElementById('card-action-btn')?.click();
    return { room: im.currentInterior?.name, acts };
  });
  await playUntil(page, () => document.getElementById('game-dialogue-overlay')?.innerText || null, 10);
  await page.evaluate(() => [...document.querySelectorAll('#game-dialogue-overlay button')].find((b) => /take notes/.test(b.textContent))?.click());
  await playUntil(page, () => ((window.game.hud.backend.getData().skills?.academics ?? 1) > 1 ? true : null), 25);
  const a1 = await page.evaluate(() => window.game.hud.backend.getData().skills?.academics ?? 1);
  check('townnights: Uniport is gone into (lecture, union canteen, notice board, bookshop) and sitting in on the lecture raises academics',
    /Go into Uniport/.test(uLabel ?? '') && uni.room === 'University of Port Harcourt' && ['lecture', 'canteen', 'notice board', 'bookshop'].every((w) => uni.acts.some((a) => a.includes(w))) && a1 > a0, { uLabel, uni, a0, a1 });
  await leave(page);

  // The refinery gate: its own talk, with the valve-and-tanker game
  const ref = await tapDoor(page, 'port_harcourt', 'ph-refinery-complex');
  const refSaid = await playUntil(page, () => document.getElementById('game-dialogue-overlay')?.innerText || null, 10);
  check('townnights: the refinery gate offers the shift and the valve-and-tanker game', /Enter Refinery/.test(ref ?? '') && /Calibrate Cracking Valves/.test(refSaid ?? ''), { ref, refSaid: refSaid?.slice(0, 300) });
  await closeDialogs(page);

  check('townnights: no errors in the page', log.errors.length === 0, log.errors.slice(0, 5));
}
