import * as THREE from 'three';
import type { Builder } from '../../world/kit/ArchKit';
import type { PlaceSpec, PlaceInterior } from './PlaceInterior';
import { Kit, M, signMesh } from '../airport/TerminalKit';
import { realFloor, relight, diningChair } from '../mall/MallKit';
import { addSeats, type Seat } from './PlaceSeats';

/**
 * A private school in Lagos, inside: the classroom on the left (rows of desks facing the
 * whiteboard, the teacher's desk, students in uniform at some of the desks), the admissions
 * office on the right (the reception desk, the crest and the school's name on the wall, the
 * trophy cabinet, the parents' waiting sofa, the photographs of graduating classes). The
 * empty desks and the sofa can be sat on; the admissions officer talks fees and the term; the
 * head teacher takes on teachers (see PlaceJobs).
 */

const W = 14;
const L = 10;
const H = 3.6;
/** The classroom's desks: five across, four rows, all facing the whiteboard on the back wall */
const COLS = [-12, -10, -8, -6, -4];
const ROWS = [-4.6, -2.6, -0.6, 1.4];
/** Which desks have a student at them already (column, row) */
const TAKEN: Array<[number, number]> = [[0, 0], [2, 0], [3, 0], [1, 1], [4, 1], [0, 2], [2, 2], [3, 3]];
/** Where the teacher's desk is; where the head teacher works it from */
export const SCHOOL_TEACHER_DESK: [number, number] = [-8, -7.6];

const free = (c: number, r: number) => !TAKEN.some(([tc, tr]) => tc === c && tr === r);

function allSeats(): Seat[] {
  const seats: Seat[] = [];
  ROWS.forEach((z, r) => COLS.forEach((x, c) => {
    if (free(c, r)) seats.push({ x, z: z + 0.55, yaw: Math.PI, top: 0.44, group: `row_${r}`, from: [x + 0.7, z + 0.55] });
  }));
  // The third place on the sofa is taken by a parent (see regulars)
  for (const t of [-0.75, 0]) seats.push({ x: 12.5, z: t, yaw: -Math.PI / 2, top: 0.44, group: 'waiting', forward: 0.22 });
  seats.push({ x: 7, z: -4.9, yaw: Math.PI, top: 0.46, group: 'admissions', from: [7.8, -4.9] });
  return seats;
}

export interface SchoolLook {
  key: string;
  name: string;
  district: string;
  motto: string;
  /** The school colour (walls of the crest, the uniforms, the sofa) and a second one */
  colour: number;
  accent: number;
  /** The fees the admissions officer quotes */
  fees: string;
  admissions: { name: string; gender: 'male' | 'female' };
  /** What the admissions officer says the school is known for */
  pride: string;
}

const hex = (c: number) => `#${c.toString(16).padStart(6, '0')}`;

export function school(look: SchoolLook): PlaceSpec {
  const SEATS = allSeats();

  function build(b: Builder, group: THREE.Group): void {
    const k = new Kit();
    const signs = new THREE.Group();
    const colour = new THREE.MeshStandardMaterial({ color: look.colour, roughness: 0.7 });
    const accent = new THREE.MeshStandardMaterial({ color: look.accent, roughness: 0.6 });
    const desk = new THREE.MeshStandardMaterial({ color: 0xc8a06a, roughness: 0.7 });
    // The partition between the classroom and the admissions office, open at the front
    k.box(M.plaster, 0.15, H, 12, -1.5, 0, -4);
    b.occupy(-1.58, -1.42, -L, 2, H);
    // The whiteboard on the back wall, the lesson on it, the teacher's desk before it
    k.box(M.metal, 4.6, 1.5, 0.06, -8, 0.9, -L + 0.05);
    const board = signMesh(['SS2 · MATHEMATICS', 'Simultaneous equations: 2x + y = 7, x − y = 2'], 4.4, 1.35, { bg: '#ffffff', fg: '#1e3a8a', density: 120, accent: hex(look.colour) });
    board.position.set(-8, 1.65, -L + 0.1);
    signs.add(board);
    const [tx, tz] = SCHOOL_TEACHER_DESK;
    k.box(M.woodDark, 1.8, 0.05, 0.8, tx, 0.74, tz + 0.5).box(M.woodDark, 1.7, 0.74, 0.7, tx, 0, tz + 0.5);
    k.box(M.solid, 0.3, 0.04, 0.22, tx - 0.4, 0.79, tz + 0.5).box(accent, 0.25, 0.08, 0.3, tx + 0.4, 0.79, tz + 0.5);
    b.occupy(tx - 0.9, tx + 0.9, tz + 0.12, tz + 0.88, 0.8);
    // The desks: a top on a steel frame, a chair behind each, a student at some of them
    ROWS.forEach((z) => COLS.forEach((x) => {
      k.box(desk, 0.75, 0.04, 0.5, x, 0.7, z).box(M.metalDark, 0.7, 0.7, 0.04, x, 0, z - 0.2).box(M.metalDark, 0.04, 0.7, 0.45, x - 0.33, 0, z).box(M.metalDark, 0.04, 0.7, 0.45, x + 0.33, 0, z);
      k.box(M.solid, 0.22, 0.02, 0.3, x - 0.12, 0.72, z + 0.02);
      b.occupy(x - 0.38, x + 0.38, z - 0.25, z + 0.25, 0.72);
      diningChair(k, { x, z: z + 0.55, yaw: Math.PI, top: 0.44 }, colour, M.metalDark);
      b.occupy(x - 0.22, x + 0.22, z + 0.35, z + 0.75, 0.44);
    }));
    // Up the walls: the times tables, the map of Nigeria, the class rules
    for (const [i, lines] of ([['MAP OF NIGERIA', '36 states and the FCT'], ['CLASS RULES', 'Be early · Be neat · Be kind'], ['SS2 ROLL OF HONOUR', 'Top of the class: Adaeze, Tunde, Halima']] as Array<[string, string]>).entries()) {
      const s = signMesh(lines, 2.4, 1.2, { bg: '#f8fafc', fg: '#0f172a', density: 120, accent: hex(look.accent) });
      s.position.set(-W + 0.06, 1.8, -6 + i * 3.2);
      s.rotation.y = Math.PI / 2;
      signs.add(s);
    }
    // The admissions office: the desk, the crest and the name, the trophy cabinet, the sofa
    k.soft(M.solid, 3, 1.05, 0.9, 7, 0, -6, 0.15).box(colour, 3.02, 0.16, 0.92, 7, 0.75, -6);
    k.box(M.screen, 0.5, 0.32, 0.03, 6.6, 1.1, -6.3, Math.PI);
    b.occupy(5.5, 8.5, -6.45, -5.55, 1.05);
    diningChair(k, SEATS.find((s) => s.group === 'admissions')!, M.leatherTan);
    b.occupy(6.78, 7.22, -5.12, -4.68, 0.46);
    k.box(colour, 6, 2.2, 0.08, 7, 1.2, -L + 0.04);
    const name = signMesh([look.name.toUpperCase(), look.motto], 5.6, 1.6, { bg: hex(look.colour), fg: '#ffffff', density: 120, accent: hex(look.accent) });
    name.position.set(7, 2.3, -L + 0.12);
    signs.add(name);
    k.box(M.woodDark, 0.5, 2.2, 3, W - 0.3, 0, -6).box(M.glass, 0.04, 1.6, 2.8, W - 0.56, 0.5, -6);
    for (let i = 0; i < 6; i++) b.cylinder(0xd4a017, 0.09, 0.3 + (i % 3) * 0.1, W - 0.3, 0.6 + Math.floor(i / 3) * 0.75, -7 + (i % 3) * 1.0, { topRadius: 0.16, solid: false });
    b.occupy(W - 0.6, W, -7.5, -4.5, 2.2);
    const sofa = new THREE.MeshStandardMaterial({ color: look.colour, roughness: 0.9 });
    k.soft(sofa, 0.9, 0.42, 2.4, 12.6, 0, 0, 0.1).soft(sofa, 0.22, 0.55, 2.4, 13.05, 0.42, 0, 0.08);
    b.occupy(12.15, 13.2, -1.2, 1.2, 0.44);
    k.box(M.glassShelf, 0.7, 0.04, 1.2, 11.3, 0.4, 0).box(M.chrome, 0.05, 0.4, 1.1, 11.3, 0, 0);
    b.occupy(10.95, 11.65, -0.6, 0.6, 0.42);
    for (let i = 0; i < 3; i++) {
      const s = signMesh([`CLASS OF ${2023 + i}`, ['Graduation day', 'Prize-giving day', 'Inter-house sports'][i]], 1.8, 1.1, { bg: '#0f172a', fg: '#f8fafc', density: 120, accent: hex(look.accent) });
      s.position.set(W - 0.06, 1.9, 3 + i * 2.2);
      s.rotation.y = -Math.PI / 2;
      signs.add(s);
    }
    k.box(accent, 4, 0.02, 2.6, 7, 0, 1.5);
    group.add(k.build(`${look.key} school`), signs);
  }

  function attach(room: PlaceInterior): void {
    realFloor(room, 2 * W, 2 * L, M.terrazzo, 1.2);
    relight(room, [[-8, H - 0.4, -2], [7, H - 0.4, -2]]);
    ROWS.forEach((_, r) => {
      const row = SEATS.filter((s) => s.group === `row_${r}`);
      if (row.length) addSeats(room, row, { name: '🪑 A desk in the classroom', description: 'Sit at a free desk and follow the lesson.' });
    });
    addSeats(room, SEATS.filter((s) => s.group === 'waiting'), { name: '🛋️ Parents\' sofa', description: 'Sit and wait for the admissions officer.' });
    addSeats(room, SEATS.filter((s) => s.group === 'admissions'), { name: '🪑 Admissions desk', description: 'Sit across from the admissions officer.' });
  }

  const regulars = TAKEN.map(([c, r], i) => ({ at: [COLS[c], ROWS[r] + 0.6] as [number, number], facing: Math.PI, outfit: i % 2 ? look.colour : look.accent, gender: (i % 2 ? 'female' : 'male') as 'male' | 'female', sit: true }));
  regulars.push({ at: [12.6, 0.75], facing: -Math.PI / 2, outfit: 0x7c2d12, gender: 'female', sit: true });

  return {
    key: look.key,
    name: look.name,
    district: look.district,
    room: { width: 2 * W, length: 2 * L, height: H, floor: 0xd8cbb0, wall: 0xf8f6f0 },
    build,
    attach,
    regulars,
    staff: [
      { name: look.admissions.name, title: 'Admissions officer', at: [7, -7], facing: 0, outfit: look.colour, gender: look.admissions.gender, says: `Welcome to ${look.name}. Are you here about admission?` },
    ],
    stations: [
      { id: 'admissions', name: '🎓 Admissions', at: [7, -6], stand: [7, -4.4], who: look.admissions.name, role: `Admissions · ${look.name}`, text: `Welcome to ${look.name}! We take children from nursery to SS3. Entrance exam every Saturday, the school bus covers the island and Lekki.`, choices: [
        { label: 'Ask about the school fees', note: 'Information', arms: 'talk', seconds: 2, said: `"${look.fees}"` },
        { label: 'Ask what the school is known for', note: 'Information', arms: 'talk', seconds: 2, said: `"${look.pride}"` },
        { label: 'Take the prospectus', note: 'Free', arms: 'reach', seconds: 2, said: 'She hands you a glossy prospectus with the fees, the uniform list and the term dates.' },
      ] },
    ],
  };
}

export const CHRISLAND = school({
  key: 'chrisland-school',
  name: 'Chrisland School',
  district: 'Lekki · nursery to secondary',
  motto: 'Lekki · Nursery, Primary & Secondary',
  colour: 0x7f1d1d,
  accent: 0xfacc15,
  fees: 'From ₦1.6m a term in the nursery to ₦2.4m in the secondary, books and the bus extra. The entrance exam form is ₦25,000.',
  admissions: { name: 'Mrs Okafor', gender: 'female' },
  pride: 'Sports and music as much as books: inter-house sports every term, the choir, the debating club. Come on open day and see.',
});

export const GREENSPRINGS = school({
  key: 'greensprings-school',
  name: 'Greensprings School',
  district: 'Lekki · British and Nigerian curriculum',
  motto: 'Lekki Campus · Excellence in Education',
  colour: 0x166534,
  accent: 0xfbbf24,
  fees: 'From ₦3.2m a term, ₦4.8m in the boarding house. IGCSE, A-levels and WAEC all taught here. The entrance exam form is ₦50,000.',
  admissions: { name: 'Mrs Williams', gender: 'female' },
  pride: 'Two curricula side by side, IGCSE and WAEC, small classes, and a campus with its own field and courts. Come on open day and see.',
});
