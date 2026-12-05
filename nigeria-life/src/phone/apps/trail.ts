import type { PhoneApp } from '../PhoneApp';
import { esc, naira } from '../../ui/kit/html';
import { BrassTrail, COINS_A_WEEK, PAY_A_COIN, PAY_THE_SET, PACKS_THE_SET } from '../../life/BrassTrail';

/**
 * The Eko Brass Trail on the phone: the riddle for the coin looked for now, how close it feels
 * (cold, warm, hot, right here), the coins found this week with where each was, and three hints.
 */

const FEEL = {
  cold: { icon: '🧊', text: 'Cold. It is not around here.' },
  warm: { icon: '🌤️', text: 'Warm. You are in the right part of town.' },
  hot: { icon: '🔥', text: 'Hot! It is close. Look along the pavement.' },
  here: { icon: '✨', text: 'Right here. Look down.' },
} as const;

export const trailApp: PhoneApp = {
  id: 'trail',
  name: 'Trail',
  icon: '🪙',
  tint: ['#78350f', '#d97706'],
  purpose: 'Six brass coins hidden in Lagos every week',

  badge() {
    return BrassTrail.get().done ? 0 : 1;
  },

  render() {
    const t = BrassTrail.get();
    const stop = t.current;
    const sig = t.signal();
    const feel = sig ? FEEL[sig.signal] : null;
    const coins = Array.from({ length: COINS_A_WEEK }, (_, i) => (i < t.found ? '🪙' : '⚪')).join(' ');
    return {
      title: 'Eko Brass Trail',
      body: `
        <div class="nl-hero nl-hero--amber"><div class="nl-hero-label">Week of ${esc(t.week)}</div><div class="nl-hero-value" id="trail-coins">${coins}</div><div class="nl-hero-sub">${t.found}/${COINS_A_WEEK} found · ${naira(PAY_A_COIN)} a coin · the set ${naira(PAY_THE_SET)} + ${PACKS_THE_SET} card packs</div></div>
        ${stop ? `
          <div class="nl-section">Riddle ${t.found + 1}</div>
          <div class="nl-card" id="trail-riddle"><div class="nl-card-line">"${esc(stop.riddle)}"</div></div>
          <div class="nl-card" id="trail-signal"><div class="nl-card-title">${feel ? `${feel.icon} ${esc(feel.text)}` : '📵 No signal: the trail is in Lagos.'}</div>${sig ? `<div class="nl-card-line">Your phone feels it about ${sig.metres < 1000 ? `${Math.round(sig.metres / 10) * 10} m` : `${(sig.metres / 1000).toFixed(1)} km`} away. Walk there: coins are found on foot.</div>` : ''}</div>
          <button class="nl-btn nl-btn--block" data-act="hint" id="trail-hint" ${t.hintsLeft > 0 ? '' : 'disabled'}>💡 Show me the place (${t.hintsLeft} hint${t.hintsLeft === 1 ? '' : 's'} left)</button>`
          : `<div class="nl-note nl-note--good" id="trail-done">✅ All six coins found this week. A new trail starts on Monday.</div>`}
        <div class="nl-section">Found this week</div>
        <div class="nl-list" id="trail-found">${t.stops.slice(0, t.found).map((s, i) => `<div class="nl-row"><span class="nl-row-icon">🪙</span><span class="nl-row-text"><span class="nl-row-title">Coin ${i + 1}</span><span class="nl-row-sub">${esc(s.found)}</span></span></div>`).join('') || '<div class="nl-hint">None yet. Solve the riddle and walk there.</div>'}</div>`,
    };
  },

  act(host, action) {
    if (action === 'hint') {
      const where = BrassTrail.get().hint();
      if (where) {
        host.close();
        host.say(`💡 ${where}: follow the marker.`, 'info');
      } else host.say('No hints left this week.', 'bad');
      host.refresh();
    }
  },
};
