import type { Zone } from '../world/plan/CityPlan';

/** Metres the car may go before the roads round it are picked out of the city's plan again */
const PICK_AGAIN = 60;

/**
 * The round map in the corner while driving: the roads round the car, turned so the way it is
 * going is always up, the car as an arrow in the middle, north marked on the rim, and the way to
 * where it is going (when the arrows on the road are showing it) drawn over the roads. Drawn on a
 * small canvas from the city's own plan, a few times a second: nothing is rendered twice.
 */
export class MiniMap {
  private readonly el: HTMLDivElement;
  public onTap: (() => void) | null = null;
  private readonly canvas: HTMLCanvasElement;
  private readonly g: CanvasRenderingContext2D | null;
  private shown = false;
  private drawnAt = 0;
  /** Metres from the middle to the rim */
  private readonly reach = 120;
  /** The pavements and roads round the car, picked out of the city's plan only when the car has gone a way */
  private nearWalks: Zone[] = [];
  private nearRoads: Zone[] = [];
  private pickedFrom: readonly Zone[] | null = null;
  private pickedX = 0;
  private pickedZ = 0;
  private northEl: HTMLElement | null = null;
  private rimPx = 0;
  private rimMeasuredAt = 0;

  constructor() {
    this.el = document.createElement('div');
    this.el.id = 'nl-minimap';
    this.el.className = 'nl-minimap';
    this.el.setAttribute('role', 'button');
    this.el.setAttribute('aria-label', 'Small map. Tap to choose where to go');
    this.canvas = document.createElement('canvas');
    const px = Math.round(150 * Math.min(2, window.devicePixelRatio || 1));
    this.canvas.width = this.canvas.height = px;
    this.g = this.canvas.getContext('2d');
    const north = document.createElement('span');
    north.className = 'nl-minimap-north';
    north.textContent = 'N';
    this.el.append(this.canvas, north);
    // A tap on it: where to?
    this.el.addEventListener('click', () => this.onTap?.());
    document.body.appendChild(this.el);
  }

  public show(on: boolean): void {
    if (on === this.shown) return;
    this.shown = on;
    this.el.classList.toggle('is-on', on);
  }

  /** Draws the map round (x, z), the car heading `heading` (forward is (sin, cos)); `route` is the way ahead, if any */
  public update(x: number, z: number, heading: number, roads: readonly Zone[], route?: ReadonlyArray<{ x: number; z: number }> | null, turn?: { x: number; z: number } | null): void {
    if (!this.shown || !this.g) return;
    const now = performance.now();
    if (now - this.drawnAt < 90) return;
    this.drawnAt = now;
    const g = this.g;
    const size = this.canvas.width;
    const half = size / 2;
    const scale = half / this.reach;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, size, size);
    g.fillStyle = '#e9e4d6';
    g.fillRect(0, 0, size, size);
    // The world turned so the car's way is up and its right is to the right: for a point d from the
    // car, ahead = d . (sin h, cos h) goes up the screen, right = d . (-cos h, sin h) goes across it
    const sin = Math.sin(heading);
    const cos = Math.cos(heading);
    const ta = -cos * scale;
    const tb = -sin * scale;
    const tc = sin * scale;
    const td = -cos * scale;
    g.setTransform(ta, tb, tc, td, half - (ta * x + tc * z), half - (tb * x + td * z));
    // The city's plan holds every road and pavement in the city: those round the car are picked out once,
    // wide enough to cover the map as the car drives on, and again only when it has gone 60 m or the city changed
    if (roads !== this.pickedFrom || Math.abs(x - this.pickedX) > PICK_AGAIN || Math.abs(z - this.pickedZ) > PICK_AGAIN) {
      this.pickedFrom = roads;
      this.pickedX = x;
      this.pickedZ = z;
      const r0 = this.reach * 1.5 + PICK_AGAIN;
      this.nearWalks = [];
      this.nearRoads = [];
      for (const r of roads) {
        if (!(r.maxX > x - r0 && r.minX < x + r0 && r.maxZ > z - r0 && r.minZ < z + r0)) continue;
        if (r.kind === 'walkway') this.nearWalks.push(r);
        else if (r.kind === 'carriageway') this.nearRoads.push(r);
      }
    }
    // Pavements first, then the roads over them
    g.fillStyle = '#d4cfc2';
    for (const r of this.nearWalks) g.fillRect(r.minX, r.minZ, r.maxX - r.minX, r.maxZ - r.minZ);
    g.fillStyle = '#ffffff';
    for (const r of this.nearRoads) g.fillRect(r.minX - 1.2, r.minZ - 1.2, r.maxX - r.minX + 2.4, r.maxZ - r.minZ + 2.4);
    g.fillStyle = '#4b5563';
    for (const r of this.nearRoads) g.fillRect(r.minX, r.minZ, r.maxX - r.minX, r.maxZ - r.minZ);
    if (route && route.length > 1) {
      // The way: a broad blue line with a white edge, and a dot where the next turn is
      g.lineJoin = 'round';
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(route[0].x, route[0].z);
      for (const p of route) g.lineTo(p.x, p.z);
      const wide = size / 150 / scale;
      g.strokeStyle = '#ffffff';
      g.lineWidth = 10 * wide;
      g.stroke();
      g.strokeStyle = '#2563eb';
      g.lineWidth = 6.5 * wide;
      g.stroke();
      if (turn) {
        g.beginPath();
        g.arc(turn.x, turn.z, 6 * wide, 0, Math.PI * 2);
        g.fillStyle = '#ffffff';
        g.fill();
        g.lineWidth = 3 * wide;
        g.stroke();
      }
    }
    // The car: an arrow pointing up, in the middle
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = '#16a34a';
    g.strokeStyle = '#ffffff';
    g.lineWidth = Math.max(2, size / 75);
    g.beginPath();
    const a = size / 15;
    g.moveTo(half, half - a * 1.2);
    g.lineTo(half + a * 0.8, half + a);
    g.lineTo(half, half + a * 0.5);
    g.lineTo(half - a * 0.8, half + a);
    g.closePath();
    g.fill();
    g.stroke();
    // North (-z) on the rim, inside the circle so narrow phones do not clip "N" past the screen
    // (The rim is measured once a second: reading the page's layout every frame costs a phone more than the drawing)
    const n = (this.northEl ??= this.el.querySelector<HTMLElement>('.nl-minimap-north'));
    if (n) {
      if (now - this.rimMeasuredAt > 1000 || this.rimPx === 0) {
        this.rimMeasuredAt = now;
        this.rimPx = this.el.clientWidth;
      }
      const rim = Math.max(28, this.rimPx * 0.5 - 12);
      n.style.transform = `translate(calc(-50% + ${(-sin * rim).toFixed(1)}px), calc(-50% + ${(cos * rim).toFixed(1)}px))`;
    }
  }
}
