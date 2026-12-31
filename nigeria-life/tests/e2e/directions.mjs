// Finding the way in Lagos: the name of the street on the screen, the next turn said as a person would
// say it, the way on the small map, "Where to?", the green signs over the road (each checked against the
// roads themselves), and a seller at the window who is one line of words and goes when told to.
import { newPlayer, closeDialogs, wait, GAME_URL } from './lib.mjs';

export async function run(browser, check) {
  const ctx = await newPlayer(browser);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message.slice(0, 200)));
  await page.emulate({ viewport: { width: 360, height: 664, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }, userAgent: 'Mozilla/5.0 (Linux; Android 14; SM-A165F) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36' });
  await page.goto(GAME_URL, { waitUntil: 'load', timeout: 240000 });
  await page.waitForFunction('window.game', { timeout: 240000 });
  await page.waitForFunction(() => { const s = document.getElementById('nl-splash'); return !s || s.classList.contains('is-gone'); }, { timeout: 240000 });
  await wait(2500);
  await closeDialogs(page);
  await page.evaluate(() => {
    const g = window.game;
    g.checkpointPassAt = Date.now() + 3_600_000;
    const v = g.world.vehicles.drivableVehicles.find((c) => c.type === 'sedan');
    v.constructor.ignoreBodies = true;
    g.player.mesh.position.copy(v.mesh.position);
    g.enterVehicle(v);
    v.fuel = 100;
    // Puts the car on a street, pointing a way, and lets the game look at where it is
    window.__put = async (x, z, yaw) => { v.mesh.position.set(x, 0, z); v.mesh.rotation.y = yaw; v.currentSpeed = 0; await g.advance(0.6); };
    window.__bar = () => { const t = (id) => document.getElementById(`route-guide-${id}`)?.textContent ?? ''; return { shown: !document.getElementById('route-guide').hidden, say: t('say'), into: t('into'), metres: t('metres') }; };
    window.__go = (name) => { const p = g.placesToGo().find((q) => q.name === name); if (p) g.showTheWay(p); return !!p; };
  });

  // ------------------------------------------------------------------ Which street this is
  const streets = await page.evaluate(async () => {
    const out = [];
    for (const [x, z, yaw] of [[-4.9, 0, 0], [40, -61, Math.PI / 2], [600, 322, Math.PI / 2], [265, -200, Math.PI], [600, -58, Math.PI / 2], [5, -1900, Math.PI], [5, -4400, Math.PI], [5000, 312, -Math.PI / 2]]) {
      await window.__put(x, z, yaw);
      out.push(document.querySelector('.drive-street b').textContent);
    }
    return out;
  });
  check('directions: at the wheel the street the car is on is named, on eight roads of Lagos', streets.join('|') === 'Broad Street|Martins Street|Ozumba Mbadiwe Avenue|Alfred Rewane Road|Bourdillon Road|Third Mainland Bridge|Ikorodu Road|Lekki-Epe Expressway', streets);

  // ------------------------------------------------------------------ Broad Street to Quilox, turn by turn
  const trip = await page.evaluate(async () => {
    await window.__put(-4.9, 60, 0);
    const found = window.__go('Quilox Nightclub');
    await window.game.advance(0.5);
    const start = window.__bar();
    await window.__put(-4.9, 290, 0);
    const near = window.__bar();
    await window.__put(200, 322, Math.PI / 2);
    const turned = window.__bar();
    await window.__put(200, 310, -Math.PI / 2);
    await window.game.advance(1.2);
    const wrong = window.__bar();
    await window.__put(640, 324, Math.PI / 2);
    const there = { ...window.__bar(), active: window.game.routeGuide.active };
    return { found, start, near, turned, wrong, there };
  });
  check('directions: from Broad Street to Quilox it says the next junction is a left into Ozumba Mbadiwe, then straight on with the club on the right, and stops on arriving',
    trip.found && trip.start.shown && trip.start.say === 'Next junction, turn left' && /Ozumba Mbadiwe/.test(trip.start.into) && /^\d+ m$/.test(trip.start.metres) && trip.near.say === 'Next junction, turn left' && parseInt(trip.near.metres, 10) <= 40
    && trip.turned.say === 'Straight on' && trip.turned.into === 'It is on the right' && !trip.there.active, trip);
  check('directions: facing the wrong way it says to make a U-turn', trip.wrong.say === 'Make a U-turn', trip.wrong);

  // Over the barrier of the long road there is no crossing: a place on the far side is reached by the gap past it
  const mall = await page.evaluate(async () => {
    await window.__put(4.9, -4200, Math.PI);
    window.__go('Ikeja City Mall');
    const line = window.game.routeGuide.shown.map((p) => [p.x, p.z]);
    const say = window.__bar();
    window.game.routeGuide.stop();
    // Every step of the way along the barrier keeps to the side the traffic drives on
    const wrongSide = line.slice(1, -1).some(([x, z], i) => { const [px, pz] = line[i]; return Math.abs(z - pz) > 12 && z < -200 && pz < -200 && Math.sign(x) !== (z < pz ? 1 : -1); });
    return { say, line, wrongSide };
  });
  check('directions: a place on the far side of the long road is reached by a U-turn at the gap in the barrier, never across it', /U-turn/.test(mall.say.say + mall.say.into) && !mall.wrongSide, mall);

  // Every pair of well-known places has a way, and saying it costs a frame nothing
  const all = await page.evaluate(async () => {
    const g = window.game;
    const names = ['Broad Street', 'Victoria Island', 'Ikoyi', 'Banana Island', 'Quilox Nightclub', 'Computer Village', 'Eko Grand Hotel', 'Ajah'];
    const none = [];
    let slowest = 0;
    for (const a of names) for (const b of names) {
      if (a === b) continue;
      const from = g.placesToGo().find((p) => p.name === a);
      await window.__put(from.x, from.z, 0);
      const t = performance.now();
      const ok = window.__go(b) && (g.routeGuide.active || Math.hypot(from.x - g.placesToGo().find((p) => p.name === b).x, 0) < 20);
      slowest = Math.max(slowest, performance.now() - t);
      if (!ok || !window.__bar().say) none.push(`${a} to ${b}`);
    }
    g.routeGuide.stop();
    return { none, slowest: Math.round(slowest) };
  });
  check('directions: there is a way between every two of eight well-known places, worked out in under a tenth of a second', !all.none.length && all.slowest < 100, all);

  // ------------------------------------------------------------------ Where to?
  await page.evaluate(() => window.__put(4.9, 10, Math.PI));
  await page.tap('#nl-minimap');
  await wait(500);
  const been = await page.evaluate(() => [...document.querySelectorAll('.goto-row strong')].map((r) => r.textContent));
  await page.type('.goto-sheet input', 'quilox');
  await wait(250);
  const typed = await page.evaluate(() => [...document.querySelectorAll('.goto-row strong')].map((r) => r.textContent));
  await page.tap('.goto-row');
  await wait(400);
  const going = await page.evaluate(() => ({ to: window.game.routeGuide.destination, open: window.game.goTo.isOpen }));
  check('directions: a tap on the small map lists the places been to, a name typed finds the place, and one tap shows the way', been.length >= 3 && typed[0] === 'Quilox Nightclub' && going.to === 'Quilox Nightclub' && !going.open, { been, typed, going });
  await page.evaluate(() => window.game.routeGuide.stop());

  // ------------------------------------------------------------------ The signs over the road tell the truth
  const signs = await page.evaluate(() => {
    const g = window.game;
    const D = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] };
    const L = { n: 'w', w: 's', s: 'e', e: 'n' }, R = { n: 'e', e: 's', s: 'w', w: 'n' };
    const SIDE = ['Allen Avenue', 'Obafemi Awolowo Way', 'Funsho Williams Avenue'];
    const roads = g.world.vehicles.drivableVehicles[0].constructor.roads().filter((r) => r.kind === 'carriageway');
    const wrong = [];
    let rows = 0;
    for (const s of g.world.roadSigns.all) {
      for (const r of s.rows) {
        rows++;
        if (SIDE.includes(r.text) || (r.turn === 'straight' && SIDE.some((n) => s.rows.some((o) => o.text === n)))) continue;
        const way = D[r.turn === 'left' ? L[s.heading] : r.turn === 'right' ? R[s.heading] : s.heading];
        const [x, z] = [s.x + D[s.heading][0] * s.back + way[0] * 34, s.z + D[s.heading][1] * s.back + way[1] * 34];
        const road = roads.find((q) => (q.axis === 'x') === (way[0] !== 0) && x >= q.minX && x <= q.maxX && z >= q.minZ && z <= q.maxZ);
        if (!road) wrong.push(`${s.x},${s.z} ${s.heading}: no road ${r.turn} for "${r.text}"`);
      }
    }
    return { signs: g.world.roadSigns.all.length, rows, wrong };
  });
  check('directions: over thirty signs over the road, and wherever one points there is a road that way', signs.signs >= 30 && !signs.wrong.length, signs);

  // ------------------------------------------------------------------ The seller at the window
  const seller = await page.evaluate(async () => {
    const g = window.game;
    await window.__put(-1.9, 20, 0);
    g.render = () => {};
    const el = document.querySelector('[data-seller]');
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    // (one who has just been and gone keeps away for a minute and a half)
    for (let i = 0; i < 260 && el.hidden; i++) { await g.advance(0.5); await wait(20); }
    const cs = getComputedStyle(el);
    const came = { shown: !el.hidden, words: el.innerText.replace(/\s+/g, ' '), back: cs.backgroundColor, border: cs.borderTopWidth, tall: Math.round(el.getBoundingClientRect().height), toast: document.querySelectorAll('.game-toast').length };
    el.querySelector('[data-no]').click();
    await wait(120);
    const gone = el.hidden;
    for (let i = 0; i < 25; i++) await g.advance(1);
    await wait(120);
    delete g.render;
    return { came, gone, stays: el.hidden };
  });
  check('directions: the pure water seller is one line of plain words with no card behind it, and goes at once and stays away when waved off',
    seller.came.shown && /pure water ₦100/.test(seller.came.words) && seller.came.back === 'rgba(0, 0, 0, 0)' && seller.came.border === '0px' && seller.came.tall <= 40 && seller.gone && seller.stays, seller);

  // ------------------------------------------------------------------ The road is not covered
  await page.evaluate(() => window.__go('Banana Island'));
  await wait(400);
  const covers = {};
  for (const [key, width, height] of [['upright', 360, 664], ['sideways', 780, 312]]) {
    await page.setViewport({ width, height, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
    await wait(600);
    covers[key] = await page.evaluate(() => {
      const W = innerWidth, H = innerHeight;
      const over = [];
      // The road ahead: the middle of the screen, from under the top rows to over the controls
      const [x0, x1, y0, y1] = W < H ? [0, W, H * 0.3, H * 0.68] : [W * 0.24, W * 0.76, H * 0.28, H];
      for (const e of document.querySelectorAll('body *')) {
        const s = getComputedStyle(e);
        if (e.tagName === 'CANVAS' || s.display === 'none' || s.visibility === 'hidden' || +s.opacity < 0.05) continue;
        if (!(s.backgroundColor !== 'rgba(0, 0, 0, 0)' || e.tagName === 'BUTTON')) continue;
        const r = e.getBoundingClientRect();
        if (r.width < 8 || r.height < 8 || r.width * r.height > W * H * 0.6 || !e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
        if (Math.min(r.right, x1) - Math.max(r.left, x0) > 4 && Math.min(r.bottom, y1) - Math.max(r.top, y0) > 4) over.push((e.id || e.className || e.tagName) + ` ${Math.round(r.left)},${Math.round(r.top)} ${Math.round(r.width)}x${Math.round(r.height)}`);
      }
      return over;
    });
  }
  check('directions: while driving nothing lies over the road ahead, with the phone upright or on its side', !covers.upright.length && !covers.sideways.length, covers);

  check('directions: no errors in the page', errors.length === 0, errors.slice(0, 4));
  await ctx.close();
}
