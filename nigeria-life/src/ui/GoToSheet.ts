import { esc } from './kit/html';
import { UIStateManager } from './UIStateManager';

export interface GoToPlace {
  id: string;
  name: string;
  icon: string;
  x: number;
  z: number;
}

export interface GoToHooks {
  city(): string;
  /** Where the player is */
  at(): { x: number; z: number };
  /** The player's own home on the street, if they have one here */
  home(): GoToPlace | null;
  /** Every place that can be gone to in the city the player is in */
  places(): GoToPlace[];
  /** The street a place is on */
  street(x: number, z: number): string;
  /** Shows the way there */
  go(place: GoToPlace): void;
  /** The way being shown now, if any, and stopping it */
  going(): string | null;
  stop(): void;
  openMap(): void;
}

const KEPT = 'nl_places_been';
const MOST = 8;

/** Places the player has been to or been shown the way to, the latest first; kept on this phone, by city */
export class PlacesBeen {
  private static all(): Record<string, GoToPlace[]> {
    try {
      const read = JSON.parse(localStorage.getItem(KEPT) ?? '{}');
      return read && typeof read === 'object' ? read : {};
    } catch {
      return {};
    }
  }

  static in(city: string): GoToPlace[] {
    const list = PlacesBeen.all()[city];
    return Array.isArray(list) ? list.filter((p) => p && typeof p.name === 'string' && Number.isFinite(p.x) && Number.isFinite(p.z)) : [];
  }

  static add(city: string, place: GoToPlace): void {
    const all = PlacesBeen.all();
    all[city] = [place, ...PlacesBeen.in(city).filter((p) => p.name !== place.name)].slice(0, MOST);
    try { localStorage.setItem(KEPT, JSON.stringify(all)); } catch { /* not kept, this visit only */ }
  }
}

/** The places everybody asks for, first in the list until the player has some of their own */
const WELL_KNOWN = [/^Broad Street$/, /^Quilox/, /^Eko Grand Hotel/, /^Banana Island$/, /^Computer Village/, /^Murtala Muhammed Airport/];

/**
 * "Where to?": home, the places the player has been lately, the well-known ones, and any other by
 * typing its name. One tap and the way is shown. Opened from the wheel (the compass, or the small
 * map) and from the menu on foot.
 */
export class GoToSheet {
  private readonly el: HTMLDivElement;
  private readonly hooks: GoToHooks;
  private rows: GoToPlace[] = [];
  private typed = '';

  constructor(hooks: GoToHooks) {
    this.hooks = hooks;
    this.el = document.createElement('div');
    this.el.id = 'goto-sheet';
    this.el.className = 'cat-sheet goto-sheet';
    this.el.setAttribute('role', 'dialog');
    this.el.setAttribute('aria-label', 'Where to?');
    this.el.style.display = 'none';
    document.body.appendChild(this.el);
    this.el.addEventListener('click', (event) => this.onClick(event));
    this.el.addEventListener('input', (event) => {
      this.typed = (event.target as HTMLInputElement).value;
      this.list();
    });
    // The phone's keyboard comes up over the bottom of the screen: while a name is typed the list is at the top
    // (and stays there till it is closed: moved as a row is pressed, the press would land on nothing)
    this.el.addEventListener('focusin', (event) => { if ((event.target as HTMLElement).tagName === 'INPUT') this.el.classList.add('is-typing'); });
    // What is typed here is a place's name, not the game's keys
    for (const kind of ['keydown', 'keyup'] as const) this.el.addEventListener(kind, (event) => { if ((event as KeyboardEvent).key !== 'Escape') event.stopPropagation(); });
    UIStateManager.getInstance().registerModal('goto', { id: 'goto', close: () => this.close(), isOpen: () => this.isOpen });
  }

  public get isOpen(): boolean {
    return this.el.style.display !== 'none';
  }

  public open(): void {
    this.typed = '';
    this.el.classList.remove('is-typing');
    const going = this.hooks.going();
    this.el.innerHTML = `
      <div class="cat-grab" aria-hidden="true"></div>
      <div class="cat-head"><div class="cat-title"><strong>🧭 Where to?</strong>${going ? `<span class="cat-wallet">Going to ${esc(going)}</span>` : ''}</div><button class="cat-round" data-close aria-label="Close">✕</button></div>
      <div class="cat-search"><input type="search" placeholder="Type a place: Quilox, bank, airport" autocomplete="off" spellcheck="false" aria-label="Find a place" /></div>
      <div class="cat-body goto-list"></div>
      <div class="goto-foot">${going ? '<button class="goto-more" data-stop>Stop the directions</button>' : ''}<button class="goto-more" data-map>Choose on the map</button></div>`;
    this.list();
    if (this.isOpen) return;
    this.el.style.display = '';
    UIStateManager.getInstance().pushModal('goto');
    // With a keyboard on the desk, straight to typing; on a phone its keyboard would cover the list
    if (window.matchMedia('(pointer: fine)').matches) this.el.querySelector('input')?.focus();
  }

  public close(): void {
    if (!this.isOpen) return;
    this.el.style.display = 'none';
    (document.activeElement as HTMLElement | null)?.blur?.();
    UIStateManager.getInstance().popModal('goto');
  }

  private list(): void {
    const at = this.hooks.at();
    const all = this.hooks.places();
    const wanted = this.typed.trim().toLowerCase();
    const parts: Array<[string, GoToPlace[]]> = [];
    if (wanted) {
      const score = (p: GoToPlace) => { const n = p.name.toLowerCase(); return n.startsWith(wanted) ? 0 : n.split(/[^a-z0-9]+/).some((w) => w.startsWith(wanted)) ? 1 : n.includes(wanted) ? 2 : this.hooks.street(p.x, p.z).toLowerCase().includes(wanted) ? 3 : 9; };
      parts.push(['', all.map((p) => ({ p, s: score(p) })).filter((r) => r.s < 9).sort((a, b) => a.s - b.s || Math.hypot(a.p.x - at.x, a.p.z - at.z) - Math.hypot(b.p.x - at.x, b.p.z - at.z)).slice(0, 12).map((r) => r.p)]);
    } else {
      const home = this.hooks.home();
      // (where each stands now: a place can have moved since, or gone)
      const been = PlacesBeen.in(this.hooks.city()).map((b) => all.find((p) => p.id === b.id) ?? all.find((p) => p.name === b.name)).filter((p): p is GoToPlace => !!p);
      if (home) parts.push(['', [home]]);
      if (been.length) parts.push(['Places you have been', been]);
      const known = WELL_KNOWN.map((name) => all.find((p) => name.test(p.name))).filter((p): p is GoToPlace => !!p && !been.some((b) => b.name === p.name));
      const more = known.length ? known : all.slice(0, 6);
      if (more.length) parts.push(['Well-known places', more]);
    }
    this.rows = parts.flatMap(([, list]) => list);
    let i = 0;
    const metres = (p: GoToPlace) => { const m = Math.hypot(p.x - at.x, p.z - at.z); return m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${Math.max(10, Math.round(m / 10) * 10)} m`; };
    this.el.querySelector('.goto-list')!.innerHTML = this.rows.length
      ? parts.map(([title, list]) => `${title ? `<h4 class="goto-title">${title}</h4>` : ''}${list.map((p) => `<button class="goto-row" data-row="${i++}"><span class="goto-icon">${esc(p.icon)}</span><span class="goto-text"><strong>${esc(p.name)}</strong><em>${esc(this.hooks.street(p.x, p.z))}</em></span><span class="goto-far">${metres(p)}</span></button>`).join('')}`).join('')
      : `<p class="cat-empty">Nothing called "${esc(this.typed.trim())}" in this city.</p>`;
  }

  private onClick(event: MouseEvent): void {
    const target = (event.target as HTMLElement).closest<HTMLElement>('button');
    if (!target) return;
    if ('close' in target.dataset) return this.close();
    if ('stop' in target.dataset) {
      this.close();
      this.hooks.stop();
      return;
    }
    if ('map' in target.dataset) {
      this.close();
      this.hooks.openMap();
      return;
    }
    const place = this.rows[Number(target.dataset.row)];
    if (!place) return;
    this.close();
    this.hooks.go(place);
  }
}
