import { roomReflections } from '../interiors/real/RoomLight';
import { setOutsideLight } from '../interiors/real/RoomShell';
import * as THREE from 'three';
import { MaterialLibrary } from '../materials/MaterialLibrary';
import { SkyDome } from './SkyDome';

/** Lagos local time, from the time zone itself rather than a fixed offset */
const LAGOS_PARTS = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Africa/Lagos',
  hourCycle: 'h23',
  year: 'numeric',
  month: 'numeric',
  day: 'numeric',
  hour: 'numeric',
  minute: 'numeric',
  second: 'numeric',
});
const LAGOS_LABEL = new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Lagos', weekday: 'short', day: 'numeric' });

/** Minutes Lagos is ahead of UTC at a moment, read from the time zone database. */
export function lagosOffsetMinutes(at: Date): number {
  const parts = LAGOS_PARTS.formatToParts(at);
  const part = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  const asUtc = Date.UTC(part('year'), part('month') - 1, part('day'), part('hour'), part('minute'), part('second'));
  return Math.round((asUtc - Math.floor(at.getTime() / 1000) * 1000) / 60000);
}

export type TimePeriod = 'morning' | 'midday' | 'golden_hour' | 'night';
export type ClockMode = 'SIMULATED_TIME' | 'REAL_TIME';

export interface SkyModeConfig {
  period: TimePeriod;
  top: string;
  mid: string;
  hor: string;
  glow: string;
  fog: number;
  fogDensity: number;
  sun: number;
  si: number;
  dir: [number, number, number];
  hemiSky: number;
  hemiGround: number;
  hi: number;
  label: string;
}

const MODES: Record<TimePeriod, SkyModeConfig> = {
  midday: {
    period: 'midday',
    top: '#3f7fc4',
    mid: '#8fc0e8',
    hor: '#e9dcc2',
    glow: '#fff7d8',
    fog: 0xd9cdb4,
    fogDensity: 0.0055,
    sun: 0xfff0d0,
    si: 2.6,
    dir: [40, 70, 25],
    hemiSky: 0xbfdcff,
    hemiGround: 0x8a7a62,
    hi: 0.75,
    label: '☀️ Midday',
  },
  golden_hour: {
    period: 'golden_hour',
    top: '#2b4a7c',
    mid: '#e7a06a',
    hor: '#ffcf8a',
    glow: '#ffd9a0',
    fog: 0xe0b184,
    fogDensity: 0.006,
    sun: 0xffa65c,
    si: 2.4,
    dir: [-60, 24, 30],
    hemiSky: 0xbfdcff,
    hemiGround: 0x8a7a62,
    hi: 0.55,
    label: '🌆 Golden Hour',
  },
  morning: {
    period: 'morning',
    top: '#3b6ea5',
    mid: '#9bc5e8',
    hor: '#f5e4c8',
    glow: '#fff3cf',
    fog: 0xe2d6c2,
    fogDensity: 0.005,
    sun: 0xfff2d4,
    si: 2.3,
    dir: [55, 45, -30],
    hemiSky: 0xcde4ff,
    hemiGround: 0x8a7a62,
    hi: 0.65,
    label: '🌤️ Morning',
  },
  night: {
    period: 'night',
    top: '#0a1128',
    mid: '#131e3a',
    hor: '#1c2b4a',
    glow: '#3b5284',
    fog: 0x101726,
    fogDensity: 0.007,
    sun: 0x446699,
    si: 0.45,
    dir: [-40, 50, -20],
    hemiSky: 0x1e2a44,
    hemiGround: 0x0f1722,
    hi: 0.3,
    label: '🌙 Night',
  },
};

// 24-Hour continuous lighting keyframe profile
interface LightingKeyframe {
  hour: number;
  sunColor: number;
  sunIntensity: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  fogColor: number;
  fogDensity: number;
  exposure: number;
}

const LIGHTING_TIMELINE: LightingKeyframe[] = [
  // Night: moon key stays under 1.0 (sun dim vs day) while hemi+exposure keep
  // road/player phone-readable under streetlamps (owner: nights too dark on iPhone).
  { hour: 0.0,  sunColor: 0x9ab0d8, sunIntensity: 0.98, hemiSky: 0x7488b8, hemiGround: 0x445268, hemiIntensity: 1.38, fogColor: 0x283448, fogDensity: 0.0038, exposure: 1.18 },
  { hour: 5.5,  sunColor: 0x9ab0d8, sunIntensity: 0.99, hemiSky: 0x788cba, hemiGround: 0x46546a, hemiIntensity: 1.40, fogColor: 0x2a364a, fogDensity: 0.0038, exposure: 1.18 },
  // Dawn — warm first light
  { hour: 6.2,  sunColor: 0xff9a4a, sunIntensity: 1.35, hemiSky: 0xffb070, hemiGround: 0x5a4433, hemiIntensity: 0.50, fogColor: 0xa86a48, fogDensity: 0.0064, exposure: 0.98 },
  { hour: 7.5,  sunColor: 0xfff2d4, sunIntensity: 2.35, hemiSky: 0xcde4ff, hemiGround: 0x8a7a62, hemiIntensity: 0.66, fogColor: 0xe2d6c2, fogDensity: 0.0050, exposure: 1.05 },
  { hour: 12.5, sunColor: 0xfff0d0, sunIntensity: 2.70, hemiSky: 0xb8d8ff, hemiGround: 0x8a7a62, hemiIntensity: 0.78, fogColor: 0xd9cdb4, fogDensity: 0.0052, exposure: 1.06 },
  { hour: 16.5, sunColor: 0xffe0b0, sunIntensity: 2.45, hemiSky: 0xc4dcff, hemiGround: 0x8a7a62, hemiIntensity: 0.70, fogColor: 0xdec8ab, fogDensity: 0.0055, exposure: 1.04 },
  // Golden hour — stronger amber key + warmer fog (immersion seller)
  { hour: 18.0, sunColor: 0xff8a3a, sunIntensity: 2.55, hemiSky: 0xffa858, hemiGround: 0x6a4028, hemiIntensity: 0.58, fogColor: 0xe8a060, fogDensity: 0.0064, exposure: 1.04 },
  { hour: 19.2, sunColor: 0xe86848, sunIntensity: 1.15, hemiSky: 0x9a5a88, hemiGround: 0x3a2838, hemiIntensity: 0.58, fogColor: 0x523048, fogDensity: 0.0065, exposure: 0.97 },
  { hour: 20.5, sunColor: 0x92a8d4, sunIntensity: 0.98, hemiSky: 0x7084b4, hemiGround: 0x405064, hemiIntensity: 1.34, fogColor: 0x2a364a, fogDensity: 0.0038, exposure: 1.16 },
  { hour: 24.0, sunColor: 0x9ab0d8, sunIntensity: 0.98, hemiSky: 0x7488b8, hemiGround: 0x445268, hemiIntensity: 1.38, fogColor: 0x283448, fogDensity: 0.0038, exposure: 1.18 },
];

export class SkyEnvironmentManager {
  private scene: THREE.Scene;
  private renderer: THREE.WebGLRenderer;
  private pmrem: THREE.PMREMGenerator;

  public sunLight: THREE.DirectionalLight;
  public hemiLight: THREE.HemisphereLight;

  // Authoritative World Clock
  public clockMode: ClockMode = 'REAL_TIME';
  public currentHour: number = 8.0; // 24-hour float (e.g. 8.0 = 8:00 AM)
  public day: number = 0; // Whole days elapsed since start date (Wed 7 Oct 2026)
  public timeScale: number = 0.04; // Simulated seconds to in-game time advancement rate
  public onNewDay?: (day: number) => void;
  public onPeriodChange?: (period: TimePeriod) => void;

  public currentPeriod: TimePeriod = 'morning';
  private lastClockKey: string = '';
  private lastClockLabel: string | null = null;
  /** The sky itself, coloured from the clock every frame */
  public readonly dome = new SkyDome();
  /** What shows behind anything the dome does not cover: the horizon colour */
  private skyColour = new THREE.Color();
  /** Reflections for glossy paint and glass, one per part of the day, each made once */
  private envByPeriod = new Map<TimePeriod, THREE.Texture | null>();
  /** Lagos's offset from UTC, re-read from the time zone once a minute */
  private lagosOffset = { minutes: 60, readAt: -Infinity };
  private lightDir = new THREE.Vector3();
  private origin = new THREE.Vector3();

  // Weather influence multipliers
  public weatherSunMultiplier: number = 1.0;
  public weatherHemiMultiplier: number = 1.0;
  /** A lightning flash: added to the sky's light outdoors, for a moment (set by the weather) */
  public flash = 0;
  public weatherFogDensityMultiplier: number = 1.0;
  public weatherFogColorMultiplier: THREE.Color = new THREE.Color(1, 1, 1);

  // Temporary color buffers for smooth per-frame lerping without GC pressure
  private tempColorA = new THREE.Color();
  private tempColorB = new THREE.Color();
  private tempColorResult = new THREE.Color();

  constructor(scene: THREE.Scene, renderer: THREE.WebGLRenderer) {
    this.scene = scene;
    this.renderer = renderer;
    this.pmrem = new THREE.PMREMGenerator(this.renderer);

    // 1. Hemisphere Ambient Light
    this.hemiLight = new THREE.HemisphereLight(0xbfdcff, 0x8a7a62, 0.75);
    this.scene.add(this.hemiLight);

    // 2. Directional Sun Light with PCF Soft Shadows
    this.sunLight = new THREE.DirectionalLight(0xfff0d0, 2.6);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(1536, 1536);

    const sc = this.sunLight.shadow.camera;
    sc.left = sc.bottom = -35;
    sc.right = sc.top = 35;
    sc.near = 1;
    sc.far = 150;
    this.sunLight.shadow.bias = -0.0004;
    this.sunLight.shadow.normalBias = 0.04;

    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);
    this.scene.add(this.dome.mesh);
    this.scene.background = this.skyColour;

    // 3. Initial Mode Apply
    if (this.clockMode === 'REAL_TIME') {
      this.syncRealTime();
    } else {
      this.applyMode(this.currentPeriod);
    }
  }

  private makeSkyTexture(top: string, mid: string, hor: string, glow: string): THREE.CanvasTexture {
    const w = 1024;
    const h = 512;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d')!;

    // Horizon & sky gradient
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, top);
    gr.addColorStop(0.42, mid);
    gr.addColorStop(0.5, hor);
    gr.addColorStop(0.62, '#b9a98f');
    gr.addColorStop(1, '#6d6556');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);

    // Radial sun glow
    const rg = g.createRadialGradient(w * 0.25, h * 0.3, 5, w * 0.25, h * 0.3, 170);
    rg.addColorStop(0, glow);
    rg.addColorStop(1, '#00000000');
    g.fillStyle = rg;
    g.fillRect(0, 0, w, h);

    // Soft tropical African clouds
    g.fillStyle = '#ffffff55';
    let seed = 11;
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 40; i++) {
      g.beginPath();
      const ex = rand() * w;
      const ey = h * (0.12 + rand() * 0.3);
      const rx = 30 + rand() * 70;
      const ry = 6 + rand() * 10;
      g.ellipse(ex, ey, rx, ry, 0, 0, Math.PI * 2);
      g.fill();
    }

    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.mapping = THREE.EquirectangularReflectionMapping;
    return t;
  }

  private photo: THREE.Texture | null = null;

  /** The photographed sky, over everybody's head and in every car's paint (public/models/street/sky.webp) */
  public usePhotoSky(t: THREE.Texture): void {
    this.photo = t;
    this.dome.usePhoto(t);
    for (const [period, env] of this.envByPeriod) {
      if (period !== 'morning' && period !== 'midday') continue;
      this.envByPeriod.delete(period);
      env?.dispose();
    }
    this.applyMode(this.currentPeriod);
  }

  /** What a car standing in the street has round it: that sky, a row of buildings, and the road */
  private makeStreetTexture(photo: THREE.Texture): THREE.CanvasTexture {
    const [w, h] = [1024, 512];
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d')!;
    g.drawImage(photo.image as CanvasImageSource, 0, 0, w, h / 2);
    const haze = g.createLinearGradient(0, h * 0.2, 0, h * 0.5);
    haze.addColorStop(0, 'rgba(226,232,236,0.15)');
    haze.addColorStop(1, 'rgba(236,236,232,0.95)');
    g.fillStyle = haze;
    g.fillRect(0, 0, w, h / 2);
    let seed = 23;
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const walls = ['#a59a86', '#8d8576', '#b8ab90', '#7e7a72', '#9a8f82', '#c0b49c'];
    for (let x = 0; x < w; ) {
      const wide = 18 + rand() * 50;
      // (along the street, two gaps where the sky comes down to the road)
      const gap = Math.min(Math.abs(x - w * 0.25), Math.abs(x - w * 0.75)) < 34;
      const tall = gap ? 6 : 26 + rand() * 62;
      g.fillStyle = walls[Math.floor(rand() * walls.length)];
      g.fillRect(x, h / 2 - tall, wide, tall + 2);
      g.fillStyle = 'rgba(40,44,50,0.55)';
      if (!gap) for (let y = h / 2 - tall + 6; y < h / 2 - 8; y += 13) for (let q = 4; q < wide - 6; q += 11) g.fillRect(x + q, y, 6, 7);
      x += wide;
    }
    const road = g.createLinearGradient(0, h / 2, 0, h);
    road.addColorStop(0, '#8f887b');
    road.addColorStop(0.35, '#6f6a61');
    road.addColorStop(1, '#4a4742');
    g.fillStyle = road;
    g.fillRect(0, h / 2, w, h / 2);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.mapping = THREE.EquirectangularReflectionMapping;
    return t;
  }

  public applyMode(period: TimePeriod): void {
    this.currentPeriod = period;
    const m = MODES[period];

    // Reflections for this part of the day: made the first time it comes round, then kept
    if (!this.envByPeriod.has(period)) {
      const day = period === 'morning' || period === 'midday';
      const sky = this.photo && day ? this.makeStreetTexture(this.photo) : this.makeSkyTexture(m.top, m.mid, m.hor, m.glow);
      let env: THREE.Texture | null = null;
      try {
        env = this.pmrem.fromEquirectangular(sky).texture;
      } catch {
        env = null;
      }
      sky.dispose();
      this.envByPeriod.set(period, env);
    }
    this.scene.environment = this.envByPeriod.get(period) ?? null;
    this.scene.background = this.skyColour;

    // Atmospheric fog (one fog, recoloured: the continuous lighting below keeps it moving)
    const baseFogDensity = m.fogDensity * this.weatherFogDensityMultiplier;
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.setHex(m.fog);
      this.scene.fog.density = baseFogDensity;
    } else {
      this.scene.fog = new THREE.FogExp2(m.fog, baseFogDensity);
    }

    // Sun & Hemi light baseline
    this.sunLight.color.setHex(m.sun);
    this.sunLight.intensity = m.si * this.weatherSunMultiplier;

    this.hemiLight.color.setHex(m.hemiSky);
    this.hemiLight.groundColor.setHex(m.hemiGround);
    this.hemiLight.intensity = m.hi * this.weatherHemiMultiplier;

    this.renderer.toneMappingExposure = period === 'night' ? 0.92 : 1.05;
    this.updateClockHUD();

    try {
      MaterialLibrary.getInstance().setNightLighting(period);
    } catch {}

    if (this.onPeriodChange) {
      this.onPeriodChange(period);
    }
  }

  public getTimePeriodForHour(hour: number): TimePeriod {
    const h = ((hour % 24) + 24) % 24;
    if (h >= 5.8 && h < 11.5) return 'morning';
    if (h >= 11.5 && h < 16.5) return 'midday';
    if (h >= 16.5 && h < 19.3) return 'golden_hour';
    return 'night';
  }

  public setHour(hour: number): void {
    this.clockMode = 'SIMULATED_TIME';
    this.currentHour = ((hour % 24) + 24) % 24;
    const period = this.getTimePeriodForHour(this.currentHour);
    if (period !== this.currentPeriod) {
      this.applyMode(period);
    }
    this.updateClockHUD();
  }

  public setClockMode(mode: ClockMode): void {
    this.clockMode = mode;
    if (mode === 'REAL_TIME') {
      this.syncRealTime();
    } else {
      this.updateClockHUD();
    }
  }

  /** The hour now in Lagos (0-24, with fractions), from the Africa/Lagos time zone. */
  public lagosHourNow(now: Date = new Date()): number {
    const ms = now.getTime();
    if (ms - this.lagosOffset.readAt > 60000 || ms < this.lagosOffset.readAt) {
      this.lagosOffset = { minutes: lagosOffsetMinutes(now), readAt: ms };
    }
    const minutesOfDay = (((ms / 60000 + this.lagosOffset.minutes) % 1440) + 1440) % 1440;
    return minutesOfDay / 60;
  }

  /** Sets the clock to the time now in Lagos and syncs elapsed calendar days since epoch */
  public syncRealTime(): void {
    const now = new Date();
    // Start date: Wednesday 7 Oct 2026 (Game Day 0)
    const startDate = new Date(2026, 9, 7, 0, 0, 0);
    const diffMs = now.getTime() - startDate.getTime();
    if (diffMs >= 0) {
      this.day = Math.floor(diffMs / (24 * 60 * 60 * 1000));
    }
    this.currentHour = this.lagosHourNow(now);

    const period = this.getTimePeriodForHour(this.currentHour);
    if (period !== this.currentPeriod) {
      this.applyMode(period);
    }
    this.updateClockHUD();
  }

  /** Cycles clock between Real-Time Lagos (WAT) and simulated time-of-day presets */
  public cycleWorldClock(): { mode: ClockMode; label: string } {
    if (this.clockMode === 'REAL_TIME') {
      this.clockMode = 'SIMULATED_TIME';
      this.currentHour = 8.0;
      this.applyMode('morning');
      this.updateClockHUD();
      return { mode: 'SIMULATED_TIME', label: 'Simulated Morning (8:00 AM)' };
    }

    if (this.currentPeriod === 'morning') {
      this.currentHour = 13.3;
      this.applyMode('midday');
      this.updateClockHUD();
      return { mode: 'SIMULATED_TIME', label: 'Simulated Midday (1:18 PM)' };
    } else if (this.currentPeriod === 'midday') {
      this.currentHour = 18.0;
      this.applyMode('golden_hour');
      this.updateClockHUD();
      return { mode: 'SIMULATED_TIME', label: 'Simulated Golden Hour (6:00 PM)' };
    } else if (this.currentPeriod === 'golden_hour') {
      this.currentHour = 21.5;
      this.applyMode('night');
      this.updateClockHUD();
      return { mode: 'SIMULATED_TIME', label: 'Simulated Night (9:30 PM)' };
    } else {
      this.clockMode = 'REAL_TIME';
      this.syncRealTime();
      const timeStr = this.getFormattedTimeString();
      return { mode: 'REAL_TIME', label: `Real-Time Lagos (WAT) • ${timeStr}` };
    }
  }

  public toggleTimeOfDay(): TimePeriod {
    this.cycleWorldClock();
    return this.currentPeriod;
  }

  public cycleTimeOfDay(): TimePeriod {
    return this.toggleTimeOfDay();
  }

  public getFormattedTimeString(): string {
    const totalMinutes = Math.floor(this.currentHour * 60);
    const hours24 = Math.floor(totalMinutes / 60) % 24;
    const minutes = totalMinutes % 60;
    const ampm = hours24 >= 12 ? 'PM' : 'AM';
    let hours12 = hours24 % 12;
    if (hours12 === 0) hours12 = 12;

    const minStr = minutes.toString().padStart(2, '0');
    return `${this.getDateLabel()} • ${hours12}:${minStr} ${ampm}`;
  }

  /** The calendar date for current clock mode. Real-Time uses live Lagos date; Simulated uses 2026-10-07 + day. */
  public getDateLabel(): string {
    if (this.clockMode === 'REAL_TIME') {
      const parts = LAGOS_LABEL.formatToParts(new Date());
      const weekday = parts.find((p) => p.type === 'weekday')?.value ?? '';
      const day = parts.find((p) => p.type === 'day')?.value ?? '';
      return `${weekday} ${day}`;
    }
    // (toLocaleDateString builds a date formatter each time it is asked: the label is kept for the day)
    if (this.simDateFor !== this.day) {
      const date = new Date(2026, 9, 7 + this.day);
      this.simDateLabel = `${date.toLocaleDateString('en-GB', { weekday: 'short' })} ${date.getDate()}`;
      this.simDateFor = this.day;
    }
    return this.simDateLabel;
  }
  private simDateFor = -1;
  private simDateLabel = '';

  public setDay(day: number): void {
    this.clockMode = 'SIMULATED_TIME';
    this.day = Math.max(0, Math.floor(day));
    this.updateClockHUD();
  }

  public updateClockHUD(): void {
    // Called every frame: the page is only touched when the minute, the mode or the part of the day changes.
    // The sky is built before the HUD, so the label is not remembered until the clock is actually on the page.
    const clockEl = document.getElementById('hud-clock-val');
    if (!clockEl) return;
    const key = `${this.clockMode}|${this.currentPeriod}|${this.day}|${Math.floor(this.currentHour * 60)}`;
    // The label (the date read from the Lagos calendar) is worked out again only when the key changes
    const label = key === this.lastClockKey && this.lastClockLabel !== null ? this.lastClockLabel : this.getFormattedTimeString();
    if (key === this.lastClockKey && clockEl.textContent === label) return;
    this.lastClockKey = key;
    this.lastClockLabel = label;

    if (clockEl.textContent !== label) {
      clockEl.textContent = label;
      const mapClockEl = document.getElementById('map-ui-time');
      if (mapClockEl) mapClockEl.textContent = label;
    }

    const pillEl = document.getElementById('hud-time-pill');
    if (pillEl) {
      pillEl.setAttribute(
        'title',
        this.clockMode === 'REAL_TIME'
          ? 'World Clock: Real-Time Lagos (WAT) • Click to cycle time presets'
          : `World Clock: Simulated ${this.currentPeriod} • Click to cycle time / switch to Real-Time (WAT)`
      );
    }

    // Time-of-day period used to overwrite #hud-weather-icon with sun/moon glyphs.
    // That fights the real weather control (rain / harmattan). Period stays on the clock toast.
  }

  /** Interpolates lighting parameters smoothly between keyframes across the 24-hour cycle */
  private applyContinuousLighting(targetPos: THREE.Vector3): void {
    const h = ((this.currentHour % 24) + 24) % 24;

    // Find bounding keyframes
    let k0 = LIGHTING_TIMELINE[0];
    let k1 = LIGHTING_TIMELINE[1];
    for (let i = 0; i < LIGHTING_TIMELINE.length - 1; i++) {
      if (h >= LIGHTING_TIMELINE[i].hour && h <= LIGHTING_TIMELINE[i + 1].hour) {
        k0 = LIGHTING_TIMELINE[i];
        k1 = LIGHTING_TIMELINE[i + 1];
        break;
      }
    }

    const span = k1.hour - k0.hour;
    const t = span > 0 ? (h - k0.hour) / span : 0;

    // 1. Sun Direction (Lagos Celestial Solar Arc)
    // Lagos latitude is ~6.5° N (tropical near-equator). Sun rises roughly East (+X), peaks overhead at midday, sets West (-X).
    const isDay = h >= 5.8 && h <= 18.8;
    if (isDay) {
      const solarPhase = ((h - 6.0) / 12.0) * Math.PI;
      const sunX = Math.cos(solarPhase) * 60;
      const sunY = Math.max(6.0, Math.sin(solarPhase) * 75);
      const sunZ = Math.cos(((h - 12.0) / 12.0) * Math.PI) * 25;
      this.sunLight.position.set(targetPos.x + sunX, sunY, targetPos.z + sunZ);
    } else {
      // Moon position at night
      const nightPhase = ((((h + 6.0) % 24) - 6.0) / 12.0) * Math.PI;
      const moonX = -Math.cos(nightPhase) * 45;
      const moonY = Math.max(10.0, Math.sin(nightPhase) * 55);
      const moonZ = -20;
      this.sunLight.position.set(targetPos.x + moonX, moonY, targetPos.z + moonZ);
    }
    this.sunLight.target.position.copy(targetPos);
    this.sunLight.target.updateMatrixWorld();
    // In a home the sun only comes in at the windows: its shadows are cast by the rooms about the player,
    // not every room of the house drawn again for them (a villa's shadows cost more than all it showed)
    const shade = this.indoors && this.indoorResidence ? 8 : 35;
    // and from high overhead: a low sun's shadows run through every room in its line
    if (shade === 8) this.sunLight.position.set(targetPos.x + 10, targetPos.y + 40, targetPos.z + 6);
    const sc = this.sunLight.shadow.camera;
    if (sc.right !== shade) {
      sc.left = sc.bottom = -shade;
      sc.right = sc.top = shade;
      sc.updateProjectionMatrix();
    }

    // 2. Directional Sun/Moon Light Color & Intensity
    this.tempColorA.setHex(k0.sunColor);
    this.tempColorB.setHex(k1.sunColor);
    this.tempColorResult.copy(this.tempColorA).lerp(this.tempColorB, t);
    this.sunLight.color.copy(this.tempColorResult);
    const baseSunInt = THREE.MathUtils.lerp(k0.sunIntensity, k1.sunIntensity, t);
    this.sunLight.intensity = baseSunInt * this.weatherSunMultiplier;

    // 3. Hemisphere Ambient Light
    this.tempColorA.setHex(k0.hemiSky);
    this.tempColorB.setHex(k1.hemiSky);
    this.hemiLight.color.copy(this.tempColorA).lerp(this.tempColorB, t);

    this.tempColorA.setHex(k0.hemiGround);
    this.tempColorB.setHex(k1.hemiGround);
    this.hemiLight.groundColor.copy(this.tempColorA).lerp(this.tempColorB, t);

    const baseHemiInt = THREE.MathUtils.lerp(k0.hemiIntensity, k1.hemiIntensity, t);
    this.hemiLight.intensity = baseHemiInt * this.weatherHemiMultiplier + (this.indoors ? 0 : this.flash);

    // 4. Atmospheric Fog
    if (this.scene.fog && this.scene.fog instanceof THREE.FogExp2) {
      this.tempColorA.setHex(k0.fogColor);
      this.tempColorB.setHex(k1.fogColor);
      this.tempColorResult.copy(this.tempColorA).lerp(this.tempColorB, t);
      // Modulate with weather fog tint
      this.tempColorResult.multiply(this.weatherFogColorMultiplier);
      this.scene.fog.color.copy(this.tempColorResult);

      const baseDensity = THREE.MathUtils.lerp(k0.fogDensity, k1.fogDensity, t);
      this.scene.fog.density = baseDensity * this.weatherFogDensityMultiplier;
      if (this.streetHaze > 0) {
        // White harmattan and exhaust by day; by night the dark is enough
        const day = THREE.MathUtils.clamp(Math.min(h - 6.6, 17.8 - h) / 1.2, 0, 1) * this.streetHaze;
        this.scene.fog.color.lerp(this.tempColorA.setHex(0xd3d8dc), day * 0.8);
        this.scene.fog.density *= 1 + 0.6 * day;
      }
    }

    // 5. Tone Mapping Exposure
    const baseExposure = THREE.MathUtils.lerp(k0.exposure, k1.exposure, t);
    this.renderer.toneMappingExposure = baseExposure;

    // 6. Indoors: non-residence places keep the old bright fill so banks / airport / schools
    // stay readable. Residences keep hour-based hemi / sun / exposure — room lamps do the work.
    // Forced floors (hemi ≥ 1.55, exposure ≥ 1.08) blew mansion parlours white.
    // A home lends its rooms its own reflections (src/housing/real/InteriorEnv.ts); out of it, the sky's are back
    if (!(this.indoors && this.indoorResidence)) {
      const own = this.indoors && this.roomLight !== null ? roomReflections(this.pmrem) : this.envByPeriod.get(this.currentPeriod);
      if (own !== undefined && this.scene.environment !== own) this.scene.environment = own;
      this.scene.environmentIntensity = 1;
    }
    if (this.indoors) {
      if (this.scene.fog instanceof THREE.FogExp2) this.scene.fog.density *= 0.12;
      if (this.indoorResidence) {
        // Residence has its own day/night fill — not street hour keys, not the ≥1.55/≥1.08 floors.
        // Room lamps carry the room; sky only provides a soft ambient so day≈110–160, night≈45–90.
        const hour = this.currentHour;
        const night = hour < 6 || hour >= 19;
        if (night) {
          // Night always wins over blackout fill — blackout used to keep hemi≈0.22 / exposure≈0.55
          // which blew show-home night means past 90.
          this.hemiLight.color.setHex(0xffe2bd);
          this.hemiLight.groundColor.setHex(0x6a5a4a);
          this.hemiLight.intensity = this.indoorBlackout ? 0.028 : 0.035;
          // Dimmed, never hidden: one light fewer would rebuild every shader in the house
          this.sunLight.intensity = 0;
          this.sunLight.color.setHex(0xffd9a8);
          this.renderer.toneMappingExposure = this.indoorBlackout ? 0.26 : 0.28;
        } else if (this.indoorBlackout) {
          this.hemiLight.color.setHex(0xffe2bd);
          this.hemiLight.groundColor.setHex(0xb8a58c);
          this.hemiLight.intensity = 0.22;
          this.sunLight.intensity = 0.04;
          this.sunLight.color.setHex(0xffd9a8);
          this.renderer.toneMappingExposure = 0.55;
        } else {
          this.hemiLight.color.setHex(0xfff6ea);
          this.hemiLight.groundColor.setHex(0xd6d0c8);
          this.hemiLight.intensity = 0.18;
          this.sunLight.intensity = Math.min(baseSunInt * this.weatherSunMultiplier, 0.12);
          this.sunLight.color.setHex(0xfff1dc);
          this.renderer.toneMappingExposure = 0.5;
        }
      } else if (this.roomLight !== null) {
        // Lit all round by its own lamps (src/interiors/real/RoomLight.ts), whatever the hour
        const k = this.roomLight * (this.indoorBlackout ? 0.45 : 1);
        this.scene.environmentIntensity = k;
        this.hemiLight.color.setHex(0xfff6ea);
        this.hemiLight.groundColor.setHex(0x8d857a);
        this.hemiLight.intensity = 0.3 * k;
        this.sunLight.intensity = 0.35 * k;
        this.sunLight.color.setHex(0xfff1dc);
        this.renderer.toneMappingExposure = 1;
        const h = this.currentHour;
        setOutsideLight(THREE.MathUtils.smoothstep(h, 5.6, 7.8) * (1 - THREE.MathUtils.smoothstep(h, 17.6, 19.4)));
      } else {
        const cut = this.indoorBlackout;
        this.hemiLight.color.setHex(cut ? 0xffe2bd : 0xfffaf0);
        this.hemiLight.groundColor.setHex(cut ? 0xb8a58c : 0xd6d3d1);
        this.hemiLight.intensity = Math.max(this.hemiLight.intensity, cut ? 0.95 : 1.55);
        this.sunLight.intensity = Math.max(this.sunLight.intensity, cut ? 0.45 : 0.9);
        this.sunLight.color.setHex(cut ? 0xffd9a8 : 0xfff4e0);
        this.renderer.toneMappingExposure = Math.max(baseExposure, cut ? 0.9 : 1.08);
      }
    }
    if (this.mapView && this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.density = 0;
    }
  }

  /** The player is inside a building: lit as rooms are, not as the street is at that hour */
  public indoors = false;
  /**
   * Inside a player residence (not bank / airport / school). When true with `indoors`,
   * the forced bright fill is skipped so room lamps + hour sky drive exposure.
   */
  public indoorResidence = false;
  /** In a room with lamps of its own look: how bright they are. Null anywhere else */
  public roomLight: number | null = null;
  /** 0 to 1: how far the player is into the real street, whose air is as thick as it is in Lagos */
  public streetHaze = 0;
  /** The world map is open: fog density is zeroed without removing the fog object (avoiding shader recompiles) */
  public mapView = false;
  /** The player is in their home and it has no power (src/housing/HomePower.ts): lit dimmer and warmer */
  public indoorBlackout = false;

  public update(delta: number, playerPosition?: THREE.Vector3): void {
    // Delta clamping prevents burst jumps when tab is backgrounded
    const safeDelta = Math.min(delta, 0.25);

    if (this.clockMode === 'REAL_TIME') {
      // Lagos time from the Africa/Lagos time zone
      const lagosHour = this.lagosHourNow();
      if (lagosHour < this.currentHour - 12) {
        this.day += 1;
        this.onNewDay?.(this.day);
      }
      this.currentHour = lagosHour;
    } else {
      // SIMULATED_TIME: advance according to timeScale
      this.currentHour += safeDelta * this.timeScale;
      if (this.currentHour >= 24) {
        this.currentHour -= 24;
        this.day += 1;
        this.onNewDay?.(this.day);
      }
    }

    // Check if period category changed (for skybox texture and building night lights)
    const period = this.getTimePeriodForHour(this.currentHour);
    if (period !== this.currentPeriod) {
      this.applyMode(period);
    }

    this.updateClockHUD();

    // Continuous lighting and celestial sun position tracking
    const targetPos = playerPosition || this.origin.set(0, 0, 0);
    this.applyContinuousLighting(targetPos);

    // The sky, from the same hour and the same sun, greyed by cloud cover
    this.lightDir.subVectors(this.sunLight.position, this.sunLight.target.position);
    this.dome.update(this.currentHour, this.lightDir, 1 - this.weatherSunMultiplier, performance.now() / 1000);
    this.skyColour.copy(this.dome.horizonColour);
    if (this.scene.background !== this.skyColour) this.scene.background = this.skyColour;
  }
}
