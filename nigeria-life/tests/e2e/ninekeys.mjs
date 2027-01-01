// Nine Keys, chapter 1: played from the title to the key card by a driver made for this test, who keeps to the
// clearest lane, changes lane when the jeep comes, follows Chief at a distance and answers whoever asks. What is
// checked: that it can be finished, that it pays once, that leaving in the middle puts the city back, and that
// the title and the phone offer it to a new life and an old one.
import { open, newPlayer, advance, wait } from './lib.mjs';

/** At the wheel of the story's bus, and answering */
const driver = (page) => page.evaluate(() => {
  const g = window.game;
  if (g.__storyDriver) return;
  g.__storyDriver = true;
  const keys = g.input.keys;
  const step = g.step.bind(g);
  let lane = -4.9;
  let came = 0;
  const trail = [];
  const room = (x, z) => { for (let d = 8; d < 90; d += 4) if (g.modules.Bodies.carsNear(x, z + d, 2.6).some((c) => c.ref || c.parked)) return d; return 90; };
  const q = (s) => document.querySelector(s);
  g.step = (delta) => {
    const S = g.story?.running;
    if (S && !S.ui.heard) { const shout = S.ui.shout.bind(S.ui); S.ui.heard = { text: '', at: -9 }; S.ui.shout = (text, colour) => { S.ui.heard = { text, at: S.time }; shout(text, colour); }; }
    const heard = (what, long) => !!S && what.test(S.ui.heard.text) && S.time - S.ui.heard.at < long;
    const v = g.player.currentVehicle;
    if (S && !S.cine && v && !window.__handsOff) {
      const p = v.mesh.position;
      const yaw = Math.atan2(Math.sin(v.mesh.rotation.y), Math.cos(v.mesh.rotation.y));
      const job = q('.nk-job').innerText;
      const m = job.match(/([\d.]+) (k?m)/);
      const far = m ? +m[1] * (m[2] === 'km' ? 1000 : 1) : 100;
      const jeep = g.world.scene.getObjectByName("chief's jeep");
      let off;
      let goal = 25;
      if (jeep) {
        const j = jeep.position;
        const l = trail[trail.length - 1];
        if (l && Math.hypot(l.x - j.x, l.z - j.z) > 40) trail.length = 0;
        if (!trail.length || Math.hypot(trail[trail.length - 1].x - j.x, trail[trail.length - 1].z - j.z) > 1) trail.push({ x: j.x, z: j.z });
        let n = 0;
        let near = Infinity;
        trail.forEach((t, i) => { const d = Math.hypot(t.x - p.x, t.z - p.z); if (d < near) { near = d; n = i; } });
        const t = trail[Math.min(trail.length - 1, n + 9)];
        off = Math.atan2(t.x - p.x, t.z - p.z) - yaw;
        off = Math.atan2(Math.sin(off), Math.cos(off));
        // (he looks in his mirror: off the pedal until he is well ahead)
        goal = far < 22 ? 0 : heard(/LOOKING/, 4) && far < 40 ? 3 : Math.abs(off) > 0.25 ? 7 : Math.max(0, Math.min(24, 12 + (far - 34) * 0.4));
      } else {
        const lanes = p.z > -170 ? [-1.8, -4.9] : [-1.8, -4.9, -8];
        const free = lanes.map((x) => room(x, p.z));
        const charge = heard(/CHANGE LANE/, 5);
        if (charge && !came) { came = 1; const others = lanes.filter((x) => Math.abs(x - lane) > 1); lane = others.sort((a, b) => room(b, p.z) - room(a, p.z))[0]; }
        else if (!charge) { came = 0; const now = Math.max(0, lanes.indexOf(lane)); const best = free.indexOf(Math.max(...free)); lane = lanes[free[best] > free[now] + 12 ? best : now]; }
        off = Math.atan2(lane - p.x, 16) - yaw;
        goal = /gold ring/.test(job) ? Math.min(16, 3 + far * 0.4) : Math.min(25, 6 + room(lane, p.z) * 0.45);
      }
      for (const c of ['w', 'a', 's', 'd']) keys[c] = false;
      if (v.currentSpeed < goal) keys.w = true;
      else if (v.currentSpeed > goal + 2) keys.s = true;
      if (off > 0.03) keys.a = true;
      else if (off < -0.03) keys.d = true;
    }
    if (S && !S.cine && !v) {
      // On foot: to the ring
      const ring = g.world.scene.getObjectByName('story beacon');
      if (ring) {
        const p = g.player.mesh.position;
        const d = Math.hypot(ring.position.x - p.x, ring.position.z - p.z) || 1;
        p.x += ((ring.position.x - p.x) / d) * Math.min(d, 2.5 * delta);
        p.z += ((ring.position.z - p.z) / d) * Math.min(d, 2.5 * delta);
      }
    }
    step(delta);
    if (S) {
      if (q('.nk-asks')?.classList.contains('on')) q('.nk-asks button').click();
      if (q('.nk-snap')?.classList.contains('on')) q('.nk-snap').click();
    }
  };
});

/** Plays on until a card is up (its words), or the story is over */
const untilCard = async (page, seconds) => {
  const until = Date.now() + 170_000;
  for (let t = 0; t < seconds && Date.now() < until; t += 3) {
    await advance(page, 3);
    const r = await page.evaluate(() => (!window.game.story?.playing ? 'OVER' : document.querySelector('.nk-cards').classList.contains('on') ? document.querySelector('.nk-card').innerText.replace(/\s+/g, ' ') : null));
    if (r) return r;
  }
  return null;
};
const press = (page, label) => page.evaluate((l) => { const b = [...document.querySelectorAll('.nk-card button')].find((x) => x.innerText.trim() === l); b?.click(); return !!b; }, label);
const things = (page) => page.evaluate(() => { let n = 0; window.game.world.scene.traverse((o) => { if (/^story |^the black jeep$|^chief's jeep$|^not for sale$/.test(o.name)) n++; }); return n; });

export async function run(b, check) {
  // A new life: the title offers the story first
  const a = await open(await newPlayer(b), { w: 850, h: 385, before: () => { window.__titleOn = true; } });
  const title = await a.page.evaluate(() => ({ text: document.getElementById('title-screen')?.innerText ?? '', story: !!document.querySelector('#title-story.ts-go'), skip: document.querySelector('#title-continue')?.innerText }));
  check('ninekeys: the title offers a new life the story, and a way past it', title.story && /eight other people/.test(title.text) && title.skip === 'Skip the story', title);
  await a.page.click('#title-story');
  await a.page.evaluate(() => { window.game.render = () => {}; });
  const { page } = a;
  await driver(page);
  const before = await page.evaluate(() => { const p = window.game.player.position; return { x: p.x, z: p.z }; });
  await advance(page, 3);
  const opening = await page.evaluate(() => { const g = window.game; return { playing: g.story.playing, cine: g.story.running.cine, bus: g.player.currentVehicle?.id ?? g.player.currentVehicle?.config.id, z: Math.round(g.player.currentVehicle?.mesh.position.z), hud: getComputedStyle(document.querySelector('.bottom-master-nav') ?? document.body).display }; });
  check('ninekeys: it opens on Third Mainland Bridge, in the danfo, with the game\'s buttons out of the way', opening.playing && opening.cine && opening.bus === 'story-danfo' && opening.z < -2000 && opening.hud === 'none', opening);
  // Nothing is lost by closing the game here: the place kept is not the bridge
  await page.evaluate(() => window.game.saveWorldState());
  const out = await page.evaluate(() => { window.game.input.onToggleVehicle(); return window.game.player.isDriving; });
  check('ninekeys: nobody gets out of the bus in the middle of it', out, out);
  // A shot that holds still is drawn the way it looks, not the way the game's own camera was turned
  const held = await page.evaluate(() => { const c = window.game.cameraManager.camera; const was = c.matrixWorld.clone(); c.matrix.compose(c.position, c.quaternion, c.scale); return Math.max(...was.elements.map((e, i) => Math.abs(e - c.matrix.elements[i]))); });
  check('ninekeys: the scene is drawn from the camera it asked for', held < 0.01, held);
  // Hands off the wheel until the jeep has them, and again
  await page.evaluate(() => { window.__handsOff = true; });
  const caught = await untilCard(page, 90);
  check('ninekeys: nobody driving is caught, and may try again', /Try again/.test(caught ?? ''), caught);
  await page.evaluate(() => { window.__handsOff = false; });
  await press(page, 'Try again');
  await advance(page, 5);
  const retry = await page.evaluate(() => ({ black: document.querySelector('.nk-black').classList.contains('on'), cine: window.game.story.running.cine, z: Math.round(window.game.player.currentVehicle.mesh.position.z) }));
  check('ninekeys: and is back on the bridge, able to see', !retry.black && !retry.cine, retry);
  const one = await untilCard(page, 220);
  check('ninekeys: the chase can be driven to the gate', /Hold the Wheel/.test(one ?? ''), one);
  const paid1 = await page.evaluate(() => window.game.story && JSON.stringify(localStorage).includes('Nine Keys: the fares'));
  check('ninekeys: and the fares are paid', paid1);
  await press(page, 'Continue');

  // Left in the middle of the second: the city as it was
  await advance(page, 6);
  await page.evaluate(() => document.querySelector('.nk-job button').click());
  const asked = await page.evaluate(() => document.querySelector('.nk-card')?.innerText ?? '');
  await press(page, 'Leave');
  await advance(page, 0.5);
  const left = await page.evaluate(() => { const g = window.game; const p = g.player.position; return { playing: g.story.playing, x: p.x, z: p.z, driving: g.player.isDriving, calm: g.world.calm, on: document.body.classList.contains('nk-on'), ui: !!document.getElementById('nk'), kept: JSON.parse(localStorage.getItem(Object.keys(localStorage).find((k) => k.startsWith('nl_nine_keys')) ?? '') ?? 'null')?.at }; });
  check('ninekeys: leaving asks first, then puts the player and the city back', /Leave the story/.test(asked) && !left.playing && Math.hypot(left.x - before.x, left.z - before.z) < 2 && !left.driving && left.calm === 1 && !left.on && !left.ui, { asked, left, before });
  check('ninekeys: and leaves nothing of the scene standing in the street', (await things(page)) === 0, await things(page));
  check('ninekeys: the finished mission is kept', left.kept === 1, left);

  // From the phone, where it was left
  const phone = await page.evaluate(async () => { const g = window.game; g.hud.phoneModal.openApp('stories'); await new Promise((r) => setTimeout(r, 300)); document.querySelector('#nine-open')?.click(); await new Promise((r) => setTimeout(r, 300)); const t = document.querySelector('#nine-play')?.innerText; document.querySelector('#nine-play')?.click(); return t; });
  await advance(page, 0.5);
  check('ninekeys: the phone\'s Stories goes on from the second mission', /This House Is Not For Sale/.test(phone ?? '') && (await page.evaluate(() => window.game.story.playing)), phone);
  const three = await untilCard(page, 420);
  check('ninekeys: the gate and the road to the hotel play to the end', /Follow That Jeep/.test(three ?? '') || /Not this time/i.test(three ?? ''), three);
  let last = three;
  for (let n = 0; n < 4 && /Not this time/i.test(last ?? ''); n++) { await press(page, 'Try again'); last = await untilCard(page, 260); }
  check('ninekeys: Chief can be followed to where he sells it again', /Follow That Jeep/.test(last ?? ''), last);
  await press(page, 'See your key card');
  const card = await untilCard(page, 10);
  const picture = await page.evaluate(() => document.querySelector('.nk-card img')?.naturalWidth ?? 0);
  check('ninekeys: the chapter ends on a key card with a picture to share', /Chapter 1 complete/i.test(card ?? '') && picture > 800, { card, picture });
  await press(page, 'Enter Lagos');
  await advance(page, 1);
  const end = await page.evaluate(() => ({ playing: window.game.story.playing, on: document.body.classList.contains('nk-on'), z: window.game.player.position.z }));
  check('ninekeys: and Lagos is the player\'s again', !end.playing && !end.on && Math.abs(end.z - before.z) < 2 && (await things(page)) === 0, end);
  await wait(300);
  check('ninekeys: no page errors', a.log.errors.filter((e) => !/ERR_|Failed to load/.test(e)).length === 0, a.log.errors.slice(0, 4));
}
