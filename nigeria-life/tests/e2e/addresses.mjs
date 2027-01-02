// Everywhere in Lagos by name or address: "Where to?", the big map's search and the phone's Ride app find the
// player's own houses, every area, street, plot and house number, and the way there is shown, at the wheel, on
// foot and by bus. And, at a computer, how to change the view is said once, the first time in a car.
//
//   LIFE_FILE   a real saved life to do it with (default: a small one made here). Never commit one.
import fs from 'node:fs';
import { open, newPlayer, playUntil, advance, wait } from './lib.mjs';

const MAIN = 'local:main';
const title = (id) => ({ assetId: id, ownerId: MAIN });
const house = (plotId, x, z) => ({ plotId, typeId: 'duplex', x, z, turns: 0, builderId: MAIN, cost: 1, hoursNeeded: 14, startedAt: 1 });
const MADE = {
  nigeria_life_account_data_v1: JSON.stringify({ schemaVersion: 5, id: 'usr_eko_001', username: 'Ada', walletCash: 90_000, bank: { accountNumber: '1', bankName: 'B', balance: 9_000_000 }, businesses: [{ id: 'reg_ada', name: 'Ada Stores', owned: true, cityId: 'lagos', districtId: 'Banana Island', streetPosition: { x: 96, y: 0, z: 64 } }], worldState: { cityId: 'lagos', x: -9, z: 40, rotationY: 0, hour: 12, day: 9 } }),
  nigeria_life_character_v2: JSON.stringify({ name: 'Ada' }),
  nigeria_life_world_registry_v1: JSON.stringify({
    version: 1, serial: 9, rev: 12, players: {}, listings: {}, negotiations: {}, sales: [], payouts: {}, tenancies: {}, fittings: {},
    titles: Object.fromEntries(['vehicle:car_1', 'plot:lag-banana-w1', 'plot:lag-banana-e2', 'plot:lag-odunlami-w2', 'plot:phc-aba-w2'].map((id) => [id, title(id)])),
    buildings: { 'lag-banana-w1': house('lag-banana-w1', 500.5, -834), 'phc-aba-w2': house('phc-aba-w2', -25, 54) },
    vehicles: { car_1: { id: 'car_1', modelId: 'camry', condition: 99, mileage: 1, plate: 'LAG-111-AA', boughtNewAt: 1, fuel: 60, parkedAt: { x: 16, z: 490, yaw: 0, city: 'lagos' } } },
  }),
};

const rows = (page) => page.evaluate(() => [...document.querySelectorAll('.goto-row')].map((r) => ({ name: r.querySelector('strong').textContent, where: r.querySelector('em')?.textContent ?? '' })));
/** Opens "Where to?" and types */
const ask = async (page, text) => {
  await page.evaluate(() => { window.game.goTo.close(); window.game.goTo.open(); });
  await page.type('.goto-sheet input', text);
  await wait(150);
  return rows(page);
};
const press = (page, selector) => page.evaluate((s) => { const el = document.querySelector(s); el?.click(); return !!el; }, selector);

export async function run(browser, check) {
  const life = process.env.LIFE_FILE ? JSON.parse(fs.readFileSync(process.env.LIFE_FILE, 'utf8')) : MADE;
  const before = `if (!sessionStorage.__life) { sessionStorage.__life = 1; const d = ${JSON.stringify(life)}; for (const k in d) localStorage.setItem(k, typeof d[k] === 'string' ? d[k] : JSON.stringify(d[k])); }`;
  const ctx = await newPlayer(browser);
  const { page, log } = await open(ctx, { w: 360, h: 664, before });
  const put = (x, z) => page.evaluate(async (px, pz) => {
    const g = window.game;
    const rooms = g.world.interiorManager;
    if (rooms.isPlayerInside()) await rooms.exitCurrentInterior(g.player, g.cameraManager, g.hud, g.world);
    g.player.mesh.position.set(px, 0, pz);
    await g.advance(0.3);
  }, x, z);
  await put(-9, 40);

  // ------------------------------------------------------------------ The book
  const own = await page.evaluate(() => window.game.addresses.mine().map((p) => ({ name: p.name, where: p.where, away: p.away })));
  const titles = await page.evaluate(() => Object.entries(window.game.registry.peek().titles).filter(([id, t]) => id.startsWith('plot:') && t.ownerId === 'local:main').map(([id]) => window.game.land.plot(id.slice(5)).name).sort());
  check('addresses: every house and plot the player owns is in the list, another city\'s marked as away', titles.length > 2 && titles.every((name) => own.some((p) => p.name === name)) && own.some((p) => p.away === 'port_harcourt'), { titles, own });

  const kiosks = await page.evaluate(() => window.game.addresses.mine().filter((p) => p.id.startsWith('reg_')).map((p) => [p.name, p.x, p.z]));
  check('addresses: a business registered on Banana Island is where its kiosk stands, whatever an old save says', kiosks.length > 0 && kiosks.every(([, x, z]) => x === 502 && z === -571.5), kiosks);

  const book = await page.evaluate(() => {
    const g = window.game;
    const A = g.addresses;
    const at = g.player.position;
    const first = (t) => A.find(t, at)[0]?.name ?? null;
    const wanted = { 'Banana Island': 'Banana Island', 'banana island, ikoyi': 'Banana Island', '1 banana island rd': '1 Banana Island Road', '12A Kakawa St': '12A Kakawa Street', 'no 45 allen avenue': '45 Allen Avenue', '3 coral close': '3 Coral Close', 'bourdilon road': 'Bourdillon Road', ikate: 'Ikate Elegushi', agungi: 'Agungi', costain: 'Costain', 'chevron drive': 'Chevron Drive', quilox: 'Quilox Nightclub', '49 aba': '49 Aba Road', '300 lekki-epe expressway': '300 Lekki-Epe Expressway' };
    const wrong = Object.entries(wanted).filter(([t, name]) => first(t) !== name).map(([t]) => `${t}: ${first(t)}`);
    // The land, the areas, the streets and the plots: each has a name, a line under it and a way by road
    const all = A.book().list.map((e) => e.place).filter((p) => !p.away);
    const roads = () => g.world.vehicles.drivableVehicles[0].constructor.roads();
    const noWay = all.filter((p) => !g.routeGuide.start(roads, { x: -4.9, z: 0 }, p, p.name)).map((p) => p.name);
    g.routeGuide.stop();
    // Any number on any street is a spot on that street, and off its carriageway
    const numbers = A.book().numbers;
    const astray = [];
    let asked = 0;
    for (const { name } of numbers.names()) {
      const last = numbers.last(name);
      for (const n of [1, 2, Math.ceil(last / 3), Math.ceil(last / 2), last].filter((k) => k > 0 && k <= last)) {
        asked++;
        const door = numbers.find(String(n), name);
        if (!door || !g.routeGuide.start(roads, { x: -4.9, z: 0 }, door, door.label)) astray.push(`${n} ${name}`);
      }
    }
    g.routeGuide.stop();
    const t = performance.now();
    for (const q of Object.keys(wanted)) A.find(q, at);
    return { wrong, blank: all.filter((p) => !p.where).map((p) => p.name), noWay, astray, asked, places: all.length, each: (performance.now() - t) / Object.keys(wanted).length };
  });
  check('addresses: areas, streets, plots, estate houses and house numbers are found as people type them', !book.wrong.length, book.wrong);
  check(`addresses: all ${book.places} places and ${book.asked} house numbers have a way by road, and say where they are`, !book.noWay.length && !book.astray.length && !book.blank.length && book.places > 250, { noWay: book.noWay, astray: book.astray.slice(0, 9), blank: book.blank });
  check('addresses: a search takes less than a frame', book.each < 16, book.each);

  // ------------------------------------------------------------------ Where to?
  await page.evaluate(() => window.game.goTo.open());
  await wait(300);
  const opened = await rows(page);
  const next = await page.evaluate(() => [...document.querySelectorAll('.goto-title')].map((t) => t.textContent));
  check('addresses: "Where to?" opens on home, the player\'s houses and land, and the doors next to them', opened[0]?.name === 'Home' && /Banana Island Road/.test(opened[0].where) && next.includes('Your houses, land and businesses') && next.includes('Next to you'), { opened: opened.slice(0, 9), next });
  const none = await ask(page, 'zzzz');
  check('addresses: a name that is nowhere says so', !none.length && await page.evaluate(() => /Nothing called "zzzz"/.test(document.querySelector('.goto-list').textContent)), none);

  // On foot and far off: the ways there
  await ask(page, '1 banana island road');
  await press(page, '.goto-row');
  await wait(150);
  const ways = await page.evaluate(() => [...document.querySelectorAll('[data-way]')].map((w) => w.dataset.way));
  check('addresses: on foot, a place a long way off offers walking, the player\'s car, a bus, a keke and a cab', ['walk', 'drive', 'danfo', 'keke', 'taxi'].every((w) => ways.includes(w)), ways);
  await press(page, '[data-way="walk"]');
  await advance(page, 0.5);
  const walk = await page.evaluate(async () => {
    const g = window.game;
    const start = { to: g.routeGuide.destination, arrows: g.routeGuide.arrows.count };
    // (along the arrows, a few steps at a time)
    let steps = 0;
    for (; g.routeGuide.active && steps < 900; steps++) {
      const line = g.routeGuide.shown;
      const at = g.player.mesh.position;
      let left = 4;
      let i = 1;
      let best = Infinity;
      for (let k = 0; k < line.length - 1; k++) {
        const [a, b] = [line[k], line[k + 1]];
        const len = (b.x - a.x) ** 2 + (b.z - a.z) ** 2 || 1;
        const t = Math.max(0, Math.min(1, ((at.x - a.x) * (b.x - a.x) + (at.z - a.z) * (b.z - a.z)) / len));
        const d = Math.hypot(at.x - a.x - (b.x - a.x) * t, at.z - a.z - (b.z - a.z) * t);
        if (d < best - 0.01) [best, i] = [d, k + 1];
      }
      for (; i < line.length && left > 0; i++) {
        const d = Math.hypot(line[i].x - at.x, line[i].z - at.z);
        const go = Math.min(d, left);
        if (d > 0.01) { at.x += ((line[i].x - at.x) / d) * go; at.z += ((line[i].z - at.z) / d) * go; }
        left -= go;
      }
      g.routeGuide.update(0.3, at, null);
    }
    return { ...start, steps, done: !g.routeGuide.active, at: [Math.round(g.player.mesh.position.x), Math.round(g.player.mesh.position.z)] };
  });
  check('addresses: on foot the arrows lead from Broad Street to the gate on Banana Island', walk.to === '1 Banana Island Road' && walk.arrows > 5 && walk.done && Math.hypot(walk.at[0] - 508, walk.at[1] + 832) < 16, walk);

  // By bus
  await put(-9, 40);
  await ask(page, '15 odunlami');
  const nearby = await page.evaluate(() => { document.querySelector('.goto-row').click(); return { ways: document.querySelectorAll('[data-way]').length, to: window.game.routeGuide.destination }; });
  check('addresses: a place round the corner is walked to at once, with no question', nearby.ways === 0 && nearby.to === '15 Odunlami Street', nearby);
  await page.evaluate(() => window.game.routeGuide.stop());
  await ask(page, '6 banana island road');
  await press(page, '.goto-row');
  await wait(100);
  // (from the wallet, or the bank where the wallet has too little)
  const cash = () => page.evaluate(() => { const d = window.game.hud.backend.getData(); return d.walletCash + d.bank.balance; });
  const had = await cash();
  await press(page, '[data-way="danfo"]');
  await wait(600);
  await advance(page, 0.5);
  const bus = await page.evaluate(() => [window.game.player.position.x, window.game.player.position.z]);
  check('addresses: the bus sets them down at the address, and takes its fare', Math.hypot(bus[0] - 523.5, bus[1] + 802) < 8 && had - (await cash()) >= 400, { bus, paid: had - (await cash()) });

  // At the wheel: their own car comes round, and drives itself by the arrows to the gate
  await put(-9, 40);
  await ask(page, '1 banana island road');
  await press(page, '.goto-row');
  await wait(100);
  await press(page, '[data-way="drive"]');
  await wait(300);
  const car = await page.evaluate(async () => {
    const g = window.game;
    const mine = g.world.vehicles.drivableVehicles.concat(g.ownedVehicles.vehicles ?? []).find((v) => String(v.id).includes('own')) ?? null;
    return { to: g.routeGuide.destination, kerb: !!mine || null };
  });
  check('addresses: "Drive your car" shows the way from where the car comes to the kerb', car.to === '1 Banana Island Road', car);
  await page.evaluate(() => {
    const g = window.game;
    g.checkpointPassAt = Date.now() + 3_600_000;
    const v = g.world.vehicles.drivableVehicles.find((c) => c.type === 'sedan');
    // (from past the junction: what the traffic does there is not what is asked here)
    v.mesh.position.set(60, 0, -59.6);
    v.mesh.rotation.y = Math.PI / 2;
    v.fuel = 100;
    g.player.mesh.position.copy(v.mesh.position);
    g.enterVehicle(v);
    g.showTheWay(g.addresses.find('1 banana island road', v.mesh.position)[0]);
    g.toggleAuto();
  });
  await page.evaluate(() => { window.__draw = window.game.render; window.game.render = () => {}; });
  const drove = await playUntil(page, () => (!window.game.routeGuide.active ? { at: [Math.round(window.game.player.currentVehicle?.mesh.position.x ?? 0), Math.round(window.game.player.currentVehicle?.mesh.position.z ?? 0)] } : null), 420);
  check('addresses: at the wheel the way leads from Martins Street to the house on Banana Island', !!drove && Math.hypot(drove.at[0] - 508, drove.at[1] + 832) < 22, drove ?? await page.evaluate(() => [window.game.player.currentVehicle?.mesh.position, window.game.routeGuide.trip]));
  await page.evaluate(() => { window.game.render = window.__draw; window.game.exitVehicle(); });

  // ------------------------------------------------------------------ The big map
  await put(-9, 40);
  await press(page, '#nav-btn-map');
  await wait(1500);
  const pins = await page.evaluate(() => ({ mine: [...document.querySelectorAll('.map-pin-mine .map-pin-name')].map((p) => p.textContent), areas: [...document.querySelectorAll('.map-area-name')].map((p) => p.textContent) }));
  check('addresses: the big map pins the player\'s houses and land and names the areas, Banana Island among them', titles.filter((t) => t !== '49 Aba Road').every((t) => pins.mine.includes(t)) && ['Banana Island', 'Ajah', 'Apapa', 'Costain'].every((a) => pins.areas.includes(a)), pins);
  const rail = await page.evaluate(() => {
    const boxes = [...document.querySelectorAll('.map-rail-name')].map((n) => ({ name: n.textContent, top: n.getBoundingClientRect().top, bottom: n.getBoundingClientRect().bottom })).sort((a, b) => a.top - b.top);
    return boxes.slice(1).filter((b, i) => b.top < boxes[i].bottom - 0.5).map((b) => b.name);
  });
  check('addresses: on a small phone no two names down the side of the map lie over one another', !rail.length, rail);
  await press(page, '.map-search-ico');
  await page.type('#map-search-input', 'banana island');
  await wait(200);
  const hit = await page.evaluate(() => { const h = document.querySelector('.map-search-hit'); const name = h?.querySelector('.hit-name').textContent; h?.click(); return name; });
  await wait(400);
  const card = await page.evaluate(() => ({ shown: document.getElementById('map-context-card').style.display === 'block', name: document.getElementById('map-card-name').textContent, ways: [...document.querySelectorAll('.transport-tile')].map((t) => t.dataset.mode), pin: document.querySelector('.map-pin-chosen .map-pin-name')?.textContent }));
  check('addresses: the map\'s search finds Banana Island and opens its card with the ways there', hit === 'Banana Island' && card.shown && card.name === 'Banana Island' && card.pin === 'Banana Island' && ['drive', 'danfo', 'taxi'].every((w) => card.ways.includes(w)), { hit, card });
  const tapped = await page.evaluate(() => { const ui = window.game.hud.worldMapUI; const ok = ui.pickGround(480, -95); return { ok, name: document.getElementById('map-card-name').textContent }; });
  check('addresses: a tap on a building of the map says its address', tapped.ok && /^\d+\w? \D/.test(tapped.name), tapped);
  await page.evaluate(() => document.getElementById('btn-map-back-street').click());

  // ------------------------------------------------------------------ The Ride app
  await put(-9, 40);
  await page.evaluate(() => { const p = window.game.hud.phoneModal; p.open(); p.openApp('ride'); });
  await wait(500);
  const mine = await page.evaluate(() => document.querySelector('#ride-mine')?.textContent ?? '');
  await page.type('#ride-search', 'banana');
  await wait(300);
  const listed = await page.evaluate(() => [...document.querySelectorAll('#ride-places .nl-row-title')].map((t) => t.textContent));
  await press(page, '#ride-places [data-go]');
  await wait(300);
  const offered = await page.evaluate(() => [...document.querySelectorAll('#ride-vehicles [data-ride]')].map((t) => t.dataset.ride));
  check('addresses: the Ride app lists the player\'s houses, finds Banana Island, and a driver will go', /1 Banana Island Road/.test(mine) && listed[0] === 'Banana Island' && offered.includes('taxi'), { mine: mine.slice(0, 90), listed: listed.slice(0, 4), offered });
  await press(page, '#ride-vehicles [data-ride="taxi"]');
  const there = await playUntil(page, () => { const g = window.game; const p = g.player.position; return !g.rides.ride && Math.hypot(p.x - 516, p.z + 800) < 40 ? [Math.round(p.x), Math.round(p.z)] : null; }, 90);
  check('addresses: the cab sets them down on Banana Island', !!there, there ?? await page.evaluate(() => [window.game.rides.ride?.stage, window.game.player.position]));
  check('addresses: no errors in the page', log.errors.length === 0, log.errors.slice(0, 4));
  await ctx.close();

  // ------------------------------------------------------------------ At a computer: how to change the view
  const desk = await open(await newPlayer(browser), { w: 1366, h: 700 });
  const hint = await desk.page.evaluate(async () => {
    const g = window.game;
    const v = g.world.vehicles.drivableVehicles.find((c) => c.type === 'sedan');
    g.player.mesh.position.copy(v.mesh.position);
    g.enterVehicle(v);
    g.showTheWay(g.placesToGo().find((p) => /Quilox/.test(p.name)));
    await g.advance(0.5);
    const el = document.getElementById('view-hint');
    const box = (e) => e && (({ left, right, top, bottom }) => ({ left, right, top, bottom }))(e.getBoundingClientRect());
    return { text: el?.innerText ?? '', at: box(el), way: box(document.getElementById('route-guide')) };
  });
  check('view hint: the first time in a car at a computer it says "Press V to change the view", at the left edge, clear of the road and the directions', /Press V to change the view/.test(hint.text) && hint.at.right < 1366 * 0.25 && hint.at.top > hint.way.bottom, hint);
  await desk.page.keyboard.press('v');
  const gone = await desk.page.evaluate(async () => {
    const g = window.game;
    const pressed = !document.getElementById('view-hint');
    const v = g.player.currentVehicle;
    g.exitVehicle();
    g.enterVehicle(v);
    return { pressed, again: !!document.getElementById('view-hint') };
  });
  check('view hint: it goes when V is pressed, and is not said again', gone.pressed && !gone.again, gone);
  await desk.page.browserContext().close();
}
