import type { StreetLook } from '../graphics/people/SkinnedCharacter';
import type { HumanConfig } from '../graphics/HumanMeshBuilder';
import type { Voice } from './Stage';

/** The people of Nine Keys: how each one is named on the screen, and how they dress. All of them made for this game */
export const VOICE = {
  you: { name: 'You', colour: '#7dd3fc' },
  dupe: { name: 'Dupe No-Change', colour: '#facc15' },
  skido: { name: 'Skido', colour: '#fb923c' },
  iya: { name: 'Woman with soup', colour: '#a3e635' },
  office: { name: 'Man in a tie', colour: '#cbd5e1' },
  back: { name: 'Back seat', colour: '#f9a8d4' },
  baba: { name: 'Baba Ramota', colour: '#a3e635' },
  amara: { name: 'Nurse Amara', colour: '#5eead4' },
  danladi: { name: 'Alhaji Danladi', colour: '#fcd34d' },
  tunde: { name: 'Tunde from London', colour: '#c4b5fd' },
  blessing: { name: 'Blessing', colour: '#f9a8d4' },
  ini: { name: 'Corper Ini', colour: '#86efac' },
  pastor: { name: 'Pastor Goodnews', colour: '#fdba74' },
  kofo: { name: 'Madam Kofo', colour: '#e879f9' },
  chief: { name: 'Chief Sure-Deal', colour: '#f87171' },
  driver: { name: "Chief's driver", colour: '#94a3b8' },
} satisfies Record<string, Voice>;

export const LOOK = {
  dupe: { face: 'f2', gender: 'female', skinTone: '#5a3420', outfit: 'casual_tee', outfitColor: 0xdc2626, bottom: 'jeans', trousersColor: 0x1e3a5f, shoes: 'sneakers', shoeColor: 0xf8fafc, hat: 'cap', hatColor: 0xfacc15 },
  skido: { face: 'm3', gender: 'male', skinTone: '#4a2c1d', outfit: 'casual_tee', outfitColor: 0x16a34a, bottom: 'shorts', trousersColor: 0x44403c, shoes: 'sandals', shoeColor: 0x1c1917 },
  baba: { face: 'm7', gender: 'male', skinTone: '#5b3a26', hairColor: '#d6d3d1', outfit: 'kaftan', outfitColor: 0xe7e5e4, bottom: 'chinos', trousersColor: 0xe7e5e4, shoes: 'sandals', shoeColor: 0x44403c, hat: 'fila', hatColor: 0x7f1d1d },
  blessing: { face: 'f3', gender: 'female', skinTone: '#8a5a3c', outfit: 'casual_tee', outfitColor: 0xec4899, bottom: 'jeans_slim', trousersColor: 0x111827, shoes: 'sneakers', shoeColor: 0xffffff },
  kofo: { face: 'f1', gender: 'female', skinTone: '#6b4226', outfit: 'ankara_gown', outfitColor: 0x7e22ce, secondColor: 0xfacc15, shoes: 'heels', shoeColor: 0xfacc15, hat: 'gele', hatColor: 0xfacc15 },
  chief: { face: 'm6', gender: 'male', skinTone: '#4a2c1d', outfit: 'agbada', outfitColor: 0x6b1d3a, styles: { top: { pattern: { kind: 'stripes', colour2: '#d4a017', colour3: '#f3ead2' } } }, bottom: 'chinos', trousersColor: 0x6b1d3a, shoes: 'loafers', shoeColor: 0x111111, hat: 'fila', hatColor: 0xb91c1c },
  danladi: { face: 'm8', gender: 'male', skinTone: '#4a2c1d', outfit: 'kaftan', outfitColor: 0x0b5c8a, bottom: 'chinos', trousersColor: 0x0b5c8a, shoes: 'sandals', shoeColor: 0x44403c, hat: 'kufi', hatColor: 0xf8fafc },
} satisfies Record<string, StreetLook & { face?: string }>;

type Look = Omit<HumanConfig, 'username'>;
export const EXTRA = {
  amara: { gender: 'female', skinTone: '#7a4e34', outfit: 'nurse_scrubs', outfitColor: 0x0d9488, hairstyle: 'bun' },
  tunde: { gender: 'male', skinTone: '#6b4226', outfit: 'lecturer_suit', outfitColor: 0x334155, hairstyle: 'fade', hasShades: true },
  ini: { gender: 'female', skinTone: '#5b3a26', outfit: 'casual_tee', outfitColor: 0xf8fafc, trousersColor: 0x4d6b3a, hairstyle: 'short_crop', hat: 'cap', hatColor: 0x4d6b3a },
  pastor: { gender: 'male', skinTone: '#4a2c1d', outfit: 'lecturer_suit', outfitColor: 0x111827, hairstyle: 'short_crop', hasTie: true },
  him: { gender: 'male', skinTone: '#6b4226', outfit: 'polo_shirt', outfitColor: 0x2563eb, hairstyle: 'fade' },
  her: { gender: 'female', skinTone: '#8a5a3c', outfit: 'blue_dress', outfitColor: 0xf59e0b, hairstyle: 'braids' },
} as unknown as Record<'amara' | 'tunde' | 'ini' | 'pastor' | 'him' | 'her', Look>;
