import * as THREE from 'three';
import { Bodies, touchesCar, type BodySource, type CarBody } from '../Bodies';
import type { CityPopulation } from '../population/CityPopulation';
import { newCrew, Rescue, type Crew } from './Rescue';
import type { RoadHooks } from './RescueWay';

/**
 * Someone knocked down by the player's car, and what follows in the street. They are thrown and
 * fall; the people near run over and stand round them, shouting. A light knock and they get up and
 * tell the driver off. A bad one and they stay down: the player is asked to call the ambulance
 * (and pay for their treatment) or drive off. The ambulance comes along the road, sirens going, a
 * police van behind it, and takes them to the nearest hospital (see Rescue). Driving off from someone left lying there is a hit and
 * run: the crowd shouts after the car, witnesses give the plate, and the police fine the driver.
 */

export interface AccidentHooks extends RoadHooks {
  /** The street crowd where the player is (null indoors or where there is none) */
  crowd(): CityPopulation | null;
  player(): THREE.Vector3;
  /** After dark? */
  night(): boolean;
  /** The vehicle the player is driving, if they are */
  driving(): { x: number; z: number; yaw: number } | null;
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

/** The hospital bill for someone brought in after a bad knock, and the fine for driving off */
export const ACCIDENT_BILL = 65_000;
export const HIT_AND_RUN_FINE = 150_000;
const SETTLE_LIGHT = 5_000;

/** A line over someone's head, gone after a few seconds */
interface Bubble {
  sprite: THREE.Sprite;
  left: number;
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
  /** Seconds to when they next look where they are standing */
  look: number;
  /** The way the player came, oldest first (for the ambulance) */
  trail: Array<{ x: number; z: number }>;
  help: Rescue | null;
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
  /** Seconds till people at a hospital's door are next asked to make way */
  private makeWay = 0;
  private readonly source: BodySource;
  /** Crews back from a call, ready for the next */
  private readonly crews: Crew[] = [];
  /** Every ambulance that is out: on its way to someone, with them, or off to the hospital */
  public readonly calls: Rescue[] = [];

  constructor(hooks: AccidentHooks) {
    this.hooks = hooks;
    this.group.name = 'road accidents';
    // The ambulance and the van are solid where they stand: nobody drives or walks through them
    this.source = {
      cars: (x, z, range, out) => {
        for (const help of this.calls) {
          if (help === this.unseen) continue;
          const p = help.ambulance.group.position;
          if (Math.abs(p.x - x) < range + 24 && Math.abs(p.z - z) < range + 24) help.cars(out);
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
    this.mine = { halfWidth: box.halfWidth, halfLength: box.halfLength };
    const inc: Incident = {
      crowd, id: who.id, bad: who.bad, x: who.x, z: who.z, yaw: box.yaw, box: { ...box }, t: 0, asked: false,
      settled: false, called: false, byPlayer: false, fled: false, shout: 0.5, gathered: false, look: 0.4,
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
    this.runCalls(delta);
    // The sirens, as loud as the nearest ambulance on the move is near
    this.wail -= delta;
    if (this.wail <= 0) {
      this.wail = 1.2;
      const p = this.hooks.player();
      let near = Infinity;
      for (const help of this.calls) if (help.wailing) near = Math.min(near, help.ambulance.group.position.distanceTo(p));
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

    // Nobody stands where a vehicle is, nor in the way of the ambulance and its crew
    inc.look -= delta;
    if (inc.gathered && inc.look <= 0) {
      inc.look = 0.7;
      const help = inc.help?.near ? inc.help : null;
      const cars = Bodies.carsNear(inc.x, inc.z, 14).map((c) => ({ ...c }));
      crowd.standBack(inc.id, (x, z) => !cars.some((c) => touchesCar(x, z, 0.45, c)) && (help?.leaves(x, z) ?? true), !!help);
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

    // A light knock: up, words with the driver, away; the people round go back to what they were doing
    if (!inc.bad) {
      if (who?.state === 'standing' || !who) {
        crowd.disperse(inc.id);
        if (!who && inc.t > 4) this.finish(inc, false);
      }
      if (inc.t > 90) this.finish(inc, true);
    } else if (inc.help ? inc.help.stage === 'gone' || inc.help.loaded : inc.t > 300) this.finish(inc, true);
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

  /** Sends an ambulance (and for a bad knock the police behind it) along the road to them */
  private dispatch(inc: Incident): void {
    if (inc.help) return;
    const line = inc.crowd.bodyLine(inc.id);
    if (!line) return;
    // (it looks about for a place to stop before there is a `help` to leave out)
    let itself: Rescue | null = null;
    const help = new Rescue(this.crewFor(), {
      ...this.hooks,
      bodies: (x, z, range, out) => this.inTheWay(x, z, range, out, itself),
      say: (x, z) => this.bubble(x, z, pick(LINES.medic), 2.2),
    }, { crowd: inc.crowd, id: inc.id, lying: { x: line.x, z: line.z, hx: line.hx, hz: line.hz, half: line.length / 2 }, box: inc.box, yaw: inc.yaw, bad: inc.bad, came: inc.trail });
    itself = help;
    help.onHere = () => inc.log.push('ambulance here');
    help.onLoaded = () => this.takenIn(inc, help);
    this.group.add(...help.objects);
    this.calls.push(help);
    inc.help = help;
    inc.log.push('ambulance coming');
  }

  /** What an ambulance has to go round or wait for: vehicles, people in the road, the player */
  private inTheWay(x: number, z: number, range: number, out: CarBody[], but: Rescue | null): void {
    this.unseen = but;
    for (const c of Bodies.carsNear(x, z, range)) out.push({ ...c });
    this.unseen = null;
    for (const p of Bodies.peopleNear(x, z, range)) if (this.hooks.canDrive(p.x, p.z)) out.push({ x: p.x, z: p.z, yaw: 0, halfWidth: p.r, halfLength: p.r });
    const me = this.hooks.player();
    // (the player's own car, which is not among the others while they are in it)
    const car = this.hooks.driving();
    if (car) out.push({ x: car.x, z: car.z, yaw: car.yaw, ...this.mine });
    else if (Math.abs(me.x - x) < range && Math.abs(me.z - z) < range) out.push({ x: me.x, z: me.z, yaw: 0, halfWidth: 0.35, halfLength: 0.35 });
  }
  private unseen: Rescue | null = null;
  /** The size of the player's car, as it was when it last hit someone */
  private mine = { halfWidth: 0.95, halfLength: 2.3 };

  /** A crew that is back, or one that has done and is out of the player's sight, or a new one */
  private crewFor(): Crew {
    const me = this.hooks.player();
    const idle = this.calls.find((c) => c.delivered && c.ambulance.group.position.distanceTo(me) > 70);
    if (idle) this.standDown(idle);
    return this.crews.pop() ?? newCrew();
  }

  /** The ambulances that are out, each on with what it is doing; off the street once they are far from the player */
  private runCalls(delta: number): void {
    const me = this.hooks.player();
    for (const help of [...this.calls]) {
      help.update(delta);
      const p = help.ambulance.group.position;
      const far = Math.hypot(p.x - me.x, p.z - me.z);
      if (help.stage === 'gone' || (help.loaded && far > (help.delivered ? 110 : 260))) {
        this.standDown(help);
        continue;
      }
      // The traffic stops for it as for anyone in the road
      const crowd = this.hooks.crowd();
      if (crowd) help.guard(crowd.onRoad);
      // At the hospital's door, those on the pavement step out of the way of the stretcher
      const way = help.wayToDoor;
      this.makeWay -= delta;
      if (crowd && way && this.makeWay <= 0) {
        this.makeWay = 0.5;
        crowd.scatter(way.x, way.z, way.dx, way.dz, way.far, 0.4);
      }
      for (const car of [help.wailing && help.ambulance.group, help.chasing && help.police?.group]) {
        if (!car) continue;
        const cos = Math.cos(car.rotation.y);
        if (Math.abs(cos) > 0.7) this.sirens.push({ x: car.position.x, z: car.position.z, dir: cos > 0 ? 1 : -1 });
      }
    }
  }

  /** Off the street, and back in the yard for the next call */
  private standDown(help: Rescue): void {
    help.end();
    this.group.remove(...help.objects);
    const at = this.calls.indexOf(help);
    if (at >= 0) this.calls.splice(at, 1);
    if (!this.crews.includes(help.crew)) this.crews.push(help.crew);
  }

  /** Aboard, the doors shut: the bill, and the people round go on their way */
  private takenIn(inc: Incident, help: Rescue): void {
    inc.crowd.disperse(inc.id);
    inc.log.push('taken away');
    const where = help.hospital?.name ?? 'the General Hospital';
    const near = Math.hypot(this.hooks.player().x - inc.x, this.hooks.player().z - inc.z) < 120;
    if (inc.byPlayer) {
      const paid = this.hooks.pay(ACCIDENT_BILL, 'Hospital bill for the person you knocked down', 'MEDICAL_BILL');
      inc.log.push(paid ? 'bill paid' : 'bill owed');
      this.hooks.toast(paid
        ? `🚑 LASAMBUS is taking them to ${where}. They will live. You paid their bill: ₦${ACCIDENT_BILL.toLocaleString()}.`
        : `🚑 LASAMBUS is taking them to ${where}. They will live. Their bill is on your name until you pay it.`, paid ? 'success' : 'warning', 6500);
      if (near && help.police) this.bubble(help.police.group.position.x, help.police.group.position.z, '"You do well say you stay. Drive with sense."', 3.2, 2.8);
    } else if (near) this.hooks.toast(`🚑 The ambulance is taking them to ${where}.`, 'info', 4500);
  }

  /** Over: anyone still lying is taken away off stage, the people go back, the vehicles go */
  private finish(inc: Incident, quietly: boolean): void {
    if (inc.over) return;
    inc.over = true;
    const help = inc.help;
    // (aboard an ambulance they are its business until they are at the hospital)
    if (!help?.loaded) {
      const who = inc.crowd.casualty(inc.id);
      if (help) this.standDown(help);
      if (who && who.state !== 'gone' && quietly) inc.crowd.takeAway(inc.id, 120);
    }
    inc.crowd.disperse(inc.id);
    // Called for, and taken while the player was away: the bill is theirs all the same
    if (inc.bad && inc.byPlayer && !help?.loaded) {
      const paid = this.hooks.pay(ACCIDENT_BILL, 'Hospital bill for the person you knocked down', 'MEDICAL_BILL');
      inc.log.push(paid ? 'bill paid' : 'bill owed');
      this.hooks.toast(`🚑 LASAMBUS took the person you knocked down to the General Hospital.${paid ? ` Their bill, ₦${ACCIDENT_BILL.toLocaleString()}, has been paid from your account.` : ''}`, 'info', 5000);
    }
  }
}
