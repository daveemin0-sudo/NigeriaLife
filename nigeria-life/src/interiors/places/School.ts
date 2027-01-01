import * as THREE from 'three';
import type { Builder } from '../../world/kit/ArchKit';
import { soft } from '../../world/kit/SoftKit';
import type { StreetLook } from '../../graphics/people/SkinnedCharacter';

import type { PlaceHost } from '../../destinations/PlaceActions';
import { Sequence, steps } from '../../interactions/Sequence';
import type { PlaceSpec, PlaceInterior, StationChoice } from './PlaceInterior';
import { M, signMesh } from '../airport/TerminalKit';
import { realFloor, relight } from '../mall/MallKit';
import { MallCrowd, MallPlayer } from '../mall/MallCrowd';
import { addSeats, type Seat } from './PlaceSeats';
import { EventClock } from './LiveEvents';
import { Figure } from './Worship';
import { chair, coffeeTable, loungeSofa, officeChair, officeDesk, plasticChair, pottedPlant, serviceCounter, slatBench } from './RoomFurniture';

/**
 * A private school in Lagos, inside, as one is: the gate court with the notice boards and the
 * trophies, the long open corridor, and off it the classrooms. JSS2 sits two to a wooden desk with
 * its bench; SS2 at single desks; both face a chalkboard in its frame with the lesson on it, the
 * teacher walking up and down in front, the children in uniform answering. Beyond them the library
 * and the computer room. Across the corridor, the staff room and the admissions office on one side,
 * the sick bay and the tuck shop on the other.
 *
 * All of it is used: a free place in class can be sat in and the teacher's question answered (the
 * lesson changes through the day), a book read in the library, an hour spent on the computers, a
 * plaster got at the sick bay, a meat pie at break, the fees asked about; and the head teacher
 * takes on teachers, whose shift is a real lesson to SS2 (see PlaceJobs).
 */

const W = 19;
const L = 14;
const H = 3.6;
/** The back rooms' front wall, and the front rooms' back wall: the corridor is between */
const BACK = -2.2;
const FRONT = 2.2;
/** Where the back rooms are divided: JSS2, SS2, the library and computers */
const DIV_A = -7.2;
const DIV_B = 5.0;
/** The front rooms: offices to the left of this, the sick bay and shop to the right of that */
const OFFICE = -6.2;
const SHOP = 6.2;
/** SS2's desks, facing the board on the back wall */
const SS2_X = [-5.6, -3.7, -1.8, 0.1, 2.0];
const SS2_Z = [-9.0, -7.3, -5.6, -3.9];
/** JSS2's desks, two to each */
const JSS_X = [-17.0, -14.0, -11.0];
const JSS_Z = [-8.9, -7.0, -5.1];
/** The computers: a row along the right wall, and where the readers sit */
const PCS = [-11.4, -9.6, -7.8, -6.0, -4.2];
/** Where SS2's teacher works, for the teaching job */
export const SCHOOL_BOARD: [number, number] = [-1.8, -12.6];
export const SCHOOL_TEACHER_DESK: [number, number] = [2.4, -11.6];

type Side = [number, number];
const taken = (i: number) => i % 5 !== 2;

function ss2Seats(): Seat[] {
  const out: Seat[] = [];
  SS2_Z.forEach((z, r) => SS2_X.forEach((x) => out.push({ x, z: z + 0.62, yaw: Math.PI, top: 0.46, group: `ss2_${r}`, from: [x + 0.8, z + 0.62] })));
  return out;
}
function jssSeats(): Seat[] {
  const out: Seat[] = [];
  JSS_Z.forEach((z, r) => JSS_X.forEach((x) => [-0.32, 0.32].forEach((t) => out.push({ x: x + t, z: z + 0.56, yaw: Math.PI, top: 0.44, group: `jss_${r}`, from: [x + (t < 0 ? -1.0 : 1.0), z + 0.56] }))));
  return out;
}
const SS2 = ss2Seats();
const JSS = jssSeats();
const SS2_TAKEN = SS2.filter((_, i) => taken(i));
const JSS_TAKEN = JSS.filter((_, i) => taken(i + 1));
const PC_SEATS: Seat[] = PCS.map((z) => ({ x: W - 1.75, z, yaw: Math.PI / 2, top: 0.46, group: 'computers', from: [W - 2.7, z] as Side }));
const READ_SEATS: Seat[] = [[8.6, -8.2, 0], [10.0, -8.2, 0], [8.6, -5.6, Math.PI], [10.0, -5.6, Math.PI]].map(([x, z, yaw]) => ({ x, z, yaw, top: 0.46, group: 'library', from: [x + (x < 9 ? -0.8 : 0.8), z] as Side }));
const PARENTS: Seat[] = [-0.64, 0, 0.64].map((t) => ({ x: -13.2 + t, z: 12.2, yaw: Math.PI, top: 0.46, group: 'waiting' }));
const ADMIT: Seat = { x: -9.6, z: 8.0, yaw: Math.PI, top: 0.46, group: 'admissions', from: [-8.7, 8.0] };

export interface SchoolLook {
  key: string;
  name: string;
  district: string;
  motto: string;
  /** The school colour (the dado, the skirts and trousers, the crest) and a second one (ties, trims) */
  colour: number;
  accent: number;
  /** The fees the admissions officer quotes */
  fees: string;
  form: number;
  admissions: { name: string; gender: 'male' | 'female' };
  /** What the admissions officer says the school is known for */
  pride: string;
  teacher: { name: string; gender: 'male' | 'female' };
  jssTeacher: string;
}

const hex = (c: number) => `#${c.toString(16).padStart(6, '0')}`;
const shade = (c: number, by: number) => new THREE.Color(c).multiplyScalar(by).getHex();
const item = (id: string, name: string, icon: string, price: number, boost?: number): NonNullable<StationChoice['item']> => ({ id, name, icon, price, category: boost ? 'food' : 'document', usable: !!boost, description: name, ...(boost ? { energyRestore: boost } : {}) });
const need = (changes: Record<string, number>) => (backend: { modifyNeed(n: never, v: number): void }) => { for (const [k, v] of Object.entries(changes)) backend.modifyNeed(k as never, v); };

// --- The lessons -----------------------------------------------------------------------------------

interface Question { ask: string; answers: [string, string, string]; right: number; after: string }
interface Lesson { subject: string; board: string; lines: string[]; questions: Question[] }
const LESSONS: Lesson[] = [
  { subject: 'MATHEMATICS', board: '2x + y = 7   ·   x − y = 2', lines: ['Add the two equations together, class.', 'So 3x is nine. What is x?', 'Show your working. No working, no marks.'], questions: [
    { ask: 'If 2x + y = 7 and x − y = 2, what is x?', answers: ['2', '3', '4'], right: 1, after: 'Add them: 3x = 9, so x is 3.' },
    { ask: 'A trader buys a bag for ₦80,000 and sells it for ₦92,000. What is the profit per cent?', answers: ['12%', '15%', '18%'], right: 1, after: '12,000 over 80,000 is 15 per cent.' },
    { ask: 'What is the sum of the angles in a triangle?', answers: ['90°', '180°', '360°'], right: 1, after: 'Always 180 degrees.' },
  ] },
  { subject: 'ENGLISH LANGUAGE', board: 'Concord: the subject agrees with its verb', lines: ['Neither of the boys IS here. Not "are".', 'Write five sentences of your own.', 'Who can give me another example?'], questions: [
    { ask: 'Choose the correct one.', answers: ['Each of the girls have a book', 'Each of the girls has a book', 'Each of the girls having a book'], right: 1, after: '"Each" is singular: each of the girls has.' },
    { ask: 'Who wrote "Things Fall Apart"?', answers: ['Wole Soyinka', 'Chinua Achebe', 'Cyprian Ekwensi'], right: 1, after: 'Chinua Achebe, 1958.' },
    { ask: 'What is the plural of "child"?', answers: ['Childs', 'Childrens', 'Children'], right: 2, after: 'Children. Never "childrens".' },
  ] },
  { subject: 'BASIC SCIENCE', board: 'Photosynthesis: light + water + carbon dioxide', lines: ['The leaf is the kitchen of the plant.', 'What gas does it give out? Oxygen!', 'Draw and label it, not smaller than half a page.'], questions: [
    { ask: 'Which gas do plants give out in photosynthesis?', answers: ['Oxygen', 'Nitrogen', 'Carbon dioxide'], right: 0, after: 'Oxygen, which we breathe.' },
    { ask: 'At sea level, water boils at…', answers: ['90 °C', '100 °C', '120 °C'], right: 1, after: 'One hundred degrees Celsius.' },
    { ask: 'Which insect spreads malaria?', answers: ['The housefly', 'The female Anopheles mosquito', 'The tsetse fly'], right: 1, after: 'The female Anopheles. Sleep under a net.' },
  ] },
  { subject: 'CIVIC EDUCATION', board: 'Rights and duties of a citizen', lines: ['Nigeria has thirty-six states and the FCT.', 'A right comes with a duty, always.', 'Who makes the laws? The legislature.'], questions: [
    { ask: 'How many states has Nigeria, besides the FCT?', answers: ['30', '36', '37'], right: 1, after: 'Thirty-six, and the FCT.' },
    { ask: 'Nigeria became independent in…', answers: ['1957', '1960', '1963'], right: 1, after: 'The first of October, 1960.' },
    { ask: 'Which arm of government makes the laws?', answers: ['The executive', 'The judiciary', 'The legislature'], right: 2, after: 'The legislature: the National Assembly.' },
  ] },
  { subject: 'ECONOMICS', board: 'Demand falls as the price rises', lines: ['When tomato is dear, what does Mama do? She buys less.', 'That is the law of demand.', 'Draw the curve. Label both axes.'], questions: [
    { ask: 'If the price of rice rises and nothing else changes, people will buy…', answers: ['More of it', 'Less of it', 'The same'], right: 1, after: 'Less. That is the law of demand.' },
    { ask: 'What do we call a general rise in prices?', answers: ['Inflation', 'Deflation', 'Taxation'], right: 0, after: 'Inflation.' },
    { ask: 'The bank of all the banks in Nigeria is…', answers: ['The CBN', 'The NDIC', 'The NSE'], right: 0, after: 'The Central Bank of Nigeria.' },
  ] },
];
const lessonAt = (hour: number): Lesson => LESSONS[Math.floor(Math.max(0, hour - 8)) % LESSONS.length];

// --- The building ------------------------------------------------------------------------------------

/** A wall as in a Nigerian school: the dado in the school colour, cream above it, louvre windows in steel frames, doorways left open */
function wall(b: Builder, x0: number, x1: number, z: number, colour: number, doors: number[]): void {
  const cuts = [x0, ...doors.flatMap((d) => [d - 0.65, d + 0.65]), x1];
  for (let i = 0; i < cuts.length; i += 2) {
    const a = cuts[i];
    const c = cuts[i + 1];
    if (c - a < 0.05) continue;
    const x = (a + c) / 2;
    const w = c - a;
    b.box(colour, w, 0.75, 0.16, x, 0, z).box(0xf3ead2, w, 0.3, 0.16, x, 0.75, z, { solid: false });
    b.box(0x9aa3ad, w, 0.05, 0.2, x, 1.05, z, { solid: false });
    b.occupy(a, c, z - 0.1, z + 0.1, 1.1);
    // The window frames over it: thin steel, louvres at a slant, the lintel
    const bays = Math.max(1, Math.round(w / 1.5));
    for (let k = 0; k <= bays; k++) b.box(0x64748b, 0.04, 1.15, 0.05, a + (k * w) / bays, 1.1, z, { solid: false });
    for (let k = 0; k < bays; k++) for (let r = 0; r < 5; r++) b.box(0xc7e0ea, w / bays - 0.08, 0.012, 0.14, a + ((k + 0.5) * w) / bays, 1.22 + r * 0.2, z, { pitch: 0.7, solid: false });
    b.box(0xf3ead2, w, 0.22, 0.16, x, 2.25, z, { solid: false });
  }
  // A door frame and its leaf, open against the wall
  for (const d of doors) {
    for (const s of [-1, 1]) b.box(0x5b3a1e, 0.08, 2.3, 0.2, d + s * 0.65, 0, z, { solid: false });
    b.box(0x5b3a1e, 1.38, 0.1, 0.2, d, 2.25, z, { solid: false });
  }
}

/** A wall along z, low, so the rooms either side of it are both seen */
function partition(b: Builder, x: number, z0: number, z1: number, colour: number): void {
  const d = z1 - z0;
  b.box(colour, 0.16, 0.75, d, x, 0, (z0 + z1) / 2).box(0xf3ead2, 0.16, 0.6, d, x, 0.75, (z0 + z1) / 2, { solid: false }).box(0x9aa3ad, 0.2, 0.05, d, x, 1.35, (z0 + z1) / 2, { solid: false });
  b.occupy(x - 0.1, x + 0.1, z0, z1, 1.4);
}

/** The chalkboard: a black board in a wooden frame with its tray, the duster and the chalk on it */
function chalkboard(b: Builder, x: number, w: number): void {
  b.box(0x5b3a1e, w + 0.24, 1.6, 0.06, x, 0.85, -L + 0.14, { solid: false }).box(0x14342a, w, 1.36, 0.03, x, 0.97, -L + 0.18, { solid: false });
  b.box(0x5b3a1e, w, 0.05, 0.16, x, 0.83, -L + 0.24, { solid: false }).box(0xf8fafc, 0.1, 0.03, 0.03, x - 0.6, 0.88, -L + 0.26, { solid: false }).box(0xfde68a, 0.1, 0.03, 0.03, x - 0.4, 0.88, -L + 0.26, { solid: false }).box(0x92400e, 0.2, 0.06, 0.08, x + 0.5, 0.88, -L + 0.26, { solid: false });
}

/** A single school desk: a sloped top with a shelf under it, on steel legs */
function singleDesk(b: Builder, x: number, z: number): void {
  b.shape(0xb98a52, soft(0.72, 0.035, 0.5, 0.014, 2), x, 0.73, z, { pitch: 0.07 });
  b.box(0x8a6238, 0.64, 0.02, 0.42, x, 0.58, z, { solid: false });
  for (const s of [-1, 1]) for (const t of [-0.2, 0.2]) b.cylinder(0x374151, 0.016, 0.72, x + s * 0.31, 0, z + t, { sides: 6, solid: false });
  b.shape(0xfafaf9, soft(0.2, 0.012, 0.28, 0.004, 1), x - 0.12, 0.757, z + 0.02).shape([0xdc2626, 0x1d4ed8, 0x15803d][Math.abs(Math.round(x * 3 + z)) % 3], soft(0.18, 0.02, 0.24, 0.006, 1), x + 0.18, 0.757, z);
  b.occupy(x - 0.36, x + 0.36, z - 0.25, z + 0.25, 0.75);
}

/** The old kind: a wooden desk for two with its bench joined on */
function doubleDesk(b: Builder, x: number, z: number): void {
  const wood = 0x9a6b3a;
  b.shape(wood, soft(1.36, 0.04, 0.44, 0.014, 2), x, 0.72, z, { pitch: 0.12 }).box(shade(wood, 0.85), 1.3, 0.02, 0.36, x, 0.56, z, { solid: false });
  for (const s of [-1, 1]) {
    b.box(shade(wood, 0.75), 0.05, 0.7, 0.4, x + s * 0.62, 0, z, { solid: false }).box(shade(wood, 0.75), 0.05, 0.06, 0.8, x + s * 0.62, 0.08, z + 0.3, { solid: false }).box(shade(wood, 0.75), 0.05, 0.42, 0.3, x + s * 0.62, 0, z + 0.58, { solid: false });
  }
  b.shape(shade(wood, 1.1), soft(1.36, 0.045, 0.4, 0.014, 2), x, 0.4375, z + 0.56);
  b.shape(shade(wood, 1.05), soft(1.36, 0.22, 0.035, 0.012, 2), x, 0.74, z + 0.8);
  for (const s of [-1, 1]) b.box(shade(wood, 0.75), 0.05, 0.42, 0.05, x + s * 0.62, 0.42, z + 0.8, { solid: false });
  for (const t of [-0.32, 0.32]) b.shape(0xfafaf9, soft(0.2, 0.012, 0.26, 0.004, 1), x + t, 0.75, z);
  b.occupy(x - 0.68, x + 0.68, z - 0.22, z + 0.22, 0.75);
  b.occupy(x - 0.68, x + 0.68, z + 0.38, z + 0.82, 0.6);
}

function teacherDesk(b: Builder, x: number, z: number, accent: number): void {
  b.shape(0x6b4423, soft(1.5, 0.05, 0.75, 0.016, 2), x, 0.755, z).box(0x57371c, 1.4, 0.4, 0.04, x, 0.33, z + 0.3, { solid: false });
  for (const s of [-1, 1]) b.box(0x57371c, 0.4, 0.72, 0.66, x + s * 0.52, 0, z, { solid: false });
  for (let i = 0; i < 4; i++) b.shape([0xfafaf9, accent, 0xfafaf9, 0x1d4ed8][i], soft(0.26, 0.03, 0.34, 0.006, 1), x - 0.4, 0.795 + i * 0.03, z);
  b.cylinder(0xdc2626, 0.05, 0.12, x + 0.45, 0.78, z + 0.1, { sides: 10, solid: false }).dome(0xfacc15, 0.07, x + 0.2, 0.78, z - 0.1);
  b.occupy(x - 0.75, x + 0.75, z - 0.38, z + 0.38, 0.8);
}

export function school(look: SchoolLook): PlaceSpec {
  const uniform = (i: number): StreetLook => {
    const female = i % 2 === 1;
    return {
      gender: female ? 'female' : 'male', skinTone: ['#5c3a28', '#6f4630', '#4a2c1d', '#7a4b33'][i % 4], hairColor: '#0b0908',
      outfit: 'button_shirt', outfitColor: 0xf8fafc, bottom: female ? 'pencil_skirt' : 'trousers', trousersColor: look.colour, shoeColor: 0x111827, shoes: female ? 'loafers' : 'oxfords',
    };
  };

  function build(b: Builder, group: THREE.Group): void {
    const c = look.colour;
    const signs = new THREE.Group();
    const sign = (lines: string[], w: number, h: number, x: number, y: number, z: number, yaw: number, bg = '#f8fafc', fg = '#0f172a') => {
      const s = signMesh(lines, w, h, { bg, fg, density: 130, accent: hex(look.accent) });
      s.position.set(x, y, z);
      s.rotation.y = yaw;
      signs.add(s);
    };
    // The corridor: a strip of darker terrazzo, its pillars, the names over the doors
    b.shape(shade(c, 0.9), soft(2 * W - 0.4, 0.016, 0.14, 0.004, 1), 0, 0.008, BACK + 0.4).shape(shade(c, 0.9), soft(2 * W - 0.4, 0.016, 0.14, 0.004, 1), 0, 0.008, FRONT - 0.4);
    wall(b, -W + 0.15, DIV_A, BACK, c, [-9.2]);
    wall(b, DIV_A, DIV_B, BACK, c, [3.6]);
    wall(b, DIV_B, W - 0.15, BACK, c, [6.8]);
    partition(b, DIV_A, -L + 0.2, BACK, c);
    partition(b, DIV_B, -L + 0.2, BACK, c);
    wall(b, -W + 0.15, OFFICE, FRONT, c, [-7.6, -16.4]);
    wall(b, SHOP, W - 0.15, FRONT, c, [8.0, 16.6]);
    partition(b, OFFICE, FRONT, L - 0.4, c);
    partition(b, SHOP, FRONT, L - 0.4, c);
    partition(b, -12.2, FRONT, 6.4, c);
    partition(b, 12.2, FRONT, 6.4, c);
    for (const x of [-12.5, -3, 3, 12.5]) b.box(0xf3ead2, 0.34, 2.5, 0.34, x, 0, FRONT).box(c, 0.38, 0.8, 0.38, x, 0, FRONT, { solid: false });
    for (const [text, x, z] of [['JSS 2', -9.2, BACK], ['SS 2', 3.6, BACK], ['LIBRARY · ICT', 6.8, BACK]] as const) sign([text], 1.3, 0.3, x, 2.62, z + 0.1, 0, hex(c), '#ffffff');

    // SS2: the chalkboard, the teacher's table, single desks and chairs
    chalkboard(b, SCHOOL_BOARD[0], 4.6);
    teacherDesk(b, SCHOOL_TEACHER_DESK[0], SCHOOL_TEACHER_DESK[1], look.accent);
    chair(b, SCHOOL_TEACHER_DESK[0], SCHOOL_TEACHER_DESK[1] - 0.75, 0, c);
    SS2_Z.forEach((z) => SS2_X.forEach((x) => { singleDesk(b, x, z); chair(b, x, z + 0.62, Math.PI, 0xb98a52, 0x374151); }));
    b.cylinder(0x64748b, 0.18, 0.36, 4.4, 0, -13.2, { sides: 12, topRadius: 0.22 });
    b.shape(0x6b4423, soft(0.9, 1.5, 0.45, 0.02, 2), 4.3, 0.78, -4.0);
    b.occupy(3.85, 4.75, -4.25, -3.75, 1.5);
    // JSS2: the board, the old double desks
    chalkboard(b, -13.6, 4.2);
    teacherDesk(b, -9.0, -11.4, look.accent);
    chair(b, -9.0, -12.15, 0, c);
    JSS_Z.forEach((z) => JSS_X.forEach((x) => doubleDesk(b, x, z)));
    // Charts on the partitions and the side wall
    sign(['MAP OF NIGERIA', '36 states and the FCT'], 2.2, 1.1, -W + 0.2, 1.9, -9.5, Math.PI / 2);
    sign(['TIME TABLE', 'Maths · English · Science · Civic · Break'], 2.2, 1.1, -W + 0.2, 1.9, -6.2, Math.PI / 2);
    sign(['WORDS OF THE WEEK', 'diligence · honesty · courage'], 1.7, 0.7, -17.6, 1.7, -L + 0.2, 0);
    sign(['PERIODIC TABLE', 'H He Li Be B C N O F Ne'], 1.6, 0.8, 3.6, 2.0, -L + 0.2, 0);

    // The library: bookcases on the back wall, a reading table; the computers along the right wall
    for (let k = 0; k < 4; k++) {
      const x = 6.4 + k * 1.75;
      b.box(0x6b4423, 1.6, 2.2, 0.06, x, 0, -L + 0.2, { solid: false });
      for (const s of [-1, 1]) b.box(0x57371c, 0.05, 2.2, 0.38, x + s * 0.8, 0, -L + 0.36, { solid: false });
      for (let r = 0; r < 4; r++) {
        b.box(0x57371c, 1.6, 0.04, 0.36, x, 0.12 + r * 0.54, -L + 0.36, { solid: false });
        for (let i = 0; i < 13; i++) b.box([0x7f1d1d, 0x1e3a8a, 0x14532d, 0xb45309, 0x6b21a8, 0x0f766e][(i * 5 + r + k) % 6], 0.1, 0.34 + ((i * 7 + r) % 4) * 0.03, 0.24, x - 0.72 + i * 0.12, 0.16 + r * 0.54, -L + 0.36, { solid: false });
      }
      b.occupy(x - 0.85, x + 0.85, -L, -L + 0.6, 2.2);
    }
    b.shape(0xb98a52, soft(3.2, 0.05, 1.3, 0.02, 2), 9.3, 0.745, -6.9);
    for (const s of [-1, 1]) for (const t of [-1, 1]) b.cylinder(0x57371c, 0.035, 0.72, 9.3 + s * 1.4, 0, -6.9 + t * 0.5, { sides: 8, solid: false });
    b.occupy(7.7, 10.9, -7.55, -6.25, 0.77);
    b.shape(0xfafaf9, soft(0.42, 0.02, 0.3, 0.006, 1), 8.6, 0.78, -7.2).shape(0xfafaf9, soft(0.42, 0.02, 0.3, 0.006, 1), 10.0, 0.78, -6.6);
    for (const s of READ_SEATS) chair(b, s.x, s.z, s.yaw, 0xb98a52, 0x374151);
    serviceCounter(b, 7.2, -3.8, 2.2, 0x6b4423, 0xe7e5e4, 0.6, 0.95);
    b.shape(0xd6d3d1, soft(0.75, 0.05, 9.2, 0.016, 2), W - 0.75, 0.735, -7.8);
    b.occupy(W - 1.15, W - 0.2, -12.4, -3.2, 0.78);
    for (const z of [-12.2, -8.6, -5.0, -3.4]) b.box(0x6b7280, 0.6, 0.71, 0.05, W - 0.75, 0, z, { solid: false });
    for (const z of PCS) {
      b.shape(0x111827, soft(0.05, 0.42, 0.62, 0.014, 2), W - 0.6, 1.02, z).box(0x2563eb, 0.01, 0.34, 0.54, W - 0.64, 0.86, z, { glow: true, solid: false });
      b.cylinder(0x1f2937, 0.09, 0.02, W - 0.6, 0.76, z, { sides: 12, solid: false }).box(0x1f2937, 0.04, 0.1, 0.06, W - 0.6, 0.76, z, { solid: false });
      b.shape(0x1f2937, soft(0.15, 0.02, 0.42, 0.006, 1), W - 0.98, 0.77, z);
      officeChair(b, W - 1.75, z, Math.PI / 2, 0x1e3a8a);
    }

    // Admissions: the desk and its visitor's chair, the crest and the name, the parents' sofa
    officeDesk(b, -9.6, 6.6, 0xd9c7a3);
    chair(b, ADMIT.x, ADMIT.z, ADMIT.yaw, c);
    loungeSofa(b, -13.2, 12.3, 3, Math.PI, c, shade(c, 1.25));
    coffeeTable(b, -13.2, 10.9, 1.3, 0.6);
    sign([look.name.toUpperCase(), look.motto], 4.6, 1.2, -9.4, 1.95, FRONT + 0.2, 0, hex(c), '#ffffff');
    b.shape(0x6b4423, soft(0.45, 1.9, 2.6, 0.02, 2), -W + 0.5, 0.95, 11.0);
    for (let r = 0; r < 3; r++) for (let i = 0; i < 4; i++) b.cylinder([0xd4a017, 0xc0c0c0, 0xcd7f32][(i + r) % 3], 0.06, 0.24 + (i % 2) * 0.08, -W + 0.8, 0.35 + r * 0.55, 10.1 + i * 0.6, { sides: 10, topRadius: 0.1, solid: false });
    b.occupy(-W, -W + 0.95, 9.6, 12.4, 1.9);
    // The staff room: the long table with exercise books to mark, lockers
    b.shape(0x9a6b3a, soft(2.8, 0.05, 1.1, 0.02, 2), -15.6, 0.745, 4.4);
    for (const s of [-1, 1]) for (const t of [-1, 1]) b.cylinder(0x57371c, 0.035, 0.72, -15.6 + s * 1.2, 0, 4.4 + t * 0.42, { sides: 8, solid: false });
    b.occupy(-17.0, -14.2, 3.85, 4.95, 0.77);
    for (let i = 0; i < 6; i++) b.shape([0xdc2626, 0x1d4ed8, 0x15803d][i % 3], soft(0.24, 0.1 + (i % 3) * 0.05, 0.32, 0.01, 1), -16.5 + i * 0.36, 0.83, 4.3 + (i % 2) * 0.25);
    for (const [x, z, yaw] of [[-16.4, 3.1, 0], [-14.9, 3.1, 0], [-16.4, 5.7, Math.PI], [-14.9, 5.7, Math.PI]] as const) chair(b, x, z, yaw, 0x6b7280);
    sign(['STAFF ROOM'], 1.4, 0.3, -16.4, 2.62, FRONT + 0.12, 0, hex(c), '#ffffff');

    // The court by the gate: notice boards, flower pots, a bench, the school bell
    for (const [x, lines] of [[-4.4, ['NOTICE BOARD', 'Mid-term break · PTA meeting Saturday']], [4.4, ['INTER-HOUSE SPORTS', 'Red 412 · Blue 398 · Green 405 · Yellow 371']]] as const) {
      b.box(0x5b3a1e, 2.6, 1.3, 0.1, x, 1.0, 12.9, { solid: false });
      for (const s of [-1, 1]) b.box(0x5b3a1e, 0.1, 2.3, 0.1, x + s * 1.35, 0, 12.9, { solid: false });
      b.occupy(x - 1.4, x + 1.4, 12.8, 13.0, 2.3);
      sign([...lines], 2.4, 1.1, x, 1.65, 12.83, Math.PI, '#fef9c3', '#0f172a');
    }
    slatBench(b, -4.6, 5.0, 2.2, 0x9a6b3a);
    slatBench(b, 4.6, 5.0, 2.2, 0x9a6b3a);
    for (const [x, z] of [[-5.5, 3.2], [5.5, 3.2], [-5.5, 11.4], [5.5, 11.4]] as const) pottedPlant(b, x, z, c);
    b.cylinder(0x5b3a1e, 0.06, 2.1, 2.4, 0, FRONT - 0.6, { sides: 8 }).box(0x5b3a1e, 0.6, 0.06, 0.06, 2.15, 2.05, FRONT - 0.6, { solid: false }).cylinder(0xb8860b, 0.17, 0.26, 1.95, 1.72, FRONT - 0.6, { sides: 14, topRadius: 0.07, solid: false });

    // The sick bay: a bed with its screen, the nurse's table and cupboard
    b.shape(0xe5e7eb, soft(0.95, 0.08, 1.95, 0.03, 2), 10.6, 0.46, 4.4).shape(0xffffff, soft(0.9, 0.1, 1.9, 0.04, 2), 10.6, 0.54, 4.4).shape(0xffffff, soft(0.6, 0.12, 0.34, 0.05, 3), 10.6, 0.65, 3.7).shape(0x60a5fa, soft(0.92, 0.04, 1.1, 0.02, 2), 10.6, 0.61, 4.8);
    for (const s of [-1, 1]) for (const t of [-0.85, 0.85]) b.cylinder(0x9ca3af, 0.03, 0.46, 10.6 + s * 0.42, 0, 4.4 + t, { sides: 8, solid: false });
    b.occupy(10.1, 11.1, 3.4, 5.4, 0.6);
    b.shape(0xf8fafc, soft(0.9, 1.6, 0.4, 0.02, 2), 7.2, 0.82, 5.9).box(0xdc2626, 0.3, 0.08, 0.02, 7.2, 1.2, 6.12, { solid: false }).box(0xdc2626, 0.08, 0.3, 0.02, 7.2, 1.09, 6.12, { solid: false });
    b.occupy(6.75, 7.65, 5.7, 6.1, 1.6);
    sign(['SICK BAY'], 1.2, 0.3, 8.0, 2.62, FRONT + 0.12, 0, '#b91c1c', '#ffffff');
    // The tuck shop: its counter, the glass case of snacks, the drinks fridge, tables to eat at
    serviceCounter(b, 15.4, 8.0, 3.6, look.accent, 0xf8fafc, 0.7, 1.0);
    b.shape(0xbfdbfe, soft(1.3, 0.4, 0.5, 0.03, 2), 14.6, 1.28, 8.0);
    for (let i = 0; i < 8; i++) b.shape([0xd97706, 0xb45309, 0xfbbf24][i % 3], soft(0.13, 0.1, 0.13, 0.05, 2), 14.1 + (i % 4) * 0.32, 1.12 + Math.floor(i / 4) * 0.17, 7.95);
    b.shape(0xdc2626, soft(0.85, 1.9, 0.75, 0.04, 2), 17.6, 0.97, 4.0).box(0xe0f2fe, 0.66, 1.4, 0.02, 17.6, 0.3, 4.4, { glow: true, solid: false });
    for (let r = 0; r < 4; r++) for (let i = 0; i < 4; i++) b.cylinder([0x7f1d1d, 0xf97316, 0x15803d, 0x1c1917][(i + r) % 4], 0.05, 0.22, 17.36 + i * 0.16, 0.38 + r * 0.34, 4.43, { sides: 8, solid: false });
    b.occupy(17.15, 18.05, 3.6, 4.45, 1.9);
    for (const [x, z] of [[9.2, 10.4], [13.6, 11.2]] as const) {
      b.cylinder(0xf8fafc, 0.5, 0.04, x, 0.7, z, { sides: 20, solid: false }).cylinder(0x94a3b8, 0.04, 0.7, x, 0, z, { sides: 8 });
      b.occupy(x - 0.5, x + 0.5, z - 0.5, z + 0.5, 0.75);
      for (const s of [-1, 1]) plasticChair(b, x + s * 0.9, z, s < 0 ? Math.PI / 2 : -Math.PI / 2, look.accent);
    }
    sign(['TUCK SHOP', 'Meat pie · Gala · Puff-puff · Cold drinks'], 3.0, 0.6, 15.4, 2.2, FRONT + 0.2, 0, hex(look.accent), '#111827');
    group.add(signs);
  }

  function attach(room: PlaceInterior): void {
    realFloor(room, 2 * W, 2 * L, M.terrazzo, 1.2);
    relight(room, [[-12, H - 0.4, -7], [-1, H - 0.4, -7], [11, H - 0.4, -7], [0, H - 0.4, 6]]);
    const free = (all: Seat[], busy: Seat[]) => all.filter((s) => !busy.includes(s));
    const rows = (seats: Seat[], name: string, description: string) => {
      const groups = [...new Set(seats.map((s) => s.group))];
      for (const g of groups) addSeats(room, seats.filter((s) => s.group === g), { name, description });
    };
    rows(free(SS2, SS2_TAKEN), '🪑 A free desk in SS2', 'Sit in class.');
    rows(free(JSS, JSS_TAKEN), '🪑 A place in JSS2', 'Squeeze in on the bench.');
    for (const s of PC_SEATS) addSeats(room, [{ ...s, group: `pc_${s.z}` }], { name: '💻 A computer', description: 'Sit at a free machine.' });
    addSeats(room, READ_SEATS, { name: '📚 Reading table', description: 'Sit down with a book.' });
    addSeats(room, PARENTS.slice(0, 2), { name: '🛋️ Parents\' sofa', description: 'Sit and wait for the admissions officer.' });
    room.busySeats.push(...[...SS2_TAKEN, ...JSS_TAKEN, PARENTS[2]].map((s) => [s.x, s.z] as Side));

    // The children, in uniform, and those going along the corridor
    const crowd = new MallCrowd({
      emptyHanded: true,
      nodes: [[0, 12.0], [0, 6.5], [0, 0], [-9.2, 0], [3.6, 0], [6.8, 0], [-16.4, 0], [16.6, 0], [8.0, 0], [8.0, 3.6], [13.4, 9.4], [16.0, 9.4], [6.8, -3.2]],
      links: [[0, 1], [1, 2], [2, 3], [2, 4], [4, 5], [3, 6], [5, 8], [8, 7], [8, 9], [5, 12], [1, 0]],
      doors: [0],
      spots: [
        { x: -3.4, z: 12.1, yaw: 0, group: 'mall', stay: [5, 10] }, { x: 3.4, z: 12.1, yaw: 0, group: 'mall', stay: [4, 9] },
        { x: -11.5, z: 0.3, yaw: Math.PI / 2, group: 'mall', stay: [5, 10], mode: 'talk' }, { x: -10.6, z: 0.3, yaw: -Math.PI / 2, group: 'mall', stay: [5, 10], mode: 'talk' },
        { x: 11.5, z: 0.2, yaw: Math.PI, group: 'mall', stay: [4, 8] }, { x: 1.2, z: 1.2, yaw: Math.PI / 2, group: 'mall', stay: [3, 6] },
      ],
      seats: [...SS2_TAKEN, ...JSS_TAKEN].map((s, i) => ({ x: s.x, z: s.z, yaw: s.yaw, look: uniform(i) })),
      look: (id) => (id % 5 === 0 ? undefined : uniform(id)),
      shoppers: 0, walkers: 7,
      playerAt: () => MallPlayer.at(),
      origin: room.group.position,
    });
    room.group.add(crowd.group);
    room.crowds.push(crowd);
    room.ticks.push((delta) => crowd.update(delta));

    new Lessons(room, look);
  }

  const teacherLook = look.teacher.gender;
  return {
    key: look.key,
    name: look.name,
    district: look.district,
    room: { width: 2 * W, length: 2 * L, height: H, floor: 0xd8cbb0, wall: 0xf8f6f0 },
    build,
    attach,
    regulars: [{ at: [PARENTS[2].x, PARENTS[2].z], facing: Math.PI, outfit: 0x7c2d12, gender: 'female', sit: true }],
    staff: [
      { name: look.admissions.name, title: 'Admissions officer', at: [-9.7, 5.5], facing: 0, outfit: look.colour, gender: look.admissions.gender, says: `Welcome to ${look.name}. Are you here about admission?` },
      { name: 'Nurse Patience', title: 'School nurse', at: [8.8, 5.2], facing: 0, outfit: 0x5eead4, gender: 'female', says: 'Where is it paining you?' },
      { name: 'Aunty Sade', title: 'Tuck shop', at: [15.4, 7.1], facing: 0, outfit: look.accent, gender: 'female', says: 'Oya, what do you want? Break is short.' },
      { name: 'Mr Lawal', title: 'Librarian', at: [7.2, -4.6], facing: 0, outfit: 0x6b21a8, gender: 'male', tie: true, says: 'Silence, please.' },
      { name: 'Mrs Nnadi', title: 'Staff room', at: [-13.4, 4.6], facing: -Math.PI / 2, outfit: teacherLook === 'male' ? 0x1d4ed8 : 0x7c2d12, gender: 'female', says: 'Fifty scripts to mark before Friday.' },
    ],
    stations: [
      { id: 'admissions', name: '🎓 Admissions', at: [-9.6, 6.6], stand: [-9.6, 9.0], who: look.admissions.name, role: `Admissions · ${look.name}`, text: `Welcome to ${look.name}! We take children from nursery to SS3. Entrance exam every Saturday, the school bus covers the island and Lekki.`, choices: [
        { label: 'Ask about the school fees', note: 'Information', arms: 'talk', seconds: 2, said: `"${look.fees}"` },
        { label: 'Ask what the school is known for', note: 'Information', arms: 'talk', seconds: 2, said: `"${look.pride}"` },
        { label: 'Buy the entrance exam form', price: look.form, note: 'Into your bag', arms: 'reach', seconds: 2, item: item(`${look.key}_form`, `${look.name} entrance form`, '📝', look.form), said: 'A stamped form and the date of the exam: Saturday, 9 am, with two pencils.' },
        { label: 'Evening classes for adults', note: 'WAEC, JAMB and more · on your phone', open: 'app:courses' },
      ] },
      { id: 'library', name: '📚 The library', at: [9.3, -6.9], stand: [8.6, -4.6], who: 'Mr Lawal', role: 'Librarian', text: 'Choose a book and sit down. Quietly.', choices: [
        { label: 'Read "Things Fall Apart"', note: 'Academics +1 · Fun +6', sit: true, arms: 'rest', seconds: 9, effect: (be) => { need({ fun: 6 })(be as never); (be as unknown as { addSkillExp(s: string, n: number): void }).addSkillExp('academics', 1); }, said: 'Okonkwo\'s yams, the drums at night. You read two chapters without looking up.' },
        { label: 'Study for an exam', note: 'Academics +2 · Energy −8', sit: true, arms: 'rest', seconds: 12, effect: (be) => { need({ energy: -8 })(be as never); (be as unknown as { addSkillExp(s: string, n: number): void }).addSkillExp('academics', 2); }, said: 'Past questions from 2019 to last year. It is starting to stick.' },
      ] },
      { id: 'computers', name: '💻 The computer room', at: [W - 1.75, -7.8], stand: [W - 2.8, -7.8], who: 'Mr Lawal', role: 'Computer room', text: 'Any free machine. Typing first, then what you like.', choices: [
        { label: 'Practise coding', note: 'Coding +1 · Energy −6', sit: true, arms: 'reach', seconds: 10, effect: (be) => { need({ energy: -6 })(be as never); (be as unknown as { addSkillExp(s: string, n: number): void }).addSkillExp('coding', 1); }, said: 'A small program that prints the times table. It works on the third try.' },
        { label: 'Learn to type fast', note: 'Coding +1', sit: true, arms: 'reach', seconds: 7, effect: (be) => { (be as unknown as { addSkillExp(s: string, n: number): void }).addSkillExp('coding', 1); }, said: 'Forty words a minute, and you only looked down twice.' },
      ] },
      { id: 'sickbay', name: '🩹 The sick bay', at: [8.8, 5.2], stand: [8.8, 6.7], who: 'Nurse Patience', role: 'School nurse', text: 'Sit down, let me see. What happened?', choices: [
        { label: 'A plaster and a checkup', price: 2000, note: 'Health +12', arms: 'reach', seconds: 3, effect: need({ health: 12 }), said: 'Cleaned, plastered, and a glucose sweet for being brave.' },
        { label: 'Paracetamol', price: 500, note: 'Into your bag', arms: 'reach', seconds: 2, item: { id: 'paracetamol', name: 'Paracetamol', icon: '💊', price: 500, category: 'medicine', usable: true, description: 'For headache and fever.' }, said: 'A strip of paracetamol. One after food.' },
      ] },
      { id: 'tuck', name: '🥧 The tuck shop', at: [15.4, 8.0], stand: [15.4, 9.2], who: 'Aunty Sade', role: 'Tuck shop', text: 'Meat pie, gala, puff-puff, cold drinks!', choices: [
        { label: 'Meat pie and a cold Fanta', price: 1800, note: 'Hunger +28 · eaten at a table', sit: true, seconds: 5, effect: need({ hunger: 28, fun: 4 }), said: 'Hot meat pie, the crust falling everywhere. Worth it.' },
        { label: 'Gala and La Casera', price: 1200, note: 'Hunger +20', arms: 'eat', seconds: 3, effect: need({ hunger: 20, fun: 3 }), said: 'The combination that built this country.' },
        { label: 'A nylon of puff-puff', price: 700, note: 'Into your bag', arms: 'reach', seconds: 2, item: item('school_puffpuff', 'Nylon of school puff-puff', '🍩', 700, 12), said: 'Six, still warm, in a nylon.' },
      ] },
    ],
  };
}

/** The lesson going on: the board, the teacher in front of it, the class answering, the questions */
class Lessons {
  private readonly room: PlaceInterior;
  private readonly look: SchoolLook;
  private readonly teacher: Figure;
  private readonly jss: Figure;
  private readonly head: Figure;
  private readonly boards: Array<THREE.Mesh | null> = [null, null];
  private shown = '';
  private wait = 2;
  private line = 0;
  private asked = -1;

  constructor(room: PlaceInterior, look: SchoolLook) {
    this.room = room;
    this.look = look;
    const suit = (gender: 'male' | 'female', colour: number) => (gender === 'male'
      ? { gender, username: '', outfit: 'lecturer_suit' as const, outfitColor: colour, trousersColor: 0x1f2937, hasTie: true, hairstyle: 'short_crop' as const }
      : { gender, username: '', outfit: 'casual_blouse' as const, outfitColor: colour, trousersColor: 0x1f2937, hairstyle: 'bob_wig' as const });
    this.teacher = new Figure(room.group, `${look.key}-teacher`, look.teacher.name, suit(look.teacher.gender, look.colour), [-0.6, -12.2], 0);
    this.jss = new Figure(room.group, `${look.key}-jss-teacher`, look.jssTeacher, suit(look.teacher.gender === 'male' ? 'female' : 'male', 0x7c2d12), [-12.4, -12.0], 0);
    // A pupil at the front who puts up a hand (sat on their own chair)
    const front = SS2[0];
    const fit = room.fitSeat(front.x, front.z, Math.PI, 0.2);
    this.head = new Figure(room.group, `${look.key}-class-captain`, 'Class captain', { gender: 'female', username: '', outfit: 'casual_blouse', outfitColor: 0xf8fafc, trousersColor: look.colour, hairstyle: 'braids' }, fit ? [fit.x, fit.z] : [front.x, front.z], Math.PI);
    this.head.pose('sit', 'rest');
    room.addCard({
      id: `place_${look.key}_lesson`, name: '✋ The lesson in SS2', description: 'Take a free desk and join in.', at: [SS2_X[2], -7.3], stand: [1.05, -3.0],
      label: () => `✋ Join the lesson · ${lessonAt(EventClock.now().hour).subject.toLowerCase()}`,
      run: (host) => this.join(host),
    });
    room.addCard({
      id: `place_${look.key}_bell`, name: '🔔 The school bell', description: 'Ring it and see.', at: [1.95, FRONT - 0.6], stand: [1.9, FRONT - 1.3],
      label: () => '🔔 Ring the bell',
      run: (host) => {
        host.director.perform({
          id: 'ring the school bell', actor: host.actor, point: room.at(1.9, FRONT - 1.3), target: room.at(1.95, FRONT - 0.6), animation: { arms: 'reach' }, seconds: 1.6, effectAt: 0.5, ifStuck: 'snap',
          effect: () => {
            this.teacher.say('Who rang that bell? It is not break!', 3);
            host.backend.modifyNeed('fun', 4);
            host.say('🔔 Gbam! Gbam! Gbam! Every head in SS2 turned.', 'success');
            return true;
          },
        });
      },
    });
    room.ticks.push((delta) => this.tick(delta));
    this.writeBoards();
  }

  private writeBoards(): void {
    const lesson = lessonAt(EventClock.now().hour);
    if (lesson.subject === this.shown) return;
    this.shown = lesson.subject;
    const write = (slot: number, title: string, text: string, x: number, w: number) => {
      const old = this.boards[slot];
      if (old) {
        old.removeFromParent();
        old.geometry.dispose();
      }
      const m = signMesh([title, text], w, 1.24, { bg: '#14342a', fg: '#f1f5e9', density: 130 });
      m.position.set(x, 1.65, -L + 0.21);
      m.traverse((o) => { o.layers.mask = this.room.group.children[0]?.layers.mask ?? o.layers.mask; });
      this.room.group.add(m);
      this.boards[slot] = m;
    };
    write(0, `SS2 · ${lesson.subject}`, lesson.board, SCHOOL_BOARD[0], 4.4);
    write(1, 'JSS2 · BASIC TECHNOLOGY', 'Simple machines: the lever, the pulley', -13.6, 4.0);
  }

  private tick(delta: number): void {
    this.teacher.tick(delta);
    this.jss.tick(delta);
    this.head.tick(delta);
    this.writeBoards();
    this.wait -= delta;
    if (this.wait > 0 || this.teacher.walking) return;
    const lesson = lessonAt(EventClock.now().hour);
    const step = this.line++ % 4;
    this.wait = 4.5;
    if (step === 0) {
      // Writes on the board
      this.teacher.walk([[-2.6, -12.7]], () => { this.teacher.face(Math.PI); this.teacher.pose('stand', 'reach'); }, { speed: 0.9 });
    } else if (step === 1) {
      this.teacher.walk([[-0.4, -11.4]], () => { this.teacher.face(0); this.teacher.pose('stand', 'talk'); this.teacher.say(lesson.lines[this.line % lesson.lines.length], 3.6); }, { speed: 0.9 });
      this.jss.walk([[-14.6, -11.6]], () => { this.jss.face(0); this.jss.pose('stand', 'talk'); this.jss.say('A lever has three parts. Name them!', 3); }, { speed: 0.8 });
    } else if (step === 2) {
      this.head.pose('sit', 'wave');
      this.head.say(['Excuse me sir!', 'I know it!', 'Sir, me sir!'][this.line % 3].replace('sir', this.look.teacher.gender === 'male' ? 'sir' : 'ma'), 2.4);
    } else {
      this.head.pose('sit', 'rest');
      this.teacher.walk([[1.2, -11.2]], () => { this.teacher.face(-0.3); this.teacher.pose('stand', 'talk'); this.teacher.say('Very good. Clap for yourselves.', 2.6); }, { speed: 0.9 });
      this.jss.walk([[-11.8, -12.0]], () => { this.jss.face(0); this.jss.pose('stand', 'rest'); }, { speed: 0.8 });
    }
  }

  /** Into a free desk, the teacher's question put, and whatever is answered */
  private join(host: PlaceHost): void {
    const actor = host.actor;
    const here = actor.root.position.clone().sub(this.room.group.position);
    const seat = SS2.filter((s) => !SS2_TAKEN.includes(s) && !host.director.isTaken(`lesson_${s.x}_${s.z}`)).sort((a, b) => Math.hypot(a.x - here.x, a.z - here.z) - Math.hypot(b.x - here.x, b.z - here.z))[0];
    if (!seat || host.director.interrupt(actor) === 'locked') return;
    const fit = this.room.fitSeat(seat.x, seat.z, Math.PI, 0.2);
    const at: Side = fit ? [fit.x, fit.z] : [seat.x, seat.z];
    const pose = { legs: 'sit' as const, arms: 'rest' as const, height: fit?.top ?? 0.46 };
    const sit = new Sequence('take a desk in class', [actor]).add(
      steps.walk(actor, this.room.at(seat.from![0], seat.from![1]), { nav: this.room.nav, ifStuck: 'snap' }),
      steps.face(actor, Math.PI),
      steps.slide(actor, this.room.at(at[0], at[1]), 0.45),
      steps.setPose(actor, pose),
      steps.wait(1.6),
    );
    sit.onEnd((reason) => {
      if (reason !== 'done') return;
      actor.yaw = Math.PI;
      actor.setScripted(true);
      actor.pose = { ...pose };
      actor.hold = {
        release: (instant) => {
          actor.hold = null;
          if (instant) { actor.setScripted(false); return; }
          const rise = new Sequence('get up', [actor]).locked().add(steps.setPose(actor, { legs: 'stand', arms: 'rest' }), steps.slide(actor, this.room.at(seat.from![0], seat.from![1]), 0.5));
          if (!host.director.run(rise)) actor.setScripted(false);
        },
      };
      this.question(host, pose);
    });
    host.director.run(sit);
  }

  private question(host: PlaceHost, pose: { legs: 'sit'; arms: 'rest'; height: number }): void {
    const lesson = lessonAt(EventClock.now().hour);
    this.asked = (this.asked + 1) % lesson.questions.length;
    const q = lesson.questions[this.asked];
    const actor = host.actor;
    this.teacher.say('You at the back there. Yes, you!', 2.5);
    host.ask({
      who: this.look.teacher.name, role: `${lesson.subject.charAt(0)}${lesson.subject.slice(1).toLowerCase()} · SS2`, text: q.ask,
      choices: [
        ...q.answers.map((label, i) => ({
          label,
          pick: () => {
            if (actor.hold) actor.pose = { ...pose, arms: 'talk' };
            const right = i === q.right;
            if (right) {
              host.backend.addSkillExp('academics', 1);
              host.backend.modifyNeed('fun', 6);
              host.backend.modifyNeed('social', 6);
            }
            this.teacher.say(right ? 'Correct! Clap for yourself.' : 'No. Sit up and listen.', 3);
            host.say(`${right ? '✅ Correct.' : '❌ Not quite.'} ${q.after}${right ? ' Academics +1.' : ''}`, right ? 'success' : 'info');
            window.setTimeout(() => { if (actor.hold) actor.pose = { ...pose }; }, 1800);
            window.setTimeout(() => { if (actor.hold) this.again(host, pose); }, 3600);
          },
        })),
        { label: 'Keep your head down', note: 'Just listen', pick: () => { host.backend.modifyNeed('social', 2); host.say('You wrote it all down. Get up whenever you like.', 'info'); } },
      ],
    });
  }

  private again(host: PlaceHost, pose: { legs: 'sit'; arms: 'rest'; height: number }): void {
    host.ask({
      who: this.look.teacher.name, role: 'SS2', text: 'Shall we go on to the next one?',
      choices: [
        { label: 'Yes, next question', pick: () => this.question(host, pose) },
        { label: 'I will just sit and listen', pick: () => undefined },
        { label: 'Leave the class', pick: () => host.actor.hold?.release() },
      ],
    });
  }
}

export const CHRISLAND = school({
  key: 'chrisland-school',
  name: 'Chrisland School',
  district: 'Lekki · nursery to secondary',
  motto: 'Lekki · Nursery, Primary & Secondary',
  colour: 0x7f1d1d,
  accent: 0xfacc15,
  fees: 'From ₦1.6m a term in the nursery to ₦2.4m in the secondary, books and the bus extra. The entrance exam form is ₦25,000.',
  form: 25000,
  admissions: { name: 'Mrs Okafor', gender: 'female' },
  pride: 'Sports and music as much as books: inter-house sports every term, the choir, the debating club. Come on open day and see.',
  teacher: { name: 'Mr Oladipo', gender: 'male' },
  jssTeacher: 'Miss Ruth',
});

export const GREENSPRINGS = school({
  key: 'greensprings-school',
  name: 'Greensprings School',
  district: 'Lekki · British and Nigerian curriculum',
  motto: 'Lekki Campus · Excellence in Education',
  colour: 0x166534,
  accent: 0xfbbf24,
  fees: 'From ₦3.2m a term, ₦4.8m in the boarding house. IGCSE, A-levels and WAEC all taught here. The entrance exam form is ₦50,000.',
  form: 50000,
  admissions: { name: 'Mrs Williams', gender: 'female' },
  pride: 'Two curricula side by side, IGCSE and WAEC, small classes, and a campus with its own field and courts. Come on open day and see.',
  teacher: { name: 'Mrs Coker', gender: 'female' },
  jssTeacher: 'Mr Danjuma',
});
