import * as THREE from 'three';
import { DrivableVehicle } from '../world/DrivableVehicle';
import { buildKitCar } from '../world/vehicles/KitCar';
import { RescueDriver, type Spot } from '../world/incidents/RescueWay';
import { Bodies, type CarBody } from '../world/Bodies';
import { Chaser } from './Chaser';
import { Extra, phone, Star, type Cast } from './Person';
import { EXTRA, LOOK, VOICE } from './people';
import { beacon, overhead, type Beat, type Stage } from './Stage';

/**
 * Chapter 1, Enter With Your Change. Three missions: a danfo taken over on Third Mainland Bridge
 * with a black jeep behind it; the gate where nine people hold the same key; and Chief's jeep
 * followed to where he is selling the house again.
 */

export interface Tally {
  /** What was chosen, by name: later chapters are told by it */
  flags: Record<string, string>;
  /** Stars and what they were for, by mission */
  stars: Record<string, number>;
  photo: HTMLCanvasElement | null;
  /** Played before: the story pays for a mission once */
  again: boolean;
  /** This mission is done, whatever happens now (called before it pays, so that it pays once) */
  save(): void;
}

export interface Mission {
  id: string;
  title: string;
  /** Plays the mission; what it leaves in the tally is kept. True when it is done, false to play it again */
  run(stage: Stage, tally: Tally): Beat<boolean>;
}

const V = VOICE;
const LANE = -4.9;
const KMH = 3.6;

/** Madam Kofo's danfo: a bus of the story's own, so the one parked on Broad Street is left alone */
function kofosBus(stage: Stage, x: number, z: number, yaw: number): DrivableVehicle {
  const bus = new DrivableVehicle(
    { id: 'story-danfo', name: "Madam Kofo's danfo", type: 'danfo', maxSpeed: 27, reverseSpeed: 8, acceleration: 15, braking: 19, turnSpeed: 2.4, friction: 2.2, hornText: '📢 PAA-PAA! COMOT FOR ROAD!' },
    new THREE.Vector3(x, 0, z), yaw,
  );
  // No fares, no queue getting on: these passengers are enough
  bus.isCommercialTransit = false;
  stage.host.addCar(bus);
  stage.after(() => {
    stage.host.getOut();
    stage.host.removeCar(bus);
  });
  return bus;
}

/** Dupe on the step at the open door, one hand for the bus and one for Lagos */
function atTheDoor(stage: Stage, bus: DrivableVehicle): Star {
  const dupe = stage.enter(new Star(LOOK.dupe), bus.mesh);
  dupe.put(-0.98, 0.34, 0.5, -1.05, 'idle');
  dupe.holder.rotation.z = 0.2;
  dupe.grip = { side: 'l', at: [-0.9, 1.98, 0.98] };
  return dupe;
}

const far = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);
const metres = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(1)} km` : `${Math.round(n / 5) * 5} m`);

// =====================================================================================================
// 1. Hold the wheel
// =====================================================================================================

const START = -2230;
/** Where Lagos Island begins and the jeep thinks again */
const SAFE = -150;

const CHASE = {
  dupe: [
    'Press am! PRESS AM! That jeep no come to greet us!',
    'Shift, shift, shift! Enter that space!',
    'You dey drive like person wey borrow the leg!',
    'Skido, wherever you dey, e no go better for your slippers!',
    'Look front! Leave the jeep for me, I dey look am!',
    'If we survive, nobody is collecting change today!',
    'Use horn! In Lagos, horn is English!',
    'Island dey front! LASTMA dey there, they no go fit follow us!',
  ],
  riders: [
    ['iya', 'Driver, my soup! Egusi is on the floor!'],
    ['office', 'I have an interview by six! This is NOT the interview!'],
    ['back', 'Conductor, my stop don pass!'],
    ['iya', 'My pastor saw this. He said "avoid yellow".'],
    ['back', 'Who is driving? Skido? WHO IS THAT?'],
    ['office', 'Please, is there insurance? Any insurance?'],
    ['back', 'Me I will still collect my change o!'],
  ] as Array<[keyof typeof VOICE, string]>,
  crash: ['JESUS!', 'Ah! My head!', 'You hit am! You HIT am!', 'Blood of... mind the road!', 'My waist! My waist!'],
  charge: ['E dey come! Shift! SHIFT!', 'Left or right, just no be HERE!', 'Dodge am! DODGE AM!', 'Change lane! CHANGE LANE!', 'E want to jam us! Comot for that lane!', 'Look mirror! LOOK MIRROR!'],
  miss: ['Ehen! Sharp driver!', 'Go and sit down, Mr Jeep!', 'E miss! E MISS! Hahaha!', 'This driver was born on this bridge!'],
  ram: ['They jam us! THEY JAM US!', 'E want to enter without paying!', 'My back light! That is Madam Kofo back light!', 'Even their bumper is rude!', 'Hold your seat! HOLD YOUR SEAT!'],
  smash: ['Chai! They just scatter that car!', 'See wetin they do that man!'],
  push: ['Push am! PUSH AM!', 'Sorry o! Sorry! No, not sorry! Move!', 'We will settle later! WE WILL SETTLE LATER!', 'That one needs a new bumper anyway!'],
  slow: ['Why are you slowing down? Is this a wedding?', 'Go! Go! This is not go-slow, this is go-FAST!'],
  fast: ['Ehen! Now you are driving!', 'JJC, which school did you learn this one? Motor park university?'],
};

const holdTheWheel: Mission = {
  id: 'wheel',
  title: 'Hold the Wheel',
  *run(stage, tally) {
    const { host, ui } = stage;
    host.hour(17.5);
    host.calm(1.1);
    host.hurry(0.3);
    stage.after(() => host.hurry(1));
    const again = tally.flags.wheelTried === 'yes';
    const from = again ? START + 320 : START;
    const bus = kofosBus(stage, LANE, from, 0);
    host.clearLane(-5, from - 130, from + (again ? 50 : 190));
    host.clearLane(-8, from - 90, from + (again ? 0 : 150));
    host.thin(from - 130, SAFE);
    host.board(bus);
    const dupe = atTheDoor(stage, bus);
    const jeep = new Chaser({ x: LANE + 0.6, z: from - 75 }, { x: LANE, z: from, yaw: 0, speed: 13 });
    host.scene.add(jeep.group);
    jeep.shadow = 44;
    stage.after(() => jeep.dispose());

    // Rolling, until somebody has to drive it
    let rolling = true;
    stage.during((delta) => {
      if (rolling) {
        bus.currentSpeed = 13.5;
        bus.mesh.rotation.y = 0;
        bus.mesh.position.x += (LANE - bus.mesh.position.x) * Math.min(1, delta * 4);
      }
      jeep.update(delta, { x: bus.mesh.position.x, z: bus.mesh.position.z, yaw: bus.mesh.rotation.y, speed: bus.currentSpeed }, host.roads.canDrive);
    });

    if (!again) {
      stage.scene();
      ui.black(true);
      host.music('danfo-groove');
      yield* stage.until(host.drawing);
      yield* stage.wait(0.9);
      stage.ride(bus.mesh, [15, 16, -26], [-1, 0, 16], 46, [-0.7, -0.5, 1.2]);
      ui.black(false);
      ui.place('Third Mainland Bridge', 'Lagos, 5:30 PM');
      yield* stage.wait(1.6);
      yield* stage.say(V.dupe, 'Obalende, CMS, Broad Street! Enter with your change o! I no get change!');
      ui.place(null);
      dupe.doing('talk');
      stage.ride(bus.mesh, [-4.6, 1.9, 4.4], [-0.9, 1.45, 0.3], 34, [0, 0, -0.18]);
      yield* stage.say(V.iya, 'Conductor, my three hundred naira change.');
      yield* stage.say(V.dupe, 'Mama, change is coming. It is inside this same traffic.');
      yield* stage.say(V.dupe, 'You. JJC with the big bag. Where to?');
      yield* stage.say(V.you, 'Broad Street. I paid for a room there. The agent sent me pictures.');
      dupe.doing('listen');
      yield* stage.say(V.dupe, 'Pictures.', 0.5);
      dupe.doing('talk');
      yield* stage.say(V.dupe, 'Ehn. God is in control.');
      // Behind them
      jeep.shadow = 19;
      stage.ride(bus.mesh, [2.2, 3.1, 7.5], [0.2, 1.3, -26], 30, [0, 0, -0.3]);
      yield* stage.say(V.skido, 'Ah. Ah ah ah. That jeep.');
      yield* stage.say(V.dupe, 'Which jeep? Skido, which jeep?!');
      yield* stage.say(V.skido, 'JJC. You can drive?', -0.3);
      yield* stage.say(V.you, 'Small small.', -0.2);
      yield* stage.say(V.skido, 'Small small is enough. HOLD THE WHEEL!');
      // And out he goes
      const skido = stage.enter(new Star(LOOK.skido));
      const p = bus.mesh.position;
      skido.put(p.x + 2.4, 0, p.z + 1, 0.4, 'sprint');
      host.sound.door(true);
      const gone: Spot = { x: p.x + 2.6, z: p.z + 19 };
      stage.cut((_t, eye, look) => {
        const s = skido.holder.position;
        eye.set(gone.x + 1.4, 1.35, gone.z + 7);
        look.set(s.x, 1.1, s.z);
        return 40;
      });
      skido.walkTo(gone.x, gone.z + 40, 8.5);
      yield* stage.say(V.dupe, 'SKIDOOOO! COME BACK HERE!', -0.4);
      stage.exit(skido);
      stage.ride(bus.mesh, [0, 5, -13], [0, 1.4, 12], 58);
      ui.title('NINE KEYS', 'Chapter 1: Enter With Your Change');
      host.sound.thud();
      host.shake(0.5);
      yield* stage.wait(2.4);
      ui.title(null);
      yield* stage.wait(0.35);
    }

    // The player's now
    tally.flags.wheelTried = 'yes';
    host.music('danfo-groove');
    host.calm(1.1);
    stage.play();
    ui.black(false);
    rolling = false;
    jeep.shadow = null;
    bus.currentSpeed = 15;
    ui.shout('TAKE THE WHEEL!');
    stage.bark(V.dupe, 'TAKE THE WHEEL! Take it, take it, TAKE IT!', true);

    const began = stage.time;
    let felt = -9;
    let nerves = 100;
    let dodged = 0;
    let shaves = 0;
    /** Out of nerves: one more knock and they are getting down (after a moment to feel it), unless they are driven back to calm */
    let last = Infinity;
    let down = false;
    const hurt = (blow: number) => {
      // (kinder while they find their hands, and kinder again to somebody who has tried it already)
      const by = blow * (stage.time - began < 22 ? 0.5 : 1) * (again ? 0.75 : 1);
      if (nerves <= 0 && stage.time > last) down = true;
      if (nerves > 0 && nerves <= by) {
        last = stage.time + 2.5;
        ui.shout('LAST CHANCE!', '#ef4444');
        stage.bark(V.iya, 'One more! Hit ONE MORE thing and I am coming down on this bridge!', true);
      }
      nerves = Math.max(0, nerves - by);
      ui.jolt();
    };
    jeep.onRam = () => {
      host.sound.crash(0.55);
      host.shake(0.8);
      felt = stage.time;
      bus.currentSpeed = Math.min(bus.config.maxSpeed, bus.currentSpeed + 3);
      hurt(5);
      stage.bark(V.dupe, CHASE.ram, true);
    };
    jeep.onCharge = () => {
      host.sound.horn('suv');
      ui.shout('CHANGE LANE!', '#ef4444');
      stage.bark(V.dupe, CHASE.charge, true);
    };
    jeep.onMiss = () => {
      dodged += 1;
      nerves = Math.min(100, nerves + 4);
      host.sound.good();
      ui.shout('DODGED!', '#4ade80');
      stage.bark(V.back, CHASE.miss, true);
    };
    jeep.onSmash = (at) => {
      if (at > 60) return;
      host.sound.crash(0.45);
      stage.bark(V.dupe, CHASE.smash);
    };
    stage.onKnock = (blow) => {
      // (a scrape down somebody's side is one knock, not forty)
      if (stage.time - felt < 1.6) return;
      felt = stage.time;
      hurt(2 + blow * 10);
      stage.bark(blow > 0.3 ? V.iya : V.back, CHASE.crash, blow > 0.3);
    };
    let caught = 0;
    let slow = 0;
    let rider = 0;
    let next = 4;
    let thinned = 0;
    let was: Spot = { x: bus.mesh.position.x, z: bus.mesh.position.z };
    let still = 0;
    const jams = blockages(stage, from);
    ui.job('Lose the jeep: reach Lagos Island');
    while (bus.mesh.position.z < SAFE) {
      yield;
      onTheRoad(bus, stage.delta);
      if (bus.mesh.position.z < -300 && (thinned -= stage.delta) < 0) {
        thinned = 0.7;
        const ahead = bus.mesh.position.z + 130;
        // (coming into town it queues back from the lights: fewer let through there)
        if (ahead < -900) host.thin(ahead, Math.min(-900, ahead + 290));
        host.thin(Math.max(-900, ahead), SAFE + 20, true);
        for (const jam of jams) if (jam.z > ahead + 20) for (const lane of jam.lanes) host.clearLane(lane, jam.z - 130, jam.z + 25);
      }
      for (const jam of jams) {
        const d = jam.z - bus.mesh.position.z;
        if (!jam.told && d < 190) {
          jam.told = true;
          ui.shout(jam.shout);
          stage.bark(V.dupe, jam.line, true);
        }
        if (!jam.done && d < -6) {
          jam.done = true;
          if (stage.time - felt > 4) {
            nerves = Math.min(100, nerves + 6);
            host.sound.good();
            ui.tick('THREADED IT!');
          }
        }
      }
      // Wedged, and not for want of trying: set straight on the road again, with a little room behind
      if (far(bus.mesh.position, was) > 5) {
        was = { x: bus.mesh.position.x, z: bus.mesh.position.z };
        still = 0;
      } else still += stage.delta;
      const boxed = nosed(stage, bus);
      if (still > 3.5 && boxed) {
        still = 0;
        ui.black(true);
        yield* stage.wait(0.45);
        const spot = clearSpot(host, [0, 1, 2].flatMap((n) => finelyLaid([{ x: [-1.8, LANE, -8][n], z: bus.mesh.position.z + 4 }, { x: [-1.8, LANE, -8][n], z: bus.mesh.position.z + 64 }])), bus.mesh.position);
        bus.mesh.position.set(spot.x, 0, spot.z);
        bus.mesh.rotation.y = 0;
        bus.currentSpeed = 12;
        jeep.fallBack(38);
        ui.black(false);
        stage.bark(V.dupe, 'Enter one way, comot, enter back... ehen! GO GO GO!', true);
      }
      if (down) return yield* stopped(stage, 'Everybody came down', '"Driver, thank you, we will trek." Dodge the jeep and squeeze past cars without touching: it calms them.');
      if (plough(stage, bus)) {
        hurt(3);
        stage.bark(V.dupe, CHASE.push);
      }
      // Between two bumpers with a hand's width each side: they scream, and then they clap
      if (squeezed(stage, bus)) {
        shaves += 1;
        nerves = Math.min(100, nerves + 1.5);
        ui.tick(`CLOSE SHAVE x${shaves}`);
      }
      ui.danger(jeep.gap < 17 ? 1 - (jeep.gap - 5) / 12 : 0);
      const left = SAFE - bus.mesh.position.z;
      const speed = Math.abs(bus.currentSpeed);
      ui.job('Lose the jeep: reach Lagos Island', metres(left));
      ui.meter('Passengers', nerves / 100, nerves > 60 ? '#22c55e' : nerves > 30 ? '#f59e0b' : '#ef4444');
      // Stood still with the jeep on them, and nothing in the way but themselves: that is that. Crawling only takes longer
      const crawl = boxed || jeep.gap > 9 ? 0 : speed < 3.5 ? 1 : speed < 10 ? 0.6 : 0;
      caught = crawl ? caught + stage.delta * crawl : Math.max(0, caught - stage.delta * 2);
      slow = speed < 11 ? slow + stage.delta : 0;
      if (crawl && Math.floor(caught / 1.8) > Math.floor((caught - stage.delta * crawl) / 1.8)) ui.shout(speed < 3.5 ? 'DRIVE!' : 'FASTER!', '#ef4444');
      if (caught > 6.5) return yield* stopped(stage, 'They blocked the bus', 'Never let that jeep sit beside you. Keep moving, even if it means a small scratch.');
      if (slow > 3) {
        slow = -5;
        stage.bark(V.dupe, CHASE.slow);
      }
      next -= stage.delta;
      if (next <= 0 && stage.quiet) {
        next = 2.6 + Math.random() * 1.8;
        rider += 1;
        if (rider % 5 === 0 && speed * KMH > 80) stage.bark(V.dupe, CHASE.fast);
        else if (rider % 2) stage.bark(V.dupe, CHASE.dupe);
        else {
          const [who, line] = CHASE.riders[(rider / 2 - 1) % CHASE.riders.length];
          stage.bark(V[who], line);
        }
      }
    }
    jeep.over = true;
    ui.danger(0);
    const seconds = stage.time - began;
    host.calm(0.15);
    host.sound.good();
    ui.shout('YOU LOST THEM!', '#4ade80');
    stage.bark(V.dupe, 'They are turning back! Even thief dey fear LASTMA!', true);

    // Down Broad Street to the gate
    const gate = host.door('villa-compound') ?? { x: -9, z: 30 };
    const stop: Spot = { x: LANE, z: gate.z - 7 };
    const mark = beacon(stop.x, stop.z, 3.2);
    host.scene.add(mark);
    stage.after(() => mark.removeFromParent());
    let told = false;
    let owa = false;
    while (true) {
      yield;
      onTheRoad(bus, stage.delta);
      if (plough(stage, bus)) hurt(2);
      // Everybody shouting for their stop at once: the bus slows for it whoever is driving
      const short = stop.z - bus.mesh.position.z;
      if (short > -3 && short < 48) {
        bus.currentSpeed = Math.min(bus.currentSpeed, 4.5 + Math.max(0, short) * 0.42);
        if (!owa && short < 40) {
          owa = true;
          stage.bark(V.back, 'Owa! OWA O! E wa! Driver, there is OWA!', true);
        }
      }
      const d = far(bus.mesh.position, stop);
      ui.job('Your new house: park in the gold ring', metres(d));
      ui.meter('Passengers', nerves / 100, nerves > 60 ? '#22c55e' : nerves > 30 ? '#f59e0b' : '#ef4444');
      if (!told && stage.quiet) {
        told = true;
        stage.bark(V.dupe, 'Broad Street. Now drive like your mother-in-law is inside. Everybody is watching.');
      }
      if (Math.abs(short) < 4.5 && Math.abs(bus.mesh.position.x) < 8 && Math.abs(bus.currentSpeed) < 8) break;
      if (short < -40) ui.job('You passed it: turn back', metres(d));
    }
    bus.currentSpeed = 0;
    stage.onKnock = null;
    mark.removeFromParent();
    const stars = nerves >= 65 ? 3 : nerves >= 30 ? 2 : 1;
    tally.stars.wheel = Math.max(stars, tally.stars.wheel ?? 0);
    tally.flags.nerves = String(Math.round(nerves));
    tally.flags.bridge = String(Math.round(seconds));
    stage.scene(false);
    stage.ride(bus.mesh, [-7, 2.6, 8.5], [0, 1.2, 0], 40, [0, 0, -0.2]);
    dupe.doing('clap');
    yield* stage.say(V.iya, stars === 3 ? 'My soup did not pour! Driver, God will give you your own bus!' : stars === 2 ? 'Half the soup is here. The other half is on that man in the tie.' : 'I entered this bus with soup. I am coming down with a testimony.');
    host.sound.good();
    tally.save();
    if (!tally.again) host.pay(12_000, 'Nine Keys: the fares Dupe did not give change for');
    yield* stage.card({
      kicker: 'Mission 1 of 3', title: 'Hold the Wheel', stars,
      lines: [stars === 3 ? 'All your passengers got down smiling. That has never happened in Lagos.' : stars === 2 ? 'Everybody is alive. Some of them are even talking to you.' : 'You arrived. That is the best anybody can say.', `Bridge to Island: ${Math.round(seconds)} seconds. Jeep dodged: ${dodged}. Close shaves: ${shaves}.`],
      pay: tally.again ? undefined : '+₦12,000, from people still waiting for change',
    }, ['Continue']);
    return true;
  },
};

/**
 * A hand on the wheel for whoever has never driven here before: on a straight road the bus comes
 * back to straight when it is let go, never turns right round, and does not hang on the walls at its sides
 */
function onTheRoad(bus: DrivableVehicle, delta: number): void {
  const p = bus.mesh.position;
  if (p.z > 100) return;
  const edge = THREE.MathUtils.clamp(p.x, p.z < -135 ? -9.75 : -6, -1.6);
  p.x += (edge - p.x) * Math.min(1, delta * 9);
  const yaw = Math.atan2(Math.sin(bus.mesh.rotation.y), Math.cos(bus.mesh.rotation.y));
  // Turned right round on purpose: that is their business
  if (Math.abs(yaw) > 1.5) return;
  const out = Math.max(0, Math.abs(yaw) - 0.32);
  // (off a wall quickly, otherwise so slowly that it is only felt when the wheel is let go)
  const by = delta * (0.55 + (edge !== p.x ? 2.2 : 0)) * -yaw - Math.sign(yaw) * Math.min(out, out * delta * 3.5);
  if (Math.abs(bus.currentSpeed) > 1.5) bus.mesh.rotation.y += by;
}

/** What is left of a way this many metres along it */
function after(way: readonly Spot[], along: number): Spot[] {
  let left = along;
  for (let i = 1; i < way.length; i++) {
    const d = far(way[i - 1], way[i]);
    if (d > left && i < way.length) {
      const k = left / (d || 1);
      return [{ x: way[i - 1].x + (way[i].x - way[i - 1].x) * k, z: way[i - 1].z + (way[i].z - way[i - 1].z) * k }, ...way.slice(i)];
    }
    left -= d;
  }
  return way.slice(-2);
}

/** The way he goes, laid out a point every two metres with its corners rounded */
function finelyLaid(way: readonly Spot[]): Spot[] {
  let out: Spot[] = [];
  for (let i = 1; i < way.length; i++) {
    const [a, b] = [way[i - 1], way[i]];
    const n = Math.max(1, Math.round(far(a, b) / 2));
    for (let k = 0; k < n; k++) out.push({ x: a.x + ((b.x - a.x) * k) / n, z: a.z + ((b.z - a.z) * k) / n });
  }
  for (let pass = 0; pass < 14; pass++) out = out.map((p, i) => (i === 0 || i === out.length - 1 ? p : { x: (out[i - 1].x + p.x * 2 + out[i + 1].x) / 4, z: (out[i - 1].z + p.z * 2 + out[i + 1].z) / 4 }));
  return out;
}

/** The nearest place on the way, from here on, with room for the bus */
function clearSpot(host: Stage['host'], line: readonly Spot[], from: Spot): Spot & { yaw: number } {
  let n = 0;
  line.forEach((q, i) => { if (far(q, from) < far(line[n], from)) n = i; });
  const cars: CarBody[] = [];
  for (let i = n; i < Math.min(line.length - 4, n + 30); i++) {
    cars.length = 0;
    host.bodies(line[i].x, line[i].z, 5.5, cars);
    // (the bus itself is one of them)
    if (cars.every((c) => !c.ref && !c.parked) || i === n + 29) return { ...line[i], yaw: Math.atan2(line[i + 3].x - line[i].x, line[i + 3].z - line[i].z) };
  }
  return { ...from, yaw: 0 };
}

/** The same hand on the wheel behind somebody who turns corners. True where the way bends just ahead */
function alongTheWay(bus: DrivableVehicle, line: readonly Spot[], delta: number): boolean {
  const p = bus.mesh.position;
  let n = 0;
  let near = Infinity;
  for (let i = 0; i < line.length; i++) {
    const d = (line[i].x - p.x) ** 2 + (line[i].z - p.z) ** 2;
    if (d < near) { near = d; n = i; }
  }
  const at = (k: number) => line[Math.min(line.length - 1, k)];
  const heading = (k: number) => Math.atan2(at(k + 2).x - at(k).x, at(k + 2).z - at(k).z);
  const apart = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
  const bends = n < line.length - 20 && Math.abs(apart(heading(n + 14), heading(n))) > 0.6;
  if (bends) bus.currentSpeed = Math.min(bus.currentSpeed, 10.5);
  const to = at(n + 5);
  const off = apart(Math.atan2(to.x - p.x, to.z - p.z), bus.mesh.rotation.y);
  if (Math.abs(off) < 1.9 && Math.abs(bus.currentSpeed) > 1.5) bus.mesh.rotation.y += off * Math.min(1, delta * (near > 30 ? 2.6 : bends ? 1.5 : 0.35));
  // Never more than a lane or so to the right of it, and hardly at all to the left: that side of the road is somebody else's
  const [q, h] = [at(n), heading(Math.min(n, line.length - 4))];
  const left = (p.x - q.x) * Math.cos(h) - (p.z - q.z) * Math.sin(h);
  const over = left > 0.35 ? left - 0.35 : left < -4 ? left + 4 : 0;
  if (Math.abs(over) < 14) {
    p.x -= Math.cos(h) * over * Math.min(1, delta * 7);
    p.z += Math.sin(h) * over * Math.min(1, delta * 7);
  }
  return bends;
}

const passed = new WeakMap<object, number>();

/** Has the bus just gone by somebody fast, without touching, close enough to read their phone? */
function squeezed(stage: Stage, bus: DrivableVehicle): boolean {
  const p = bus.mesh.position;
  if (bus.currentSpeed < 15) return false;
  const near: CarBody[] = [];
  stage.host.bodies(p.x, p.z, 4.5, near);
  for (const c of near) {
    if (!c.ref || Math.abs(c.z - p.z) > 1.6 || bus.currentSpeed - (c.speed ?? 0) < 4) continue;
    const between = Math.abs(c.x - p.x) - c.halfWidth - 0.95;
    if (between < 0.05 || between > 1.28 || stage.time - (passed.get(c.ref as object) ?? -99) < 12) continue;
    passed.set(c.ref as object, stage.time);
    return true;
  }
  return false;
}

/** A vehicle (traffic, or a breakdown) hard against the front of the bus? */
function nosed(stage: Stage, bus: DrivableVehicle): boolean {
  const p = bus.mesh.position;
  const [fx, fz] = [Math.sin(bus.mesh.rotation.y), Math.cos(bus.mesh.rotation.y)];
  const near: CarBody[] = [];
  stage.host.bodies(p.x + fx * 4, p.z + fz * 4, 7, near);
  return near.some((c) => {
    if (!c.ref && !c.parked) return false;
    const ahead = (c.x - p.x) * fx + (c.z - p.z) * fz;
    return ahead > 0.5 && ahead < c.halfLength + 4.6 && Math.abs((c.x - p.x) * fz - (c.z - p.z) * fx) < c.halfWidth + 1.7;
  });
}

interface Blockage { z: number; lanes: number[]; shout: string; line: string; told: boolean; done: boolean }

/** Two breakdowns on the road, each leaving one lane: seen from far off, called out, and to be threaded at speed */
function blockages(stage: Stage, from: number): Blockage[] {
  const put = (kind: string, paint: number, x: number, z: number, yaw: number, halfLength: number, halfWidth: number): void => {
    const group = buildKitCar(kind, paint, { light: true }).group;
    group.position.set(x, 0, z);
    group.rotation.y = yaw;
    group.name = 'story breakdown';
    stage.host.scene.add(group);
    const body: CarBody = { x, z, yaw, halfLength, halfWidth, parked: true, speed: 0 };
    const source = { cars: (cx: number, cz: number, r: number, out: CarBody[]) => { if (Math.hypot(cx - x, cz - z) < r + halfLength) out.push(body); } };
    Bodies.add(source);
    stage.after(() => {
      Bodies.remove(source);
      group.removeFromParent();
    });
  };
  const out: Blockage[] = [];
  const a = Math.max(-1500, from + 430);
  put('bus', 0xffffff, -7, a, 0.4, 5.6, 1.2);
  out.push({ z: a, lanes: [LANE - 0.1, -8], shout: '◀ KEEP LEFT!', line: 'BRT don spoil for front! LEFT! KEEP LEFT!', told: false, done: false });
  const b = -960;
  put('van', 0xf8fafc, -4.7, b, 0.75, 2.6, 1);
  put('hilux', 0x7f1d1d, -2.1, b + 5.5, -0.5, 2.6, 0.95);
  out.push({ z: b, lanes: [-1.8, LANE - 0.1], shout: 'KEEP RIGHT! ▶', line: 'Accident! They are fighting on top bumper! RIGHT! Pass RIGHT!', told: false, done: false });
  for (const jam of out) for (const lane of jam.lanes) stage.host.clearLane(lane, jam.z - 160, jam.z + 30);
  return out;
}

const pushed = new WeakMap<object, number>();

/** Whatever is square in front of the bus is shouldered out of its way: a danfo in a hurry does not queue */
function plough(stage: Stage, bus: DrivableVehicle): boolean {
  const p = bus.mesh.position;
  const speed = Math.max(0, bus.currentSpeed);
  const [fx, fz] = [Math.sin(bus.mesh.rotation.y), Math.cos(bus.mesh.rotation.y)];
  const near: CarBody[] = [];
  stage.host.bodies(p.x + fx * 4, p.z + fz * 4, 6, near);
  for (const c of near) {
    if (!c.shoved || !c.ref) continue;
    const ahead = (c.x - p.x) * fx + (c.z - p.z) * fz;
    const side = (c.x - p.x) * fz - (c.z - p.z) * fx;
    // Brought nearly to a stop it leans on everything round its nose until something gives
    const boxed = speed < 5;
    if (ahead < 1.5 || ahead > c.halfLength + (boxed ? 4.2 : 3.3) || Math.abs(side) > c.halfWidth + (boxed ? 1.5 : 0.95)) continue;
    if ((!boxed && speed < (c.speed ?? 0) - 1) || stage.time - (pushed.get(c.ref as object) ?? -9) < (boxed ? 0.8 : 1.4)) continue;
    pushed.set(c.ref as object, stage.time);
    // To whichever side it already is, away from the walls
    const to = c.x > -3 ? -1 : c.x < -7 ? 1 : Math.sign(side) || 1;
    const hard = Math.max(9, speed) * 0.55;
    c.shoved.shove(c.ref, { x: to * 6 * (bus.mesh.position.z < -135 ? 1 : 0.6), z: fz * hard, atX: p.x + fx * 2.6, atZ: p.z + fz * 2.6 });
    bus.currentSpeed = Math.max(speed * 0.86, 6);
    stage.host.sound.crash(0.4);
    stage.host.shake(0.45);
    return true;
  }
  return false;
}

/** Not this time: what happened, and straight back in */
function* stopped(stage: Stage, title: string, line: string): Beat<boolean> {
  stage.onKnock = null;
  stage.scene(false);
  stage.host.sound.crash(0.3);
  stage.ui.black(true);
  yield* stage.wait(0.6);
  yield* stage.card({ kicker: 'Not this time', title, lines: [line] }, ['Try again']);
  return false;
}

// =====================================================================================================
// 2. Nine keys
// =====================================================================================================

const nineKeys: Mission = {
  id: 'gate',
  title: 'This House Is Not For Sale',
  *run(stage, tally) {
    const { host, ui } = stage;
    host.hour(17.8);
    host.calm(0.3, true);
    const gate = host.door('villa-compound') ?? { x: -9, z: 30 };
    const g = (x: number, z: number): Spot => ({ x: gate.x + x, z: gate.z + z });
    ui.black(true);
    kofosBus(stage, LANE - 0.6, gate.z - 8, 0);
    // The painted warning every Lagos house has, on the wall by the gate
    const sign = notForSale();
    const wall = g(-2.18, -4.4);
    sign.position.set(wall.x + 0.05, 1.45, wall.z);
    host.scene.add(sign);
    stage.after(() => sign.removeFromParent());

    const place = <T extends Cast>(who: T, x: number, z: number, look: Spot, clip: 'idle' | 'talk' | 'listen' | 'text' = 'idle'): T => {
      stage.enter(who);
      const at = g(x, z);
      who.put(at.x, host.ground(at.x, at.z), at.z, Math.atan2(look.x - at.x, look.z - at.z), clip);
      return who;
    };
    const mid = g(-0.2, 1.2);
    const baba = place(new Star(LOOK.baba), -1.7, 1.9, mid, 'listen');
    const camera = phone();
    camera.position.set(0.09, 0.03, 0.02);
    camera.rotation.set(0.2, 1.4, 1.5);
    const blessing = place(new Star(LOOK.blessing), 0.5, -0.6, mid, 'text');
    blessing.carrying = camera;
    place(new Extra(EXTRA.tunde), -1.7, 0.4, mid, 'talk');
    place(new Star(LOOK.danladi), -0.9, 3.0, mid, 'talk');
    place(new Extra(EXTRA.amara), 0.2, 3.1, mid);
    place(new Extra(EXTRA.ini), 1.3, 3.5, mid);
    place(new Extra(EXTRA.pastor), -0.8, -0.6, mid, 'talk');
    const dupe = stage.enter(new Star(LOOK.dupe));

    stage.room = { ...mid, r: 3.4 };
    // Down from the bus: the player walks up to it all
    const down = g(2.5, -7);
    host.stand(down.x, down.z, 0);
    const by = g(1.6, -7.8);
    dupe.put(by.x, host.ground(by.x, by.z), by.z, 0, 'idle');
    yield* stage.until(host.drawing);
    yield* stage.wait(0.5);
    ui.black(false);
    stage.play();
    host.music(null);
    const ring = beacon(g(1.7, -0.6).x, g(1.7, -0.6).z, 1.1, host.ground(g(1.7, -0.6).x, g(1.7, -0.6).z));
    host.scene.add(ring);
    stage.after(() => ring.removeFromParent());
    stage.bark(V.dupe, 'This is the address. Why is there a crowd in front of your house?', true);
    while (far(host.player(), ring.position) > 1.7) {
      yield;
      ui.job('Your house: go to the gate', metres(far(host.player(), ring.position)));
    }
    ring.removeFromParent();

    stage.scene();
    const you = g(1.6, -0.3);
    host.stand(you.x, you.z, Math.atan2(mid.x - you.x, mid.z - you.z));
    const hers = g(2.7, 0.5);
    dupe.put(hers.x, host.ground(hers.x, hers.z), hers.z, Math.atan2(mid.x - hers.x, mid.z - hers.z), 'listen');
    const wide = (): void => stage.pan([gate.x + 4.4, 2.8, gate.z + 6], [gate.x + 3.8, 2.45, gate.z + 5.3], [gate.x - 0.6, 1.15, gate.z + 0.3], 7, 46);
    /** One of them, from the middle of the ring they stand in: nobody else is in the way there */
    const on = (x: number, z: number, fov = 36): void => {
      const [a, d] = [g(x, z), far(g(x, z), mid)];
      const at = (k: number): [number, number, number] => [a.x - ((a.x - mid.x) / d) * k, 1.62, a.z - ((a.z - mid.z) / d) * k];
      stage.pan(at(2.05), at(1.85), [a.x, 1.57, a.z], 6, fov);
    };
    wide();
    yield* stage.say(V.tunde, 'I paid in POUNDS. Do you people know what pounds is?');
    on(-0.9, 3.0);
    yield* stage.say(V.danladi, 'Pounds, naira, cowries, all is money. And the money has entered. This house is mine.');
    on(0.2, 3.1);
    yield* stage.say(V.amara, 'I am coming from a double shift. Somebody will open this gate today.');
    on(0.5, -0.6);
    blessing.doing('talk');
    yield* stage.say(V.blessing, 'Guys, if you are just joining the live: SEVEN people. One gate. The gist is giving.');
    on(-1.7, 1.9);
    baba.doing('talk');
    const asked = yield* stage.ask(V.baba, 'My child, you are carrying a big bag. Have you come to visit somebody?', ['🏠 "No sir. I live here now."', '👀 "Sir, who are all these people?"']);
    tally.flags.gate = asked === 0 ? 'proud' : 'careful';
    yield* stage.say(V.baba, asked === 0 ? 'You live here. Hm. Sit down first, my child. Somebody bring water.' : 'We are the landlords. All of us. One toilet.');
    baba.doing('listen');
    yield* stage.say(V.baba, 'I paid with my gratuity. Thirty-five years in the civil service.');

    // The owner of the bus
    const kofo = stage.enter(new Star(LOOK.kofo));
    const enters = g(6.8, 1.4);
    kofo.put(enters.x, host.ground(gate.x, enters.z), enters.z, Math.PI, 'walk');
    const stands = g(2.4, 1.9);
    kofo.walkTo(stands.x, stands.z, 1.45);
    kofo.doing('talk');
    stage.cut((_t, eye, look) => {
      const k = kofo.holder.position;
      eye.set(k.x - 2.3, 1.5, k.z - 2.9);
      look.set(k.x, 1.42, k.z);
      return 34;
    });
    host.sound.horn('danfo');
    yield* stage.say(V.kofo, 'WHO. DROVE. MY. BUS.');
    kofo.face(hers.x, hers.z);
    on(2.7, 0.5);
    dupe.doing('talk');
    yield* stage.say(V.dupe, 'Madam Kofo! Skido ran away. On the bridge. While it was moving.');
    on(2.4, 1.9);
    const truth = yield* stage.ask(V.kofo, 'So who brought my bus from Third Mainland? With its side mirror?', ['🙋🏾 "Me, ma. I am sorry about the scratch."', '😎 "Me, ma. You are welcome."']);
    tally.flags.kofo = truth === 0 ? 'humble' : 'bold';
    yield* stage.say(V.kofo, truth === 0 ? 'Sorry. A driver who says sorry. In Lagos. Let me sit down.' : 'You are welcome! Hear mouth! I like this one. I may still slap this one, but I like this one.');
    kofo.face(mid.x, mid.z);
    yield* stage.say(V.kofo, 'And you people. Why are you all standing in front of MY house?', 0.4);
    wide();
    host.sound.thud();
    yield* stage.wait(1.1);
    on(0.5, -0.6);
    yield* stage.say(V.blessing, 'EIGHT! Guys, we have EIGHT!');
    // And the last one
    on(1.6, -0.3);
    yield* stage.ask(V.dupe, 'JJC. Bring out your key.', ['🔑 Show them your key']);
    host.sound.good();
    ui.shout('🔑 KEY No. 9');
    wide();
    yield* stage.wait(0.7);
    yield* stage.say(V.tunde, 'No. No, no, no. Not another one.');
    on(0.5, -0.6);
    yield* stage.say(V.blessing, 'N-I-N-E.');
    stage.pan([wall.x + 5, 1.7, wall.z - 0.5], [wall.x + 3.2, 1.6, wall.z - 0.2], [wall.x, 1.5, wall.z], 4, 36);
    host.sound.thud();
    ui.title('NINE KEYS', 'One house');
    yield* stage.wait(2.4);
    ui.title(null);

    // The man himself
    wide();
    for (let i = 0; i < 2; i++) {
      host.sound.good();
      yield* stage.wait(0.5);
    }
    yield* stage.say(V.pastor, 'My phone is ringing.');
    yield* stage.say(V.amara, 'My phone is ringing too.');
    on(-1.7, 1.9);
    yield* stage.say(V.baba, 'It is the agent. It is Chief Sure-Deal. He is calling all of us.');
    wide();
    yield* stage.say(V.chief, 'My tenants! My family! I hear you have all met. Beautiful!');
    yield* stage.say(V.chief, 'You see, a house is like love. The more people you share it with, the more it grows.');
    const said = yield* stage.ask(V.chief, 'Any questions? Be quick, I am in the car.', ['😡 "Where is our money?"', '😏 "Chief, is there one more room?"']);
    tally.flags.chief = said === 0 ? 'fire' : 'clever';
    if (said === 0) {
      yield* stage.say(V.chief, 'The money is safe. I can see it from here. It is a jeep. HA!');
    } else {
      yield* stage.say(V.chief, 'Ah! A serious person. One room just opened. Eko Grand Hotel, this evening. Bring cash.');
      yield* stage.say(V.dupe, 'JJC! You asked the thief for his address and he GAVE you?');
    }
    // It goes by
    const drive = passingJeep(stage, gate);
    stage.cut((_t, eye, look) => {
      const j = drive.position;
      eye.set(gate.x + 3.1, 1.75, gate.z - 1.6);
      look.set(j.x, 1.2, j.z);
      return 48;
    });
    yield* stage.wait(1.4);
    yield* stage.say(V.dupe, 'THAT JEEP! That is the jeep from the bridge!');
    on(2.4, 1.9);
    kofo.doing('talk');
    yield* stage.say(V.kofo, 'JJC. My bus is there. You know how to drive it.');
    yield* stage.say(V.kofo, 'If you scratch it again, I will rent YOU out. FOLLOW HIM!');
    tally.stars.gate = 3;
    ui.black(true);
    yield* stage.wait(0.6);
    return true;
  },
};

function notForSale(): THREE.Mesh {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 420;
  const g = c.getContext('2d')!;
  // Over whatever was written there before
  g.fillStyle = '#cdb98f';
  g.fillRect(6, 8, 1012, 404);
  g.textAlign = 'center';
  // Painted by hand, a little of it worn off
  const line = (text: string, y: number, size: number) => {
    g.font = `900 ${size}px "Arial Narrow", "Outfit Variable", sans-serif`;
    g.save();
    g.translate(512, y);
    g.rotate(-0.012);
    g.fillStyle = 'rgba(159,18,18,.93)';
    g.fillText(text, 0, 0, 980);
    g.restore();
  };
  line('THIS HOUSE IS', 130, 132);
  line('NOT FOR SALE', 268, 142);
  line('BEWARE OF 419', 382, 92);
  g.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 260; i++) {
    g.fillStyle = `rgba(0,0,0,${0.2 + ((i * 37) % 50) / 100})`;
    g.fillRect((i * 389) % 1024, (i * 211) % 420, 2 + (i % 5), 1 + (i % 3));
  }
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(4.1, 1.68), new THREE.MeshStandardMaterial({ map, alphaTest: 0.35, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 }));
  m.name = 'not for sale';
  m.rotation.y = Math.PI / 2;
  return m;
}

/** Chief's jeep down Broad Street, past the gate */
function passingJeep(stage: Stage, gate: Spot): THREE.Object3D {
  const jeep = buildKitCar('gwagon', 0x08090b, { light: true }).group;
  jeep.position.set(-1.9, 0, gate.z - 42);
  stage.host.scene.add(jeep);
  stage.after(() => jeep.removeFromParent());
  stage.during((delta) => { jeep.position.z += 13 * delta; });
  return jeep;
}

// =====================================================================================================
// 3. Follow that jeep
// =====================================================================================================

const TAIL = {
  calm: [
    'Not too close. In Lagos, everybody looks at their mirror.',
    'Act normal. Shout a bus stop or something. OBALENDE! See? Normal.',
    'I am studying law, part time. By day I shout Obalende, by night I shout Objection.',
    'This one time, a passenger gave me exact change. I framed it.',
    'Chief has six phones. One for each lie.',
    'If he parks at a bank, we wait. If he parks at a church, we PRAY.',
    'My mother thinks I work in transportation. She is not wrong.',
    'If they ask, this is a charter. A very quiet charter.',
    'Skido used to follow his girlfriend like this. She now lives in Canada.',
    'What did you pay for that room? No, don\'t tell me. I will cry and I have work tomorrow.',
    'When I become a lawyer, that man is my first case. I will wear the wig TWICE.',
    'See this Island. Every building is somebody\'s sure deal.',
  ],
  close: ['Too close! He will SEE you!', 'Back! Back! You want to enter his boot?', 'JJC, that is a tail, not a trailer!'],
  mirror: ['He is checking his mirror! HANG BACK!', 'Mirror! MIRROR! Brake small!', 'He is looking! Do like you are waiting for passengers!'],
  far: ['We are losing him!', 'Press small! I can only see his exhaust!', 'He is going! He is GOING!'],
  horn: ['You HORNED? At the man we are FOLLOWING?', 'Remove your hand from that horn!'],
  stop: ['He is stopping! Hang back. HANG BACK.', 'Slow, slow. Pretend you are waiting for passengers.'],
};

const followThatJeep: Mission = {
  id: 'tail',
  title: 'Follow That Jeep',
  *run(stage, tally) {
    const { host, ui } = stage;
    host.hour(18.1);
    host.calm(0.14, true);
    ui.black(true);
    const again = tally.flags.tailTried === 'yes';
    const start: Spot = { x: LANE, z: 58 };
    const door = host.door('roadside-eko-grand-hotel') ?? { x: 500, z: 650 };
    const end: Spot = { x: door.x - 6, z: door.z - 5 };
    const whole = host.way(start, end) ?? [start, { x: LANE, z: 640 }, end];
    // Seen or lost, it goes on from a little before where that was
    const done = Math.max(0, Number(tally.flags.tailFrom ?? 0));
    const way = after(whole, done);
    const line = finelyLaid([{ x: LANE, z: 20 }, ...whole]);
    let told = false;
    const behind = done > 30 ? after(whole, done - 30) : [{ x: LANE, z: 26 }, { x: LANE, z: 30 }];
    const bus = kofosBus(stage, behind[0].x, behind[0].z, Math.atan2(behind[1].x - behind[0].x, behind[1].z - behind[0].z));
    host.board(bus);
    const dupe = atTheDoor(stage, bus);
    const jeep = buildKitCar('gwagon', 0x08090b, { light: true }).group;
    jeep.name = "chief's jeep";
    const mark = overhead();
    mark.position.y = 3.1;
    mark.visible = false;
    jeep.add(mark);
    host.scene.add(jeep);
    stage.after(() => jeep.removeFromParent());
    const body: CarBody = { x: 0, z: 0, yaw: 0, halfWidth: 1, halfLength: 2.5 };
    // (its own driver must not see it as something in the way)
    const others = (x: number, z: number, r: number, out: CarBody[]) => {
      host.bodies(x, z, r, out);
      const own = out.indexOf(body);
      if (own >= 0) out.splice(own, 1);
    };
    const wheel = new RescueDriver(way, host.roads, others, 6, 6);
    const source = { cars: (x: number, z: number, r: number, out: CarBody[]) => { if (far(body, { x, z }) < r + 4) out.push(body); } };
    const settle = () => {
      jeep.position.set(wheel.x, 0, wheel.z);
      jeep.rotation.y = wheel.yaw;
      Object.assign(body, { x: wheel.x, z: wheel.z, yaw: wheel.yaw, speed: wheel.speed });
    };
    settle();
    Bodies.add(source);
    stage.after(() => Bodies.remove(source));

    yield* stage.until(host.drawing);
    yield* stage.wait(0.5);
    if (!again) {
      stage.scene();
      stage.cut((_t, eye, look) => {
        eye.set(jeep.position.x - 4.2, 1.2, jeep.position.z + 7);
        look.set(jeep.position.x, 1.1, jeep.position.z);
        return 38;
      });
      ui.black(false);
      yield* stage.say(V.driver, 'Chief, the people at the gate were nine o.');
      yield* stage.say(V.chief, 'Nine is a good number. Ten is better. Drive.');
    }
    ui.black(false);
    tally.flags.tailTried = 'yes';
    stage.play();
    host.music('lekki-tollgate');
    mark.visible = true;
    ui.shout('FOLLOW HIM!');
    stage.bark(V.dupe, 'There he is! Follow him, but let him not know.', true);

    const began = stage.time;
    let mirror = 9;
    let looking = 0;
    let suspicion = 0;
    let worst = 0;
    let lost = 0;
    let quietFor = 3;
    let was: Spot = { x: bus.mesh.position.x, z: bus.mesh.position.z };
    let still = 0;
    // Twice on the way he pulls up, for no reason he would give you
    const total = done + wheel.total;
    const pauses = [0.3, 0.66].map((k) => total * k - done).filter((at) => at > 30 && done === 0);
    const fail = (title: string, line: string) => {
      tally.flags.tailFrom = String(Math.max(0, Math.round(done + wheel.gone - 60)));
      return stopped(stage, title, line);
    };
    let waiting = 0;
    stage.onHorn = () => {
      if (far(bus.mesh.position, wheel) < 45) {
        suspicion += 0.3;
        ui.jolt();
        stage.bark(V.dupe, TAIL.horn, true);
      }
    };
    // Knocks turn his head: one at a time, however long the scraping goes on (nudging out of a jam is only Lagos)
    let felt = -9;
    stage.onKnock = (blow) => {
      if (stage.time - felt < 3) return;
      felt = stage.time;
      if (far(bus.mesh.position, wheel) < 40) suspicion += 0.05 + blow * 0.3;
      ui.jolt();
    };
    while (!wheel.arrived) {
      yield;
      const gap = far(bus.mesh.position, wheel);
      const bend = alongTheWay(bus, line, stage.delta);
      if (bend && !told) {
        told = true;
        stage.bark(V.dupe, 'Left! He is turning LEFT! Follow am!', true);
      }
      plough(stage, bus);
      // Wedged for good, with him getting away: set straight on the road again
      if (far(bus.mesh.position, was) > 4) {
        was = { x: bus.mesh.position.x, z: bus.mesh.position.z };
        still = 0;
      } else still += stage.delta;
      if (gap > 28 && still > 5.5) {
        still = 0;
        ui.black(true);
        yield* stage.wait(0.5);
        const spot = clearSpot(host, line, bus.mesh.position);
        bus.mesh.position.set(spot.x, 0, spot.z);
        bus.mesh.rotation.y = spot.yaw;
        bus.currentSpeed = 0;
        ui.black(false);
        stage.bark(V.dupe, 'Reverse, reverse... cut am... straighten... ehen! GO!', true);
      }
      if (waiting > 0) waiting -= stage.delta;
      else if (pauses.length && wheel.gone > pauses[0] && looking <= 0) {
        pauses.shift();
        waiting = 5;
        mirror = Math.max(mirror, 10);
        stage.bark(V.dupe, TAIL.stop, true);
      }
      // Far behind, there is always a chance to come back to him: he is in Lagos traffic too
      const top = waiting > 0 ? 0 : gap > 122 ? 4.5 : gap > 85 ? 8 : gap > 55 ? 11.5 : 15;
      wheel.drive(stage.delta, top);
      settle();
      // Now and then he looks in his mirror: that is the time to be a long way back
      if (looking > 0) looking -= stage.delta;
      else if ((mirror -= stage.delta) < 0 && waiting <= 0) {
        mirror = 13 + Math.random() * 6;
        looking = 4.2;
        ui.shout('HE IS LOOKING! HANG BACK!', '#ef4444');
        stage.bark(V.dupe, TAIL.mirror, true);
      }
      // (a moment for everybody to move off first; and time to brake once he looks. A bus standing still is only a bus)
      const seen = looking > 0 && looking < 3 && gap < 30 && Math.abs(bus.currentSpeed) > 3 ? 0.3 : 0;
      const grew = stage.time - began < 4 ? 0 : seen || (gap < 9 ? 0.4 : gap < 16 && still < 1 ? 0.15 : -0.08);
      suspicion = THREE.MathUtils.clamp(suspicion + stage.delta * grew, 0, 1);
      worst = Math.max(worst, suspicion);
      lost = gap > 135 ? lost + stage.delta : 0;
      ui.job('Follow Chief: not too close', metres(gap));
      ui.meter('He has noticed', suspicion, suspicion < 0.45 ? '#22c55e' : suspicion < 0.75 ? '#f59e0b' : '#ef4444');
      if (suspicion >= 1) return yield* fail('He saw you', '"Driver, that yellow bus has been behind us since Broad Street." Leave a few cars between you.');
      if (lost > 7) return yield* fail('You lost him', 'Lagos swallowed him. Stay close enough to see his tail lights.');
      quietFor -= stage.delta;
      if (gap < 13) stage.bark(V.dupe, TAIL.close);
      else if (gap > 95) stage.bark(V.dupe, TAIL.far);
      else if (quietFor <= 0 && stage.quiet) {
        quietFor = 5.5;
        stage.bark(V.dupe, TAIL.calm);
      }
    }
    stage.onHorn = stage.onKnock = null;
    mark.visible = false;

    // What he does with a house that is sold nine times
    stage.scene();
    ui.black(true);
    host.calm(0.2);
    yield* stage.wait(0.6);
    bus.currentSpeed = 0;
    const p = (x: number, z: number): Spot => ({ x: door.x + x, z: door.z + z });
    const [cx, cz] = [p(-1.2, -1.4), p(0.9, -1.4)];
    jeep.position.set(door.x - 5.4, host.ground(door.x - 5.4, door.z + 0.8), door.z + 0.8);
    jeep.rotation.y = Math.PI / 2;
    body.x = 1e6;
    bus.mesh.position.set(door.x - 30, 0, door.z - 9.5);
    bus.mesh.rotation.y = Math.PI / 2;
    const chief = stage.enter(new Star(LOOK.chief));
    chief.put(cx.x, host.ground(cx.x, cx.z), cx.z, Math.PI / 2, 'talk');
    const him = stage.enter(new Extra(EXTRA.him));
    him.put(cz.x, host.ground(cz.x, cz.z), cz.z, -Math.PI / 2, 'listen');
    const her = stage.enter(new Extra(EXTRA.her));
    her.put(cz.x + 0.35, host.ground(cz.x, cz.z), cz.z + 0.8, -Math.PI / 2 - 0.3, 'talk');
    stage.room = { x: door.x, z: door.z - 2.5, r: 4 };
    const two = (): void => stage.pan([door.x + 0.2, 1.75, door.z - 7.6], [door.x - 0.1, 1.65, door.z - 6.2], [door.x - 0.1, 1.3, door.z - 1.3], 9, 32);
    two();
    yield* stage.wait(0.5);
    ui.black(false);
    host.music(null);
    ui.place('Eko Grand Hotel', 'Victoria Island, 6:10 PM');
    yield* stage.say(V.chief, 'My children, congratulations. The house on Broad Street is yours. Only yours.');
    ui.place(null);
    chief.doing('interact');
    yield* stage.say(V.dupe, 'He is selling it AGAIN. That is key number TEN!');
    // The proof (this one is the player's to do)
    stage.skipping = false;
    ui.shout('SNAP HIM!');
    stage.snapped = false;
    ui.snap(true);
    stage.cut((t, eye, look) => {
      eye.set(door.x - 0.4 + Math.sin(t * 1.7) * 0.12, 1.62 + Math.sin(t * 2.3) * 0.05, door.z - 5.4);
      look.set(door.x - 0.1 + Math.sin(t * 1.1) * 0.1, 1.38, door.z - 1.3);
      return 30;
    });
    const late = stage.time + 9;
    yield* stage.until(() => stage.snapped || stage.time > late);
    ui.snap(false);
    tally.photo = host.picture();
    ui.flash();
    host.sound.door(false);
    yield* stage.wait(0.7);
    chief.face(door.x - 0.4, door.z - 8);
    chief.doing('listen');
    stage.pan([cx.x - 0.2, 1.7, cx.z - 2.3], [cx.x - 0.1, 1.68, cx.z - 1.6], [cx.x, 1.58, cx.z], 4, 30);
    yield* stage.say(V.chief, 'Who is that? Is that... a danfo?', 0.3);
    yield* stage.say(V.driver, 'Chief. That is THE danfo. The one with your bag.');
    chief.doing('talk');
    host.sound.thud();
    yield* stage.say(V.chief, 'My BAG? Then why are you standing here? BRING THAT BUS!');
    stage.ride(bus.mesh, [-3.9, 1.8, 3.9], [-0.9, 1.4, 0.5], 32, [0.1, 0, -0.1]);
    dupe.doing('text');
    yield* stage.say(V.dupe, 'JJC... Skido left a bag under the seat. I opened it.');
    yield* stage.say(V.dupe, 'It is the real paper for the house. The original. And the name on it is not Chief\'s.');
    yield* stage.say(V.you, 'Whose name is it?');
    dupe.doing('listen');
    yield* stage.say(V.dupe, 'Drive first. I will tell you when my heart comes back.', 0.4);
    ui.black(true);
    ui.title('TO BE CONTINUED', 'Chapter 2: The Name on the Paper');
    host.sound.thud();
    yield* stage.wait(3);
    ui.title(null);
    const stars = worst < 0.45 ? 3 : worst < 0.8 ? 2 : 1;
    tally.stars.tail = Math.max(stars, tally.stars.tail ?? 0);
    tally.flags.seen = worst.toFixed(2);
    tally.save();
    if (!tally.again) host.pay(25_000, 'Nine Keys: what nine people put together for petrol');
    host.sound.good();
    yield* stage.card({
      kicker: 'Mission 3 of 3', title: 'Follow That Jeep', stars,
      lines: [stars === 3 ? 'He looked in his mirror and saw only Lagos. You are frightening.' : stars === 2 ? 'He looked back twice and blamed the traffic.' : 'He looked straight at you and decided he was tired. Take the luck.', 'The nine of you have a picture of Chief selling your house to number ten.'],
      pay: tally.again ? undefined : '+₦25,000, contributed by nine angry landlords',
    }, ['See your key card']);
    return true;
  },
};

/** What kind of JJC they turned out to be: the joke on the card they send to their friends */
export function kindOf(t: Tally): { kind: string; verdict: string } {
  const nerves = Number(t.flags.nerves ?? 50);
  const seen = Number(t.flags.seen ?? 0.5);
  const bridge = Number(t.flags.bridge ?? 100);
  if (nerves >= 85 && seen < 0.45) return { kind: 'Undercover Odogwu', verdict: 'Nobody saw. Nobody spilled soup. Are you even new here?' };
  if (nerves < 35 && bridge < 85) return { kind: 'Certified Danfo Menace', verdict: 'I entered with soup. I came down with a testimony.' };
  if (nerves < 35) return { kind: 'Learner With Confidence', verdict: 'Slow, but still managed to hit everything.' };
  if (t.flags.chief === 'clever') return { kind: 'Mumu Button Not Found', verdict: 'You asked a thief for his address and he gave you.' };
  if (t.flags.kofo === 'bold') return { kind: 'Mouth Like Generator', verdict: 'Madam Kofo may still slap this one, but she likes this one.' };
  if (nerves >= 70) return { kind: 'Soft Landing Specialist', verdict: 'My soup did not pour! God will give you your own bus!' };
  if (seen > 0.75) return { kind: 'Loudest Spy in Lagos', verdict: 'That is a tail, not a trailer!' };
  return { kind: 'JJC With Potential', verdict: 'One week in Lagos and this one will be selling us sand.' };
}

export const CHAPTER1: Mission[] = [holdTheWheel, nineKeys, followThatJeep];
