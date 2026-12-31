import { h01 } from '../../world/population/NpcWardrobe';

/**
 * Who a passer-by is, once they stop to talk: a name, where their people are from, how they take to a stranger,
 * the way they speak and the animal they are out with. Made from their own number, so the same person is met
 * again as the same person. Data and arithmetic only.
 */
export type People = 'yoruba' | 'igbo' | 'hausa' | 'south';
/** `cool`: does not want to talk to a stranger today, and says so */
export type Mood = 'friendly' | 'shy' | 'busy' | 'funny' | 'proud' | 'cool';
/** The English of an office or a classroom, or the pidgin of the road */
export type Speech = 'en' | 'pg';

export interface Folk {
  id: number;
  name: string;
  people: People;
  woman: boolean;
  elder: boolean;
  /** Still in school: friendly talk only, nothing about looks or numbers */
  student: boolean;
  occupation: string;
  mood: Mood;
  speech: Speech;
  /** The pet's name, if they have one out with them */
  pet: string;
  /** How many answers they have time for */
  patience: number;
  /** Would they swap numbers with someone they got on with? */
  open: boolean;
}

const NAMES: Record<People, { f: string[]; m: string[] }> = {
  yoruba: {
    f: ['Bisi', 'Yetunde', 'Folake', 'Simi', 'Tope', 'Ronke', 'Kemi', 'Bukola', 'Ayo', 'Titi', 'Shade', 'Bola', 'Lara', 'Morenike', 'Wunmi', 'Feyi'],
    m: ['Tunde', 'Segun', 'Kunle', 'Femi', 'Dele', 'Gbenga', 'Wale', 'Seun', 'Dayo', 'Lanre', 'Kola', 'Jide', 'Rotimi', 'Bayo', 'Tobi', 'Sola'],
  },
  igbo: {
    f: ['Ngozi', 'Chioma', 'Ada', 'Ifeoma', 'Nkechi', 'Chidinma', 'Uche', 'Amara', 'Oge', 'Ebere'],
    m: ['Emeka', 'Chidi', 'Obinna', 'Ikenna', 'Kelechi', 'Nnamdi', 'Uche', 'Chinedu', 'Ifeanyi', 'Okey'],
  },
  hausa: {
    f: ['Amina', 'Hauwa', 'Zainabu', 'Fatima', 'Maryam', 'Halima'],
    m: ['Musa', 'Sani', 'Abubakar', 'Ibrahim', 'Yusuf', 'Garba', 'Bello', 'Umar'],
  },
  south: {
    f: ['Blessing', 'Ese', 'Efe', 'Ekaette', 'Joy', 'Mercy', 'Patience', 'Osas', 'Tari', 'Grace'],
    m: ['Efe', 'Osaze', 'Ovie', 'Edet', 'Ebiye', 'Godwin', 'Sunday', 'Monday', 'Bassey', 'Tamuno'],
  },
};
const DOGS = ['Bingo', 'Jack', 'Simba', 'Bullet', 'Lucky', 'Rambo', 'Whisky', 'Danger', 'Rocky', 'Biscuit', 'Ranger', 'Chairman'];
const CATS = ['Snow', 'Princess', 'Mimi', 'Smokey', 'Kitty', 'Pepper', 'Sugar', 'Madam', 'Tiger', 'Zobo'];

/** Occupations whose people mostly talk pidgin on the road, and those who mostly do not */
const PIDGIN = new Set(['hawker', 'driver', 'mechanic', 'construction', 'security', 'market_trader']);
const ENGLISH = new Set(['office', 'student', 'elder', 'shopkeeper']);

const pick = <T>(list: readonly T[], r: number): T => list[Math.min(list.length - 1, Math.floor(r * list.length))];

export function folkOf(id: number, woman: boolean, occupation: string, pet: 'dog' | 'cat' | 'arms' | null): Folk {
  const r = (salt: number) => h01(id, 4100 + salt);
  const elder = occupation === 'elder', student = occupation === 'student';
  const people: People = r(1) < 0.56 ? 'yoruba' : r(1) < 0.77 ? 'igbo' : r(1) < 0.86 ? 'hausa' : 'south';
  const m = r(3);
  // Whoever is taking an animal for a walk has time, and hardly anyone old turns a greeting away
  let mood: Mood = m < 0.34 ? 'friendly' : m < 0.48 ? 'shy' : m < 0.64 ? 'busy' : m < 0.8 ? 'funny' : m < 0.89 ? 'proud' : 'cool';
  if (pet && (mood === 'busy' || mood === 'cool')) mood = r(4) < 0.5 ? 'friendly' : 'funny';
  if (elder && mood !== 'funny') mood = 'friendly';
  const speech: Speech = r(5) < (PIDGIN.has(occupation) ? 0.88 : ENGLISH.has(occupation) ? 0.12 : 0.5) ? 'pg' : 'en';
  return {
    id, people, woman, elder, student, occupation, mood, speech,
    name: pick(NAMES[people][woman ? 'f' : 'm'], r(2)),
    pet: pet ? pick(pet === 'dog' ? DOGS : CATS, r(6)) : '',
    patience: mood === 'busy' ? 2 : mood === 'cool' ? 1 : mood === 'proud' ? 4 : 5 + Math.floor(r(7) * 3),
    open: !elder && !student && mood !== 'cool' && mood !== 'busy' && r(8) < 0.42,
  };
}
