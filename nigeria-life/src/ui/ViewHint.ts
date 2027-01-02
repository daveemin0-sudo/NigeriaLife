import { profileKey } from '../backend/Profile';

const SEEN = 'nl_view_hint_v1';
const SECONDS = 9;

/**
 * "Press V to change the view": said once, the first time the player gets in a car at a computer with a
 * keyboard. It stands at the left edge, clear of the road, the directions and the driving panel, and goes
 * by itself, or as soon as V is pressed or they get out.
 */
export class ViewHint {
  private static el: HTMLDivElement | null = null;
  private static timer = 0;

  /** `view` is how the car is seen now: the hint names the other one */
  static offer(view: 'chase' | 'bonnet'): void {
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    try {
      if (localStorage.getItem(profileKey(SEEN))) return;
      localStorage.setItem(profileKey(SEEN), '1');
    } catch { /* not kept: said again next time */ }
    ViewHint.done();
    const el = document.createElement('div');
    el.id = 'view-hint';
    el.className = 'view-hint';
    el.setAttribute('role', 'status');
    el.innerHTML = `<kbd>V</kbd><span><strong>Press V to change the view</strong><em>${view === 'bonnet' ? 'See the car from behind' : 'See the road from the bonnet'}</em></span>`;
    document.body.appendChild(el);
    ViewHint.el = el;
    ViewHint.timer = window.setTimeout(() => ViewHint.done(), SECONDS * 1000);
  }

  static done(): void {
    window.clearTimeout(ViewHint.timer);
    ViewHint.el?.remove();
    ViewHint.el = null;
  }
}
