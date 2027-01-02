import { LagosStreetLifeSystem } from '../world/LagosStreetLifeSystem';

/**
 * Driving with fingers: a round steering wheel on the left (a thumb slid a little off its middle
 * steers a little, at its rim fully; the wheel turns with the thumb, and let go it comes back), two
 * round pedals on the right (hold GAS to go, BRAKE to slow, stop, and then reverse), drift, horn and
 * Get out above them. Along the top, one line: the street the car is on, and small round buttons.
 * A seller at the window is one line of plain words. Shown on touch screens while driving, in place
 * of the stick; everything is see-through or at the edge, so the road is not covered.
 */
export interface DriveHooks {
  keys: Record<string, boolean>;
  /** A finger on the steering wheel: -1 full left to +1 full right; null when it is let go */
  steer(amount: number | null): void;
  speed(): number;
  fuel(): number;
  honk(): void;
  /** The trafficators: -1 left, 1 right; the same again puts it off. And which is lit now */
  signal(side: -1 | 1): void;
  signalling(): -1 | 0 | 1;
  getOut(): void;
  refuel(): void;
  /** The car stereo: starts or stops the music; says whether it is on */
  music(): boolean;
  /** The list of places to be shown the way to */
  goTo(): void;
  /** The car drives itself to a place */
  auto(): void;
  autoOn(): boolean;
  /** Behind the car, or over its bonnet */
  view(): void;
  musicOn(): boolean;
}

export class DriveControls {
  private readonly el: HTMLDivElement;
  private readonly hooks: DriveHooks;
  private frame = 0;
  private held = new Map<number, string>();
  /** The finger on the steering wheel, or -1 */
  private steerFinger = -1;
  private steerOff: () => void = () => undefined;
  private readonly seller: HTMLElement;
  private readonly street: HTMLElement;

  constructor(hooks: DriveHooks) {
    this.hooks = hooks;
    this.el = document.createElement('div');
    this.el.id = 'drive-controls';
    this.el.className = 'drive-controls';
    this.el.innerHTML = `
      <div class="drive-street" data-street><b></b><em></em></div>
      <div class="drive-top"><button class="drive-chip" data-goto aria-label="Go to a place">🧭</button><button class="drive-chip" data-auto aria-label="The car drives itself">🚗</button><button class="drive-chip" data-refuel aria-label="Refuel"><i data-fuel></i></button><button class="drive-chip" data-music aria-label="Car stereo">♫</button><button class="drive-chip" data-view aria-label="Camera view">👁</button></div>
      <div class="drive-seller" data-seller hidden>
        <span data-said></span><button type="button" data-water>pure water ₦100</button><button type="button" data-gala>gala ₦250</button><button type="button" data-no aria-label="No, thank you">✕</button>
      </div>
      <div class="drive-steer" aria-label="Steering wheel">
        <svg class="drive-wheel" viewBox="0 0 100 100" aria-hidden="true"><circle class="dw-rim" cx="50" cy="50" r="42"/><path class="dw-spokes" d="M10 47h24M66 47h24M50 66v24"/><circle class="dw-hub" cx="50" cy="50" r="16"/><path class="dw-top" d="M42 8.8a42 42 0 0 1 16 0"/></svg>
      </div>
      <button class="drive-signal sig-left" data-signal="-1" aria-label="Left trafficator">◀</button><button class="drive-signal sig-right" data-signal="1" aria-label="Right trafficator">▶</button>
      <div class="drive-speed"><b data-speed>0</b><span>km/h</span></div>
      <div class="drive-right">
        <div class="drive-row">
          <button class="drive-drift" data-key="drift" aria-label="Drift: the handbrake, with the power on">DRIFT</button>
          <button class="drive-horn" data-horn aria-label="Horn">HORN</button>
          <button class="drive-out" data-out aria-label="Get out of the car">GET<br>OUT</button>
        </div>
        <div class="drive-row">
          <button class="drive-pedal drive-brake" data-key="s" aria-label="Brake">BRAKE</button>
          <button class="drive-pedal drive-gas" data-key="w" aria-label="Gas">GAS</button>
        </div>
      </div>`;
    document.body.appendChild(this.el);
    this.seller = this.el.querySelector('[data-seller]')!;
    this.street = this.el.querySelector('[data-street]')!;

    // Held buttons press their key for as long as a finger is on them
    const press = (event: PointerEvent) => {
      const target = (event.target as HTMLElement).closest<HTMLElement>('[data-key]');
      if (!target) return;
      event.preventDefault();
      const key = target.dataset.key!;
      this.held.set(event.pointerId, key);
      this.hooks.keys[key] = true;
      target.classList.add('is-down');
      target.setPointerCapture?.(event.pointerId);
    };
    const release = (event: PointerEvent) => {
      const key = this.held.get(event.pointerId);
      if (!key) return;
      this.held.delete(event.pointerId);
      if (![...this.held.values()].includes(key)) {
        this.hooks.keys[key] = false;
        this.el.querySelector(`[data-key="${key}"]`)?.classList.remove('is-down');
      }
    };
    // The steering wheel: it goes where the thumb is across it, and turns with it
    const pad = this.el.querySelector<HTMLElement>('.drive-steer')!;
    const wheel = pad.querySelector<SVGElement>('.drive-wheel')!;
    const steerTo = (event: PointerEvent) => {
      const box = pad.getBoundingClientRect();
      const half = box.width / 2;
      // Full lock a little before the very edge, and a small dead middle so a resting thumb is straight ahead
      let amount = Math.max(-1, Math.min(1, (event.clientX - (box.left + half)) / (half * 0.8)));
      if (Math.abs(amount) < 0.08) amount = 0;
      // Finer round the middle, where lane changes are made; the ends are still full lock
      this.hooks.steer(Math.sign(amount) * Math.pow(Math.abs(amount), 1.5));
      wheel.style.transform = `rotate(${Math.round(amount * 100)}deg)`;
      pad.classList.add('is-down');
    };
    const steerOff = (event?: PointerEvent) => {
      if (event && event.pointerId !== this.steerFinger) return;
      this.steerFinger = -1;
      this.hooks.steer(null);
      wheel.style.transform = '';
      pad.classList.remove('is-down');
    };
    this.steerOff = () => steerOff();
    pad.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      this.steerFinger = event.pointerId;
      pad.setPointerCapture?.(event.pointerId);
      steerTo(event);
    });
    pad.addEventListener('pointermove', (event) => {
      if (event.pointerId === this.steerFinger) steerTo(event);
    });
    pad.addEventListener('pointerup', steerOff);
    pad.addEventListener('pointercancel', steerOff);
    pad.addEventListener('lostpointercapture', steerOff);

    this.el.addEventListener('pointerdown', press);
    this.el.addEventListener('pointerup', release);
    this.el.addEventListener('pointercancel', release);
    this.el.addEventListener('lostpointercapture', release);
    this.el.addEventListener('contextmenu', (event) => event.preventDefault());
    this.el.addEventListener('click', (event) => {
      const target = (event.target as HTMLElement).closest<HTMLElement>('button');
      if (!target) return;
      if ('horn' in target.dataset) this.hooks.honk();
      else if (target.dataset.signal) this.hooks.signal(target.dataset.signal === '-1' ? -1 : 1);
      else if ('out' in target.dataset) this.hooks.getOut();
      else if ('auto' in target.dataset) this.hooks.auto();
      else if ('refuel' in target.dataset) this.hooks.refuel();
      else if ('view' in target.dataset) this.hooks.view();
      else if ('goto' in target.dataset) this.hooks.goTo();
      else if ('water' in target.dataset) LagosStreetLifeSystem.getInstance().buyFromWindowHawker('water');
      else if ('gala' in target.dataset) LagosStreetLifeSystem.getInstance().buyFromWindowHawker('gala');
      else if ('no' in target.dataset) LagosStreetLifeSystem.getInstance().waveOffWindowHawker();
      else if ('music' in target.dataset) {
        const on = this.hooks.music();
        target.classList.toggle('is-on', on);
      }
    });
  }

  /** The street the car is on, and the area it is in */
  public onStreet(name: string, area: string): void {
    const el = this.street;
    if (el.dataset.name === name && el.dataset.area === area) return;
    el.dataset.name = name;
    el.dataset.area = area;
    el.querySelector('b')!.textContent = name;
    el.querySelector('em')!.textContent = area;
  }

  /** Shown while driving (the style sheet shows it on touch screens only) */
  public show(on: boolean): void {
    this.el.classList.toggle('is-on', on);
    cancelAnimationFrame(this.frame);
    if (!on) {
      this.steerOff();
      for (const key of new Set(this.held.values())) this.hooks.keys[key] = false;
      this.held.clear();
      this.el.querySelectorAll('.is-down').forEach((b) => b.classList.remove('is-down'));
      this.seller.hidden = true;
      delete document.body.dataset.signal;
      return;
    }
    const speed = this.el.querySelector('[data-speed]')!;
    const fuel = this.el.querySelector('[data-fuel]')!;
    const auto = this.el.querySelector('[data-auto]')!;
        this.el.querySelector('[data-music]')?.classList.toggle('is-on', this.hooks.musicOn());
    const seller = this.seller;
    const words = seller.querySelector('[data-said]')!;
    let shown = '';
    let lit = 0;
    const put = (el: Element, text: string) => { if (el.textContent !== text) el.textContent = text; };
    const tick = () => {
      put(speed, String(Math.round(Math.abs(this.hooks.speed()) * 3.6)));
      const left = Math.round(this.hooks.fuel());
      put(fuel, `⛽${left}%`);
      fuel.classList.toggle('is-low', left < 20);
      auto.classList.toggle('is-on', this.hooks.autoOn());
      // (here and on the desk's panel the lit one blinks: see clearview.css)
      const signal = this.hooks.signalling();
      if (signal !== lit) {
        lit = signal;
        if (signal) document.body.dataset.signal = signal < 0 ? 'left' : 'right';
        else delete document.body.dataset.signal;
      }
      const line = LagosStreetLifeSystem.getInstance().windowLine;
      const now = line ? `${line.selling ? 1 : 0}${line.text}` : '';
      if (now !== shown) {
        shown = now;
        seller.hidden = !line;
        seller.classList.toggle('is-told', !!line && !line.selling);
        if (line) words.textContent = line.text;
      }
      this.frame = requestAnimationFrame(tick);
    };
    tick();
  }
}
