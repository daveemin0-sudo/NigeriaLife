// A crash stays with a car the player owns: the dents, the marks, the broken lamps and the missing
// bonnet are still on it after the game is closed and opened again, its condition shows it, its card says so, and it smokes only while its engine runs. The mechanic at Ladipo puts it
// right, and then it stays right.
import { open, newPlayer, closeDialogs, wait, reload, money } from './lib.mjs';

/** The player's own Corolla as it stands in the street, and its record */
const car = (page) => page.evaluate(() => {
  const g = window.game;
  const out = g.ownedVehicles.mine()[0];
  const v = out?.vehicle;
  const id = out?.id;
  const record = id ? g.garage.record(id) : null;
  const d = v?.damage;
  const bay = v?.mesh.getObjectByName('engine bay');
  const marks = v?.mesh.getObjectByName('damage marks');
  // Body meshes whose shape is the car's own (dented), not the shared one
  let ownShapes = 0;
  v?.mesh.traverse((o) => { if (o.isMesh && d && d.owned?.has(o.geometry)) ownShapes += 1; });
  const card = id ? g.world.interactiveObjects.find((o) => o.id === `veh-own-${id}`) : null;
  return {
    id, out: !!v,
    faces: d ? { ...d.faces } : null, bonnetOff: d?.bonnetOff ?? null, health: d ? +d.health.toFixed(3) : null, power: d ? +d.power.toFixed(2) : null,
    bay: !!bay && bay.visible && !!bay.parent, marks: marks?.children.length ?? 0, ownShapes,
    smoke: d ? d.smoke.length : 0,
    record: record ? { condition: record.condition, damage: record.damage ?? null } : null,
    card: card?.description ?? null,
  };
});

export async function run(browser, check) {
  const ctx = await newPlayer(browser);
  const { page, log } = await open(ctx);
  await closeDialogs(page);
  // A Corolla of their own, brought to the kerb beside them
  await page.evaluate(async () => {
    const g = window.game;
    g.world.skyEnvironment.setHour(11);
    const b = g.hud.backend;
    b.data.bank.balance += 60_000_000;
    b.saveData();
    const made = await g.garage.buyNew('sedan');
    g.ownedVehicles.bringRound(made.vehicleId);
    g.ownedVehicles.sync();
  });
  await wait(1500);
  const fresh = await car(page);
  check('crashsave: a new car of their own is whole', fresh.out && fresh.health === 1 && !fresh.record.damage && fresh.record.condition === 100, fresh);

  // Driven into something head on at about 100 km/h, and scraped down its left side
  await page.evaluate(async () => {
    const g = window.game;
    const v = g.ownedVehicles.mine()[0].vehicle;
    g.player.stopMoving();
    g.player.mesh.position.copy(v.mesh.position);
    g.enterVehicle(v);
    v.impact('front', 28);
    await new Promise((r) => setTimeout(r, 600));
    v.impact('left', 9, true);
    await new Promise((r) => setTimeout(r, 300));
  });
  // (written down a moment after, on a slow phone a few seconds)
  await page.waitForFunction(() => { const g = window.game; return !!g.garage.record(g.ownedVehicles.mine()[0].id)?.damage; }, { timeout: 30000 }).catch(() => undefined);
  await wait(600);
  const whileIn = await car(page);
  check('crashsave: the crash is kept on the car\'s record the moment it happens, before the driver gets out',
    !!whileIn.record.damage && whileIn.record.damage.front > 0.5 && whileIn.record.damage.bonnetOff === true, whileIn.record);
  await page.evaluate(() => window.game.exitVehicle());
  await wait(800);
  const left = await car(page);
  check('crashsave: got out, the car keeps its damage, and its condition falls with it',
    left.record.damage?.left > 0 && left.record.condition <= Math.round(left.health * 100) && left.record.condition < 70, left);

  // Closed and opened again
  await reload(page, 4000);
  await closeDialogs(page);
  await page.evaluate(() => window.game.ownedVehicles.sync());
  await wait(3000);
  const back = await car(page);
  check('crashsave: after the game is opened again the car is still smashed: the same damage, the bonnet gone and the engine showing, scratches, the panels pushed in',
    back.out && Math.abs(back.faces.front - left.faces.front) < 0.01 && Math.abs(back.faces.left - left.faces.left) < 0.01 && back.bonnetOff === true && back.bay && back.marks > 0 && back.ownShapes > 0,
    back);
  check('crashsave: it has lost power from the crash, and its card says it needs a mechanic', back.power < 1 && /smashed from a crash/.test(back.card ?? ''), { power: back.power, card: back.card });
  // Parked with the engine off it does not go on smoking
  await wait(1500);
  const parked = await car(page);
  check('crashsave: parked with the engine off, it does not smoke', parked.smoke === 0, { smoke: parked.smoke });

  // The mechanic at Ladipo: the car on the list, paid, put right
  const before = await money(page);
  await page.evaluate(() => window.game.offerRepairs());
  await wait(400);
  const offered = await page.evaluate(() => document.getElementById('game-dialogue-overlay')?.innerText ?? null);
  await page.evaluate(() => [...document.querySelectorAll('#game-dialogue-overlay button')].find((b) => /Corolla/.test(b.textContent))?.click());
  await wait(1500);
  await page.evaluate(() => window.game.ownedVehicles.sync());
  await wait(500);
  const after = await money(page);
  const fixed = await car(page);
  check('crashsave: the mechanic at Ladipo has it on the list, is paid, and puts it right: no dents, the bonnet back, condition 100%',
    /Corolla/.test(offered ?? '') && after.total < before.total && fixed.health === 1 && !fixed.bay && fixed.marks === 0 && !fixed.record.damage && fixed.record.condition === 100,
    { offered: offered?.slice(0, 160), paid: before.total - after.total, fixed });
  await reload(page, 4000);
  await closeDialogs(page);
  await page.evaluate(() => window.game.ownedVehicles.sync());
  await wait(2500);
  const still = await car(page);
  check('crashsave: and opened again, it is still whole', still.out && still.health === 1 && !still.bay && !still.record.damage, still);

  check('crashsave: no errors in the page', log.errors.length === 0, log.errors.slice(0, 5));
  await ctx.close();
}
