import * as THREE from 'three';
import type { StreetLook } from '../SkinnedCharacter';
import type { PatternStyle } from '../../../player/ClothingStyle';

/**
 * Who someone is, and what they have on, from the lifelike people in public/models/people: every head
 * there fits every set of clothes of the same body (they share one skeleton), so a person is a face that is
 * always theirs and the clothes their look asks for, in their own skin and cloth colours.
 *
 * The files are made by tools/people (from Microsoft's Rocketbox avatars, MIT licence).
 */
export interface CastMember {
  gender: 'male' | 'female';
  head: string;
  body: string;
  /** Linear colours the parts take: skin, top, bottom, and a print's second and third colours */
  skin: THREE.Color;
  top: THREE.Color;
  bottom: THREE.Color;
  second: THREE.Color;
  third: THREE.Color;
  /** The print on the top (PRINTS, from 1), or 0 for plain cloth */
  print: number;
  /** Worn on the head: its piece, coloured as someone in that colour all over */
  hat?: { piece: string; who: CastMember };
}

/** Someone's face as it is drawn: hair that stands up is left out under a hat (above this height, at rest) */
export const underHat = (who: CastMember): number => (who.hat ? (who.gender === 'female' ? -1.672 : -1.735) : 0);

/** The skin tone the pictures are painted in: other tones scale from it */
const PAINTED = new THREE.Color('#7a4b33');

/** Prints on cloth, in the order the print picture holds them */
export const PRINTS = ['rings', 'diamonds', 'petals', 'zigzag', 'fans', 'asooke', 'check', 'camo', 'stripes'] as const;
const ANKARA = [1, 2, 3, 4, 5];

const MEN = ['m1', 'm2', 'm3', 'm7', 'm8', 'm9', 'm6', 'm1', 'm2', 'm9', 'm5'];
const WOMEN = ['f1', 'f2', 'f3', 'f4', 'f5', 'f7', 'f8', 'f2', 'f1'];
/** Heads with little hair, for under a cap that comes with the clothes */
const CLOSE = ['m1', 'm2', 'm7', 'm9'];

const MENS: Record<string, string[]> = {
  agbada: ['m_kaftan'], kaftan: ['m_kaftan'], senator: ['m_kaftan'], native_attire: ['m_kaftan'],
  casual_tee: ['m_tee', 'm_tee2'], tshirt: ['m_tee', 'm_tee2'], tee_oversized: ['m_tee2'], graphic_tee: ['m_tee2'], student_casual: ['m_tee', 'm_denim', 'm_hoodie'],
  street_gold_shirt: ['m_shirt3'], jason_dock: ['m_denim'],
  polo_shirt: ['m_shirt3', 'm_shirt3', 'm_tee'], polo: ['m_shirt3', 'm_tee'],
  button_shirt: ['m_shirt', 'm_shirt2'], corporate_shirt: ['m_shirt', 'm_office'], ankara_shirt: ['m_shirt3'],
  hoodie: ['m_hoodie', 'm_track'], suit: ['m_suit', 'm_suit2'], lecturer_suit: ['m_suit2', 'm_suit'],
  jersey: ['m_jersey'], mechanic_overalls: ['m_overalls'], engineer_vest: ['m_vest'], security_uniform: ['m_guard'],
  traffic_warden: ['m_uniform'], pilot_uniform: ['m_pilot'], doctor_coat: ['m_doctor'], nurse_scrubs: ['m_scrubs'], chef_attire: ['m_shirt'],
};
const WOMENS: Record<string, string[]> = {
  ankara_gown: ['f_gown'], gown: ['f_gown'], traditional_gown: ['f_gown'], royal_dress: ['f_gown'], evening_gown: ['f_gown'], boubou: ['f_gown'], buba: ['f_gown'], buba_iro: ['f_gown'], agbada: ['f_gown'], kaftan: ['f_gown'], senator: ['f_gown'],
  blue_dress: ['f_dress', 'f_party'], sundress: ['f_dress'], dress: ['f_dress', 'f_party'], bodycon: ['f_party'],
  peplum_skirt: ['f_skirtsuit', 'f_party'], peplum_top: ['f_party', 'f_skirtsuit'], skirt: ['f_knit'],
  casual_blouse: ['f_blouse', 'f_strap', 'f_tee'], button_shirt: ['f_blouse'], corporate_shirt: ['f_blouse'],
  casual_tee: ['f_tee', 'f_tee2'], tshirt: ['f_tee', 'f_tee2'], tee_oversized: ['f_tee2'], graphic_tee: ['f_tee2'], polo_shirt: ['f_blouse'], polo: ['f_blouse'], student_casual: ['f_tee', 'f_blouse'], jersey: ['f_tee'], hoodie: ['f_tee2', 'f_knit'],
  suit: ['f_suit', 'f_skirtsuit'], lecturer_suit: ['f_suit', 'f_skirtsuit'],
  abaya: ['f_abaya'], hijab_dress: ['f_tunic'], nurse_scrubs: ['f_nurse'], doctor_coat: ['f_doctor'], security_uniform: ['f_guard'], traffic_warden: ['f_guard'], engineer_vest: ['f_guard'], pilot_uniform: ['f_pilot'], chef_attire: ['f_chef'], mechanic_overalls: ['f_guard'],
};
/** Skirts worn with a top of their own: the sets that have one */
const SKIRTS = new Set(['mini_skirt', 'skirt', 'knee_skirt', 'pleated_skirt', 'pencil_skirt', 'peplum_skirt']);
const LONG_SKIRTS = new Set(['maxi_skirt', 'long_skirt', 'iro']);
const SHORTS = new Set(['shorts', 'cargo_shorts']);
const NATIVE = new Set(['agbada', 'kaftan', 'senator', 'native_attire']);
const PRINTED = new Set(['ankara_gown', 'traditional_gown', 'buba', 'buba_iro', 'boubou', 'royal_dress', 'ankara_shirt']);

/** A person's own numbers, the same every time they are seen */
const roll = (id: number, salt: number): number => {
  let h = (Math.imul(id | 0, 2654435761) ^ Math.imul(salt, 1597334677)) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 3266489909) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
export const rollOf = roll;
const pick = <T,>(list: readonly T[], r: number): T => list[Math.min(list.length - 1, Math.floor(r * list.length))];

const shade = (tone: number, painted: number): number => Math.min(1.7, 1.12 * (tone / painted) ** 0.62);

const second = (c: THREE.Color, r: number): THREE.Color => {
  const hsl = { h: 0, s: 0, l: 0 };
  c.getHSL(hsl);
  return new THREE.Color().setHSL((hsl.h + 0.32 + r * 0.36) % 1, 0.75, 0.42);
};

function printOf(look: StreetLook, native: boolean, r: number): { print: number; pattern?: PatternStyle } {
  const pattern = look.styles?.top?.pattern;
  switch (pattern?.kind) {
    case 'ankara':
      return { print: pick(ANKARA, r), pattern };
    case 'stripes':
    case 'pinstripe':
      return { print: native ? 6 : 9, pattern };
    case 'check':
      return { print: 7, pattern };
    case 'camo':
      return { print: 8, pattern };
    default:
      return { print: PRINTED.has(look.outfit ?? '') ? (look.outfit?.startsWith('buba') && r < 0.4 ? 6 : pick(ANKARA, r)) : 0 };
  }
}

const hsl = { h: 0, s: 0, l: 0 };
/** Cloth that has been worn and washed: nobody in a crowd is in pure dye, and no two reds are the same red */
function washed(c: THREE.Color, r: number): THREE.Color {
  c.getHSL(hsl, THREE.SRGBColorSpace);
  return c.setHSL(hsl.h + (r - 0.5) * 0.025, hsl.s * (0.5 + 0.32 * r), THREE.MathUtils.clamp(hsl.l * (0.86 + 0.24 * ((r * 7.3) % 1)), 0.05, 0.9), THREE.SRGBColorSpace);
}

/** The face and the clothes for this person's look */
export function castFor(look: StreetLook, id: number, own?: string): CastMember {
  const female = look.gender === 'female';
  const outfit = look.outfit ?? '';
  const face = roll(id, 1), cut = roll(id, 2), third = roll(id, 3);
  let body: string;
  let head: string;
  if (female) {
    const bottom = look.bottom ?? '';
    body = pick(WOMENS[outfit] ?? ['f_blouse', 'f_tee', 'f_strap', 'f_knit'], cut);
    // (some women cover their hair: the scarf and tunic for a long skirt)
    if (LONG_SKIRTS.has(bottom) && !WOMENS[outfit]?.includes('f_gown')) body = roll(id, 4) < 0.4 ? 'f_tunic' : 'f_maxi';
    else if (SKIRTS.has(bottom) && ['f_blouse', 'f_tee', 'f_tee2', 'f_strap'].includes(body)) body = body === 'f_blouse' ? 'f_blouseskirt' : cut < 0.3 ? 'f_knit' : 'f_teeskirt';
    head = pick(WOMEN, face);
    // The scarf comes with its own long tunic, and the abaya with its own face
    if (body === 'f_tunic') head = 'f6';
    if (body === 'f_abaya') head = 'f9';
  } else {
    body = pick(MENS[outfit] ?? ['m_tee', 'm_shirt2', 'm_denim', 'm_shirt3', 'm_hoodie'], cut);
    if (SHORTS.has(look.bottom ?? '')) {
      if (body === 'm_tee' || body === 'm_tee2') body = 'm_teeshorts';
      else if (body === 'm_shirt3') body = 'm_polo';
    }
    head = pick(MEN, face);
    if (body === 'm_scrubs') head = pick(CLOSE, face);
  }
  if (own && (female ? body !== 'f_tunic' && body !== 'f_abaya' : body !== 'm_scrubs')) head = own;
  const hat = body === 'f_tunic' || body === 'f_abaya' || body === 'm_scrubs' || body === 'f_pilot' ? undefined : hatFor(look, female, outfit, roll(id, 6));
  const top = new THREE.Color(look.styles?.top?.colour ?? look.outfitColor ?? 0xf8fafc);
  const legs = new THREE.Color(look.styles?.bottom?.colour ?? look.trousersColor ?? 0x1e293b);
  if (!own) {
    if (!look.styles?.top?.colour) washed(top, roll(id, 7));
    if (!look.styles?.bottom?.colour) washed(legs, roll(id, 8));
  }
  const whole = NATIVE.has(outfit) || body === 'f_gown';
  const { print, pattern } = printOf(look, whole, third);
  const tone = new THREE.Color(look.skinTone || (female ? '#7a4b33' : '#5c3a28'));
  const who: CastMember = {
    gender: female ? 'female' : 'male',
    head,
    body,
    // (the darkest and the lightest drawn in a little, so that a face reads in the shade and in the sun)
    skin: new THREE.Color(shade(tone.r, PAINTED.r), shade(tone.g, PAINTED.g), shade(tone.b, PAINTED.b)),
    top,
    bottom: legs,
    second: pattern?.colour2 ? new THREE.Color(pattern.colour2) : look.secondColor !== undefined ? new THREE.Color(look.secondColor) : second(top, third),
    third: pattern?.colour3 ? new THREE.Color(pattern.colour3) : new THREE.Color(roll(id, 5) < 0.5 ? 0xf3ead2 : 0x15100c),
    print,
  };
  if (hat) {
    const colour = new THREE.Color(look.styles?.hat?.colour ?? (hat === 'h_hardhat' ? 0xf8fafc : look.hatColor ?? (hat.startsWith('h_gele') ? look.styles?.top?.pattern?.colour2 ?? 0xd4a017 : look.outfitColor ?? 0x7f1d1d)));
    who.hat = { piece: hat, who: { ...who, top: colour, print: 0 } };
  }
  return who;
}

function hatFor(look: StreetLook, female: boolean, outfit: string, r: number): string | undefined {
  switch (look.hat) {
    case 'gele':
      return female ? (r < 0.6 ? 'h_gele1' : 'h_gele2') : undefined;
    case 'fila':
    case 'fila_cream':
      return female ? undefined : 'h_fila';
    case 'kufi':
    case 'beanie':
    case 'igbo_red_cap':
      return female ? 'h_cap_f' : 'h_kufi';
    case 'cap':
    case 'bucket_hat':
      return female ? 'h_cap_f' : 'h_cap_m';
    case 'hardhat':
      return female ? 'h_cap_f' : 'h_hardhat';
    default:
      if (female) return undefined;
      return outfit === 'engineer_vest' ? 'h_hardhat' : outfit === 'agbada' && !look.hat ? 'h_fila' : undefined;
  }
}

/** The faces someone can choose for themselves, and the hair on them */
export const FACES: Record<'male' | 'female', Array<{ id: string; label: string; hair: string[] }>> = {
  male: [
    { id: 'm1', label: 'Low cut', hair: ['low_cut', 'high_top', 'cornrows'] },
    { id: 'm2', label: 'Fade', hair: ['fade', 'waves'] },
    { id: 'm3', label: 'Afro', hair: ['afro', 'twists', 'dreads'] },
    { id: 'm9', label: 'Buzz', hair: ['buzz'] },
    { id: 'm8', label: 'Side part', hair: [] },
    { id: 'm7', label: 'Bald', hair: ['bald'] },
    { id: 'm5', label: 'Full beard', hair: [] },
    { id: 'm4', label: 'Goatee', hair: [] },
    { id: 'm6', label: 'Elder', hair: [] },
  ],
  female: [
    { id: 'f2', label: 'Bob', hair: ['low_cut', 'bob_wig'] },
    { id: 'f1', label: 'Bun', hair: ['bun', 'cornrows', 'bantu_knots'] },
    { id: 'f3', label: 'Afro', hair: ['afro', 'twists'] },
    { id: 'f4', label: 'Long with a fringe', hair: ['long_wig'] },
    { id: 'f7', label: 'Long', hair: ['box_braids', 'dreads'] },
    { id: 'f5', label: 'Short', hair: [] },
    { id: 'f8', label: 'Ponytail', hair: ['ponytail'] },
  ],
};
/** The face kept in a player's look, or the one nearest the hair they had chosen before faces could be */
export function faceOf(gender: 'male' | 'female', face?: string, hair?: string): string {
  const list = FACES[gender];
  return (list.find((f) => f.id === face) ?? list.find((f) => hair && f.hair.includes(hair)) ?? list[0]).id;
}

/** What is drawn until someone's own pieces have come: loaded with the first of the game */
export const FIRST: Record<'male' | 'female', { heads: string[]; bodies: string[] }> = {
  male: { heads: ['m1', 'm2'], bodies: ['m_tee', 'm_shirt', 'm_kaftan'] },
  female: { heads: ['f1', 'f2'], bodies: ['f_blouse', 'f_gown'] },
};
/** Loaded quietly after that, the ones most often seen first */
export const COMMON = ['m9', 'm7', 'f3', 'f5', 'm_shirt2', 'm_shirt3', 'f_tee', 'f_dress', 'm_tee2', 'h_gele1', 'h_cap_m', 'h_kufi', 'm_denim', 'f_party', 'f8', 'm3'];
