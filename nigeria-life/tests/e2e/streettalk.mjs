// Talking to the people walking past, and the animals of the street (src/social/street, src/world/animals).
// People stop for whoever greets them, taps them or stands in their way, face them, answer in their own way and
// go on with their walk after; a no is a no for good; those still in school are never paid compliments. Dogs
// and cats go with their owners, and birds go up when someone comes near.
import { newPlayer, open, closeDialogs, GAME_URL } from './lib.mjs';

const helpers = () => {
  const g = window.game, crowd = () => g.world.cityPopulation;
  window.st = {
    /** Someone out walking who fits, and the player put in front of them, facing them */
    walkers: (fits) => crowd().agents.filter((a) => a.mode === 'walk' && !a.chat && Math.abs(a.x) < 14 && a.z > -240 && a.z < 240 && crowd().free(a) && crowd().isOut(a, a.id) && fits(a)).map((a) => a.id),
    folk: async (id) => { g.streetTalk.end?.('gone'); await st.meet(id, 2); g.streetTalk.greet(id); await g.advance(0.5); return g.streetTalk.with; },
    meet: async (id, ahead) => {
      const w = crowd().whereIs(id), p = g.player.position;
      g.player.stopMoving();
      p.x = w.x + Math.sin(w.yaw) * ahead;
      p.z = w.z + Math.cos(w.yaw) * ahead;
      p.y = w.y;
      g.player.mesh.rotation.y = w.yaw + Math.PI;
      await g.advance(0.1);
    },
    answer: async (want) => {
      const all = [...document.querySelectorAll('.street-answers button')], b = all.find((x) => want.includes(x.dataset.say)) ?? all[0];
      if (!b) return null;
      const id = b.dataset.say;
      b.click();
      await g.advance(0.8);
      return id;
    },
    offered: () => [...document.querySelectorAll('.street-answers button')].map((b) => b.dataset.say),
  };
};

export async function run(browser, check) {
  const ctx = await newPlayer(browser);
  const { page, log } = await open(ctx, { url: `${GAME_URL}${GAME_URL.includes('?') ? '&' : '?'}quality=veryLow`, w: 360, h: 780 });
  await closeDialogs(page);
  await page.evaluate(helpers);
  await page.evaluate(async () => { window.game.world.skyEnvironment.setHour(13); window.game.player.position.set(-11, 0.28, 100); await window.game.advance(1); });

  // --- Greeting with the button
  const greeted = await page.evaluate(async () => {
    const g = window.game, T = g.streetTalk, out = {};
    for (const id of st.walkers((a) => !a.pet).slice(0, 14)) {
      if (!g.world.cityPopulation.whereIs(id)) continue;
      await st.meet(id, 1.5);
      T.rest = 99;
      for (let i = 0; i < 6 && !T.target(); i++) await g.advance(0.1);
      const t = T.target();
      if (!t) continue;
      const shown = [document.getElementById('hud-proximity-prompt'), document.getElementById('hud-enter-here')].filter((e) => e && e.style.display !== 'none').map((e) => e.textContent.trim()).join(' / ');
      t.run();
      await g.advance(1.4);
      if (!T.with?.said) { T.end('gone'); continue; } // (in too much of a hurry to stop)
      const c = g.world.cityPopulation, w0 = c.whereIs(T.with.id), p = g.player.position;
      await g.advance(1);
      const w = c.whereIs(T.with.id), to = Math.atan2(p.x - w.x, p.z - w.z);
      const bubble = document.querySelector('.street-words').getBoundingClientRect(), pills = document.querySelector('.street-answers').getBoundingClientRect();
      Object.assign(out, {
        shown, label: t.label, stands: Math.hypot(w.x - w0.x, w.z - w0.z), turned: Math.abs(Math.atan2(Math.sin(to - w.yaw), Math.cos(to - w.yaw))), said: T.with.said, choices: T.with.choices,
        inside: bubble.left >= 0 && bubble.right <= innerWidth && bubble.top >= 0, apart: bubble.bottom <= pills.top + 1 || bubble.right < pills.left, prompt: document.getElementById('hud-proximity-prompt').style.display,
        id: T.with.id,
      });
      break;
    }
    return out;
  });
  check('a passer-by can be greeted with the action button', /Greet (her|him)/.test(greeted.shown ?? ''), JSON.stringify(greeted));
  check('they stop, turn to the player and say something', greeted.stands < 0.02 && greeted.turned < 0.15 && greeted.said?.length > 2, JSON.stringify({ stands: greeted.stands, turned: greeted.turned, said: greeted.said }));
  check('there are two or three things to say back, and a goodbye', greeted.choices?.length >= 1 && greeted.choices.length <= 3, JSON.stringify(greeted.choices));
  check('their words and the buttons are whole on a phone, apart from each other, with the action button out of the way', greeted.inside && greeted.apart && greeted.prompt === 'none', JSON.stringify(greeted));

  const left = await page.evaluate(async (id) => {
    const g = window.game, T = g.streetTalk, c = g.world.cityPopulation;
    await st.answer(['bye']);
    await g.advance(4);
    const over = !T.with, a = c.agents[id], at = [a.x, a.z];
    await g.advance(3);
    return { over, chat: !!a.chat, moved: Math.hypot(a.x - at[0], a.z - at[1]), pills: st.offered().length, shown: document.querySelector('.street-words').classList.contains('on') };
  }, greeted.id);
  check('after a goodbye they go on with their walk', left.over && !left.chat && left.moved > 1.5 && left.pills === 0 && !left.shown, JSON.stringify(left));

  // --- Standing in their way
  const stood = await page.evaluate(async () => {
    const g = window.game, T = g.streetTalk;
    let tried = 0;
    for (const id of st.walkers(() => true).slice(20, 34)) {
      if (!g.world.cityPopulation.whereIs(id)) continue;
      T.rest = 0;
      T.ignored = 0;
      T.lastFolk = -1;
      await st.meet(id, 3.4);
      tried += 1;
      for (let i = 0; i < 30 && !T.with; i++) await g.advance(0.1);
      if (T.with) {
        await g.advance(0.8);
        const who = T.with;
        T.end('gone');
        // Straight away nobody else is stopped by the player just standing there
        T.lastFolk = -1;
        await g.advance(6);
        return { tried, who, again: !!T.with };
      }
    }
    return { tried };
  });
  check('someone whose way the player stands in stops and speaks first, and the next few just walk by', !!stood.who?.said && stood.again === false, JSON.stringify(stood));

  // --- Tapping someone further off
  const tapped = await page.evaluate(async () => {
    const g = window.game, T = g.streetTalk, c = g.world.cityPopulation;
    T.end('gone');
    for (const id of st.walkers((a) => !!a.pet || true).slice(5, 25)) {
      if (!c.whereIs(id)) continue;
      T.rest = 99;
      await st.meet(id, 5.5);
      const w = c.whereIs(id);
      g.cameraManager.yaw = w.yaw;
      await g.advance(0.9);
      const v = c.whereIs(id), cam = g.cameraManager.camera, at = g.player.position.clone().set(v.x, v.y + 1.1, v.z).project(cam);
      if (at.z > 1 || Math.abs(at.x) > 0.8 || Math.abs(at.y) > 0.6) continue;
      const x = ((at.x + 1) / 2) * innerWidth, y = ((1 - at.y) / 2) * innerHeight;
      if (!T.tapped(x, y)) continue;
      const first = T.with?.id;
      for (let i = 0; i < 60 && T.with && !T.with.said; i++) await g.advance(0.1);
      if (!T.with?.said) continue;
      const q = c.whereIs(first);
      return { first, near: Math.hypot(q.x - g.player.position.x, q.z - g.player.position.z), said: T.with.said };
    }
    return null;
  });
  check('tapping someone a few steps away calls to them, and the player walks up', !!tapped && tapped.near < 2.6, JSON.stringify(tapped));

  // --- Who says what: many people, spoken with to the end
  const many = await page.evaluate(async () => {
    const g = window.game, T = g.streetTalk, c = g.world.cityPopulation, lines = new Set(), names = new Set(), moods = {}, bad = [];
    let talks = 0, students = 0, yes = 0, no = 0, again = null;
    // Those who would say yes and those who would not both have to be met
    const ids = st.walkers(() => true);
    for (const id of ids) {
      if (talks >= 26 || !c.whereIs(id)) continue;
      const w = await st.folk(id);
      if (!w) continue;
      talks += 1;
      names.add(w.name);
      moods[w.mood] = (moods[w.mood] ?? 0) + 1;
      if (w.student) students += 1;
      for (let i = 0; i < 12 && T.with; i++) {
        const off = st.offered();
        if (!off.length) break;
        if (w.student && off.some((o) => o === 'nice' || o === 'keep')) bad.push(`${w.name}: a student was offered ${off}`);
        lines.add(T.with.said);
        if (/[{}]|undefined|null/.test(T.with.said)) bad.push(T.with.said);
        const id0 = await st.answer(['fine', 'keep', 'nice', 'name', 'how', 'work', 'gist', 'way']);
        if (id0 === 'keep') {
          if (w.open) yes += 1;
          else {
            no += 1;
            const now = st.offered();
            if (now.join() !== 'fine') bad.push(`after a no: ${now}`);
            again ??= id;
          }
        }
      }
      await g.advance(0.1);
    }
    // Someone still in school: a name, how they are, what they study, and no more
    for (const a of c.agents) {
      if (students >= 3) break;
      if (a.chat || !c.whereIs(a.id) || !c.free(a) || c.personAt(a.id).person.occupation !== 'student') continue;
      const w = await st.folk(a.id);
      if (!w) continue;
      students += 1;
      for (let i = 0; i < 10 && T.with; i++) {
        const off = st.offered();
        if (!off.length) break;
        if (off.some((o) => o === 'nice' || o === 'keep')) bad.push(`${w.name}: a student was offered ${off}`);
        await st.answer(['name', 'how', 'work', 'gist', 'way']);
      }
    }
    // Someone who said no, met again: polite, and not asked again
    let asked = null;
    if (again !== null && c.whereIs(again)) {
      T.end('gone');
      const w = await st.folk(again);
      asked = [];
      for (let i = 0; i < 10 && T.with; i++) { asked.push(...st.offered()); if (!st.offered().length) break; await st.answer(['name', 'how', 'work', 'gist', 'way']); }
      asked = { said: w?.said, offered: [...new Set(asked)] };
    }
    T.end('gone');
    return { talks, lines: lines.size, names: names.size, moods, students, yes, no, bad, asked, contacts: g.messages.contacts().filter((x) => x.id.startsWith('street-')).length };
  });
  check('different people answer differently (26 talks)', many.lines > many.talks * 2 && many.names > 8 && Object.keys(many.moods).length >= 4, JSON.stringify(many));
  check('every line is whole, a no is taken as a no, and those in school are only made friends with', many.bad.length === 0 && many.students > 0, many.bad.join(' | '));
  check('someone who said no is not asked again', !many.asked || !many.asked.offered.some((o) => o === 'keep' || o === 'nice'), JSON.stringify(many.asked));
  check('those who gave their number are in the phone', many.contacts === many.yes, JSON.stringify({ yes: many.yes, contacts: many.contacts }));

  // --- Walking off, driving, a window open
  const off = await page.evaluate(async () => {
    const g = window.game, T = g.streetTalk, out = [];
    const ids = st.walkers(() => true);
    for (const id of ids) {
      if (out.length || !g.world.cityPopulation.whereIs(id)) continue;
      if (!(await st.folk(id))) continue;
      g.player.position.x += 5;
      await g.advance(0.3);
      out.push(!T.with, st.offered().length);
      await g.advance(4);
      out.push(document.querySelector('.street-words').classList.contains('on'));
    }
    return out;
  });
  check('walking away ends it, and nothing is left on the screen', off[0] === true && off[1] === 0 && off[2] === false, JSON.stringify(off));

  // --- The animals
  // (they are fetched after the street itself, on the real clock)
  const ready = await page.waitForFunction(() => window.game.world.streetAnimals.ready, { timeout: 150000, polling: 500 }).then(() => true, () => false);
  check('the animals come', !!ready);
  const pets = await page.evaluate(async () => {
    const g = window.game, c = g.world.cityPopulation, s = g.world.streetAnimals, out = [];
    const all = {};
    for (const a of c.agents) { const p = c.petOf(a); if (p) all[p] = (all[p] ?? 0) + 1; }
    for (const id of st.walkers((a) => a.pet === 'dog' || a.pet === 'cat').slice(0, 6)) {
      if (!c.whereIs(id)) continue;
      await st.meet(id, 5);
      g.cameraManager.yaw = c.whereIs(id).yaw;
      await g.advance(2);
      const w = c.whereIs(id), p = s.petOf(id);
      if (!w) continue;
      const before = p && [p.x, p.z];
      await g.advance(1);
      const q = s.petOf(id), v = c.whereIs(id);
      if (p && q && v) out.push({ kind: q.kind, gap: Math.hypot(q.x - v.x, q.z - v.z), went: Math.hypot(q.x - before[0], q.z - before[1]), y: Math.abs(q.y - v.y) });
    }
    return { all, out };
  });
  check('people are out with dogs, with cats, and with cats in their arms', pets.all.dog > 20 && pets.all.cat > 5 && pets.all.arms > 5, JSON.stringify(pets.all));
  check('a pet walks with its owner, at their side and on the ground', pets.out.length > 0 && pets.out.every((p) => p.gap < 1.6 && p.y < 0.35) && pets.out.some((p) => p.went > 0.4), JSON.stringify(pets.out));
  const birds = await page.evaluate(async () => {
    const g = window.game, s = g.world.streetAnimals;
    g.world.skyEnvironment.setHour(11);
    g.player.position.set(-11, 0.28, 60);
    let f = null;
    for (let i = 0; i < 60 && !f; i++) { await g.advance(0.5); f = s.flocks.find((x) => x.birds.length > 1 && x.birds.every((b) => b.state === 'feed')); }
    if (!f) return null;
    const n = f.birds.length;
    g.player.position.x = f.x + 0.5;
    g.player.position.z = f.z;
    await g.advance(1.4);
    return { n, up: f.birds.filter((b) => b.state !== 'feed').length, kites: s.kites.length, flies: s.flies.length };
  });
  check('birds feed on the ground and go up when someone walks in among them', !!birds && birds.up >= Math.ceil(birds.n / 2), JSON.stringify(birds));
  check('kites are over the roofs by day', birds?.kites >= 2, JSON.stringify(birds));
  const night = await page.evaluate(async () => {
    const g = window.game, s = g.world.streetAnimals;
    g.world.skyEnvironment.setHour(22);
    await g.advance(14);
    return { flocks: s.flocks.length, flies: s.flies.length, kites: s.kites.length };
  });
  check('at night the birds and butterflies have gone', night.flocks === 0 && night.flies === 0 && night.kites === 0, JSON.stringify(night));
  check('no errors', log.errors.length === 0, log.errors.slice(0, 3).join(' | '));
  await ctx.close();
}
