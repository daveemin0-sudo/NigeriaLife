// A stay at the Nicon Hotel: a room is booked, gone up to by the lift with its key, opened, slept and
// bathed in, eaten in; the pool is for guests and passes; leaving goes back the way they came.
// And a lesson at school: a free desk, the teacher's question, the answer learned.
import { open, newPlayer, closeDialogs, makeOpen, playUntil, advance, wait } from './lib.mjs';

const at = (page, re, s = 25) => playUntil(page, (src) => { const im = window.game.world.interiorManager; return !im.isTransitioning && new RegExp(src).test(im.currentInterior?.id ?? '') ? im.currentInterior.id : null; }, s, re);
const done = (page, s = 40) => playUntil(page, () => (window.game.player.actor.sequence ? null : true), s);
const pickOne = (page, re) => page.evaluate((re) => { const b = [...document.querySelectorAll('#dialogue-choices-row .dialogue-choice-btn')].find((x) => new RegExp(re, 'i').test(x.innerText)); b?.click(); return !!b; }, re);
const use = async (page, id, pick) => {
  await page.evaluate((id) => { const g = window.game; g.player.actor.hold?.release(true); g.hud.runPlaceAction(id); }, id);
  if (!pick) return;
  await wait(350);
  await pickOne(page, pick);
};

export async function run(browser, check) {
  const ctx = await newPlayer(browser);
  const { page, log } = await open(ctx);
  await closeDialogs(page);
  await page.evaluate(() => { const be = window.game.hud.backend; be.data.walletCash += 2e6; be.data.stats.energy = 30; be.data.stats.hunger = 20; be.saveData(); window.game.world.skyEnvironment.setHour(14); });
  const cash = () => page.evaluate(() => window.game.hud.backend.getData().walletCash);
  await page.evaluate(() => { const g = window.game; void g.world.interiorManager.enterInterior('roadside-nicon-hotel', g.player, g.cameraManager, g.hud, g.world); });
  await at(page, 'nicon-hotel$');
  await use(page, 'place_nicon-hotel_lift');
  await advance(page, 4);
  const refused = await at(page, 'nicon-hotel$', 1);
  const before = await cash();
  await use(page, 'place_nicon-hotel_checkin', 'deluxe room, tonight');
  await done(page);
  const stay = await page.evaluate(() => ({ stay: window.game.modules.niconStay.current(), key: window.game.hud.backend.getData().inventory.some((i) => i.id === 'nicon_key') }));
  const paid = before - (await cash());
  check('nicon: without a key the lift stays; at the desk a room is paid for and its key handed over', !!refused && stay.stay?.room >= 801 && stay.key && paid === 285000, { refused, stay, paid });

  await use(page, 'place_nicon-hotel_lift');
  const floor = await at(page, 'nicon-hotel-floor$');
  const other = [801, 802, 803, 804, 805, 806].find((n) => n !== stay.stay?.room);
  await use(page, `place_nicon-hotel-floor_room${other}`);
  await done(page);
  const shut = await at(page, 'nicon-hotel-floor$', 1);
  await use(page, `place_nicon-hotel-floor_room${stay.stay?.room}`);
  const room = await at(page, 'nicon-hotel-room$');
  check('nicon: the lift goes up to the rooms; another door stays shut, their own opens into their room', !!floor && !!shut && !!room, { floor, shut, room });

  await use(page, 'place_nicon-hotel-room_bed');
  const lying = await playUntil(page, () => (window.game.player.actor.pose.legs === 'lie' && window.game.player.actor.hold ? true : null), 25);
  await advance(page, 9);
  const rested = await page.evaluate(() => window.game.hud.backend.getData().stats.energy);
  await page.evaluate(() => window.game.player.actor.hold?.release());
  await done(page);
  check('nicon: they sleep in the bed as long as they like, and wake rested', !!lying && rested >= 95, { lying, rested });

  await use(page, 'place_nicon-hotel-room_bath');
  await done(page);
  await use(page, 'place_nicon-hotel-room_phone', 'prawns');
  await done(page);
  const served = await playUntil(page, () => (window.game.modules.NiconState.deluxe.state().order?.stage === 'served' ? true : null), 60);
  await use(page, 'place_nicon-hotel-room_phone');
  await done(page);
  const fed = await page.evaluate(() => { const s = window.game.hud.backend.getData().stats; return { hunger: s.hunger, hygiene: s.hygiene }; });
  check('nicon: a bath, and room service brought up and eaten at the desk', !!served && fed.hunger > 60 && fed.hygiene > 90, { served, fed });

  await page.evaluate(() => window.game.hud.onExitInterior());
  const corridor = await at(page, 'nicon-hotel-floor$');
  await use(page, 'place_nicon-hotel-floor_lift');
  const lobby = await at(page, 'nicon-hotel$');
  await use(page, 'place_nicon-hotel_pool');
  const pool = await at(page, 'nicon-hotel-pool$');
  await use(page, 'place_nicon-hotel-pool_swim');
  const swam = await playUntil(page, () => (window.game.player.mesh.position.y < -0.5 ? true : null), 20);
  await done(page, 60);
  const dry = await page.evaluate(() => window.game.player.mesh.position.y);
  check('nicon: out by the corridor and the lift; the pool is swum in and climbed out of', !!corridor && !!lobby && !!pool && !!swam && Math.abs(dry) < 0.1, { corridor, lobby, pool, swam, dry });

  // School
  await makeOpen(page, 'chrisland-school');
  await page.evaluate(async () => { const g = window.game; const im = g.world.interiorManager; await im.exitCurrentInterior(g.player, g.cameraManager, g.hud, g.world); void im.enterInterior('interior_place_chrisland-school', g.player, g.cameraManager, g.hud, g.world); });
  await at(page, 'chrisland-school$');
  const academics = () => page.evaluate(() => window.game.hud.backend.getData().skills.academics);
  const was = await academics();
  await use(page, 'place_chrisland-school_lesson');
  const asked = await playUntil(page, () => document.querySelector('#dialogue-choices-row .dialogue-choice-btn') ? { text: document.getElementById('game-dialogue-overlay')?.innerText ?? '', legs: window.game.player.actor.pose.legs } : null, 30);
  // The right answer to the first question of each subject
  await pickOne(page, '\\b3\\b|has a book|Oxygen|^\\D*36|Less of it');
  await advance(page, 1);
  const now = await academics();
  check('nicon: at school a free desk is sat at, the teacher asks, and the right answer is learned from', !!asked && asked.legs === 'sit' && now > was, { asked, was, now });
  check('nicon: no errors in the page', log.errors.length === 0, log.errors.slice(0, 5));
  await ctx.close();
}
