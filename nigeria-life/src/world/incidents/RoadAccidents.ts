import * as THREE from 'three';
import { Bodies, type BodySource, type CarBody } from '../Bodies';
import type { CityPopulation } from '../population/CityPopulation';
import { convoyCar, lightBar, type ConvoyCar } from '../convoy/Convoys';
import { ambulanceMarks, dressRealCar } from '../vehicles/RealCars';
import { Builder } from '../kit/ArchKit';
import { applyStreetLook, loadSkinnedCharacter, type SkinnedAnimState, type SkinnedCharacterHandle, type StreetLook } from '../../graphics/people/SkinnedCharacter';
import type { CharacterConfig } from '../../player/CharacterCustomization';

/**
 * Someone knocked down by the player's car, and what follows in the street. They are thrown and
 * fall; the people near run over and stand round them, shouting. A light knock and they get up and
 * tell the driver off. A bad one and they stay down: the player is asked to call the ambulance
 * (and pay for their treatment) or drive off. The ambulance comes the way the player came, sirens
 * going, a police van behind it; the paramedics roll out a stretcher, see to them, lift them onto
 * it and into the back, and it drives off. Driving off from someone left lying there is a hit and
 * run: the crowd shouts after the car, witnesses give the plate, and the police fine the driver.
 */

export interface AccidentHooks {
  /** The street crowd where the player is (null indoors or where there is none) */
  crowd(): CityPopulation | null;
  player(): THREE.Vector3;
  /** The vehicle the player is driving, if they are */
  driving(): { x: number; z: number; yaw: number } | null;
  /** Can a vehicle stand here (on a road, nothing solid)? */
  canStand(x: number, z: number): boolean;
  /** How high the ground is here */
  ground(x: number, z: number): number;
  toast(text: string, kind: 'info' | 'warning' | 'error' | 'success', ms: number): void;
  /** A sheet at the bottom of the screen with the choices (the world stays in view) */
  ask(o: { who: string; role: string; avatar: string; text: string; choices: Array<{ id: string; label: string; onSelect: () => void }> }): void;
  /** Takes money from the player: false if they do not have it */
  pay(amount: number, what: string, type: 'MEDICAL_BILL' | 'FINE_PAYMENT' | 'SHOP_PURCHASE'): boolean;
  cred(by: number): void;
  siren(level: number): void;
  thud(): void;
  /** Arrested for an offence (src/life/Offences.ts): true if they are taken to the cell */
  arrest(offence: string): Promise<boolean>;
}

/** What the people round them say, as it happens (our own lines, in the street's own voice) */
const LINES = {
  hurt: ['"Yeee! My leg o!"', '"Ah! Ah! My waist!"', '"Jesus! Wetin be this?"'],
  crowdLight: ['"Driver, you no get eye?!"', '"Ah! E jam am o!"', '"Slow down! Na road be this!"', '"Oga, stop there!"', '"Na wa for you o!"', '"You dey fly?"'],
  up: ['"You wan kill me ni?!"', '"Na so una dey drive for this Lagos?"', '"If I no jump, wetin for happen?"', '"My body dey pain me o!"'],
  crowdBad: ['"Somebody call ambulance!"', '"E no dey move o!"', '"Make una no shift am!"', '"Driver, no run o!"', '"Call 112! Call 112!"', '"God forbid bad thing!"', '"Abeg, step back, give am air!"'],
  coming: ['"Ambulance don come!"', '"Make way, make way!"', '"Thank God, LASAMBUS!"'],
  working: ['"Give dem space, make dem work!"', '"Careful with am o!"', '"Dem go take am go hospital."', '"E go survive, by God\'s grace."'],
  medic: ['"Can you hear me? Stay with me."', '"Don\'t move him. Neck first."', '"Pulse dey. Let\'s go."'],
  fled: ['"Ole! E don run!"', '"Write the number plate!"', '"Hit and run o!"', '"Wicked driver!"'],
  good: ['"At least e stop."', '"God go help am."', '"Na responsible person be this."'],
  sorry: ['"Sorry no go cure my leg o!"', '"Just dey look road next time."'],
  thanks: ['"Thank you. God bless you."', '"Ehen. Drive jeje next time."'],
} as const;

const pick = <T>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)];

/** What a paramedic wears: a white polo, green trousers, black boots */
const MEDIC_LOOKS: StreetLook[] = [
  { gender: 'male', skinTone: '#4a2c1d', outfit: 'polo', outfitColor: 0xf1f5f9, bottom: 'chinos', trousersColor: 0x14532d, shoes: 'boots', shoeColor: 0x111111 },
  { gender: 'female', skinTone: '#6b4226', outfit: 'polo', outfitColor: 0xf1f5f9, bottom: 'chinos', trousersColor: 0x14532d, shoes: 'boots', shoeColor: 0x111111 },
];

/** The hospital bill for someone brought in after a bad knock, and the fine for driving off */
export const ACCIDENT_BILL = 65_000;
export const HIT_AND_RUN_FINE = 150_000;
const SETTLE_LIGHT = 5_000;

/** A line over someone's head, gone after a few seconds */
interface Bubble {
  sprite: THREE.Sprite;
  left: number;
}

interface Medic {
  holder: THREE.Group;
  handle: SkinnedCharacterHandle | null;
}

/** An ambulance's crew and what they bring: made once and sent out again for the next call */
interface Crew {
  ambulance: ConvoyCar;
  police: ConvoyCar;
  stretcher: THREE.Group;
  medics: Medic[];
}

/** An ambulance (and for a bad knock a patrol van behind it), come the way the player came */
interface Responders {
  ambulance: ConvoyCar;
  police: ConvoyCar | null;
  crew: Crew;
  /** The way in, the point it stops at last */
  path: Array<{ x: number; z: number }>;
  /** Metres along the way in (each point's distance from the start), and how far it has come */
  marks: number[];
  along: number;
  speed: number;
  stage: 'coming' | 'stopped' | 'leaving' | 'gone';
  /** Seconds in this stage */
  t: number;
  /** Which way it faces where it stops, and the way out after (straight on) */
  yaw: number;
  out: number;
  medics: Medic[];
  stretcher: THREE.Group;
  /** Where the stretcher is, and where it stands beside them */
  sx: number;
  sz: number;
  besideX: number;
  besideZ: number;
  /** The way the body lies, from the feet (along it to the head) */
  hx: number;
  hz: number;
  /** Their side of the body (from the body out to where the stretcher is) */
  px: number;
  pz: number;
  /** The middle of the body as it lies, and half its length */
  midX: number;
  midZ: number;
  half: number;
  groundY: number;
  loaded: boolean;
  /** How many of the paramedics' lines have been said */
  said: number;
  /** The police van: how far behind the ambulance it keeps, and how long it stays after */
  policeBack: number;
}

interface Incident {
  crowd: CityPopulation;
  id: number;
  bad: boolean;
  x: number;
  z: number;
  /** The car's heading at the knock, and its box there */
  yaw: number;
  box: CarBody;
  t: number;
  asked: boolean;
  /** What the player did: stayed and paid, said sorry, called the ambulance, or drove off */
  settled: boolean;
  called: boolean;
  byPlayer: boolean;
  fled: boolean;
  /** Seconds to the next shout */
  shout: number;
  gathered: boolean;
  /** The way the player came, oldest first (for the ambulance) */
  trail: Array<{ x: number; z: number }>;
  help: Responders | null;
  over: boolean;
  /** For tests: what happened */
  log: string[];
}

export class RoadAccidents {
  public readonly group = new THREE.Group();
  public readonly incidents: Incident[] = [];
  /** Where each ambulance on its way is, with its siren, for the traffic to pull aside */
  public sirens: Array<{ x: number; z: number; dir: 1 | -1 }> = [];
  private readonly hooks: AccidentHooks;
  /** The way the player has driven lately (every metre or so), for an ambulance to come along */
  private trail: Array<{ x: number; z: number }> = [];
  private bubbles: Bubble[] = [];
  private wail = 0;
  private readonly source: BodySource;
  /** Crews back from a call, ready for the next */
  private readonly crews: Crew[] = [];

  constructor(hooks: AccidentHooks) {
    this.hooks = hooks;
    this.group.name = 'road accidents';
    // The ambulance and the van are solid where they stand: nobody drives or walks through them
    this.source = {
      cars: (x, z, range, out) => {
        for (const inc of this.incidents) {
          const help = inc.help;
          if (!help || help.stage === 'gone') continue;
          for (const car of [help.ambulance, help.police]) {
            if (!car || !car.group.visible) continue;
            const p = car.group.position;
            if (Math.abs(p.x - x) > range + 4 || Math.abs(p.z - z) > range + 4) continue;
            out.push({ x: p.x, z: p.z, yaw: car.group.rotation.y, halfWidth: 1.0, halfLength: car.length / 2, parked: help.stage === 'stopped' });
          }
        }
      },
    };
    Bodies.add(this.source);
  }

  /**
   * The player's car (its box, going at `speed` m/s) has run into the people in front of it. Whoever
   * is most in its way is knocked down; true if someone was (the car goes on, slowed), false if
   * nobody could be (the car is simply stopped by them, as before).
   */
  public hit(box: CarBody, speed: number, y: number): boolean {
    const crowd = this.hooks.crowd();
    if (!crowd) return false;
    const who = crowd.knockDown(box, speed, y);
    if (!who) return false;
    this.hooks.thud();
    const inc: Incident = {
      crowd, id: who.id, bad: who.bad, x: who.x, z: who.z, yaw: box.yaw, box: { ...box }, t: 0, asked: false,
      settled: false, called: false, byPlayer: false, fled: false, shout: 0.5, gathered: false,
      trail: this.trail.slice(), help: null, over: false, log: [who.bad ? 'bad' : 'light'],
    };
    this.incidents.push(inc);
    this.hooks.toast(who.bad
      ? '💥 You have knocked someone down. They are not getting up.'
      : '💥 You hit someone! They went down. People are running over.', 'error', 4200);
    return true;
  }

  public update(delta: number): void {
    this.recordTrail();
    this.sirens = [];
    for (const inc of this.incidents) this.step(inc, delta);
    for (let i = this.incidents.length - 1; i >= 0; i--) if (this.incidents[i].over) this.incidents.splice(i, 1);
    // The sirens, as loud as the nearest ambulance on the move is near
    this.wail -= delta;
    if (this.wail <= 0) {
      this.wail = 1.2;
      const p = this.hooks.player();
      let near = Infinity;
      for (const inc of this.incidents) {
        const help = inc.help;
        if (!help || (help.stage !== 'coming' && help.stage !== 'leaving')) continue;
        near = Math.min(near, help.ambulance.group.position.distanceTo(p));
      }
      if (near < 160) this.hooks.siren(1 - near / 160);
    }
    for (let i = this.bubbles.length - 1; i >= 0; i--) {
      const b = this.bubbles[i];
      b.left -= delta;
      b.sprite.material.opacity = Math.min(1, b.left / 0.4);
      if (b.left > 0) continue;
      this.group.remove(b.sprite);
      b.sprite.material.map?.dispose();
      b.sprite.material.dispose();
      this.bubbles.splice(i, 1);
    }
  }

  /** Is anything under way (for tests and for the game to know the scene is busy)? */
  public get active(): boolean {
    return this.incidents.length > 0;
  }

  private recordTrail(): void {
    const d = this.hooks.driving();
    if (!d) return;
    const last = this.trail[this.trail.length - 1];
    if (last && Math.hypot(d.x - last.x, d.z - last.z) < 1) return;
    // A jump (a new city, a ride, the car moved by the game) starts the way afresh
    if (last && Math.hypot(d.x - last.x, d.z - last.z) > 25) this.trail = [];
    this.trail.push({ x: d.x, z: d.z });
    if (this.trail.length > 400) this.trail.splice(0, this.trail.length - 400);
  }

  private step(inc: Incident, delta: number): void {
    inc.t += delta;
    const crowd = inc.crowd;
    // The player has gone to another city, or the crowd is not the one here: it is over, off stage
    if (crowd !== this.hooks.crowd()) {
      this.finish(inc, true);
      return;
    }
    const who = crowd.casualty(inc.id);
    if (who && (who.state === 'lying' || who.state === 'thrown')) {
      inc.x = who.x;
      inc.z = who.z;
    }
    const player = this.hooks.player();
    const far = Math.hypot(player.x - inc.x, player.z - inc.z);

    // The people near run over to look
    if (!inc.gathered && inc.t > 0.35) {
      inc.gathered = true;
      crowd.gatherRound(inc.id, inc.bad ? 8 : 5, inc.box);
    }

    // The driver is asked what they will do, once, while they are still there
    if (!inc.asked && inc.t > 1.1 && far < 45) {
      inc.asked = true;
      this.ask(inc);
    }

    // Driven off without doing right by them
    if (!inc.fled && !inc.settled && !inc.byPlayer && far > 60 && inc.t > 1.5) this.flee(inc);

    // Nobody has called: someone in the crowd does
    if (inc.bad && !inc.called && inc.t > 22) {
      inc.called = true;
      inc.log.push('bystander called');
      if (far < 120) this.hooks.toast('📞 Someone in the crowd has called LASAMBUS. An ambulance is coming.', 'info', 4200);
      this.dispatch(inc);
    }

    // What the crowd says, now and again, while the player is near enough to hear
    inc.shout -= delta;
    if (inc.shout <= 0 && far < 50) {
      inc.shout = 1.4 + Math.random() * 1.3;
      this.shoutAbout(inc, who?.state ?? null);
    }

    if (inc.help) this.respond(inc, delta);

    // A light knock: up, words with the driver, away; the people round go back to what they were doing
    if (!inc.bad) {
      if (who?.state === 'standing' || !who) {
        crowd.disperse(inc.id);
        if (!who && inc.t > 4) this.finish(inc, false);
      }
      if (inc.t > 90) this.finish(inc, true);
    } else if (inc.help?.stage === 'gone' || inc.t > 300) this.finish(inc, true);
  }

  private ask(inc: Incident): void {
    if (inc.bad) {
      this.hooks.ask({
        who: 'Mama Ronke',
        role: 'Saw it all, from her stall',
        avatar: '😱',
        text: `Driver! You don jam am well well! E no fit stand up. Abeg, no run o! Call ambulance, and na you go pay the hospital bill: ₦${ACCIDENT_BILL.toLocaleString()}.`,
        choices: [
          { id: 'call', label: '🚑 Call LASAMBUS (112) and stay with them', onSelect: () => this.call(inc) },
          { id: 'flee', label: '💨 Drive off', onSelect: () => this.flee(inc) },
        ],
      });
      return;
    }
    this.hooks.ask({
      who: 'The one you knocked down',
      role: 'Getting up slowly, dusting off',
      avatar: '🤕',
      text: 'Ah! You for kill me now! My whole body dey pain me. See people wey dey look you. Wetin you go do?',
      choices: [
        { id: 'drugs', label: `🙏 Beg, and give ₦${SETTLE_LIGHT.toLocaleString()} for drugs`, onSelect: () => this.settleLight(inc, true) },
        { id: 'sorry', label: '🙏 Just say sorry', onSelect: () => this.settleLight(inc, false) },
        { id: 'flee', label: '💨 Drive off', onSelect: () => this.flee(inc) },
      ],
    });
  }

  private settleLight(inc: Incident, money: boolean): void {
    if (inc.fled || inc.settled || inc.over) return;
    inc.settled = true;
    if (money && this.hooks.pay(SETTLE_LIGHT, 'Money for drugs, for the person you knocked down', 'SHOP_PURCHASE')) {
      inc.log.push('paid');
      this.hooks.cred(2);
      this.sayOverVictim(inc, pick(LINES.thanks));
      this.hooks.toast(`🙏 You gave them ₦${SETTLE_LIGHT.toLocaleString()} for drugs. They took it, still vexing, and went on their way.`, 'success', 4800);
    } else {
      inc.log.push('sorry');
      this.sayOverVictim(inc, pick(LINES.sorry));
      this.hooks.toast(money ? `You don't have ₦${SETTLE_LIGHT.toLocaleString()} on you. You said sorry instead.` : 'You said sorry. They are not happy, but they are walking.', 'warning', 4200);
    }
  }

  private call(inc: Incident): void {
    if (inc.fled || inc.over) return;
    inc.byPlayer = true;
    inc.settled = true;
    inc.log.push('player called');
    this.hooks.cred(3);
    this.hooks.toast('📞 LASAMBUS: "An ambulance is on its way. Don\'t move them." Stay with them.', 'info', 5000);
    if (!inc.called) {
      inc.called = true;
      this.dispatch(inc);
    }
  }

  /** Driven off from it: the crowd shouts after the car; a bad one and the police fine the driver */
  private flee(inc: Incident): void {
    if (inc.fled || inc.settled || inc.over) return;
    inc.fled = true;
    inc.log.push('fled');
    const where = inc.crowd.watchersOf(inc.id);
    for (let i = 0; i < Math.min(3, where.length); i++) this.bubble(where[i].x, where[i].z, pick(LINES.fled), 3);
    if (!inc.bad) {
      this.hooks.cred(-3);
      this.hooks.toast('📣 The crowd is shouting after your car. People saw you drive off.', 'warning', 4200);
      return;
    }
    this.hooks.cred(-10);
    this.hooks.toast('📣 "Hit and run!" The crowd is shouting your number plate after you.', 'error', 4200);
    // Witnesses give the plate: a patrol van comes for the driver, and it goes on their record
    window.setTimeout(() => {
      this.hooks.toast('🚨 Witnesses gave the police your plate. A patrol van is coming after you, siren going...', 'error', 3800);
      window.setTimeout(() => {
        void this.hooks.arrest('hit-and-run').then((held) => {
          if (held) {
            inc.log.push('arrested');
            return;
          }
          // No cell (the police could not be reached): the fine instead
          const paid = this.hooks.pay(HIT_AND_RUN_FINE, 'Fine: hit and run (Lagos State Police)', 'FINE_PAYMENT');
          inc.log.push(paid ? 'fined' : 'fine unpaid');
          this.hooks.toast(paid
            ? `🚓 The police traced your plate. You have been fined ₦${HIT_AND_RUN_FINE.toLocaleString()} for hit and run.`
            : `🚓 The police traced your plate. A ₦${HIT_AND_RUN_FINE.toLocaleString()} hit-and-run fine is on your name.`, 'error', 6500);
          if (!paid) this.hooks.cred(-10);
        });
      }, 3000);
    }, 5000);
  }

  private shoutAbout(inc: Incident, state: string | null): void {
    const help = inc.help;
    if (state === 'thrown' || (state === 'lying' && inc.t < 4 && Math.random() < 0.4)) {
      this.sayOverVictim(inc, pick(LINES.hurt));
      return;
    }
    if (state === 'standing') {
      this.sayOverVictim(inc, pick(LINES.up));
      return;
    }
    const list = help?.stage === 'coming' ? LINES.coming
      : help?.stage === 'stopped' ? LINES.working
      : inc.fled ? LINES.fled
        : inc.bad ? (inc.byPlayer && Math.random() < 0.35 ? LINES.good : LINES.crowdBad)
          : LINES.crowdLight;
    const watchers = inc.crowd.watchersOf(inc.id).filter((w) => w.here);
    if (!watchers.length) return;
    const w = pick(watchers);
    this.bubble(w.x, w.z, pick(list));
  }

  private sayOverVictim(inc: Incident, text: string): void {
    const who = inc.crowd.casualty(inc.id);
    if (!who) return;
    this.bubble(who.x, who.z, text, 2.6, who.state === 'standing' ? 2.2 : 0.9);
  }

  /** A line over someone's head (or over someone lying down) for a few seconds */
  private bubble(x: number, z: number, text: string, seconds = 2.6, height = 2.25): void {
    // No more than a few at once, the oldest gone first
    while (this.bubbles.length >= 4) {
      const old = this.bubbles.shift()!;
      this.group.remove(old.sprite);
      old.sprite.material.map?.dispose();
      old.sprite.material.dispose();
    }
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 96;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.font = '700 32px Inter, system-ui, sans-serif';
    const width = Math.min(496, Math.ceil(ctx.measureText(text).width) + 48);
    const left = (512 - width) / 2;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
    ctx.strokeStyle = 'rgba(28, 25, 23, 0.85)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(left, 8, width, 70, 28);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#1c1917';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 256, 44, 470);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, depthTest: false, transparent: true }));
    sprite.scale.set(3.2, 0.6, 1);
    sprite.position.set(x, this.hooks.ground(x, z) + height, z);
    sprite.renderOrder = 20;
    sprite.name = 'accident line';
    this.group.add(sprite);
    this.bubbles.push({ sprite, left: seconds });
  }

  // ---------------------------------------------------------------------------
  // The ambulance
  // ---------------------------------------------------------------------------

  /** Sends the ambulance (and the police behind it) the way the player came */
  private dispatch(inc: Incident): void {
    if (inc.help) return;
    const line = inc.crowd.bodyLine(inc.id);
    if (!line) return;
    const crew = this.crews.pop() ?? this.newCrew();
    const { ambulance, police, stretcher } = crew;
    const fx = Math.sin(inc.yaw);
    const fz = Math.cos(inc.yaw);
    // Across the car's line, the victim's side of it
    const px = fz;
    const pz = -fx;
    const box = inc.box;
    const victimAcross = (line.x - box.x) * px + (line.z - box.z) * pz;
    const side = Math.sign(victimAcross) || 1;
    const victimAlong = (line.x - box.x) * fx + (line.z - box.z) * fz;
    const half = ambulance.length / 2;
    // Stopped just past them with its back doors near their head, on their far side from the car, else the near side
    const along = victimAlong + Math.max(0, line.hx * fx + line.hz * fz) * line.length * 0.5 + 1.2 + half;
    const lanes = [victimAcross + side * 2.4, victimAcross + side * 3.2, -side * (box.halfWidth + 2.6)];
    let lane = lanes[0];
    for (const l of lanes) {
      let ok = true;
      for (let back = 0; back <= 16 && ok; back += 4) {
        const x = box.x + fx * (along - back) + px * l;
        const z = box.z + fz * (along - back) + pz * l;
        if (!this.hooks.canStand(x, z)) ok = false;
      }
      if (ok) {
        lane = l;
        break;
      }
    }
    const stop = { x: box.x + fx * along + px * lane, z: box.z + fz * along + pz * lane };
    // The way in: the player's own way here, the last stretch eased over into the lane, then on to the stop
    const path = this.wayIn(inc, stop, fx, fz, px * lane, pz * lane);
    const marks = [0];
    for (let i = 1; i < path.length; i++) marks.push(marks[i - 1] + Math.hypot(path[i].x - path[i - 1].x, path[i].z - path[i - 1].z));
    // The stretcher stands beside the body, on the ambulance's side
    const towards = Math.sign((stop.x - line.x) * px + (stop.z - line.z) * pz) || side;
    const groundY = this.hooks.ground(line.x, line.z);
    stretcher.visible = false;
    for (const m of crew.medics) m.holder.visible = false;
    const help: Responders = {
      crew, ambulance, police: inc.bad ? police : null, path, marks, along: 0, speed: 11, stage: 'coming', t: 0,
      yaw: inc.yaw, out: 0, medics: crew.medics, stretcher,
      sx: 0, sz: 0,
      besideX: line.x + px * towards * 0.95,
      besideZ: line.z + pz * towards * 0.95,
      hx: line.hx, hz: line.hz, px: px * towards, pz: pz * towards, midX: line.x, midZ: line.z, half: line.length / 2, groundY,
      loaded: false, said: 0, policeBack: 12,
    };
    this.group.add(ambulance.group, stretcher);
    if (help.police) this.group.add(help.police.group);
    for (const m of crew.medics) this.group.add(m.holder);
    inc.help = help;
    inc.log.push('ambulance coming');
    this.place(help);
  }

  /** A new crew: the LASAMBUS van, the patrol van, the stretcher, and the two paramedics (loaded while it is on its way) */
  private newCrew(): Crew {
    const medics = MEDIC_LOOKS.map((look) => {
      const holder = new THREE.Group();
      holder.visible = false;
      holder.name = 'paramedic';
      const medic: Medic = { holder, handle: null };
      void loadSkinnedCharacter(look.gender, { gender: look.gender } as CharacterConfig).then((handle) => {
        if (!handle) return;
        applyStreetLook(handle.root, look);
        handle.root.traverse((o) => {
          const mesh = o as THREE.Mesh;
          if (mesh.isMesh) mesh.castShadow = true;
        });
        holder.add(handle.root);
        medic.handle = handle;
      });
      return medic;
    });
    return { ambulance: ambulanceVan(), police: convoyCar('patrol'), stretcher: buildStretcher(), medics };
  }

  /** Off the street, and back in the yard for the next call */
  private standDown(help: Responders): void {
    const crew = help.crew;
    this.group.remove(crew.ambulance.group, crew.police.group, crew.stretcher);
    for (const m of crew.medics) {
      this.group.remove(m.holder);
      m.holder.visible = false;
    }
    if (!this.crews.includes(crew)) this.crews.push(crew);
  }

  /** The ambulance's way in: back along the player's own way by up to 110 m, the last stretch over in its lane */
  private wayIn(inc: Incident, stop: { x: number; z: number }, fx: number, fz: number, ox: number, oz: number): Array<{ x: number; z: number }> {
    const trail = inc.trail;
    const points: Array<{ x: number; z: number }> = [];
    let run = 0;
    for (let i = trail.length - 1; i >= 0; i--) {
      const p = trail[i];
      if (i < trail.length - 1) run += Math.hypot(trail[i + 1].x - p.x, trail[i + 1].z - p.z);
      points.unshift(p);
      if (run > 110) break;
    }
    // Too little of the way known: straight back along the car's line
    if (run < 30) {
      points.length = 0;
      for (let back = 90; back >= 0; back -= 10) points.push({ x: inc.box.x - fx * back, z: inc.box.z - fz * back });
    }
    // Eased over into its lane over the last 30 m
    const out: Array<{ x: number; z: number }> = [];
    let left = 0;
    for (let i = points.length - 1; i >= 0; i--) {
      if (i < points.length - 1) left += Math.hypot(points[i + 1].x - points[i].x, points[i + 1].z - points[i].z);
      const k = THREE.MathUtils.clamp(1 - (left - 4) / 30, 0, 1);
      out.unshift({ x: points[i].x + ox * k, z: points[i].z + oz * k });
    }
    out.push(stop);
    return out;
  }

  /** Where the ambulance (and the van behind it) are: along the way in, then straight on out the way it faces */
  private place(help: Responders): void {
    const fx = Math.sin(help.yaw);
    const fz = Math.cos(help.yaw);
    const at = (d: number) => {
      const marks = help.marks;
      const total = marks[marks.length - 1];
      if (d > total) {
        const end = help.path[help.path.length - 1];
        return { x: end.x + fx * (d - total), z: end.z + fz * (d - total), yaw: help.yaw };
      }
      const s = THREE.MathUtils.clamp(d, 0, total);
      let i = 1;
      while (i < marks.length - 1 && marks[i] < s) i++;
      const a = help.path[i - 1];
      const b = help.path[i];
      const seg = marks[i] - marks[i - 1] || 1;
      const u = (s - marks[i - 1]) / seg;
      return { x: a.x + (b.x - a.x) * u, z: a.z + (b.z - a.z) * u, yaw: Math.atan2(b.x - a.x, b.z - a.z) };
    };
    const total = help.marks[help.marks.length - 1];
    const leaving = help.stage === 'leaving' || help.stage === 'gone';
    const ahead = leaving ? total + help.out : help.along;
    const lead = at(ahead);
    const set = (car: ConvoyCar, x: number, z: number, yaw: number) => {
      car.group.position.set(x, this.hooks.ground(x, z), z);
      car.group.rotation.y = yaw;
    };
    set(help.ambulance, lead.x, lead.z, help.stage === 'stopped' ? help.yaw : lead.yaw);
    if (help.police) {
      const back = at(ahead - help.policeBack);
      set(help.police, back.x, back.z, help.stage === 'stopped' ? help.yaw : back.yaw);
    }
  }

  /** The ambulance coming, the paramedics at work, the ambulance going */
  private respond(inc: Incident, delta: number): void {
    const help = inc.help!;
    help.t += delta;
    const total = help.marks[help.marks.length - 1];
    if (help.stage === 'coming') {
      const left = total - help.along;
      // Slowing in the last stretch, to stop at the spot
      const want = Math.min(12, Math.sqrt(2 * 3.2 * Math.max(0, left)) + 0.6);
      help.speed += THREE.MathUtils.clamp(want - help.speed, -6 * delta, 4 * delta);
      help.along = Math.min(total, help.along + help.speed * delta);
      const cos = Math.cos(help.ambulance.group.rotation.y);
      if (Math.abs(cos) > 0.7) this.sirens.push({ x: help.ambulance.group.position.x, z: help.ambulance.group.position.z, dir: cos > 0 ? 1 : -1 });
      if (help.along >= total - 0.05) {
        help.stage = 'stopped';
        help.t = 0;
        inc.log.push('ambulance here');
        const door = this.rearDoor(help);
        help.sx = door.x;
        help.sz = door.z;
      }
      this.place(help);
      return;
    }
    if (help.stage === 'stopped') {
      this.work(inc, help, delta);
      this.place(help);
      return;
    }
    if (help.stage === 'leaving') {
      help.speed = Math.min(14, help.speed + 3.5 * delta);
      help.out += help.speed * delta;
      this.place(help);
      const cos = Math.cos(help.yaw);
      if (Math.abs(cos) > 0.7) this.sirens.push({ x: help.ambulance.group.position.x, z: help.ambulance.group.position.z, dir: cos > 0 ? 1 : -1 });
      if (help.out > 140) {
        help.stage = 'gone';
        this.standDown(help);
      }
    }
  }

  /** Where the back doors are (the stretcher comes out and goes in there) */
  private rearDoor(help: Responders): { x: number; z: number } {
    const p = help.ambulance.group.position;
    const back = help.ambulance.length / 2 + 0.7;
    return { x: p.x - Math.sin(help.yaw) * back, z: p.z - Math.cos(help.yaw) * back };
  }

  /**
   * The paramedics' work, by the clock: the stretcher out and over to them (3 s), down beside them
   * seeing to them (3.5 s), lifted onto it (1.2 s), wheeled to the back doors (3 s), in and away.
   */
  private work(inc: Incident, help: Responders, delta: number): void {
    const t = help.t;
    const door = this.rearDoor(help);
    const OUT = 3;
    const SEE = OUT + 3.5;
    const LIFT = SEE + 1.2;
    const BACK = LIFT + 3;
    const crowd = inc.crowd;
    help.stretcher.visible = !help.loaded;
    // The stretcher: from the doors to beside them, then back with them on it
    let sx = help.besideX;
    let sz = help.besideZ;
    if (t < OUT) {
      const u = smooth(t / OUT);
      sx = door.x + (help.besideX - door.x) * u;
      sz = door.z + (help.besideZ - door.z) * u;
    } else if (t >= LIFT) {
      const u = smooth(Math.min(1, (t - LIFT) / (BACK - LIFT)));
      sx = help.besideX + (door.x - help.besideX) * u;
      sz = help.besideZ + (door.z - help.besideZ) * u;
    }
    const moving = t < OUT || (t >= LIFT && t < BACK);
    const dx = sx - help.sx;
    const dz = sz - help.sz;
    help.sx = sx;
    help.sz = sz;
    help.stretcher.position.set(sx, help.groundY, sz);
    // Along the body's line, so it lies on it the way they lie
    help.stretcher.rotation.y = Math.atan2(help.hx, help.hz);

    // On it: lifted from the road at its side, then carried with it
    if (t >= SEE) {
      const u = smooth(Math.min(1, (t - SEE) / (LIFT - SEE)));
      const x = help.midX + (sx - help.midX) * u;
      const z = help.midZ + (sz - help.midZ) * u;
      crowd.carry(inc.id, { x, z, y: help.groundY + 0.02 + u * 0.8 });
    }

    // The two paramedics: one pushing the stretcher, one beside; down on one knee at the body
    const [a, b] = help.medics;
    const show = (m: Medic | undefined, x: number, z: number, yaw: number, clip: SkinnedAnimState) => {
      if (!m) return;
      m.holder.visible = !help.loaded && !!m.handle;
      m.holder.position.set(x, this.hooks.ground(x, z), z);
      m.holder.rotation.y = yaw;
      m.handle?.play(clip, 0.25);
      m.handle?.update(delta);
    };
    const heading = Math.hypot(dx, dz) > 1e-4 ? Math.atan2(dx, dz) : null;
    const midX = help.midX;
    const midZ = help.midZ;
    if (t < OUT || (t >= LIFT && t < BACK)) {
      const yaw = heading ?? 0;
      const fx = Math.sin(yaw);
      const fz = Math.cos(yaw);
      // Pushing from behind it, the other walking at the front corner
      show(a, sx - fx * 1.3, sz - fz * 1.3, yaw, moving ? 'push' : 'idle');
      show(b, sx + fx * 1.2 + fz * 0.55, sz + fz * 1.2 - fx * 0.55, yaw, moving ? 'walk' : 'idle');
    } else if (t < SEE) {
      // Down beside them: one at the head, one on the far side from the stretcher
      const headX = midX + help.hx * (help.half + 0.55);
      const headZ = midZ + help.hz * (help.half + 0.55);
      show(a, headX, headZ, Math.atan2(midX - headX, midZ - headZ), 'kneel');
      const farX = midX - help.px * 0.7;
      const farZ = midZ - help.pz * 0.7;
      show(b, farX, farZ, Math.atan2(midX - farX, midZ - farZ), 'kneel');
      if (help.said === 0 || (help.said === 1 && t > OUT + 1.8)) {
        help.said += 1;
        this.bubble(help.said === 1 ? headX : farX, help.said === 1 ? headZ : farZ, pick(LINES.medic), 2.2);
      }
    } else if (t < LIFT) {
      // Standing at either end, lifting
      show(a, sx + help.hx * 1.3, sz + help.hz * 1.3, Math.atan2(-help.hx, -help.hz), 'pickup');
      show(b, sx - help.hx * 1.3, sz - help.hz * 1.3, Math.atan2(help.hx, help.hz), 'pickup');
    }

    if (t >= BACK && !help.loaded) {
      // In through the back doors, and away
      help.loaded = true;
      crowd.takeAway(inc.id);
      crowd.disperse(inc.id);
      for (const m of help.medics) m.holder.visible = false;
      help.stretcher.visible = false;
      inc.log.push('taken away');
      const near = Math.hypot(this.hooks.player().x - inc.x, this.hooks.player().z - inc.z) < 120;
      if (inc.byPlayer) {
        const paid = this.hooks.pay(ACCIDENT_BILL, 'Hospital bill for the person you knocked down', 'MEDICAL_BILL');
        inc.log.push(paid ? 'bill paid' : 'bill owed');
        this.hooks.toast(paid
          ? `🚑 LASAMBUS has taken them to the General Hospital. They will live. You paid their bill: ₦${ACCIDENT_BILL.toLocaleString()}.`
          : '🚑 LASAMBUS has taken them to the General Hospital. They will live. Their bill is on your name until you pay it.', paid ? 'success' : 'warning', 6500);
        if (near && help.police) this.bubble(help.police.group.position.x, help.police.group.position.z, '"You do well say you stay. Drive with sense."', 3.2, 2.8);
      } else if (near) this.hooks.toast('🚑 The ambulance has taken them to the General Hospital.', 'info', 4500);
    }
    if (help.loaded && t >= BACK + 1.2) {
      help.stage = 'leaving';
      help.t = 0;
      help.speed = 0;
      help.out = 0;
    }
  }

  /** Over: anyone still lying is taken away off stage, the people go back, the vehicles go */
  private finish(inc: Incident, quietly: boolean): void {
    if (inc.over) return;
    inc.over = true;
    const who = inc.crowd.casualty(inc.id);
    if (who && who.state !== 'gone' && quietly) inc.crowd.takeAway(inc.id, 120);
    inc.crowd.disperse(inc.id);
    const help = inc.help;
    // Called for, and taken while the player was away: the bill is theirs all the same
    if (inc.bad && inc.byPlayer && !help?.loaded) {
      const paid = this.hooks.pay(ACCIDENT_BILL, 'Hospital bill for the person you knocked down', 'MEDICAL_BILL');
      inc.log.push(paid ? 'bill paid' : 'bill owed');
      this.hooks.toast(`🚑 LASAMBUS took the person you knocked down to the General Hospital.${paid ? ` Their bill, ₦${ACCIDENT_BILL.toLocaleString()}, has been paid from your account.` : ''}`, 'info', 5000);
    }
    if (help && help.stage !== 'gone') {
      help.stage = 'gone';
      this.standDown(help);
    }
  }
}

const smooth = (u: number) => u * u * (3 - 2 * u);

/**
 * The LASAMBUS van (the white van with its green and yellow bands and LASAMBUS 112 on its sides), its
 * red and blue lamps flashing; the convoy's white ambulance stands in for it until the van has loaded.
 */
function ambulanceVan(): ConvoyCar {
  const group = new THREE.Group();
  group.name = 'LASAMBUS van';
  const stand = convoyCar('ambulance');
  group.add(stand.group);
  const car: ConvoyCar = { kind: 'ambulance', group, length: Math.max(stand.length, 5.2) };
  void dressRealCar(group, [stand.group], 'van', 0xf8fafc).then((real) => {
    if (!real) return;
    group.add(ambulanceMarks());
    // Over the van's own lamps, flashing with the convoys' (src/world/convoy/Convoys.ts)
    lightBar(group, 2.2, 0.55, 1.24);
  });
  return car;
}

/** A paramedics' stretcher: a padded top on a folding frame, on four castors; its length along z */
function buildStretcher(): THREE.Group {
  const b = new Builder();
  const top = 0.74;
  // The frame and the legs
  b.box(0x9ca3af, 0.6, 0.05, 1.95, 0, top - 0.06, 0);
  for (const [x, z] of [[-0.25, -0.8], [0.25, -0.8], [-0.25, 0.8], [0.25, 0.8]] as const) {
    b.box(0x6b7280, 0.04, top - 0.12, 0.04, x, 0.08, z);
    b.box(0x111827, 0.06, 0.08, 0.08, x, 0, z);
  }
  // The mattress, and the straps across it
  b.box(0xf8fafc, 0.56, 0.08, 1.85, 0, top - 0.01, 0);
  b.box(0xf97316, 0.58, 0.02, 0.06, 0, top + 0.07, -0.35);
  b.box(0xf97316, 0.58, 0.02, 0.06, 0, top + 0.07, 0.45);
  // The rails along the sides and the head raised a little
  b.box(0x9ca3af, 0.03, 0.12, 1.6, -0.31, top + 0.04, 0);
  b.box(0x9ca3af, 0.03, 0.12, 1.6, 0.31, top + 0.04, 0);
  const group = b.build('stretcher');
  group.name = 'stretcher';
  return group;
}
