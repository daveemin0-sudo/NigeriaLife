// Stories: five storylines told in episodes out in Lagos. Started on the phone, the caller rings
// (answer or decline); on the call, the way there (drive, cab, or on foot behind the marker); the
// person waits inside the place with a star; the talk is close up and the answers are remembered;
// the end card says the next episode finds the player tomorrow; when it is due the caller rings by
// themselves, says what happened last time, and the story goes on by what the player chose.
import { open, newPlayer, closeDialogs, wait, playUntil } from './lib.mjs';

const enter = async (page, key) => {
  await page.evaluate((k) => {
    const g = window.game;
    const card = g.world.interactiveObjects.find((o) => o.id === `roadside-${k}`);
    g.world.skyEnvironment.setHour(13);
    g.player.stopMoving();
    g.player.mesh.position.set(card.interactionPoint.x, 0, card.interactionPoint.z);
    g.hud.showInteractionCard(card);
    document.getElementById('card-action-btn')?.click();
  }, key);
  await playUntil(page, () => (window.game.world.interiorManager.currentInterior && !window.game.world.interiorManager.isTransitioning ? true : null), 20);
  await wait(300);
};
const pick = (page, text) => page.evaluate((t) => {
  const b = [...document.querySelectorAll('#game-dialogue-overlay button')].find((x) => x.textContent.includes(t));
  b?.click();
  return !!b;
}, text);
const said = (page) => playUntil(page, () => document.getElementById('game-dialogue-overlay')?.innerText || null, 10);

export async function run(browser, check) {
  const ctx = await newPlayer(browser);
  const { page, log } = await open(ctx, { life: true });
  await closeDialogs(page);

  // ---- The app, and the first call
  await page.evaluate(() => window.game.hud.phoneModal.openApp('stories'));
  await wait(400);
  const list = await page.evaluate(() => [...document.querySelectorAll('#story-list .nl-row')].map((r) => r.innerText.split('\n')[0]));
  await page.evaluate(() => document.querySelector('[data-act="open"][data-arg="story-love"]')?.click());
  await wait(300);
  await page.evaluate(() => document.getElementById('story-start')?.click());
  const ring = await playUntil(page, () => document.getElementById('nl-story-call')?.innerText || null, 5);
  check('stories: the phone has five storylines; starting Jollof and Questions, Aunty Kemi rings: name, story and episode, Answer or Decline',
    list.length === 5 && /Aunty Kemi/.test(ring ?? '') && /Episode 1/.test(ring ?? '') && /Answer/.test(ring ?? '') && /Decline/.test(ring ?? ''), { list, ring });

  await page.evaluate(() => document.getElementById('nl-story-accept')?.click());
  const call = await said(page);
  const ways = await page.evaluate(() => [...document.querySelectorAll('#game-dialogue-overlay button')].map((b) => b.textContent.trim()));
  await pick(page, 'Show me the way');
  await wait(400);
  const going = await page.evaluate(() => ({ status: window.game.modules.Stories.get().status(window.game.modules.Stories.get().line('story-love')), marker: !!window.game.guideMarker?.group?.visible || !!window.game.guideMarker }));
  check('stories: answered, Aunty Kemi says who and where (Tolani, Freedom Park) and offers drive, cab or the way on foot; the way on foot puts up the marker and the story is under way',
    /Tolani/.test(call ?? '') && /Freedom Park/.test(call ?? '') && ways.some((w) => /drive/.test(w)) && ways.some((w) => /cab/.test(w)) && going.status === 'going' && going.marker, { call, ways, going });

  // ---- The person in the place, and the talk
  await enter(page, 'freedom-park');
  const person = await page.evaluate(() => {
    const g = window.game;
    const o = g.world.interiorManager.getActiveInteractiveObjects().find((x) => x.id === 'story_person_freedom-park');
    if (!o) return null;
    g.player.stopMoving();
    g.player.mesh.position.set(o.interactionPoint.x, 0, o.interactionPoint.z);
    g.hud.showInteractionCard(o);
    const label = document.getElementById('card-action-btn')?.textContent ?? '';
    document.getElementById('card-action-btn')?.click();
    return { label, visible: o.mesh.visible && !!o.mesh.parent };
  });
  const first = await said(page);
  const close = await page.evaluate(() => window.game.modules.Stories.talking);
  await pick(page, 'Aunty Kemi exaggerates');
  await wait(300);
  const second = await said(page);
  await pick(page, 'The food');
  await wait(300);
  const last = await said(page);
  await pick(page, 'Continue');
  const card = await playUntil(page, () => document.getElementById('nl-story-end')?.innerText || null, 5);
  check('stories: inside Freedom Park Tolani waits with a star card "Talk to Tolani"; the talk is close up, her reply follows the answer given, and the episode ends on its card: next episode tomorrow',
    !!person?.visible && /Talk to Tolani/.test(person?.label ?? '') && /Benz/.test(first ?? '') && close === true && /refinery/.test(second ?? '') && /Amala Shitta/.test(last ?? '') && /Freedom Park/.test(card ?? '') && /Episode 2 will find you tomorrow/.test(card ?? ''),
    { person, first, close, second, last, card });
  await page.evaluate(() => document.getElementById('nl-story-end-ok')?.click());
  const after = await page.evaluate(() => {
    const S = window.game.modules.Stories.get();
    return { status: S.status(S.line('story-love')), talking: window.game.modules.Stories.talking, memory: S.state('story-love').memory[0], gone: !window.game.world.interiorManager.getActiveInteractiveObjects().some((x) => x.id === 'story_person_freedom-park') };
  });
  check('stories: after the episode the view is back out, Tolani has gone, what the player said is remembered, and episode 2 waits for tomorrow',
    after.status === 'waiting' && after.talking === false && after.gone && after.memory?.length === 2, after);

  // ---- Next day: the caller finds the player by themselves, with what happened last time
  await page.evaluate(() => { const g = window.game; g.world.interiorManager.exitCurrentInterior(g.player, g.cameraManager, g.hud, g.world); });
  await wait(1500);
  await page.evaluate(() => window.game.modules.Stories.get().dueNow('story-love'));
  const rang = await playUntil(page, () => document.getElementById('nl-story-call')?.innerText || null, 40);
  await page.evaluate(() => document.getElementById('nl-story-accept')?.click());
  const recap = await said(page);
  check('stories: when the next episode is due Aunty Kemi rings by herself; the call starts with what happened last time and goes on by it (Tolani found you honest)',
    /Episode 2/.test(rang ?? '') && /Last time/.test(recap ?? '') && /truth/.test(recap ?? '') && /refreshingly honest/.test(recap ?? '') && /Amala Shitta/.test(recap ?? ''), { rang, recap });
  await pick(page, 'Show me the way');
  await wait(300);

  // ---- The ending is told by the answers
  const endings = await page.evaluate(() => {
    const L = window.game.modules.Stories.get().line('story-love');
    const t = L.episodes[2].talk[0].text;
    return [t({ first: 'truth', seyi: 'patient' }), t({ first: 'show' }), t({ first: 'truth', seyi: 'rush' })];
  });
  check('stories: the last episode opens differently for an honest start, a show-off start and a rushed one', new Set(endings).size === 3, endings);

  check('stories: no errors in the page', log.errors.length === 0, log.errors.slice(0, 5));
}
