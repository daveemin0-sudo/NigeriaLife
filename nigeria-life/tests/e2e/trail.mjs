// The Eko Brass Trail: six brass coins a week by real Lagos landmarks. The phone gives the riddle
// and feels for the coin (cold, warm, hot, right here); near it, the coin glints on the pavement;
// walked up to, the player bends and picks it up, is paid, and gets the next riddle. Three hints a
// week mark the place. All six pay the set and card packs. The trail is the same for everyone in a
// week and different the next; indoors there is no coin in the street.
import { open, newPlayer, closeDialogs, wait, playUntil, money } from './lib.mjs';

const stand = (page, dx, dz) => page.evaluate(([dx, dz]) => {
  const g = window.game;
  const T = g.modules.BrassTrail.get();
  const d = g.world.interactiveObjects.find((o) => o.id === `roadside-${T.current.place}`);
  g.player.stopMoving();
  const at = T.hooks.where(T.current.place);
  g.player.mesh.position.set(at.x + dx, 0, at.z + dz);
}, [dx, dz]);
const coinShown = (page) => page.evaluate(() => { const c = window.game.world.scene.getObjectByName('brass trail coin'); return !!c && c.visible; });

export async function run(browser, check) {
  const ctx = await newPlayer(browser);
  const { page, log } = await open(ctx, { life: true });
  await closeDialogs(page);
  await page.evaluate(() => window.game.world.skyEnvironment.setHour(11));

  await page.evaluate(() => window.game.hud.phoneModal.openApp('trail'));
  await wait(400);
  const app = await page.evaluate(() => ({ coins: document.getElementById('trail-coins')?.textContent ?? '', riddle: document.getElementById('trail-riddle')?.innerText ?? '', signal: document.getElementById('trail-signal')?.innerText ?? '' }));
  check('trail: the Trail app shows six coins to find, the first riddle, and how the phone feels the coin',
    (app.coins.match(/⚪/g) ?? []).length === 6 && app.riddle.length > 30 && /Cold|Warm|Hot|Right here/.test(app.signal), app);
  await page.evaluate(() => window.game.hud.phoneModal.close());

  // Near the landmark: hot, and the coin glints there
  await stand(page, 60, 0);
  await wait(1200);
  const near = await page.evaluate(() => window.game.modules.BrassTrail.get().signal());
  const shown = await coinShown(page);
  check('trail: some way down the street from the landmark the phone says hot and the coin glints on the pavement', near?.signal === 'hot' && shown, { near, shown });

  const m0 = await money(page);
  const first = await page.evaluate(() => window.game.modules.BrassTrail.get().current.place);
  const at0 = await page.evaluate(() => { const c = window.game.world.scene.getObjectByName('brass trail coin'); return c ? [c.position.x, c.position.z] : null; });
  await stand(page, -1.2, 0);
  const picked = await playUntil(page, () => (window.game.modules.BrassTrail.get().found === 1 ? true : null), 10);
  const m1 = await money(page);
  const after = await page.evaluate(() => ({ next: window.game.modules.BrassTrail.get().current.place, coin: (() => { const c = window.game.world.scene.getObjectByName('brass trail coin'); return c ? [c.position.x, c.position.z] : null; })() }));
  check('trail: walked up to, the coin is picked up: 1/6, ₦15,000 paid, and the next riddle points somewhere else',
    picked === true && m1.total - m0.total === 15_000 && after.next !== first && !!at0 && (!after.coin || after.coin[0] !== at0[0] || after.coin[1] !== at0[1]), { at0, paid: m1.total - m0.total, first, after });

  const hint = await page.evaluate(() => { const T = window.game.modules.BrassTrail.get(); const before = T.hintsLeft; const where = T.hint(); return { before, after: T.hintsLeft, where, marker: !!window.game.guideMarker }; });
  check('trail: a hint names the place and puts the marker on it; three a week', hint.before === 3 && hint.after === 2 && !!hint.where && hint.marker, hint);

  // The last coin of the week pays the set and card packs
  const packs0 = await page.evaluate(() => window.game.modules.Album.get().save.packs ?? 0);
  await page.evaluate(() => { const T = window.game.modules.BrassTrail.get(); T.save.found = 5; });
  const m2 = await money(page);
  await stand(page, -1.2, 0);
  const all = await playUntil(page, () => (window.game.modules.BrassTrail.get().done ? true : null), 10);
  const m3 = await money(page);
  const packs1 = await page.evaluate(() => window.game.modules.Album.get().save.packs ?? 0);
  check('trail: the sixth coin completes the week: ₦15,000 plus the set\'s ₦150,000 and three card packs', all === true && m3.total - m2.total === 165_000 && packs1 - packs0 === 3, { paid: m3.total - m2.total, packs: packs1 - packs0 });

  const weeks = await page.evaluate(() => {
    const B = window.game.modules.BrassTrail;
    const a = window.game.modules.BrassTrail.get().stops.map((s) => s.place).join();
    return { same: a === window.game.modules.BrassTrail.get().stops.map((s) => s.place).join(), week: window.game.modules.BrassTrail.get().week, n: new Set(window.game.modules.BrassTrail.get().stops.map((s) => s.place)).size, B: typeof B };
  });
  check('trail: the week\'s trail is six different places, the same each time it is asked for', weeks.same && weeks.n === 6 && /^\d{4}-\d{2}-\d{2}$/.test(weeks.week), weeks);

  check('trail: no errors in the page', log.errors.length === 0, log.errors.slice(0, 5));
}
