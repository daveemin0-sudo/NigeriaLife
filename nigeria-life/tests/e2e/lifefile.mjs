// A life in a file, on the test versions: loaded in place of a poor one, loaded over a rich one, saved
// out and loaded in another browser, with everything owned still there; a wrong file changes nothing;
// and no sign of any of it at the live address.
//
//   LIFE_FILE   a real saved life to do it with (default: a small one made here). Never commit one.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { open, newPlayer, wait } from './lib.mjs';

const TEST = 'nigeria-life-git-feature-airport-real-daveemin0-sudos-projects.vercel.app';
const MAIN = 'local:main';
const title = (id) => ({ assetId: id, ownerId: MAIN });
const MADE = {
  nigeria_life_account_data_v1: JSON.stringify({ schemaVersion: 5, id: 'usr_eko_001', username: 'Ada', walletCash: 50, walletUsd: 700, bank: { accountNumber: '1', bankName: 'B', balance: 9_000_000 }, businesses: [{ id: 'biz_mama_put', owned: true }, { id: 'reg_ada', name: 'Ada Stores', owned: true, cityId: 'lagos', streetPosition: { x: -18, y: 0, z: 500 } }], worldState: { cityId: 'lagos', x: 12.5, z: 700, rotationY: 0, hour: 12, day: 9 } }),
  nigeria_life_character_v2: JSON.stringify({ name: 'Ada' }),
  nigeria_life_fleet_v1: JSON.stringify([{ uid: 'jet-1', modelId: 'hondajet', name: 'ADA', colour: 'gold' }]),
  nigeria_life_world_registry_v1: JSON.stringify({
    version: 1, serial: 9, rev: 12, players: {}, listings: {}, negotiations: {}, sales: [], payouts: {}, tenancies: {}, fittings: {},
    titles: Object.fromEntries(['business:biz_mama_put', 'business:reg_ada', 'vehicle:car_1', 'plot:lag-banana-w1'].map((id) => [id, title(id)])),
    buildings: { 'lag-banana-w1': { plotId: 'lag-banana-w1', typeId: 'duplex', x: 96.5, z: -38, turns: 0, builderId: MAIN, cost: 1, hoursNeeded: 14, startedAt: 1 } },
    vehicles: { car_1: { id: 'car_1', modelId: 'suv', condition: 99, mileage: 1, plate: 'LAG-111-AA', boughtNewAt: 1, fuel: 60, parkedAt: { x: 16, z: 490, yaw: 0, city: 'lagos' } } },
  }),
  'nigerialife.graphics': JSON.stringify({ level: 'high', chosen: true }),
  // Another page's, and a sign-in: never taken
  someone_elses: 'x', nigeria_life_session: 'secret',
};

/** What the running game says the player has, and what is in the browser beside it */
const has = (page) => page.evaluate(async () => {
  const d = window.game.hud.backend.getData();
  const r = JSON.parse(localStorage.getItem('nigeria_life_world_registry_v1') ?? '{}');
  const kept = await new Promise((done) => {
    const ask = indexedDB.open('nigeria_life_world_registry', 1);
    ask.onupgradeneeded = () => ask.result.createObjectStore('registry');
    ask.onsuccess = () => { const g = ask.result.transaction('registry').objectStore('registry').get('doc'); g.onsuccess = () => done(g.result?.rev ?? 0); };
  });
  const mine = Object.entries(r.titles ?? {}).filter(([, t]) => t.ownerId === 'local:main').map(([id]) => id);
  const p = window.game.player.mesh.position;
  return {
    name: window.game.player.config.name, cash: d.walletCash, bank: d.bank.balance, usd: d.walletUsd, gbp: d.walletGbp,
    businesses: d.businesses.filter((b) => b.owned).map((b) => b.id).sort(),
    vehicles: mine.filter((id) => id.startsWith('vehicle:')).sort(), plots: mine.filter((id) => id.startsWith('plot:')).sort(),
    buildings: Object.keys(r.buildings ?? {}).sort(), planes: JSON.parse(localStorage.getItem('nigeria_life_fleet_v1') ?? '[]').length,
    at: [+p.x.toFixed(1), +p.z.toFixed(1)], inWall: window.game.solidsHere().at(p.x, p.z, 0.3),
    parked: Object.values(r.vehicles ?? {}).map((v) => v.parkedAt && { id: v.id, ...v.parkedAt }), homes: Object.values(r.buildings ?? {}).map((b) => [b.plotId, b.x, b.z]),
    behind: kept > (r.rev ?? 0), strangers: ['someone_elses', 'nigeria_life_session', 'settle_transactions'].filter((k) => localStorage.getItem(k) !== null),
    graphics: localStorage.getItem('nigerialife.graphics'), card: document.getElementById('title-card')?.innerText ?? '',
  };
});
const ready = async (page) => {
  await page.waitForFunction('window.game && window.titleScreen', { timeout: 120000 });
  await page.waitForFunction(() => { const s = document.getElementById('nl-splash'); return !s || s.classList.contains('is-gone'); }, { timeout: 180000, polling: 100 });
  await wait(1500);
};
const choose = async (page, file) => {
  const [chooser] = await Promise.all([page.waitForFileChooser({ timeout: 20000 }), page.click('#title-file-pick')]);
  await chooser.accept([file]);
  await wait(800);
};
const load = async (page) => {
  await Promise.all([page.waitForNavigation({ waitUntil: 'load', timeout: 120000 }), page.click('#title-file-load')]);
  await ready(page);
};

export async function run(browser, check) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nl-life-'));
  const source = process.env.LIFE_FILE ?? path.join(dir, 'made.json');
  if (!process.env.LIFE_FILE) fs.writeFileSync(source, JSON.stringify(MADE));
  const raw = JSON.parse(fs.readFileSync(source, 'utf8'));
  const account = JSON.parse(raw.nigeria_life_account_data_v1);
  const registry = JSON.parse(raw.nigeria_life_world_registry_v1);
  const own = (kind) => Object.keys(registry.titles).filter((id) => id.startsWith(kind) && registry.titles[id].ownerId === MAIN).sort();
  const want = { name: JSON.parse(raw.nigeria_life_character_v2).name, usd: account.walletUsd ?? 0, gbp: account.walletGbp ?? 0, businesses: account.businesses.filter((b) => b.owned).map((b) => b.id).sort(), vehicles: own('vehicle:'), plots: own('plot:'), buildings: Object.keys(registry.buildings).sort(), planes: JSON.parse(raw.nigeria_life_fleet_v1).length };
  // (the businesses pay and the bills fall due while the city loads, so the naira may move a little)
  const total = account.walletCash + account.bank.balance;
  const all = (got) => Object.keys(want).filter((k) => JSON.stringify(got[k]) !== JSON.stringify(want[k])).concat(Math.abs(got.cash + got.bank - total) > Math.max(5e6, total * 0.001) ? ['naira'] : [], got.behind ? ['the second registry copy is ahead'] : [], got.strangers, got.inWall ? ['in a wall'] : []);
  const said = (got) => ({ missing: all(got), name: got.name, naira: got.cash + got.bank, usd: got.usd, gbp: got.gbp, businesses: got.businesses.length, vehicles: got.vehicles.length, plots: got.plots.length, buildings: got.buildings.length, planes: got.planes, at: got.at });
  const seen = (got) => process.env.LIFE_FILE && console.log(JSON.stringify({ ...said(got), parked: got.parked, homes: got.homes }, null, 1));
  const before = 'window.__titleOn = true;';

  // ------------------------------------------------------------------ Not at the live address
  const live = await open(await newPlayer(browser), { host: 'nigeria-life.vercel.app', before, settle: 500 });
  const shown = await live.page.evaluate(() => ({ title: !!document.getElementById('title-card'), files: !!document.querySelector('.ts-files') }));
  check('life file: the live address shows the title with no Load or Save button', shown.title && !shown.files, shown);
  await live.page.browserContext().close();

  // ------------------------------------------------------------------ A new, poor life on a phone; a wrong file; then the real one
  const { page, log } = await open(await newPlayer(browser), { host: TEST, before, w: 412, h: 915, settle: 500 });
  await page.evaluate(() => localStorage.setItem('nigerialife.graphics', '{"level":"low","chosen":true}'));
  const poor = await has(page);
  const wrong = [];
  for (const [name, text] of [['words.json', 'not a life'], ['other.json', '{"a":"b"}'], ['half.json', JSON.stringify({ ...raw, nigeria_life_world_registry_v1: '{"titles"' })]]) {
    fs.writeFileSync(path.join(dir, name), text);
    await choose(page, path.join(dir, name));
    const now = await has(page);
    wrong.push(/not a saved Nigeria Life/.test(now.card) && now.name === poor.name && now.cash === poor.cash && now.businesses.length === 0);
  }
  check('life file: a wrong or damaged file says so and changes nothing', wrong.every(Boolean), wrong);
  await choose(page, source);
  const asked = await page.evaluate(() => document.getElementById('title-file-ask')?.innerText ?? '');
  if (process.env.LIFE_FILE) { console.log(asked); await page.screenshot({ path: path.join(os.tmpdir(), 'life-ask.png') }); }
  check('life file: before loading it says whose life it is and that it replaces the one here', asked.includes(`Load ${want.name}?`) && /replaces the life|no other life/.test(asked), asked);
  await load(page);
  const first = await has(page);
  seen(first);
  check('life file: loaded in place of a new life, everything owned is there, this device keeps its own graphics, nothing foreign came in', !all(first).length && JSON.parse(first.graphics).level === 'low', said(first));
  if (process.env.LIFE_FILE) await page.screenshot({ path: path.join(os.tmpdir(), 'life-loaded.png') });

  // ------------------------------------------------------------------ Loaded again over itself, then opened again
  await page.evaluate(() => window.game.hud.backend.saveWorldState({ ...window.game.hud.backend.getData().worldState }));
  await choose(page, source);
  await load(page);
  const second = await has(page);
  await page.reload({ waitUntil: 'load', timeout: 120000 });
  await ready(page);
  const again = await has(page);
  check('life file: loaded over an existing rich life, and after a reload, it is all still there', !all(second).length && !all(again).length, [said(second), said(again)]);

  // ------------------------------------------------------------------ Saved out, and into another browser
  const cdp = await browser.target().createCDPSession();
  await cdp.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: dir, browserContextId: page.browserContext().id });
  await page.click('#title-file-save');
  let out = null;
  for (let i = 0; i < 40 && !out; i++) { await wait(250); out = fs.readdirSync(dir).find((f) => /^nigeria-life-.+\d{4}-\d\d-\d\d\.json$/.test(f)); }
  const file = out ? JSON.parse(fs.readFileSync(path.join(dir, out), 'utf8')) : {};
  const foreign = Object.keys(file).filter((k) => !/^(nigeria_|nigerialife\.|nl_|nl-)/.test(k) || /session|cloud|account_save|graphics/.test(k));
  check('life file: Save my life downloads a file with the game\'s own names only', !!out && !foreign.length, { out, foreign });
  await page.browserContext().close();
  const other = await open(await newPlayer(browser), { host: TEST, before, settle: 500 });
  await choose(other.page, path.join(dir, out));
  await load(other.page);
  const back = await has(other.page);
  check('life file: that file, loaded in another browser, brings everything back', !all(back).length, said(back));
  const errors = [...log.errors, ...other.log.errors];
  check('life file: no errors on the way', !errors.length, errors.slice(0, 4));
  await other.page.browserContext().close();
  fs.rmSync(dir, { recursive: true, force: true });
}
