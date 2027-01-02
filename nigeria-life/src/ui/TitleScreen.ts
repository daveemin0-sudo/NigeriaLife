// The title screen: the game's name over the city as it is now, the camera drifting slowly round
// the player, and a card with the life being lived (who, where, how much, what day) to carry on
// with. A new life starts beside it, never over it: every life on this device stays, to come
// back to from here.

import { PROFILE_ID } from '../backend/Profile';
import { isTestVersion, livesHere, loadLifeFile, readLifeFile, saveLifeFile, type LifeFile, type LifeInFile } from '../backend/LifeFile';

export interface TitleHost {
  /** Who the player is and how they are doing, for the card */
  summary(): { name: string; day: string; money: string; place: string; home: string | null; fresh?: boolean };
  /** The title has gone and the player is in the world: `story` if they asked for the story */
  closed?(story: boolean): void;
  /** The story: where they are in it (null where it cannot be played) */
  story?(): { at: number; of: number; done: boolean; next: string } | null;
  /** Turns the camera a little, each frame, while the title is up */
  drift(delta: number): void;
  /** The view while the title is up (high over the city), and back to the street after */
  frame(on: boolean): void;
  /** Can an account be signed in to from here (a guest, on a game server)? */
  canSignIn?(): boolean;
  /** Opens the sign-in screen for a player who has an account */
  signIn?(): void;
  /** Saves the game as it stands this moment (before the life is written to a file) */
  saveNow?(): void;
}

interface Life {
  id: string;
  name: string;
}

/** Every life kept in this browser: the first one, and any started since */
function lives(): Life[] {
  const out: Life[] = [];
  const nameIn = (key: string) => {
    try {
      const saved = JSON.parse(localStorage.getItem(key) || 'null');
      return typeof saved?.name === 'string' && saved.name ? saved.name : null;
    } catch {
      return null;
    }
  };
  try {
    const main = nameIn('nigeria_life_character_v2');
    if (main || PROFILE_ID === 'main') out.push({ id: 'main', name: main ?? 'You' });
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i) ?? '';
      const m = key.match(/^nigeria_life_character_v2__player_([a-z0-9_-]+)$/);
      if (m) out.push({ id: m[1], name: nameIn(key) ?? 'A new life' });
    }
  } catch {
    // Storage shut off: only the life on screen
  }
  if (!out.some((life) => life.id === PROFILE_ID)) out.push({ id: PROFILE_ID, name: 'You' });
  return out;
}

const goTo = (id: string) => {
  const url = new URL(window.location.href);
  if (id === 'main') url.searchParams.delete('player');
  else url.searchParams.set('player', id);
  window.location.href = url.toString();
};

export class TitleScreen {
  private readonly el: HTMLDivElement;
  private readonly host: TitleHost;
  private open = true;
  private last = performance.now();
  /** A life read from a file, waiting for a yes */
  private file: LifeFile | null = null;

  constructor(host: TitleHost) {
    this.host = host;
    this.el = document.createElement('div');
    this.el.id = 'title-screen';
    this.el.setAttribute('role', 'dialog');
    this.el.setAttribute('aria-label', 'Nigeria Life');
    document.body.appendChild(this.el);
    document.body.classList.add('lx-title');
    this.host.frame(true);
    this.render();
    this.el.addEventListener('click', (event) => {
      const target = (event.target as HTMLElement).closest<HTMLElement>('[data-title]');
      if (!target) return;
      const act = target.dataset.title!;
      if (act === 'continue') this.close();
      else if (act === 'story') this.close(true);
      else if (act === 'signin') this.host.signIn?.();
      else if (act === 'new') this.render(true);
      else if (act === 'cancel') this.render(false);
      else if (act === 'file-pick') this.pick();
      else if (act === 'file-save') {
        this.host.saveNow?.();
        saveLifeFile(this.host.summary().name);
        this.say('Saved. The file is in your downloads.');
      } else if (act === 'file-cancel') {
        this.file = null;
        this.render();
      } else if (act === 'file-load' && this.file) {
        void loadLifeFile(this.file).then((ok) => {
          if (ok) return;
          this.file = null;
          this.render();
          this.say('This browser has no room for that life. Nothing was changed.');
        });
      } else if (act === 'start') {
        const taken = new Set(lives().map((life) => life.id));
        let n = 2;
        while (taken.has(`life${n}`)) n++;
        goTo(`life${n}`);
      } else if (act.startsWith('life:')) goTo(act.slice(5));
    });
    window.addEventListener('keydown', this.onKey);
    requestAnimationFrame(this.tick);
  }

  private onKey = (event: KeyboardEvent) => {
    if (!this.open || this.file || (event.target as HTMLElement | null)?.closest?.('[data-title^="file-"]')) return;
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      // The big button: the story for a new life, their own life for anybody else
      this.close(!!this.el.querySelector('#title-story.ts-go'));
    }
  };

  private tick = (now: number) => {
    if (!this.open) return;
    const delta = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    this.host.drift(delta);
    requestAnimationFrame(this.tick);
  };

  public get isOpen(): boolean {
    return this.open;
  }

  /** Chooses a file with a life in it, and asks before anything is replaced */
  private pick(): void {
    const input = document.createElement('input');
    input.type = 'file';
    input.id = 'title-file';
    input.hidden = true;
    input.addEventListener('change', () => {
      const chosen = input.files?.[0];
      input.remove();
      if (!chosen) return;
      void readLifeFile(chosen).then((file) => {
        if (!this.open) return;
        this.file = file;
        this.render();
        if (!file) this.say('That file is not a saved Nigeria Life. Nothing was changed.');
      });
    });
    document.getElementById('title-file')?.remove();
    document.body.appendChild(input);
    input.click();
  }

  private say(text: string): void {
    const line = this.el.querySelector('.ts-file-say');
    if (line) line.textContent = text;
  }

  private render(asking = false): void {
    const s = this.host.summary();
    const all = lives();
    const others = all.filter((life) => life.id !== PROFILE_ID);
    const account = this.host.canSignIn?.() ? '<button type="button" class="lx-btn lx-btn-soft ts-account" data-title="signin" id="title-signin">I already have an account</button>' : '';
    const tale = this.host.story?.() ?? null;
    const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
    const fresh = !!s.fresh && !others.length;
    const files = isTestVersion() ? `
      <div class="ts-files">
        <span>Test version</span>
        <button type="button" class="lx-btn lx-btn-soft" data-title="file-pick" id="title-file-pick">Load my life</button>
        ${fresh ? '' : '<button type="button" class="lx-btn lx-btn-soft" data-title="file-save" id="title-file-save">Save my life</button>'}
        <p class="ts-file-say" role="status"></p>
      </div>` : '';
    this.el.innerHTML = `
      <div class="ts-top">
        <div class="ts-mark"><b>NL</b><i></i></div>
        <h1 class="ts-word">Nigeria<span>Life</span></h1>
        <p class="ts-line">Lagos · Abuja · Port Harcourt</p>
      </div>
      <div class="ts-card lx-pop is-open" id="title-card">
        ${this.file ? this.fileAsk(this.file, esc) : s.fresh && !asking && !others.length ? `
          <div class="ts-ask ts-welcome">
            ${tale ? `<strong>You paid for a room in Lagos. So did eight other people.</strong>
            <p>You have one bag, one key and ${esc(s.money)}. Your danfo is already on Third Mainland Bridge, and somebody is following it.</p>
            <button type="button" class="lx-btn lx-btn-brand ts-go" data-title="story" id="title-story">Enter Lagos</button>
            <button type="button" class="lx-btn lx-btn-soft" data-title="continue" id="title-continue">Skip the story</button>`
            : `<strong>Welcome. Your Nigerian life starts here.</strong>
            <p>Work, earn, rent a room, build a name, in Lagos, Abuja and Port Harcourt. You begin on Broad Street with ${esc(s.money)}, and the city will show you the rest.</p>
            <button type="button" class="lx-btn lx-btn-brand ts-go" data-title="continue" id="title-continue">Start your life</button>`}
            ${account}
          </div>` : asking ? `
          <div class="ts-ask">
            <strong>Start a new life?</strong>
            <p>A new life begins with ₦25,000 and nothing else: a new name, a new look, no home yet. Your life as ${esc(s.name)} is kept. Come back to it from here any time.</p>
            <div class="ts-row">
              <button type="button" class="lx-btn lx-btn-soft" data-title="cancel">Not now</button>
              <button type="button" class="lx-btn lx-btn-brand" data-title="start" id="title-start-new">Start a new life</button>
            </div>
          </div>` : `
          <div class="ts-who">
            <span class="ts-avatar">${esc(s.name.slice(0, 1).toUpperCase())}</span>
            <span class="ts-who-text"><strong>${esc(s.name)}</strong><em>${esc(s.place)} · ${esc(s.day)}</em></span>
            <span class="ts-money">${esc(s.money)}</span>
          </div>
          ${s.home ? `<div class="ts-home">🏠 ${esc(s.home)}</div>` : ''}
          <button type="button" class="lx-btn lx-btn-brand ts-go" data-title="continue" id="title-continue">Continue</button>
          ${tale && !tale.done ? `<button type="button" class="ts-story" data-title="story" id="title-story"><b>🔑 Nine Keys</b><span>${tale.at ? `Mission ${tale.at + 1} of ${tale.of}: ${esc(tale.next)}` : 'New story: one house, sold to nine people'}</span></button>` : ''}
          <button type="button" class="lx-btn lx-btn-soft ts-new" data-title="new" id="title-new">New life</button>
          ${account}
          ${others.length ? `<div class="ts-lives"><span>Your other lives</span>${others.map((life) => `<button type="button" class="ts-life" data-title="life:${esc(life.id)}">${esc(life.name)}</button>`).join('')}</div>` : ''}`}
        ${this.file || asking ? '' : files}
      </div>
      <p class="ts-tip">${this.file ? 'Nothing changes until you tap Load' : s.fresh && !others.length ? (tale ? 'Tap Enter Lagos, or press Enter' : 'Tap Start your life, or press Enter') : 'Tap Continue, or press Enter'}</p>
    `;
  }

  /** Whose life the file holds, and what it takes the place of */
  private fileAsk(file: LifeFile, esc: (t: string) => string): string {
    const many = (n: number, one: string, more: string) => (n ? [`${n.toLocaleString()} ${n === 1 ? one : more}`] : []);
    const money = (life: LifeInFile) => [`₦${life.naira.toLocaleString()}`, ...(life.usd ? [`$${life.usd.toLocaleString()}`] : []), ...(life.gbp ? [`£${life.gbp.toLocaleString()}`] : [])].join(', ');
    const owns = (life: LifeInFile) => [money(life), ...many(life.businesses, 'business', 'businesses'), ...many(life.vehicles, 'vehicle', 'vehicles'), ...many(life.plots, 'plot of land', 'plots of land'), ...many(life.buildings, 'building', 'buildings'), ...many(life.planes, 'plane', 'planes')].join(' · ');
    this.host.saveNow?.();
    const here = livesHere();
    return `
          <div class="ts-ask" id="title-file-ask">
            <strong>Load ${esc(file.lives.map((life) => life.name).join(' and '))}?</strong>
            ${file.lives.map((life) => `<p>${file.lives.length > 1 ? `<b>${esc(life.name)}:</b> ` : ''}${esc(owns(life))}</p>`).join('')}
            <p>${here.length ? `This replaces ${here.length > 1 ? 'every life' : 'the life'} on this test version: ${esc(here.map((life) => `${life.name} (${money(life)})`).join(', '))}. Save it first if you want to keep it.` : 'There is no other life on this test version.'}</p>
            <div class="ts-row">
              <button type="button" class="lx-btn lx-btn-soft" data-title="file-cancel">Not now</button>
              <button type="button" class="lx-btn lx-btn-brand" data-title="file-load" id="title-file-load">Load</button>
            </div>
          </div>`;
  }

  /** Drawn again (the game server has answered: the way in to an account can be offered) */
  public refresh(): void {
    if (this.open && !this.el.querySelector('[data-title="start"]')) this.render(false);
  }

  public close(story = false): void {
    if (!this.open) return;
    this.open = false;
    window.removeEventListener('keydown', this.onKey);
    this.el.classList.add('is-gone');
    document.body.classList.remove('lx-title');
    this.host.frame(false);
    setTimeout(() => this.el.remove(), 600);
    this.host.closed?.(story);
  }
}
