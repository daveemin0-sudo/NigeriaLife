// Health at 0 from any cause (hunger or a crash) and the player collapses: they come round inside the nearest
// hospital in the city they are in, treated, with health back at 50. Out of the car first (it stays parked where
// it stopped), and out of a room first. Never the old (0, 0, 0). The bill is not taken from the account: it is
// owed, and paid at the hospital's desk with a visible hand-over (rule 5), or left owing if the player cannot
// pay or walks out.
import { open, newPlayer, closeDialogs, wait, advance, money, enterInterior, useStation, leaveByDoor } from './lib.mjs';

const switchCity = async (page, city) => {
  await page.evaluate((c) => {
    const g = window.game;
    g.world.cityManager.switchCity(c, g.player, (objs) => { g.world.interactiveObjects = objs; });
  }, city);
  await advance(page, 1);
  await wait(500);
};

const leaveRoom = async (page) => {
  if (await page.evaluate(() => window.game.world.interiorManager.isPlayerInside())) await leaveByDoor(page);
  await wait(800);
};

/** Health set to 0 by `cause`, then a moment of play: where the player is, how they are, what is owed and paid */
const collapseBy = (page, cause) => page.evaluate(async (cause) => {
  const g = window.game;
  const be = g.hud.backend;
  const bills = () => (be.getData().transactionHistory || []).filter((t) => t.type === 'MEDICAL_BILL').length;
  const before = { bills: bills(), owed: be.hospitalBill, cash: be.getData().walletCash + be.getData().bank.balance };
  if (cause === 'hunger') {
    be.data.stats.hunger = 0;
    be.data.stats.health = 0.01;
  } else {
    be.modifyNeed('health', -1000);
  }
  for (let i = 0; i < 10; i++) {
    await g.advance(0.2);
    await new Promise((r) => setTimeout(r, 120));
  }
  // The doors take a moment (out of a room, into the hospital): wait for them
  const im = g.world.interiorManager;
  for (let i = 0; i < 60 && (im.busy || g.collapsing); i++) await new Promise((r) => setTimeout(r, 150));
  await g.advance(0.2);
  const p = g.player.position;
  const room = im.currentInterior;
  return {
    city: g.world.cityManager.currentCityId,
    at: { x: +p.x.toFixed(1), z: +p.z.toFixed(1) },
    origin: Math.hypot(p.x, p.z) < 0.5,
    inside: im.isPlayerInside(),
    room: room ? `${room.type} ${room.id} ${room.name}` : null,
    driving: g.player.isDriving,
    health: Math.round(be.getData().stats.health),
    owedAdded: be.hospitalBill - before.owed,
    owed: be.hospitalBill,
    billsPaidNow: bills() - before.bills,
    moneyTaken: before.cash - (be.getData().walletCash + be.getData().bank.balance),
    toast: [...document.querySelectorAll('.game-toast, .toast, [class*="toast"]')].map((t) => t.textContent).join(' | ').slice(-300),
  };
}, cause);

const inHospital = (r) => r.inside && /hospital|lasuth|upth/i.test(r.room ?? '');
const landed = (r) => !r.origin && inHospital(r) && !r.driving && r.health === 50 && r.owedAdded === 2500 && r.billsPaidNow === 0 && r.moneyTaken === 0;

/** At the hospital's desk: the station's choice that settles the bill, picked; the hand-over acted out */
const payAtDesk = async (page) => {
  const desk = await page.evaluate(() => {
    const list = window.game.world.interiorManager.getActiveInteractiveObjects();
    const station = (re) => list.find((x) => /^place_/.test(x.id) && re.test(x.id));
    const o = list.find((x) => x.id === 'hosp_reception') ?? station(/_records$/) ?? station(/_ward$/);
    return o ? { id: o.id, name: o.name } : null;
  });
  if (!desk) return { desk: null };
  const before = await page.evaluate(() => { const be = window.game.hud.backend; const d = be.getData(); return { owed: be.hospitalBill, cash: d.walletCash + d.bank.balance, bills: (d.transactionHistory || []).filter((t) => t.type === 'MEDICAL_BILL').length }; });
  const used = await useStation(page, desk.id);
  // A place's desk asks first: the bill is its first choice
  const choice = await page.evaluate(() => {
    const btn = [...document.querySelectorAll('.dialogue-choice-btn')].find((b) => /emergency bill/i.test(b.textContent));
    const text = document.getElementById('game-dialogue-overlay')?.textContent?.replace(/\s+/g, ' ') ?? '';
    const first = /emergency bill/i.test(document.querySelector('.dialogue-choice-btn')?.textContent ?? '') || !btn;
    if (btn) btn.click();
    return { picked: !!btn, first, text: text.slice(0, 240) };
  });
  if (choice.picked) { await advance(page, 3.5); await wait(400); }
  const after = await page.evaluate(() => { const be = window.game.hud.backend; const d = be.getData(); const toasts = [...document.querySelectorAll('[class*="toast"]')].map((t) => t.textContent).join(' | '); return { owed: be.hospitalBill, cash: d.walletCash + d.bank.balance, bills: (d.transactionHistory || []).filter((t) => t.type === 'MEDICAL_BILL').length, said: ((document.getElementById('game-dialogue-overlay')?.textContent ?? '') + ' ' + toasts).replace(/\s+/g, ' ').slice(-300) }; });
  await closeDialogs(page);
  return { desk, used, choice, before, after, paid: before.cash - after.cash };
};

export async function run(browser, check) {
  const ctx = await newPlayer(browser);
  const { page, log } = await open(ctx);
  await closeDialogs(page);
  await page.evaluate(() => {
    const g = window.game;
    g.world.skyEnvironment.setHour(11);
    g.hud.backend.data.walletCash += 200000;
    g.hud.backend.saveData();
  });

  // Lagos, on foot, from hunger (the old cause)
  const hunger = await collapseBy(page, 'hunger');
  check('collapse: in Lagos, hunger at 0 takes health to 0; the player wakes inside a Lagos hospital with health 50, ₦2,500 owed and nothing taken yet', hunger.city === 'lagos' && landed(hunger), hunger);

  // The bill handed over at the desk
  const paid = await payAtDesk(page);
  check('collapse: in Lagos the bill is paid at the hospital desk, as a hand-over: ₦2,500 once, nothing owed after', paid.desk && paid.before.owed === 2500 && paid.after.owed === 0 && paid.paid === 2500 && paid.after.bills - paid.before.bills === 1, paid);
  await leaveRoom(page);

  // Lagos, at the wheel: out of the car, which stays where it stopped
  const drive = await page.evaluate(() => {
    const g = window.game;
    const v = g.world.vehicles.drivableVehicles.find((c) => c.type === 'sedan');
    g.player.stopMoving();
    g.player.mesh.position.copy(v.mesh.position);
    g.enterVehicle(v);
    window.__car = v;
    return { driving: g.player.isDriving, x: v.mesh.position.x, z: v.mesh.position.z };
  });
  const crash = await collapseBy(page, 'injury');
  const carAfter = await page.evaluate(() => ({ x: window.__car.mesh.position.x, z: window.__car.mesh.position.z, driver: !!window.__car.driver }));
  check('collapse: in Lagos at the wheel, a crash that takes health to 0 gets the player out and into the hospital with health 50', drive.driving && landed(crash), crash);
  check('collapse: the car is left parked where it stopped, with nobody in it', !carAfter.driver && Math.hypot(carAfter.x - drive.x, carAfter.z - drive.z) < 3, { drive, carAfter });

  // Walking out without paying: still owed, and still owed after a reload
  await leaveRoom(page);
  const walked = await page.evaluate(() => ({ inside: window.game.world.interiorManager.isPlayerInside(), owed: window.game.hud.backend.hospitalBill }));
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction('window.game && window.game.hud', { timeout: 120000 });
  await wait(3000);
  await closeDialogs(page);
  const reloaded = await page.evaluate(() => window.game.hud.backend.hospitalBill);
  check('collapse: walking out without paying leaves the bill owed, and it is still owed after a reload', !walked.inside && walked.owed === 2500 && reloaded === 2500, { walked, reloaded });

  // Lagos, inside a room: out of the room first, into the hospital; a second collapse adds to what is owed
  await enterInterior(page, 'buka');
  const inRoom = await page.evaluate(() => window.game.world.interiorManager.isPlayerInside());
  const room = await collapseBy(page, 'injury');
  check('collapse: in Lagos inside a room, the player is brought out of it and wakes in the hospital; the bills add up (₦5,000 owed)', inRoom && landed(room) && room.owed === 5000, { inRoom, ...room });

  // No money: the desk cannot take it, and it stays owed
  const broke = await page.evaluate(() => { const be = window.game.hud.backend; const keep = { cash: be.data.walletCash, bank: be.data.bank.balance }; be.data.walletCash = 0; be.data.bank.balance = 0; be.saveData(); return keep; });
  const unpaid = await payAtDesk(page);
  check('collapse: with no money the desk cannot take the bill, says so, and it stays owed', unpaid.desk && unpaid.after.owed === 5000 && unpaid.paid === 0 && /do not have/i.test(unpaid.after.said + unpaid.choice.text), unpaid);
  await page.evaluate((keep) => { const be = window.game.hud.backend; be.data.walletCash = keep.cash; be.data.bank.balance = keep.bank; be.saveData(); }, broke);
  const settled = await payAtDesk(page);
  check('collapse: with the money back, the whole ₦5,000 is paid at the desk in one hand-over', settled.after.owed === 0 && settled.paid === 5000, settled);
  await leaveRoom(page);

  // Abuja and Port Harcourt: the hospital in that city, not a ride back to Lagos, and its own desk
  for (const city of ['abuja', 'port_harcourt']) {
    await switchCity(page, city);
    const there = await collapseBy(page, 'injury');
    const name = city === 'abuja' ? 'Abuja' : 'Port Harcourt';
    check(`collapse: in ${name}, the player wakes inside that city's own hospital with health 50 and ₦2,500 owed`, there.city === city && landed(there), there);
    const desk = await payAtDesk(page);
    check(`collapse: in ${name}, the bill is offered first at the hospital's desk and paid there as a hand-over`, desk.desk && desk.choice.picked && desk.choice.first && desk.after.owed === 0 && desk.paid === 2500, desk);
    await leaveRoom(page);
  }

  const m = await money(page);
  check('collapse: the money adds up (nothing negative)', m.cash >= 0 && m.bank >= 0, m);
  check('collapse: no errors in the page', log.errors.length === 0, log.errors.slice(0, 5));
  await ctx.close();
}
