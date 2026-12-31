import './street-talk.css';

/**
 * The words of someone met in the street, in a small bubble over their head that goes where they go, and what
 * the player can say back: two or three small buttons at the lower right, where the action button is.
 */
export class TalkBubble {
  private readonly box = document.createElement('div');
  private readonly name = document.createElement('b');
  private readonly words = document.createElement('span');
  private readonly answers = document.createElement('div');
  private readonly choose: (id: string) => void;
  private shown = false;
  private x = 0;
  private y = 0;
  private fresh = true;
  private w = 0;
  private h = 0;
  private offered: Array<{ id: string; label: string }> = [];

  constructor(choose: (id: string) => void) {
    this.choose = choose;
    this.box.className = 'street-words';
    this.box.setAttribute('role', 'status');
    this.box.append(this.name, this.words);
    this.answers.className = 'street-answers';
    this.answers.addEventListener('click', (e) => {
      const id = (e.target as HTMLElement).closest('button')?.dataset.say;
      if (id) this.choose(id);
    });
    // A finger on a button is not a tap on the street behind it
    for (const type of ['pointerdown', 'pointerup', 'touchstart', 'mousedown']) this.answers.addEventListener(type, (e) => e.stopPropagation());
    document.addEventListener('keydown', (e) => {
      if (!this.shown || !this.offered.length || e.repeat || /^(input|textarea|select)$/i.test((e.target as HTMLElement)?.tagName ?? '')) return;
      const k = Number(e.key) - 1;
      if (this.answers.classList.contains('on') && this.offered[k]) this.choose(this.offered[k].id);
    });
  }

  public get text(): string {
    return this.shown ? this.words.textContent ?? '' : '';
  }

  public get choices(): string[] {
    return this.offered.map((o) => o.label);
  }

  public say(text: string, name: string): void {
    if (!this.box.isConnected) document.body.append(this.box, this.answers);
    this.name.textContent = name;
    this.words.textContent = text;
    if (!this.shown) this.fresh = true;
    this.shown = true;
    this.box.classList.add('on');
    this.w = this.box.offsetWidth;
    this.h = this.box.offsetHeight;
  }

  /** What can be said back (none: the buttons go) */
  public offer(list: Array<{ id: string; label: string }>): void {
    this.offered = list;
    this.answers.classList.remove('on');
    this.answers.replaceChildren(...list.map(({ id, label }) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.dataset.say = id;
      b.textContent = label;
      if (id === 'bye') b.className = 'bye';
      return b;
    }));
  }

  public ready(on: boolean): void {
    this.answers.classList.toggle('on', on && this.offered.length > 0);
  }

  /** Over this point of the screen (null: behind the camera), kept whole on it and off the bars at the top */
  public moveTo(at: { x: number; y: number } | null, delta: number): void {
    if (!this.shown) return;
    this.box.classList.toggle('away', !at);
    if (!at) return;
    const wide = window.innerWidth, half = this.w / 2 + 8;
    const top = document.body.classList.contains('nl-hud-hidden') ? 56 : Math.min(150, window.innerHeight * 0.2);
    const x = Math.max(half, Math.min(wide - half, at.x)), y = Math.max(top + this.h, Math.min(window.innerHeight - 262, at.y));
    // Follows smoothly: the walk of the camera does not shake the words
    const k = this.fresh ? 1 : Math.min(1, delta * 14);
    this.fresh = false;
    this.x += (x - this.x) * k;
    this.y += (y - this.y) * k;
    this.box.style.transform = `translate(${(this.x - this.w / 2).toFixed(1)}px, ${(this.y - this.h).toFixed(1)}px)`;
    this.box.style.setProperty('--tip', `${Math.max(14, Math.min(this.w - 14, at.x - this.x + this.w / 2)).toFixed(0)}px`);
  }

  public hide(): void {
    if (!this.shown) return;
    this.shown = false;
    this.box.classList.remove('on');
    this.offer([]);
  }
}
