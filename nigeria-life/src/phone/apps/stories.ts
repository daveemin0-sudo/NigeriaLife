import type { PhoneApp } from '../PhoneApp';
import { esc } from '../../ui/kit/html';
import { Stories, STORYLINES } from '../../life/Stories';
import { NineKeys } from '../../story/NineKeys';

/**
 * Stories on the phone: the five storylines, where each one is, the person waiting now with the
 * ways there, a call back for an episode that is due, and what the player chose in each episode.
 */
export const storiesApp: PhoneApp = {
  id: 'stories',
  name: 'Stories',
  icon: '🎬',
  tint: ['#3b0764', '#7e22ce'],
  purpose: 'Story episodes out in Lagos',

  badge() {
    const s = Stories.get();
    return STORYLINES.filter((l) => s.status(l) === 'due').length;
  },

  render(_host, route) {
    const stories = Stories.get();
    const keys = NineKeys.progress();
    if (route === 'nine') {
      const star = ['wheel', 'gate', 'tail'];
      return {
        title: 'Nine Keys',
        body: `
          <div class="nl-hero nl-hero--indigo"><div class="nl-hero-label">Chapter 1 · Enter With Your Change</div><div class="nl-hero-title">🔑 Nine Keys</div><div class="nl-hero-sub">Chief Sure-Deal sold one house to nine people. You hold the ninth key.</div></div>
          <button class="nl-btn nl-btn--primary nl-btn--block" data-act="nine" data-arg="${keys.done ? 0 : keys.at}" id="nine-play">▶ ${keys.done ? 'Play it again' : keys.at ? `Continue: ${esc(keys.next)}` : 'Start'}</button>
          <div class="nl-section">Missions</div>
          <div class="nl-list" id="nine-missions">${keys.titles.map((t, n) => {
            const got = keys.at > n;
            const stars = '⭐'.repeat(keys.stars[star[n]] ?? 0);
            return `<button class="nl-row" ${got || keys.at === n ? `data-act="nine" data-arg="${n}"` : 'disabled'}><span class="nl-row-icon">${got ? '✅' : keys.at === n ? '▶' : '🔒'}</span><span class="nl-row-text"><span class="nl-row-title">${n + 1}. ${esc(t)}</span><span class="nl-row-sub">${got ? `${stars} Play it again` : keys.at === n ? 'Next' : 'Locked'}</span></span></button>`;
          }).join('')}</div>
          <div class="nl-note">Chapter 2, The Name on the Paper, is being written.</div>`,
      };
    }
    if (route.startsWith('s:')) {
      const l = stories.line(route.slice(2));
      if (!l) return { title: 'Stories', body: '' };
      const st = stories.status(l);
      const save = stories.state(l.id);
      const ep = save && save.ep < l.episodes.length ? l.episodes[save.ep] : null;
      const where = ep ? stories.hooks?.placeName(ep.place) ?? ep.place : '';
      return {
        title: l.title,
        body: `
          <div class="nl-hero nl-hero--indigo"><div class="nl-hero-label">${esc(l.kind)} · ${l.episodes.length} episodes</div><div class="nl-hero-title">${l.icon} ${esc(l.title)}</div><div class="nl-hero-sub">${esc(l.blurb)}</div></div>
          ${st === 'new' ? `<button class="nl-btn nl-btn--primary nl-btn--block" data-act="start" data-arg="${l.id}" id="story-start">▶ Start: ${esc(l.caller.name)} will call</button>` : ''}
          ${st === 'due' ? `<button class="nl-btn nl-btn--primary nl-btn--block" data-act="call" data-arg="${l.id}" id="story-call">📞 ${esc(l.caller.name)} wants you: call back</button>` : ''}
          ${st === 'waiting' ? `<div class="nl-note">⏳ Episode ${(save?.ep ?? 0) + 1} will find you tomorrow.</div>` : ''}
          ${st === 'going' && ep ? `
            <div class="nl-card" id="story-now"><div class="nl-card-title">⭐ ${esc(ep.who)} is waiting at ${esc(where)}</div><div class="nl-card-line">Episode ${(save?.ep ?? 0) + 1}: ${esc(ep.title)}. Go inside and talk to them.</div>
              <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px"><button class="nl-btn nl-btn--sm" data-act="drive" data-arg="${l.id}">🚗 Drive</button><button class="nl-btn nl-btn--sm" data-act="cab" data-arg="${l.id}">🚕 Cab</button><button class="nl-btn nl-btn--sm" data-act="walk" data-arg="${l.id}">🚶🏾 Show me</button></div></div>` : ''}
          ${st === 'done' ? '<div class="nl-note nl-note--good">✅ Story complete.</div>' : ''}
          <div class="nl-section">Episodes</div>
          <div class="nl-list" id="story-episodes">${l.episodes.map((e, i) => {
            const did = save?.memory[i] ?? [];
            const done = (save?.ep ?? 0) > i;
            return `<div class="nl-row"><span class="nl-row-icon">${done ? '✅' : save && save.ep === i ? '▶' : '🔒'}</span><span class="nl-row-text"><span class="nl-row-title">${i + 1}. ${esc(done || (save && save.ep === i) ? e.title : 'Locked')}</span>${done && did.length ? `<span class="nl-row-sub">${esc(did.join(' '))}</span>` : ''}</span></div>`;
          }).join('')}</div>`,
      };
    }
    return {
      title: 'Stories',
      body: `
        <div class="nl-hero nl-hero--indigo"><div class="nl-hero-label">Stories</div><div class="nl-hero-value">${STORYLINES.filter((l) => stories.status(l) === 'done').length}/${STORYLINES.length} complete</div><div class="nl-hero-sub">Episodes out in Lagos. Your answers change how they end.</div></div>
        <button class="nl-card" data-act="open-nine" id="nine-open" style="display:block;width:100%;text-align:left"><div class="nl-card-title">🔑 Nine Keys</div><div class="nl-card-line">${keys.done ? 'Chapter 1 complete. Play any mission again.' : keys.at ? `Mission ${keys.at + 1} of ${keys.of}: ${esc(keys.next)}` : 'One house, sold to nine people. A chase, a crowd and a man in a black jeep.'}</div></button>
        <div class="nl-section">Visits</div>
        <div class="nl-list" id="story-list">${STORYLINES.map((l) => {
          const st = stories.status(l);
          const save = stories.state(l.id);
          const tag = st === 'new' ? 'New' : st === 'done' ? '✅ Complete' : st === 'due' ? '📞 Calling you' : st === 'going' ? '⭐ Someone is waiting' : `⏳ Episode ${(save?.ep ?? 0) + 1} tomorrow`;
          return `<button class="nl-row" data-act="open" data-arg="${l.id}"><span class="nl-row-icon">${l.icon}</span><span class="nl-row-text"><span class="nl-row-title">${esc(l.title)}</span><span class="nl-row-sub">${esc(l.kind)} · ${tag}</span></span><span class="nl-row-trail">›</span></button>`;
        }).join('')}</div>`,
    };
  },

  act(host, action, el) {
    const arg = el.dataset.arg ?? '';
    const s = Stories.get();
    if (action === 'open') host.go(`s:${arg}`);
    else if (action === 'open-nine') host.go('nine');
    else if (action === 'nine') {
      if (!s.hooks?.nineKeys?.(Number(arg) || 0)) host.say('The story starts on the streets of Lagos: step outside, and out of your car, first.', 'bad');
    }
    else if (action === 'start' || action === 'call') {
      host.close();
      if (action === 'start') s.start(arg);
      else s.call(arg);
    } else if (action === 'drive' || action === 'cab' || action === 'walk') {
      const save = s.state(arg);
      const l = s.line(arg);
      const ep = l && save ? l.episodes[save.ep] : null;
      if (!ep || !s.hooks) return;
      host.close();
      s.hooks.mark(ep.place);
      const name = s.hooks.placeName(ep.place);
      if (action === 'drive') { if (!s.hooks.drive(ep.place, name)) s.hooks.tell(`📍 Follow the marker to ${name}.`); } else if (action === 'cab') s.hooks.cab(ep.place);
      else s.hooks.tell(`📍 Follow the marker to ${name}.`);
    }
  },
};
