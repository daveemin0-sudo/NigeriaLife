import './story.css';

/** Everything the story puts on the screen. It draws; what happens, and when, is the story's business (Stage) */
export interface CardButton { label: string; main?: boolean; run: () => void }
export interface Card { kicker: string; title: string; stars?: number; lines: string[]; pay?: string; picture?: string; buttons: CardButton[] }

const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

export class StoryUI {
  private readonly el: HTMLDivElement;
  private readonly part: Record<string, HTMLElement> = {};
  private picks: Array<() => void> = [];
  private readonly key = (e: KeyboardEvent) => {
    const n = e.key === 'Enter' && this.picks.length === 1 ? 0 : Number(e.key) - 1;
    if (this.picks[n]) {
      e.preventDefault();
      e.stopPropagation();
      this.picks[n]();
    }
  };

  constructor(on: { skip: () => void; leave: () => void; snap: () => void }) {
    this.el = document.createElement('div');
    this.el.id = 'nk';
    this.el.innerHTML = `<div class="nk-black"></div><div class="nk-bar top"></div><div class="nk-bar bot"></div>
      <div class="nk-title"><h1></h1><p></p></div><div class="nk-place"></div><div class="nk-shout"></div><div class="nk-tick"></div><div class="nk-danger"></div>
      <div class="nk-job"><span></span><em></em><button type="button" aria-label="Leave the story">✕</button></div><div class="nk-meter"><span></span><i></i></div>
      <div class="nk-asks"></div><div class="nk-say" aria-live="polite"><b></b><span></span></div>
      <button type="button" class="nk-quit" aria-label="Leave the story">✕</button><button type="button" class="nk-skip">Skip ▸▸</button><button type="button" class="nk-snap" aria-label="Take the picture">📸</button><div class="nk-flash"></div><div class="nk-cards"></div>`;
    for (const name of ['black', 'title', 'place', 'shout', 'tick', 'danger', 'job', 'meter', 'asks', 'say', 'skip', 'snap', 'flash', 'cards']) this.part[name] = this.el.querySelector(`.nk-${name}`)!;
    this.part.skip.addEventListener('click', on.skip);
    this.el.querySelector('.nk-quit')!.addEventListener('click', on.leave);
    this.part.snap.addEventListener('click', on.snap);
    this.part.job.querySelector('button')!.addEventListener('click', on.leave);
    document.body.appendChild(this.el);
    window.addEventListener('keydown', this.key, true);
  }

  public dispose(): void {
    window.removeEventListener('keydown', this.key, true);
    this.el.remove();
    document.body.classList.remove('nk-on', 'nk-cine');
  }

  /** A scene (bars, no buttons), play (the job in hand), or neither */
  public mode(mode: 'cine' | 'play'): void {
    this.el.classList.toggle('is-cine', mode === 'cine');
    this.el.classList.toggle('is-play', mode === 'play');
    document.body.classList.add('nk-on');
    document.body.classList.toggle('nk-cine', mode === 'cine');
  }

  private on(name: string, on: boolean): void {
    this.part[name].classList.toggle('on', on);
  }

  public black(on: boolean): void { this.on('black', on); }
  public canSkip(on: boolean): void { this.on('skip', on); }
  public snap(on: boolean): void { this.on('snap', on); }

  public flash(): void {
    this.replay('flash');
  }

  private replay(name: string): void {
    this.on(name, false);
    void this.part[name].offsetWidth;
    this.on(name, true);
  }

  public say(who: string, text: string, colour: string): void {
    const [b, span] = [this.part.say.children[0] as HTMLElement, this.part.say.children[1] as HTMLElement];
    b.textContent = who;
    b.style.color = colour;
    span.textContent = text;
    this.on('say', true);
  }

  public hush(): void { this.on('say', false); }

  public title(big: string | null, small = ''): void {
    if (big !== null) {
      (this.part.title.children[0] as HTMLElement).textContent = big;
      (this.part.title.children[1] as HTMLElement).textContent = small;
    }
    this.on('title', big !== null);
  }

  public place(where: string | null, when = ''): void {
    if (where !== null) this.part.place.innerHTML = `${esc(where)}<small>${esc(when)}</small>`;
    this.on('place', where !== null);
  }

  public shout(text: string, colour = '#facc15'): void {
    this.part.shout.textContent = text;
    this.part.shout.style.color = colour;
    this.replay('shout');
  }

  /** A small word for something done well, without stopping anybody */
  public tick(text: string): void {
    this.part.tick.textContent = text;
    this.replay('tick');
  }

  /** How near what is behind them has come: red at the foot of the screen, 0 to 1 */
  public danger(near: number): void {
    const v = String(Math.round(Math.max(0, Math.min(1, near)) * 20) / 20);
    if (this.part.danger.style.opacity !== v) this.part.danger.style.opacity = v;
  }

  public job(text: string | null, far = ''): void {
    if (text !== null) {
      const [span, em] = [this.part.job.children[0], this.part.job.children[1]];
      if (span.textContent !== text) span.textContent = text;
      if (em.textContent !== far) em.textContent = far;
    }
    this.on('job', text !== null);
  }

  /** A bar from 0 to 1 */
  public meter(label: string | null, value = 1, colour = '#22c55e'): void {
    if (label !== null) {
      const span = this.part.meter.children[0];
      if (span.textContent !== label) span.textContent = label;
      const bar = this.part.meter.children[1] as HTMLElement;
      bar.style.setProperty('--v', `${Math.round(Math.max(0, Math.min(1, value)) * 100)}%`);
      bar.style.setProperty('--c', colour);
    }
    this.on('meter', label !== null);
  }

  public jolt(): void {
    this.part.meter.classList.remove('hit');
    void this.part.meter.offsetWidth;
    this.part.meter.classList.add('hit');
  }

  /** A card is up, or a question */
  public get busy(): boolean {
    return this.part.cards.classList.contains('on') || this.part.asks.classList.contains('on');
  }

  public ask(options: string[], pick: (n: number) => void): void {
    this.part.asks.innerHTML = options.map((o) => `<button type="button">${esc(o)}</button>`).join('');
    const take = (n: number) => {
      this.on('asks', false);
      this.picks = [];
      pick(n);
    };
    [...this.part.asks.children].forEach((b, n) => b.addEventListener('click', () => take(n)));
    this.picks = options.map((_, n) => () => take(n));
    this.on('asks', true);
  }

  public card(card: Card | null): void {
    this.on('cards', card !== null);
    this.picks = [];
    if (!card) return;
    const stars = card.stars === undefined ? '' : `<div class="stars" aria-label="${card.stars} of 3 stars">${[1, 2, 3].map((n) => (n <= card.stars! ? '⭐' : '<i>⭐</i>')).join('')}</div>`;
    this.part.cards.innerHTML = `<div class="nk-card${card.picture ? ' has-pic' : ''}">${card.picture ? `<img alt="Your key card" src="${card.picture}">` : ''}<small>${esc(card.kicker)}</small><h2>${esc(card.title)}</h2>${stars}
      ${card.lines.map((l) => `<p>${esc(l)}</p>`).join('')}${card.pay ? `<p class="pay">${esc(card.pay)}</p>` : ''}
      <div class="row">${card.buttons.map((b) => `<button type="button"${b.main ? ' class="main"' : ''}>${esc(b.label)}</button>`).join('')}</div></div>`;
    [...this.part.cards.querySelectorAll('button')].forEach((b, n) => b.addEventListener('click', () => card.buttons[n].run()));
    const main = card.buttons.findIndex((b) => b.main);
    if (main >= 0) this.picks = [card.buttons[main].run];
  }
}
