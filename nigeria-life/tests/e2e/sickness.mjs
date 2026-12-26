// Falling ill: malaria from the night's mosquitoes (likelier in the rain, unwashed, run down),
// typhoid from food eaten out unwashed. Ill, the player tires and their health slips, work is
// docked, and the Health app says what it is and the three ways back: the pharmacist in person
// (drugs, well after a night's sleep), the doctor at LASUTH (treated there and then), or rest
// (two sleeps mend a mild malaria; typhoid only gets worse).
import { open, newPlayer, closeDialogs, wait, playUntil, money } from './lib.mjs';

const enter = async (page, key) => {
  await page.evaluate((k) => {
    const g = window.game;
    const card = g.world.interactiveObjects.find((o) => o.id === `roadside-${k}`);
    g.world.skyEnvironment.setHour(12);
    g.player.stopMoving();
    g.player.mesh.position.set(card.interactionPoint.x, 0, card.interactionPoint.z);
    g.hud.showInteractionCard(card);
    document.getElementById('card-action-btn')?.click();
  }, key);
  await playUntil(page, () => (window.game.world.interiorManager.currentInterior && !window.game.world.interiorManager.isTransitioning ? true : null), 20);
  await wait(400);
};
const leave = async (page) => {
  await page.evaluate(() => { const g = window.game; g.world.interiorManager.exitCurrentInterior(g.player, g.cameraManager, g.hud, g.world); });
  await wait(1200);
};
const talkTo = async (page, id, button) => {
  const seen = await page.evaluate((id) => {
    const g = window.game;
    const o = g.world.interiorManager.getActiveInteractiveObjects().find((x) => x.id === id);
    if (!o) return null;
    g.player.stopMoving();
    g.player.mesh.position.set(o.interactionPoint.x, 0, o.interactionPoint.z);
    g.hud.showInteractionCard(o);
    const label = document.getElementById('card-action-btn')?.textContent ?? '';
    document.getElementById('card-action-btn')?.click();
    return label;
  }, id);
  const said = await playUntil(page, () => document.getElementById('game-dialogue-overlay')?.innerText || null, 12);
  await page.evaluate((t) => [...document.querySelectorAll('#game-dialogue-overlay button')].find((b) => b.textContent.includes(t))?.click(), button);
  await wait(400);
  return { label: seen, said };
};

export async function run(browser, check) {
  const ctx = await newPlayer(browser);
  const { page, log } = await open(ctx, { life: true });
  await closeDialogs(page);
  const S = (fn, arg) => page.evaluate(fn, arg);

  // Likelier in the rain, unwashed
  const odds = await S(() => {
    const g = window.game; const be = g.hud.backend; const sick = g.modules.Sickness.get();
    g.world.weather.currentWeather = 'sunny';
    be.modifyNeed('hygiene', 100); be.modifyNeed('health', 100);
    const dry = sick.malariaChance();
    g.world.weather.currentWeather = 'rainy';
    be.modifyNeed('hygiene', -90);
    const wet = sick.malariaChance();
    g.world.weather.currentWeather = 'sunny';
    be.modifyNeed('hygiene', 100);
    return { dry, wet };
  });
  check('sickness: malaria is likelier on a rainy night and unwashed than on a dry night, washed', odds.wet > odds.dry * 2, odds);

  // Ill with malaria: the Health app, the drain, the docked work
  const ill = await S(async () => {
    const g = window.game; const be = g.hud.backend; const sick = g.modules.Sickness.get();
    sick.fallIll('malaria', 1);
    be.modifyNeed('energy', 100); be.modifyNeed('health', 100);
    const e0 = be.getData().stats.energy, h0 = be.getData().stats.health;
    sick.tick(); sick.tick(); sick.tick();
    const st = be.getData().stats;
    g.hud.phoneModal.openApp('health');
    await new Promise((r) => setTimeout(r, 400));
    const card = document.getElementById('health-sick')?.innerText ?? '';
    const cures = [...document.querySelectorAll('#health-cures .nl-row')].map((r) => r.innerText.replace(/\s+/g, ' '));
    g.hud.phoneModal.close();
    return { energy: e0 - st.energy, health: h0 - st.health, docked: be.poorShape(), card, cures };
  });
  check('sickness: with malaria the player tires and their health slips, work is docked for it, and Health says what it is with three ways back',
    ill.energy > 0 && ill.health > 0 && /sick with malaria/.test(ill.docked ?? '') && /malaria/.test(ill.card) && ill.cures.length === 3 && /Pharmacist/.test(ill.cures[0]) && /LASUTH/.test(ill.cures[1]) && /Rest/.test(ill.cures[2]), ill);

  // Rest: two good sleeps mend a mild malaria
  const rest = await S(() => { const sick = window.game.modules.Sickness.get(); sick.slept(); const after1 = sick.ill; sick.slept(); return { after1, after2: sick.ill }; });
  check('sickness: a mild malaria is rested off in two good sleeps', rest.after1 === 'malaria' && rest.after2 === null, rest);

  // Typhoid does not rest off: it gets worse
  const typh = await S(() => { const sick = window.game.modules.Sickness.get(); sick.fallIll('typhoid', 1); sick.slept(); sick.slept(); return { ill: sick.ill, severity: sick.severity }; });
  check('sickness: typhoid is not rested off: after two sleeps it is still there, and worse', typh.ill === 'typhoid' && typh.severity === 2, typh);

  // The pharmacist, in person: drugs, then well after a sleep
  await enter(page, 'awolowo-pharmacy');
  const m0 = await money(page);
  const pharm = await talkTo(page, 'sick_carer_awolowo-pharmacy', 'Buy the drugs');
  const m1 = await money(page);
  const treated = await S(() => window.game.modules.Sickness.get().treated);
  const slept = await S(() => { const sick = window.game.modules.Sickness.get(); sick.slept(); return sick.ill; });
  check('sickness: at the pharmacy the pharmacist waits for the sick; told, she names typhoid and sells the antibiotics (₦9,000); after a night\'s sleep it is gone',
    /Tell Pharmacist Ngozi/.test(pharm.label ?? '') && /typhoid/.test(pharm.said ?? '') && m0.total - m1.total === 9_000 && treated && slept === null, { pharm, paid: m0.total - m1.total, treated, slept });
  await leave(page);

  // The doctor at LASUTH: tested and well there and then
  // Weak, not at 0: health at 0 is a collapse, and the player would wake in the nearest hospital instead
  await S(() => { const be = window.game.hud.backend; be.modifyNeed('health', -Math.min(40, be.getData().stats.health - 15)); window.game.modules.Sickness.get().fallIll('malaria', 2); });
  await enter(page, 'lasuth');
  const h0 = await S(() => window.game.hud.backend.getData().stats.health);
  const m2 = await money(page);
  const doc = await talkTo(page, 'sick_carer_lasuth', 'Be treated now');
  const m3 = await money(page);
  const after = await S(() => ({ ill: window.game.modules.Sickness.get().ill, health: window.game.hud.backend.getData().stats.health }));
  check('sickness: at LASUTH the doctor tests, finds a serious malaria, and treats it there and then (₦25,000): well at once, health up',
    /See Dr Adeyemi/.test(doc.label ?? '') && /serious/.test(doc.said ?? '') && m2.total - m3.total === 25_000 && after.ill === null && after.health > h0, { doc, paid: m2.total - m3.total, after, h0 });
  await leave(page);

  // Typhoid caught from food eaten out, unwashed
  const caught = await S(() => {
    const g = window.game; const be = g.hud.backend; const sick = g.modules.Sickness.get();
    sick.hooks.roll = () => 0;
    be.modifyNeed('hygiene', -95);
    be.modifyNeed('hunger', -40);
    be.modifyNeed('hunger', 30);
    const ill = sick.ill;
    be.modifyNeed('hygiene', 100);
    return ill;
  });
  check('sickness: eating out while unwashed can bring typhoid', caught === 'typhoid', { caught });

  check('sickness: no errors in the page', log.errors.length === 0, log.errors.slice(0, 5));
}
