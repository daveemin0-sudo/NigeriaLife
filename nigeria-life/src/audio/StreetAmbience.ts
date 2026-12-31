import { SoundEngine } from './SoundEngine';

/**
 * The sound of a Lagos street: the murmur of the crowd, the rumble of the traffic, horns near
 * and far, and now and then a voice: a conductor calling his route, a hawker, someone shouting
 * at a driver. Louder where it is busy, quiet at night and indoors. The voices are the phone's
 * own speech, said in a Nigerian voice where the phone has one.
 */

/** Who says a line: a man, a woman, or either */
type Speaker = 'man' | 'woman' | 'either';
interface Call {
  text: string;
  who: Speaker;
}

/** Conductors calling their routes, all of them at once, the way they do at the bus stop: men, deep and fast */
const CONDUCTORS: Call[] = [
  'Oshodi! Oshodi! Oshodi! Oshodi, Oshodi, enter with your change!',
  'Obalende, CMS, Obalende, CMS! Wole, wole, wole! Shift, shift, shift!',
  'Ojuelegba, Stadium, Costain, Iddo! Ojuelegba o! One chance remain!',
  'Yaba, Yaba, Yaba! Sabo, Yaba, Oyingbo! Enter, enter, we dey go!',
  'Ikeja along, Ikeja along! Allen, Opebi, Ikeja along! Change o, change!',
  'Lekki, Ajah, Lekki, Ajah! Lekki Ajah, enter with your change o!',
  'Mile two, Mile two, Mile two! Oya oya oya, we don full!',
  'Berger, Berger, Berger! Ojota, Ketu, Mile twelve, Berger!',
  'CMS, CMS, CMS! Idumota, CMS! Last two seats, CMS!',
  'Agege, Agege, Pen Cinema! Agege, one more person, we dey go!',
  'Ikorodu, Ikorodu, Ikorodu! Owode, Ikorodu garage!',
  'Surulere, Surulere, Masha, Surulere! Enter with your change!',
].map((text) => ({ text, who: 'man' as Speaker }));

/** Everyone else on a busy road: hawkers, women and men, and people shouting */
const STREET: Call[] = [
  { text: 'Pure water! Buy your pure water! Cold pure water!', who: 'woman' },
  { text: 'Gala! Gala! Buy your Gala! Gala dey!', who: 'man' },
  { text: 'Agege bread! Hot agege bread, hot hot!', who: 'woman' },
  { text: 'Mama Put dey open! Come chop!', who: 'woman' },
  { text: 'Buy your plantain chips! Plantain chips, sweet one!', who: 'woman' },
  { text: 'Fan ice! Fan yogurt! Cold one!', who: 'man' },
  { text: 'Recharge card! MTN, Glo, Airtel! Recharge card!', who: 'man' },
  { text: 'Boli and groundnut! Hot boli!', who: 'woman' },
  { text: 'Oga, abeg shift small!', who: 'man' },
  { text: 'Driver, park well! Park well jor!', who: 'man' },
  { text: 'Hey! Stop there! Stop!', who: 'either' },
  { text: 'Wetin you dey look? Move now!', who: 'woman' },
  { text: 'No vex o, I dey come!', who: 'either' },
  { text: 'Okada! Okada! Where you dey go?', who: 'man' },
];

const EVENING: Call[] = [
  { text: 'Suya! Hot suya! Suya don ready!', who: 'man' },
  { text: 'Last bus! Last bus to Ikorodu! Ikorodu last bus!', who: 'man' },
  { text: 'Up NEPA! Light don come!', who: 'either' },
  { text: 'Roasted corn and pear! Hot corn!', who: 'woman' },
];

/**
 * How a Lagos name is said, spelt for a speech engine that reads English: Oshodi as
 * "Oh-shaw-dee", not "O-shoddy"; CMS letter by letter.
 */
const SAID: Array<[RegExp, string]> = [
  [/\bOshodi\b/gi, 'Oh shaw dee'],
  [/\bObalende\b/gi, 'Oh bah len day'],
  [/\bCMS\b/g, 'C. M. S.'],
  [/\bWole\b/gi, 'woh lay'],
  [/\bOjuelegba\b/gi, 'Oh joo eh leg bah'],
  [/\bCostain\b/gi, 'Coss tain'],
  [/\bIddo\b/gi, 'Ee doh'],
  [/\bIdumota\b/gi, 'Ee doo moh tah'],
  [/\bOyingbo\b/gi, 'Oh yin boh'],
  [/\bSabo\b/gi, 'Sah boh'],
  [/\bYaba\b/gi, 'Yah bah'],
  [/\bIkeja\b/gi, 'Ee keh jah'],
  [/\bOpebi\b/gi, 'Oh peh bee'],
  [/\bLekki\b/gi, 'Lek kee'],
  [/\bAjah\b/gi, 'Ah jah'],
  [/\bBerger\b/gi, 'Ber jer'],
  [/\bOjota\b/gi, 'Oh joh tah'],
  [/\bKetu\b/gi, 'Keh too'],
  [/\bIkorodu\b/gi, 'Ee koh roh doo'],
  [/\bOwode\b/gi, 'Oh woh day'],
  [/\bAgege\b/gi, 'Ah geh geh'],
  [/\bSurulere\b/gi, 'Shoo roo leh reh'],
  [/\bMasha\b/gi, 'Mah shah'],
  [/\bOga\b/gi, 'Oh gah'],
  [/\bOya\b/gi, 'Oh yah'],
  [/\babeg\b/gi, 'ah beg'],
  [/\bjor\b/gi, 'jaw'],
  [/\bdey\b/gi, 'day'],
  [/\bwetin\b/gi, 'weh tin'],
  [/\bGala\b/gi, 'Gah lah'],
  [/\bOkada\b/gi, 'Oh kah dah'],
  [/\bSuya\b/gi, 'Soo yah'],
  [/\bboli\b/gi, 'boh lee'],
  [/\bNEPA\b/g, 'Nee pah'],
  [/\bGlo\b/g, 'Gloh'],
  [/\bo\b/g, 'oh'],
];

/** A line as the speech engine should be given it */
export function spoken(text: string): string {
  let out = text.replace(/-/g, ' ');
  for (const [pattern, said] of SAID) out = out.replace(pattern, said);
  return out;
}

export const MALE = /\b(male|man|abeo|david|mark|guy|george|james|daniel|fred|alex|tom|aaron|arthur|oliver|ryan|eric|thomas|christopher|roger|brian|matthew|justin|joey|rishi|ravi|liam|william|richard|sean|connor|mitchell|prabhat)\b/i;
export const FEMALE = /\b(female|woman|ezinne|zira|susan|hazel|samantha|karen|moira|tessa|victoria|fiona|kate|serena|aria|jenny|libby|sonia|natasha|catherine|clara|emily|heera|linda|leah|olivia|sarah|zoe|amy|anna|ava|allison|neerja)\b/i;

export interface StreetHere {
  /** In the street (not indoors, not on the map) */
  outside: boolean;
  /** On a main road or at a bus stop: where conductors and hawkers call */
  onMainRoad: boolean;
  driving: boolean;
  /** How many people and vehicles are near */
  people: number;
  cars: number;
  hour: number;
  /** City fingerprint for ambience mix (lagos / abuja / port_harcourt) */
  cityId?: string;
  /** Near umbrella stalls / market kerb */
  marketNear?: boolean;
  /** Rain intensity 0–1; ducks street beds so rain can read */
  rain?: number;
}

export class StreetAmbience {
  private static instance: StreetAmbience | null = null;
  public static get(): StreetAmbience {
    return (this.instance ??= new StreetAmbience());
  }

  private crowd: GainNode | null = null;
  private crowdFilter: BiquadFilterNode | null = null;
  private traffic: GainNode | null = null;
  /** Soft indoor hush when the player is not outside */
  private interior: GainNode | null = null;
  private nextHorn = 4;
  private nextCall = 8;
  private time = 0;
  /** The voices for men and for women, chosen once the browser has listed its voices */
  private voiceSet: { man: SpeechSynthesisVoice | null; woman: SpeechSynthesisVoice | null; any: SpeechSynthesisVoice | null } | null = null;
  /** Voices in the street (a setting) */
  public voices = true;
  /** A street voice of ours is speaking */
  private calling = false;
  private warmed = false;
  /** Last computed bed levels (for e2e / debug) */
  public levels = { crowd: 0, traffic: 0, interior: 0, rainDuck: 1, marketBoost: 1, city: 'lagos' };

  /**
   * Wakes the speech engine with a silent word at the first tap, so the first conductor's call on
   * Broad Street does not stall the game while the engine starts.
   */
  public warm(): void {
    if (this.warmed || typeof window === 'undefined' || !window.speechSynthesis) return;
    this.warmed = true;
    try {
      const all = window.speechSynthesis.getVoices();
      if (all.length) this.voiceSet = this.pickVoices(all);
      const hush = new SpeechSynthesisUtterance(' ');
      hush.volume = 0;
      window.speechSynthesis.speak(hush);
    } catch {
      // No speech here: the street is heard without voices
    }
  }

  private constructor() {
    try {
      this.voices = localStorage.getItem('nigerialife.streetVoices') !== 'off';
    } catch {
      // On by default
    }
  }

  public setVoices(on: boolean): void {
    this.voices = on;
    try {
      localStorage.setItem('nigerialife.streetVoices', on ? 'on' : 'off');
    } catch {
      // Not remembered
    }
  }

  private setUp(): boolean {
    if (this.crowd) return true;
    const audio = SoundEngine.getInstance().audio(false);
    if (!audio) return false;
    const { ctx, master } = audio;
    // Two long loops of noise: one shaped like many voices far off, one like engines
    const length = ctx.sampleRate * 4;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let brown = 0;
    for (let i = 0; i < length; i++) {
      brown = (brown + 0.02 * (Math.random() * 2 - 1)) / 1.02;
      data[i] = brown * 3.5;
    }
    const crowdSource = ctx.createBufferSource();
    crowdSource.buffer = buffer;
    crowdSource.loop = true;
    this.crowdFilter = ctx.createBiquadFilter();
    this.crowdFilter.type = 'bandpass';
    this.crowdFilter.frequency.value = 650;
    this.crowdFilter.Q.value = 0.9;
    this.crowd = ctx.createGain();
    this.crowd.gain.value = 0;
    crowdSource.connect(this.crowdFilter);
    this.crowdFilter.connect(this.crowd);
    this.crowd.connect(master);
    crowdSource.start();

    const trafficSource = ctx.createBufferSource();
    trafficSource.buffer = buffer;
    trafficSource.loop = true;
    trafficSource.playbackRate.value = 0.6;
    const low = ctx.createBiquadFilter();
    low.type = 'lowpass';
    low.frequency.value = 180;
    this.traffic = ctx.createGain();
    this.traffic.gain.value = 0;
    trafficSource.connect(low);
    low.connect(this.traffic);
    this.traffic.connect(master);
    trafficSource.start(0, 1.3);

    // Quiet muffled indoor bed (same noise, darker filter)
    const hushSource = ctx.createBufferSource();
    hushSource.buffer = buffer;
    hushSource.loop = true;
    hushSource.playbackRate.value = 0.45;
    const hushFilter = ctx.createBiquadFilter();
    hushFilter.type = 'lowpass';
    hushFilter.frequency.value = 320;
    this.interior = ctx.createGain();
    this.interior.gain.value = 0;
    hushSource.connect(hushFilter);
    hushFilter.connect(this.interior);
    this.interior.connect(master);
    hushSource.start(0, 2.1);
    return true;
  }

  /** City mix: Lagos loudest commercial, Abuja orderly, PH industrial/rumble */
  private cityMix(cityId: string | undefined): { crowd: number; traffic: number; horns: number; calls: number } {
    if (cityId === 'abuja') return { crowd: 0.72, traffic: 0.78, horns: 0.55, calls: 0.35 };
    if (cityId === 'port_harcourt') return { crowd: 0.95, traffic: 1.25, horns: 0.9, calls: 0.7 };
    return { crowd: 1.1, traffic: 1.05, horns: 1, calls: 1 };
  }

  public update(delta: number, here: StreetHere): void {
    if (!this.setUp()) return;
    const ctx = SoundEngine.getInstance().audio()!.ctx;
    this.time += delta;
    const night = here.hour < 6 || here.hour >= 22;
    const city = this.cityMix(here.cityId);
    const rainDuck = here.rain && here.rain > 0.05 ? Math.max(0.35, 1 - here.rain * 0.55) : 1;
    const marketBoost = here.outside && here.marketNear ? 1.35 : 1;
    const busy = here.outside ? Math.min(1, here.people / 28) * (here.onMainRoad ? 1 : 0.45) : 0;
    const roads = here.outside ? Math.min(1, here.cars / 11) : 0;
    // The crowd's murmur rises and falls, as a crowd does
    const swell = 0.75 + 0.25 * Math.sin(this.time * 0.7) * Math.sin(this.time * 0.23);
    const crowdLevel = (night ? 0.035 : 0.125) * busy * swell * marketBoost * city.crowd * rainDuck * (here.driving ? 0.6 : 1);
    const trafficLevel = 0.13 * roads * city.traffic * rainDuck * (here.driving ? 1.25 : 1);
    const interiorLevel = here.outside ? 0 : 0.028;
    this.crowd!.gain.setTargetAtTime(crowdLevel, ctx.currentTime, 0.4);
    this.crowdFilter!.frequency.setTargetAtTime(
      (here.marketNear ? 720 : 560) + 220 * Math.sin(this.time * 1.3),
      ctx.currentTime,
      0.3
    );
    this.traffic!.gain.setTargetAtTime(trafficLevel, ctx.currentTime, 0.5);
    this.interior!.gain.setTargetAtTime(interiorLevel, ctx.currentTime, 0.55);
    this.levels = {
      crowd: +crowdLevel.toFixed(4),
      traffic: +trafficLevel.toFixed(4),
      interior: +interiorLevel.toFixed(4),
      rainDuck: +rainDuck.toFixed(3),
      marketBoost: +marketBoost.toFixed(3),
      city: here.cityId ?? 'lagos',
    };
    // Indoors, or off the main road: a voice from the street stops there and then
    if (!here.outside || !here.onMainRoad) {
      if (this.calling && typeof window !== 'undefined') window.speechSynthesis?.cancel();
      this.calling = false;
    }
    if (!here.outside) return;

    // A horn somewhere in the traffic
    this.nextHorn -= delta;
    if (this.nextHorn <= 0 && roads > 0.1) {
      this.nextHorn = (3 + Math.random() * (night ? 20 : 8)) / Math.max(0.4, city.horns);
      SoundEngine.getInstance().playDistantHorn((0.15 + Math.random() * 0.3) * city.horns);
    }
    // A voice from the street
    this.nextCall -= delta;
    if (this.nextCall <= 0) {
      this.nextCall = (9 + Math.random() * 14) / Math.max(0.35, city.calls);
      // Voices belong to the main road and the bus stops, not to a quiet street
      const callChance = city.calls * (here.marketNear ? 1.25 : 1);
      if (this.voices && here.onMainRoad && busy > 0.15 && !night && Math.random() < callChance) {
        const conductor = Math.random() < (here.cityId === 'lagos' ? 0.55 : 0.25);
        this.call(conductor ? CONDUCTORS : here.hour >= 18 ? [...STREET, ...EVENING] : STREET, conductor);
      }
    }
  }

  /** A man's voice and a woman's, Nigerian English first, from what this browser has */
  private pickVoices(all: SpeechSynthesisVoice[]): { man: SpeechSynthesisVoice | null; woman: SpeechSynthesisVoice | null; any: SpeechSynthesisVoice | null } {
    // Voices on the device first: one fetched over the network can hold the game up as it starts
    const local = all.filter((v) => v.localService);
    const english = (local.some((v) => /^en/i.test(v.lang)) ? local : all).filter((v) => /^en/i.test(v.lang));
    const nigerian = english.filter((v) => /en[-_]NG/i.test(v.lang) || /nigeria/i.test(v.name));
    const pick = (test: RegExp) => nigerian.find((v) => test.test(v.name)) ?? english.find((v) => test.test(v.name) && /GB|NG|ZA|KE|GH/i.test(v.lang)) ?? english.find((v) => test.test(v.name)) ?? null;
    return { man: pick(MALE), woman: pick(FEMALE), any: nigerian[0] ?? english[0] ?? null };
  }

  /** Someone met in the street says this to the player (each with a pitch of their own) */
  public tell(text: string, woman: boolean, who: number): void {
    const speech = typeof window !== 'undefined' ? window.speechSynthesis : undefined;
    if (!speech || !this.voices || SoundEngine.getInstance().isMuted) return;
    if (!this.voiceSet) {
      const all = speech.getVoices();
      if (all.length === 0) return;
      this.voiceSet = this.pickVoices(all);
    }
    // Heard over whoever is calling down the road
    speech.cancel();
    const line = new SpeechSynthesisUtterance(spoken(text));
    const voice = this.voiceSet[woman ? 'woman' : 'man'], used = voice ?? this.voiceSet.any;
    if (used) line.voice = used;
    line.lang = used?.lang ?? 'en-NG';
    const own = ((who * 37) % 100) / 100;
    line.volume = 0.85;
    line.rate = 1 + own * 0.14;
    line.pitch = woman ? (voice ? 0.95 : 1.35) + own * 0.25 : (voice ? 0.8 : 0.55) + own * 0.22;
    this.calling = true;
    line.onend = () => { this.calling = false; };
    speech.speak(line);
  }

  public hush(): void {
    if (typeof window !== 'undefined') window.speechSynthesis?.cancel();
    this.calling = false;
  }

  private call(lines: Call[], conductor = false): void {
    const speech = typeof window !== 'undefined' ? window.speechSynthesis : undefined;
    if (!speech || SoundEngine.getInstance().isMuted || speech.speaking) return;
    if (!this.voiceSet) {
      const all = speech.getVoices();
      if (all.length === 0) return; // Not loaded yet: next time
      this.voiceSet = this.pickVoices(all);
    }
    const chosen = lines[Math.floor(Math.random() * lines.length)];
    const who: 'man' | 'woman' = chosen.who === 'either' ? (Math.random() < 0.5 ? 'man' : 'woman') : chosen.who;
    const line = new SpeechSynthesisUtterance(spoken(chosen.text));
    const voice = this.voiceSet[who];
    const used = voice ?? this.voiceSet.any;
    if (used) line.voice = used;
    line.lang = used?.lang ?? 'en-NG';
    // Without a voice of the right kind, the pitch makes it one: a conductor deep, a woman higher
    const fitted = !!voice;
    if (conductor) {
      line.volume = 0.55;
      line.rate = 1.22 + Math.random() * 0.15;
      line.pitch = fitted ? 0.62 + Math.random() * 0.15 : 0.35 + Math.random() * 0.1;
    } else if (who === 'woman') {
      line.volume = 0.4;
      line.rate = 1.08 + Math.random() * 0.15;
      line.pitch = fitted ? 1.05 + Math.random() * 0.2 : 1.45 + Math.random() * 0.2;
    } else {
      line.volume = 0.4;
      line.rate = 1.08 + Math.random() * 0.15;
      line.pitch = fitted ? 0.82 + Math.random() * 0.15 : 0.6 + Math.random() * 0.12;
    }
    this.calling = true;
    line.onend = () => { this.calling = false; };
    speech.speak(line);
  }
}
