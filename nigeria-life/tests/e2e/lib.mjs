// Shared helpers for the browser tests. They drive the real game in headless Chrome.
//
//   GAME_URL     where the dev server is running (default http://localhost:5174/)
//   CHROME_PATH  path to a Chrome/Chromium executable, if it is not in the usual place
import fs from 'node:fs';
import puppeteer from 'puppeteer-core';

export const GAME_URL = process.env.GAME_URL || 'http://localhost:5173/';
export const wait = (ms) => new Promise((r) => setTimeout(r, ms));

function findChrome() {
  const candidates = [
    process.env.CHROME_PATH,
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
  ].filter(Boolean);
  const found = candidates.find((p) => fs.existsSync(p));
  if (!found) throw new Error('Chrome not found. Set CHROME_PATH to a Chrome or Chromium executable.');
  return found;
}

export async function launch() {
  return puppeteer.launch({
    executablePath: findChrome(),
    headless: 'new',
    args: [
      // Real GPU rendering, so WebGL behaves as it does for a player
      ...(process.platform === 'win32'
        ? ['--use-angle=d3d11', '--enable-gpu']
        // No GPU on Linux servers and CI: software WebGL, and no sandbox when running as root
        : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox']),
      '--ignore-gpu-blocklist',
      '--disable-background-timer-throttling', '--disable-renderer-backgrounding',
      '--disable-backgrounding-occluded-windows',
    ],
  });
}

/** A private browser context: a brand new player with an empty save. */
export const newPlayer = (browser) => browser.createBrowserContext();

/** Opens the game and waits until it is running. `before` is script text run before the page loads; `url` overrides GAME_URL; `host` opens it at that address. */
export async function open(ctx, opts = {}) {
  const page = await ctx.newPage();
  page.setDefaultNavigationTimeout(120000); // (a test machine that draws without a graphics chip loads slowly)
  await page.setViewport({ width: opts.w || 1366, height: opts.h || 768 });
  const log = { errors: [] };
  page.on('pageerror', (e) => log.errors.push('PAGEERR ' + e.message.slice(0, 240)));
  // A request the server refused (409) says why, next to the console's error for it
  page.on('response', async (r) => { if (r.status() === 409) { try { log.errors.push(`REFUSED ${r.url().slice(0, 120)}: ${(await r.text()).slice(0, 200)}`); } catch { /* gone */ } } });
  // A resource that failed says which, so a refused request can be traced
  // The test machine's own sound card giving out under many browsers at once is not the game's error
  page.on('console', (m) => { if (m.type() === 'error' && !/AudioContext encountered an error from the audio device/.test(m.text())) log.errors.push('CONSOLE ' + m.text().slice(0, 240) + (m.location()?.url && /Failed to load resource/.test(m.text()) ? ` [${m.location().url.slice(0, 160)}]` : '')); });
  // The daily hustle, the ladder and the album pay nothing under a test browser unless a suite asks
  if (opts.life) await page.evaluateOnNewDocument(() => { window.__lifeOn = true; });
  // The game keeps Lagos time. Run at night, every shop on the street would be shut, so a
  // run between 9 pm and 9 am starts at noon instead. Only the first load: after a reload the
  // game's own saved clock is what is being tested. By day the real clock is left alone.
  // `realClock: true` keeps it at any hour.
  if (!opts.realClock) await page.evaluateOnNewDocument(() => {
    try {
      if (sessionStorage.getItem('__noonPinned')) return;
      sessionStorage.setItem('__noonPinned', '1');
    } catch { /* no storage: pin anyway */ }
    const t = setInterval(() => {
      const sky = window.game?.world?.skyEnvironment;
      if (!sky) return;
      clearInterval(t);
      const h = sky.lagosHourNow();
      if (h < 9 || h >= 21) sky.setHour(12);
    }, 10);
  });
  // Suites about what a ride does once under way skip the drive up to the kerb; `ridepickup` tests that itself
  if (!opts.realPickup) await page.evaluateOnNewDocument(() => { window.__nlInstantPickup = true; });
  if (opts.before) await page.evaluateOnNewDocument(opts.before);
  // At another address (a test version's, the live one's), with the game still served from GAME_URL
  if (opts.host) {
    await page.setRequestInterception(true);
    page.on('request', async (r) => {
      const u = new URL(r.url());
      if (u.host !== opts.host) return void r.continue().catch(() => {});
      try {
        const res = await fetch(new URL(u.pathname.slice(1) + u.search, GAME_URL));
        await r.respond({ status: res.status, contentType: res.headers.get('content-type') ?? undefined, body: Buffer.from(await res.arrayBuffer()) });
      } catch { r.abort().catch(() => {}); }
    });
    opts = { ...opts, url: `https://${opts.host}/` };
  }
  await page.goto(opts.url || GAME_URL, { waitUntil: 'load', timeout: 120000 });
  await page.waitForFunction('window.game', { timeout: 120000 });
  // The loading splash covers the game until every shader is compiled: a click before it lifts lands on the
  // splash, not on the button under it, so a suite waits for it to go (as a player must)
  await page.waitForFunction(() => { const s = document.getElementById('nl-splash'); return !s || s.classList.contains('is-gone'); }, { timeout: 180000, polling: 100 }).catch(() => {});
  await wait(opts.settle ?? 3000);
  // NO_DRAW=1: nothing is drawn, for suites about what happens and not how it looks, on a machine without a graphics chip
  if (process.env.NO_DRAW) await page.evaluate(() => { window.game.render = () => {}; });
  return { page, log };
}

/** Runs the game forward by this many seconds of game time, without waiting for it to be drawn. */
export const advance = (page, seconds) => page.evaluate((s) => window.game.advance(s), seconds);

/**
 * Plays the game forward until `test` (a function run in the page) returns something truthy,
 * and returns that value. Returns null if it has not happened after `seconds` of game time.
 */
export async function playUntil(page, test, seconds = 30, arg) {
  // (a busy machine plays slower than the clock: a long stretch of play is given longer)
  const deadline = Date.now() + Math.max(120000, seconds * 1500);
  for (let played = 0; played <= seconds && Date.now() < deadline; played += 0.25) {
    const value = await page.evaluate(test, arg);
    if (value) return value;
    await advance(page, 0.25);
    // Fades and other timers run on the real clock
    await wait(40);
  }
  return null;
}

export async function reload(page, settle = 2500) {
  await page.reload({ waitUntil: 'load', timeout: 120000 });
  await page.waitForFunction('window.game', { timeout: 120000 });
  await wait(settle);
}

export const money = (page) => page.evaluate(() => {
  const d = window.game.hud.backend.getData();
  return { cash: d.walletCash, bank: d.bank.balance, total: d.walletCash + d.bank.balance, usd: d.walletUsd ?? 0, gbp: d.walletGbp ?? 0, ledger: (d.transactionHistory || []).length };
});

export const quest = (page, id) => page.evaluate((qid) => {
  const q = window.game.hud.questManager.getAllQuests().find((x) => x.id === qid);
  return { status: q.status, obj: Object.fromEntries(q.objectives.map((o) => [o.id, o.isCompleted])) };
}, id);

/**
 * Moves the game clock to a time this place is open, if it is shut now: noon, then nine at night
 * (a club, a shrine), then those hours on the days after (a bank on a Sunday). The suites that use
 * it are about what happens inside a place, not about when it is open (the hours suite is about
 * that). Returns whether it is open.
 */
export function makeOpen(page, typeOrKey) {
  return page.evaluate((t) => {
    const g = window.game;
    const sky = g.world.skyEnvironment;
    const im = g.world.interiorManager;
    if (im.isOpenNow(t)) return true;
    const was = { hour: sky.currentHour, day: sky.day };
    for (let ahead = 0; ahead <= 7; ahead++) {
      if (ahead) sky.setDay(was.day + ahead);
      for (const hour of [12, 21, 10, 18]) {
        sky.setHour(hour);
        if (im.isOpenNow(t)) return true;
      }
    }
    sky.setDay(was.day);
    sky.setHour(was.hour);
    return false;
  }, typeOrKey);
}

export async function enterInterior(page, type) {
  await makeOpen(page, type);
  await page.evaluate((t) => {
    const g = window.game;
    return g.world.interiorManager.enterInterior(t, g.player, g.cameraManager, g.hud, g.world);
  }, type);
  await wait(900);
}

export async function leaveInterior(page) {
  await page.evaluate(() => { const g = window.game; return g.world.interiorManager.exitCurrentInterior(g.player, g.cameraManager, g.hud, g.world); });
  await wait(900);
}

/** Leaves the current building the way a player does: the Leave button, then the walk out of the door. */
export async function leaveByDoor(page) {
  await page.click('#place-leave-btn');
  return playUntil(page, () => {
    const g = window.game;
    return !g.world.interiorManager.isPlayerInside() && !g.world.interiorManager.busy && !g.player.actor.sequence ? true : null;
  }, 30);
}

/**
 * Where to press something, once it has stopped moving and nothing is lying over it. A panel
 * that slides in (the phone coming out of the pocket) is not where it will be until it stops,
 * and a press aimed at it mid-slide lands on whatever is behind. Null if it is not there.
 */
export async function steadyPoint(page, selector) {
  return page.evaluate(async (sel) => {
    let last = null;
    for (let i = 0; i < 60; i++) {
      const el = document.querySelector(sel);
      if (el) {
        el.scrollIntoView({ block: 'center' });
        const box = el.getBoundingClientRect();
        const point = { x: box.left + box.width / 2, y: box.top + box.height / 2 };
        const top = document.elementFromPoint(point.x, point.y);
        const still = last && Math.abs(last.x - point.x) < 0.5 && Math.abs(last.y - point.y) < 0.5;
        if (still && top && (top === el || el.contains(top))) return point;
        last = point;
      }
      await new Promise((done) => setTimeout(done, 50));
    }
    return last;
  }, selector);
}

/** Presses something with the mouse where it has come to rest. Throws if it is not on the page. */
export async function pressSteady(page, selector, options = {}) {
  const at = await steadyPoint(page, selector);
  if (!at) throw new Error(`Nothing on the page matches ${selector}`);
  await page.mouse.click(at.x, at.y, options);
}

/**
 * Takes a ticket-holder through the airport and on to the aircraft by the flight service's
 * own steps (check in, security, board), without walking the terminal. For suites that need
 * a player to have flown; the walk itself is what the flights suite tests.
 */
/** Plays on until the player, sent walking somewhere, has stopped. Returns where they are (null if still walking). */
export async function untilStopped(page, seconds = 90) {
  await advance(page, 0.25);
  return playUntil(page, () => {
    const p = window.game.player;
    return p.isMoving ? null : { x: +p.position.x.toFixed(2), z: +p.position.z.toFixed(2) };
  }, seconds);
}

export function boardHeldFlight(page) {
  return page.evaluate(() => {
    const g = window.game;
    const city = g.world.cityManager.currentCityId;
    g.flights.checkIn(city);
    g.flights.clearSecurity(city);
    return g.flights.board(city);
  });
}

export async function closeDialogs(page) {
  await page.evaluate(() => document.getElementById('dialogue-confirm-btn')?.click());
  if (await page.evaluate(() => !!document.getElementById('game-dialogue-overlay'))) await page.keyboard.press('Escape');
  await wait(120);
}

/**
 * What a player does at a station: stand at it, press E for its card, press the card's button.
 * `inside` picks the current interior's objects; otherwise the street's.
 */
export async function useStation(page, id, inside = true) {
  const prompt = await page.evaluate(async ({ id, inside }) => {
    const g = window.game;
    const list = inside ? g.world.interiorManager.getActiveInteractiveObjects() : g.world.interactiveObjects;
    const o = list.find((x) => x.id === id);
    if (!o) return 'not-found';
    document.getElementById('dialogue-confirm-btn')?.click();
    document.getElementById('game-dialogue-overlay')?.remove();
    g.hud.hideInteractionCard();
    g.player.stopMoving();
    g.player.mesh.position.set(o.interactionPoint.x, 0, o.interactionPoint.z);
    await window.game.advance(0.1); // a frame of game logic, so the prompt reflects the new position
    return g.hud.currentInteractionTarget?.id || 'no-prompt';
  }, { id, inside });
  if (prompt !== id) return { ok: false, prompt };
  await page.keyboard.press('e');
  await wait(350);
  const card = await page.evaluate(() => {
    const btn = document.getElementById('card-action-btn');
    const obj = window.game.hud.currentActiveObject;
    if (btn && obj) { btn.click(); return obj.id; }
    return null;
  });
  // Desks, counters and machines are used with a visible action; what they do lands part-way through it
  await advance(page, 2.6);
  await wait(350);
  return { ok: true, card };
}

export function reporter() {
  const results = [];
  const check = (name, pass, detail) => {
    results.push({ name, pass: !!pass });
    let extra = '';
    if (detail !== undefined) {
      const text = JSON.stringify(detail);
      extra = '  ' + (pass && text.length > 200 ? text.slice(0, 200) + '…' : text);
    }
    console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}${extra}`);
  };
  const summary = () => {
    const failed = results.filter((r) => !r.pass);
    console.log(`\n==== ${results.length - failed.length}/${results.length} passed ====`);
    for (const f of failed) console.log('  FAILED: ' + f.name);
    return failed.length;
  };
  return { check, summary };
}

/** The traffic of the streets with corners (Victoria Island, Ikoyi) for two and a half minutes, as from a spot: cars lost, jumping, or inside another, on the lanes and (round a place) at the corners */
export async function trafficGoesRound(page, from, round) {
  await page.evaluate(([x, z]) => { const g = window.game; g.player.stopMoving?.(); g.player.mesh.position.set(x, 0.28, z); }, [from.x, from.z]);
  await advance(page, 1);
  return page.evaluate(({ from, round }) => {
    const g = window.game;
    const s = g.world.trafficSpawner;
    const mine = s.lanes.filter((l) => l.bend);
    const count = () => mine.reduce((n, l) => n + l.cars.length, 0) + s.turning.filter((t) => t.lane.bend).length + (s.roving?.length ?? 0) + (s.rovingWest?.length ?? 0);
    const before = count();
    // (the road to Epe's cars leave at one end of what is about the player and come in at the other, out of sight)
    const away = (p) => Math.hypot(p[0] - from.x, p[1] - from.z) > 430;
    const where = () => {
      const m = new Map();
      for (const l of mine) for (const c of l.cars) m.set(c, l.axis === 'z' ? [l.fixed, c.u * l.dir, c.v, c.owed ?? 0, 0] : [c.u * l.dir, l.fixed, c.v, c.owed ?? 0, 1]);
      for (const t of s.turning) if (t.lane.bend) { const p = t.lane.bend.p, k = t.t, q = 1 - k; m.set(t.car, [0, 1].map((i) => q * q * q * p[i] + 3 * q * q * k * p[2 + i] + 3 * q * k * k * p[4 + i] + k * k * k * p[6 + i])); }
      return m;
    };
    let was = where();
    // (a car far off is stepped one frame in some, by all the time it is owed: that is no jump)
    let jump = 0, turned = 0, through = 0, moved = 0;
    const at = new T3(from.x, 0, from.z);
    function T3(x, y, z) { return new g.modules.THREE.Vector3(x, y, z); }
    for (let i = 0; i < 1500; i++) {
      s.update(0.1, at);
      const now = where();
      for (const [c, p] of now) { const o = was.get(c); if (o) { 
        // (moving over into the next lane it is on that one at once, and drawn going across to it)
        const over = p[4] !== undefined && p[4] === o[4] && Math.abs(p[p[4]] - o[p[4]]) < 3.8 ? 1 - p[4] : -1;
        const d = over < 0 ? Math.hypot(p[0] - o[0], p[1] - o[1]) : Math.abs(p[over] - o[over]); if (d > 60 && away(o) && away(p)) continue; jump = Math.max(jump, d - Math.max(o[2] ?? 0, p[2] ?? 0) * (o[3] ?? 0)); moved += d; } }
      turned = Math.max(turned, s.turning.filter((t) => t.lane.bend).length);
      for (const l of mine) for (let k = 1; k < l.cars.length; k++) if (l.cars[k - 1].u - l.cars[k].u < (l.cars[k - 1].length + l.cars[k].length) / 2 - 0.4) through++;
      was = now;
    }
    // Nor any body in another, on the lanes and round the corners, for a minute more
    let overlaps = 0;
    const hits = [];
    const box = (c) => { const [x, z] = [Math.sin(c.yaw), Math.cos(c.yaw)]; return { c, ax: [[x, z], [z, -x]], h: [c.halfLength - 0.12, c.halfWidth - 0.12] }; };
    const reach = (q, ax) => q.h[0] * Math.abs(q.ax[0][0] * ax[0] + q.ax[0][1] * ax[1]) + q.h[1] * Math.abs(q.ax[1][0] * ax[0] + q.ax[1][1] * ax[1]);
    const meet = (a, b) => [...a.ax, ...b.ax].every((ax) => Math.abs((b.c.x - a.c.x) * ax[0] + (b.c.z - a.c.z) * ax[1]) < reach(a, ax) + reach(b, ax));
    for (let i = 0; i < 600; i++) {
      s.update(0.1, at);
      if (i % 5) continue;
      const list = [];
      s.cars(round.x, round.z, round.r, list);
      const b = list.filter((c) => !c.parked).map(box);
      for (let j = 0; j < b.length; j++) for (let k = j + 1; k < b.length; k++) if (Math.abs(b[j].c.x - b[k].c.x) < 9 && Math.abs(b[j].c.z - b[k].c.z) < 9 && meet(b[j], b[k])) { overlaps++; if (hits.length < 6) hits.push([b[j].c, b[k].c].map((c) => [+c.x.toFixed(1), +c.z.toFixed(1), +c.yaw.toFixed(2), +c.halfLength.toFixed(1)])); }
    }
    return { overlaps, hits, lanes: mine.length, before, after: count(), jump: +jump.toFixed(1), turned, through, each: Math.round(moved / before) };
  }, { from, round });
}
