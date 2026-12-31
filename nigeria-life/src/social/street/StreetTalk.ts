import * as THREE from 'three';
import type { CityPopulation, Passer } from '../../world/population/CityPopulation';
import type { InteractionTarget, InteractiveObject } from '../../world/World';
import { MessageService } from '../../phone/services/MessageService';
import { profileKey } from '../../backend/Profile';
import { folkOf, type Folk } from './StreetFolk';
import { Voice, sayable, type Setting, type Topic } from './StreetLines';
import { TalkBubble } from './TalkBubble';

/**
 * Talking to the people walking past. Greet someone with the action button, tap them, or stop in front of them:
 * they stop, turn to the player and answer in their own way, and the player picks what to say from two or three
 * short buttons. Nothing covers the street: the words are over their head. Walking away ends it, and so does
 * the other person when they have somewhere to be, or do not want to talk.
 */
export interface StreetTalkHost {
  crowd: CityPopulation;
  camera: THREE.PerspectiveCamera;
  /** On foot in Lagos's streets with nothing open over them and nothing being done */
  free: () => boolean;
  /** Doing something with someone or something already (a handshake, a card on the screen): nobody new stops */
  taken: () => boolean;
  player: () => { x: number; y: number; z: number; yaw: number; moving: boolean };
  /** Turns the player to them, and the view with it */
  face: (x: number, z: number, begin: boolean) => void;
  walkTo: (x: number, z: number, then: () => void) => void;
  closer: (on: boolean) => void;
  greetWith: (x: number, z: number) => void;
  notice: (owner: number, seconds: number) => void;
  /** The player's hand goes out to their animal */
  pat: (owner: number) => void;
  say: (text: string, woman: boolean, id: number) => void;
  hush: () => void;
  /** Good company: what it does for the player */
  company: (by: number) => void;
  raining: () => boolean;
  places: () => readonly InteractiveObject[];
  /** They gave their number: a first message from them */
  number: (id: string, text: string) => void;
}

interface Met {
  /** Times met, when last, their name once told, whether they swapped numbers, or said no to that */
  n: number;
  at: number;
  name?: string;
  num?: 1;
  no?: 1;
  /** Speaks English rather than pidgin (for what they write back) */
  en?: 1;
}
interface Going {
  folk: Folk;
  voice: Voice;
  asked: Set<Topic>;
  answers: number;
  warmth: number;
  /** Seconds until the choices show, and since anything was said */
  wait: number;
  quiet: number;
  /** Over once their last words have been read */
  ending: number;
  cat: boolean;
  hasPet: boolean;
  place: { name: string; x: number; z: number } | null;
  /** They were called from further off, and the player is walking up to them */
  coming: boolean;
  met: Met;
  gone: number;
  /** Said no to swapping numbers; asked how the player is; was held up by the player standing there */
  refused: boolean;
  askedHow: boolean;
  held: boolean;
}

const KEY = profileKey('nigerialife.streetMet.v1');
const KEPT = 80;
/** How near for the button, for being in someone's way, how far a call reaches, and how far ends it */
const NEAR = 2.5, WAY = 1.9, CALL = 9, LEAVE = 4.2;
const readTime = (text: string): number => Math.min(6, 1.3 + text.length * 0.052);

/** What those who speak English on the street write back */
const WRITES = ['Hey! Good to hear from you. How’s your day?', 'Hi! I’m at work now, I’ll write later.', 'Haha, I remember you! See you around the Island.', 'Hello! If you’re around this weekend, say hi.'];

const PLACES: ReadonlyArray<[RegExp, string]> = [
  [/^(lagos-bank)$|(^| )bank$/i, 'bank'], [/hospital/i, 'hospital'], [/pharmacy/i, 'pharmacy'], [/^supermarket$|supermarket/i, 'supermarket'],
  [/^mama-put$|buka/i, 'buka'], [/^barber|barber/i, 'barber'], [/^police-station$/i, 'police station'], [/filling station|^fuel-station$/i, 'filling station'],
  [/^hotel$/i, 'hotel'], [/^mosque$/i, 'mosque'], [/^church$/i, 'church'], [/market$/i, 'market'], [/^gym$/i, 'gym'],
];

export class StreetTalk {
  private readonly host: StreetTalkHost;
  private readonly bubble: TalkBubble;
  private going: Going | null = null;
  private readonly met: Map<string, Met>;
  /** Who the action button would greet */
  private near: { id: number; woman: boolean; at: THREE.Vector3; d: number } | null = null;
  private look = 0;
  private stood = 0;
  /** Seconds before anyone else speaks to the player for standing in their way, and how many were not answered */
  private rest = 4;
  private ignored = 0;
  private lastFolk = -1;
  private hurried = 0;
  /** Someone who called back in passing, without stopping */
  private passing: { id: number; left: number } | null = null;
  private readonly at = new THREE.Vector3();

  constructor(host: StreetTalkHost) {
    this.host = host;
    this.bubble = new TalkBubble((topic) => this.choose(topic as Topic));
    this.met = read();
    MessageService.addContacts(() => [...this.met].filter(([, m]) => m.num).map(([id, m]) => ({ id: `street-${id}`, name: m.name ?? 'A friend', note: 'Met on the street', standing: 'acquaintance' as const })));
    MessageService.addReplies((id) => {
      const m = id.startsWith('street-') ? this.met.get(id.slice(7)) : undefined;
      return m?.en ? WRITES[Math.floor(Math.random() * WRITES.length)] : null;
    });
  }

  public get talking(): boolean {
    return !!this.going;
  }

  /** Where they are standing: others walk round them */
  public talkingAt(): { x: number; z: number } | null {
    return this.going && this.host.crowd.whereIs(this.going.folk.id);
  }

  /** Who is being talked to (for the tests) */
  public get with(): { id: number; name: string; mood: string; open: boolean; student: boolean; said: string; choices: string[] } | null {
    const g = this.going;
    return g && { id: g.folk.id, name: g.folk.name, mood: g.folk.mood, open: g.folk.open, student: g.folk.student, said: this.bubble.text, choices: this.bubble.choices };
  }

  /** What the action button offers when nothing else has it: a word with whoever is beside the player */
  public target(): InteractionTarget | null {
    const n = this.near;
    if (!n || this.going) return null;
    return {
      id: `street-${n.id}`, name: 'Someone passing', category: 'Street', label: n.woman ? 'Greet her' : 'Greet him', action: 'talk',
      distance: n.d, interactionPoint: n.at, interactiveObject: undefined as unknown as InteractiveObject, type: 'npc', run: () => this.greet(n.id),
    };
  }

  /** Someone in the street was tapped: the one whose body is under the finger, if it is near enough to call to them */
  public tapped(px: number, py: number): boolean {
    if (!this.host.free() || this.host.taken()) return false;
    const p = this.host.player();
    let best: Passer | null = null, room = Infinity;
    for (const q of this.host.crowd.passers(p.x, p.z, CALL)) {
      const who = this.host.crowd.whereIs(q.id);
      if (!who || Math.abs(who.y - p.y) > 1.1 || this.walled(p, who)) continue;
      const feet = this.onScreen(who.x, who.y, who.z), fx = feet?.x ?? 0, fy = feet?.y ?? 0;
      const head = feet && this.onScreen(who.x, who.y + who.tall, who.z);
      if (!head) continue;
      const tall = Math.max(30, fy - head.y), side = Math.abs(px - (fx + head.x) / 2);
      if (py < head.y - 8 || py > fy + 6 || side > Math.max(15, tall * 0.2)) continue;
      const d = this.at.set(who.x, who.y + 1, who.z).distanceToSquared(this.host.camera.position);
      if (d < room) { room = d; best = q; }
    }
    if (!best) return false;
    if (this.going?.folk.id === best.id) return true;
    this.greet(best.id);
    return true;
  }

  public greet(id: number): void {
    if (this.going) this.end('left');
    this.begin(id, 'greeted');
  }

  private begin(id: number, how: 'greeted' | 'blocked'): boolean {
    const crowd = this.host.crowd, who = crowd.whereIs(id), as = crowd.personAt(id), p = this.host.player();
    if (!who || !as) return false;
    const folk = folkOf(id, as.look.gender === 'female', as.person.occupation, who.pet);
    const met = this.met.get(String(id)) ?? { n: 0, at: 0 };
    const far = Math.hypot(who.x - p.x, who.z - p.z);
    // Some of those in a hurry call back over their shoulder and go on
    if (folk.mood === 'busy' && !who.pet && met.n === 0 && (id * 7 + this.hurried) % 3 === 0 && how === 'greeted') {
      this.hurried += 1;
      this.passBy(folk);
      return true;
    }
    if (!crowd.stopFor(id, p.x, p.z)) return false;
    this.passing = null;
    this.bubble.hide();
    this.near = null;
    const coming = far > NEAR;
    this.going = {
      folk, voice: new Voice(folk), asked: new Set(), answers: 0, wait: 0, quiet: 0, ending: 0, coming, met, gone: 0, refused: false, askedHow: false, held: how === 'blocked',
      warmth: { friendly: 1, funny: 1, shy: 0, proud: 0, busy: -1, cool: -3 }[folk.mood] + Math.min(2, met.n),
      hasPet: !!who.pet, cat: who.pet === 'cat' || who.pet === 'arms', place: this.somewhere(p.x, p.z),
    };
    this.lastFolk = id;
    // (news of the street waits: it would be written over their words)
    document.body.classList.add('street-talking');
    this.host.closer(true);
    this.host.face(who.x, who.z, true);
    if (coming) {
      const k = (far - 1.35) / far;
      this.host.walkTo(p.x + (who.x - p.x) * k, p.z + (who.z - p.z) * k, () => { if (this.going?.folk.id === id) this.arrive(how); });
      return true;
    }
    this.arrive(how);
    return true;
  }

  private arrive(how: 'greeted' | 'blocked'): void {
    const g = this.going;
    if (!g) return;
    g.coming = false;
    const who = this.host.crowd.whereIs(g.folk.id);
    if (who) this.host.face(who.x, who.z, true);
    if (who && how === 'greeted') this.host.greetWith(who.x, who.z);
    const hello = g.voice.hello(how, g.met.n === 0 ? 'no' : g.met.no ? 'cool' : Date.now() - g.met.at < 240_000 ? 'soon' : 'yes');
    g.askedHow = /how (are|you|body|far|is your)|how’s|alright\?|okay\?/i.test(hello) && !/how are your/i.test(hello);
    this.utter(hello);
    if (g.hasPet) this.host.notice(g.folk.id, 5);
    // Being asked not to is the end of it, but for a kind word or one question
    if (g.folk.mood === 'cool') g.asked.add('how').add('gist').add('work').add('name').add('nice');
    this.offer();
  }

  /** Says it: over their head, with their hands, and aloud where the phone has a voice for it */
  private utter(text: string): void {
    const g = this.going;
    if (!g) return;
    this.bubble.say(text, g.asked.has('name') && g.folk.mood !== 'cool' ? g.folk.name : g.met.name ?? '');
    this.host.crowd.speak(g.folk.id, readTime(text) * 0.7);
    this.host.say(text, g.folk.woman, g.folk.id);
    g.quiet = 0;
    g.wait = 0.55;
  }

  /** What the player might say next: two things that fit this person and what has been said, and a goodbye */
  private offer(): void {
    const g = this.going;
    if (!g) return;
    const f = g.folk, can: Topic[] = [], done = g.asked;
    const adult = !f.student && !f.elder;
    const add = (t: Topic, when = true) => { if (when && !done.has(t)) can.push(t); };
    if (g.refused) {
      this.bubble.offer([{ id: 'fine', label: sayable('fine', f, this.setting()) }]);
      return;
    }
    add('pat', g.hasPet && done.has('pet'));
    add('pet', g.hasPet);
    // Not everyone is asked the same things in the same order
    const small: Topic[][] = [['how', 'name', 'work', 'gist'], ['name', 'how', 'gist', 'work'], ['how', 'gist', 'name', 'work'], ['name', 'gist', 'work', 'how']];
    const order = small[f.id % small.length], talk: Topic[] = g.askedHow ? ['how', ...order.filter((t) => t !== 'how')] : order;
    for (const t of talk.slice(0, 2)) add(t, t !== 'name' || !g.met.name);
    // Light, and only to grown people; never again to someone who has said no
    add('nice', adult && !g.met.no && g.answers >= 1);
    for (const t of talk.slice(2)) add(t, t !== 'name' || !g.met.name);
    add('keep', adult && f.mood !== 'cool' && !g.met.no && !g.met.num && !!(g.met.name || done.has('name')) && g.warmth >= 3 && g.answers >= 3);
    add('way', !!g.place);
    const two = can.slice(0, 2);
    // The number is asked for once they have got on, so it is not kept waiting behind small talk
    if (can.includes('keep') && !two.includes('keep')) two[1] = 'keep';
    if (can.includes('nice') && !two.includes('nice') && g.answers >= 2) two[1] = 'nice';
    if (f.mood === 'cool') two.splice(0, 2, ...(g.place && !done.has('way') ? ['fine', 'way'] as Topic[] : ['fine'] as Topic[]));
    const last: Topic[] = g.held && g.answers === 0 ? ['sorry'] : f.mood === 'cool' ? [] : ['bye'];
    this.bubble.offer([...two, ...last].map((id) => ({ id, label: sayable(id, f, this.setting()) })));
  }

  private setting(): Setting {
    const g = this.going!, place = g.place;
    return { rain: this.host.raining(), cat: g.cat, place: place?.name, where: place ? this.wayTo(place, g.folk.speech) : undefined, asked: g.askedHow };
  }

  private choose(topic: Topic): void {
    const g = this.going;
    if (!g || g.ending > 0) return;
    g.asked.add(topic);
    g.answers += 1;
    if (topic === 'bye') {
      this.close(g.voice.answer('bye', this.setting()));
      return;
    }
    const text = g.voice.answer(topic, this.setting());
    if (topic === 'name' && g.folk.mood !== 'cool') g.met.name = g.folk.name;
    if (topic === 'nice') g.warmth += g.folk.mood === 'proud' || g.folk.mood === 'busy' ? 0 : 1;
    else g.warmth += 1;
    if (topic === 'pat' && g.folk.id % 5) {
      this.host.notice(g.folk.id, 7);
      this.host.pat(g.folk.id);
    }
    if (topic === 'pet') this.host.notice(g.folk.id, 4);
    if (topic === 'keep') {
      if (g.folk.open) {
        g.met.num = 1;
        g.met.name = g.folk.name;
        this.remember(g);
        this.host.number(`street-${g.folk.id}`, g.folk.speech === 'pg' ? `How far! Na ${g.folk.name}, we meet for road today.` : `Hi! It’s ${g.folk.name}. We met on the street today.`);
      } else {
        g.met.no = 1;
        g.refused = true;
      }
    }
    if (topic === 'fine' || topic === 'sorry') {
      this.close(text);
      return;
    }
    // Out of time: they answer, and say they must go
    if (g.answers >= g.folk.patience && topic !== 'keep') {
      // (someone in a hurry has said as much with their name)
      this.close(g.folk.mood === 'busy' && topic === 'name' ? text : `${text} ${g.voice.leaving('time')}`);
      return;
    }
    this.utter(text);
    this.offer();
  }

  /** Their last words */
  private close(text: string): void {
    const g = this.going;
    if (!g) return;
    this.utter(text);
    this.bubble.offer([]);
    g.ending = readTime(text);
  }

  private end(why: 'done' | 'left' | 'gone'): void {
    const g = this.going;
    if (!g) return;
    this.going = null;
    document.body.classList.remove('street-talking');
    this.remember(g);
    if (why === 'left' && !g.coming && g.ending <= 0) {
      const text = g.voice.leaving('left');
      this.bubble.offer([]);
      this.bubble.say(text, g.met.name ?? '');
      this.passing = { id: g.folk.id, left: 1.8 };
    } else this.bubble.hide();
    this.host.crowd.letGo(g.folk.id);
    this.host.closer(false);
    if (why === 'gone') this.host.hush();
    // A few words with somebody lifts anyone, once each time and not for a hello alone
    if (g.answers >= 2) this.host.company(Math.min(4, 1 + Math.floor(g.answers / 2)));
    if (g.answers > 0) this.ignored = 0;
    this.rest = g.answers === 0 && this.ignored >= 2 ? 60 : 12;
  }

  private remember(g: Going): void {
    if (g.answers === 0) return;
    if (g.folk.speech === 'en') g.met.en = 1;
    if (Date.now() - g.met.at > 20_000) g.met.n = Math.min(99, g.met.n + 1);
    g.met.at = Date.now();
    this.met.set(String(g.folk.id), g.met);
    write(this.met);
  }

  private passBy(folk: Folk): void {
    const text = new Voice(folk).leaving('passing');
    this.bubble.offer([]);
    this.bubble.say(text, '');
    this.host.say(text, folk.woman, folk.id);
    this.passing = { id: folk.id, left: readTime(text) };
    this.near = null;
    this.look = 1;
    this.lastFolk = folk.id;
  }

  public update(delta: number): void {
    const p = this.host.player(), crowd = this.host.crowd;
    this.stood = p.moving ? 0 : this.stood + delta;
    this.rest = Math.max(0, this.rest - delta);
    const g = this.going;
    if (g) {
      this.near = null;
      const who = crowd.whereIs(g.folk.id);
      if (!who || !who.stopped || !this.host.free()) {
        this.end('gone');
        return;
      }
      const d = Math.hypot(who.x - p.x, who.z - p.z);
      if (g.coming) {
        g.gone += delta;
        crowd.stopFor(g.folk.id, p.x, p.z);
        // Near enough, or sent off somewhere else, or held up on the way
        if (d < 1.9) this.arrive('greeted');
        else if (d > CALL + 3 || g.gone > 9 || (!p.moving && g.gone > 1.5)) this.end('left');
        this.place(g.folk.id, delta);
        return;
      }
      if (d > LEAVE) {
        this.end('left');
        return;
      }
      crowd.stopFor(g.folk.id, p.x, p.z);
      if (!p.moving) this.host.face(who.x, who.z, false);
      if (g.ending > 0) {
        g.ending -= delta;
        if (g.ending <= 0) {
          this.end('done');
          return;
        }
      } else {
        g.quiet += delta;
        if (g.quiet > 16) {
          if (g.answers === 0) this.ignored += 1;
          this.close(g.voice.leaving('silent'));
        }
      }
      g.wait = Math.max(0, g.wait - delta);
      this.bubble.ready(g.wait <= 0 && g.ending <= 0);
      this.place(g.folk.id, delta);
      return;
    }
    if (this.passing) {
      this.passing.left -= delta;
      if (this.passing.left <= 0 || !this.host.free()) {
        this.passing = null;
        this.bubble.hide();
      } else this.place(this.passing.id, delta);
    }
    this.look -= delta;
    if (this.look > 0) return;
    this.look = 0.14;
    if (!this.host.free() || this.host.taken()) {
      this.near = null;
      this.stood = 0;
      return;
    }
    this.seek(p);
  }

  /** Whoever is beside the player: for the button, and whoever finds the player standing in their way */
  private seek(p: { x: number; y: number; z: number; yaw: number; moving: boolean }): void {
    const list = this.host.crowd.passers(p.x, p.z, NEAR + 0.4).filter((q) => this.level(q.id, p.y));
    const facing = (q: Passer) => ((q.x - p.x) * Math.sin(p.yaw) + (q.z - p.z) * Math.cos(p.yaw)) / Math.max(0.2, q.d);
    if (this.rest <= 0 && this.stood > 0.3 && !this.passing) {
      const met = list.find((q) => q.inWay && q.d < WAY && facing(q) > 0.25 && q.id !== this.lastFolk);
      if (met && this.begin(met.id, 'blocked')) return;
    }
    // The button stays with the one it is for while they are in reach, and goes to those the player is facing first
    const was = this.near && list.find((q) => q.id === this.near!.id);
    const best = was ?? (this.stood > 0.12 ? list.filter((q) => q.d < NEAR && facing(q) > -0.2).sort((a, b) => a.d - facing(a) * 0.8 - (b.d - facing(b) * 0.8))[0] : undefined);
    if (!best) {
      this.near = null;
      return;
    }
    if (this.near?.id !== best.id) {
      const as = this.host.crowd.personAt(best.id);
      if (!as) return;
      this.near = { id: best.id, woman: as.look.gender === 'female', at: new THREE.Vector3(), d: best.d };
    }
    this.near!.at.set(best.x, 0, best.z);
    this.near!.d = best.d;
  }

  /** On the same footing: not up on a footbridge over them */
  private level(id: number, y: number): boolean {
    const who = this.host.crowd.whereIs(id);
    return !!who && Math.abs(who.y - y) < 1.1;
  }

  /** A wall between the player and them */
  private walled(a: { x: number; z: number }, b: { x: number; z: number }): boolean {
    const solids = this.host.crowd.solids?.(), d = Math.hypot(b.x - a.x, b.z - a.z);
    if (solids) for (let k = 0.6; k < d - 0.6; k += 0.4) if (solids.at(a.x + ((b.x - a.x) * k) / d, a.z + ((b.z - a.z) * k) / d, 0.02)) return true;
    return false;
  }

  private onScreen(x: number, y: number, z: number): { x: number; y: number } | null {
    this.at.set(x, y, z).project(this.host.camera);
    if (this.at.z > 1) return null;
    return { x: ((this.at.x + 1) / 2) * window.innerWidth, y: ((1 - this.at.y) / 2) * window.innerHeight };
  }

  private place(id: number, delta: number): void {
    const who = this.host.crowd.whereIs(id);
    const at = who && this.onScreen(who.x, who.y + who.tall + 0.16, who.z);
    this.bubble.moveTo(at, delta);
  }

  /** Somewhere people round here would know, far enough off to have to ask */
  private somewhere(x: number, z: number): { name: string; x: number; z: number } | null {
    const found: Array<{ name: string; x: number; z: number; d: number }> = [];
    for (const o of this.host.places()) {
      const d = Math.hypot(o.interactionPoint.x - x, o.interactionPoint.z - z);
      if (d < 45 || d > 700) continue;
      const kind = PLACES.find(([test]) => test.test(o.id) || test.test(o.category));
      if (!kind || (/npc|goods|estate|plot_/.test(o.id))) continue;
      const same = found.find((f) => f.name === kind[1]);
      if (same) {
        if (d < same.d) Object.assign(same, { x: o.interactionPoint.x, z: o.interactionPoint.z, d });
      } else found.push({ name: kind[1], x: o.interactionPoint.x, z: o.interactionPoint.z, d });
    }
    return found.length ? found.sort((a, b) => a.d - b.d)[Math.floor(Math.random() * Math.min(4, found.length))] : null;
  }

  /** Which way it is from where the player is looking, and how far */
  private wayTo(to: { x: number; z: number }, speech: 'en' | 'pg'): string {
    const p = this.host.player(), look = this.host.camera.getWorldDirection(this.at);
    const dx = to.x - p.x, dz = to.z - p.z;
    const turn = (Math.atan2(dx * -look.z + dz * look.x, dx * look.x + dz * look.z) * 180) / Math.PI;
    const d = Math.hypot(dx, dz), about = d < 100 ? Math.round(d / 10) * 10 : Math.round(d / 50) * 50;
    const side = Math.abs(turn) < 35 ? 0 : Math.abs(turn) > 140 ? 1 : turn > 0 ? 2 : 3;
    if (speech === 'pg') return `e dey ${['your front', 'your back', 'your right', 'your left'][side]}, like ${about} metres`;
    return `it’s ${['straight ahead of you', 'behind you, back the way you came', 'on your right', 'on your left'][side]}, about ${about} metres`;
  }
}

function read(): Map<string, Met> {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (saved && typeof saved === 'object') return new Map(Object.entries(saved as Record<string, Met>).filter(([, m]) => m && typeof m.n === 'number'));
  } catch {
    // Nothing that can be read back: everyone is met for the first time
  }
  return new Map();
}

/** Those met last are kept, and everyone who gave a number or said no */
function write(met: Map<string, Met>): void {
  if (met.size > KEPT) {
    const old = [...met].filter(([, m]) => !m.num && !m.no).sort((a, b) => a[1].at - b[1].at);
    for (const [id] of old.slice(0, met.size - KEPT)) met.delete(id);
  }
  try {
    localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(met)));
  } catch {
    // Storage shut off: remembered until the page is closed
  }
}
