import * as THREE from 'three';
import { Activity } from './Activity';

/**
 * The Eko Brass Trail: every week, six old brass coins are hidden out on the streets of Lagos,
 * each beside a real landmark. One riddle leads to the first; each coin found gives the riddle for
 * the next. The phone feels for the coin (cold, warm, hot, right here) as the player closes in;
 * the coin glints on the ground and the player bends and picks it up. Every coin pays; the full
 * set of the week pays a prize and card packs. A new trail, with new places, each Monday.
 */

export interface Stop {
  /** The landmark's door id (roadside-<key>) the coin lies beside */
  place: string;
  riddle: string;
  /** Said when the coin is picked up there */
  found: string;
}

/** The places a coin can lie by, each with its riddle (our own words) */
export const STOPS: Stop[] = [
  { place: 'freedom-park', riddle: 'Where men were once locked up, the city now comes to listen to music under the trees.', found: 'Old Broad Street prison walls, now a park for poets. The coin was by the gate.' },
  { place: 'amala-shitta', riddle: 'Ewedu, gbegiri and a queue out the door: find the spot where Surulere eats with its hands.', found: 'Under a bench outside the amala spot, warm from the pots.' },
  { place: 'afrika-shrine', riddle: 'Thursday nights the saxophone talks here, in the house a legend\'s family built.', found: 'Tucked by the Shrine\'s door, where the queue starts on jam nights.' },
  { place: 'radio-house', riddle: 'Voices fly from this house to every danfo radio in Lagos.', found: 'Behind the radio house sign, gleaming like a microphone.' },
  { place: 'lekki-conservation', riddle: 'A long wooden walk through the treetops, where monkeys watch the people go by.', found: 'At the gate of the green walk, half under a leaf.' },
  { place: 'lagoon-beach', riddle: 'Sand, horses, coconut and the Atlantic breaking: where Lagos goes on Sunday.', found: 'Half buried in the sand at the beach gate.' },
  { place: 'central-mosque', riddle: 'Four minarets watch over the Island\'s oldest market streets; the call carries far.', found: 'On the steps outside, where the shoes are left.' },
  { place: 'computer-village', riddle: 'If your phone dies in Lagos, this is where it is born again.', found: 'Between two phone stalls, next to a box of chargers.' },
  { place: 'oshodi-interchange', riddle: 'Where every bus in Lagos seems to start, stop and start again, under one great roof.', found: 'By the interchange doors, where the conductors shout loudest.' },
  { place: 'ladipo-auto', riddle: 'Any part for any car, if you know who to ask and how to bargain.', found: 'Beside a pile of old alternators at the market gate.' },
  { place: 'balogun-market', riddle: 'Lace, ankara and shoes, so many traders the streets themselves are shops.', found: 'Under a trader\'s table at the edge of the market.' },
  { place: 'marina-towers', riddle: 'Glass towers on the water\'s edge, where money wears a tie.', found: 'By the tower entrance, shining like a new account.' },
  { place: 'eko-grand-hotel', riddle: 'A grand hotel where the weddings are louder than the generators.', found: 'Next to the hotel\'s red carpet, waiting for a guest.' },
  { place: 'the-library', riddle: 'Quiet in a loud city: shelves of books and readers who whisper.', found: 'On the library steps, by the book return.' },
  { place: 'ikeja-city-mall', riddle: 'Cinema, food court and air-conditioning: where Ikeja goes to cool off.', found: 'By the mall doors, where the cold air spills out.' },
  { place: 'lasuth', riddle: 'White coats, long corridors: the teaching hospital that never closes.', found: 'Near the hospital gate, beside the ambulance bay.' },
  { place: 'redemption-cathedral', riddle: 'A great church where the Sunday crowd fills the road outside.', found: 'By the cathedral gate, under the noticeboard.' },
  { place: 'government-house', riddle: 'Where the state is governed, behind a gate with guards who do not smile.', found: 'At the edge of the gate. The guard pretended not to see.' },
  { place: 'lagoon-marina', riddle: 'Boats bobbing, sails folded: where the rich keep their toys on the water.', found: 'On the jetty planks at the yacht club gate.' },
  { place: 'allen-suya', riddle: 'Smoke, pepper and a grill that glows all night on Allen Avenue.', found: 'Next to the suya grill. It smelled of yaji.' },
];

export const COINS_A_WEEK = 6;
export const PAY_A_COIN = 15_000;
export const PAY_THE_SET = 150_000;
export const PACKS_THE_SET = 3;

/** Monday of this week in Lagos, as the trail's name ('2026-11-30') */
export function trailWeek(day: string): string {
  const d = new Date(`${day}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return day;
  const back = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - back);
  return d.toISOString().slice(0, 10);
}

/** The six stops of a week: the same for every player that week, different every week */
export function stopsFor(week: string): Stop[] {
  let seed = 0;
  for (const c of week) seed = (seed * 31 + c.charCodeAt(0)) >>> 0;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const pool = [...STOPS];
  const out: Stop[] = [];
  while (out.length < COINS_A_WEEK && pool.length) out.push(pool.splice(Math.floor(rand() * pool.length), 1)[0]);
  return out;
}

export type Signal = 'cold' | 'warm' | 'hot' | 'here';
export const signalOf = (metres: number): Signal => (metres < 25 ? 'here' : metres < 150 ? 'hot' : metres < 450 ? 'warm' : 'cold');

interface Save { week: string; found: number; hints: number; paidSet: boolean }

export interface TrailHooks {
  today(): string;
  /** Where a landmark's door stands, and which way is out from it (null when not in this city) */
  where(place: string): { x: number; z: number; ox: number; oz: number } | null;
  name(place: string): string;
  player(): { x: number; z: number } | null;
  /** Out on a Lagos street on foot (not inside, not driving, not on a journey) */
  onFoot(): boolean;
  scene(): THREE.Object3D;
  /** The player bends and takes it; `done` when it is in hand */
  pickUp(at: { x: number; z: number }, done: () => void): void;
  pay(amount: number, why: string): void;
  packs(n: number, why: string): void;
  tell(text: string): void;
  mark(at: { x: number; z: number } | null): void;
}

/** Where the coin lies: on the spot where one stands at the landmark's door, outside and on foot */
const coinAt = (door: { x: number; z: number; ox: number; oz: number }) => ({ x: door.x, z: door.z });

export class BrassTrail {
  private static instance: BrassTrail | null = null;
  public hooks: TrailHooks | null = null;
  private save: Save;
  private readonly listeners: Array<() => void> = [];
  private coin: THREE.Group | null = null;
  private coinFor = -1;
  private taking = false;

  public static get(): BrassTrail {
    if (!BrassTrail.instance) BrassTrail.instance = new BrassTrail();
    return BrassTrail.instance;
  }

  private constructor() {
    this.save = this.load();
    window.setInterval(() => this.tick(), 400);
  }

  private key(): string {
    return `nl_brass_trail_v1:${Activity.player()}`;
  }

  private load(): Save {
    try {
      const kept = JSON.parse(localStorage.getItem(this.key()) ?? 'null');
      if (kept && typeof kept.week === 'string') return { week: kept.week, found: kept.found ?? 0, hints: kept.hints ?? 3, paidSet: !!kept.paidSet };
    } catch { /* fresh */ }
    return { week: '', found: 0, hints: 3, paidSet: false };
  }

  private changed(): void {
    try { localStorage.setItem(this.key(), JSON.stringify(this.save)); } catch { /* blocked */ }
    for (const l of this.listeners) l();
  }

  public subscribe(listener: () => void): () => void {
    this.listeners.push(listener);
    return () => { const i = this.listeners.indexOf(listener); if (i >= 0) this.listeners.splice(i, 1); };
  }

  /** This week's trail: a new week starts it afresh */
  private fresh(): Save {
    const week = trailWeek(this.hooks?.today() ?? '');
    if (week && this.save.week !== week) {
      this.save = { week, found: 0, hints: 3, paidSet: false };
      this.changed();
    }
    return this.save;
  }

  public get week(): string { return this.fresh().week; }
  public get stops(): Stop[] { return stopsFor(this.week); }
  public get found(): number { return this.fresh().found; }
  public get hintsLeft(): number { return this.fresh().hints; }
  public get done(): boolean { return this.found >= COINS_A_WEEK; }
  /** The stop whose coin is looked for now */
  public get current(): Stop | null { return this.done ? null : this.stops[this.found] ?? null; }

  /** How far the coin is, and how the phone feels it (null outside Lagos) */
  public signal(): { metres: number; signal: Signal } | null {
    const stop = this.current;
    const door = stop ? this.hooks?.where(stop.place) : null;
    const me = this.hooks?.player();
    if (!door || !me) return null;
    const c = coinAt(door);
    const metres = Math.hypot(c.x - me.x, c.z - me.z);
    return { metres, signal: signalOf(metres) };
  }

  /** A hint: the coin's landmark marked (three a week) */
  public hint(): string | null {
    const stop = this.current;
    if (!stop || !this.hooks) return null;
    const s = this.fresh();
    if (s.hints <= 0) return null;
    const door = this.hooks.where(stop.place);
    if (!door) return null;
    s.hints -= 1;
    this.changed();
    this.hooks.mark(coinAt(door));
    return this.hooks.name(stop.place);
  }

  private tick(): void {
    const h = this.hooks;
    if (!h) return;
    const stop = this.current;
    const door = stop && h.onFoot() ? h.where(stop.place) : null;
    const me = h.player();
    // The coin is in the street only near it, on foot
    const near = !!door && !!me && Math.hypot(door.x - me.x, door.z - me.z) < 140;
    if (!near || !stop || !door) {
      this.dropCoin();
      return;
    }
    if (!this.coin || this.coinFor !== this.found) this.layCoin(coinAt(door));
    const c = coinAt(door);
    if (me && !this.taking && Math.hypot(c.x - me.x, c.z - me.z) < 2.6) {
      this.taking = true;
      h.pickUp(c, () => { this.taking = false; this.take(stop); });
    }
  }

  private layCoin(at: { x: number; z: number }): void {
    this.dropCoin();
    const g = new THREE.Group();
    g.name = 'brass trail coin';
    const brass = new THREE.MeshStandardMaterial({ color: 0xe0b12a, metalness: 0.85, roughness: 0.25, emissive: 0x8a6200, emissiveIntensity: 0.9 });
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.06, 32), brass);
    disc.rotation.x = Math.PI / 2;
    disc.position.y = 0.95;
    g.add(disc);
    // Turning slowly and floating, so it catches the eye
    disc.onBeforeRender = () => {
      const t = performance.now() / 1000;
      g.rotation.y = t * 1.4;
      disc.position.y = 0.95 + Math.sin(t * 2.2) * 0.08;
    };
    // A soft golden column of light, seen from down the street
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.5, 7, 16, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xffd24a, transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }),
    );
    beam.position.y = 3.5;
    // Seen from afar, gone from close up (it would only blind the view)
    const seen = new THREE.Vector3();
    beam.onBeforeRender = (_r, _s, camera) => {
      const far = camera.getWorldPosition(seen).distanceTo(g.position);
      (beam.material as THREE.MeshBasicMaterial).opacity = THREE.MathUtils.clamp((far - 6) / 14, 0, 1) * 0.2;
    };
    g.add(beam);
    // A glint round the coin
    const tag = document.createElement('canvas');
    tag.width = 64;
    tag.height = 64;
    const x = tag.getContext('2d')!;
    const grad = x.createRadialGradient(32, 32, 2, 32, 32, 30);
    grad.addColorStop(0, 'rgba(255,240,170,1)');
    grad.addColorStop(1, 'rgba(255,200,60,0)');
    x.fillStyle = grad;
    x.fillRect(0, 0, 64, 64);
    const glint = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(tag), depthWrite: false, transparent: true, blending: THREE.AdditiveBlending }));
    glint.scale.set(1.6, 1.6, 1.6);
    (glint.material as THREE.SpriteMaterial).opacity = 0.7;
    glint.position.y = 0.95;
    g.add(glint);
    g.position.set(at.x, 0, at.z);
    this.hooks?.scene().add(g);
    this.coin = g;
    this.coinFor = this.found;
  }

  private dropCoin(): void {
    if (!this.coin) return;
    this.coin.removeFromParent();
    this.coin.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose();
      const mat = m.material as THREE.Material & { map?: THREE.Texture };
      mat?.map?.dispose();
      mat?.dispose?.();
    });
    this.coin = null;
    this.coinFor = -1;
  }

  private take(stop: Stop): void {
    const s = this.fresh();
    if (this.current !== stop && this.stops[s.found]?.place !== stop.place) return;
    s.found += 1;
    this.dropCoin();
    this.hooks?.mark(null);
    this.hooks?.pay(PAY_A_COIN, `Brass Trail coin ${s.found}/${COINS_A_WEEK}`);
    const next = this.current;
    if (!next && !s.paidSet) {
      s.paidSet = true;
      this.hooks?.pay(PAY_THE_SET, 'Brass Trail: the full set of the week');
      this.hooks?.packs(PACKS_THE_SET, 'Brass Trail complete');
      this.hooks?.tell(`🪙 ${stop.found} That is all six! The full set pays ₦${PAY_THE_SET.toLocaleString('en-NG')}. A new trail starts on Monday.`);
    } else {
      this.hooks?.tell(`🪙 Coin ${s.found}/${COINS_A_WEEK}. ${stop.found} The next riddle is on your phone (Trail).`);
    }
    this.changed();
  }
}
