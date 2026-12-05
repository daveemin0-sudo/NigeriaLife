import * as THREE from 'three';
import { Activity, type ActivityEvent } from './Activity';
import { HumanMeshBuilder, type HumanConfig } from '../graphics/HumanMeshBuilder';
import { InteriorManager } from '../interiors/InteriorManager';
import { PlaceActions, type PlaceHost } from '../destinations/PlaceActions';
import type { PlaceInterior } from '../interiors/places/PlaceInterior';

/**
 * Falling ill in Lagos: malaria and typhoid, caught the way people catch them. Malaria comes with
 * the night's mosquitoes (more in the rain, more when run down and unwashed); typhoid with food
 * eaten out while unwashed. Ill, the player tires fast, their health slips, and work done ill is
 * docked. Three ways back: the pharmacist (drugs, well after a night's sleep), the doctor at the
 * teaching hospital (tested and treated there and then, dearer), or resting it off at home, which
 * mends a mild malaria in two good sleeps and never mends typhoid.
 */

export type Illness = 'malaria' | 'typhoid';

export const ILLNESS = {
  malaria: { name: 'Malaria', icon: '🦟', signs: 'Fever, chills and a headache that will not go.', drugs: 6_500, drugName: 'an ACT course (artemether-lumefantrine)' },
  typhoid: { name: 'Typhoid', icon: '🤢', signs: 'A high fever, stomach pains and no strength.', drugs: 9_000, drugName: 'a course of antibiotics' },
} as const;

export const DOCTOR_FEE = 25_000;

interface Save {
  ill: Illness | null;
  /** 1 mild, 2 bad */
  severity: number;
  /** Drugs bought: well after the next good sleep */
  treated: boolean;
  /** Good sleeps since falling ill, for resting it off */
  rested: number;
  /** The game day the night's mosquitoes were last reckoned */
  nightChecked: string;
  /** Times fallen ill and recovered */
  recovered: number;
}

export interface SickHooks {
  today(): string;
  hour(): number;
  raining(): boolean;
  stats(): { health: number; energy: number; hygiene: number };
  /** Out of the house (eating out, not at home) */
  awayFromHome(): boolean;
  /** The player sleeping (indoors) */
  asleep(): boolean;
  drain(need: 'energy' | 'health', by: number): void;
  restore(need: 'energy' | 'health', by: number): void;
  /** Pays a medical bill; false if they cannot */
  charge(amount: number, why: string): boolean;
  tell(text: string, tone?: 'info' | 'warning' | 'success'): void;
  ask(q: { who: string; role: string; avatar: string; text: string; choices: Array<{ label: string; note?: string; pick: () => void }> }): void;
  /** A random number in [0, 1) (the tests fix it) */
  roll(): number;
}

const carer = (gender: 'male' | 'female', outfit: HumanConfig['outfit'], outfitColor: number, hairstyle: HumanConfig['hairstyle']): HumanConfig => ({ gender, username: '', outfit, outfitColor, hairstyle, lod: 'street' });

/** Where they can be treated, and by whom */
export const CARE = {
  pharmacy: { place: 'awolowo-pharmacy', who: 'Pharmacist Ngozi', role: 'Awolowo Way Pharmacy', avatar: '👩🏾‍⚕️', look: carer('female', 'doctor_coat', 0xf8fafc, 'ponytail') },
  doctor: { place: 'lasuth', who: 'Dr Adeyemi', role: 'Doctor, LASUTH', avatar: '👨🏾‍⚕️', look: carer('male', 'doctor_coat', 0xf8fafc, 'short_crop') },
} as const;

const waitSpot = (room: PlaceInterior) => {
  const r = (room.spec as { room?: { width: number; length: number } }).room ?? { width: 10, length: 10 };
  return { x: -r.width / 2 + 2.4, z: r.length / 2 - 3.2 };
};

export class Sickness {
  private static instance: Sickness | null = null;
  public hooks: SickHooks | null = null;
  /** Falls ill by itself (off under the browser tests unless a suite turns it on) */
  public catching = true;
  private save: Save;
  private readonly listeners: Array<() => void> = [];
  private placed: { group: THREE.Group; room: PlaceInterior; id: string } | null = null;
  private lastSign = 0;

  public static get(): Sickness {
    if (!Sickness.instance) Sickness.instance = new Sickness();
    return Sickness.instance;
  }

  private constructor() {
    this.save = this.load();
    Activity.get().on((e) => this.hear(e));
    window.setInterval(() => this.tick(), 10_000);
  }

  private key(): string {
    return `nl_sickness_v1:${Activity.player()}`;
  }

  private load(): Save {
    const blank: Save = { ill: null, severity: 0, treated: false, rested: 0, nightChecked: '', recovered: 0 };
    try { return { ...blank, ...JSON.parse(localStorage.getItem(this.key()) ?? '{}') }; } catch { return blank; }
  }

  private changed(): void {
    try { localStorage.setItem(this.key(), JSON.stringify(this.save)); } catch { /* blocked */ }
    for (const l of this.listeners) l();
  }

  public subscribe(listener: () => void): () => void {
    this.listeners.push(listener);
    return () => { const i = this.listeners.indexOf(listener); if (i >= 0) this.listeners.splice(i, 1); };
  }

  public get ill(): Illness | null { return this.save.ill; }
  public get severity(): number { return this.save.severity; }
  public get treated(): boolean { return this.save.treated; }
  public get rested(): number { return this.save.rested; }

  /** Said when work is done ill: the pay is docked for it */
  public get workNote(): string | null {
    return this.save.ill ? `You worked sick with ${ILLNESS[this.save.ill].name.toLowerCase()}` : null;
  }

  /** How likely tonight's mosquitoes are to give malaria, from how the player is */
  public malariaChance(): number {
    const h = this.hooks;
    if (!h) return 0;
    const s = h.stats();
    let p = 0.04;
    if (h.raining()) p += 0.06;
    if (s.hygiene < 30) p += 0.04;
    if (s.health < 50) p += 0.04;
    return p;
  }

  /** Falls ill (also how the tests start it) */
  public fallIll(what: Illness, severity = 1): void {
    if (this.save.ill) return;
    this.save = { ...this.save, ill: what, severity, treated: false, rested: 0 };
    this.changed();
    const i = ILLNESS[what];
    this.hooks?.tell(`${i.icon} You have ${i.name.toLowerCase()}. ${i.signs} See the Health app.`, 'warning');
  }

  private recover(how: string): void {
    const was = this.save.ill;
    if (!was) return;
    this.save = { ...this.save, ill: null, severity: 0, treated: false, rested: 0, recovered: this.save.recovered + 1 };
    this.clearCarer();
    this.changed();
    this.hooks?.restore('health', 15);
    this.hooks?.tell(`💪🏾 The ${ILLNESS[was].name.toLowerCase()} is gone (${how}). You feel like yourself again.`, 'success');
  }

  private hear(e: ActivityEvent): void {
    const h = this.hooks;
    if (!h) return;
    if (e.kind === 'need' && e.need === 'hunger' && e.delta >= 10 && this.catching && !this.save.ill) {
      // Food eaten out, unwashed
      if (h.awayFromHome() && h.stats().hygiene < 30 && h.roll() < 0.12) this.fallIll('typhoid', 1);
    } else if (e.kind === 'need' && e.need === 'energy' && e.delta >= 30 && this.save.ill && h.asleep()) {
      this.slept();
    } else if (e.kind === 'visited' && this.save.ill) {
      for (const c of Object.values(CARE)) {
        if (!e.place.endsWith(`_${c.place}`)) continue;
        const room = InteriorManager.getInstance().places.find((p) => p.spec.key === c.place);
        if (room) this.putCarer(room, c === CARE.doctor ? 'doctor' : 'pharmacy');
      }
    }
  }

  /** A good night's sleep while ill: the drugs finish their work, or rest mends a mild malaria */
  public slept(): void {
    if (!this.save.ill) return;
    if (this.save.treated) return this.recover('the drugs did their work overnight');
    this.save.rested += 1;
    if (this.save.ill === 'malaria' && this.save.severity <= 1 && this.save.rested >= 2) return this.recover('rested it off');
    if (this.save.ill === 'typhoid' && this.save.rested >= 2 && this.save.severity < 2) {
      this.save.severity = 2;
      this.hooks?.tell('🤢 The typhoid is getting worse. Rest will not mend it: see the pharmacist or a doctor.', 'warning');
    }
    this.changed();
  }

  private tick(): void {
    const h = this.hooks;
    if (!h) return;
    // The night's mosquitoes, once a day at dusk
    const day = h.today();
    if (this.catching && !this.save.ill && h.hour() >= 19 && this.save.nightChecked !== day) {
      this.save.nightChecked = day;
      this.changed();
      if (h.roll() < this.malariaChance()) this.fallIll('malaria', h.raining() ? 2 : 1);
    }
    if (!this.save.ill) return;
    // Ill: tired fast, and the health slips (slower once treated)
    const bad = this.save.severity >= 2 ? 2 : 1;
    h.drain('energy', 1.2 * bad);
    if (!this.save.treated) h.drain('health', 0.6 * bad);
    if (performance.now() - this.lastSign > 120_000) {
      this.lastSign = performance.now();
      h.tell(`${ILLNESS[this.save.ill].icon} ${this.save.ill === 'malaria' ? 'You are shivering. The malaria is still in you.' : 'Your stomach turns. The typhoid is still in you.'}`, 'info');
    }
  }

  private putCarer(room: PlaceInterior, kind: 'pharmacy' | 'doctor'): void {
    this.clearCarer();
    const c = CARE[kind];
    const spot = waitSpot(room);
    const rig = HumanMeshBuilder.createHuman(c.look);
    rig.nameTag.visible = false;
    const group = new THREE.Group();
    group.add(rig.group);
    group.position.set(spot.x, 0, spot.z);
    group.name = 'sick carer';
    room.group.add(group);
    const id = `sick_carer_${c.place}`;
    const stand = room.at(spot.x, spot.z + 1.3);
    room.interactiveList.push({ mesh: group, id, name: c.who, category: c.role, description: kind === 'doctor' ? 'Sees the sick' : 'Medicines for what ails you', interactionPoint: stand });
    PlaceActions.register(id, {
      label: () => (kind === 'doctor' ? `🩺 See ${c.who}` : `💊 Tell ${c.who} you are ill`),
      run: (host: PlaceHost) => {
        host.director.perform({
          id: kind === 'doctor' ? 'see the doctor' : 'see the pharmacist', actor: host.actor, point: stand, target: room.at(spot.x, spot.z),
          animation: { arms: 'talk' }, seconds: 1.4, effectAt: 1, ifStuck: 'snap',
          effect: () => (kind === 'doctor' ? this.doctor() : this.pharmacist()),
        });
      },
    });
    this.placed = { group, room, id };
  }

  private clearCarer(): void {
    if (!this.placed) return;
    const { group, room, id } = this.placed;
    group.removeFromParent();
    const i = room.interactiveList.findIndex((o) => o.id === id);
    if (i >= 0) room.interactiveList.splice(i, 1);
    this.placed = null;
  }

  /** At the pharmacy: what is wrong, and the drugs for it */
  public pharmacist(): void {
    const ill = this.save.ill;
    const h = this.hooks;
    if (!ill || !h) return;
    const i = ILLNESS[ill];
    const c = CARE.pharmacy;
    if (this.save.treated) {
      h.ask({ who: c.who, role: c.role, avatar: c.avatar, text: 'You have your drugs already. Take them as I told you, drink water, and sleep. You will feel better in the morning.', choices: [{ label: '🙏🏾 Thank you', pick: () => undefined }] });
      return;
    }
    h.ask({
      who: c.who, role: c.role, avatar: c.avatar,
      text: `${i.signs.split('.')[0]}? That sounds like ${i.name.toLowerCase()}. I can give you ${i.drugName}. Take it, eat, drink plenty of water and sleep. ${ill === 'typhoid' && this.save.severity >= 2 ? 'But this one is bad. If you are not better tomorrow, go to LASUTH.' : 'By the morning you should be fine.'}`,
      choices: [
        {
          label: `💊 Buy the drugs`, note: `₦${i.drugs.toLocaleString('en-NG')}`,
          pick: () => {
            if (!h.charge(i.drugs, `Pharmacy: ${i.drugName}`)) return h.tell('You do not have enough money for the drugs.', 'warning');
            this.save.treated = true;
            this.changed();
            h.restore('health', 5);
            h.tell(`💊 Drugs bought. Sleep tonight and the ${i.name.toLowerCase()} will be gone.`, 'success');
          },
        },
        { label: '🚶🏾 Not now', pick: () => undefined },
      ],
    });
  }

  /** At the hospital: tested, treated, and well at once */
  public doctor(): void {
    const ill = this.save.ill;
    const h = this.hooks;
    if (!ill || !h) return;
    const i = ILLNESS[ill];
    const c = CARE.doctor;
    h.ask({
      who: c.who, role: c.role, avatar: c.avatar,
      text: `Let us run a test. … Yes, it is ${i.name.toLowerCase()}${this.save.severity >= 2 ? ', and it is serious' : ''}. I will treat you now: a drip and an injection, and you will walk out of here strong.`,
      choices: [
        {
          label: '🏥 Be treated now', note: `₦${DOCTOR_FEE.toLocaleString('en-NG')}`,
          pick: () => {
            if (!h.charge(DOCTOR_FEE, `LASUTH: treated for ${i.name.toLowerCase()}`)) return h.tell('You do not have enough money for the treatment.', 'warning');
            h.restore('health', 25);
            h.restore('energy', 20);
            this.recover('treated at LASUTH');
          },
        },
        { label: '🚶🏾 Not now', pick: () => undefined },
      ],
    });
  }
}
